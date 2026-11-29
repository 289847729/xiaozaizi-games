// Smoke scenario: M3.3 — 防猜题、第 1 次答错就讲解、金灰星、整关规则、庆祝特效；以及 M3.2 — 首页只显示小动物 + 菜单 BGM + 符号介绍 + 共享组件点数 + 第2次答错示范
// + 自动语音不被切断（§6.3）+ L1~L4 各完整一局 + 家长页长按入口与手动调级别（L2 = 5 以内减法）
export default [
  {
    name: 'reaches StartScene',
    action: 'waitFor',
    expression: `game.scene.isActive('StartScene')`,
    timeout: 10000,
  },
  { name: 'start-page', action: 'screenshot' },
  {
    name: 'BGM is silent on StartScene before the user clicks (browser autoplay rule)',
    action: 'expect',
    expect: {
      expression: `game.registry.get('audioManager').isBgmPlaying()`,
      equals: false,
    },
  },
  {
    name: 'click Start button',
    action: 'click',
    x: 640,
    y: 393,
  },
  {
    name: 'enters ThemeSelectScene',
    action: 'waitFor',
    expression: `game.scene.isActive('ThemeSelectScene')`,
    timeout: 5000,
  },
  {
    name: 'menu BGM starts on ThemeSelectScene',
    action: 'waitFor',
    expression: `game.registry.get('audioManager').isBgmPlaying() === true`,
    timeout: 3000,
  },
  {
    name: 'ThemeSelectScene shows only animals (unfinished themes hidden, ultraman assets absent)',
    action: 'expect',
    expect: {
      expression: `(() => { const cs = scene('ThemeSelectScene').themeCards; return cs.length === 1 && cs[0].themeId === 'animals'; })()`,
      equals: true,
    },
  },
  { name: 'theme-select-animals-only', action: 'screenshot' },
  {
    name: 'click animals theme card (single card centered at x=640)',
    action: 'click',
    x: 640,
    y: 396,
  },
  {
    name: 'enters GameSelectScene',
    action: 'waitFor',
    expression: `game.scene.isActive('GameSelectScene')`,
    timeout: 5000,
  },
  {
    name: 'menu BGM keeps playing across menu pages without a second instance',
    action: 'expect',
    expect: {
      expression: `game.registry.get('audioManager').isBgmPlaying() === true && game.sound.sounds.filter((s) => s.key === 'bgm.menu').length === 1`,
      equals: true,
    },
  },
  {
    name: 'GameSelectScene shows only arith card (1 card)',
    action: 'expect',
    expect: {
      expression: `(() => { const cs = scene('GameSelectScene').gameCards; return cs.length === 1 && cs[0].gameId === 'arith'; })()`,
      equals: true,
    },
  },
  {
    name: 'hover arith game card',
    action: 'move',
    x: 640,
    y: 360,
  },
  { name: 'wait hover delay for arith game name', action: 'wait', ms: 450 },
  {
    name: 'hovering arith game card speaks nav.game.arith',
    action: 'expect',
    expect: {
      expression: `game.registry.get('audioManager').lastSpokenKey`,
      equals: 'nav.game.arith',
    },
  },
  {
    name: 'reset progress with fresh symbolIntroCount before entering ArithScene',
    action: 'eval',
    code: `game.registry.get('progressStore').reset();`,
  },
  {
    name: 'click arith game card',
    action: 'click',
    x: 640,
    y: 360,
  },
  // ── M3.5 §3.1：选玩法后先进闯关地图 ───────────────────────────────────────
  {
    name: 'enters MapScene (not ArithScene) after choosing arith',
    action: 'waitFor',
    expression: `game.scene.isActive('MapScene') && !game.scene.isActive('ArithScene') && scene('MapScene').nodes.length === 7`,
    timeout: 5000,
  },
  {
    name: 'first visit: only 第 1 关 is open; 2~4 locked; 5~7 not ready yet; no animation, no automatic voice',
    action: 'expect',
    expect: {
      expression: `(() => { const m = scene('MapScene'); return m.nodeStates.join(',') === 'current,locked,locked,locked,soon,soon,soon' && m.animState === 'idle' && game.registry.get('audioManager').getCurrentVoiceKey() === null; })()`,
      equals: true,
    },
  },
  { name: 'map-first', action: 'screenshot' },
  {
    name: 'tap locked 第 2 关',
    action: 'eval',
    code: `const n = scene('MapScene').nodes[1]; n.emit('pointerdown'); n.emit('pointerup');`,
  },
  {
    name: 'locked: stays on the map and says "先过前面的关哦"',
    action: 'expect',
    expect: {
      expression: `(() => { const m = scene('MapScene'); return game.scene.isActive('MapScene') && !game.scene.isActive('ArithScene') && m.lastTap.level === 2 && m.lastTap.result === 'locked' && game.registry.get('audioManager').lastSpokenKey === 'map.locked'; })()`,
      equals: true,
    },
  },
  { name: 'wait lock shake', action: 'wait', ms: 80 },
  { name: 'map-locked-tap', action: 'screenshot' },
  {
    name: 'hover 第 1 关',
    action: 'eval',
    code: `scene('MapScene').nodes[0].emit('pointerover');`,
  },
  { name: 'wait hover delay for level name', action: 'wait', ms: 450 },
  {
    name: 'hovering a level node speaks "第一关" (map.level.1)',
    action: 'expect',
    expect: { expression: `game.registry.get('audioManager').lastSpokenKey`, equals: 'map.level.1' },
  },
  {
    name: 'tap 第 1 关',
    action: 'eval',
    code: `const n = scene('MapScene').nodes[0]; n.emit('pointerout'); n.emit('pointerdown'); n.emit('pointerup');`,
  },
  {
    name: 'enters ArithScene at 第 1 关',
    action: 'waitFor',
    expression: `game.scene.isActive('ArithScene') && scene('ArithScene').level === 1 && !game.scene.isActive('MapScene')`,
    timeout: 5000,
  },
  {
    name: '"第一关，开始！" is spoken when entering from the map',
    action: 'waitFor',
    expression: `game.registry.get('audioManager').spokenHistory.includes('level.start.1')`,
    timeout: 3000,
  },
  {
    name: 'install anti-guess sampler (every 25ms: cards must stay hidden/unclickable until the question voice has finished)',
    action: 'eval',
    code: `window.__ag = { samples: 0, violations: [] }; window.__agHook = setInterval(() => { const s = game.scene.getScene('ArithScene'); if (!s || !s.scene.isActive() || !s.currentQuestion || s.answeredCurrent || s.optionCards.length === 0) return; const a = game.registry.get('audioManager'); const q = s.currentQuestion; const eqKey = 'eq.' + q.op + '.' + q.a + '.' + q.b; window.__ag.samples += 1; const shown = s.optionCards.some((c) => c.visible || (c.input && c.input.enabled)); if (!s.readyForAnswer && shown) window.__ag.violations.push('shown-before-ready q' + s.questionIndex + ' ' + eqKey); if (s.readyForAnswer && a.getCurrentVoiceKey() === eqKey && !window.__agReplay) window.__ag.violations.push('ready-while-question-voice q' + s.questionIndex + ' ' + eqKey); }, 25);`,
  },
  {
    name: 'menu BGM fades out within ~1s after entering the question page',
    action: 'waitFor',
    expression: `game.registry.get('audioManager').isBgmPlaying() === false`,
    timeout: 2000,
  },
  {
    name: 'symbol intro starts on first encounter with + / =',
    action: 'waitFor',
    expression: `scene('ArithScene').introState === 'running'`,
    timeout: 8000,
  },
  { name: 'symbol-intro', action: 'screenshot' },
  {
    name: 'symbol intro finishes and options become ready',
    action: 'waitFor',
    expression: `scene('ArithScene').introState === 'done' && scene('ArithScene').readyForAnswer === true`,
    timeout: 15000,
  },
  {
    name: 'symbolIntroCount recorded plus=1 and equal=1',
    action: 'expect',
    expect: {
      expression: `(() => { const c = game.registry.get('progressStore').getSymbolIntroCount(); return c.plus === 1 && c.equal === 1; })()`,
      equals: true,
    },
  },
  {
    name: '§6.3 first question (with action voice + 2 symbol intros + question voice): no automatic voice was cut off',
    action: 'expect',
    expect: {
      expression: `JSON.stringify(game.registry.get('audioManager').interruptedKeys)`,
      equals: '[]',
    },
  },
  {
    name: 'mark symbol intro done (>=3) for deterministic screenshots & round tests',
    action: 'eval',
    code: `const st = game.registry.get('progressStore'); for (let i = 0; i < 3; i++) { st.incrementSymbolIntroCount('plus'); st.incrementSymbolIntroCount('minus'); st.incrementSymbolIntroCount('equal'); }`,
  },
  {
    name: 'load deterministic L1 addition question (3 + 2 = ?, options [4,5,6])',
    action: 'scene',
    key: 'ArithScene',
    data: {
      themeId: 'animals',
      level: 1,
      forceQuestion: {
        game: 'arith',
        level: 1,
        op: 'add',
        a: 3,
        b: 2,
        answer: 5,
        itemId: 'rabbit',
        visual: 'pictures',
        hint: 'countOn',
        options: [4, 5, 6],
      },
    },
    settle: 400,
  },
  {
    name: 'wait until the question voice eq.add.3.2 is playing',
    action: 'waitFor',
    expression: `game.registry.get('audioManager').getCurrentVoiceKey() === 'eq.add.3.2'`,
    timeout: 8000,
    poll: 30,
  },
  {
    name: 'v2.2 anti-guess: while the question is being read, cards are hidden and not clickable',
    action: 'expect',
    expect: {
      expression: `(() => { const s = scene('ArithScene'); return s.readyForAnswer === false && s.optionCards.every((c) => !c.visible && !c.input.enabled); })()`,
      equals: true,
    },
  },
  {
    name: 'try to click the correct card while the question is being read',
    action: 'eval',
    code: `const s = scene('ArithScene'); const t = s.optionCards.find((c) => c.value === 5); t.emit('pointerdown'); t.emit('pointerup');`,
  },
  {
    name: 'the early click is ignored and the question voice was not cut off',
    action: 'expect',
    expect: {
      expression: `(() => { const s = scene('ArithScene'); return s.results[0] === null && s.wrongCount === 0 && JSON.stringify(game.registry.get('audioManager').interruptedKeys) === '[]'; })()`,
      equals: true,
    },
  },
  {
    name: 'wait L1 addition question ready',
    action: 'waitFor',
    expression: `scene('ArithScene').readyForAnswer === true && scene('ArithScene').leftGroup.items.length === 3 && scene('ArithScene').rightGroup.items.length === 2`,
    timeout: 8000,
  },
  {
    name: '§6.3 L1 addition (3+2): action voice finished before question voice, nothing cut off',
    action: 'expect',
    expect: {
      expression: `JSON.stringify(game.registry.get('audioManager').interruptedKeys)`,
      equals: '[]',
    },
  },
  { name: 'l1-add', action: 'screenshot' },
  {
    name: 'hover first number card (4) in ArithScene',
    action: 'move',
    x: 433,
    y: 593,
  },
  { name: 'wait hover delay for number 4', action: 'wait', ms: 450 },
  {
    name: 'hovering number card speaks num.4',
    action: 'expect',
    expect: {
      expression: `game.registry.get('audioManager').lastSpokenKey`,
      equals: 'num.4',
    },
  },
  {
    name: 'click items in ItemGroup to verify shared counting interaction',
    action: 'eval',
    code: `const s = scene('ArithScene'); s.leftGroup.items[0].container.emit('pointerdown'); s.leftGroup.items[1].container.emit('pointerdown'); s.rightGroup.items[0].container.emit('pointerdown');`,
  },
  {
    name: 'shared ItemGroup counted 3 items',
    action: 'expect',
    expect: {
      expression: `scene('ArithScene').countedCount`,
      equals: 3,
    },
  },
  // ── M3.3 §5.3：第 1 次答错就讲解 ─────────────────────────────────────────
  {
    name: '1st wrong answer: click card 4',
    action: 'click',
    x: 433,
    y: 593,
  },
  { name: 'wait 1st wrong feedback', action: 'wait', ms: 150 },
  {
    name: '§5.3 1st wrong: first says "答错了" (fb.wrong.*), all cards locked',
    action: 'expect',
    expect: {
      expression: `(() => { const s = scene('ArithScene'); const a = game.registry.get('audioManager'); window.__wrongKey1 = a.lastSpokenKey; return s.wrongCount === 1 && s.demoState === 'running' && /^fb\\.wrong\\.[123]$/.test(a.lastSpokenKey) && !a.spokenHistory.slice(-3).includes('fb.look') && s.optionCards.every((c) => !c.input.enabled); })()`,
      equals: true,
    },
  },
  {
    name: '§5.3 1st wrong: then "我们一起来看看"',
    action: 'waitFor',
    expression: `game.registry.get('audioManager').lastSpokenKey === 'fb.look'`,
    timeout: 6000,
  },
  {
    name: '§5.3 1st wrong: "答错了" finished uninterrupted, right before "我们一起来看看"',
    action: 'expect',
    expect: {
      expression: `(() => { const a = game.registry.get('audioManager'); const h = a.spokenHistory; return h[h.length - 2] === window.__wrongKey1 && !a.interruptedKeys.includes(window.__wrongKey1) && scene('ArithScene').demoState === 'running'; })()`,
      equals: true,
    },
  },
  {
    name: 'clicking during the explanation does nothing',
    action: 'eval',
    code: `const s = scene('ArithScene'); const t = s.optionCards.find((c) => c.value === 5); t.emit('pointerdown'); t.emit('pointerup');`,
  },
  {
    name: 'still unanswered after a click during the explanation',
    action: 'expect',
    expect: { expression: `scene('ArithScene').results[0] === null && scene('ArithScene').demoState === 'running'`, equals: true },
  },
  {
    name: 'hover during demo does not break demo lock',
    action: 'eval',
    code: `const audio = game.registry.get('audioManager'); window.__blockedDuringDemo = audio.isHoverBlocked(); audio.speakNumber(4, undefined, { isHover: true }); window.__spokeHoverDuringDemo = (audio.lastSpokenKey === 'num.4');`,
  },
  {
    name: 'demo locked hover reads cleanly',
    action: 'expect',
    expect: {
      expression: `window.__blockedDuringDemo === true && window.__spokeHoverDuringDemo === false`,
      equals: true,
    },
  },
  {
    name: 'countOn explanation finishes',
    action: 'waitFor',
    expression: `scene('ArithScene').demoState === 'done'`,
    timeout: 15000,
  },
  {
    name: 'second group labeled 4,5 after countOn demo',
    action: 'expect',
    expect: {
      expression: `scene('ArithScene').rightGroup.items.map((it) => it.order).join(',')`,
      equals: '4,5',
    },
  },
  {
    name: 'after explanation: wrong card faded, correct card glows, the other card clickable again',
    action: 'expect',
    expect: {
      expression: `(() => { const cs = scene('ArithScene').optionCards; const by = (v) => cs.find((c) => c.value === v); return by(4).cardState === 'disabled' && by(4).alpha < 0.5 && by(5).cardState === 'glow' && by(5).input.enabled && by(6).cardState === 'normal' && by(6).input.enabled; })()`,
      equals: true,
    },
  },
  { name: 'wrong-first-explained', action: 'screenshot' },
  {
    name: 'wrong again after explanation: click card 6',
    action: 'click',
    x: 847,
    y: 593,
  },
  { name: 'wait wrong-again feedback', action: 'wait', ms: 150 },
  {
    name: 'wrong again: "再想想哦" first, no second explanation',
    action: 'expect',
    expect: {
      expression: `(() => { const s = scene('ArithScene'); return s.demoState === 'done' && game.registry.get('audioManager').lastSpokenKey === 'fb.retry'; })()`,
      equals: true,
    },
  },
  {
    name: 'wrong again: then "看看发光的那张"',
    action: 'waitFor',
    expression: `(() => { const a = game.registry.get('audioManager'); return a.lastSpokenKey === 'fb.lookglow' && !a.interruptedKeys.includes('fb.retry'); })()`,
    timeout: 4000,
  },
  {
    name: 'click the glowing correct card 5',
    action: 'click',
    x: 640,
    y: 593,
  },
  { name: 'wait correct-after-help feedback', action: 'wait', ms: 200 },
  {
    name: 'correct after help: "对啦！", star slot 1 turns gray, no gold star',
    action: 'expect',
    expect: {
      expression: `(() => { const s = scene('ArithScene'); return s.results[0] === false && s.starStates[0] === 'gray' && game.registry.get('audioManager').spokenHistory.slice(-2).includes('fb.ok'); })()`,
      equals: true,
    },
  },
  {
    name: 'load deterministic L3 subtraction question (7 - 3 = ?, options [3,4,5])',
    action: 'scene',
    key: 'ArithScene',
    data: {
      themeId: 'animals',
      level: 3,
      forceQuestion: {
        game: 'arith',
        level: 3,
        op: 'sub',
        a: 7,
        b: 3,
        answer: 4,
        itemId: 'duck',
        visual: 'pictures',
        hint: 'countLeft',
        options: [3, 4, 5],
      },
    },
    settle: 400,
  },
  {
    name: 'wait L3 subtraction ready with 3 ghost dashed items',
    action: 'waitFor',
    expression: `scene('ArithScene').readyForAnswer === true && scene('ArithScene').singleGroup.items.filter((i) => i.removed && i.dashedBox.visible).length === 3`,
    timeout: 8000,
  },
  {
    name: '§6.3 L3 subtraction (7-3): action voice finished before question voice, nothing cut off',
    action: 'expect',
    expect: {
      expression: `JSON.stringify(game.registry.get('audioManager').interruptedKeys)`,
      equals: '[]',
    },
  },
  { name: 'l3-sub', action: 'screenshot' },
  {
    name: 'load deterministic L4 tenFrame question (10 + 4 = ?, options [13,14,15])',
    action: 'scene',
    key: 'ArithScene',
    data: {
      themeId: 'animals',
      level: 4,
      forceQuestion: {
        game: 'arith',
        level: 4,
        op: 'add',
        a: 10,
        b: 4,
        answer: 14,
        itemId: 'chick',
        visual: 'tenFrame',
        hint: 'tenFrame',
        options: [13, 14, 15],
      },
    },
    settle: 400,
  },
  {
    name: 'wait L4 tenFrame ready (10 top + 4 bottom)',
    action: 'waitFor',
    expression: `scene('ArithScene').readyForAnswer === true && scene('ArithScene').tenFrameTopGroup.items.length === 10 && scene('ArithScene').tenFrameBottomGroup.items.length === 4`,
    timeout: 8000,
  },
  {
    name: '§6.3 L4 tenFrame (10+4): action voice finished before question voice, nothing cut off',
    action: 'expect',
    expect: {
      expression: `JSON.stringify(game.registry.get('audioManager').interruptedKeys)`,
      equals: '[]',
    },
  },
  { name: 'l4-tenframe', action: 'screenshot' },
  {
    name: 'verify v1 count-era progress migration keeps stars and restarts levels (v2.4)',
    action: 'eval',
    code: `localStorage.setItem('number-park:v1', JSON.stringify({ version: 1, stars: 25, lastTheme: 'animals', games: { count: { level: 4, streakRight: 2, streakWrong: 0, totalAnswered: 18, firstTryCorrect: 16 }, compare: { level: 1, streakRight: 0, streakWrong: 0, totalAnswered: 0, firstTryCorrect: 0 }, sequence: { level: 1, streakRight: 0, streakWrong: 0, totalAnswered: 0, firstTryCorrect: 0 } }, history: [{ ts: 1, game: 'count', level: 1, firstTry: true }] })); window.__migrated = game.registry.get('progressStore').load();`,
  },
  {
    name: 'migrated stars === 25 and arith initialized',
    action: 'expect',
    expect: {
      expression: `window.__migrated.version === 2 && window.__migrated.stars === 25 && window.__migrated.games.arith.level === 1 && window.__migrated.games.arith.cleared.length === 0 && window.__migrated.games.count === undefined`,
      equals: true,
    },
  },
  // L1~L4 各完整玩一局（每局 5 题进 RewardScene）
  ...[1, 2, 3, 4].flatMap((lvl) => [
    {
      name: `start full L${lvl} round`,
      action: 'eval',
      code: `window.__roundDoneCount = 0; if (game.scene.isActive('RewardScene')) game.scene.stop('RewardScene'); const st = game.registry.get('progressStore'); for (let i = 0; i < 3; i++) { st.incrementSymbolIntroCount('plus'); st.incrementSymbolIntroCount('minus'); st.incrementSymbolIntroCount('equal'); }`,
    },
    {
      name: `launch ArithScene L${lvl}`,
      action: 'scene',
      key: 'ArithScene',
      data: { themeId: 'animals', level: lvl },
      settle: 300,
    },
    {
      name: `complete 5 questions in L${lvl}`,
      action: 'repeat',
      times: 5,
      steps: [
        {
          name: `L${lvl} wait question ready`,
          action: 'waitFor',
          expression: `game.scene.isActive('ArithScene') && scene('ArithScene').questionIndex === window.__roundDoneCount && scene('ArithScene').readyForAnswer === true`,
          timeout: 12000,
        },
        {
          name: `L${lvl} §6.3 no automatic voice cut off before answering`,
          action: 'expect',
          expect: {
            expression: `JSON.stringify(game.registry.get('audioManager').interruptedKeys)`,
            equals: '[]',
          },
        },
        {
          name: `L${lvl} click correct answer card`,
          action: 'eval',
          code: `const s = scene('ArithScene'); const target = s.optionCards.find((c) => c.value === s.currentQuestion.answer); window.__roundDoneCount += 1; target.emit('pointerdown'); target.emit('pointerup');`,
        },
      ],
    },
    {
      name: `L${lvl} enters RewardScene after 5 questions`,
      action: 'waitFor',
      expression: `game.scene.isActive('RewardScene')`,
      timeout: 15000,
    },
    {
      name: `L${lvl} all-gold round shows 继续`,
      action: 'waitFor',
      expression: `scene('RewardScene').actionLabel === '继续'`,
      timeout: 5000,
    },
    {
      name: `L${lvl} RewardScene has played the celebration tune and keeps loop BGM off`,
      action: 'expect',
      expect: {
        expression: `(() => { const a = game.registry.get('audioManager'); return a.musicPlayCount >= 1 && a.isBgmPlaying() === false; })()`,
        equals: true,
      },
    },
  ]),
  {
    name: 'ProgressStore recorded >= 20 arith answers and preserved 25 + 20 = 45 stars',
    action: 'expect',
    expect: {
      expression: `(() => { const st = game.registry.get('progressStore'); return st.getGameProgress('arith').totalAnswered >= 20 && st.getStars() >= 45; })()`,
      equals: true,
    },
  },
  {
    name: 'v2.4: clearing 第 1~4 关 in order unlocked up to 第 4 关 (the highest implemented) and recorded all four as cleared',
    action: 'expect',
    expect: {
      expression: `JSON.stringify(game.registry.get('progressStore').getGameProgress('arith'), ['level', 'cleared'])`,
      equals: '{"level":4,"cleared":[1,2,3,4]}',
    },
  },
  {
    name: 'click 继续 after clearing 第 4 关',
    action: 'eval',
    code: `const b = scene('RewardScene').actionButton; b.emit('pointerdown'); b.emit('pointerup');`,
  },
  {
    name: 'map plays the clear animation; next level is not ready, so "太棒了！后面的关还在准备中哦"',
    action: 'waitFor',
    expression: `game.scene.isActive('MapScene') && scene('MapScene').animState === 'done'`,
    timeout: 8000,
  },
  {
    name: 'map after 第 4 关: 1~4 cleared, 5~7 not ready, voice map.allclear',
    action: 'expect',
    expect: {
      expression: `(() => { const m = scene('MapScene'); return m.nodeStates.join(',') === 'cleared,cleared,cleared,cleared,soon,soon,soon' && game.registry.get('audioManager').spokenHistory.includes('map.allclear'); })()`,
      equals: true,
    },
  },
  { name: 'map-all-cleared', action: 'screenshot' },
  {
    name: 'tap 第 5 关 (not ready yet)',
    action: 'eval',
    code: `const n = scene('MapScene').nodes[4]; n.emit('pointerdown'); n.emit('pointerup');`,
  },
  {
    name: '第 5 关 stays locked and says "这一关还在准备中哦"',
    action: 'expect',
    expect: {
      expression: `(() => { const m = scene('MapScene'); return !game.scene.isActive('ArithScene') && m.lastTap.result === 'soon' && game.registry.get('audioManager').lastSpokenKey === 'map.soon'; })()`,
      equals: true,
    },
  },

  // ── M3.3：金灰星、连对特效、整关规则、奖励页按钮 ────────────────────────────
  {
    name: 'prepare a mixed round at 第 2 关 (parent-set level, no forceLevel)',
    action: 'eval',
    code: `for (const k of ['RewardScene', 'MapScene']) if (game.scene.isActive(k)) game.scene.stop(k); const st = game.registry.get('progressStore'); st.setUnlockedLevel('arith', 2); window.__starsBefore = st.getStars(); game.registry.set('effectLog', []); game.scene.start('ArithScene', { themeId: 'animals' });`,
  },
  {
    name: 'mixed round Q1 ready',
    action: 'waitFor',
    expression: `game.scene.isActive('ArithScene') && scene('ArithScene').questionIndex === 0 && scene('ArithScene').readyForAnswer === true`,
    timeout: 12000,
  },
  {
    name: 'top bar shows 第 2 关',
    action: 'expect',
    expect: { expression: `scene('ArithScene').levelLabel.text`, equals: '第 2 关' },
  },
  {
    name: 'mixed round Q1: answer correctly on the first try (captured at 0.25× game speed so headless screenshots can keep up)',
    action: 'eval',
    code: `const s = scene('ArithScene'); window.__fxLogLen = (game.registry.get('effectLog') || []).length; s.tweens.timeScale = 0.25; s.time.timeScale = 0.25; const t = s.optionCards.find((c) => c.value === s.currentQuestion.answer); t.emit('pointerdown'); t.emit('pointerup');`,
  },
  { name: 'correct-fx-0', action: 'screenshot' },
  { name: 'wait', action: 'wait', ms: 150 },
  { name: 'correct-fx-1', action: 'screenshot' },
  { name: 'wait', action: 'wait', ms: 200 },
  { name: 'correct-fx-2', action: 'screenshot' },
  { name: 'wait', action: 'wait', ms: 250 },
  { name: 'correct-fx-3', action: 'screenshot' },
  { name: 'wait', action: 'wait', ms: 300 },
  { name: 'correct-fx-4', action: 'screenshot' },
  { name: 'wait', action: 'wait', ms: 350 },
  { name: 'correct-fx-5', action: 'screenshot' },
  { name: 'wait', action: 'wait', ms: 400 },
  { name: 'correct-fx-6', action: 'screenshot' },
  {
    name: 'slow-motion correct effect finished',
    action: 'waitFor',
    expression: `(game.registry.get('effectLog') || []).length > window.__fxLogLen`,
    timeout: 10000,
  },
  {
    name: 'back to 1× speed; slow-motion run excluded from effect duration stats',
    action: 'eval',
    code: `const s = scene('ArithScene'); s.tweens.timeScale = 1; s.time.timeScale = 1; game.registry.set('effectLog', (game.registry.get('effectLog') || []).slice(0, window.__fxLogLen));`,
  },
  {
    name: 'Q1 star slot turned gold',
    action: 'waitFor',
    expression: `scene('ArithScene').starStates[0] === 'gold'`,
    timeout: 3000,
  },
  ...[1, 2].flatMap((idx) => [
    {
      name: `mixed round Q${idx + 1} ready`,
      action: 'waitFor',
      expression: `game.scene.isActive('ArithScene') && scene('ArithScene').questionIndex === ${idx} && scene('ArithScene').readyForAnswer === true`,
      timeout: 15000,
    },
    {
      name: `mixed round Q${idx + 1}: answer correctly on the first try`,
      action: 'eval',
      code: `const s = scene('ArithScene'); const t = s.optionCards.find((c) => c.value === s.currentQuestion.answer); t.emit('pointerdown'); t.emit('pointerup');`,
    },
  ]),
  { name: 'wait for combo animals to hop in', action: 'wait', ms: 1100 },
  { name: 'combo-fx', action: 'screenshot' },
  {
    name: '§8.5.1 combo fires once on Q3 after 3 first-try answers, with "连对三题" voice',
    action: 'expect',
    expect: {
      expression: `scene('ArithScene').comboPlayed === true && game.registry.get('audioManager').spokenHistory.includes('fx.combo')`,
      equals: true,
    },
  },
  {
    name: 'mixed round Q4 ready',
    action: 'waitFor',
    expression: `game.scene.isActive('ArithScene') && scene('ArithScene').questionIndex === 3 && scene('ArithScene').readyForAnswer === true`,
    timeout: 15000,
  },
  {
    name: 'mixed round Q4: answer wrong first',
    action: 'eval',
    code: `const s = scene('ArithScene'); const t = s.optionCards.find((c) => c.value !== s.currentQuestion.answer); t.emit('pointerdown'); t.emit('pointerup');`,
  },
  {
    name: 'Q4 wrong: "答错了" differs from the previous one (random cycle)',
    action: 'expect',
    expect: {
      expression: `(() => { const k = game.registry.get('audioManager').lastSpokenKey; return /^fb\\.wrong\\.[123]$/.test(k) && k !== window.__wrongKey1; })()`,
      equals: true,
    },
  },
  {
    name: 'Q4 explanation finishes',
    action: 'waitFor',
    expression: `scene('ArithScene').demoState === 'done'`,
    timeout: 20000,
  },
  {
    name: 'mixed round Q4: then the glowing correct card',
    action: 'eval',
    code: `const s = scene('ArithScene'); const t = s.optionCards.find((c) => c.value === s.currentQuestion.answer); t.emit('pointerdown'); t.emit('pointerup');`,
  },
  {
    name: 'mixed round Q5 ready',
    action: 'waitFor',
    expression: `game.scene.isActive('ArithScene') && scene('ArithScene').questionIndex === 4 && scene('ArithScene').readyForAnswer === true`,
    timeout: 15000,
  },
  {
    name: 'top bar: 3 gold, 1 gray, current slot',
    action: 'expect',
    expect: { expression: `scene('ArithScene').starStates.join(',')`, equals: 'gold,gold,gold,gray,current' },
  },
  { name: 'stars-gold-gray-mix', action: 'screenshot' },
  {
    name: 'mixed round Q5: answer correctly',
    action: 'eval',
    code: `const s = scene('ArithScene'); const t = s.optionCards.find((c) => c.value === s.currentQuestion.answer); t.emit('pointerdown'); t.emit('pointerup');`,
  },
  {
    name: 'mixed round reaches RewardScene',
    action: 'waitFor',
    expression: `game.scene.isActive('RewardScene')`,
    timeout: 15000,
  },
  { name: 'wait reward stars', action: 'wait', ms: 1600 },
  {
    name: 'reward (has gray): finished voice, only gold stars added (+4), gray slot is gray, 第 2 关 kept',
    action: 'expect',
    expect: {
      expression: `(() => { const r = scene('RewardScene'); const st = game.registry.get('progressStore'); return r.perfect === false && st.getStars() === window.__starsBefore + 4 && r.starSlots[3].fillColor === 0x9ca3af && st.getGameProgress('arith').level === 2 && game.registry.get('audioManager').spokenHistory.includes('reward.finished'); })()`,
      equals: true,
    },
  },
  {
    name: 'reward (has gray) shows 再来一次 and a smaller 地图 button after 3s',
    action: 'waitFor',
    expression: `scene('RewardScene').actionLabel === '再来一次' && !!scene('RewardScene').mapButton`,
    timeout: 5000,
  },
  { name: 'wait button pop-in', action: 'wait', ms: 400 },
  { name: 'reward-finished', action: 'screenshot' },
  {
    name: 'click 再来一次 (canvas 840,845 → viewport 560,563)',
    action: 'click',
    x: 560,
    y: 563,
  },
  {
    name: '再来一次 starts the same level',
    action: 'waitFor',
    expression: `game.scene.isActive('ArithScene') && scene('ArithScene').level === 2`,
    timeout: 5000,
  },
  {
    name: 'perfect round at 第 2 关: answer all 5 correctly',
    action: 'repeat',
    times: 5,
    steps: [
      {
        name: 'perfect round wait question ready',
        action: 'waitFor',
        expression: `game.scene.isActive('ArithScene') && scene('ArithScene').readyForAnswer === true && scene('ArithScene').results[scene('ArithScene').questionIndex] === null`,
        timeout: 15000,
      },
      {
        name: 'perfect round click correct answer card',
        action: 'eval',
        code: `const s = scene('ArithScene'); const t = s.optionCards.find((c) => c.value === s.currentQuestion.answer); t.emit('pointerdown'); t.emit('pointerup');`,
      },
    ],
  },
  {
    name: 'perfect round reaches RewardScene',
    action: 'waitFor',
    expression: `game.scene.isActive('RewardScene')`,
    timeout: 15000,
  },
  { name: 'wait perfect effect (rainbow + balloons)', action: 'wait', ms: 1500 },
  { name: 'reward-perfect', action: 'screenshot' },
  {
    name: 'reward (all gold): perfect voice + celebration tune; progress already moved to 第 3 关',
    action: 'expect',
    expect: {
      expression: `(() => { const r = scene('RewardScene'); const a = game.registry.get('audioManager'); return r.perfect === true && a.lastMusicKey === 'music.celebrate' && a.spokenHistory.includes('reward.perfect') && game.registry.get('progressStore').getGameProgress('arith').level === 3; })()`,
      equals: true,
    },
  },
  {
    name: 'reward (all gold) shows 继续 after 3s, no 地图 button',
    action: 'waitFor',
    expression: `scene('RewardScene').actionLabel === '继续' && !scene('RewardScene').mapButton`,
    timeout: 5000,
  },
  { name: 'wait button pop-in', action: 'wait', ms: 400 },
  { name: 'reward-perfect-button', action: 'screenshot' },
  {
    name: 'click 继续 (canvas 960,845 → viewport 640,563)',
    action: 'click',
    x: 640,
    y: 563,
  },
  {
    name: '继续 goes back to the map and starts the clear + unlock animation',
    action: 'waitFor',
    expression: `game.scene.isActive('MapScene') && scene('MapScene').animState === 'running'`,
    timeout: 3000,
  },
  {
    name: 'during the animation level nodes cannot be tapped',
    action: 'eval',
    code: `const n = scene('MapScene').nodes[2]; n.emit('pointerdown'); n.emit('pointerup'); window.__tapDuringAnim = scene('MapScene').lastTap;`,
  },
  { name: 'wait until the lock is falling', action: 'wait', ms: 800 },
  { name: 'map-unlock-anim', action: 'screenshot' },
  {
    name: 'clear + unlock animation finishes',
    action: 'waitFor',
    expression: `scene('MapScene').animState === 'done'`,
    timeout: 6000,
  },
  {
    name: 'after the animation: 第 2 关 cleared, 第 3 关 current, mascot moved next to 第 3 关, "新的一关打开啦！", tap during animation ignored',
    action: 'expect',
    expect: {
      expression: `(() => { const m = scene('MapScene'); const n3 = m.nodes[2]; return window.__tapDuringAnim === undefined && m.nodeStates.join(',') === 'cleared,cleared,current,locked,soon,soon,soon' && Math.abs(m.mascot.x - (n3.x + 108)) < 2 && Math.abs(m.mascot.y - (n3.y + 48)) < 2 && game.registry.get('audioManager').spokenHistory.includes('map.unlock') && JSON.stringify(game.registry.get('audioManager').interruptedKeys) === '[]'; })()`,
      equals: true,
    },
  },
  { name: 'map-after-unlock', action: 'screenshot' },
  {
    name: 'tap the newly unlocked 第 3 关',
    action: 'eval',
    code: `const n = scene('MapScene').nodes[2]; n.emit('pointerdown'); n.emit('pointerup');`,
  },
  {
    name: 'enters 第 3 关',
    action: 'waitFor',
    expression: `game.scene.isActive('ArithScene') && scene('ArithScene').level === 3 && scene('ArithScene').levelLabel.text === '第 3 关'`,
    timeout: 5000,
  },
  {
    name: '"第三关，开始！" is spoken before the first question',
    action: 'waitFor',
    expression: `game.registry.get('audioManager').spokenHistory.includes('level.start.3')`,
    timeout: 3000,
  },
  {
    name: '第 3 关 first question becomes ready, nothing cut off',
    action: 'waitFor',
    expression: `scene('ArithScene').readyForAnswer === true && JSON.stringify(game.registry.get('audioManager').interruptedKeys) === '[]'`,
    timeout: 15000,
  },
  {
    name: 'leave ArithScene and reset arith to 第 1 关 before the parent-page checks',
    action: 'eval',
    code: `game.scene.stop('ArithScene'); game.registry.get('progressStore').setUnlockedLevel('arith', 1);`,
  },
  {
    name: '§8.5.1 every effect finished within its limit (correct 1.5s / combo 2.5s / perfect 4s / finished 2s, game clock)',
    action: 'expect',
    expect: {
      expression: `(() => { const lim = { correct: 1500, combo: 2500, perfect: 4000, finished: 2000 }; const log = game.registry.get('effectLog') || []; const names = new Set(log.map((e) => e.name)); return ['correct', 'combo', 'perfect', 'finished'].every((n) => names.has(n)) && log.every((e) => e.gameMs <= lim[e.name]); })()`,
      equals: true,
    },
  },
  {
    name: 'effect durations (max per effect, game ms / real ms)',
    action: 'expect',
    expect: {
      expression: `(() => { const out = {}; for (const e of game.registry.get('effectLog') || []) { const k = e.effects + '.' + e.name; const o = out[k] || { n: 0, gameMax: 0, realMax: 0 }; o.n += 1; o.gameMax = Math.max(o.gameMax, e.gameMs); o.realMax = Math.max(o.realMax, e.realMs); out[k] = o; } return JSON.stringify(out); })()`,
    },
  },

  // ── M3.2：家长页（§7）长按入口 + 手动调整级别 + 背景音乐开关 ─────────────────────
  {
    name: 'go back to StartScene for the parent-gear long-press test',
    action: 'scene',
    key: 'StartScene',
    settle: 400,
  },
  {
    name: 'v2.4: parent gear at bottom-right is opaque and about 72px across (easy for parents to find)',
    action: 'expect',
    expect: {
      expression: `(() => { const g = scene('StartScene').gearButton; return !!g && g.alpha === 1 && Math.abs(g.hitWidth * g.scaleX - 72) <= 2; })()`,
      equals: true,
    },
  },
  {
    name: 'a short click on the gear does NOT open the parent page',
    action: 'click',
    x: 1207,
    y: 660,
  },
  { name: 'wait after short click', action: 'wait', ms: 600 },
  { name: 'start-page-gear', action: 'screenshot' },
  {
    name: 'still on StartScene after short click',
    action: 'expect',
    expect: {
      expression: `game.scene.isActive('StartScene') && !game.scene.isActive('ParentScene')`,
      equals: true,
    },
  },
  {
    name: 'press and hold the gear (≥ 3 s on the game clock) (opens parent page)',
    action: 'drag',
    from: { x: 1207, y: 660 },
    to: { x: 1207, y: 660 },
    hold: 4500, // 游戏时钟在无界面慢帧下会落后于真实时间，按住时间留足余量
  },
  {
    name: 'ParentScene is active after the long press',
    action: 'waitFor',
    expression: `game.scene.isActive('ParentScene')`,
    timeout: 3000,
  },
  {
    name: 'parent page shows arith row "解锁到第 1 关" and BGM toggle ON by default',
    action: 'expect',
    expect: {
      expression: `(() => { const p = scene('ParentScene'); return !!p.levelRows.arith && p.levelRows.arith.levelText.text.startsWith('解锁到第 1 关') && p.bgmToggleLabel.text === '开'; })()`,
      equals: true,
    },
  },
  { name: 'parent-page', action: 'screenshot' },
  {
    name: 'click the arith "+1" arrow (canvas 1400,420 → viewport 933,280)',
    action: 'click',
    x: 933,
    y: 280,
  },
  { name: 'wait for ParentScene restart', action: 'wait', ms: 600 },
  {
    name: 'arith row now reads 解锁到第 2 关 / 5 以内减法 and is persisted in ProgressStore',
    action: 'expect',
    expect: {
      expression: `(() => { const p = scene('ParentScene'); const st = game.registry.get('progressStore'); const g = st.getGameProgress('arith'); return p.levelRows.arith.levelText.text === '解锁到第 2 关\\n5 以内减法' && g.level === 2 && g.cleared.length === 0; })()`,
      equals: true,
    },
  },
  { name: 'parent-page-l2', action: 'screenshot' },
  {
    name: 'click BGM toggle to turn music off (canvas 1330,620 → viewport 887,413)',
    action: 'click',
    x: 887,
    y: 413,
  },
  { name: 'wait for ParentScene restart', action: 'wait', ms: 600 },
  {
    name: 'BGM toggle reads 关 and is persisted',
    action: 'expect',
    expect: {
      expression: `scene('ParentScene').bgmToggleLabel.text === '关' && game.registry.get('progressStore').getSettings().bgm === false`,
      equals: true,
    },
  },
  {
    name: 'turn BGM back on for the next checks',
    action: 'click',
    x: 887,
    y: 413,
  },
  { name: 'wait for ParentScene restart', action: 'wait', ms: 600 },
  {
    name: 'close the parent page with 完成 (canvas 960,830 → viewport 640,553)',
    action: 'click',
    x: 640,
    y: 553,
  },
  {
    name: 'returns to StartScene',
    action: 'waitFor',
    expression: `game.scene.isActive('StartScene')`,
    timeout: 3000,
  },
  {
    name: 'open the map after the parent unlocked to 第 2 关',
    action: 'eval',
    code: `game.scene.stop('StartScene'); game.scene.start('MapScene', { themeId: 'animals', gameId: 'arith' });`,
  },
  {
    name: 'parent-unlocked map: 第 1 关 "unlocked, not cleared" (no check), 第 2 关 current',
    action: 'waitFor',
    expression: `game.scene.isActive('MapScene') && scene('MapScene').nodeStates.join(',') === 'unlocked,current,locked,locked,soon,soon,soon' && scene('MapScene').animState === 'idle'`,
    timeout: 3000,
  },
  { name: 'map-parent-unlocked', action: 'screenshot' },
  {
    name: 'tap 第 2 关 on the map and record every generated question',
    action: 'eval',
    code: `window.__l2Questions = []; window.__l2Hook = setInterval(() => { const s = game.scene.getScene('ArithScene'); if (s && s.scene.isActive() && s.readyForAnswer === true && s.currentQuestion && !window.__l2Questions[s.questionIndex]) { window.__l2Questions[s.questionIndex] = { op: s.currentQuestion.op, a: s.currentQuestion.a, b: s.currentQuestion.b, hint: s.currentQuestion.hint, level: s.currentQuestion.level }; } }, 50); const n = scene('MapScene').nodes[1]; n.emit('pointerdown'); n.emit('pointerup');`,
  },
  {
    name: 'answer all 5 questions correctly in the parent-set L2 round',
    action: 'repeat',
    times: 5,
    steps: [
      {
        name: 'L2 wait question ready',
        action: 'waitFor',
        expression: `game.scene.isActive('ArithScene') && scene('ArithScene').readyForAnswer === true`,
        timeout: 12000,
      },
      {
        name: 'L2 §6.3 no automatic voice cut off before answering',
        action: 'expect',
        expect: {
          expression: `JSON.stringify(game.registry.get('audioManager').interruptedKeys)`,
          equals: '[]',
        },
      },
      {
        name: 'L2 click correct answer card',
        action: 'eval',
        code: `const s = scene('ArithScene'); const target = s.optionCards.find((c) => c.value === s.currentQuestion.answer); target.emit('pointerdown'); target.emit('pointerup');`,
      },
    ],
  },
  {
    name: 'L2 round reaches RewardScene',
    action: 'waitFor',
    expression: `game.scene.isActive('RewardScene')`,
    timeout: 15000,
  },
  {
    name: 'all 5 L2 questions were subtraction within 5 with countLeft hint',
    action: 'expect',
    expect: {
      expression: `(() => { clearInterval(window.__l2Hook); const qs = window.__l2Questions; return qs.length === 5 && qs.every((q) => q.level === 2 && q.op === 'sub' && q.a >= 2 && q.a <= 5 && q.b >= 1 && q.b < q.a && q.hint === 'countLeft'); })()`,
      equals: true,
    },
  },
  {
    name: 'anti-guess sampler: no card was ever shown or clickable before the question voice finished',
    action: 'expect',
    expect: {
      expression: `(() => { clearInterval(window.__agHook); return window.__ag.samples > 200 ? JSON.stringify(window.__ag.violations) : 'too few samples: ' + window.__ag.samples; })()`,
      equals: '[]',
    },
  },
  {
    name: 'anti-guess sampler sample count',
    action: 'expect',
    expect: { expression: `window.__ag.samples` },
  },
  {
    name: 'reward page with gray stars: the 地图 button goes back to the map without animation',
    action: 'eval',
    code: `game.scene.start('RewardScene', { themeId: 'animals', gameId: 'arith', results: [true, false, true, true, true], level: 2 });`,
  },
  {
    name: 'wait for 地图 button',
    action: 'waitFor',
    expression: `game.scene.isActive('RewardScene') && !!scene('RewardScene').mapButton`,
    timeout: 5000,
  },
  {
    name: 'click 地图',
    action: 'eval',
    code: `const b = scene('RewardScene').mapButton; b.emit('pointerdown'); b.emit('pointerup');`,
  },
  {
    name: '地图 returns to MapScene with no animation',
    action: 'waitFor',
    expression: `game.scene.isActive('MapScene') && !game.scene.isActive('RewardScene') && scene('MapScene').animState === 'idle'`,
    timeout: 3000,
  },
  {
    name: '§6.3 advance guard never fired (advanceGuardFiredCount === 0)',
    action: 'expect',
    expect: { expression: `game.registry.get('audioManager').advanceGuardFiredCount`, equals: 0 },
  },
];
