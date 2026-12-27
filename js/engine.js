/* ============================================================
   《林岸》极简演出引擎（零外部依赖）
   包含：
   1. 预留空全局状态对象 gameState
   2. 首次点击舞台解锁音频 + 缺失音效时的 Web Audio 克制回退（无配乐）
   3. 透明 .webm 动态立绘加载与 .png / 长袖占位 自动回退
   4. 无按钮动作分岔（合上放回箱子 vs 翻到空白第 9 页停留凝视）
   ============================================================ */

(function () {
  'use strict';

  // 全局状态对象（供地图解锁状态与后续注意值、沉默长度、已去场景共用）
  const gameState = {
    unlockedLocations: ['old_house'],
    visitedScenes: [],
    attention: 0,
    silenceDuration: 0
  };
  window.gameState = gameState;

  const scene = window.LINAN_SCENE_01;
  if (!scene) {
    console.error('[LinAn] 未找到 LINAN_SCENE_01 剧本数据。');
    return;
  }

  /* ---------- DOM 引用 ---------- */
  const dom = {
    stage: document.getElementById('stage'),
    bgImg: document.getElementById('bg-image'),
    sceneNotebookPeek: document.getElementById('scene-notebook-peek'),

    layerChar: document.getElementById('layer-char'),
    charVideo: document.getElementById('char-video'),
    charImg: document.getElementById('char-img'),

    hotspotBox: document.getElementById('hotspot-box'),

    layerProp: document.getElementById('layer-prop'),
    logbook: document.getElementById('logbook'),
    logbookEntries: document.getElementById('logbook-entries'),
    ninthLeadText: document.getElementById('ninth-lead-text'),
    trembleStroke: document.getElementById('tremble-stroke'),
    actionCloseSpine: document.getElementById('action-close-spine'),
    actionNextPage: document.getElementById('action-next-page'),
    actionPrevPage: document.getElementById('action-prev-page'),
    actionPutInBox: document.getElementById('action-put-in-box'),
    propAmbientCue: document.getElementById('prop-ambient-cue'),

    layerDialogue: document.getElementById('layer-dialogue'),
    dialogueBox: document.getElementById('dialogue-box'),
    dialogueSpeaker: document.getElementById('dialogue-speaker'),
    dialogueText: document.getElementById('dialogue-text'),
    dialogueAdvance: document.getElementById('dialogue-advance'),

    layerCurtain: document.getElementById('layer-curtain'),
    curtainHandwriting: document.getElementById('curtain-handwriting'),
    curtainCaption: document.getElementById('curtain-caption'),
    curtainEndingTag: document.getElementById('curtain-ending-tag'),
    curtainReplay: document.getElementById('curtain-replay'),
    curtainToMap: document.getElementById('curtain-to-map'),

    layerMap: document.getElementById('layer-map'),
    layerTransition: document.getElementById('layer-transition'),
    btnReturnMap: document.getElementById('btn-return-map'),

    layerGate: document.getElementById('layer-gate')
  };

  /* ---------- 定时器统一管理（防止重开或切页残留） ---------- */
  const activeTimers = new Set();

  function setManagedTimeout(fn, ms) {
    const id = window.setTimeout(() => {
      activeTimers.delete(id);
      fn();
    }, ms);
    activeTimers.add(id);
    return id;
  }

  function clearManagedTimeout(id) {
    if (id != null) {
      window.clearTimeout(id);
      activeTimers.delete(id);
    }
  }

  function clearAllTimers() {
    activeTimers.forEach((id) => window.clearTimeout(id));
    activeTimers.clear();
  }

  /* ---------- 音频系统：首次点击解锁 + 缺失文件克制回退（无 BGM） ---------- */
  const AudioSystem = {
    unlocked: false,
    ctx: null,

    unlock() {
      if (this.unlocked) return true;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        try {
          if (!this.ctx) {
            this.ctx = new AudioCtx();
          }
          if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
          }
        } catch (_err) {
          this.ctx = null;
        }
      }
      this.unlocked = true;
      dom.stage.dataset.audioUnlocked = 'true';
      return true;
    },

    playSfx(fileUrl, fallbackKind) {
      if (!this.unlocked) return;

      if (!fileUrl) {
        this.playSynthFallback(fallbackKind);
        return;
      }

      let settled = false;
      const fallbackOnce = () => {
        if (settled) return;
        settled = true;
        this.playSynthFallback(fallbackKind);
      };

      try {
        const audio = new Audio();
        audio.preload = 'auto';
        audio.volume = fallbackKind === 'fall_distant' ? 0.72 : 0.55;

        const failTimer = setManagedTimeout(fallbackOnce, 600);

        audio.addEventListener('error', () => {
          clearManagedTimeout(failTimer);
          fallbackOnce();
        }, { once: true });

        audio.addEventListener('canplay', () => {
          if (settled) return;
          settled = true;
          clearManagedTimeout(failTimer);
          const playPromise = audio.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => this.playSynthFallback(fallbackKind));
          }
        }, { once: true });

        audio.src = fileUrl;
      } catch (_err) {
        fallbackOnce();
      }
    },

    // 无音频素材时的极克制 Web Audio 合成回退（无音乐，纯环境/物理声）
    playSynthFallback(kind) {
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      const ctx = this.ctx;
      const now = ctx.currentTime;

      if (kind === 'fall_distant') {
        // 1) 冷风掠过（低通白噪）
        this._noiseBurst(now, 2.8, 320, 0.032, 0.4, 1.1);
        // 2) 0.9s 后：远处一声有距离感的闷响
        this._muffledThud(now + 0.92, 68, 0.16, 0.36);
        // 3) 1.55s 后：极远、模糊的警笛残响（重低通滤波，极低音量）
        this._distantSiren(now + 1.55, 2.3);
        return;
      }

      if (kind === 'page_turn') {
        this._noiseBurst(now, 0.11, 1800, 0.025, 0.015, 0.07, 'highpass');
        return;
      }

      if (kind === 'box_close') {
        this._muffledThud(now, 105, 0.09, 0.14);
        this._noiseBurst(now, 0.12, 420, 0.02, 0.01, 0.08, 'lowpass');
      }
    },

    _noiseBurst(startTime, duration, freq, peakGain, attack, release, filterType) {
      const ctx = this.ctx;
      const sampleRate = ctx.sampleRate;
      const length = Math.max(1, Math.floor(sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType || 'lowpass';
      filter.frequency.setValueAtTime(freq, startTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(attack, duration * 0.4));
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      src.start(startTime);
      src.stop(startTime + duration + 0.02);
    },

    _muffledThud(startTime, baseFreq, peakGain, duration) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, startTime);
      osc.frequency.exponentialRampToValueAtTime(28, startTime + duration);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(120, startTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    },

    _distantSiren(startTime, duration) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, startTime);
      osc.frequency.linearRampToValueAtTime(670, startTime + duration * 0.45);
      osc.frequency.linearRampToValueAtTime(480, startTime + duration);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(640, startTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(0.018, startTime + duration * 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + duration + 0.04);
    }
  };

  /* ---------- 素材加载与回退（背景 / 纸张 / 透明 .webm 立绘） ---------- */
  function loadOptionalImage(imgEl, url, onSuccess, onFail) {
    if (!url) {
      if (onFail) onFail();
      return;
    }
    const probe = new Image();
    probe.onload = () => {
      if (probe.naturalWidth > 0) {
        if (imgEl) {
          imgEl.src = url;
          imgEl.classList.add('is-loaded');
        }
        if (onSuccess) onSuccess(url);
      } else if (onFail) {
        onFail();
      }
    };
    probe.onerror = () => {
      if (onFail) onFail();
    };
    probe.src = url;
  }

  function loadPortraitWithFallback(webmUrl, pngUrl) {
    const video = dom.charVideo;
    const img = dom.charImg;
    const layer = dom.layerChar;

    const usePlaceholder = () => {
      video.removeAttribute('src');
      video.load();
      layer.dataset.renderMode = 'placeholder';
    };

    const tryPng = () => {
      video.removeAttribute('src');
      video.load();
      if (!pngUrl) {
        usePlaceholder();
        return;
      }
      loadOptionalImage(
        img,
        pngUrl,
        () => {
          layer.dataset.renderMode = 'png';
        },
        () => {
          usePlaceholder();
        }
      );
    };

    const supportsWebm =
      typeof video.canPlayType === 'function' &&
      (video.canPlayType('video/webm; codecs="vp9"') !== '' ||
        video.canPlayType('video/webm; codecs="vp8"') !== '' ||
        video.canPlayType('video/webm') !== '');

    if (!supportsWebm || !webmUrl) {
      tryPng();
      return;
    }

    let decided = false;
    const failToPng = () => {
      if (decided) return;
      decided = true;
      clearManagedTimeout(timeoutId);
      tryPng();
    };

    const timeoutId = setManagedTimeout(failToPng, 1200);

    video.addEventListener('error', failToPng, { once: true });
    video.addEventListener('loadeddata', () => {
      if (decided) return;
      decided = true;
      clearManagedTimeout(timeoutId);
      const p = video.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          layer.dataset.renderMode = 'webm';
        }).catch(() => {
          tryPng();
        });
      } else {
        layer.dataset.renderMode = 'webm';
      }
    }, { once: true });

    video.src = webmUrl;
    video.load();
  }

  /* ---------- 渲染清算日志内容（纯数据驱动，不写死文本） ---------- */
  function renderLogbookData() {
    dom.logbookEntries.innerHTML = '';

    scene.logbook.entries.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'entry-item' + (item.isSelf ? ' entry-self' : '');

      const idx = document.createElement('span');
      idx.className = 'entry-index';
      idx.textContent = item.index;
      li.appendChild(idx);

      if (item.redacted) {
        const blurBar = document.createElement('span');
        blurBar.className = 'entry-redacted';
        blurBar.style.setProperty('--redacted-w', item.width || '7em');
        blurBar.setAttribute('aria-label', '字迹模糊未定');
        li.appendChild(blurBar);
      } else {
        const textSpan = document.createElement('span');
        textSpan.textContent = item.text || '';
        li.appendChild(textSpan);

        if (item.redactedTail) {
          const tailBar = document.createElement('span');
          tailBar.className = 'entry-redacted';
          tailBar.style.setProperty('--redacted-w', item.width || '5em');
          tailBar.setAttribute('aria-label', '后半句未定');
          li.appendChild(tailBar);
        }

        if (item.subtext) {
          const sub = document.createElement('span');
          sub.className = 'entry-subtext';
          sub.textContent = item.subtext;
          li.appendChild(sub);
        }

        if (item.marginNote) {
          const note = document.createElement('span');
          note.className = 'entry-margin-note';
          note.textContent = item.marginNote;
          li.appendChild(note);
        }
      }

      dom.logbookEntries.appendChild(li);
    });

    dom.ninthLeadText.textContent = scene.logbook.ninthLead;
  }

  /* ---------- 运行时状态机 ---------- */
  const runtime = {
    phase: 'gate', // gate | map | opening | room | logbook | branch_end | curtain_end
    isTransitioning: false,
    beatQueue: [],
    beatIndex: 0,
    onBeatsDone: null,
    canAdvanceDialogue: false,
    currentPage: 1,
    branchCommitted: false,
    gazeStrokeTimer: null,
    gazeCommitTimer: null
  };

  function setPhase(nextPhase) {
    runtime.phase = nextPhase;
    dom.stage.dataset.phase = nextPhase;
  }

  /* ---------- 对话/旁白队列 ---------- */
  function hideDialogue() {
    runtime.canAdvanceDialogue = false;
    dom.layerDialogue.classList.remove('is-visible');
    dom.dialogueAdvance.classList.remove('is-ready');
  }

  function showDialogueBeats(beats, onDone) {
    runtime.beatQueue = beats.slice();
    runtime.beatIndex = 0;
    runtime.onBeatsDone = onDone;
    renderCurrentBeat();
  }

  function renderCurrentBeat() {
    const beat = runtime.beatQueue[runtime.beatIndex];
    if (!beat) {
      hideDialogue();
      const cb = runtime.onBeatsDone;
      runtime.onBeatsDone = null;
      if (typeof cb === 'function') cb();
      return;
    }

    runtime.canAdvanceDialogue = false;
    dom.dialogueSpeaker.textContent = beat.speaker || '';
    dom.dialogueText.textContent = beat.text;
    dom.dialogueAdvance.classList.remove('is-ready');
    dom.layerDialogue.classList.add('is-visible');

    setManagedTimeout(() => {
      runtime.canAdvanceDialogue = true;
      dom.dialogueAdvance.classList.add('is-ready');
    }, 320);
  }

  function advanceDialogue() {
    if (!runtime.canAdvanceDialogue) return;
    runtime.beatIndex += 1;
    renderCurrentBeat();
  }

  /* ---------- 地图阶段与平滑淡入淡出切换 ---------- */
  function resetSceneLayers() {
    clearAllTimers();
    cancelGazeTimers();
    runtime.branchCommitted = false;
    runtime.currentPage = 1;

    dom.hotspotBox.classList.remove('is-active');
    dom.sceneNotebookPeek.classList.remove('is-taken');
    dom.logbook.dataset.page = '1';
    dom.logbook.dataset.closing = 'false';
    dom.logbook.style.transform = '';
    dom.layerProp.setAttribute('aria-hidden', 'true');
    dom.trembleStroke.classList.remove('is-forming', 'is-committed');
    hideDialogue();

    dom.curtainHandwriting.textContent = '';
    dom.curtainHandwriting.classList.remove('is-shown');
    dom.curtainCaption.textContent = '';
    dom.curtainCaption.classList.remove('is-shown');
    dom.curtainEndingTag.textContent = '';
    dom.curtainEndingTag.classList.remove('is-shown');
    dom.curtainReplay.classList.remove('is-shown');
    if (dom.curtainToMap) dom.curtainToMap.classList.remove('is-shown');
    dom.layerCurtain.classList.remove('is-visible');
  }

  function runFadeTransition(onMidpoint) {
    if (runtime.isTransitioning) return;
    runtime.isTransitioning = true;
    dom.layerTransition.classList.add('is-active');

    window.setTimeout(() => {
      if (typeof onMidpoint === 'function') onMidpoint();
      window.setTimeout(() => {
        dom.layerTransition.classList.remove('is-active');
        runtime.isTransitioning = false;
      }, 80);
    }, 380);
  }

  function enterMapScene(withFade) {
    const showMap = () => {
      resetSceneLayers();
      dom.layerGate.classList.add('is-hidden');
      if (dom.layerMap) dom.layerMap.setAttribute('aria-hidden', 'false');
      setPhase('map');
      if (window.LinAnMap && typeof window.LinAnMap.refresh === 'function') {
        window.LinAnMap.refresh();
      }
    };

    if (withFade) {
      runFadeTransition(showMap);
    } else {
      showMap();
    }
  }

  function enterLocationFromMap(loc) {
    if (!loc || runtime.phase !== 'map' || runtime.isTransitioning) return;
    if (loc.targetScene !== scene.id) return;

    if (!gameState.visitedScenes.includes(loc.id)) {
      gameState.visitedScenes.push(loc.id);
    }

    runFadeTransition(() => {
      if (window.LinAnMap && typeof window.LinAnMap.stopAnimation === 'function') {
        window.LinAnMap.stopAnimation();
      }
      if (dom.layerMap) dom.layerMap.setAttribute('aria-hidden', 'true');
      startOpeningSequence();
    });
  }

  function returnToMap() {
    if (runtime.phase === 'gate' || runtime.phase === 'map' || runtime.isTransitioning) return;
    enterMapScene(true);
  }

  /* ---------- 阶段 1：结局黑屏 → 遗言 → 留白 → 坠楼声 ---------- */
  function startOpeningSequence() {
    resetSceneLayers();
    dom.layerGate.classList.add('is-hidden');
    if (dom.layerMap) dom.layerMap.setAttribute('aria-hidden', 'true');

    dom.curtainHandwriting.textContent = scene.opening.lastWords;

    setPhase('opening');
    dom.layerCurtain.classList.add('is-visible');

    // 浮出「好好活着」
    setManagedTimeout(() => {
      dom.curtainHandwriting.classList.add('is-shown');
    }, scene.opening.fadeInDelayMs);

    // 淡出，进入两三秒纯黑留白
    const fadeOutAt = scene.opening.fadeInDelayMs + scene.opening.holdWordsMs;
    setManagedTimeout(() => {
      dom.curtainHandwriting.classList.remove('is-shown');
    }, fadeOutAt);

    // 有距离感的坠楼声（风、闷响、远处警笛）
    const fallAt = fadeOutAt + scene.opening.silenceBeforeFallMs;
    setManagedTimeout(() => {
      AudioSystem.playSfx(scene.assets.sfxFall, 'fall_distant');
    }, fallAt);

    // 切入晚棉整理遗物场景
    const cutToRoomAt = fallAt + scene.opening.holdAfterFallMs;
    setManagedTimeout(() => {
      enterRoomScene();
    }, cutToRoomAt);
  }

  /* ---------- 阶段 2：晚棉整理遗物（2D 场景 + 半身立绘） ---------- */
  function enterRoomScene() {
    setPhase('room');
    dom.layerCurtain.classList.remove('is-visible');

    setManagedTimeout(() => {
      showDialogueBeats(scene.roomBeats, () => {
        // 激活桌面纸箱热区
        dom.hotspotBox.classList.add('is-active');
      });
    }, 900);
  }

  /* ---------- 阶段 3：翻开清算日志（无按钮动作分岔） ---------- */
  function openLogbook() {
    if (runtime.phase !== 'room') return;
    dom.hotspotBox.classList.remove('is-active');
    dom.sceneNotebookPeek.classList.add('is-taken');
    hideDialogue();

    setPhase('logbook');
    dom.layerProp.setAttribute('aria-hidden', 'false');
    setLogbookPage(1, false);
    AudioSystem.playSfx(scene.assets.sfxPage, 'page_turn');
  }

  function updateAmbientCue() {
    if (runtime.phase !== 'logbook' || runtime.branchCommitted) {
      dom.propAmbientCue.textContent = '';
      return;
    }
    if (runtime.currentPage === 1) {
      dom.propAmbientCue.textContent = '点右侧纸角往后翻 · 点左侧书脊或下方纸箱合上放回';
    } else {
      dom.propAmbientCue.textContent = '停在这一页不动，或合上放回箱子';
    }
  }

  function cancelGazeTimers() {
    clearManagedTimeout(runtime.gazeStrokeTimer);
    clearManagedTimeout(runtime.gazeCommitTimer);
    runtime.gazeStrokeTimer = null;
    runtime.gazeCommitTimer = null;
    dom.trembleStroke.classList.remove('is-forming', 'is-committed');
  }

  function startNinthPageGaze() {
    cancelGazeTimers();
    if (runtime.branchCommitted) return;

    runtime.gazeStrokeTimer = setManagedTimeout(() => {
      if (runtime.phase !== 'logbook' || runtime.currentPage !== 9 || runtime.branchCommitted) return;
      dom.trembleStroke.classList.add('is-forming');
    }, scene.logbook.gazeFormStrokeMs);

    runtime.gazeCommitTimer = setManagedTimeout(() => {
      if (runtime.phase !== 'logbook' || runtime.currentPage !== 9 || runtime.branchCommitted) return;
      commitFollowBranch();
    }, scene.logbook.gazeCommitMs);
  }

  function setLogbookPage(pageNum, playSound) {
    if (runtime.branchCommitted) return;
    runtime.currentPage = pageNum;
    dom.logbook.dataset.page = String(pageNum);

    if (playSound) {
      AudioSystem.playSfx(scene.assets.sfxPage, 'page_turn');
    }

    if (pageNum === 9) {
      startNinthPageGaze();
    } else {
      cancelGazeTimers();
    }
    updateAmbientCue();
  }

  /* 分岔 A：合上放回箱子 → 平静生活线 */
  function commitPeacefulBranch() {
    if (runtime.phase !== 'logbook' || runtime.branchCommitted) return;
    runtime.branchCommitted = true;
    cancelGazeTimers();
    updateAmbientCue();

    AudioSystem.playSfx(scene.assets.sfxClose, 'box_close');
    dom.logbook.style.transform = '';
    dom.logbook.dataset.closing = 'true';

    setManagedTimeout(() => {
      dom.layerProp.setAttribute('aria-hidden', 'true');
      dom.sceneNotebookPeek.classList.remove('is-taken');
      setPhase('branch_end');

      showDialogueBeats(scene.branches.peaceful.beats, () => {
        showEndingCurtain(scene.branches.peaceful.endingTag);
      });
    }, 760);
  }

  /* 分岔 B：在空白第 9 页停留很久 → 重走哥哥的路 */
  function commitFollowBranch() {
    if (runtime.phase !== 'logbook' || runtime.branchCommitted) return;
    runtime.branchCommitted = true;
    clearManagedTimeout(runtime.gazeStrokeTimer);
    clearManagedTimeout(runtime.gazeCommitTimer);
    updateAmbientCue();

    dom.trembleStroke.classList.remove('is-forming');
    dom.trembleStroke.classList.add('is-committed');

    setManagedTimeout(() => {
      dom.layerProp.setAttribute('aria-hidden', 'true');
      setPhase('branch_end');

      showDialogueBeats(scene.branches.follow.beats, () => {
        showEndingCurtain(scene.branches.follow.endingTag);
      });
    }, 1150);
  }

  function showEndingCurtain(endingTag) {
    setPhase('curtain_end');
    dom.curtainHandwriting.textContent = '';
    dom.curtainHandwriting.classList.remove('is-shown');
    dom.curtainCaption.textContent = '';
    dom.curtainCaption.classList.remove('is-shown');
    dom.curtainEndingTag.textContent = endingTag;
    dom.layerCurtain.classList.add('is-visible');

    setManagedTimeout(() => {
      dom.curtainEndingTag.classList.add('is-shown');
    }, 550);

    setManagedTimeout(() => {
      dom.curtainReplay.classList.add('is-shown');
      if (dom.curtainToMap) dom.curtainToMap.classList.add('is-shown');
    }, 1250);
  }

  /* ---------- 手势与拖拽（支持触控和鼠标：左右滑翻页，向下拖回纸箱） ---------- */
  function bindLogbookGestures() {
    let pointerActive = false;
    let startX = 0;
    let startY = 0;
    let deltaX = 0;
    let deltaY = 0;

    dom.logbook.addEventListener('pointerdown', (e) => {
      if (runtime.phase !== 'logbook' || runtime.branchCommitted) return;
      // 忽略直接点在明确动作热区上的按下
      if (e.target.closest('.page-corner, .logbook-spine-zone')) return;

      pointerActive = true;
      startX = e.clientX;
      startY = e.clientY;
      deltaX = 0;
      deltaY = 0;
      dom.logbook.style.transition = 'none';
      if (dom.logbook.setPointerCapture) {
        try { dom.logbook.setPointerCapture(e.pointerId); } catch (_err) {}
      }
    });

    dom.logbook.addEventListener('pointermove', (e) => {
      if (!pointerActive) return;
      deltaX = e.clientX - startX;
      deltaY = e.clientY - startY;

      // 向下拖向纸箱时的阻尼位移反馈
      if (deltaY > 12 && Math.abs(deltaY) > Math.abs(deltaX)) {
        const clampedY = Math.min(deltaY * 0.55, 92);
        dom.logbook.style.transform = 'translateY(' + clampedY + 'px) scale(' + (1 - clampedY * 0.0014) + ')';
        dom.actionPutInBox.classList.toggle('is-drag-target', deltaY > 56);
      } else {
        dom.logbook.style.transform = '';
        dom.actionPutInBox.classList.remove('is-drag-target');
      }
    });

    const endGesture = () => {
      if (!pointerActive) return;
      pointerActive = false;
      dom.logbook.style.transition = '';
      dom.actionPutInBox.classList.remove('is-drag-target');

      // 向下拖进纸箱 → 合上放回
      if (deltaY > 56 && Math.abs(deltaY) > Math.abs(deltaX)) {
        commitPeacefulBranch();
        return;
      }

      dom.logbook.style.transform = '';

      // 左滑翻到第 9 页 / 右滑翻回第 1 页
      if (deltaX < -48 && runtime.currentPage === 1) {
        setLogbookPage(9, true);
      } else if (deltaX > 48 && runtime.currentPage === 9) {
        setLogbookPage(1, true);
      }
    };

    dom.logbook.addEventListener('pointerup', endGesture);
    dom.logbook.addEventListener('pointercancel', endGesture);
  }

  /* ---------- 事件绑定 ---------- */
  function bindEvents() {
    // 1. 首次点击舞台解锁音频并进入 2.5D 县城地图
    const handleGateStart = () => {
      if (runtime.phase !== 'gate') return;
      AudioSystem.unlock();
      enterMapScene(false);
    };

    dom.layerGate.addEventListener('click', handleGateStart);
    dom.layerGate.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleGateStart();
      }
    });

    // 任意首次点击舞台都确保音频已解锁
    dom.stage.addEventListener('pointerdown', () => {
      AudioSystem.unlock();
    }, { once: true });

    // 2. 推进对话
    dom.dialogueBox.addEventListener('click', advanceDialogue);

    // 3. 场景纸箱热区：翻开旧本子
    dom.hotspotBox.addEventListener('click', openLogbook);
    dom.hotspotBox.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openLogbook();
      }
    });

    // 4. 日志无按钮动作热区
    dom.actionNextPage.addEventListener('click', () => setLogbookPage(9, true));
    dom.actionPrevPage.addEventListener('click', () => setLogbookPage(1, true));
    dom.actionCloseSpine.addEventListener('click', commitPeacefulBranch);
    dom.actionPutInBox.addEventListener('click', commitPeacefulBranch);

    [
      [dom.actionNextPage, () => setLogbookPage(9, true)],
      [dom.actionPrevPage, () => setLogbookPage(1, true)],
      [dom.actionCloseSpine, commitPeacefulBranch],
      [dom.actionPutInBox, commitPeacefulBranch]
    ].forEach(([el, handler]) => {
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handler();
        }
      });
    });

    // 5. 键盘便捷操作（Space 推进，方向键翻页，Esc 合上）
    window.addEventListener('keydown', (e) => {
      if (runtime.phase === 'room' && runtime.canAdvanceDialogue && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        advanceDialogue();
      } else if (runtime.phase === 'branch_end' && runtime.canAdvanceDialogue && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        advanceDialogue();
      } else if (runtime.phase === 'logbook' && !runtime.branchCommitted) {
        if (e.key === 'ArrowRight' && runtime.currentPage === 1) {
          setLogbookPage(9, true);
        } else if (e.key === 'ArrowLeft' && runtime.currentPage === 9) {
          setLogbookPage(1, true);
        } else if (e.key === 'Escape') {
          commitPeacefulBranch();
        }
      }
    });

    // 6. 重看本场 / 返回地图
    const handleReplay = () => {
      if (runtime.phase !== 'curtain_end') return;
      startOpeningSequence();
    };
    dom.curtainReplay.addEventListener('click', handleReplay);
    dom.curtainReplay.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleReplay();
      }
    });

    if (dom.curtainToMap) {
      dom.curtainToMap.addEventListener('click', returnToMap);
      dom.curtainToMap.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          returnToMap();
        }
      });
    }

    if (dom.btnReturnMap) {
      dom.btnReturnMap.addEventListener('click', returnToMap);
    }

    bindLogbookGestures();
  }

  /* ---------- 初始化 ---------- */
  function init() {
    renderLogbookData();
    loadOptionalImage(dom.bgImg, scene.assets.bg);
    loadOptionalImage(null, scene.assets.logbookPaper, (url) => {
      dom.logbook.style.backgroundImage = 'url("' + url + '")';
      dom.logbook.classList.add('has-custom-paper');
    });
    loadPortraitWithFallback(scene.assets.charWebm, scene.assets.charPng);
    if (window.LinAnMap && typeof window.LinAnMap.init === 'function') {
      window.LinAnMap.init({
        onEnterLocation: enterLocationFromMap
      });
    }
    bindEvents();
  }

  init();
})();
