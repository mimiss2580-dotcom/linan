/* ============================================================
   《林岸》2.5D 县城地图交互与生活系统 v2（零外部依赖）
   严格依据 linan_map_architecture.md：
   - 统一单张安全路网 + obstacles[] 启动自动校验（D 键标红违规边）
   - 行人 7 状态机：SPAWN -> WALK_TO_POI -> PAUSE / ENTER_BUILDING(0.6s 朝门微移淡出) -> INSIDE -> EXIT_BUILDING / DESPAWN(画外) -> COOLDOWN
   - 斑马线让车：进入 crossing 边前检测小电驴接近距离，有车停下礼让
   - 对向分道偏移（±0.35%）+ 节点 slots 占位 + 全局可见行人 6–10 调度
   - 完整保留平滑缩放（1.0x–2.2x）、边界夹紧拖拽、>6px 防误触与前景遮挡层
   ============================================================ */

(function () {
  'use strict';

  const ZOOM_MIN = 1.0;
  const ZOOM_MAX = 2.2;
  const ZOOM_STEP = 0.28;
  const DRAG_THRESHOLD_PX = 6;
  const DOOR_FADE_SEC = 0.6;
  const DOOR_STEP_PCT = 0.55;

  let toastTimer = null;
  let enterHandler = null;
  let rafId = null;
  let lastFrameTs = 0;
  let simTimeSec = 0;
  let lastScooterLaunchSec = -99;
  let actorStates = [];
  let townGraphAdj = null;
  let townGraphEdgeMeta = {};
  let graphValidation = { nodeViolations: [], edgeViolations: [] };
  let nodeSlotOwners = {};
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

  function getPopConfig() {
    const p = window.LINAN_MAP_DATA && window.LINAN_MAP_DATA.population;
    return {
      minVisiblePedestrians: p && typeof p.minVisiblePedestrians === 'number' ? p.minVisiblePedestrians : 6,
      maxVisiblePedestrians: p && typeof p.maxVisiblePedestrians === 'number' ? p.maxVisiblePedestrians : 10,
      obstacleClearance: p && typeof p.obstacleClearance === 'number' ? p.obstacleClearance : 0.75,
      laneOffsetPct: p && typeof p.laneOffsetPct === 'number' ? p.laneOffsetPct : 0.35,
      crossingYieldDistPct: p && typeof p.crossingYieldDistPct === 'number' ? p.crossingYieldDistPct : 14.5,
      scooterMinHeadwaySec: p && typeof p.scooterMinHeadwaySec === 'number' ? p.scooterMinHeadwaySec : 3.2
    };
  }

  function getUnlockedList() {
    const state = window.gameState;
    return state && Array.isArray(state.unlockedLocations) ? state.unlockedLocations : [];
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
    if (dom.mapToast) dom.mapToast.classList.remove('is-visible');
  }

  function loadMapBackground(url) {
    if (!dom.mapBgImage || !url) return;
    dom.mapBgImage.addEventListener('load', () => {
      if (dom.mapBgImage.naturalWidth > 0) dom.mapBgImage.classList.add('is-loaded');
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
    if (typeof enterHandler === 'function') enterHandler(loc);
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

  /* ---------- 几何与障碍物校验工具 ---------- */
  function pointToSegDist(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    if (lenSq <= 1e-6) return Math.hypot(px - ax, py - ay);
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
    return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
  }

  function edgeKey(a, b) {
    return a < b ? a + '|' + b : b + '|' + a;
  }

  function buildPathMetrics(points) {
    const segLens = [];
    const cumDists = [0];
    let total = 0;
    for (let i = 0; i < points.length - 1; i += 1) {
      const len = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
      segLens.push(len);
      total += len;
      cumDists.push(total);
    }
    return { segLens, cumDists, total: Math.max(total, 0.001) };
  }

  function randomRange(range, fallbackMin, fallbackMax) {
    const min = Array.isArray(range) && typeof range[0] === 'number' ? range[0] : (fallbackMin || 1.5);
    const max = Array.isArray(range) && typeof range[1] === 'number' ? range[1] : (fallbackMax || 3.0);
    return min + Math.random() * Math.max(0, max - min);
  }

  function samplePath(points, metrics, dist, laneOffsetPct) {
    const clamped = Math.max(0, Math.min(metrics.total, dist));
    let acc = 0;
    for (let i = 0; i < metrics.segLens.length; i += 1) {
      const len = metrics.segLens[i];
      if (acc + len >= clamped || i === metrics.segLens.length - 1) {
        const localT = len > 0 ? (clamped - acc) / len : 0;
        const p0 = points[i];
        const p1 = points[i + 1];
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        let x = p0.x + dx * localT;
        let y = p0.y + dy * localT;

        // 双向分道偏移（按行进方向右侧微移 ±laneOffsetPct，两端渐隐归零以对齐端点）
        if (laneOffsetPct && len > 0.001) {
          const edgeBlend = Math.sin(Math.min(1, Math.max(0, clamped / metrics.total)) * Math.PI);
          const nx = -dy / len;
          const ny = dx / len;
          x += nx * laneOffsetPct * edgeBlend;
          y += ny * laneOffsetPct * edgeBlend;
        }
        return { x, y, dx, dy, segIndex: i };
      }
      acc += len;
    }
    const last = points[points.length - 1];
    return { x: last.x, y: last.y, dx: 1, dy: 0, segIndex: Math.max(0, points.length - 2) };
  }

  /* ---------- 安全道路节点图、启动校验与 Dijkstra 寻路 ---------- */
  function getGraphNode(nodeId) {
    const graph = window.LINAN_MAP_DATA && window.LINAN_MAP_DATA.townGraph;
    return graph && graph.nodes ? graph.nodes[nodeId] || null : null;
  }

  function buildAndValidateTownGraph() {
    const mapData = window.LINAN_MAP_DATA;
    const graph = mapData && mapData.townGraph;
    const obstacles = Array.isArray(mapData && mapData.obstacles) ? mapData.obstacles : [];
    const clearance = getPopConfig().obstacleClearance;

    townGraphAdj = {};
    townGraphEdgeMeta = {};
    graphValidation = { nodeViolations: [], edgeViolations: [] };
    nodeSlotOwners = {};

    if (!graph || !graph.nodes || !Array.isArray(graph.edges)) return;

    Object.keys(graph.nodes).forEach((id) => {
      townGraphAdj[id] = [];
      nodeSlotOwners[id] = new Set();
      const n = graph.nodes[id];
      obstacles.forEach((obs) => {
        const d = Math.hypot(n.x - obs.x, n.y - obs.y);
        if (d < obs.r + clearance) {
          graphValidation.nodeViolations.push({ node: id, obstacle: obs.id, dist: Number(d.toFixed(2)), min: Number((obs.r + clearance).toFixed(2)) });
        }
      });
    });

    graph.edges.forEach((entry) => {
      if (!Array.isArray(entry) || entry.length < 2) return;
      const a = entry[0];
      const b = entry[1];
      const opts = entry[2] && typeof entry[2] === 'object' ? entry[2] : {};
      const na = graph.nodes[a];
      const nb = graph.nodes[b];
      if (!na || !nb) return;

      const w = Math.hypot(nb.x - na.x, nb.y - na.y);
      const isCrossing = Boolean(opts.crossing);
      townGraphAdj[a].push({ to: b, w, crossing: isCrossing });
      townGraphAdj[b].push({ to: a, w, crossing: isCrossing });

      let violatedBy = null;
      for (let i = 0; i < obstacles.length; i += 1) {
        const obs = obstacles[i];
        const d = pointToSegDist(obs.x, obs.y, na.x, na.y, nb.x, nb.y);
        if (d < obs.r + clearance) {
          violatedBy = { a, b, obstacle: obs.id, dist: Number(d.toFixed(2)), min: Number((obs.r + clearance).toFixed(2)) };
          graphValidation.edgeViolations.push(violatedBy);
          break;
        }
      }

      townGraphEdgeMeta[edgeKey(a, b)] = {
        a,
        b,
        crossing: isCrossing,
        violated: Boolean(violatedBy)
      };
    });

    if (graphValidation.nodeViolations.length > 0 || graphValidation.edgeViolations.length > 0) {
      console.warn('[LinAnMap] 路网存在障碍物排除区冲突：', graphValidation);
    }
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

  /* ---------- 节点 slots 占位管理（防止多人叠站同一点） ---------- */
  function releaseNodeSlot(actor) {
    if (actor.occupiedSlotNode && nodeSlotOwners[actor.occupiedSlotNode]) {
      nodeSlotOwners[actor.occupiedSlotNode].delete(actor.id);
    }
    actor.occupiedSlotNode = null;
  }

  function hasFreeSlot(nodeId, actorId) {
    const n = getGraphNode(nodeId);
    if (!n || typeof n.slots !== 'number') return true;
    const set = nodeSlotOwners[nodeId];
    if (!set) return true;
    return set.has(actorId) || set.size < n.slots;
  }

  function claimNodeSlot(actor, nodeId) {
    releaseNodeSlot(actor);
    const n = getGraphNode(nodeId);
    if (!n || typeof n.slots !== 'number' || !nodeSlotOwners[nodeId]) return true;
    if (nodeSlotOwners[nodeId].size >= n.slots && !nodeSlotOwners[nodeId].has(actor.id)) return false;
    nodeSlotOwners[nodeId].add(actor.id);
    actor.occupiedSlotNode = nodeId;
    return true;
  }

  function pickWeightedGoal(actor, excludeId, prevId) {
    const goals = actor.goals;
    if (!Array.isArray(goals) || goals.length === 0) return null;
    let candidates = goals.filter((g) => g.node !== excludeId && findGraphPath(excludeId, g.node) && hasFreeSlot(g.node, actor.id));
    if (candidates.length === 0) {
      candidates = goals.filter((g) => g.node !== excludeId && findGraphPath(excludeId, g.node));
    }
    if (candidates.length === 0) return null;

    const nonBacktrack = candidates.filter((g) => g.node !== prevId);
    if (nonBacktrack.length > 0) candidates = nonBacktrack;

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
    const prevNode = getGraphNode(actor.hiddenAtNode);
    if (prevNode && prevNode.type === 'door' && Math.random() < actor.reenterSameDoorChance) {
      return actor.hiddenAtNode;
    }

    const pool = Array.isArray(actor.spawnNodes) && actor.spawnNodes.length > 0
      ? actor.spawnNodes
      : [actor.currentNode];
    const edgePool = pool.filter((id) => {
      const n = getGraphNode(id);
      return n && n.type === 'edge';
    });
    const activePool = edgePool.length > 0 ? edgePool : pool;
    const others = activePool.filter((id) => id !== actor.hiddenAtNode);
    const pickFrom = others.length > 0 ? others : activePool;
    return pickFrom[Math.floor(Math.random() * pickFrom.length)];
  }

  /* ---------- 斑马线让车检测（小电驴接近时礼让等待） ---------- */
  function isScooterNearSegment(aNode, bNode) {
    const threshold = getPopConfig().crossingYieldDistPct;
    const midX = (aNode.x + bNode.x) * 0.5;
    const midY = (aNode.y + bNode.y) * 0.5;

    for (let i = 0; i < actorStates.length; i += 1) {
      const sc = actorStates[i];
      if (sc.aiMode !== 'oneway' || sc.aiState !== 'DRIVE') continue;
      if (sc.el.classList.contains('is-offstage')) continue;
      const dist = Math.hypot(sc.curX - midX, sc.curY - midY);
      if (dist <= threshold) {
        // 小电驴正朝斑马线驶来或在斑马线附近（NW -> SE 方向，车在左上靠近或刚压线）
        const dx = midX - sc.curX;
        const dy = midY - sc.curY;
        const approaching = (dx * sc.curDx + dy * sc.curDy) >= -1.5;
        if (approaching || dist <= 6.0) return true;
      }
    }
    return false;
  }

  /* ---------- 精灵帧与位置应用 ---------- */
  function setActorFrame(actor, index) {
    if (!actor.frameEls || actor.frameEls.length === 0) return;
    if (actor.idleEl) actor.idleEl.classList.remove('is-frame-active');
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
    if (actor.frameEls && actor.frameEls.length > 0) setActorFrame(actor, actor.idleFrame);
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
    actor.curX = pos.x;
    actor.curY = pos.y;
    if (typeof pos.dx === 'number') actor.curDx = pos.dx;
    if (typeof pos.dy === 'number') actor.curDy = pos.dy;
    actor.el.style.left = pos.x.toFixed(3) + '%';
    actor.el.style.top = pos.y.toFixed(3) + '%';
    actor.el.style.zIndex = String(Math.round(pos.y * 10));
    actor.el.dataset.facing = actor.facing < 0 ? 'left' : 'right';
    actor.flipEl.style.transform = 'scaleX(' + actor.facing + ')';
  }

  function setActorAiState(actor, aiState, goalLabel) {
    actor.aiState = aiState;
    actor.el.dataset.aiState = aiState;
    if (typeof goalLabel === 'string') actor.el.dataset.goal = goalLabel;
  }

  function assignGraphRoute(actor, targetNodeId) {
    const nodeIds = findGraphPath(actor.currentNode, targetNodeId);
    if (!nodeIds || nodeIds.length < 2) return false;
    releaseNodeSlot(actor);
    const pts = nodeIds.map((id) => {
      const n = getGraphNode(id);
      return { x: n.x, y: n.y, id };
    });
    actor.prevNode = actor.currentNode;
    actor.goalNode = targetNodeId;
    actor.routeNodeIds = nodeIds;
    actor.routePoints = pts;
    actor.routeMetrics = buildPathMetrics(pts);
    actor.dist = 0;
    actor.speedJitter = 0.92 + Math.random() * 0.16; // ±8% 步速抖动
    setActorAiState(actor, 'WALK_TO_POI', targetNodeId);
    return true;
  }

  function assignPetRoamTarget(actor, targetIdx) {
    const spots = actor.roamSpots;
    if (!Array.isArray(spots) || spots.length < 2 || targetIdx === actor.spotIndex) return false;
    const pts = [];
    const step = targetIdx > actor.spotIndex ? 1 : -1;
    for (let i = actor.spotIndex; i !== targetIdx + step; i += step) {
      pts.push({ x: spots[i].x, y: spots[i].y });
    }
    actor.targetSpotIndex = targetIdx;
    actor.routePoints = pts;
    actor.routeMetrics = buildPathMetrics(pts);
    actor.dist = 0;
    setActorAiState(actor, 'STROLL', 'spot_' + targetIdx);
    return true;
  }

  /* ---------- 初始化角色与前景遮挡层 ---------- */
  function setupActors() {
    const mapData = window.LINAN_MAP_DATA;
    if (!dom.mapActorsLayer || !mapData || !Array.isArray(mapData.actors)) return;

    buildAndValidateTownGraph();
    dom.mapActorsLayer.innerHTML = '';
    actorStates = [];
    simTimeSec = 0;
    lastScooterLaunchSec = -99;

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

    const archetypes = mapData.archetypes || {};

    mapData.actors.forEach((rawCfg) => {
      const arch = rawCfg.archetype && archetypes[rawCfg.archetype] ? archetypes[rawCfg.archetype] : {};
      const cfg = Object.assign({}, arch, rawCfg);
      const aiMode = cfg.aiMode || cfg.loopMode || 'poi_graph';
      const isPoiGraph = aiMode === 'poi_graph';
      const isPetRoam = aiMode === 'pet_roam';
      const isOneway = aiMode === 'oneway';

      if (isPoiGraph && !getGraphNode(cfg.startNode)) return;
      if (isPetRoam && (!Array.isArray(cfg.roamSpots) || cfg.roamSpots.length < 2)) return;
      if (isOneway && (!Array.isArray(cfg.path) || cfg.path.length < 2)) return;

      const metrics = isOneway ? buildPathMetrics(cfg.path) : null;
      const kind = cfg.kind || 'human';

      const el = document.createElement('div');
      el.className = 'map-actor map-actor--' + cfg.id + ' map-actor-kind--' + kind;
      el.dataset.actorId = cfg.id;
      el.dataset.kind = kind;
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
      if (cfg.filter) gaitEl.style.filter = cfg.filter;

      const hasFrames = Array.isArray(cfg.frames) && cfg.frames.length > 0;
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
        el.dataset.animated = 'single';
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
      const startSpotIdx = isPetRoam
        ? Math.max(0, Math.min(cfg.roamSpots.length - 1, typeof cfg.startSpotIndex === 'number' ? cfg.startSpotIndex : 0))
        : 0;

      let initialPos;
      let startDist = 0;
      if (isPoiGraph) {
        const sn = getGraphNode(cfg.startNode);
        initialPos = { x: sn.x, y: sn.y, dx: cfg.facing || 1, dy: 0 };
      } else if (isPetRoam) {
        const sp = cfg.roamSpots[startSpotIdx];
        initialPos = { x: sp.x, y: sp.y, dx: cfg.facing || 1, dy: 0 };
      } else {
        startDist = metrics.total * (typeof cfg.startProgress === 'number' ? cfg.startProgress : 0);
        initialPos = samplePath(cfg.path, metrics, startDist, 0);
      }

      const state = {
        id: cfg.id,
        kind,
        aiMode,
        path: cfg.path || null,
        metrics,
        speed: cfg.speed || 2,
        speedJitter: 1,
        pauseRange: cfg.pauseRange || [1.8, 3.6],
        insideRange: cfg.insideRange || [5.5, 13.0],
        cooldownRange: cfg.cooldownRange || [5.0, 14.0],
        respawnRange: cfg.respawnRange || [4.2, 10.0],
        filterVariants: Array.isArray(cfg.filterVariants) ? cfg.filterVariants : null,
        filterVariantIdx: 0,
        dist: startDist,
        facing: typeof cfg.facing === 'number' ? cfg.facing : (initialPos.dx < -0.001 ? -1 : 1),
        curX: initialPos.x,
        curY: initialPos.y,
        curDx: initialPos.dx || 1,
        curDy: initialPos.dy || 0,
        pauseLeft: typeof cfg.startPause === 'number' ? cfg.startPause : 0,
        cooldownLeft: initialDelay,
        respawnLeft: initialDelay,
        doorAnimT: 0,
        doorStartPos: null,
        doorEndPos: null,
        occupiedSlotNode: null,
        // poi_graph 状态
        currentNode: cfg.startNode || null,
        prevNode: null,
        goalNode: null,
        hiddenAtNode: cfg.startNode || null,
        spawnNodes: cfg.spawnNodes || null,
        enterChance: cfg.enterChance || {},
        reenterSameDoorChance: typeof cfg.reenterSameDoorChance === 'number' ? cfg.reenterSameDoorChance : 0.8,
        goals: cfg.goals || [],
        routeNodeIds: null,
        routePoints: null,
        routeMetrics: null,
        // pet_roam 状态
        roamSpots: cfg.roamSpots || null,
        spotIndex: startSpotIdx,
        targetSpotIndex: startSpotIdx,
        aiState: 'PAUSE',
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

      if (prefersReducedMotion()) {
        el.dataset.frame = 'idle';
        setActorAiState(state, isPetRoam ? 'SIT_IDLE' : 'PAUSE', cfg.startNode || '');
        setActorMotion(state, 'idle');
      } else if (isPoiGraph) {
        if (initialDelay > 0) {
          el.classList.add('is-offstage');
          setActorAiState(state, 'COOLDOWN', '');
          setActorMotion(state, 'idle');
        } else if (state.pauseLeft > 0) {
          claimNodeSlot(state, cfg.startNode);
          setActorAiState(state, 'PAUSE', cfg.startNode);
          setActorMotion(state, 'idle');
        } else {
          const firstGoal = pickWeightedGoal(state, state.currentNode, null);
          if (firstGoal && assignGraphRoute(state, firstGoal)) {
            if (hasFrames) setActorFrame(state, 0);
            setActorMotion(state, 'walk');
          } else {
            claimNodeSlot(state, cfg.startNode);
            setActorAiState(state, 'PAUSE', cfg.startNode);
            setActorMotion(state, 'idle');
          }
        }
      } else if (isPetRoam) {
        state.pauseLeft = typeof cfg.startPause === 'number' ? cfg.startPause : randomRange(state.pauseRange);
        setActorAiState(state, 'SIT_IDLE', 'spot_' + startSpotIdx);
        setActorMotion(state, 'idle');
      } else if (initialDelay > 0 && isOneway) {
        el.classList.add('is-offstage');
        if (hasFrames) setActorFrame(state, 0);
        setActorAiState(state, 'COOLDOWN', 'edge_exit');
        setActorMotion(state, 'idle');
      } else {
        if (hasFrames) setActorFrame(state, 0);
        setActorAiState(state, 'DRIVE', 'edge_exit');
        setActorMotion(state, 'drive');
      }

      actorStates.push(state);
    });

    renderDebugOverlay();
  }

  /* ---------- 临时调试层（按 D 键切换：路网、斑马线、POI、障碍物排除圆、违规边标红、前景遮挡框） ---------- */
  function createSvgEl(tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs).forEach((k) => el.setAttribute(k, String(attrs[k])));
    return el;
  }

  function renderDebugOverlay() {
    const mapData = window.LINAN_MAP_DATA;
    if (!dom.mapDebugLayer || !mapData) return;

    dom.mapDebugLayer.innerHTML = '';
    const sx = (pctX) => Number((pctX * 1.6).toFixed(3));
    const sy = (pctY) => Number((pctY * 0.9).toFixed(3));
    const clearance = getPopConfig().obstacleClearance;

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

    // 2) 障碍物圆形排除区（外圈含 clearance 安全留白，内圈为实体半径）
    if (Array.isArray(mapData.obstacles)) {
      mapData.obstacles.forEach((obs) => {
        const cx = sx(obs.x);
        const cy = sy(obs.y);
        dom.mapDebugLayer.appendChild(createSvgEl('ellipse', {
          cx,
          cy,
          rx: (obs.r + clearance) * 1.6,
          ry: (obs.r + clearance) * 0.9,
          fill: 'rgba(255, 196, 64, 0.08)',
          stroke: 'rgba(255, 196, 64, 0.5)',
          'stroke-width': '0.14',
          'stroke-dasharray': '0.45 0.35'
        }));
        dom.mapDebugLayer.appendChild(createSvgEl('ellipse', {
          cx,
          cy,
          rx: obs.r * 1.6,
          ry: obs.r * 0.9,
          fill: 'rgba(255, 140, 48, 0.16)',
          stroke: 'rgba(255, 152, 56, 0.75)',
          'stroke-width': '0.14'
        }));
      });
    }

    // 3) 统一安全路网（违规边粗亮红、斑马线金红虚线、普通边细半透明红线）
    const graph = mapData.townGraph;
    if (graph && graph.nodes && Array.isArray(graph.edges)) {
      graph.edges.forEach((entry) => {
        const a = graph.nodes[entry[0]];
        const b = graph.nodes[entry[1]];
        if (!a || !b) return;
        const meta = townGraphEdgeMeta[edgeKey(entry[0], entry[1])] || {};
        const lineAttrs = {
          x1: sx(a.x),
          y1: sy(a.y),
          x2: sx(b.x),
          y2: sy(b.y),
          stroke: meta.violated
            ? 'rgba(255, 24, 24, 0.98)'
            : (meta.crossing ? 'rgba(255, 220, 72, 0.92)' : 'rgba(255, 68, 68, 0.72)'),
          'stroke-width': meta.violated ? '0.48' : (meta.crossing ? '0.32' : '0.22'),
          'stroke-linecap': 'round'
        };
        if (meta.crossing && !meta.violated) {
          lineAttrs['stroke-dasharray'] = '0.9 0.55';
        }
        dom.mapDebugLayer.appendChild(createSvgEl('line', lineAttrs));
      });

      Object.keys(graph.nodes).forEach((id) => {
        const n = graph.nodes[id];
        const cx = sx(n.x);
        const cy = sy(n.y);
        const isPoi = n.type && n.type !== 'path';
        const color = n.type === 'door'
          ? 'rgba(255, 86, 86, 0.96)'
          : (n.type === 'edge'
            ? 'rgba(255, 168, 72, 0.96)'
            : (n.type === 'crossing'
              ? 'rgba(255, 224, 88, 0.96)'
              : (n.type === 'view' ? 'rgba(130, 232, 168, 0.92)' : 'rgba(255, 86, 86, 0.8)')));

        if (isPoi) {
          dom.mapDebugLayer.appendChild(createSvgEl('circle', {
            cx,
            cy,
            r: '0.78',
            fill: 'rgba(255, 56, 56, 0.14)',
            stroke: color,
            'stroke-width': '0.16'
          }));
        }
        dom.mapDebugLayer.appendChild(createSvgEl('circle', {
          cx,
          cy,
          r: isPoi ? '0.36' : '0.25',
          fill: color,
          stroke: 'rgba(255, 255, 255, 0.72)',
          'stroke-width': '0.08'
        }));

        if (n.label) {
          const lx = Math.max(2, Math.min(144, cx + 0.95));
          const ly = Math.max(2.6, Math.min(88.5, cy - 0.55));
          const txt = createSvgEl('text', {
            x: lx,
            y: ly,
            fill: 'rgba(255, 232, 212, 0.95)',
            'font-size': '1.24',
            'font-family': 'sans-serif',
            stroke: 'rgba(0, 0, 0, 0.85)',
            'stroke-width': '0.32',
            'paint-order': 'stroke'
          });
          txt.textContent = n.label;
          dom.mapDebugLayer.appendChild(txt);
        }
      });
    }

    // 4) 单向小电驴车道与猫狗安全漫游点位
    if (Array.isArray(mapData.actors)) {
      mapData.actors.forEach((rawCfg) => {
        const arch = rawCfg.archetype && mapData.archetypes ? mapData.archetypes[rawCfg.archetype] : {};
        const aiMode = rawCfg.aiMode || (arch && arch.aiMode) || 'poi_graph';

        if (aiMode === 'oneway' && Array.isArray(rawCfg.path) && rawCfg.path.length >= 2) {
          const ptsAttr = rawCfg.path.map((p) => sx(p.x) + ',' + sy(p.y)).join(' ');
          dom.mapDebugLayer.appendChild(createSvgEl('polyline', {
            points: ptsAttr,
            fill: 'none',
            stroke: 'rgba(255, 118, 64, 0.76)',
            'stroke-width': '0.22',
            'stroke-dasharray': '1.2 0.75',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round'
          }));
          return;
        }

        if (aiMode === 'pet_roam' && Array.isArray(rawCfg.roamSpots) && rawCfg.roamSpots.length >= 2) {
          const ptsAttr = rawCfg.roamSpots.map((p) => sx(p.x) + ',' + sy(p.y)).join(' ');
          dom.mapDebugLayer.appendChild(createSvgEl('polyline', {
            points: ptsAttr,
            fill: 'none',
            stroke: 'rgba(255, 132, 168, 0.78)',
            'stroke-width': '0.2',
            'stroke-dasharray': '0.6 0.45',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round'
          }));
          rawCfg.roamSpots.forEach((p) => {
            dom.mapDebugLayer.appendChild(createSvgEl('circle', {
              cx: sx(p.x),
              cy: sy(p.y),
              r: '0.42',
              fill: 'rgba(255, 108, 152, 0.88)',
              stroke: 'rgba(255, 255, 255, 0.75)',
              'stroke-width': '0.09'
            }));
          });
        }
      });
    }
  }

  function setDebugPathsVisible(next) {
    debugPathsVisible = Boolean(next);
    if (dom.layerMap) dom.layerMap.classList.toggle('is-debug-paths', debugPathsVisible);
    if (dom.mapDebugBadge) dom.mapDebugBadge.setAttribute('aria-hidden', debugPathsVisible ? 'false' : 'true');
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

  /* ---------- 全局人口调度辅助 ---------- */
  function countVisiblePedestrians() {
    let count = 0;
    for (let i = 0; i < actorStates.length; i += 1) {
      const a = actorStates[i];
      if (a.aiMode !== 'poi_graph') continue;
      if (a.aiState !== 'COOLDOWN' && a.aiState !== 'INSIDE') count += 1;
    }
    return count;
  }

  function spawnPedestrianFromCooldown(actor) {
    const spawnId = pickSpawnNode(actor);
    const spawnNode = getGraphNode(spawnId);
    if (!spawnNode) return;

    actor.currentNode = spawnId;
    actor.prevNode = null;

    if (spawnNode.type === 'door') {
      // 从店铺/建筑门口优雅淡入迈出（0.6s）
      const dir = spawnNode.doorDir || { x: 0, y: -1 };
      const insidePt = { x: spawnNode.x + dir.x * DOOR_STEP_PCT, y: spawnNode.y + dir.y * DOOR_STEP_PCT };
      actor.doorStartPos = insidePt;
      actor.doorEndPos = { x: spawnNode.x, y: spawnNode.y };
      actor.doorAnimT = 0;
      if (Math.abs(-dir.x) > 0.05) actor.facing = -dir.x < 0 ? -1 : 1;
      applyActorPosition(actor, insidePt);
      actor.el.classList.remove('is-offstage');
      actor.el.style.opacity = '0';
      setActorAiState(actor, 'EXIT_BUILDING', spawnId);
      setActorMotion(actor, 'walk');
    } else {
      // 从画外 edge 街口直接走进画面（无生硬原地淡入）
      applyActorPosition(actor, { x: spawnNode.x, y: spawnNode.y, dx: actor.facing });
      actor.el.style.opacity = '';
      actor.el.classList.remove('is-offstage');
      const nextGoal = pickWeightedGoal(actor, actor.currentNode, actor.hiddenAtNode);
      if (nextGoal && assignGraphRoute(actor, nextGoal)) {
        setActorMotion(actor, 'walk');
      } else {
        actor.pauseLeft = randomRange(actor.pauseRange);
        setActorAiState(actor, 'PAUSE', actor.currentNode);
        setActorMotion(actor, 'idle');
      }
    }
  }

  /* ---------- 7 状态行人状态机 ---------- */
  function stepPoiGraphActor(actor, dt, popCtx) {
    const popCfg = getPopConfig();

    // 1) COOLDOWN / INSIDE：等待冷却，同时受全局可见行人数 6–10 调度约束
    if (actor.aiState === 'COOLDOWN' || actor.aiState === 'INSIDE') {
      actor.cooldownLeft = Math.max(0, actor.cooldownLeft - dt);
      setActorMotion(actor, 'idle');
      const readyByTimer = actor.cooldownLeft === 0;
      const forceWake = popCtx.visible < popCfg.minVisiblePedestrians && actor.cooldownLeft <= 2.5;
      if ((readyByTimer || forceWake) && popCtx.visible < popCfg.maxVisiblePedestrians) {
        popCtx.visible += 1;
        spawnPedestrianFromCooldown(actor);
      }
      return;
    }

    // 2) ENTER_BUILDING：朝门微移 0.55% + 0.6s 平滑淡出进店
    if (actor.aiState === 'ENTER_BUILDING') {
      actor.doorAnimT = Math.min(1, actor.doorAnimT + dt / DOOR_FADE_SEC);
      const t = actor.doorAnimT;
      const x = actor.doorStartPos.x + (actor.doorEndPos.x - actor.doorStartPos.x) * t;
      const y = actor.doorStartPos.y + (actor.doorEndPos.y - actor.doorStartPos.y) * t;
      applyActorPosition(actor, { x, y, dx: actor.facing });
      actor.el.style.opacity = (1 - t).toFixed(3);
      advanceActorFrames(actor, dt);

      if (t >= 1) {
        actor.el.style.opacity = '';
        actor.el.classList.add('is-offstage');
        actor.hiddenAtNode = actor.currentNode;
        actor.cooldownLeft = randomRange(actor.insideRange, 5.5, 13.0);
        setActorAiState(actor, 'INSIDE', actor.currentNode);
        setActorMotion(actor, 'idle');
      }
      return;
    }

    // 3) EXIT_BUILDING：从门口 0.6s 淡入并迈出门槛
    if (actor.aiState === 'EXIT_BUILDING') {
      actor.doorAnimT = Math.min(1, actor.doorAnimT + dt / DOOR_FADE_SEC);
      const t = actor.doorAnimT;
      const x = actor.doorStartPos.x + (actor.doorEndPos.x - actor.doorStartPos.x) * t;
      const y = actor.doorStartPos.y + (actor.doorEndPos.y - actor.doorStartPos.y) * t;
      applyActorPosition(actor, { x, y, dx: actor.facing });
      actor.el.style.opacity = t.toFixed(3);
      advanceActorFrames(actor, dt);

      if (t >= 1) {
        actor.el.style.opacity = '';
        const nextGoal = pickWeightedGoal(actor, actor.currentNode, actor.hiddenAtNode);
        if (nextGoal && assignGraphRoute(actor, nextGoal)) {
          setActorMotion(actor, 'walk');
        } else {
          actor.pauseLeft = randomRange(actor.pauseRange);
          setActorAiState(actor, 'PAUSE', actor.currentNode);
          setActorMotion(actor, 'idle');
        }
      }
      return;
    }

    // 4) PAUSE：在观景点或店门口短暂停留（占用 slots）
    if (actor.aiState === 'PAUSE') {
      actor.pauseLeft = Math.max(0, actor.pauseLeft - dt);
      setActorMotion(actor, 'idle');
      if (actor.pauseLeft === 0) {
        const nextGoal = pickWeightedGoal(actor, actor.currentNode, actor.prevNode);
        if (nextGoal && assignGraphRoute(actor, nextGoal)) {
          setActorMotion(actor, 'walk');
        } else {
          actor.pauseLeft = randomRange(actor.pauseRange);
        }
      }
      return;
    }

    // 5) WALK_TO_POI：沿安全路网行走（过斑马线前自动礼让小电驴）
    if (!actor.routePoints || !actor.routeMetrics) {
      actor.pauseLeft = randomRange(actor.pauseRange);
      setActorAiState(actor, 'PAUSE', actor.currentNode);
      setActorMotion(actor, 'idle');
      return;
    }

    const stepDist = actor.speed * actor.speedJitter * dt;
    const nextDist = actor.dist + stepDist;

    // 斑马线让车检查：如果即将踏入某条 crossing 边，且小电驴靠近，先停在斑马线口等待
    if (actor.routeNodeIds && actor.routeMetrics.cumDists.length > 2) {
      for (let i = 0; i < actor.routeNodeIds.length - 1; i += 1) {
        const aId = actor.routeNodeIds[i];
        const bId = actor.routeNodeIds[i + 1];
        const meta = townGraphEdgeMeta[edgeKey(aId, bId)];
        if (!meta || !meta.crossing) continue;
        const segStart = actor.routeMetrics.cumDists[i];
        // 刚刚到达斑马线入口前 1.2% 范围内且尚未踏入
        if (actor.dist <= segStart + 0.6 && nextDist >= segStart - 0.8) {
          const na = getGraphNode(aId);
          const nb = getGraphNode(bId);
          if (na && nb && isScooterNearSegment(na, nb)) {
            setActorMotion(actor, 'idle');
            actor.el.dataset.yielding = 'true';
            return;
          }
        }
      }
    }
    delete actor.el.dataset.yielding;

    actor.dist = nextDist;
    if (actor.dist >= actor.routeMetrics.total) {
      const endPt = actor.routePoints[actor.routePoints.length - 1];
      applyActorPosition(actor, { x: endPt.x, y: endPt.y, dx: actor.facing });
      actor.currentNode = actor.goalNode;
      actor.routePoints = null;
      actor.routeMetrics = null;
      actor.routeNodeIds = null;

      const destNode = getGraphNode(actor.currentNode);

      // 到达画外 edge 街口：已自然走出画面，直接 DESPAWN -> COOLDOWN（无生硬原地淡出）
      if (destNode && destNode.type === 'edge') {
        actor.hiddenAtNode = actor.currentNode;
        actor.cooldownLeft = randomRange(actor.cooldownRange, 5.0, 14.5);
        actor.el.classList.add('is-offstage');
        setActorAiState(actor, 'COOLDOWN', actor.currentNode);
        setActorMotion(actor, 'idle');
        return;
      }

      // 到达 door 店门口：按进店概率平滑朝门微移 0.6s 淡出
      if (destNode && destNode.type === 'door') {
        const chance = typeof actor.enterChance[actor.currentNode] === 'number'
          ? actor.enterChance[actor.currentNode]
          : 0.5;
        if (Math.random() < chance) {
          const dir = destNode.doorDir || { x: 0, y: -1 };
          actor.doorStartPos = { x: destNode.x, y: destNode.y };
          actor.doorEndPos = { x: destNode.x + dir.x * DOOR_STEP_PCT, y: destNode.y + dir.y * DOOR_STEP_PCT };
          actor.doorAnimT = 0;
          if (Math.abs(dir.x) > 0.05) actor.facing = dir.x < 0 ? -1 : 1;
          setActorAiState(actor, 'ENTER_BUILDING', actor.currentNode);
          setActorMotion(actor, 'walk');
          return;
        }
      }

      // 到达 view 观景点或本次不进店：占用 slot 后驻足 PAUSE
      claimNodeSlot(actor, actor.currentNode);
      actor.pauseLeft = randomRange(actor.pauseRange);
      setActorAiState(actor, 'PAUSE', actor.currentNode);
      setActorMotion(actor, 'idle');
      return;
    }

    const pos = samplePath(actor.routePoints, actor.routeMetrics, actor.dist, popCfg.laneOffsetPct);
    if (Math.abs(pos.dx) > 0.001) actor.facing = pos.dx < 0 ? -1 : 1;
    applyActorPosition(actor, pos);
    setActorMotion(actor, 'walk');
    advanceActorFrames(actor, dt);
  }

  /* ---------- 猫狗状态机（SIT_IDLE <-> STROLL，永不离场） ---------- */
  function stepPetRoamActor(actor, dt) {
    if (actor.aiState === 'SIT_IDLE') {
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
          actor.pauseLeft = randomRange(actor.pauseRange);
        }
      }
      return;
    }

    if (!actor.routePoints || !actor.routeMetrics) {
      actor.pauseLeft = randomRange(actor.pauseRange);
      setActorAiState(actor, 'SIT_IDLE', 'spot_' + actor.spotIndex);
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
      actor.pauseLeft = randomRange(actor.pauseRange);
      setActorAiState(actor, 'SIT_IDLE', 'spot_' + actor.spotIndex);
      setActorMotion(actor, 'idle');
      return;
    }

    const pos = samplePath(actor.routePoints, actor.routeMetrics, actor.dist, 0);
    if (Math.abs(pos.dx) > 0.001) actor.facing = pos.dx < 0 ? -1 : 1;
    applyActorPosition(actor, pos);
    setActorMotion(actor, 'walk');
    advanceActorFrames(actor, dt);
  }

  /* ---------- 小电驴单向状态机（带 ≥3.2s 车距保护与变体换色） ---------- */
  function stepOnewayActor(actor, dt) {
    const minHeadway = getPopConfig().scooterMinHeadwaySec;
    if (actor.aiState === 'COOLDOWN') {
      actor.respawnLeft = Math.max(0, actor.respawnLeft - dt);
      setActorMotion(actor, 'idle');
      if (actor.respawnLeft === 0 && (simTimeSec - lastScooterLaunchSec) >= minHeadway) {
        lastScooterLaunchSec = simTimeSec;
        actor.dist = 0;
        if (actor.filterVariants && actor.filterVariants.length > 0 && actor.gaitEl) {
          actor.filterVariantIdx = (actor.filterVariantIdx + 1 + Math.floor(Math.random() * actor.filterVariants.length)) % actor.filterVariants.length;
          actor.gaitEl.style.filter = actor.filterVariants[actor.filterVariantIdx];
        }
        const startPos = samplePath(actor.path, actor.metrics, 0, 0);
        actor.facing = startPos.dx < -0.001 ? -1 : 1;
        applyActorPosition(actor, startPos);
        actor.el.classList.remove('is-offstage');
        setActorAiState(actor, 'DRIVE', 'edge_exit');
        setActorMotion(actor, 'drive');
      }
      return;
    }

    actor.dist += actor.speed * dt;
    if (actor.dist >= actor.metrics.total) {
      actor.dist = actor.metrics.total;
      actor.el.classList.add('is-offstage');
      actor.respawnLeft = randomRange(actor.respawnRange, 4.2, 10.0);
      setActorAiState(actor, 'COOLDOWN', 'edge_exit');
      setActorMotion(actor, 'idle');
      return;
    }

    const pos = samplePath(actor.path, actor.metrics, actor.dist, 0);
    if (Math.abs(pos.dx) > 0.001) actor.facing = pos.dx < 0 ? -1 : 1;
    applyActorPosition(actor, pos);
    setActorAiState(actor, 'DRIVE', 'edge_exit');
    setActorMotion(actor, 'drive');
    advanceActorFrames(actor, dt);
  }

  function stepActors(dt) {
    const reduced = prefersReducedMotion();
    simTimeSec += dt;

    if (reduced) {
      actorStates.forEach((actor) => {
        actor.el.classList.remove('is-offstage');
        actor.el.style.opacity = '';
        setActorMotion(actor, 'idle');
      });
      return;
    }

    // 先更新小电驴位置，供行人斑马线让车逻辑读取最新车位
    actorStates.forEach((actor) => {
      if (actor.aiMode === 'oneway') stepOnewayActor(actor, dt);
    });

    const popCtx = { visible: countVisiblePedestrians() };

    actorStates.forEach((actor) => {
      if (actor.aiMode === 'poi_graph') {
        stepPoiGraphActor(actor, dt, popCtx);
      } else if (actor.aiMode === 'pet_roam') {
        stepPetRoamActor(actor, dt);
      }
    });
  }

  /* ---------- 地图平滑缩放与边界夹紧拖拽系统（原样保留） ---------- */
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

    dom.mapCanvas.addEventListener('wheel', (e) => {
      if (!dom.stage || dom.stage.dataset.phase !== 'map') return;
      e.preventDefault();
      const rect = dom.mapCanvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const deltaFactor = e.deltaY < 0 ? 1.14 : (1 / 1.14);
      setZoomTargetAtPoint(cam.targetScale * deltaFactor, px, py, false);
    }, { passive: false });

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

    dom.mapCanvas.addEventListener('click', (e) => {
      if (window.performance.now() < cam.suppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    dom.mapCanvas.addEventListener('dblclick', (e) => {
      if (!dom.stage || dom.stage.dataset.phase !== 'map') return;
      if (e.target.closest('.map-node')) return;
      resetCamera(false);
    });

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
    getGraphValidation() {
      return {
        nodeViolations: graphValidation.nodeViolations.slice(),
        edgeViolations: graphValidation.edgeViolations.slice()
      };
    },
    getPopulationStats() {
      const cfg = getPopConfig();
      return {
        visiblePedestrians: countVisiblePedestrians(),
        min: cfg.minVisiblePedestrians,
        max: cfg.maxVisiblePedestrians
      };
    },
    getActorStates() {
      return actorStates.map((a) => ({
        id: a.id,
        aiMode: a.aiMode,
        aiState: a.aiState,
        goal: a.el.dataset.goal || '',
        yielding: a.el.dataset.yielding === 'true',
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
