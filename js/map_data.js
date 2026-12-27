/* ============================================================
   《林岸》小镇地图配置数据（纯数据，与渲染解耦）
   - bg         : 正式 2.5D 手绘 16:9 小镇地图路径
   - locations  : 地点热区与标签坐标配置数组（16:9 画布百分比）
   - occluders  : 前景局部遮挡层（电线杆/交通牌/石桥近侧栏杆，按 baseY 参与深度排序）
   - townGraph  : 安全道路/人行道连通节点图与分类兴趣点（edge 街口 / shop 店门口 / view 观景点）
   - actors     : 14 位具有差异化生活目的的小镇居民、猫狗与小电驴
     * aiMode:
       - 'poi_graph'  : 按兴趣点权重挑选目的地 -> 沿安全图最短路径前往 -> 到达后驻足或平滑淡出进场/离场，冷却后再出场
       - 'pet_roam'   : 猫/狗在安全空旷点位间短距漫游，猫少走多坐（6-15s），狗更活泼（2-5s）
       - 'oneway'     : 小电驴严格单向穿行主干道，驶出后随机冷却 4-10s 并微调车身色调重新出场
   ============================================================ */

window.LINAN_MAP_DATA = {
  title: '县城',
  weatherTag: '阴',
  assets: {
    bg: 'assets/bg/town_map.png'
  },
  lockedHint: '暂未开放',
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

  // 前景局部遮挡层（复用同源底图按多边形裁切，在 #map-actors-layer 内按 baseY 参与深度排序）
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

  // 安全道路与人行道连通节点图（所有点位与连线均严格避开电线杆、桌椅、花盆、自行车、消防栓与墙角）
  townGraph: {
    nodes: {
      /* === 片区 A：北街 — 老厂区外街 — 石桥 — 河岸步道 — 菜市场侧口 === */
      edge_north:     { x: 48.5, y: 14.8, poi: 'edge', label: '北街口' },
      north_jct:      { x: 43.8, y: 18.5 },
      north_west:     { x: 39.0, y: 22.0, poi: 'view', label: '上街口' },
      factory_nw:     { x: 47.2, y: 26.8 },
      factory_gate:   { x: 55.8, y: 33.4, poi: 'shop', label: '老厂区门口' },
      factory_se:     { x: 64.2, y: 39.2 },
      bridge_west:    { x: 69.5, y: 44.8 },
      bridge_mouth_w: { x: 70.0, y: 50.8, poi: 'view', label: '西桥头' },
      bridge_mid:     { x: 77.0, y: 55.2, poi: 'view', label: '石桥中段' },
      bridge_mouth_e: { x: 84.0, y: 59.6 },
      bridge_plaza:   { x: 88.5, y: 62.0, poi: 'view', label: '东桥头' },
      market_side:    { x: 86.8, y: 63.8, poi: 'shop', label: '菜市场侧口' },
      river_sw:       { x: 73.5, y: 46.5, poi: 'view', label: '河边步道口' },
      river_mid:      { x: 80.5, y: 40.5, poi: 'view', label: '河岸石阶旁' },
      river_ne:       { x: 88.5, y: 34.0 },
      edge_river_ne:  { x: 95.5, y: 28.2, poi: 'edge', label: '东北河岸' },

      /* === 片区 B：西南街口 — 旧屋外 — 十字路口 — 老陈面馆 — 菜市场前 — 东南街口 === */
      edge_sw:        { x: 24.5, y: 98.5, poi: 'edge', label: '西南街口' },
      oldhouse_gate:  { x: 36.0, y: 91.0, poi: 'shop', label: '旧屋外街口' },
      cross_sw:       { x: 44.5, y: 84.5 },
      cross_mid:      { x: 49.5, y: 78.5 },
      cross_nw:       { x: 44.5, y: 69.2 },
      noodle_west:    { x: 47.4, y: 65.6 },
      noodle_door:    { x: 51.0, y: 65.8, poi: 'shop', label: '老陈面馆门口' },
      noodle_east:    { x: 55.0, y: 63.8 },
      noodle_canal:   { x: 58.6, y: 61.8, poi: 'view', label: '面馆河栏旁' },
      cross_east:     { x: 57.2, y: 76.8 },
      cross_se:       { x: 63.8, y: 82.5 },
      market_road:    { x: 67.8, y: 92.6 },
      market_bypass:  { x: 73.2, y: 97.2 },
      market_door:    { x: 76.4, y: 92.6, poi: 'shop', label: '菜市场门口' },
      edge_se:        { x: 74.2, y: 99.8, poi: 'edge', label: '东南街口' },

      /* === 片区 C：西北街巷人行道 === */
      edge_nw:        { x: -2.0, y: 22.8, poi: 'edge', label: '西北街口' },
      nw_mid:         { x: 11.5, y: 33.5 },
      nw_corner:      { x: 18.5, y: 38.0, poi: 'view', label: '西北街角' },
      nw_east:        { x: 23.5, y: 35.8, poi: 'view', label: '巷口树下' }
    },

    edges: [
      // 片区 A
      ['edge_north', 'north_jct'],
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

      // 片区 B
      ['edge_sw', 'oldhouse_gate'],
      ['oldhouse_gate', 'cross_sw'],
      ['cross_sw', 'cross_mid'],
      ['cross_mid', 'cross_nw'],
      ['cross_nw', 'noodle_west'],
      ['noodle_west', 'noodle_door'],
      ['noodle_door', 'noodle_east'],
      ['noodle_east', 'noodle_canal'],
      ['cross_mid', 'cross_east'],
      ['cross_east', 'cross_se'],
      ['cross_se', 'market_road'],
      ['market_road', 'market_bypass'],
      ['market_bypass', 'market_door'],
      ['market_bypass', 'edge_se'],

      // 片区 C
      ['edge_nw', 'nw_mid'],
      ['nw_mid', 'nw_corner'],
      ['nw_corner', 'nw_east']
    ]
  },

  // 全镇 14 位活跃角色（POI 随机出行居民 + 猫狗差异化习性 + 单向错峰小电驴）
  actors: [
    /* ---------- 1. 严格单向穿行主干道的 2 辆错峰小电驴（每次重新出场微调车身色调） ---------- */
    {
      id: 'scooter',
      name: '骑电驴路人甲',
      kind: 'vehicle',
      aiMode: 'oneway',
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
      kind: 'vehicle',
      aiMode: 'oneway',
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

    /* ---------- 2. 提菜篮大妈：偏向菜市场、桥头与街口，进菜市场会短暂淡出买菜 ---------- */
    {
      id: 'granny',
      name: '桥头买菜大妈',
      kind: 'human',
      aiMode: 'poi_graph',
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
      spawnNodes: ['market_side', 'edge_north', 'edge_river_ne'],
      enterHideNodes: ['market_side', 'edge_north', 'edge_river_ne'],
      enterHideChance: { market_side: 0.85, edge_north: 1.0, edge_river_ne: 1.0 },
      reenterSameShopChance: 0.82,
      cooldownRange: [6.0, 13.0],
      pauseRange: [2.2, 4.4],
      goals: [
        { node: 'market_side', weight: 4 },
        { node: 'bridge_plaza', weight: 2 },
        { node: 'bridge_mouth_w', weight: 2 },
        { node: 'river_sw', weight: 1 },
        { node: 'edge_north', weight: 2 },
        { node: 'edge_river_ne', weight: 1 }
      ]
    },
    {
      id: 'granny_market_idle',
      name: '菜市场门口买菜大妈',
      kind: 'human',
      aiMode: 'poi_graph',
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
      startPause: 4.5,
      spawnNodes: ['market_door', 'edge_se', 'edge_sw'],
      enterHideNodes: ['market_door', 'edge_se', 'edge_sw', 'noodle_door'],
      enterHideChance: { market_door: 0.82, edge_se: 1.0, edge_sw: 1.0, noodle_door: 0.5 },
      reenterSameShopChance: 0.85,
      cooldownRange: [5.5, 13.5],
      pauseRange: [2.4, 5.2],
      goals: [
        { node: 'market_door', weight: 4 },
        { node: 'edge_se', weight: 2 },
        { node: 'edge_sw', weight: 2 },
        { node: 'oldhouse_gate', weight: 1 },
        { node: 'noodle_door', weight: 1 }
      ]
    },
    {
      id: 'granny_north',
      name: '左上街巷大妈',
      kind: 'human',
      aiMode: 'poi_graph',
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
      spawnNodes: ['edge_nw'],
      enterHideNodes: ['edge_nw'],
      enterHideChance: { edge_nw: 1.0 },
      cooldownRange: [6.0, 14.0],
      pauseRange: [2.2, 4.5],
      goals: [
        { node: 'edge_nw', weight: 3 },
        { node: 'nw_corner', weight: 2 },
        { node: 'nw_east', weight: 2 }
      ]
    },

    /* ---------- 3. 学生：以穿街过巷或去面馆门口停一下为主，尽量从街口边缘进出 ---------- */
    {
      id: 'student',
      name: '去面馆的学生',
      kind: 'human',
      aiMode: 'poi_graph',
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
      spawnNodes: ['edge_sw', 'edge_se', 'noodle_door'],
      enterHideNodes: ['edge_sw', 'edge_se', 'noodle_door'],
      enterHideChance: { edge_sw: 1.0, edge_se: 1.0, noodle_door: 0.62 },
      reenterSameShopChance: 0.78,
      cooldownRange: [5.5, 14.0],
      pauseRange: [1.8, 3.6],
      goals: [
        { node: 'edge_sw', weight: 3 },
        { node: 'edge_se', weight: 3 },
        { node: 'noodle_door', weight: 3 },
        { node: 'noodle_canal', weight: 1 }
      ]
    },
    {
      id: 'student_south',
      name: '穿街学生',
      kind: 'human',
      aiMode: 'poi_graph',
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
      spawnNodes: ['edge_sw', 'edge_se'],
      enterHideNodes: ['edge_sw', 'edge_se', 'noodle_door'],
      enterHideChance: { edge_sw: 1.0, edge_se: 1.0, noodle_door: 0.5 },
      reenterSameShopChance: 0.72,
      cooldownRange: [5.0, 13.5],
      pauseRange: [1.6, 3.2],
      goals: [
        { node: 'edge_se', weight: 4 },
        { node: 'edge_sw', weight: 4 },
        { node: 'noodle_door', weight: 2 },
        { node: 'oldhouse_gate', weight: 1 }
      ]
    },
    {
      id: 'student_factory',
      name: '厂区外街学生',
      kind: 'human',
      aiMode: 'poi_graph',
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
      spawnNodes: ['edge_north', 'edge_river_ne', 'factory_gate'],
      enterHideNodes: ['edge_north', 'edge_river_ne', 'factory_gate'],
      enterHideChance: { edge_north: 1.0, edge_river_ne: 1.0, factory_gate: 0.55 },
      reenterSameShopChance: 0.75,
      cooldownRange: [5.5, 14.5],
      pauseRange: [1.8, 3.4],
      goals: [
        { node: 'edge_north', weight: 4 },
        { node: 'edge_river_ne', weight: 3 },
        { node: 'bridge_mid', weight: 2 },
        { node: 'factory_gate', weight: 2 }
      ]
    },

    /* ---------- 4. 撑伞路人：从街口进出穿行，偶尔在面馆/桥头短停 ---------- */
    {
      id: 'umbrella',
      name: '北街撑伞路人',
      kind: 'human',
      aiMode: 'poi_graph',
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
      spawnNodes: ['edge_north', 'edge_river_ne'],
      enterHideNodes: ['edge_north', 'edge_river_ne', 'factory_gate'],
      enterHideChance: { edge_north: 1.0, edge_river_ne: 1.0, factory_gate: 0.45 },
      reenterSameShopChance: 0.7,
      cooldownRange: [6.0, 15.0],
      pauseRange: [2.0, 3.8],
      goals: [
        { node: 'edge_north', weight: 4 },
        { node: 'edge_river_ne', weight: 3 },
        { node: 'bridge_plaza', weight: 2 },
        { node: 'north_west', weight: 1 }
      ]
    },
    {
      id: 'umbrella_market',
      name: '南街撑伞路人',
      kind: 'human',
      aiMode: 'poi_graph',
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
      initialDelay: 2.6,
      spawnNodes: ['edge_se', 'edge_sw'],
      enterHideNodes: ['edge_se', 'edge_sw', 'noodle_door'],
      enterHideChance: { edge_se: 1.0, edge_sw: 1.0, noodle_door: 0.55 },
      reenterSameShopChance: 0.75,
      cooldownRange: [5.5, 14.5],
      pauseRange: [1.8, 3.6],
      goals: [
        { node: 'edge_sw', weight: 4 },
        { node: 'edge_se', weight: 4 },
        { node: 'noodle_door', weight: 2 }
      ]
    },

    /* ---------- 5. 三只狸花猫：少走多坐（idle 停留 6–15 秒），偶尔在安全空旷石板地短距溜达 ---------- */
    {
      id: 'cat',
      name: '桥东平地狸花猫',
      kind: 'pet',
      aiMode: 'pet_roam',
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
      kind: 'pet',
      aiMode: 'pet_roam',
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
      kind: 'pet',
      aiMode: 'pet_roam',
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

    /* ---------- 6. 小黄狗：桥头与河边步道小范围活泼活动，停留短（2–5 秒） ---------- */
    {
      id: 'dog',
      name: '河岸散步小黄狗',
      kind: 'pet',
      aiMode: 'pet_roam',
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
