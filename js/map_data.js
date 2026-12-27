/* ============================================================
   《林岸》小镇地图配置数据（纯数据，与渲染解耦）
   - bg       : 正式 2.5D 手绘 16:9 小镇地图路径
   - locations: 地点热区与标签坐标配置数组（16:9 画布百分比）
   - actors   : 14 位差异化小镇居民与猫狗（11 移动 + 3 常驻生活点，零新增素材）
     * filter       : 低饱和阴天微调色差（保持整体冷灰蓝氛围统一）
     * initialDelay : 错峰出场秒数（避免 2 辆小电驴重叠）
     * loopMode     : 'pingpong' | 'oneway' | 'stationary'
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

  // 全镇 14 位活跃角色（11 处巡游 + 3 处常驻生活点，均校准至空旷道路/人行道中心线）
  actors: [
    /* ---------- 1. 错峰出现的 2 辆单向小电驴（沿主干道机动车道中心行驶） ---------- */
    {
      id: 'scooter',
      name: '骑电驴路人甲',
      kind: 'vehicle',
      loopMode: 'oneway',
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
      respawnRange: [4.5, 8.5],
      midStopChance: 0,
      startProgress: 0.28,
      path: [
        { x: -5, y: 21.5 },
        { x: 10, y: 32.5 },
        { x: 21.5, y: 42.5 },
        { x: 27.2, y: 51.8 },
        { x: 31.8, y: 57.5 },
        { x: 43.2, y: 69.5 },
        { x: 59.0, y: 82.0 },
        { x: 76.5, y: 101.5 }
      ]
    },
    {
      id: 'scooter_2',
      name: '骑电驴路人乙',
      kind: 'vehicle',
      loopMode: 'oneway',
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
      respawnRange: [6.0, 10.5],
      initialDelay: 4.8,
      midStopChance: 0,
      startProgress: 0,
      path: [
        { x: -4, y: 20.5 },
        { x: 11.5, y: 31.5 },
        { x: 22.8, y: 41.2 },
        { x: 28.4, y: 50.8 },
        { x: 33.2, y: 56.8 },
        { x: 44.8, y: 68.5 },
        { x: 60.5, y: 80.8 },
        { x: 78.0, y: 100.5 }
      ]
    },

    /* ---------- 2. 两位不同片区漫步的大妈 ---------- */
    {
      id: 'granny',
      name: '桥头买菜大妈',
      kind: 'human',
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
      pauseRange: [1.7, 3.0],
      midStopChance: 0.65,
      startProgress: 0.42,
      path: [
        { x: 70.0, y: 50.8 },
        { x: 77.0, y: 55.2 },
        { x: 84.0, y: 59.6 },
        { x: 88.5, y: 62.0 }
      ]
    },
    {
      id: 'granny_north',
      name: '左上街巷大妈',
      kind: 'human',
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
      pauseRange: [2.0, 3.4],
      midStopChance: 0.68,
      startProgress: 0.36,
      path: [
        { x: 4.5, y: 28.0 },
        { x: 11.5, y: 33.5 },
        { x: 18.5, y: 38.0 },
        { x: 23.5, y: 35.8 }
      ]
    },

    /* ---------- 3. 三位不同路线的学生 ---------- */
    {
      id: 'student',
      name: '面馆前学生',
      kind: 'human',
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
      speed: 2.75,
      gaitSec: 0.61,
      shadowW: 0.54,
      pauseRange: [1.5, 2.6],
      midStopChance: 0.55,
      startProgress: 0.46,
      path: [
        { x: 46.8, y: 65.8 },
        { x: 51.0, y: 66.2 },
        { x: 55.2, y: 64.0 },
        { x: 59.2, y: 61.8 }
      ]
    },
    {
      id: 'student_south',
      name: '旧屋街口学生',
      kind: 'human',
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
      filter: 'hue-rotate(14deg) saturate(0.82) brightness(0.93)',
      pauseRange: [1.6, 2.8],
      midStopChance: 0.5,
      startProgress: 0.62,
      path: [
        { x: 27.5, y: 96.5 },
        { x: 36.0, y: 91.0 },
        { x: 44.5, y: 84.5 },
        { x: 49.5, y: 79.5 }
      ]
    },
    {
      id: 'student_factory',
      name: '厂区外街学生',
      kind: 'human',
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
      speed: 2.9,
      gaitSec: 0.59,
      shadowW: 0.55,
      filter: 'hue-rotate(-16deg) saturate(0.76) brightness(0.97)',
      pauseRange: [1.5, 2.5],
      midStopChance: 0.45,
      startProgress: 0.22,
      path: [
        { x: 47.2, y: 26.8 },
        { x: 55.8, y: 33.4 },
        { x: 64.2, y: 39.2 },
        { x: 69.5, y: 44.8 }
      ]
    },

    /* ---------- 4. 两位不同街区的撑伞路人 ---------- */
    {
      id: 'umbrella',
      name: '上街口撑伞路人',
      kind: 'human',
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
      pauseRange: [1.6, 2.8],
      midStopChance: 0.55,
      startProgress: 0.32,
      path: [
        { x: 39.0, y: 22.0 },
        { x: 43.8, y: 18.5 },
        { x: 48.5, y: 14.8 }
      ]
    },
    {
      id: 'umbrella_market',
      name: '菜场街口撑伞路人',
      kind: 'human',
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
      speed: 1.95,
      gaitSec: 0.69,
      shadowW: 0.42,
      filter: 'hue-rotate(24deg) saturate(0.68) brightness(0.91)',
      pauseRange: [1.8, 3.0],
      midStopChance: 0.58,
      startProgress: 0.54,
      path: [
        { x: 62.5, y: 85.0 },
        { x: 69.5, y: 91.5 },
        { x: 76.5, y: 97.5 }
      ]
    },

    /* ---------- 5. 漫游的狸花猫与小黄狗（完全避开电线杆与路牌） ---------- */
    {
      id: 'cat',
      name: '桥东平地溜达狸花猫',
      kind: 'pet',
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
      speed: 1.7,
      gaitSec: 0.56,
      shadowW: 0.62,
      pauseRange: [1.8, 3.2],
      midStopChance: 0.72,
      startProgress: 0.4,
      path: [
        { x: 84.5, y: 62.6 },
        { x: 89.2, y: 64.2 },
        { x: 93.8, y: 62.6 }
      ]
    },
    {
      id: 'dog',
      name: '河岸散步小黄狗',
      kind: 'pet',
      sprite: 'assets/sprites/walk/dog_idle.png',
      idleSprite: 'assets/sprites/walk/dog_idle.png',
      frames: [
        'assets/sprites/walk/dog_0.png',
        'assets/sprites/walk/dog_1.png',
        'assets/sprites/walk/dog_2.png',
        'assets/sprites/walk/dog_3.png'
      ],
      idleFrame: 1,
      walkFps: 7.8,
      heightPct: 3.05,
      speed: 2.35,
      gaitSec: 0.51,
      shadowW: 0.64,
      pauseRange: [1.5, 2.8],
      midStopChance: 0.62,
      startProgress: 0.3,
      path: [
        { x: 73.5, y: 46.5 },
        { x: 80.5, y: 40.5 },
        { x: 88.5, y: 34.0 },
        { x: 94.5, y: 29.0 }
      ]
    },

    /* ---------- 6. 三处常驻生活点（固定 idle 呼吸待机，四脚完全落在空旷平地上） ---------- */
    {
      id: 'granny_market_idle',
      name: '菜市场棚边驻足大妈',
      kind: 'human',
      loopMode: 'stationary',
      sprite: 'assets/sprites/walk/granny_idle.png',
      idleSprite: 'assets/sprites/walk/granny_idle.png',
      heightPct: 5.25,
      shadowW: 0.55,
      facing: 1,
      filter: 'hue-rotate(16deg) saturate(0.84) brightness(0.96)',
      x: 76.4,
      y: 92.6
    },
    {
      id: 'cat_noodle_idle',
      name: '面馆门前空地蹲坐狸花猫',
      kind: 'pet',
      loopMode: 'stationary',
      sprite: 'assets/sprites/walk/cat_idle.png',
      idleSprite: 'assets/sprites/walk/cat_idle.png',
      heightPct: 2.75,
      shadowW: 0.62,
      facing: 1,
      filter: 'hue-rotate(-10deg) saturate(0.85) brightness(0.94)',
      x: 51.2,
      y: 62.6
    },
    {
      id: 'cat_oldhouse_idle',
      name: '旧屋院门前空地蹲坐狸花猫',
      kind: 'pet',
      loopMode: 'stationary',
      sprite: 'assets/sprites/walk/cat_idle.png',
      idleSprite: 'assets/sprites/walk/cat_idle.png',
      heightPct: 2.65,
      shadowW: 0.62,
      facing: 1,
      filter: 'hue-rotate(12deg) saturate(0.92) brightness(1.03)',
      x: 32.8,
      y: 87.2
    }
  ]
};
