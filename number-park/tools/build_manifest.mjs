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

const ANIMAL_ITEMS = [
  { id: 'rabbit', label: '小兔' },
  { id: 'dog', label: '小狗' },
  { id: 'chick', label: '小鸡' },
  { id: 'frog', label: '青蛙' },
  { id: 'pig', label: '小猪' },
  { id: 'duck', label: '小鸭' },
];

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

  // 3. 小动物物件名称与动作语音（不含数字）
  for (const item of ANIMAL_ITEMS) {
    manifest[`theme.animals.item.${item.id}`] = item.label;
    manifest[`act.add.${item.id}`] = `${item.label}又跑来啦！`;
    manifest[`act.sub.${item.id}`] = `有的${item.label}跑走啦！`;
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
  // M5：数字接龙（§4.3 v2.5）。其他主题在 M6 加入
  manifest['q.sequence.animals'] = '小熊猫要过河，空的荷叶是几？';
  manifest['q.sequence.tens.animals'] = '十个十个地数，空的荷叶是几？';
  // v2.4（M3.5）：闯关地图
  for (let n = 1; n <= 7; n++) {
    manifest[`map.level.${n}`] = `第${toZhNumber(n)}关`;
  }
  manifest['map.locked'] = '先过前面的关哦';
  manifest['map.soon'] = '这一关还在准备中哦';
  manifest['map.unlock'] = '新的一关打开啦！';
  manifest['map.allclear'] = '太棒了！后面的关还在准备中哦';
  manifest['fx.combo'] = '连对三题，太厉害了！';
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

  manifest['praise.animals.1'] = '小动物们为你鼓掌！';
  manifest['praise.animals.2'] = '太棒了，小动物好开心！';
  manifest['praise.animals.3'] = '哇，小动物夸你真聪明！';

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
