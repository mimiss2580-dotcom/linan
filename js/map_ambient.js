/* ============================================================
   《林岸》县城环境微动效模块（零外部依赖，轻量 Canvas + SVG 滤镜）
   统一阴天微风风向：自左上略向右下方轻拂
   1. 河面真实水波：低频节流驱动 SVG feTurbulence（仅限桥两侧水面多边形）+ Canvas 斜向淡反光
   2. 树冠随风轻摆：按精准百分比定位羽化遮罩图层（纯 CSS GPU transform）
   3. 环境呼吸感：偶发缓慢斜飘落叶 + 面馆门口顺风淡热气 + 烟囱极淡烟雾
   ============================================================ */

(function () {
  'use strict';

  // 桥两侧严格贴合水面的多边形（画布 0~1 归一化坐标，避开石桥栏杆、桥墩与驳岸）
  const WATER_POLYGONS = [
    // 桥左下方形水池
    [
      [0.618, 0.684],
      [0.696, 0.613],
      [0.764, 0.668],
      [0.694, 0.732]
    ],
    // 桥右上斜向河道
    [
      [0.786, 0.517],
      [0.840, 0.473],
      [0.930, 0.393],
      [1.000, 0.340],
      [1.000, 0.455],
      [0.932, 0.508],
      [0.855, 0.564]
    ]
  ];

  // 地图最显眼的 6 处树冠局部羽化区域（相对 16:9 画布的百分比）
  const TREE_CANOPIES = [
    { id: 'noodle-left',   l: 34.2, t: 31.8, w: 11.4, h: 20.6, ox: '50%', oy: '88%', dur: '5.4s', delay: '-0.8s', cls: 'sway-a' },
    { id: 'noodle-right',  l: 55.6, t: 34.4, w: 11.6, h: 21.4, ox: '50%', oy: '88%', dur: '6.3s', delay: '-2.4s', cls: 'sway-b' },
    { id: 'canal-willow',  l: 91.6, t: 41.2, w: 8.4,  h: 23.2, ox: '55%', oy: '18%', dur: '4.7s', delay: '-1.3s', cls: 'sway-willow' },
    { id: 'factory-corner',l: 47.4, t: 5.8,  w: 10.6, h: 19.6, ox: '50%', oy: '86%', dur: '6.8s', delay: '-3.6s', cls: 'sway-a' },
    { id: 'upper-left',    l: 20.4, t: 8.8,  w: 11.4, h: 20.6, ox: '50%', oy: '86%', dur: '5.9s', delay: '-4.2s', cls: 'sway-b' },
    { id: 'bottom-street', l: 48.0, t: 79.4, w: 12.6, h: 19.6, ox: '50%', oy: '88%', dur: '5.2s', delay: '-1.9s', cls: 'sway-a' }
  ];

  const dom = {
    canvas: null,
    ctx: null,
    treesLayer: null,
    turbEl: null
  };

  let width = 1280;
  let height = 720;
  let elapsed = 0;
  let turbAcc = 0;
  let initialized = false;

  const steamParticles = [];
  const smokeParticles = [];
  const leafParticles = [];
  const birdParticles = [];
  const waterGlints = [];
  let leafSpawnCooldown = 1.4;
  let birdSpawnCooldown = 5.5; // 首次约 5 秒后掠过，之后每 10–20 秒偶发 1–2 只

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function buildTreeLayers() {
    if (!dom.treesLayer) return;
    dom.treesLayer.innerHTML = '';

    TREE_CANOPIES.forEach((t) => {
      const wrap = document.createElement('div');
      wrap.className = 'ambient-tree ' + t.cls;
      wrap.dataset.treeId = t.id;
      wrap.style.left = t.l + '%';
      wrap.style.top = t.t + '%';
      wrap.style.width = t.w + '%';
      wrap.style.height = t.h + '%';
      wrap.style.transformOrigin = t.ox + ' ' + t.oy;
      wrap.style.animationDuration = t.dur;
      wrap.style.animationDelay = t.delay;

      // 精确反向定位同源底图，使每个局部树冠与底层 town_map.png 1:1 像素对齐
      const img = document.createElement('img');
      img.className = 'ambient-tree-img';
      img.src = 'assets/bg/town_map.png';
      img.alt = '';
      img.decoding = 'async';
      img.draggable = false;
      img.style.width = (10000 / t.w).toFixed(4) + '%';
      img.style.height = (10000 / t.h).toFixed(4) + '%';
      img.style.left = ((-100 * t.l) / t.w).toFixed(4) + '%';
      img.style.top = ((-100 * t.t) / t.h).toFixed(4) + '%';

      wrap.appendChild(img);
      dom.treesLayer.appendChild(wrap);
    });
  }

  function seedParticles() {
    steamParticles.length = 0;
    smokeParticles.length = 0;
    leafParticles.length = 0;
    birdParticles.length = 0;
    waterGlints.length = 0;
    birdSpawnCooldown = 5.5;

    // 1) 老陈面馆门口淡热气（持续连贯，随风略向右上方飘散）
    for (let i = 0; i < 8; i += 1) {
      steamParticles.push(makeSteam(Math.random()));
    }

    // 2) 老厂区烟囱极淡烟雾（极缓慢，随风向右上方舒展淡出）
    for (let i = 0; i < 10; i += 1) {
      smokeParticles.push(makeSmoke(Math.random()));
    }

    // 3) 偶发斜飘落叶（初始放 2 片在空中，其余按冷却偶发生成）
    for (let i = 0; i < 2; i += 1) {
      leafParticles.push(makeLeaf(rand(0.15, 0.72)));
    }

    // 4) 河面斜向微弱反光丝（沿河道斜角缓慢流动）
    for (let i = 0; i < 10; i += 1) {
      waterGlints.push({
        polyIdx: i < 4 ? 0 : 1,
        u: Math.random(),
        v: Math.random(),
        speed: rand(0.016, 0.032),
        len: rand(0.022, 0.048),
        phase: rand(0, Math.PI * 2),
        alphaMax: rand(0.07, 0.14)
      });
    }
  }

  function makeSteam(initialLife) {
    const life = typeof initialLife === 'number' ? initialLife : 0;
    return {
      life,
      maxLife: rand(3.6, 5.2),
      x0: 0.494 + rand(-0.014, 0.014),
      y0: 0.568 + rand(-0.008, 0.008),
      vx: rand(0.0045, 0.0095),   // 随阴天微风微微往右斜飘
      vy: rand(-0.014, -0.020),
      r0: rand(0.007, 0.011),
      r1: rand(0.020, 0.029),
      phase: rand(0, Math.PI * 2),
      alphaPeak: rand(0.14, 0.22)
    };
  }

  function makeSmoke(initialLife) {
    const life = typeof initialLife === 'number' ? initialLife : 0;
    return {
      life,
      maxLife: rand(6.8, 9.8),
      x0: 0.847 + rand(-0.004, 0.004),
      y0: 0.034 + rand(-0.003, 0.003),
      vx: rand(0.0075, 0.0135),   // 与树冠风向一致：向右上方轻飘
      vy: rand(-0.0065, -0.0105),
      r0: rand(0.006, 0.010),
      r1: rand(0.032, 0.046),
      phase: rand(0, Math.PI * 2),
      alphaPeak: rand(0.09, 0.15)
    };
  }

  function makeLeaf(initialProgress) {
    const prog = typeof initialProgress === 'number' ? initialProgress : 0;
    // 从几处树冠或左上风口偶发飘出
    const origins = [
      [0.24, 0.14],
      [0.39, 0.36],
      [0.52, 0.12],
      [0.61, 0.39],
      [0.10, 0.18]
    ];
    const pick = origins[Math.floor(Math.random() * origins.length)];
    const maxLife = rand(8.5, 13.5);
    const vx = rand(0.016, 0.026);
    const vy = rand(0.009, 0.015);
    return {
      life: prog * maxLife,
      maxLife,
      x: pick[0] + rand(-0.03, 0.03) + vx * prog * maxLife,
      y: pick[1] + rand(-0.02, 0.02) + vy * prog * maxLife,
      vx,
      vy,
      swayAmp: rand(0.004, 0.009),
      swayFreq: rand(1.4, 2.3),
      phase: rand(0, Math.PI * 2),
      rot: rand(0, Math.PI * 2),
      rotSpeed: rand(-1.3, 1.3),
      size: rand(0.0028, 0.0044),
      alphaMax: rand(0.28, 0.44),
      color: Math.random() < 0.55 ? '138, 144, 114' : '156, 140, 110'
    };
  }

  function resizeCanvas() {
    if (!dom.canvas) return;
    // 读取未受 CSS scale 影响的布局尺寸，避免地图缩放时反复重分配 Canvas
    const layoutW = dom.canvas.clientWidth || 1280;
    const layoutH = dom.canvas.clientHeight || 720;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const targetW = Math.max(320, Math.round(layoutW * dpr));
    const targetH = Math.max(180, Math.round(layoutH * dpr));
    if (dom.canvas.width !== targetW || dom.canvas.height !== targetH) {
      dom.canvas.width = targetW;
      dom.canvas.height = targetH;
      width = targetW;
      height = targetH;
    }
  }

  function tracePolygon(ctx, pts) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 1) {
      const px = pts[i][0] * width;
      const py = pts[i][1] * height;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawWaterGlints(ctx, dt) {
    ctx.save();
    ctx.beginPath();
    WATER_POLYGONS.forEach((pts) => {
      for (let i = 0; i < pts.length; i += 1) {
        const px = pts[i][0] * width;
        const py = pts[i][1] * height;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    });
    ctx.clip();

    // 河道轴向（约 -34deg 斜向微弱反光条）
    const angle = -0.59;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    waterGlints.forEach((g) => {
      g.u = (g.u + g.speed * dt) % 1;
      const poly = WATER_POLYGONS[g.polyIdx];
      let x, y;
      if (g.polyIdx === 0) {
        // 桥下水池内插值
        x = (0.618 + g.u * 0.145 + (g.v - 0.5) * 0.04) * width;
        y = (0.715 - g.u * 0.102 + (g.v - 0.5) * 0.055) * height;
      } else {
        // 桥右上河道内插值
        x = (0.798 + g.u * 0.195) * width;
        y = (0.535 - g.u * 0.145 + (g.v - 0.5) * 0.075) * height;
      }

      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 1.15 + g.phase);
      const alpha = g.alphaMax * (0.25 + 0.75 * pulse) * Math.sin(g.u * Math.PI);
      if (alpha <= 0.005) return;

      const halfLen = g.len * width * 0.5;
      const x1 = x - cosA * halfLen;
      const y1 = y - sinA * halfLen;
      const x2 = x + cosA * halfLen;
      const y2 = y + sinA * halfLen;

      const grad = ctx.createLinearGradient(x1, y1, x2, y2);
      grad.addColorStop(0, 'rgba(220, 234, 244, 0)');
      grad.addColorStop(0.5, 'rgba(220, 234, 244, ' + alpha.toFixed(3) + ')');
      grad.addColorStop(1, 'rgba(220, 234, 244, 0)');

      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(1, height * 0.0024);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    });

    ctx.restore();
  }

  function drawSoftWisp(ctx, x, y, r, rgbaPrefix, alpha) {
    if (alpha <= 0.003 || r <= 0.5) return;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, rgbaPrefix + alpha.toFixed(3) + ')');
    grad.addColorStop(0.55, rgbaPrefix + (alpha * 0.42).toFixed(3) + ')');
    grad.addColorStop(1, rgbaPrefix + '0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSteamAndSmoke(ctx, dt) {
    // 1) 老陈面馆门口淡热气
    for (let i = 0; i < steamParticles.length; i += 1) {
      const p = steamParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        steamParticles[i] = makeSteam(0);
        continue;
      }
      const t = p.life / p.maxLife;
      const envelope = t < 0.22 ? (t / 0.22) : (1 - (t - 0.22) / 0.78);
      const sway = Math.sin(elapsed * 1.4 + p.phase) * 0.0035 * t;
      const x = (p.x0 + p.vx * p.life + sway) * width;
      const y = (p.y0 + p.vy * p.life) * height;
      const r = (p.r0 + (p.r1 - p.r0) * t) * width;
      drawSoftWisp(ctx, x, y, r, 'rgba(242, 247, 252, ', p.alphaPeak * envelope);
    }

    // 2) 老厂区红砖烟囱极淡烟雾
    for (let i = 0; i < smokeParticles.length; i += 1) {
      const p = smokeParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        smokeParticles[i] = makeSmoke(0);
        continue;
      }
      const t = p.life / p.maxLife;
      const envelope = t < 0.16 ? (t / 0.16) : Math.pow(1 - (t - 0.16) / 0.84, 1.25);
      const wave = Math.sin(elapsed * 0.75 + p.phase) * 0.004 * t;
      const x = (p.x0 + p.vx * p.life + wave) * width;
      const y = (p.y0 + p.vy * p.life) * height;
      const r = (p.r0 + (p.r1 - p.r0) * t) * width;
      drawSoftWisp(ctx, x, y, r, 'rgba(206, 214, 222, ', p.alphaPeak * envelope);
    }
  }

  function drawLeaves(ctx, dt) {
    // 偶发补充落叶（同时在屏最多 3 片，保持克制安静）
    leafSpawnCooldown -= dt;
    if (leafSpawnCooldown <= 0 && leafParticles.length < 3) {
      leafParticles.push(makeLeaf(0));
      leafSpawnCooldown = rand(2.8, 5.6);
    }

    for (let i = leafParticles.length - 1; i >= 0; i -= 1) {
      const lf = leafParticles[i];
      lf.life += dt;
      if (lf.life >= lf.maxLife || lf.x > 1.04 || lf.y > 1.04) {
        leafParticles.splice(i, 1);
        continue;
      }

      const t = lf.life / lf.maxLife;
      const flutter = Math.sin(elapsed * lf.swayFreq + lf.phase);
      lf.x += (lf.vx + flutter * lf.swayAmp * 0.45) * dt;
      lf.y += (lf.vy + Math.cos(elapsed * lf.swayFreq * 0.8 + lf.phase) * lf.swayAmp * 0.5) * dt;
      lf.rot += lf.rotSpeed * dt;

      const fadeIn = Math.min(1, t / 0.14);
      const fadeOut = Math.min(1, (1 - t) / 0.22);
      const alpha = lf.alphaMax * fadeIn * fadeOut;

      const px = lf.x * width;
      const py = lf.y * height;
      const rx = Math.max(2.2, lf.size * width);
      const ry = rx * 0.52;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(lf.rot);
      ctx.fillStyle = 'rgba(' + lf.color + ', ' + alpha.toFixed(3) + ')';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function spawnBirdFlock() {
    const count = Math.random() < 0.58 ? 2 : 1;
    // 沿屋顶上方高空从左上/左中斜向右上方掠过
    const baseY = rand(0.08, 0.34);
    const vx = rand(0.068, 0.092);
    const vy = rand(-0.022, -0.008);
    for (let i = 0; i < count; i += 1) {
      birdParticles.push({
        x: -0.03 - i * rand(0.024, 0.042),
        y: baseY + i * rand(-0.018, 0.024),
        vx: vx * rand(0.95, 1.05),
        vy: vy + rand(-0.004, 0.004),
        span: rand(0.0048, 0.0066),
        flapFreq: rand(6.4, 8.2),
        phase: rand(0, Math.PI * 2),
        alphaMax: rand(0.42, 0.58)
      });
    }
  }

  function drawBirds(ctx, dt) {
    birdSpawnCooldown -= dt;
    if (birdSpawnCooldown <= 0 && birdParticles.length === 0) {
      spawnBirdFlock();
      birdSpawnCooldown = rand(10.0, 20.0);
    }

    for (let i = birdParticles.length - 1; i >= 0; i -= 1) {
      const b = birdParticles[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x > 1.06 || b.y < -0.06 || b.y > 1.06) {
        birdParticles.splice(i, 1);
        continue;
      }

      const edgeFade = Math.min(1, Math.max(0, Math.min((b.x + 0.02) / 0.10, (1.04 - b.x) / 0.12)));
      const alpha = b.alphaMax * edgeFade;
      if (alpha <= 0.01) continue;

      const px = b.x * width;
      const py = b.y * height;
      const halfSpan = Math.max(3.5, b.span * width);
      const wingLift = Math.sin(elapsed * b.flapFreq + b.phase) * halfSpan * 0.55;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.atan2(b.vy * height, b.vx * width) * 0.45);
      ctx.strokeStyle = 'rgba(30, 38, 46, ' + alpha.toFixed(3) + ')';
      ctx.lineWidth = Math.max(1.1, height * 0.0018);
      ctx.lineCap = 'round';
      ctx.beginPath();
      // 极简双翼弧线剪影
      ctx.moveTo(-halfSpan, -wingLift);
      ctx.quadraticCurveTo(-halfSpan * 0.42, -halfSpan * 0.25 - wingLift * 0.5, 0, 0);
      ctx.quadraticCurveTo(halfSpan * 0.42, -halfSpan * 0.25 - wingLift * 0.5, halfSpan, -wingLift);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 以 ~12 FPS 节流轻微驱动 SVG feTurbulence，产生柔和连续水波且极低 CPU 占用
  function stepWaterTurbulence(dt) {
    if (!dom.turbEl) return;
    turbAcc += dt;
    if (turbAcc < 0.085) return;
    turbAcc = 0;

    const bfX = 0.0175 + Math.sin(elapsed * 0.55) * 0.0022;
    const bfY = 0.056 + Math.cos(elapsed * 0.48) * 0.0045;
    dom.turbEl.setAttribute('baseFrequency', bfX.toFixed(4) + ' ' + bfY.toFixed(4));
  }

  function init() {
    if (initialized) return;
    initialized = true;

    dom.canvas = document.getElementById('map-ambient-canvas');
    dom.ctx = dom.canvas ? dom.canvas.getContext('2d') : null;
    dom.treesLayer = document.getElementById('ambient-trees-layer');
    dom.turbEl = document.getElementById('canal-water-turb');

    buildTreeLayers();
    seedParticles();
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
  }

  function step(dt, reducedMotion) {
    if (!initialized) init();
    if (!dom.ctx || !dom.canvas) return;

    resizeCanvas();
    dom.ctx.clearRect(0, 0, width, height);

    if (reducedMotion) return;

    elapsed += dt;
    stepWaterTurbulence(dt);
    drawWaterGlints(dom.ctx, dt);
    drawSteamAndSmoke(dom.ctx, dt);
    drawLeaves(dom.ctx, dt);
    drawBirds(dom.ctx, dt);
  }

  function clear() {
    if (dom.ctx && dom.canvas) {
      dom.ctx.clearRect(0, 0, width, height);
    }
  }

  window.LinAnMapAmbient = {
    init,
    step,
    clear,
    getStats() {
      return {
        treeCount: TREE_CANOPIES.length,
        waterPolyCount: WATER_POLYGONS.length,
        steamCount: steamParticles.length,
        smokeCount: smokeParticles.length,
        leafCount: leafParticles.length,
        birdCount: birdParticles.length,
        turbFreq: dom.turbEl ? dom.turbEl.getAttribute('baseFrequency') : null
      };
    }
  };
})();
