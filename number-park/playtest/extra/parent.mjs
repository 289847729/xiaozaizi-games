// M7：家长页补全（统计、休息提醒、重置全部进度、Cmd+Q 提示）、游玩时长到了回首页休息 1 分钟、
// 以及 §9.2 人工验收清单里能自动检查的几项（点击目标 ≥ 140、没有失败音效、刷新后进度还在）。

const start = (key, data = {}) =>
  `for (const s of game.scene.getScenes(true)) if (!['BootScene', 'PreloadScene'].includes(s.scene.key)) game.scene.stop(s.scene.key); game.scene.start('${key}', ${JSON.stringify(data)});`;

const press = (expr) => `const b = ${expr}; b.emit('pointerdown'); b.emit('pointerup');`;

// §9.2：当前所有可点的目标都 ≥ 140×140（家长齿轮按 §7 v2.6 是 112，只给家长用，例外）。返回不合格的列表，合格时是空字符串
const SMALL_TARGETS = `(() => {
  const bad = [];
  const walk = (s, o) => {
    if (o.input && o.input.enabled && o.visible !== false) {
      const w = (o.input.hitArea?.width ?? o.width) * Math.abs(o.scaleX ?? 1);
      const h = (o.input.hitArea?.height ?? o.height) * Math.abs(o.scaleY ?? 1);
      const isGear = s.parentGear && s.parentGear.button === o;
      const isShade = w >= 1900 && h >= 1000;
      if (!isGear && !isShade && (w < 139.5 || h < 139.5)) bad.push(s.scene.key + ' ' + (o.constructor?.name || 'obj') + ' ' + Math.round(w) + 'x' + Math.round(h));
    }
    for (const c of o.list || []) walk(s, c);
  };
  for (const s of game.scene.getScenes(true)) for (const o of s.children.list) walk(s, o);
  return bad.join(', ');
})()`;

const targetsOk = (label) => ({ name: `§9.2 every clickable target ≥ 140×140 on ${label}`, action: 'expect', expect: { expression: SMALL_TARGETS, equals: '' } });

const store = `game.registry.get('progressStore')`;

export default [
  {
    name: 'skip the + / - / = introductions',
    action: 'eval',
    code: `const st = ${store}; for (let i = 0; i < 3; i++) { st.incrementSymbolIntroCount('plus'); st.incrementSymbolIntroCount('minus'); st.incrementSymbolIntroCount('equal'); }`,
  },
  // ── §9.2 点击目标尺寸：每个页面都看一遍 ───────────────────────────────────
  { name: 'open StartScene', action: 'eval', code: start('StartScene') },
  { name: 'wait start', action: 'waitFor', expression: `game.scene.isActive('StartScene')`, timeout: 5000 },
  targetsOk('StartScene'),
  { name: 'open ThemeSelectScene', action: 'eval', code: start('ThemeSelectScene') },
  { name: 'wait theme select', action: 'waitFor', expression: `game.scene.isActive('ThemeSelectScene') && scene('ThemeSelectScene').themeCards.length > 0`, timeout: 5000 },
  targetsOk('ThemeSelectScene'),
  { name: 'open GameSelectScene', action: 'eval', code: start('GameSelectScene', { themeId: 'animals' }) },
  { name: 'wait game select', action: 'waitFor', expression: `game.scene.isActive('GameSelectScene') && scene('GameSelectScene').gameCards.length === 3`, timeout: 5000 },
  targetsOk('GameSelectScene'),
  { name: 'open MapScene', action: 'eval', code: start('MapScene', { themeId: 'animals', gameId: 'arith' }) },
  { name: 'wait map', action: 'waitFor', expression: `game.scene.isActive('MapScene') && scene('MapScene').animState === 'idle'`, timeout: 8000 },
  targetsOk('MapScene'),
  { name: 'open ArithScene', action: 'eval', code: start('ArithScene', { themeId: 'animals', level: 1 }) },
  { name: 'wait arith ready', action: 'waitFor', expression: `game.scene.isActive('ArithScene') && scene('ArithScene').readyForAnswer === true`, timeout: 15000 },
  { name: 'wait arith cards pop in', action: 'wait', ms: 800 },
  targetsOk('ArithScene'),
  { name: 'open CompareScene', action: 'eval', code: start('CompareScene', { themeId: 'animals', level: 1 }) },
  { name: 'wait compare ready', action: 'waitFor', expression: `game.scene.isActive('CompareScene') && scene('CompareScene').readyForAnswer === true`, timeout: 10000 },
  { name: 'wait compare cards pop in', action: 'wait', ms: 800 },
  targetsOk('CompareScene'),
  { name: 'open SequenceScene', action: 'eval', code: start('SequenceScene', { themeId: 'animals', level: 1 }) },
  { name: 'wait sequence ready', action: 'waitFor', expression: `game.scene.isActive('SequenceScene') && scene('SequenceScene').readyForAnswer === true`, timeout: 10000 },
  { name: 'wait sequence cards pop in', action: 'wait', ms: 800 },
  targetsOk('SequenceScene'),
  { name: 'open RewardScene', action: 'eval', code: start('RewardScene', { themeId: 'animals', gameId: 'arith', level: 1, results: [true, true, false, true, true] }) },
  { name: 'wait reward', action: 'waitFor', expression: `game.scene.isActive('RewardScene')`, timeout: 5000 },
  { name: 'wait reward buttons', action: 'wait', ms: 4000 },
  targetsOk('RewardScene'),
  // §9.2 全程没有失败音效：加载的音效里没有“错误 / 失败 / 嗡”之类
  {
    name: '§9.2 no failure sound effects are loaded (only friendly voice for wrong answers)',
    action: 'expect',
    expect: { expression: `game.cache.audio.getKeys().filter((k) => k.startsWith('sfx.') && /wrong|fail|error|buzz|lose/i.test(k)).join(',')`, equals: '' },
  },

  // ── 家长页：统计 ─────────────────────────────────────────────────────────
  {
    name: 'record 4 arith answers (3 first-try) and 2 compare answers',
    action: 'eval',
    code: `const st = ${store}; st.reset(); st.recordAnswer('arith', 1, true); st.recordAnswer('arith', 1, true); st.recordAnswer('arith', 1, false); st.recordAnswer('arith', 1, true); st.recordAnswer('compare', 1, true); st.recordAnswer('compare', 1, false); st.addStars(9);`,
  },
  { name: 'open ParentScene', action: 'eval', code: start('ParentScene', { returnTo: 'StartScene' }) },
  { name: 'wait parent', action: 'waitFor', expression: `game.scene.isActive('ParentScene') && !!scene('ParentScene').statsTexts.arith`, timeout: 5000 },
  {
    name: 'stats: 加减法 共答 4 题 / 75%, 比一比 2 题 / 50%, 数字接龙 0 题 / —',
    action: 'expect',
    expect: {
      expression: `['arith', 'compare', 'sequence'].map((g) => scene('ParentScene').statsTexts[g].text.replace('\\n', ' ')).join(' | ')`,
      equals: '共答 4 题 一次答对 75% | 共答 2 题 一次答对 50% | 共答 0 题 一次答对 —',
    },
  },
  {
    name: 'parent page shows "按 Cmd+Q 退出游戏"',
    action: 'expect',
    expect: { expression: `scene('ParentScene').children.list.some((o) => typeof o.text === 'string' && o.text.includes('按 Cmd+Q 退出游戏'))`, equals: true },
  },
  targetsOk('ParentScene'),
  { name: 'parent-page-m7', action: 'screenshot' },

  // ── 家长页：休息提醒 ─────────────────────────────────────────────────────
  {
    name: 'rest reminder defaults to 15 minutes; 4 options 关 / 10 / 15 / 20',
    action: 'expect',
    expect: { expression: `Object.keys(scene('ParentScene').limitButtons).sort((a, b) => a - b).join(',') + ' @' + ${store}.getSettings().playLimitMin`, equals: '0,10,15,20 @15' },
  },
  { name: 'choose 10 分', action: 'eval', code: press(`scene('ParentScene').limitButtons[10]`) },
  { name: 'wait restart', action: 'wait', ms: 600 },
  {
    name: 'rest reminder is now 10 and the page still returns to StartScene',
    action: 'expect',
    expect: { expression: `${store}.getSettings().playLimitMin === 10 && scene('ParentScene').sys.settings.data.returnTo === 'StartScene'`, equals: true },
  },

  // ── 家长页：重置全部进度（二次确认） ─────────────────────────────────────
  { name: 'tap 重置全部进度', action: 'eval', code: press(`scene('ParentScene').resetButton`) },
  { name: 'confirm dialog appears', action: 'waitFor', expression: `!!scene('ParentScene').confirmReset`, timeout: 2000 },
  targetsOk('ParentScene reset confirm'),
  { name: 'reset-confirm', action: 'screenshot' },
  { name: 'tap 取消', action: 'eval', code: press(`scene('ParentScene').confirmReset.cancel`) },
  {
    name: 'cancel keeps everything (9 stars, 4 arith answers)',
    action: 'expect',
    expect: { expression: `!scene('ParentScene').confirmReset && ${store}.getStars() === 9 && ${store}.getGameProgress('arith').totalAnswered === 4`, equals: true },
  },
  { name: 'tap 重置全部进度 again', action: 'eval', code: press(`scene('ParentScene').resetButton`) },
  { name: 'confirm dialog appears again', action: 'waitFor', expression: `!!scene('ParentScene').confirmReset`, timeout: 2000 },
  { name: 'tap 清空', action: 'eval', code: press(`scene('ParentScene').confirmReset.ok`) },
  { name: 'wait restart after reset', action: 'wait', ms: 600 },
  {
    name: 'reset clears stars and stats but keeps parent settings (rest reminder 10)',
    action: 'expect',
    expect: {
      expression: `${store}.getStars() + ' ' + ${store}.getGameProgress('arith').totalAnswered + ' ' + scene('ParentScene').statsTexts.arith.text.replace('\\n', ' ') + ' @' + ${store}.getSettings().playLimitMin`,
      equals: '0 0 共答 0 题 一次答对 — @10',
    },
  },

  // ── §9.2 刷新页面后进度还在 ─────────────────────────────────────────────
  {
    name: 'set some progress: 6 stars, arith unlocked to 第 3 关',
    action: 'eval',
    code: `const st = ${store}; st.addStars(6); st.setUnlockedLevel('arith', 3); st.recordAnswer('arith', 3, true);`,
  },
  { name: 'reload the page (storage kept)', action: 'reload' },
  { name: 'game boots again', action: 'waitFor', expression: `game.scene.isActive('StartScene')`, timeout: 30000 },
  {
    name: '§9.2 after reload: 6 stars, arith 第 3 关, 1 answer, rest reminder 10',
    action: 'expect',
    expect: {
      expression: `${store}.getStars() + ' ' + ${store}.getGameProgress('arith').level + ' ' + ${store}.getGameProgress('arith').totalAnswered + ' @' + ${store}.getSettings().playLimitMin`,
      equals: '6 3 1 @10',
    },
  },

  // ── 游玩时长到了：回首页，锁 1 分钟 ───────────────────────────────────────
  {
    name: 'skip the + / - / = introductions after reload',
    action: 'eval',
    code: `const st = ${store}; for (let i = 0; i < 3; i++) { st.incrementSymbolIntroCount('plus'); st.incrementSymbolIntroCount('minus'); st.incrementSymbolIntroCount('equal'); }`,
  },
  { name: 'tap 开始 on the start page', action: 'eval', code: press(`scene('StartScene').startButton`) },
  {
    name: 'play timer started when 开始 was tapped',
    action: 'waitFor',
    expression: `game.scene.isActive('ThemeSelectScene') && game.registry.get('playTimer').sessionStart > 0`,
    timeout: 5000,
  },
  { name: 'go into a round', action: 'eval', code: start('ArithScene', { themeId: 'animals', level: 1 }) },
  { name: 'round is running', action: 'waitFor', expression: `game.scene.isActive('ArithScene')`, timeout: 5000 },
  {
    name: 'pretend the child has played 10 minutes',
    action: 'eval',
    code: `game.registry.get('playTimer').sessionStart = Date.now() - 10 * 60 * 1000 - 1000;`,
  },
  {
    name: 'time is up → back to StartScene in rest mode, says "我们休息一下眼睛吧"',
    action: 'waitFor',
    expression: `game.scene.isActive('StartScene') && !game.scene.isActive('ArithScene') && scene('StartScene').resting === true && game.registry.get('audioManager').spokenHistory.includes('rest.eyes')`,
    timeout: 10000,
  },
  {
    name: 'locked for about 1 minute; 开始 is disabled; timer stopped',
    action: 'expect',
    expect: {
      expression: `(() => { const left = ${store}.getRestUntil() - Date.now(); return left > 50000 && left <= 60000 && scene('StartScene').startButton.input.enabled === false && game.registry.get('playTimer').sessionStart === 0; })()`,
      equals: true,
    },
  },
  { name: 'rest-screen', action: 'screenshot' },
  { name: 'tapping 开始 while resting does nothing', action: 'eval', code: `scene('StartScene').startButton.emit('pointerup'); scene('StartScene').input.keyboard?.emit('keydown-ENTER');` },
  { name: 'wait after tap', action: 'wait', ms: 800 },
  { name: 'still resting on StartScene', action: 'expect', expect: { expression: `game.scene.isActive('StartScene') && !game.scene.isActive('ThemeSelectScene') && scene('StartScene').resting`, equals: true } },
  {
    name: 'rest also survives a reload (lock stored in progress)',
    action: 'reload',
  },
  { name: 'boots into rest mode again', action: 'waitFor', expression: `game.scene.isActive('StartScene') && scene('StartScene').resting === true`, timeout: 30000 },
  { name: 'shorten the lock to 1.5 s', action: 'eval', code: `${store}.setRestUntil(Date.now() + 1500);` },
  {
    name: 'lock ends by itself: 开始 enabled again, says "休息好啦，可以继续玩啦！"',
    action: 'waitFor',
    expression: `scene('StartScene').resting === false && scene('StartScene').startButton.input.enabled === true && game.registry.get('audioManager').spokenHistory.includes('rest.done') && ${store}.getRestUntil() === 0`,
    timeout: 10000,
  },

  // ── 家长正在家长页时不打断；“关”就不提醒 ──────────────────────────────────
  { name: 'start a session and open the parent page', action: 'eval', code: `game.registry.get('playTimer').startSession(); ${start('ParentScene', { returnTo: 'StartScene' })}` },
  { name: 'wait parent page', action: 'waitFor', expression: `game.scene.isActive('ParentScene')`, timeout: 5000 },
  { name: 'time is up while the parent page is open', action: 'eval', code: `game.registry.get('playTimer').sessionStart = Date.now() - 30 * 60 * 1000;` },
  { name: 'wait 2.5 s', action: 'wait', ms: 2500 },
  { name: 'parent page is not interrupted', action: 'expect', expect: { expression: `game.scene.isActive('ParentScene') && ${store}.getRestUntil() === 0`, equals: true } },
  { name: 'choose 关', action: 'eval', code: press(`scene('ParentScene').limitButtons[0]`) },
  { name: 'wait restart', action: 'wait', ms: 600 },
  { name: 'go play with the reminder off', action: 'eval', code: start('ArithScene', { themeId: 'animals', level: 1 }) },
  { name: 'wait 2.5 s while playing', action: 'wait', ms: 2500 },
  {
    name: 'reminder 关: no rest even after 30 minutes',
    action: 'expect',
    expect: { expression: `game.scene.isActive('ArithScene') && ${store}.getRestUntil() === 0 && ${store}.getSettings().playLimitMin === 0`, equals: true },
  },
];
