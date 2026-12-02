#!/usr/bin/env node
/**
 * build_manifest.mjs — 自动生成 number-park/tools/audio-manifest.json
 * 禁止手写几百条算式语音；支持 --prune 清理已下线（如数一数）的 mp3 与缓存键。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(__dirname, '..');
const manifestPath = path.join(projectDir, 'tools', 'audio-manifest.json');
const cachePath = path.join(projectDir, 'tools', '.audio-cache.json');
const audioCommonDir = path.join(projectDir, 'public', 'audio', 'common');

const DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

export function toZhNumber(n) {
  if (n < 10) return DIGITS[n];
  if (n === 10) return '十';
  if (n < 20) return `十${DIGITS[n % 10]}`;
  if (n === 100) return '一百';
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  return ones === 0 ? `${DIGITS[tens]}十` : `${DIGITS[tens]}十${DIGITS[ones]}`;
}

/**
 * 每个主题的物件与主题语音（M6）。物件 id、名字必须与 src/themes/*.ts 一致，由 AudioCompleteness 测试核对。
 * add / sub 是加减法里物件“来了 / 走了”的说法；sequence 是数字接龙的题目，tens 是整十数那一关。
 */
const THEME_VOICES = {
  animals: {
    items: [['rabbit', '小兔'], ['dog', '小狗'], ['chick', '小鸡'], ['frog', '青蛙'], ['pig', '小猪'], ['duck', '小鸭']],
    add: (x) => `${x}又跑来啦！`,
    sub: (x) => `有的${x}跑走啦！`,
    sequence: '小熊猫要过河，空的荷叶是几？',
    tens: '十个十个地数，空的荷叶是几？',
    praise: ['小动物们为你鼓掌！', '太棒了，小动物好开心！', '哇，小动物夸你真聪明！'],
  },
  dinosaurs: {
    items: [['triceratops', '三角龙'], ['stegosaurus', '剑龙'], ['brontosaurus', '雷龙'], ['ankylosaurus', '甲龙']],
    add: (x) => `${x}又跑来啦！`,
    sub: (x) => `有的${x}跑走啦！`,
    sequence: '小恐龙要过河，空的石头是几？',
    tens: '十个十个地数，空的石头是几？',
    praise: ['小恐龙为你欢呼！', '吼吼，太棒啦！', '恐龙们都说你真聪明！'],
  },
  vehicles: {
    items: [['taxi', '出租车'], ['police', '警车'], ['ambulance', '救护车'], ['firetruck', '消防车']],
    add: (x) => `${x}又开来啦！`,
    sub: (x) => `有的${x}开走啦！`,
    sequence: '小汽车要开过去，空的路牌是几？',
    tens: '十个十个地数，空的路牌是几？',
    praise: ['嘀嘀，你真棒！', '小汽车为你按喇叭！', '太棒了，全速前进！'],
  },
  space: {
    items: [['rocket', '火箭'], ['star', '星星'], ['saturn', '土星'], ['moon', '月亮']],
    add: (x) => `${x}又飞来啦！`,
    sub: (x) => `有的${x}飞走啦！`,
    sequence: '小火箭要飞过去，空的陨石是几？',
    tens: '十个十个地数，空的陨石是几？',
    praise: ['太空小伙伴为你鼓掌！', '哇，你是太空小英雄！', '棒极了，飞向星星！'],
  },
  ultraman: {
    // 物件名来自用户自备的 public/assets/private/ultraman/items.json（§8.4），没有这个文件就不生成物件语音
    items: readUltramanItems(),
    add: (x) => `${x}又来啦！`,
    sub: (x) => `有的${x}走啦！`,
    sequence: '奥特曼要过河，空的石头是几？',
    tens: '十个十个地数，空的石头是几？',
    praise: ['奥特曼为你点赞！', '太厉害了，光之战士！', '你和奥特曼一样棒！'],
  },
};

function readUltramanItems() {
  const file = path.join(projectDir, 'public', 'assets', 'private', 'ultraman', 'items.json');
  if (!fs.existsSync(file)) return [];
  try {
    const map = JSON.parse(fs.readFileSync(file, 'utf-8'));
    return ['item-1', 'item-2', 'item-3', 'item-4'].filter((id) => typeof map[id] === 'string' && map[id].trim()).map((id) => [id, map[id].trim()]);
  } catch {
    return [];
  }
}

function buildManifest() {
  const manifest = {};

  // 1. 数字 num.0 ~ num.100
  for (let i = 0; i <= 100; i++) {
    manifest[`num.${i}`] = toZhNumber(i);
  }

  // 2. 导航主题与玩法（v2：移除 nav.game.count，新增 nav.game.arith）
  manifest['nav.theme.animals'] = '小动物';
  manifest['nav.theme.dinosaurs'] = '恐龙';
  manifest['nav.theme.vehicles'] = '汽车';
  manifest['nav.theme.space'] = '太空';
  manifest['nav.theme.ultraman'] = '奥特曼';
  manifest['nav.game.arith'] = '加减法';
  manifest['nav.game.compare'] = '比一比';
  manifest['nav.game.sequence'] = '数字接龙';

  // 3. 各主题物件名称与动作语音（不含数字）。奥特曼物件名的键是 theme.ultraman.item.1~4（与主题配置一致）
  for (const [themeId, t] of Object.entries(THEME_VOICES)) {
    for (const [id, label] of t.items) {
      const nameKey = themeId === 'ultraman' ? `theme.ultraman.item.${id.slice(5)}` : `theme.${themeId}.item.${id}`;
      manifest[nameKey] = label;
      manifest[`act.add.${id}`] = t.add(label);
      manifest[`act.sub.${id}`] = t.sub(label);
    }
  }

  // 4. 20 以内全部加法算式与答案（a, b >= 1, a + b <= 20，共 190 组）
  for (let a = 1; a <= 19; a++) {
    for (let b = 1; a + b <= 20; b++) {
      manifest[`eq.add.${a}.${b}`] = `${toZhNumber(a)}加${toZhNumber(b)}，等于几？`;
      manifest[`ans.add.${a}.${b}`] = `${toZhNumber(a)}加${toZhNumber(b)}等于${toZhNumber(a + b)}！`;
    }
  }

  // 5. 20 以内全部减法算式与答案（2 <= a <= 20, 1 <= b < a，共 190 组）
  for (let a = 2; a <= 20; a++) {
    for (let b = 1; b < a; b++) {
      manifest[`eq.sub.${a}.${b}`] = `${toZhNumber(a)}减${toZhNumber(b)}，等于几？`;
      manifest[`ans.sub.${a}.${b}`] = `${toZhNumber(a)}减${toZhNumber(b)}等于${toZhNumber(a - b)}！`;
    }
  }

  // 6. 十格框语音（已有，保留）
  for (let n = 11; n <= 20; n++) {
    manifest[`count.tenframe.${n}`] =
      n === 20 ? '十和十，合起来是二十！' : `十和${toZhNumber(n - 10)}，合起来是${toZhNumber(n)}！`;
  }

  // 7. 符号介绍（§4.1.3 / §6.2）
  manifest['sym.plus'] = '这是加号，加就是合起来。';
  manifest['sym.minus'] = '这是减号，减就是拿走。';
  manifest['sym.equal'] = '这是等号，读作等于。';

  // 8. 反馈与表扬（保留）
  manifest['fb.retry'] = '再想想哦';
  manifest['fb.demo'] = '我们一起数一数吧';
  manifest['fb.levelup'] = '你升级啦！';
  // v2.2（M3.3）：防猜题讲解、整关规则、奖励页与连对特效语音
  manifest['fb.look'] = '我们一起来看看';
  manifest['fb.lookglow'] = '看看发光的那张';
  manifest['fb.ok'] = '对啦！';
  // v2.3（M3.4）：第 1 次答错先明确说“答错了”，三句随机循环
  manifest['fb.wrong.1'] = '哎呀，答错啦！';
  manifest['fb.wrong.2'] = '不对哦～';
  manifest['fb.wrong.3'] = '哎呀，不对哦，没关系！';
  // M4：凑十法、破十法讲解（§4.1.4）
  for (let n = 1; n <= 9; n++) {
    manifest[`hint.maketen.${n}`] = `${toZhNumber(n)}加${toZhNumber(10 - n)}，凑成十`;
  }
  for (let n = 11; n <= 19; n++) {
    manifest[`hint.split.${n}`] = `${toZhNumber(n)}，分成十和${toZhNumber(n - 10)}`;
  }
  // M5：比一比（§4.2 v2.5）。题库与 src/games/compare/generator.ts 一致，由 AudioCompleteness 测试核对
  manifest['q.compare.bigger'] = '哪个数大？';
  manifest['q.compare.smaller'] = '哪个数小？';
  manifest['q.compare.tens'] = '先看前面的数字';
  manifest['q.compare.ones'] = '前面一样，再看后面的数字';
  const comparePairs = new Set();
  const addPair = (x, y) => {
    if (x !== y) comparePairs.add(`${Math.min(x, y)}:${Math.max(x, y)}`);
  };
  for (let x = 1; x <= 20; x++) for (let y = x + 1; y <= 20; y++) addPair(x, y);
  for (let x = 1; x <= 9; x++) for (let y = x + 1; y <= 9; y++) addPair(x * 10 + y, y * 10 + x);
  for (let t = 2; t <= 9; t++) for (const [o1, o2] of [[1, 7], [2, 9], [3, 5], [4, 8], [0, 6]]) addPair(t * 10 + o1, t * 10 + o2);
  for (let t1 = 2; t1 <= 8; t1++) {
    for (let t2 = t1 + 1; t2 <= Math.min(9, t1 + 3); t2++) {
      addPair(t1 * 10 + 9, t2 * 10 + 1);
      addPair(t1 * 10 + 8, t2 * 10 + 2);
    }
  }
  for (const [x, y] of [[9, 21], [8, 35], [7, 52], [6, 14], [9, 90], [5, 50], [3, 30], [4, 40]]) addPair(x, y);
  for (const pair of comparePairs) {
    const [small, big] = pair.split(':').map(Number);
    manifest[`cmp.${big}.${small}`] = `${toZhNumber(big)}比${toZhNumber(small)}大！`;
    manifest[`cmp.${small}.${big}`] = `${toZhNumber(small)}比${toZhNumber(big)}小！`;
  }
  // M5：数字接龙（§4.3 v2.5）；M6 加入其余主题
  for (const [themeId, t] of Object.entries(THEME_VOICES)) {
    manifest[`q.sequence.${themeId}`] = t.sequence;
    manifest[`q.sequence.tens.${themeId}`] = t.tens;
  }
  // v2.4（M3.5）：闯关地图
  for (let n = 1; n <= 7; n++) {
    manifest[`map.level.${n}`] = `第${toZhNumber(n)}关`;
  }
  manifest['map.locked'] = '先过前面的关哦';
  manifest['map.soon'] = '这一关还在准备中哦';
  manifest['map.unlock'] = '新的一关打开啦！';
  manifest['map.allclear'] = '太棒了！后面的关还在准备中哦';
  manifest['fx.combo'] = '连对三题，太厉害了！';
  // M7：游玩时长提醒（§7）
  manifest['rest.eyes'] = '我们休息一下眼睛吧';
  manifest['rest.done'] = '休息好啦，可以继续玩啦！';
  manifest['reward.perfect'] = '全部答对，你真棒！';
  manifest['reward.finished'] = '完成啦！再来一次就能拿到全部金星！';
  for (let n = 1; n <= 7; n++) {
    manifest[`level.start.${n}`] = `第${toZhNumber(n)}关，开始！`;
  }

  manifest['praise.common.1'] = '你真棒！';
  manifest['praise.common.2'] = '太棒了！';
  manifest['praise.common.3'] = '答对啦，好厉害！';
  manifest['praise.common.4'] = '真聪明！';
  manifest['praise.common.5'] = '做得太好啦！';
  manifest['praise.common.6'] = '好棒呀！';

  for (const [themeId, t] of Object.entries(THEME_VOICES)) {
    t.praise.forEach((text, i) => {
      manifest[`praise.${themeId}.${i + 1}`] = text;
    });
  }

  return manifest;
}

const prune = process.argv.includes('--prune');
const prevManifest = fs.existsSync(manifestPath)
  ? JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))
  : {};
const nextManifest = buildManifest();

const prevKeys = Object.keys(prevManifest);
const nextKeys = Object.keys(nextManifest);
const removedKeys = prevKeys.filter((k) => !(k in nextManifest));
const addedKeys = nextKeys.filter((k) => !(k in prevManifest));

fs.writeFileSync(manifestPath, `${JSON.stringify(nextManifest, null, 2)}\n`, 'utf-8');

const deletedFiles = [];
if (prune) {
  for (const key of removedKeys) {
    const mp3 = path.join(audioCommonDir, `${key}.mp3`);
    if (fs.existsSync(mp3)) {
      fs.unlinkSync(mp3);
      deletedFiles.push(key);
    }
  }
  if (fs.existsSync(cachePath)) {
    const cache = JSON.parse(fs.readFileSync(cachePath, 'utf-8'));
    let changed = false;
    for (const key of removedKeys) {
      if (key in cache) {
        delete cache[key];
        changed = true;
      }
    }
    if (changed) {
      fs.writeFileSync(cachePath, `${JSON.stringify(cache, null, 2)}\n`, 'utf-8');
    }
  }
}

console.log(
  JSON.stringify(
    {
      total: nextKeys.length,
      added: addedKeys.length,
      removed: removedKeys.length,
      prunedFiles: deletedFiles.length,
      removedKeys,
    },
    null,
    2,
  ),
);
