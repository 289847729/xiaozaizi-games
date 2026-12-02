// M6：恐龙、汽车、太空 3 个主题 × 3 种玩法都能玩，主题专属特效都能放完且不超时（§8.5.1）。
// 每个主题：选主题页出现 → 地图标题 → 加减法 / 比一比 / 数字接龙各答对一题 → 四种特效各放一次。
// 奥特曼没放图片时自动隐藏（ThemeRegistry）。

// §8.5.1 特效时长上限（游戏时钟）。慢机器模式（PLAYTEST_SLOW，没有 GPU 的服务器，帧率只有个位数）
// 新建图形时单帧会卡很久，时长按倍数放宽；正常电脑上 SLOW = 1，就是设计上限。
const SLOW = Math.max(1, Number(process.env.PLAYTEST_SLOW) || 1);
const LIMITS = Object.fromEntries(Object.entries({ correct: 1500, combo: 2500, perfect: 4000, finished: 2000 }).map(([k, v]) => [k, v * SLOW]));

const THEMES = [
  { id: 'dinosaurs', map: '恐龙谷', item: 'triceratops' },
  { id: 'vehicles', map: '赛车场', item: 'taxi' },
  { id: 'space', map: '太空站', item: 'rocket' },
];

/** 点当前这道题的正确答案（不依赖 forceQuestion 一定生效）；找不到卡片只记一条错误，不中断整个场景。 */
const tapCorrect = (sceneKey) =>
  `const s = scene('${sceneKey}'); const q = s.currentQuestion; ` +
  `const want = q.game === 'compare' ? (q.ask === 'bigger' ? Math.max(q.left, q.right) : Math.min(q.left, q.right)) : q.answer; ` +
  `const c = s.optionCards.find((x) => x.value === want); ` +
  `if (c) { c.emit('pointerdown'); c.emit('pointerup'); } else console.error('[themes] no card ' + want + ' in ' + s.optionCards.map((x) => x.value).join(','));`;

const fxLogged = (themeId, name) =>
  `(game.registry.get('effectLog') || []).some((e) => e.effects === '${themeId}' && e.name === '${name}')`;

function themeSteps({ id, map, item }) {
  return [
    {
      name: `${id}: map title is ${map}`,
      action: 'scene',
      key: 'MapScene',
      data: { themeId: id, gameId: 'arith' },
      settle: 800,
    },
    {
      name: `${id}: map header reads "${map} · 加减法"`,
      action: 'expect',
      expect: { expression: `scene('MapScene').children.list.some((o) => o.text === '${map} · 加减法')`, equals: true },
    },
    { name: `${id}-map`, action: 'screenshot' },
    // 加减法：3 + 2，物件用本主题第一个
    {
      name: `${id}: load 加减法 3 + 2`,
      action: 'eval',
      code: `game.scene.stop('MapScene'); game.registry.set('effectLog', []); game.scene.start('ArithScene', { themeId: '${id}', level: 1, forceQuestion: { game: 'arith', level: 1, op: 'add', a: 3, b: 2, answer: 5, itemId: '${item}', visual: 'pictures', hint: 'countOn', options: [4, 5, 6] } });`,
    },
    {
      name: `${id}: 加减法 ready, says "${item}" act line`,
      action: 'waitFor',
      expression: `game.scene.isActive('ArithScene') && scene('ArithScene').theme.id === '${id}' && scene('ArithScene').currentQuestion?.itemId === '${item}' && scene('ArithScene').readyForAnswer === true`,
      timeout: 15000,
    },
    { name: `${id}-arith`, action: 'screenshot' },
    { name: `${id}: 加减法 tap the answer`, action: 'eval', code: tapCorrect('ArithScene') },
    { name: `${id}: 加减法 correct effect played`, action: 'waitFor', expression: fxLogged(id, 'correct'), timeout: 20000 },
    {
      name: `${id}: 加减法 used the theme item voice act.add.${item}`,
      action: 'expect',
      expect: { expression: `game.registry.get('audioManager').spokenHistory.includes('act.add.${item}')`, equals: true },
    },
    // 连对、全对、完成三种特效直接调用一次（奖励页的流程在 smoke.mjs 里已经测过）
    ...['combo', 'perfect', 'finished'].flatMap((name) => [
      { name: `${id}: play ${name} effect`, action: 'eval', code: `const s = scene('ArithScene'); s.effects.${name}(s);` },
      // 特效放到一半时截图（慢机器上帧率低，等 1.5 秒大约是动画中段）
      { name: `${id}: wait mid ${name}`, action: 'wait', ms: 1500 },
      { name: `${id}-fx-${name}`, action: 'screenshot' },
      { name: `${id}: ${name} effect finished`, action: 'waitFor', expression: fxLogged(id, name), timeout: 30000 },
    ]),
    {
      name: `${id}: every effect within its time limit (game clock), none threw`,
      action: 'expect',
      expect: {
        // 返回超时 / 出错的记录；全部合格时是空字符串
        expression: `(game.registry.get('effectLog') || []).filter((e) => e.effects === '${id}' && (e.failed || e.gameMs > ${JSON.stringify(LIMITS)}[e.name])).map((e) => e.name + ' game ' + e.gameMs + 'ms / real ' + e.realMs + 'ms' + (e.failed ? ' ERROR' : '')).join(', ')`,
        equals: '',
      },
    },
    // 比一比：7 和 3 哪个大
    {
      name: `${id}: load 比一比 7 vs 3`,
      action: 'eval',
      code: `game.scene.stop('ArithScene'); game.scene.start('CompareScene', { themeId: '${id}', level: 1, forceQuestion: { game: 'compare', level: 1, left: 7, right: 3, ask: 'bigger', showDots: true } });`,
    },
    {
      name: `${id}: 比一比 ready`,
      action: 'waitFor',
      expression: `game.scene.isActive('CompareScene') && scene('CompareScene').theme.id === '${id}' && scene('CompareScene').readyForAnswer === true`,
      timeout: 10000,
    },
    { name: `${id}-compare`, action: 'screenshot' },
    { name: `${id}: 比一比 tap the answer`, action: 'eval', code: `game.registry.set('effectLog', []); ${tapCorrect('CompareScene')}` },
    { name: `${id}: 比一比 correct effect played`, action: 'waitFor', expression: fxLogged(id, 'correct'), timeout: 20000 },
    // 数字接龙：4 5 ? 7 8，题目语音是本主题的
    {
      name: `${id}: load 数字接龙 4 5 ? 7 8`,
      action: 'eval',
      code: `game.scene.stop('CompareScene'); game.scene.start('SequenceScene', { themeId: '${id}', level: 2, forceQuestion: { game: 'sequence', level: 2, stones: [4, 5, null, 7, 8], answer: 6, options: [5, 6, 7] } });`,
    },
    {
      name: `${id}: 数字接龙 ready after q.sequence.${id}`,
      action: 'waitFor',
      expression: `game.scene.isActive('SequenceScene') && scene('SequenceScene').theme.id === '${id}' && scene('SequenceScene').readyForAnswer === true && game.registry.get('audioManager').spokenHistory.includes('q.sequence.${id}')`,
      timeout: 10000,
    },
    { name: `${id}-sequence`, action: 'screenshot' },
    { name: `${id}: 数字接龙 tap the answer`, action: 'eval', code: `game.registry.set('effectLog', []); ${tapCorrect('SequenceScene')}` },
    { name: `${id}: 数字接龙 correct effect played`, action: 'waitFor', expression: fxLogged(id, 'correct'), timeout: 20000 },
    { name: `${id}: leave 数字接龙`, action: 'eval', code: `game.scene.stop('SequenceScene');` },
  ];
}

export default [
  // 页面刚加载时浏览器还在解码 1700 多个语音文件，没有 GPU 的服务器上游戏循环会卡十几秒；
  // 等帧率恢复再开始，否则第一个主题的特效会被误判为“没放完”
  {
    name: 'warm-up: wait until the game loop runs at ≥ 5 fps (audio decoding finished)',
    action: 'waitFor',
    expression: `game.loop.actualFps >= 5`,
    timeout: 30000,
    poll: 500,
  },
  {
    name: 'warm-up: report frame rate',
    action: 'eval',
    code: `console.info('[themes] fps after warm-up', Math.round(game.loop.actualFps));`,
  },
  {
    name: 'skip the + / - / = introductions (already covered in smoke.mjs)',
    action: 'eval',
    code: `const st = game.registry.get('progressStore'); for (let i = 0; i < 3; i++) { st.incrementSymbolIntroCount('plus'); st.incrementSymbolIntroCount('minus'); st.incrementSymbolIntroCount('equal'); }`,
  },
  { name: 'open theme select', action: 'scene', key: 'ThemeSelectScene', settle: 800 },
  {
    name: 'M6: theme select shows the 4 open-source themes (ultraman hidden without images)',
    action: 'expect',
    expect: { expression: `scene('ThemeSelectScene').themeCards.map((c) => c.themeId).join(',')`, equals: 'animals,dinosaurs,vehicles,space' },
  },
  { name: 'theme-select', action: 'screenshot' },
  { name: 'leave theme select', action: 'eval', code: `game.scene.stop('ThemeSelectScene');` },
  ...THEMES.flatMap(themeSteps),
];
