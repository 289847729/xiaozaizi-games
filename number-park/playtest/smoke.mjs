// Smoke scenario: StartScene -> ThemeSelectScene -> GameSelectScene (+ hover audio & RewardScene check)
export default [
  {
    name: 'reaches StartScene',
    action: 'waitFor',
    expression: `game.scene.isActive('StartScene')`,
    timeout: 10000,
  },
  { name: 'start', action: 'screenshot' },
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
    name: 'only 4 non-private themes are active (ultraman hidden)',
    action: 'expect',
    expect: { expression: `scene('ThemeSelectScene').themeCards.length`, equals: 4 },
  },
  { name: 'theme-select', action: 'screenshot' },
  {
    name: 'hover first theme card (animals)',
    action: 'move',
    x: 216,
    y: 396,
  },
  { name: 'wait hover delay for theme name', action: 'wait', ms: 450 },
  {
    name: 'hovering theme card triggers theme voice',
    action: 'expect',
    expect: {
      expression: `game.registry.get('audioManager').lastSpokenKey`,
      equals: 'nav.theme.animals',
    },
  },
  {
    name: 'click animals theme card',
    action: 'click',
    x: 216,
    y: 396,
  },
  {
    name: 'enters GameSelectScene',
    action: 'waitFor',
    expression: `game.scene.isActive('GameSelectScene')`,
    timeout: 5000,
  },
  { name: 'game-select', action: 'screenshot' },
  {
    name: 'hover first game card (count)',
    action: 'move',
    x: 313,
    y: 313,
  },
  { name: 'wait hover delay for game name', action: 'wait', ms: 450 },
  {
    name: 'hovering game card triggers game voice',
    action: 'expect',
    expect: {
      expression: `game.registry.get('audioManager').lastSpokenKey`,
      equals: 'nav.game.count',
    },
  },
  {
    name: 'hover number card 1',
    action: 'move',
    x: 363,
    y: 577,
  },
  { name: 'wait hover delay for number 1', action: 'wait', ms: 450 },
  {
    name: 'hovering number card speaks num.1',
    action: 'expect',
    expect: {
      expression: `game.registry.get('audioManager').lastSpokenKey`,
      equals: 'num.1',
    },
  },
  {
    name: 'click home button back to ThemeSelectScene',
    action: 'click',
    x: 83,
    y: 72,
  },
  {
    name: 'returned to ThemeSelectScene',
    action: 'waitFor',
    expression: `game.scene.isActive('ThemeSelectScene')`,
    timeout: 5000,
  },
  {
    name: 'enter RewardScene directly for smoke verification',
    action: 'scene',
    key: 'RewardScene',
    data: { themeId: 'animals', gameId: 'count', starsEarned: 5 },
    settle: 600,
  },
  {
    name: 'RewardScene is active',
    action: 'waitFor',
    expression: `game.scene.isActive('RewardScene')`,
    timeout: 5000,
  },
];
