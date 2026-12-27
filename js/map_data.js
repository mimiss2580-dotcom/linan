/* ============================================================
   《林岸》小镇地图配置数据 v2（纯数据，与渲染解耦）
   严格依据 linan_map_architecture.md：
   - townGraph  : 三片区全连通单张安全路网（画外 edge 街口 + door 店门 + view 观景 + path + crossing 斑马线）
   - obstacles  : 障碍物圆形排除区（启动时自动校验节点与连边，D 键可视化）
   - occluders  : 前景遮挡层（电线杆/交通牌/石桥近侧栏杆/中屋屋角，与角色同层按 baseY 排序）
   - population : 全局可见行人数调度（6–10 人）
   - archetypes : 6 类角色性格默认参数
   - actors     : 14 位小镇居民、猫狗与单向小电驴
   ============================================================ */

window.LINAN_MAP_DATA = {
  title: '县城',
  weatherTag: '阴',
  assets: {
    bg: 'assets/bg/town_map.png'
  },
  lockedHint: '暂未开放',

  // 4 个核心地点热区与标签（16:9 画布百分比）
  locations: [
    {
      id: 'old_house',
      name: '旧屋',
      subLabel: '整理遗物处',
      x: 19,
      y: 67,
      zoneW: 30,
      zoneH: 40,
      targetScene: 'ending_relics_slice'
    },
    {
      id: 'noodle_shop',
      name: '老陈面馆',
      subLabel: '',
      x: 50.5,
      y: 51,
      zoneW: 21,
      zoneH: 26,
      targetScene: null
    },
    {
      id: 'factory_street',
      name: '老厂区',
      subLabel: '',
      x: 72,
      y: 24,
      zoneW: 36,
      zoneH: 36,
      targetScene: null
    },
    {
      id: 'market',
      name: '菜市场',
      subLabel: '',
      x: 84.5,
      y: 78,
      zoneW: 24,
      zoneH: 26,
      targetScene: null
    }
  ],

  // 全局可见行人调度（不含猫狗与小电驴）
  population: {
    minVisiblePedestrians: 6,
    maxVisiblePedestrians: 10,
    obstacleClearance: 0.75,
    laneOffsetPct: 0.35,
    crossingYieldDistPct: 14.5,
    scooterMinHeadwaySec: 3.2
  },

  // 前景局部遮挡层（复用同源底图按多边形裁切，与 NPC 同层按脚底 baseY 排序）
  occluders: [
    {
      id: 'oldhouse-pole',
      name: '旧屋街角电线杆',
      baseY: 83.5,
      clip: 'polygon(36.1% 56.5%, 37.5% 56.5%, 37.5% 66.8%, 38.0% 66.8%, 38.0% 72.5%, 37.5% 72.5%, 37.5% 83.5%, 36.1% 83.5%)'
    },
    {
      id: 'oldhouse-sign',
      name: '街角圆形交通牌',
      baseY: 80.8,
      clip: 'polygon(38.6% 69.2%, 40.6% 69.2%, 40.6% 74.0%, 40.0% 74.0%, 40.0% 80.8%, 39.2% 80.8%, 39.2% 74.0%, 38.6% 74.0%)'
    },
    {
      id: 'upper-cross-pole',
      name: '上路口电线杆',
      baseY: 49.2,
      clip: 'polygon(27.9% 25.0%, 29.1% 25.0%, 29.1% 49.2%, 27.9% 49.2%)'
    },
    {
      id: 'midhouse-roof-corner',
      name: '街角民居屋檐',
      baseY: 34.5,
      clip: 'polygon(30.6% 29.8%, 35.3% 21.6%, 41.2% 24.8%, 36.4% 33.4%)'
    },
    {
      id: 'bridge-front-rail',
      name: '石桥近侧栏杆',
      baseY: 65.2,
      clip: 'polygon(69.4% 52.5%, 83.4% 61.5%, 83.4% 65.2%, 69.4% 56.2%)'
    },
    {
      id: 'bridge-corner-pole',
      name: '桥头路灯杆',
      baseY: 87.5,
      clip: 'polygon(70.2% 77.6%, 71.0% 77.6%, 71.0% 87.5%, 70.2% 87.5%)'
    }
  ],

  // 障碍物圆形排除区（r 单位为画布宽度百分比；启动时自动校验路网节点与边不穿越排除圆）
  obstacles: [
    { id: 'pole_oldhouse',  x: 36.8, y: 83.5, r: 0.9, kind: 'pole' },
    { id: 'sign_oldhouse',  x: 39.6, y: 80.8, r: 0.7, kind: 'sign' },
    { id: 'pole_upper',     x: 28.5, y: 49.2, r: 0.9, kind: 'pole' },
    { id: 'pole_bridge',    x: 70.6, y: 87.5, r: 0.7, kind: 'pole' },
    { id: 'hydrant_noodle', x: 53.3, y: 67.4, r: 0.8, kind: 'hydrant' },
    { id: 'table_noodle_l', x: 44.6, y: 58.6, r: 2.0, kind: 'table' },
    { id: 'table_noodle_r', x: 57.3, y: 58.4, r: 1.9, kind: 'table' },
    { id: 'tree_noodle_l',  x: 39.8, y: 57.5, r: 1.0, kind: 'trunk' },
    { id: 'tree_noodle_r',  x: 61.4, y: 58.6, r: 1.0, kind: 'trunk' },
    { id: 'pots_oldhouse',  x: 32.0, y: 83.8, r: 1.5, kind: 'flowerpot' },
    { id: 'bikes_oldhouse', x: 20.5, y: 92.2, r: 2.2, kind: 'bike' },
    { id: 'bike_market_a',  x: 72.8, y: 92.0, r: 1.7, kind: 'bike' },
    { id: 'bike_market_b',  x: 87.6, y: 95.2, r: 1.7, kind: 'bike' }
  ],

  // 统一全连通安全路网（三片区通过斑马线与桥前平地连成一张网，全部 edge 位于画外）
  townGraph: {
    nodes: {
      /* --- 片区 C：西北街巷人行道 --- */
      edge_nw:          { x: -3.5,  y: 21.8, type: 'edge', label: '西北街口' },
      nw_mid:           { x: 11.5,  y: 33.5, type: 'path' },
      nw_corner:        { x: 18.5,  y: 38.0, type: 'view', label: '西北街角', slots: 2 },
      nw_east:          { x: 23.5,  y: 35.8, type: 'path' },
      nw_alley_w:       { x: 28.0,  y: 31.8, type: 'path' },
      nw_alley_e:       { x: 34.0,  y: 26.2, type: 'path' },

      /* --- 片区 A：北街 — 老厂区 — 石桥 — 河岸步道 — 菜市场侧口 --- */
      edge_north:       { x: 64.5,  y: -3.0, type: 'edge', label: '北街口' },
      north_far:        { x: 56.0,  y: 7.2,  type: 'path' },
      north_top:        { x: 48.5,  y: 14.8, type: 'path' },
      north_jct:        { x: 43.8,  y: 18.5, type: 'path' },
      north_west:       { x: 39.0,  y: 22.0, type: 'view', label: '上街口', slots: 2 },
      factory_nw:       { x: 47.2,  y: 26.8, type: 'path' },
      factory_gate:     { x: 55.8,  y: 33.4, type: 'door', label: '老厂区门口', doorDir: { x: 0.6, y: -0.8 }, slots: 2 },
      factory_se:       { x: 64.2,  y: 39.2, type: 'path' },
      bridge_west:      { x: 69.5,  y: 44.8, type: 'path' },
      bridge_mouth_w:   { x: 70.0,  y: 50.8, type: 'view', label: '西桥头', slots: 2 },
      bridge_mid:       { x: 77.0,  y: 55.2, type: 'view', label: '石桥中段', slots: 2 },
      bridge_mouth_e:   { x: 84.0,  y: 59.6, type: 'path' },
      bridge_plaza:     { x: 88.5,  y: 62.0, type: 'view', label: '东桥头', slots: 2 },
      market_side:      { x: 86.8,  y: 63.8, type: 'door', label: '菜市场侧口', doorDir: { x: -0.4, y: 0.9 }, slots: 2 },
      river_sw:         { x: 73.5,  y: 46.5, type: 'view', label: '河边步道口', slots: 2 },
      river_mid:        { x: 80.5,  y: 40.5, type: 'view', label: '河岸石阶旁', slots: 2 },
      river_ne:         { x: 88.5,  y: 34.0, type: 'path' },
      edge_river_ne:    { x: 103.5, y: 21.8, type: 'edge', label: '东北河岸' },

      /* --- 桥前空地连通廊道（连接面馆河栏旁 ↔ 西桥头，绕开右树树干） --- */
      noodle_tree_pass: { x: 62.4,  y: 61.5, type: 'path' },
      bridge_plaza_w:   { x: 65.6,  y: 56.6, type: 'path' },

      /* --- 片区 B：西南街口 — 旧屋外 — 斑马线 — 老陈面馆 — 菜市场前 — 东南街口 --- */
      edge_sw:          { x: 21.5,  y: 103.5, type: 'edge', label: '西南街口' },
      oldhouse_gate:    { x: 36.0,  y: 91.0,  type: 'door', label: '旧屋外街口', doorDir: { x: -0.7, y: -0.7 }, slots: 2 },
      cross_sw:         { x: 44.5,  y: 84.5,  type: 'path' },
      cross_mid:        { x: 49.5,  y: 78.5,  type: 'crossing', label: '南斑马线口' },
      cross_nw:         { x: 44.5,  y: 69.2,  type: 'crossing', label: '面馆斑马线口' },
      noodle_west:      { x: 47.4,  y: 65.6,  type: 'path' },
      noodle_door:      { x: 51.0,  y: 65.4,  type: 'door', label: '老陈面馆门口', doorDir: { x: 0, y: -1 }, slots: 2 },
      noodle_east:      { x: 55.2,  y: 63.8,  type: 'path' },
      noodle_canal:     { x: 58.6,  y: 61.8,  type: 'view', label: '面馆河栏旁', slots: 2 },
      cross_east:       { x: 57.2,  y: 76.8,  type: 'crossing', label: '东斑马线口' },
      cross_se:         { x: 63.8,  y: 82.5,  type: 'crossing', label: '市场斑马线口' },
      market_road:      { x: 67.8,  y: 92.6,  type: 'path' },
      market_bypass:    { x: 73.2,  y: 97.2,  type: 'path' },
      market_door:      { x: 76.4,  y: 92.6,  type: 'door', label: '菜市场门口', doorDir: { x: 0.4, y: -0.9 }, slots: 2 },
      edge_se:          { x: 78.5,  y: 103.5, type: 'edge', label: '东南街口' }
    },

    edges: [
      // 片区 C + 连接片区 A（经屋檐后方安全街道）
      ['edge_nw', 'nw_mid'],
      ['nw_mid', 'nw_corner'],
      ['nw_corner', 'nw_east'],
      ['nw_east', 'nw_alley_w'],
      ['nw_alley_w', 'nw_alley_e'],
      ['nw_alley_e', 'north_west'],

      // 片区 A
      ['edge_north', 'north_far'],
      ['north_far', 'north_top'],
      ['north_top', 'north_jct'],
      ['north_jct', 'north_west'],
      ['north_jct', 'factory_nw'],
      ['factory_nw', 'factory_gate'],
      ['factory_gate', 'factory_se'],
      ['factory_se', 'bridge_west'],
      ['bridge_west', 'bridge_mouth_w'],
      ['bridge_mouth_w', 'bridge_mid'],
      ['bridge_mid', 'bridge_mouth_e'],
      ['bridge_mouth_e', 'bridge_plaza'],
      ['bridge_plaza', 'market_side'],
      ['bridge_mouth_w', 'river_sw'],
      ['river_sw', 'river_mid'],
      ['river_mid', 'river_ne'],
      ['river_ne', 'edge_river_ne'],

      // 片区 A ↔ 片区 B 连通廊道
      ['noodle_canal', 'noodle_tree_pass'],
      ['noodle_tree_pass', 'bridge_plaza_w'],
      ['bridge_plaza_w', 'bridge_mouth_w'],

      // 片区 B（含 2 条横穿主干道的斑马线让车边）
      ['edge_sw', 'oldhouse_gate'],
      ['oldhouse_gate', 'cross_sw'],
      ['cross_sw', 'cross_mid'],
      ['cross_mid', 'cross_nw', { crossing: true }],
      ['cross_nw', 'noodle_west'],
      ['noodle_west', 'noodle_door'],
      ['noodle_door', 'noodle_east'],
      ['noodle_east', 'noodle_canal'],
      ['cross_mid', 'cross_east'],
      ['cross_east', 'cross_se', { crossing: true }],
      ['cross_se', 'market_road'],
      ['market_road', 'market_bypass'],
      ['market_bypass', 'market_door'],
      ['market_bypass', 'edge_se']
    ]
  },

  // 6 类角色性格预设（个体配置可按需覆盖）
  archetypes: {
    student: {
      kind: 'human',
      aiMode: 'poi_graph',
      pauseRange: [1.6, 3.6],
      insideRange: [5.5, 12.0],
      cooldownRange: [5.0, 14.0],
      reenterSameDoorChance: 0.78
    },
    umbrella: {
      kind: 'human',
      aiMode: 'poi_graph',
      pauseRange: [1.8, 3.8],
      insideRange: [6.0, 13.0],
      cooldownRange: [6.0, 15.0],
      reenterSameDoorChance: 0.75
    },
    granny: {
      kind: 'human',
      aiMode: 'poi_graph',
      pauseRange: [2.2, 5.2],
      insideRange: [6.0, 13.5],
      cooldownRange: [5.5, 13.5],
      reenterSameDoorChance: 0.85
    },
    scooter: {
      kind: 'vehicle',
      aiMode: 'oneway',
      respawnRange: [4.2, 10.0]
    },
    cat: {
      kind: 'pet',
      aiMode: 'pet_roam',
      pauseRange: [6.0, 15.0]
    },
    dog: {
      kind: 'pet',
      aiMode: 'pet_roam',
      pauseRange: [2.0, 5.0]
    }
  },

  // 全镇 14 位活跃角色（保留压低后的阴天低饱和滤镜，确保零贴纸感）
  actors: [
    /* ---------- 1. 单向穿行主干道的 2 辆错峰小电驴 ---------- */
    {
      id: 'scooter',
      name: '骑电驴路人甲',
      archetype: 'scooter',
      sprite: 'assets/sprites/walk/scooter_0.png',
      frames: [
        'assets/sprites/walk/scooter_0.png',
        'assets/sprites/walk/scooter_1.png',
        'assets/sprites/walk/scooter_2.png',
        'assets/sprites/walk/scooter_3.png'
      ],
      idleFrame: 0,
      walkFps: 10,
      heightPct: 6.4,
      speed: 5.9,
      gaitSec: 0.18,
      shadowW: 0.78,
      respawnRange: [4.2, 9.2],
      filterVariants: [
        'saturate(0.92) brightness(0.96)',
        'hue-rotate(-14deg) saturate(0.76) brightness(0.92)',
        'hue-rotate(18deg) saturate(0.74) brightness(0.94)',
        'hue-rotate(34deg) saturate(0.68) brightness(0.90)'
      ],
      startProgress: 0.28,
      path: [
        { x: -5, y: 21.5 },
        { x: 10, y: 32.5 },
        { x: 22.0, y: 42.2 },
        { x: 28.5, y: 52.6 },
        { x: 33.5, y: 59.0 },
        { x: 44.0, y: 69.5 },
        { x: 59.2, y: 82.0 },
        { x: 76.5, y: 101.5 }
      ]
    },
    {
      id: 'scooter_2',
      name: '骑电驴路人乙',
      archetype: 'scooter',
      sprite: 'assets/sprites/walk/scooter_0.png',
      frames: [
        'assets/sprites/walk/scooter_0.png',
        'assets/sprites/walk/scooter_1.png',
        'assets/sprites/walk/scooter_2.png',
        'assets/sprites/walk/scooter_3.png'
      ],
      idleFrame: 0,
      walkFps: 10.6,
      heightPct: 6.1,
      speed: 6.5,
      gaitSec: 0.17,
      shadowW: 0.76,
      filter: 'hue-rotate(28deg) saturate(0.72) brightness(0.92)',
      filterVariants: [
        'hue-rotate(28deg) saturate(0.72) brightness(0.92)',
        'hue-rotate(-22deg) saturate(0.70) brightness(0.91)',
        'hue-rotate(8deg) saturate(0.80) brightness(0.95)'
      ],
      respawnRange: [5.5, 10.0],
      initialDelay: 4.8,
      startProgress: 0,
      path: [
        { x: -4, y: 20.5 },
        { x: 11.5, y: 31.5 },
        { x: 23.2, y: 41.2 },
        { x: 29.8, y: 51.8 },
        { x: 34.8, y: 58.2 },
        { x: 45.2, y: 68.5 },
        { x: 60.6, y: 80.8 },
        { x: 78.0, y: 100.5 }
      ]
    },

    /* ---------- 2. 提菜篮大妈 ×3 ---------- */
    {
      id: 'granny',
      name: '桥头买菜大妈',
      archetype: 'granny',
      sprite: 'assets/sprites/walk/granny_idle.png',
      idleSprite: 'assets/sprites/walk/granny_idle.png',
      frames: [
        'assets/sprites/walk/granny_0.png',
        'assets/sprites/walk/granny_1.png',
        'assets/sprites/walk/granny_2.png',
        'assets/sprites/walk/granny_3.png'
      ],
      idleFrame: 1,
      walkFps: 6.0,
      heightPct: 5.3,
      speed: 2.0,
      gaitSec: 0.67,
      shadowW: 0.56,
      startNode: 'bridge_mid',
      spawnNodes: ['market_side', 'edge_north', 'edge_river_ne', 'edge_se'],
      enterChance: { market_side: 0.85, market_door: 0.82, noodle_door: 0.45 },
      goals: [
        { node: 'market_side', weight: 4 },
        { node: 'bridge_plaza', weight: 2 },
        { node: 'bridge_mouth_w', weight: 2 },
        { node: 'noodle_door', weight: 1 },
        { node: 'edge_north', weight: 2 },
        { node: 'edge_river_ne', weight: 1 }
      ]
    },
    {
      id: 'granny_market_idle',
      name: '菜市场门口买菜大妈',
      archetype: 'granny',
      sprite: 'assets/sprites/walk/granny_idle.png',
      idleSprite: 'assets/sprites/walk/granny_idle.png',
      frames: [
        'assets/sprites/walk/granny_0.png',
        'assets/sprites/walk/granny_1.png',
        'assets/sprites/walk/granny_2.png',
        'assets/sprites/walk/granny_3.png'
      ],
      idleFrame: 1,
      walkFps: 5.8,
      heightPct: 5.25,
      speed: 1.85,
      gaitSec: 0.70,
      shadowW: 0.55,
      filter: 'hue-rotate(16deg) saturate(0.84) brightness(0.96)',
      startNode: 'market_door',
      startPause: 4.0,
      spawnNodes: ['market_door', 'edge_se', 'edge_sw'],
      enterChance: { market_door: 0.85, noodle_door: 0.5, market_side: 0.75 },
      goals: [
        { node: 'market_door', weight: 4 },
        { node: 'edge_se', weight: 2 },
        { node: 'edge_sw', weight: 2 },
        { node: 'noodle_door', weight: 2 },
        { node: 'bridge_mouth_w', weight: 1 }
      ]
    },
    {
      id: 'granny_north',
      name: '西北街巷大妈',
      archetype: 'granny',
      sprite: 'assets/sprites/walk/granny_idle.png',
      idleSprite: 'assets/sprites/walk/granny_idle.png',
      frames: [
        'assets/sprites/walk/granny_0.png',
        'assets/sprites/walk/granny_1.png',
        'assets/sprites/walk/granny_2.png',
        'assets/sprites/walk/granny_3.png'
      ],
      idleFrame: 1,
      walkFps: 5.6,
      heightPct: 5.0,
      speed: 1.75,
      gaitSec: 0.72,
      shadowW: 0.54,
      filter: 'hue-rotate(-18deg) saturate(0.78) brightness(0.95)',
      startNode: 'nw_corner',
      spawnNodes: ['edge_nw', 'edge_north'],
      enterChance: { market_side: 0.8, factory_gate: 0.35 },
      goals: [
        { node: 'edge_nw', weight: 3 },
        { node: 'nw_corner', weight: 2 },
        { node: 'north_west', weight: 2 },
        { node: 'edge_north', weight: 2 },
        { node: 'bridge_mouth_w', weight: 1 }
      ]
    },

    /* ---------- 3. 学生 ×3（压低饱和度 0.62–0.66、对比度 0.82） ---------- */
    {
      id: 'student',
      name: '面馆街口学生',
      archetype: 'student',
      sprite: 'assets/sprites/walk/student_idle.png',
      idleSprite: 'assets/sprites/walk/student_idle.png',
      frames: [
        'assets/sprites/walk/student_0.png',
        'assets/sprites/walk/student_1.png',
        'assets/sprites/walk/student_2.png',
        'assets/sprites/walk/student_3.png'
      ],
      idleFrame: 1,
      walkFps: 6.6,
      heightPct: 5.4,
      speed: 2.7,
      gaitSec: 0.61,
      shadowW: 0.54,
      filter: 'saturate(0.66) contrast(0.82) brightness(0.94)',
      startNode: 'noodle_door',
      startPause: 2.2,
      spawnNodes: ['edge_sw', 'edge_se', 'edge_north', 'noodle_door'],
      enterChance: { noodle_door: 0.62, factory_gate: 0.3 },
      goals: [
        { node: 'edge_sw', weight: 3 },
        { node: 'edge_se', weight: 3 },
        { node: 'noodle_door', weight: 3 },
        { node: 'bridge_mid', weight: 2 },
        { node: 'edge_north', weight: 2 }
      ]
    },
    {
      id: 'student_south',
      name: '穿街学生',
      archetype: 'student',
      sprite: 'assets/sprites/walk/student_idle.png',
      idleSprite: 'assets/sprites/walk/student_idle.png',
      frames: [
        'assets/sprites/walk/student_0.png',
        'assets/sprites/walk/student_1.png',
        'assets/sprites/walk/student_2.png',
        'assets/sprites/walk/student_3.png'
      ],
      idleFrame: 1,
      walkFps: 6.2,
      heightPct: 5.15,
      speed: 2.45,
      gaitSec: 0.65,
      shadowW: 0.52,
      filter: 'hue-rotate(12deg) saturate(0.64) contrast(0.82) brightness(0.92)',
      startNode: 'cross_sw',
      spawnNodes: ['edge_sw', 'edge_se', 'edge_river_ne'],
      enterChance: { noodle_door: 0.55, oldhouse_gate: 0.25 },
      goals: [
        { node: 'edge_se', weight: 4 },
        { node: 'edge_sw', weight: 4 },
        { node: 'noodle_door', weight: 2 },
        { node: 'bridge_mouth_w', weight: 2 },
        { node: 'edge_river_ne', weight: 2 }
      ]
    },
    {
      id: 'student_factory',
      name: '厂区外街学生',
      archetype: 'student',
      sprite: 'assets/sprites/walk/student_idle.png',
      idleSprite: 'assets/sprites/walk/student_idle.png',
      frames: [
        'assets/sprites/walk/student_0.png',
        'assets/sprites/walk/student_1.png',
        'assets/sprites/walk/student_2.png',
        'assets/sprites/walk/student_3.png'
      ],
      idleFrame: 1,
      walkFps: 6.8,
      heightPct: 5.65,
      speed: 2.85,
      gaitSec: 0.59,
      shadowW: 0.55,
      filter: 'hue-rotate(-14deg) saturate(0.62) contrast(0.82) brightness(0.95)',
      startNode: 'factory_gate',
      spawnNodes: ['edge_north', 'edge_river_ne', 'edge_nw'],
      enterChance: { factory_gate: 0.5, noodle_door: 0.55 },
      goals: [
        { node: 'edge_north', weight: 3 },
        { node: 'edge_river_ne', weight: 3 },
        { node: 'noodle_door', weight: 2 },
        { node: 'edge_sw', weight: 2 },
        { node: 'edge_nw', weight: 2 }
      ]
    },

    /* ---------- 4. 撑伞路人 ×2 ---------- */
    {
      id: 'umbrella',
      name: '北街撑伞路人',
      archetype: 'umbrella',
      sprite: 'assets/sprites/walk/umbrella_idle.png',
      idleSprite: 'assets/sprites/walk/umbrella_idle.png',
      frames: [
        'assets/sprites/walk/umbrella_0.png',
        'assets/sprites/walk/umbrella_1.png',
        'assets/sprites/walk/umbrella_2.png',
        'assets/sprites/walk/umbrella_3.png'
      ],
      idleFrame: 1,
      walkFps: 6.2,
      heightPct: 6.0,
      speed: 2.25,
      gaitSec: 0.65,
      shadowW: 0.44,
      startNode: 'north_jct',
      spawnNodes: ['edge_north', 'edge_river_ne', 'edge_nw'],
      enterChance: { factory_gate: 0.4, noodle_door: 0.5 },
      goals: [
        { node: 'edge_north', weight: 3 },
        { node: 'edge_river_ne', weight: 3 },
        { node: 'edge_nw', weight: 2 },
        { node: 'bridge_plaza', weight: 2 },
        { node: 'noodle_door', weight: 2 }
      ]
    },
    {
      id: 'umbrella_market',
      name: '南街撑伞路人',
      archetype: 'umbrella',
      sprite: 'assets/sprites/walk/umbrella_idle.png',
      idleSprite: 'assets/sprites/walk/umbrella_idle.png',
      frames: [
        'assets/sprites/walk/umbrella_0.png',
        'assets/sprites/walk/umbrella_1.png',
        'assets/sprites/walk/umbrella_2.png',
        'assets/sprites/walk/umbrella_3.png'
      ],
      idleFrame: 1,
      walkFps: 5.8,
      heightPct: 5.7,
      speed: 2.0,
      gaitSec: 0.69,
      shadowW: 0.42,
      filter: 'hue-rotate(24deg) saturate(0.68) brightness(0.91)',
      startNode: 'market_road',
      initialDelay: 2.0,
      spawnNodes: ['edge_se', 'edge_sw', 'edge_north'],
      enterChance: { noodle_door: 0.55, market_door: 0.4 },
      goals: [
        { node: 'edge_sw', weight: 4 },
        { node: 'edge_se', weight: 4 },
        { node: 'noodle_door', weight: 2 },
        { node: 'bridge_mid', weight: 1 }
      ]
    },

    /* ---------- 5. 狸花猫 ×3（少走多坐 6–15s，压低亮度 0.84 消除贴纸感） ---------- */
    {
      id: 'cat',
      name: '桥东平地狸花猫',
      archetype: 'cat',
      sprite: 'assets/sprites/walk/cat_idle.png',
      idleSprite: 'assets/sprites/walk/cat_idle.png',
      frames: [
        'assets/sprites/walk/cat_0.png',
        'assets/sprites/walk/cat_1.png',
        'assets/sprites/walk/cat_2.png',
        'assets/sprites/walk/cat_3.png'
      ],
      idleFrame: 1,
      walkFps: 7.2,
      heightPct: 2.85,
      speed: 1.55,
      gaitSec: 0.56,
      shadowW: 0.62,
      filter: 'brightness(0.84) saturate(0.58) contrast(0.86)',
      pauseRange: [6.0, 14.5],
      startSpotIndex: 1,
      startPause: 6.5,
      roamSpots: [
        { x: 86.2, y: 63.2 },
        { x: 90.0, y: 64.4 },
        { x: 94.0, y: 62.4 }
      ]
    },
    {
      id: 'cat_noodle_idle',
      name: '面馆门前空地狸花猫',
      archetype: 'cat',
      sprite: 'assets/sprites/walk/cat_idle.png',
      idleSprite: 'assets/sprites/walk/cat_idle.png',
      frames: [
        'assets/sprites/walk/cat_0.png',
        'assets/sprites/walk/cat_1.png',
        'assets/sprites/walk/cat_2.png',
        'assets/sprites/walk/cat_3.png'
      ],
      idleFrame: 1,
      walkFps: 7.0,
      heightPct: 2.75,
      speed: 1.35,
      gaitSec: 0.58,
      shadowW: 0.62,
      facing: 1,
      filter: 'hue-rotate(-8deg) brightness(0.84) saturate(0.6) contrast(0.86)',
      pauseRange: [7.5, 15.0],
      startSpotIndex: 1,
      startPause: 9.0,
      roamSpots: [
        { x: 49.8, y: 62.6 },
        { x: 51.2, y: 62.6 },
        { x: 52.3, y: 63.6 }
      ]
    },
    {
      id: 'cat_oldhouse_idle',
      name: '旧屋院门前空地狸花猫',
      archetype: 'cat',
      sprite: 'assets/sprites/walk/cat_idle.png',
      idleSprite: 'assets/sprites/walk/cat_idle.png',
      frames: [
        'assets/sprites/walk/cat_0.png',
        'assets/sprites/walk/cat_1.png',
        'assets/sprites/walk/cat_2.png',
        'assets/sprites/walk/cat_3.png'
      ],
      idleFrame: 1,
      walkFps: 7.0,
      heightPct: 2.65,
      speed: 1.35,
      gaitSec: 0.58,
      shadowW: 0.62,
      facing: 1,
      filter: 'brightness(0.84) saturate(0.6) contrast(0.86)',
      pauseRange: [7.0, 15.0],
      startSpotIndex: 1,
      startPause: 8.0,
      roamSpots: [
        { x: 30.8, y: 88.6 },
        { x: 33.2, y: 87.8 },
        { x: 35.2, y: 86.4 }
      ]
    },

    /* ---------- 6. 小黄狗 ×1（桥头与河边步道，停留短 2–5s，压低亮度 0.76） ---------- */
    {
      id: 'dog',
      name: '河岸散步小黄狗',
      archetype: 'dog',
      sprite: 'assets/sprites/walk/dog_idle.png',
      idleSprite: 'assets/sprites/walk/dog_idle.png',
      frames: [
        'assets/sprites/walk/dog_0.png',
        'assets/sprites/walk/dog_1.png',
        'assets/sprites/walk/dog_2.png',
        'assets/sprites/walk/dog_3.png'
      ],
      idleFrame: 1,
      walkFps: 8.0,
      heightPct: 3.05,
      speed: 2.45,
      gaitSec: 0.50,
      shadowW: 0.64,
      filter: 'brightness(0.76) saturate(0.48) contrast(0.84)',
      pauseRange: [2.0, 5.0],
      startSpotIndex: 1,
      startPause: 1.5,
      roamSpots: [
        { x: 70.0, y: 50.8 },
        { x: 73.5, y: 46.5 },
        { x: 80.5, y: 40.5 },
        { x: 88.5, y: 34.0 },
        { x: 93.5, y: 29.8 }
      ]
    }
  ]
};
