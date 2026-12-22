/* ============================================================
   《林岸》第 1 场切片数据：结局黑屏 → 晚棉整理遗物翻出清算日志
   严格遵守总纲与第六节红线：
   - 不编造标【待】的名录条目（1、2、4、5、6 留白/模糊占位）
   - 不加背景音乐与血腥元素
   - 台词只给一句，解释不进正文
   ============================================================ */

window.LINAN_SCENE_01 = {
  id: 'ending_relics_slice',
  assets: {
    bg: 'assets/bg/room_relics.png',
    charWebm: 'assets/char/mian_idle.webm',
    charPng: 'assets/char/mian_idle.png',
    logbookPaper: 'assets/props/logbook_paper.png',
    sfxFall: 'assets/audio/fall_distant.mp3',
    sfxPage: 'assets/audio/page_turn.mp3',
    sfxClose: 'assets/audio/box_close.mp3'
  },

  // 结局黑屏：手写体「好好活着」→ 两三秒留白 → 有距离感的坠楼声
  opening: {
    lastWords: '好好活着',
    fadeInDelayMs: 450,
    holdWordsMs: 2500,
    silenceBeforeFallMs: 2300,
    holdAfterFallMs: 3400
  },

  // 切入遗物房间：克制单句，不解释
  roomBeats: [
    { speaker: '', text: '箱子不大，东西都叠得整整齐齐。' },
    { speaker: '', text: '压在最底下的，是一本深色封皮的旧本子。' }
  ],

  // 清算日志内容（与「好好活着」共用同一手写笔迹）
  logbook: {
    entries: [
      { index: '一、', redacted: true, width: '7.4em' },
      { index: '二、', redacted: true, width: '6.0em' },
      { index: '三、', text: '林书成。', redactedTail: true, width: '5.2em' },
      { index: '四、', redacted: true, width: '8.0em' },
      { index: '五、', redacted: true, width: '6.6em' },
      { index: '六、', redacted: true, width: '7.0em' },
      { index: '七、', text: '崔广福。', marginNote: '棉，这条别学。' },
      { index: '八、', text: '我。', subtext: '我也成了他们。', isSelf: true }
    ],
    ninthLead: '如果有一天你也想动手，先看这一页。',
    // 在空白第 9 页停留凝视的触发时间（毫秒）
    gazeFormStrokeMs: 2200,
    gazeCommitMs: 5200
  },

  // 无按钮动作分岔收束
  branches: {
    peaceful: {
      id: 'peaceful',
      beats: [
        { speaker: '', text: '她把本子合上，放回了箱子最底下。' },
        { speaker: '', text: '窗外天色暗了一点。' }
      ],
      endingTag: '分支：平静生活线（原型切片完）'
    },
    follow: {
      id: 'follow',
      beats: [
        { speaker: '', text: '她在那一页停了很久。' },
        { speaker: '', text: '纸面很静。' }
      ],
      endingTag: '分支：重走哥哥的路（原型切片完）'
    }
  }
};
