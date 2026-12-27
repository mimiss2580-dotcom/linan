/* ============================================================
   《林岸》2.5D 县城地图模块（零外部依赖）
   - 地图底图层 / 环境微动效层 / 动态 NPC 层 / 地点热区图标层 严格分离
   - 解锁/未开放状态实时读取全局 gameState.unlockedLocations
   - NPC 与小动物沿配置路径平滑折返、自动水平翻转、按 Y 坐标深度排序且不遮挡标签
   ============================================================ */

(function () {
  'use strict';

  const ZOOM_MIN = 1.0;
  const ZOOM_MAX = 2.2;
  const ZOOM_STEP = 0.28;
  const DRAG_THRESHOLD_PX = 6;

  let toastTimer = null;
  let enterHandler = null;
  let rafId = null;
  let lastFrameTs = 0;
  let actorStates = [];
  let townGraphAdj = null;
  let cameraBound = false;
  let debugPathsVisible = false;
  let debugKeyBound = false;

  const cam = {
    scale: 1,
    tx: 0,
    ty: 0,
    targetScale: 1,
    targetTx: 0,
    targetTy: 0,
    isDragging: false,
    dragPointerId: null,
    dragStartX: 0,
    dragStartY: 0,
    dragOriginTx: 0,
    dragOriginTy: 0,
    dragMoved: false,
    suppressClickUntil: 0
  };

  const dom = {
    stage: null,
    layerMap: null,
    mapCanvas: null,
    mapWorld: null,
    mapBgImage: null,
    mapActorsLayer: null,
    mapDebugLayer: null,
    mapDebugBadge: null,
    mapNodesLayer: null,
    mapTitle: null,
    mapWeather: null,
    mapToast: null,
    zoomInBtn: null,
    zoomOutBtn: null,
    zoomResetBtn: null
  };

  function resolveDom() {
    dom.stage = document.getElementById('stage');
    dom.layerMap = document.getElementById('layer-map');
    dom.mapCanvas = document.getElementById('map-canvas');
    dom.mapWorld = document.getElementById('map-world');
    dom.mapBgImage = document.getElementById('map-bg-image');
    dom.mapActorsLayer = document.getElementById('map-actors-layer');
    dom.mapDebugLayer = document.getElementById('map-debug-layer');
    dom.mapDebugBadge = document.getElementById('map-debug-badge');
    dom.mapNodesLayer = document.getElementById('map-nodes-layer');
    dom.mapTitle = document.getElementById('map-title-text');
    dom.mapWeather = document.getElementById('map-weather-tag');
    dom.mapToast = document.getElementById('map-toast');
    dom.zoomInBtn = document.getElementById('map-zoom-in');
    dom.zoomOutBtn = document.getElementById('map-zoom-out');
    dom.zoomResetBtn = document.getElementById('map-zoom-reset');
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function getUnlockedList() {
    const state = window.gameState;
    if (state && Array.isArray(state.unlockedLocations)) {
      return state.unlockedLocations;
    }
    return [];
  }

  function isUnlocked(locationId) {
    return getUnlockedList().includes(locationId);
  }

  function showToast(message) {
    if (!dom.mapToast) return;
    if (toastTimer != null) {
      window.clearTimeout(toastTimer);
      toastTimer = null;
    }
    dom.mapToast.textContent = message;
    dom.mapToast.classList.add('is-visible');

    toastTimer = window.setTimeout(() => {
      dom.mapToast.classList.remove('is-visible');
      toastTimer = null;
    }, 1600);
  }

  function hideToast() {
    if (toastTimer != null) {
      window.clearTimeout(toastTimer);
      toastTimer = null;
    }
    if (dom.mapToast) {
      dom.mapToast.classList.remove('is-visible');
    }
  }

  function loadMapBackground(url) {
    if (!dom.mapBgImage || !url) return;
    dom.mapBgImage.addEventListener('load', () => {
      if (dom.mapBgImage.naturalWidth > 0) {
        dom.mapBgImage.classList.add('is-loaded');
      }
    }, { once: true });
    dom.mapBgImage.addEventListener('error', () => {
      dom.mapBgImage.classList.remove('is-loaded');
    }, { once: true });
    dom.mapBgImage.src = url;
    if (dom.mapBgImage.complete && dom.mapBgImage.naturalWidth > 0) {
      dom.mapBgImage.classList.add('is-loaded');
    }
  }

  function handleNodeActivate(loc, unlocked) {
    if (!unlocked) {
      const mapData = window.LINAN_MAP_DATA;
      showToast((mapData && mapData.lockedHint) || '暂未开放');
      return;
    }
    hideToast();
    if (typeof enterHandler === 'function') {
      enterHandler(loc);
    }
  }

  function renderNodes() {
    const mapData = window.LINAN_MAP_DATA;
    if (!dom.mapNodesLayer || !mapData || !Array.isArray(mapData.locations)) return;

    dom.mapNodesLayer.innerHTML = '';

    mapData.locations.forEach((loc) => {
      const unlocked = isUnlocked(loc.id);
      const node = document.createElement('button');
      node.type = 'button';
      node.className = 'map-node ' + (unlocked ? 'map-node--unlocked' : 'map-node--locked');
      node.dataset.locationId = loc.id;
      node.dataset.state = unlocked ? 'unlocked' : 'locked';
      node.style.left = loc.x + '%';
      node.style.top = loc.y + '%';
      node.style.width = (loc.zoneW || 22) + '%';
      node.style.height = (loc.zoneH || 24) + '%';

      const fullLabel = loc.subLabel ? loc.name + ' · ' + loc.subLabel : loc.name;
      node.setAttribute('aria-label', fullLabel + (unlocked ? '（已解锁）' : '（暂未开放）'));

      const glow = document.createElement('span');
      glow.className = 'map-node-glow';
      glow.setAttribute('aria-hidden', 'true');
      node.appendChild(glow);

      const anchor = document.createElement('span');
      anchor.className = 'map-node-anchor';

      const pin = document.createElement('span');
      pin.className = 'map-node-pin';
      pin.setAttribute('aria-hidden', 'true');

      const ring = document.createElement('span');
      ring.className = 'map-node-ring';
      pin.appendChild(ring);

      const core = document.createElement('span');
      core.className = 'map-node-core';
      pin.appendChild(core);

      const tag = document.createElement('span');
      tag.className = 'map-node-label';

      const nameEl = document.createElement('span');
      nameEl.className = 'map-node-name';
      nameEl.textContent = loc.name;
      tag.appendChild(nameEl);

      if (loc.subLabel) {
        const subEl = document.createElement('span');
        subEl.className = 'map-node-sub';
        subEl.textContent = loc.subLabel;
        tag.appendChild(subEl);
      }

      const statusEl = document.createElement('span');
      statusEl.className = 'map-node-status';
      statusEl.textContent = unlocked ? '可进入' : '未开放';
      tag.appendChild(statusEl);

      anchor.appendChild(pin);
      anchor.appendChild(tag);
      node.appendChild(anchor);

      node.addEventListener('click', () => handleNodeActivate(loc, unlocked));
      dom.mapNodesLayer.appendChild(node);
    });
  }

  /* ---------- 动态 NPC 与小动物路径系统 ---------- */
  function buildPathMetrics(points) {
    const segLens = [];
    const cumDists = [0];
    let total = 0;
    for (let i = 0; i < points.length - 1; i += 1) {
      const dx = points[i + 1].x - points[i].x;
      const dy = points[i + 1].y - points[i].y;
      const len = Math.hypot(dx, dy);
      segLens.push(len);
      total += len;
      cumDists.push(total);
    }
    return { segLens, cumDists, total: Math.max(total, 0.001) };
  }

  function randomPause(range) {
    const min = Array.isArray(range) && typeof range[0] === 'number' ? range[0] : 1.5;
    const max = Array.isArray(range) && typeof range[1] === 'number' ? range[1] : 3.0;
    return min + Math.random() * Math.max(0, max - min);
  }

  function samplePath(points, metrics, dist, dir) {
    const clamped = Math.max(0, Math.min(metrics.total, dist));
    let acc = 0;
    for (let i = 0; i < metrics.segLens.length; i += 1) {
      const len = metrics.segLens[i];
      if (acc + len >= clamped || i === metrics.segLens.length - 1) {
        const localT = len > 0 ? (clamped - acc) / len : 0;
        const p0 = points[i];
        const p1 = points[i + 1];
        const x = p0.x + (p1.x - p0.x) * localT;
        const y = p0.y + (p1.y - p0.y) * localT;
        const dx = (p1.x - p0.x) * dir;
        return { x, y, dx };
      }
      acc += len;
    }
    const last = points[points.length - 1];
    return { x: last.x, y: last.y, dx: dir };
  }

  function setActorFrame(actor, index) {
    if (!actor.frameEls || actor.frameEls.length === 0) return;
    if (actor.idleEl) {
      actor.idleEl.classList.remove('is-frame-active');
    }
    const safeIdx = ((index % actor.frameEls.length) + actor.frameEls.length) % actor.frameEls.length;
    if (actor.frameIndex === safeIdx && actor.el.dataset.frame === String(safeIdx)) return;
    if (actor.frameIndex >= 0 && actor.frameEls[actor.frameIndex]) {
      actor.frameEls[actor.frameIndex].classList.remove('is-frame-active');
    }
    actor.frameIndex = safeIdx;
    actor.frameEls[safeIdx].classList.add('is-frame-active');
    actor.el.dataset.frame = String(safeIdx);
  }

  function showActorIdleSprite(actor) {
    if (actor.idleEl) {
      if (actor.frameIndex >= 0 && actor.frameEls[actor.frameIndex]) {
        actor.frameEls[actor.frameIndex].classList.remove('is-frame-active');
      }
      actor.idleEl.classList.add('is-frame-active');
      actor.el.dataset.frame = 'idle';
      return;
    }
    if (actor.frameEls && actor.frameEls.length > 0) {
      setActorFrame(actor, actor.idleFrame);
    }
  }

  function setActorMotion(actor, mode) {
    if (actor.motion === mode) return;
    actor.motion = mode;
    actor.el.dataset.motion = mode;
    if (mode === 'idle') {
      actor.frameAccum = 0;
      showActorIdleSprite(actor);
    } else if ((mode === 'walk' || mode === 'drive') && actor.frameEls && actor.frameEls.length > 0) {
      setActorFrame(actor, actor.frameIndex >= 0 ? actor.frameIndex : 0);
    }
  }

  function advanceActorFrames(actor, dt) {
    if (!actor.frameEls || actor.frameEls.length <= 1) return;
    actor.frameAccum += dt * actor.walkFps;
    if (actor.frameAccum >= 1) {
      const steps = Math.floor(actor.frameAccum);
      actor.frameAccum -= steps;
      setActorFrame(actor, actor.frameIndex + steps);
    }
  }

  function applyActorPosition(actor, pos) {
    actor.el.style.left = pos.x.toFixed(3) + '%';
    actor.el.style.top = pos.y.toFixed(3) + '%';
    // 按屏幕纵向坐标控制前后遮挡层级（处于独立的 #map-actors-layer 内，不会盖过地点标签）
    actor.el.style.zIndex = String(Math.round(pos.y * 10));
    actor.el.dataset.facing = actor.facing < 0 ? 'left' : 'right';
    actor.flipEl.style.transform = 'scaleX(' + actor.facing + ')';
  }

  /* ---------- 安全道路节点图与最短路径寻路（Dijkstra） ---------- */
  function buildTownGraph() {
    const mapData = window.LINAN_MAP_DATA;
    const graph = mapData && mapData.townGraph;
    townGraphAdj = {};
    if (!graph || !graph.nodes || !Array.isArray(graph.edges)) return;

    Object.keys(graph.nodes).forEach((id) => {
      townGraphAdj[id] = [];
    });

    graph.edges.forEach((pair) => {
      if (!Array.isArray(pair) || pair.length < 2) return;
      const a = pair[0];
      const b = pair[1];
      const na = graph.nodes[a];
      const nb = graph.nodes[b];
      if (!na || !nb) return;
      const w = Math.hypot(nb.x - na.x, nb.y - na.y);
      townGraphAdj[a].push({ to: b, w });
      townGraphAdj[b].push({ to: a, w });
    });
  }

  function getGraphNode(nodeId) {
    const graph = window.LINAN_MAP_DATA && window.LINAN_MAP_DATA.townGraph;
    return graph && graph.nodes ? graph.nodes[nodeId] || null : null;
  }

  function findGraphPath(startId, goalId) {
    if (!townGraphAdj || !townGraphAdj[startId] || !townGraphAdj[goalId]) return null;
    if (startId === goalId) return [startId];

    const dist = {};
    const prev = {};
    const visited = {};
    const queue = [];

    Object.keys(townGraphAdj).forEach((id) => {
      dist[id] = Infinity;
    });
    dist[startId] = 0;
    queue.push(startId);

    while (queue.length > 0) {
      let bestIdx = 0;
      for (let i = 1; i < queue.length; i += 1) {
        if (dist[queue[i]] < dist[queue[bestIdx]]) bestIdx = i;
      }
      const cur = queue.splice(bestIdx, 1)[0];
      if (visited[cur]) continue;
      visited[cur] = true;
      if (cur === goalId) break;

      const neighbors = townGraphAdj[cur] || [];
      for (let i = 0; i < neighbors.length; i += 1) {
        const edge = neighbors[i];
        const nd = dist[cur] + edge.w;
        if (nd < dist[edge.to]) {
          dist[edge.to] = nd;
          prev[edge.to] = cur;
          queue.push(edge.to);
        }
      }
    }

    if (!Number.isFinite(dist[goalId])) return null;
    const out = [];
    let p = goalId;
    while (p) {
      out.unshift(p);
      p = prev[p];
    }
    return out;
  }

  function pickWeightedGoal(goals, currentId, prevId) {
    if (!Array.isArray(goals) || goals.length === 0) return null;
    let candidates = goals.filter((g) => g.node !== currentId && findGraphPath(currentId, g.node));
    if (candidates.length === 0) return null;

    // 有多个可选目的地时，尽量避免立刻原路折返到上一个出发点
    const nonBacktrack = candidates.filter((g) => g.node !== prevId);
    if (nonBacktrack.length > 0) {
      candidates = nonBacktrack;
    }

    let totalW = 0;
    candidates.forEach((g) => {
      totalW += typeof g.weight === 'number' && g.weight > 0 ? g.weight : 1;
    });
    let r = Math.random() * totalW;
    for (let i = 0; i < candidates.length; i += 1) {
      const w = typeof candidates[i].weight === 'number' && candidates[i].weight > 0 ? candidates[i].weight : 1;
      r -= w;
      if (r <= 0) return candidates[i].node;
    }
    return candidates[candidates.length - 1].node;
  }

  function pickSpawnNode(actor) {
    const curNode = getGraphNode(actor.hiddenAtNode);
    // 若是从店铺/菜市场/面馆门口淡出进去的，高概率从同一扇门出来
    if (curNode && curNode.poi === 'shop' && Math.random() < actor.reenterSameShopChance) {
      return actor.hiddenAtNode;
    }

    const pool = Array.isArray(actor.spawnNodes) && actor.spawnNodes.length > 0
      ? actor.spawnNodes
      : [actor.currentNode];
    const edgePool = pool.filter((id) => {
      const n = getGraphNode(id);
      return n && n.poi === 'edge';
    });
    const activePool = edgePool.length > 0 ? edgePool : pool;
    const others = activePool.filter((id) => id !== actor.hiddenAtNode);
    const pickFrom = others.length > 0 ? others : activePool;
    return pickFrom[Math.floor(Math.random() * pickFrom.length)];
  }

  function assignGraphRoute(actor, targetNodeId) {
    const nodeIds = findGraphPath(actor.currentNode, targetNodeId);
    if (!nodeIds || nodeIds.length < 2) return false;
    const pts = nodeIds.map((id) => {
      const n = getGraphNode(id);
      return { x: n.x, y: n.y };
    });
    actor.prevNode = actor.currentNode;
    actor.goalNode = targetNodeId;
    actor.routePoints = pts;
    actor.routeMetrics = buildPathMetrics(pts);
    actor.dist = 0;
    actor.aiState = 'walking';
    actor.el.dataset.aiState = 'walking';
    actor.el.dataset.goal = targetNodeId;
    return true;
  }

  function assignPetRoamTarget(actor, targetIdx) {
    const spots = actor.roamSpots;
    if (!Array.isArray(spots) || spots.length < 2 || targetIdx === actor.spotIndex) return false;
    const pts = [];
    const step = targetIdx > actor.spotIndex ? 1 : -1;
    // 沿安全点序逐步移动，确保河边步道等长廊路径不切角撞栏杆
    for (let i = actor.spotIndex; i !== targetIdx + step; i += step) {
      pts.push({ x: spots[i].x, y: spots[i].y });
    }
    actor.targetSpotIndex = targetIdx;
    actor.routePoints = pts;
    actor.routeMetrics = buildPathMetrics(pts);
    actor.dist = 0;
    actor.aiState = 'walking';
    actor.el.dataset.aiState = 'walking';
    actor.el.dataset.goal = 'spot_' + targetIdx;
    return true;
  }

  function setActorAiState(actor, aiState, goalLabel) {
    actor.aiState = aiState;
    actor.el.dataset.aiState = aiState;
    if (typeof goalLabel === 'string') {
      actor.el.dataset.goal = goalLabel;
    }
  }

  function setupActors() {
    const mapData = window.LINAN_MAP_DATA;
    if (!dom.mapActorsLayer || !mapData || !Array.isArray(mapData.actors)) return;

    buildTownGraph();
    dom.mapActorsLayer.innerHTML = '';
    actorStates = [];

    // 渲染前景局部遮挡层（电线杆、交通牌、桥前栏杆），与 NPC 同层按脚底 baseY 排序避免穿模
    const bgUrl = (mapData.assets && mapData.assets.bg) || 'assets/bg/town_map.png';
    if (Array.isArray(mapData.occluders)) {
      mapData.occluders.forEach((occ) => {
        if (!occ || !occ.clip) return;
        const occImg = document.createElement('img');
        occImg.className = 'map-occluder map-occluder--' + occ.id;
        occImg.dataset.occluderId = occ.id;
        occImg.src = bgUrl;
        occImg.alt = '';
        occImg.decoding = 'async';
        occImg.draggable = false;
        occImg.style.clipPath = occ.clip;
        occImg.style.webkitClipPath = occ.clip;
        occImg.style.zIndex = String(Math.round((occ.baseY || 0) * 10));
        dom.mapActorsLayer.appendChild(occImg);
      });
    }

    mapData.actors.forEach((cfg) => {
      const aiMode = cfg.aiMode || cfg.loopMode || 'pingpong';
      const isStationary = aiMode === 'stationary';
      const isPoiGraph = aiMode === 'poi_graph';
      const isPetRoam = aiMode === 'pet_roam';

      if (isPoiGraph && !getGraphNode(cfg.startNode)) return;
      if (isPetRoam && (!Array.isArray(cfg.roamSpots) || cfg.roamSpots.length < 2)) return;
      if (!isStationary && !isPoiGraph && !isPetRoam && (!Array.isArray(cfg.path) || cfg.path.length < 2)) return;

      const metrics = (!isStationary && !isPoiGraph && !isPetRoam) ? buildPathMetrics(cfg.path) : null;
      const kind = cfg.kind || 'human';

      const el = document.createElement('div');
      el.className = 'map-actor map-actor--' + cfg.id + ' map-actor-kind--' + kind;
      el.dataset.actorId = cfg.id;
      el.dataset.kind = kind;
      el.dataset.loopMode = aiMode;
      el.dataset.aiMode = aiMode;
      el.style.height = (cfg.heightPct || 5.2) + '%';
      el.style.setProperty('--gait-duration', (cfg.gaitSec || 0.68) + 's');

      const shadowEl = document.createElement('span');
      shadowEl.className = 'map-actor-shadow';
      shadowEl.style.width = Math.round((cfg.shadowW || 0.7) * 100) + '%';

      const flipEl = document.createElement('div');
      flipEl.className = 'map-actor-flip';

      const leanEl = document.createElement('div');
      leanEl.className = 'map-actor-lean';

      const gaitEl = document.createElement('div');
      gaitEl.className = 'map-actor-gait';
      if (cfg.filter) {
        gaitEl.style.filter = cfg.filter;
      }

      const hasFrames = !isStationary && Array.isArray(cfg.frames) && cfg.frames.length > 0;
      const frameEls = [];
      let idleEl = null;

      if (hasFrames) {
        el.dataset.animated = 'frames';
        cfg.frames.forEach((srcUrl, idx) => {
          const img = document.createElement('img');
          img.className = 'map-actor-img map-actor-frame' + (idx === 0 ? ' map-actor-frame--base' : '');
          img.src = srcUrl;
          img.alt = '';
          img.decoding = 'async';
          img.draggable = false;
          gaitEl.appendChild(img);
          frameEls.push(img);
        });
        if (cfg.idleSprite) {
          idleEl = document.createElement('img');
          idleEl.className = 'map-actor-img map-actor-frame map-actor-frame--idle';
          idleEl.src = cfg.idleSprite;
          idleEl.alt = '';
          idleEl.decoding = 'async';
          idleEl.draggable = false;
          gaitEl.appendChild(idleEl);
        }
      } else {
        el.dataset.animated = isStationary ? 'stationary' : 'single';
        const img = document.createElement('img');
        img.className = 'map-actor-img';
        img.src = cfg.idleSprite || cfg.sprite;
        img.alt = '';
        img.decoding = 'async';
        img.draggable = false;
        gaitEl.appendChild(img);
      }

      leanEl.appendChild(gaitEl);
      flipEl.appendChild(leanEl);
      el.appendChild(shadowEl);
      el.appendChild(flipEl);
      dom.mapActorsLayer.appendChild(el);

      const idleFrame = typeof cfg.idleFrame === 'number' ? cfg.idleFrame : 1;
      const initialDelay = typeof cfg.initialDelay === 'number' && cfg.initialDelay > 0 ? cfg.initialDelay : 0;

      let initialPos;
      let startDist = 0;
      const startSpotIdx = isPetRoam
        ? Math.max(0, Math.min(cfg.roamSpots.length - 1, typeof cfg.startSpotIndex === 'number' ? cfg.startSpotIndex : 0))
        : 0;

      if (isStationary) {
        initialPos = { x: cfg.x, y: cfg.y, dx: cfg.facing || 1 };
      } else if (isPoiGraph) {
        const sn = getGraphNode(cfg.startNode);
        initialPos = { x: sn.x, y: sn.y, dx: cfg.facing || 1 };
      } else if (isPetRoam) {
        const sp = cfg.roamSpots[startSpotIdx];
        initialPos = { x: sp.x, y: sp.y, dx: cfg.facing || 1 };
      } else {
        startDist = metrics.total * (typeof cfg.startProgress === 'number' ? cfg.startProgress : 0);
        initialPos = samplePath(cfg.path, metrics, startDist, 1);
      }

      const state = {
        id: cfg.id,
        kind,
        aiMode,
        loopMode: aiMode,
        path: cfg.path || null,
        metrics,
        speed: cfg.speed || 2,
        pauseRange: cfg.pauseRange || [1.8, 3.6],
        cooldownRange: cfg.cooldownRange || [5.0, 14.0],
        respawnRange: cfg.respawnRange || [4.0, 10.0],
        filterVariants: Array.isArray(cfg.filterVariants) ? cfg.filterVariants : null,
        filterVariantIdx: 0,
        midStopChance: typeof cfg.midStopChance === 'number' ? cfg.midStopChance : 0.55,
        dist: startDist,
        dir: 1,
        facing: typeof cfg.facing === 'number' ? cfg.facing : (initialPos.dx < -0.001 ? -1 : 1),
        pauseLeft: typeof cfg.startPause === 'number' ? cfg.startPause : 0,
        respawnLeft: initialDelay,
        cooldownLeft: initialDelay,
        lastStoppedWp: -1,
        // poi_graph 状态
        currentNode: cfg.startNode || null,
        prevNode: null,
        goalNode: null,
        hiddenAtNode: cfg.startNode || null,
        spawnNodes: cfg.spawnNodes || null,
        enterHideNodes: cfg.enterHideNodes || [],
        enterHideChance: cfg.enterHideChance || {},
        reenterSameShopChance: typeof cfg.reenterSameShopChance === 'number' ? cfg.reenterSameShopChance : 0.78,
        goals: cfg.goals || [],
        routePoints: null,
        routeMetrics: null,
        // pet_roam 状态
        roamSpots: cfg.roamSpots || null,
        spotIndex: startSpotIdx,
        targetSpotIndex: startSpotIdx,
        aiState: 'idle',
        motion: '',
        frameEls,
        idleEl,
        frameIndex: -1,
        frameAccum: 0,
        idleFrame,
        walkFps: cfg.walkFps || 6.4,
        el,
        shadowEl,
        flipEl,
        gaitEl
      };

      applyActorPosition(state, initialPos);

      if (prefersReducedMotion() || isStationary) {
        el.dataset.frame = 'idle';
        setActorAiState(state, 'idle', isPoiGraph ? cfg.startNode : '');
        setActorMotion(state, 'idle');
      } else if (isPoiGraph) {
        if (initialDelay > 0) {
          el.classList.add('is-offstage');
          setActorAiState(state, 'hidden_cooldown', '');
          setActorMotion(state, 'idle');
        } else if (state.pauseLeft > 0) {
          setActorAiState(state, 'idle', cfg.startNode);
          setActorMotion(state, 'idle');
        } else {
          const firstGoal = pickWeightedGoal(state.goals, state.currentNode, null);
          if (firstGoal && assignGraphRoute(state, firstGoal)) {
            if (hasFrames) setActorFrame(state, 0);
            setActorMotion(state, 'walk');
          } else {
            setActorAiState(state, 'idle', cfg.startNode);
            setActorMotion(state, 'idle');
          }
        }
      } else if (isPetRoam) {
        state.pauseLeft = typeof cfg.startPause === 'number' ? cfg.startPause : randomPause(state.pauseRange);
        setActorAiState(state, 'idle', 'spot_' + startSpotIdx);
        setActorMotion(state, 'idle');
      } else if (initialDelay > 0 && aiMode === 'oneway') {
        el.classList.add('is-offstage');
        if (hasFrames) setActorFrame(state, 0);
        setActorAiState(state, 'hidden_cooldown', 'edge_exit');
        setActorMotion(state, 'idle');
      } else {
        if (hasFrames) setActorFrame(state, 0);
        setActorAiState(state, kind === 'vehicle' ? 'driving' : 'walking', 'edge_exit');
        setActorMotion(state, kind === 'vehicle' ? 'drive' : 'walk');
      }

      actorStates.push(state);
    });

    renderDebugOverlay();
  }

  /* ---------- 临时路径与兴趣点（POI）调试层（按 D 键切换） ---------- */
  function createSvgEl(tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs).forEach((k) => el.setAttribute(k, String(attrs[k])));
    return el;
  }

  function renderDebugOverlay() {
    const mapData = window.LINAN_MAP_DATA;
    if (!dom.mapDebugLayer || !mapData) return;

    dom.mapDebugLayer.innerHTML = '';

    // 16:9 等比视图坐标换算（0..100% -> 0..160 / 0..90，避免圆点与文字被横向拉伸）
    const sx = (pctX) => Number((pctX * 1.6).toFixed(3));
    const sy = (pctY) => Number((pctY * 0.9).toFixed(3));

    // 1) 前景遮挡层轮廓（淡青虚线）
    if (Array.isArray(mapData.occluders)) {
      mapData.occluders.forEach((occ) => {
        const match = occ.clip && occ.clip.match(/polygon\(([^)]+)\)/i);
        if (!match) return;
        const pts = match[1]
          .split(',')
          .map((pair) => {
            const parts = pair.trim().replace(/%/g, '').split(/\s+/);
            return sx(parseFloat(parts[0])) + ',' + sy(parseFloat(parts[1]));
          })
          .join(' ');
        dom.mapDebugLayer.appendChild(createSvgEl('polygon', {
          points: pts,
          fill: 'rgba(64, 210, 255, 0.14)',
          stroke: 'rgba(84, 224, 255, 0.78)',
          'stroke-width': '0.18',
          'stroke-dasharray': '0.7 0.45'
        }));
      });
    }

    // 2) 安全道路节点图（townGraph.edges 细半透明红线 + 兴趣点圆环/标签）
    const graph = mapData.townGraph;
    if (graph && graph.nodes && Array.isArray(graph.edges)) {
      graph.edges.forEach((pair) => {
        const a = graph.nodes[pair[0]];
        const b = graph.nodes[pair[1]];
        if (!a || !b) return;
        dom.mapDebugLayer.appendChild(createSvgEl('line', {
          x1: sx(a.x),
          y1: sy(a.y),
          x2: sx(b.x),
          y2: sy(b.y),
          stroke: 'rgba(255, 62, 62, 0.72)',
          'stroke-width': '0.22',
          'stroke-linecap': 'round'
        }));
      });

      Object.keys(graph.nodes).forEach((id) => {
        const n = graph.nodes[id];
        const cx = sx(n.x);
        const cy = sy(n.y);
        const isPoi = Boolean(n.poi);
        const color = n.poi === 'shop'
          ? 'rgba(255, 96, 96, 0.96)'
          : (n.poi === 'edge' ? 'rgba(255, 168, 72, 0.95)' : (n.poi === 'view' ? 'rgba(255, 226, 118, 0.92)' : 'rgba(255, 86, 86, 0.82)'));

        if (isPoi) {
          dom.mapDebugLayer.appendChild(createSvgEl('circle', {
            cx,
            cy,
            r: '0.78',
            fill: 'rgba(255, 56, 56, 0.16)',
            stroke: color,
            'stroke-width': '0.16'
          }));
        }
        dom.mapDebugLayer.appendChild(createSvgEl('circle', {
          cx,
          cy,
          r: isPoi ? '0.36' : '0.26',
          fill: color,
          stroke: 'rgba(255, 255, 255, 0.72)',
          'stroke-width': '0.08'
        }));

        if (isPoi) {
          const txt = createSvgEl('text', {
            x: Math.max(2, Math.min(144, cx + 0.95)),
            y: Math.max(2.6, Math.min(88.5, cy - 0.55)),
            fill: 'rgba(255, 228, 210, 0.95)',
            'font-size': '1.28',
            'font-family': 'sans-serif',
            stroke: 'rgba(0, 0, 0, 0.84)',
            'stroke-width': '0.32',
            'paint-order': 'stroke'
          });
          txt.textContent = (n.label || id);
          dom.mapDebugLayer.appendChild(txt);
        }
      });
    }

    // 3) 单向小电驴车道（橙色虚线）与猫狗安全漫游点位（淡粉连线与锚点）
    if (Array.isArray(mapData.actors)) {
      mapData.actors.forEach((cfg) => {
        const aiMode = cfg.aiMode || cfg.loopMode || 'pingpong';

        if (aiMode === 'oneway' && Array.isArray(cfg.path) && cfg.path.length >= 2) {
          const ptsAttr = cfg.path.map((p) => sx(p.x) + ',' + sy(p.y)).join(' ');
          dom.mapDebugLayer.appendChild(createSvgEl('polyline', {
            points: ptsAttr,
            fill: 'none',
            stroke: 'rgba(255, 118, 64, 0.78)',
            'stroke-width': '0.22',
            'stroke-dasharray': '1.2 0.75',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round'
          }));
          cfg.path.forEach((p) => {
            dom.mapDebugLayer.appendChild(createSvgEl('circle', {
              cx: sx(p.x),
              cy: sy(p.y),
              r: '0.28',
              fill: 'rgba(255, 120, 68, 0.88)',
              stroke: 'rgba(255, 255, 255, 0.65)',
              'stroke-width': '0.08'
            }));
          });
          return;
        }

        if (aiMode === 'pet_roam' && Array.isArray(cfg.roamSpots) && cfg.roamSpots.length >= 2) {
          const ptsAttr = cfg.roamSpots.map((p) => sx(p.x) + ',' + sy(p.y)).join(' ');
          dom.mapDebugLayer.appendChild(createSvgEl('polyline', {
            points: ptsAttr,
            fill: 'none',
            stroke: 'rgba(255, 132, 168, 0.78)',
            'stroke-width': '0.2',
            'stroke-dasharray': '0.6 0.45',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round'
          }));
          cfg.roamSpots.forEach((p) => {
            dom.mapDebugLayer.appendChild(createSvgEl('circle', {
              cx: sx(p.x),
              cy: sy(p.y),
              r: '0.42',
              fill: 'rgba(255, 108, 152, 0.88)',
              stroke: 'rgba(255, 255, 255, 0.75)',
              'stroke-width': '0.09'
            }));
          });
          const p0 = cfg.roamSpots[0];
          const label = createSvgEl('text', {
            x: Math.max(2, Math.min(144, sx(p0.x) + 0.85)),
            y: Math.max(2.6, Math.min(88.5, sy(p0.y) + 1.4)),
            fill: 'rgba(255, 206, 224, 0.94)',
            'font-size': '1.22',
            'font-family': 'monospace',
            stroke: 'rgba(0, 0, 0, 0.82)',
            'stroke-width': '0.3',
            'paint-order': 'stroke'
          });
          label.textContent = cfg.id;
          dom.mapDebugLayer.appendChild(label);
        }
      });
    }
  }

  function setDebugPathsVisible(next) {
    debugPathsVisible = Boolean(next);
    if (dom.layerMap) {
      dom.layerMap.classList.toggle('is-debug-paths', debugPathsVisible);
    }
    if (dom.mapDebugBadge) {
      dom.mapDebugBadge.setAttribute('aria-hidden', debugPathsVisible ? 'false' : 'true');
    }
    return debugPathsVisible;
  }

  function bindDebugHotkey() {
    if (debugKeyBound) return;
    debugKeyBound = true;
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.key !== 'd' && e.key !== 'D') return;
      if (!dom.stage || dom.stage.dataset.phase !== 'map') return;
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      setDebugPathsVisible(!debugPathsVisible);
    });
  }

  function stepPoiGraphActor(actor, dt) {
    // 1) 进店 / 离场淡出冷却期（5–15 秒）
    if (actor.aiState === 'hidden_cooldown') {
      actor.cooldownLeft = Math.max(0, actor.cooldownLeft - dt);
      setActorMotion(actor, 'idle');
      if (actor.cooldownLeft === 0) {
        const spawnId = pickSpawnNode(actor);
        const spawnNode = getGraphNode(spawnId);
        if (spawnNode) {
          actor.currentNode = spawnId;
          actor.prevNode = null;
          applyActorPosition(actor, { x: spawnNode.x, y: spawnNode.y, dx: actor.facing });
        }
        const nextGoal = pickWeightedGoal(actor.goals, actor.currentNode, actor.hiddenAtNode);
        actor.el.classList.remove('is-offstage');
        if (nextGoal && assignGraphRoute(actor, nextGoal)) {
          setActorMotion(actor, 'walk');
        } else {
          actor.pauseLeft = randomPause(actor.pauseRange);
          setActorAiState(actor, 'idle', actor.currentNode);
          setActorMotion(actor, 'idle');
        }
      }
      return;
    }

    // 2) 站点短暂停留（观景 / 店门口驻足）
    if (actor.aiState === 'idle') {
      actor.pauseLeft = Math.max(0, actor.pauseLeft - dt);
      setActorMotion(actor, 'idle');
      if (actor.pauseLeft === 0) {
        const nextGoal = pickWeightedGoal(actor.goals, actor.currentNode, actor.prevNode);
        if (nextGoal && assignGraphRoute(actor, nextGoal)) {
          setActorMotion(actor, 'walk');
        } else {
          actor.pauseLeft = randomPause(actor.pauseRange);
        }
      }
      return;
    }

    // 3) 沿安全道路图最短路径前往目标兴趣点
    if (!actor.routePoints || !actor.routeMetrics) {
      actor.pauseLeft = randomPause(actor.pauseRange);
      setActorAiState(actor, 'idle', actor.currentNode);
      setActorMotion(actor, 'idle');
      return;
    }

    actor.dist += actor.speed * dt;
    if (actor.dist >= actor.routeMetrics.total) {
      const endPt = actor.routePoints[actor.routePoints.length - 1];
      applyActorPosition(actor, { x: endPt.x, y: endPt.y, dx: actor.facing });
      actor.currentNode = actor.goalNode;
      actor.routePoints = null;
      actor.routeMetrics = null;

      // 抵达街口或店门口时按配置概率平滑淡出（进店买菜/吃面或离开街口）
      const canHide = actor.enterHideNodes.includes(actor.currentNode);
      const hideChance = typeof actor.enterHideChance[actor.currentNode] === 'number'
        ? actor.enterHideChance[actor.currentNode]
        : (canHide ? 1.0 : 0);

      if (canHide && Math.random() < hideChance) {
        actor.hiddenAtNode = actor.currentNode;
        actor.cooldownLeft = randomPause(actor.cooldownRange);
        actor.el.classList.add('is-offstage');
        setActorAiState(actor, 'hidden_cooldown', actor.currentNode);
        setActorMotion(actor, 'idle');
      } else {
        actor.pauseLeft = randomPause(actor.pauseRange);
        setActorAiState(actor, 'idle', actor.currentNode);
        setActorMotion(actor, 'idle');
      }
      return;
    }

    const pos = samplePath(actor.routePoints, actor.routeMetrics, actor.dist, 1);
    if (Math.abs(pos.dx) > 0.001) {
      actor.facing = pos.dx < 0 ? -1 : 1;
    }
    applyActorPosition(actor, pos);
    setActorMotion(actor, 'walk');
    advanceActorFrames(actor, dt);
  }

  function stepPetRoamActor(actor, dt) {
    if (actor.aiState === 'idle') {
      actor.pauseLeft = Math.max(0, actor.pauseLeft - dt);
      setActorMotion(actor, 'idle');
      if (actor.pauseLeft === 0) {
        const candidates = [];
        for (let i = 0; i < actor.roamSpots.length; i += 1) {
          if (i !== actor.spotIndex) candidates.push(i);
        }
        const nextIdx = candidates[Math.floor(Math.random() * candidates.length)];
        if (typeof nextIdx === 'number' && assignPetRoamTarget(actor, nextIdx)) {
          setActorMotion(actor, 'walk');
        } else {
          actor.pauseLeft = randomPause(actor.pauseRange);
        }
      }
      return;
    }

    if (!actor.routePoints || !actor.routeMetrics) {
      actor.pauseLeft = randomPause(actor.pauseRange);
      setActorAiState(actor, 'idle', 'spot_' + actor.spotIndex);
      setActorMotion(actor, 'idle');
      return;
    }

    actor.dist += actor.speed * dt;
    if (actor.dist >= actor.routeMetrics.total) {
      const endSpot = actor.roamSpots[actor.targetSpotIndex];
      actor.spotIndex = actor.targetSpotIndex;
      actor.routePoints = null;
      actor.routeMetrics = null;
      applyActorPosition(actor, { x: endSpot.x, y: endSpot.y, dx: actor.facing });
      actor.pauseLeft = randomPause(actor.pauseRange);
      setActorAiState(actor, 'idle', 'spot_' + actor.spotIndex);
      setActorMotion(actor, 'idle');
      return;
    }

    const pos = samplePath(actor.routePoints, actor.routeMetrics, actor.dist, 1);
    if (Math.abs(pos.dx) > 0.001) {
      actor.facing = pos.dx < 0 ? -1 : 1;
    }
    applyActorPosition(actor, pos);
    setActorMotion(actor, 'walk');
    advanceActorFrames(actor, dt);
  }

  function stepActors(dt) {
    const reduced = prefersReducedMotion();

    actorStates.forEach((actor) => {
      if (actor.aiMode === 'stationary') {
        setActorMotion(actor, 'idle');
        return;
      }

      if (reduced) {
        actor.el.classList.remove('is-offstage');
        setActorMotion(actor, 'idle');
        return;
      }

      if (actor.aiMode === 'poi_graph') {
        stepPoiGraphActor(actor, dt);
        return;
      }

      if (actor.aiMode === 'pet_roam') {
        stepPetRoamActor(actor, dt);
        return;
      }

      // 单向通行模式（小电驴）：严格单向驶出画面后冷却 4–10 秒，重新出场时微调车身色调模拟不同骑车人
      if (actor.aiMode === 'oneway') {
        if (actor.respawnLeft > 0) {
          actor.respawnLeft = Math.max(0, actor.respawnLeft - dt);
          if (actor.respawnLeft === 0) {
            actor.dist = 0;
            actor.dir = 1;
            if (actor.filterVariants && actor.filterVariants.length > 0 && actor.gaitEl) {
              actor.filterVariantIdx = (actor.filterVariantIdx + 1 + Math.floor(Math.random() * actor.filterVariants.length)) % actor.filterVariants.length;
              actor.gaitEl.style.filter = actor.filterVariants[actor.filterVariantIdx];
            }
            const startPos = samplePath(actor.path, actor.metrics, 0, 1);
            actor.facing = startPos.dx < -0.001 ? -1 : 1;
            applyActorPosition(actor, startPos);
            actor.el.classList.remove('is-offstage');
            setActorAiState(actor, 'driving', 'edge_exit');
            setActorMotion(actor, actor.kind === 'vehicle' ? 'drive' : 'walk');
          }
          return;
        }

        actor.dist += actor.speed * dt;
        if (actor.dist >= actor.metrics.total) {
          actor.dist = actor.metrics.total;
          actor.el.classList.add('is-offstage');
          actor.respawnLeft = randomPause(actor.respawnRange);
          setActorAiState(actor, 'hidden_cooldown', 'edge_exit');
          setActorMotion(actor, 'idle');
          return;
        }

        const onewayPos = samplePath(actor.path, actor.metrics, actor.dist, 1);
        if (Math.abs(onewayPos.dx) > 0.001) {
          actor.facing = onewayPos.dx < 0 ? -1 : 1;
        }
        applyActorPosition(actor, onewayPos);
        setActorAiState(actor, 'driving', 'edge_exit');
        setActorMotion(actor, actor.kind === 'vehicle' ? 'drive' : 'walk');
        advanceActorFrames(actor, dt);
        return;
      }
    });
  }

  /* ---------- 地图平滑缩放与边界夹紧拖拽系统 ---------- */
  function getCanvasSize() {
    if (!dom.mapCanvas) return { w: 1280, h: 720 };
    return {
      w: dom.mapCanvas.clientWidth || 1280,
      h: dom.mapCanvas.clientHeight || 720
    };
  }

  function clampScale(s) {
    return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, s));
  }

  function clampPan(tx, ty, scale) {
    const { w, h } = getCanvasSize();
    const minTx = Math.min(0, w * (1 - scale));
    const minTy = Math.min(0, h * (1 - scale));
    return {
      tx: Math.max(minTx, Math.min(0, tx)),
      ty: Math.max(minTy, Math.min(0, ty))
    };
  }

  function updateZoomButtons() {
    const atMin = cam.targetScale <= ZOOM_MIN + 0.005;
    const atMax = cam.targetScale >= ZOOM_MAX - 0.005;
    if (dom.zoomInBtn) dom.zoomInBtn.disabled = atMax;
    if (dom.zoomOutBtn) dom.zoomOutBtn.disabled = atMin;
    if (dom.zoomResetBtn) dom.zoomResetBtn.disabled = atMin && Math.abs(cam.targetTx) < 0.5 && Math.abs(cam.targetTy) < 0.5;
  }

  function applyCameraTransform() {
    if (!dom.mapWorld || !dom.mapCanvas) return;
    const invLabelScale = 1 / Math.sqrt(Math.max(1, cam.scale));
    dom.mapWorld.style.transform =
      'translate3d(' + cam.tx.toFixed(2) + 'px, ' + cam.ty.toFixed(2) + 'px, 0) scale(' + cam.scale.toFixed(4) + ')';
    dom.mapWorld.style.setProperty('--map-label-inv-scale', invLabelScale.toFixed(4));
    dom.mapWorld.dataset.zoom = cam.scale.toFixed(3);
    dom.mapCanvas.classList.toggle('is-zoomed', cam.scale > ZOOM_MIN + 0.005 || cam.targetScale > ZOOM_MIN + 0.005);
  }

  function setZoomTargetAtPoint(nextScale, pivotX, pivotY, immediate) {
    const s1 = clampScale(nextScale);
    const s0 = cam.targetScale;
    const worldX = (pivotX - cam.targetTx) / s0;
    const worldY = (pivotY - cam.targetTy) / s0;

    const rawTx = pivotX - worldX * s1;
    const rawTy = pivotY - worldY * s1;
    const clamped = clampPan(rawTx, rawTy, s1);

    cam.targetScale = s1;
    cam.targetTx = clamped.tx;
    cam.targetTy = clamped.ty;

    if (immediate || prefersReducedMotion()) {
      cam.scale = cam.targetScale;
      cam.tx = cam.targetTx;
      cam.ty = cam.targetTy;
      applyCameraTransform();
    }
    updateZoomButtons();
  }

  function resetCamera(immediate) {
    cam.targetScale = ZOOM_MIN;
    cam.targetTx = 0;
    cam.targetTy = 0;
    if (immediate || prefersReducedMotion()) {
      cam.scale = ZOOM_MIN;
      cam.tx = 0;
      cam.ty = 0;
      applyCameraTransform();
    }
    updateZoomButtons();
  }

  function stepCamera(dt) {
    if (cam.isDragging) return;
    const ds = cam.targetScale - cam.scale;
    const dx = cam.targetTx - cam.tx;
    const dy = cam.targetTy - cam.ty;

    if (Math.abs(ds) < 0.0004 && Math.abs(dx) < 0.08 && Math.abs(dy) < 0.08) {
      if (cam.scale !== cam.targetScale || cam.tx !== cam.targetTx || cam.ty !== cam.targetTy) {
        cam.scale = cam.targetScale;
        cam.tx = cam.targetTx;
        cam.ty = cam.targetTy;
        applyCameraTransform();
      }
      return;
    }

    const lerp = prefersReducedMotion() ? 1 : (1 - Math.exp(-dt * 14));
    cam.scale += ds * lerp;
    const clamped = clampPan(cam.tx + dx * lerp, cam.ty + dy * lerp, cam.scale);
    cam.tx = clamped.tx;
    cam.ty = clamped.ty;
    applyCameraTransform();
  }

  function bindCameraControls() {
    if (cameraBound || !dom.mapCanvas) return;
    cameraBound = true;

    // 1. 鼠标滚轮以指针为中心平滑缩放
    dom.mapCanvas.addEventListener('wheel', (e) => {
      if (!dom.stage || dom.stage.dataset.phase !== 'map') return;
      e.preventDefault();
      const rect = dom.mapCanvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const deltaFactor = e.deltaY < 0 ? 1.14 : (1 / 1.14);
      setZoomTargetAtPoint(cam.targetScale * deltaFactor, px, py, false);
    }, { passive: false });

    // 2. 放大后左键拖拽平移 + >6px 防误触判定
    dom.mapCanvas.addEventListener('pointerdown', (e) => {
      if (!dom.stage || dom.stage.dataset.phase !== 'map') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (cam.scale <= ZOOM_MIN + 0.005 && cam.targetScale <= ZOOM_MIN + 0.005) return;

      cam.isDragging = true;
      cam.dragPointerId = e.pointerId;
      cam.dragStartX = e.clientX;
      cam.dragStartY = e.clientY;
      cam.dragOriginTx = cam.tx;
      cam.dragOriginTy = cam.ty;
      cam.dragMoved = false;
    });

    window.addEventListener('pointermove', (e) => {
      if (!cam.isDragging || e.pointerId !== cam.dragPointerId) return;
      const dx = e.clientX - cam.dragStartX;
      const dy = e.clientY - cam.dragStartY;

      if (!cam.dragMoved && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
        cam.dragMoved = true;
        dom.mapCanvas.classList.add('is-dragging');
      }

      if (cam.dragMoved) {
        const clamped = clampPan(cam.dragOriginTx + dx, cam.dragOriginTy + dy, cam.scale);
        cam.tx = clamped.tx;
        cam.ty = clamped.ty;
        cam.targetTx = clamped.tx;
        cam.targetTy = clamped.ty;
        applyCameraTransform();
      }
    });

    const endDrag = (e) => {
      if (!cam.isDragging || (e && e.pointerId !== cam.dragPointerId)) return;
      const wasDragged = cam.dragMoved;
      cam.isDragging = false;
      cam.dragPointerId = null;
      cam.dragMoved = false;
      dom.mapCanvas.classList.remove('is-dragging');

      if (wasDragged) {
        cam.suppressClickUntil = window.performance.now() + 260;
        updateZoomButtons();
      }
    };

    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    // 捕获阶段拦截拖拽抬手瞬间的误触 click，避免拖图时误点进旧屋或弹「暂未开放」
    dom.mapCanvas.addEventListener('click', (e) => {
      if (window.performance.now() < cam.suppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    // 3. 双击空白处回到 1.0x
    dom.mapCanvas.addEventListener('dblclick', (e) => {
      if (!dom.stage || dom.stage.dataset.phase !== 'map') return;
      if (e.target.closest('.map-node')) return;
      resetCamera(false);
    });

    // 4. 右下角 + / - / 重置 控件
    if (dom.zoomInBtn) {
      dom.zoomInBtn.addEventListener('click', () => {
        const { w, h } = getCanvasSize();
        setZoomTargetAtPoint(cam.targetScale + ZOOM_STEP, w * 0.5, h * 0.5, false);
      });
    }
    if (dom.zoomOutBtn) {
      dom.zoomOutBtn.addEventListener('click', () => {
        const { w, h } = getCanvasSize();
        setZoomTargetAtPoint(cam.targetScale - ZOOM_STEP, w * 0.5, h * 0.5, false);
      });
    }
    if (dom.zoomResetBtn) {
      dom.zoomResetBtn.addEventListener('click', () => resetCamera(false));
    }

    // 5. 窗口尺寸变化时重新夹紧边界，防止放大态缩放窗口露出黑边
    window.addEventListener('resize', () => {
      const cTarget = clampPan(cam.targetTx, cam.targetTy, cam.targetScale);
      cam.targetTx = cTarget.tx;
      cam.targetTy = cTarget.ty;
      const cCur = clampPan(cam.tx, cam.ty, cam.scale);
      cam.tx = cCur.tx;
      cam.ty = cCur.ty;
      applyCameraTransform();
      updateZoomButtons();
    });

    applyCameraTransform();
    updateZoomButtons();
  }

  function tickLoop(ts) {
    if (!dom.stage || dom.stage.dataset.phase !== 'map') {
      rafId = null;
      lastFrameTs = 0;
      return;
    }

    if (!lastFrameTs) lastFrameTs = ts;
    const dt = Math.min(0.05, Math.max(0, (ts - lastFrameTs) / 1000));
    lastFrameTs = ts;

    stepCamera(dt);
    stepActors(dt);
    if (window.LinAnMapAmbient && typeof window.LinAnMapAmbient.step === 'function') {
      window.LinAnMapAmbient.step(dt, prefersReducedMotion());
    }
    rafId = window.requestAnimationFrame(tickLoop);
  }

  function startAnimation() {
    if (rafId != null) return;
    lastFrameTs = 0;
    rafId = window.requestAnimationFrame(tickLoop);
  }

  function stopAnimation() {
    if (rafId != null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastFrameTs = 0;
  }

  function init(options) {
    resolveDom();
    enterHandler = options && typeof options.onEnterLocation === 'function' ? options.onEnterLocation : null;

    const mapData = window.LINAN_MAP_DATA;
    if (!mapData) {
      console.error('[LinAn] 未找到 LINAN_MAP_DATA 地图配置。');
      return;
    }

    if (dom.mapTitle) dom.mapTitle.textContent = mapData.title || '县城';
    if (dom.mapWeather) dom.mapWeather.textContent = mapData.weatherTag || '阴';

    loadMapBackground(mapData.assets && mapData.assets.bg);
    if (window.LinAnMapAmbient && typeof window.LinAnMapAmbient.init === 'function') {
      window.LinAnMapAmbient.init();
    }
    setupActors();
    renderNodes();
    bindCameraControls();
    bindDebugHotkey();
  }

  window.LinAnMap = {
    init,
    refresh() {
      renderNodes();
      applyCameraTransform();
      updateZoomButtons();
      startAnimation();
    },
    resetCamera,
    toggleDebugPaths(force) {
      return setDebugPathsVisible(typeof force === 'boolean' ? force : !debugPathsVisible);
    },
    getActorStates() {
      return actorStates.map((a) => ({
        id: a.id,
        aiMode: a.aiMode,
        aiState: a.aiState,
        goal: a.el.dataset.goal || '',
        offstage: a.el.classList.contains('is-offstage'),
        left: a.el.style.left,
        top: a.el.style.top,
        filter: a.gaitEl ? a.gaitEl.style.filter : ''
      }));
    },
    getCameraState() {
      return {
        scale: Number(cam.scale.toFixed(4)),
        tx: Number(cam.tx.toFixed(2)),
        ty: Number(cam.ty.toFixed(2)),
        targetScale: Number(cam.targetScale.toFixed(4))
      };
    },
    startAnimation,
    stopAnimation,
    hideToast
  };
})();
