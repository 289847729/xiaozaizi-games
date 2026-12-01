import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { enumerateArithPairs } from '../src/games/arith/generator';
import { compareVoiceKeys } from '../src/games/compare/generator';
import { animalsTheme } from '../src/themes/animals';
import { ALL_THEMES } from '../src/themes';
import { audioPath } from '../src/core/audioPath';
import rawManifest from '../tools/audio-manifest.json';

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const AUDIO_COMMON_DIR = join(PROJECT_ROOT, 'public', 'audio', 'common');

function assertAudioExists(manifest: Record<string, string>, key: string) {
  expect(manifest[key], `manifest missing key: ${key}`).toBeTruthy();
  const mp3Path = join(AUDIO_COMMON_DIR, `${key}.mp3`);
  expect(existsSync(mp3Path), `mp3 missing: ${mp3Path}`).toBe(true);
  expect(statSync(mp3Path).size).toBeGreaterThan(200);
}

describe('AudioCompleteness (M3)', () => {
  it('L1~L7 全部算式、答案、十格框、数字、符号介绍与小动物动作语音均在清单且 mp3 存在', () => {
    const manifest = rawManifest as Record<string, string>;

    assertAudioExists(manifest, 'nav.game.arith');
    assertAudioExists(manifest, 'sym.plus');
    assertAudioExists(manifest, 'sym.minus');
    assertAudioExists(manifest, 'sym.equal');
    assertAudioExists(manifest, 'fb.retry');
    assertAudioExists(manifest, 'fb.demo');
    assertAudioExists(manifest, 'fb.levelup');
    // v2.2（M3.3）新增
    for (const key of ['fb.look', 'fb.lookglow', 'fb.ok', 'fx.combo', 'reward.perfect', 'reward.finished']) {
      assertAudioExists(manifest, key);
    }
    // v2.3（M3.4）新增
    for (const key of ['fb.wrong.1', 'fb.wrong.2', 'fb.wrong.3']) {
      assertAudioExists(manifest, key);
    }
    // v2.4（M3.5）闯关地图
    for (const key of ['map.locked', 'map.soon', 'map.unlock', 'map.allclear']) {
      assertAudioExists(manifest, key);
    }
    for (let n = 1; n <= 7; n++) {
      assertAudioExists(manifest, `map.level.${n}`);
    }
    // M4：凑十法、破十法
    for (let n = 1; n <= 9; n++) assertAudioExists(manifest, `hint.maketen.${n}`);
    for (let n = 11; n <= 19; n++) assertAudioExists(manifest, `hint.split.${n}`);
    for (let n = 1; n <= 7; n++) {
      assertAudioExists(manifest, `level.start.${n}`);
    }

    for (let n = 1; n <= 20; n++) {
      assertAudioExists(manifest, `num.${n}`);
    }
    for (let n = 11; n <= 19; n++) {
      assertAudioExists(manifest, `count.tenframe.${n}`);
    }
    for (const item of animalsTheme.items) {
      assertAudioExists(manifest, `act.add.${item.id}`);
      assertAudioExists(manifest, `act.sub.${item.id}`);
      expect(manifest[`act.add.${item.id}`]).not.toMatch(/[0-9一二三四五六七八九十两]/);
      expect(manifest[`act.sub.${item.id}`]).not.toMatch(/[0-9一二三四五六七八九十两]/);
    }

    const checkedPairs = new Set<string>();
    for (let level = 1; level <= 7; level++) {
      const { add, sub } = enumerateArithPairs(level);
      for (const p of [...add, ...sub]) {
        const id = `${p.op}.${p.a}.${p.b}`;
        if (checkedPairs.has(id)) continue;
        checkedPairs.add(id);

        const eqKey = `eq.${id}`;
        const ansKey = `ans.${id}`;
        assertAudioExists(manifest, eqKey);
        assertAudioExists(manifest, ansKey);

        // 算式中 2 读“二”而非“两”
        expect(manifest[eqKey]).not.toContain('两');
        expect(manifest[ansKey]).not.toContain('两');
      }
    }
  });

  it('数一数专用语音已从清单和 public/audio/common/ 中删除', () => {
    const manifest = rawManifest as Record<string, string>;
    const keys = Object.keys(manifest);
    expect(manifest['nav.game.count']).toBeUndefined();
    expect(keys.some((k) => k.startsWith('q.count.'))).toBe(false);
    expect(keys.some((k) => k.startsWith('total.'))).toBe(false);
    expect(keys.some((k) => k.startsWith('count.prompt.'))).toBe(false);

    const files = readdirSync(AUDIO_COMMON_DIR);
    expect(files).not.toContain('nav.game.count.mp3');
    expect(files.some((f) => f.startsWith('q.count.'))).toBe(false);
    expect(files.some((f) => f.startsWith('total.'))).toBe(false);
    expect(files.some((f) => f.startsWith('count.prompt.'))).toBe(false);
  });

  it('M5：比一比题目、讲解和全部答对语音都在清单里且 mp3 存在（与出题器一致）', () => {
    const manifest = rawManifest as Record<string, string>;
    for (const key of ['q.compare.bigger', 'q.compare.smaller', 'q.compare.tens', 'q.compare.ones', 'nav.game.compare']) {
      assertAudioExists(manifest, key);
    }
    const keys = compareVoiceKeys();
    expect(keys.length).toBeGreaterThan(600);
    for (const key of keys) assertAudioExists(manifest, key);
    expect(manifest['cmp.8.5']).toBe('八比五大！');
    expect(manifest['cmp.5.8']).toBe('五比八小！');
  });

  it('M5：数字接龙题目语音和 1~100 读数语音都在清单里且 mp3 存在', () => {
    const manifest = rawManifest as Record<string, string>;
    for (const key of ['q.sequence.animals', 'q.sequence.tens.animals', 'nav.game.sequence']) {
      assertAudioExists(manifest, key);
    }
    for (let n = 1; n <= 100; n++) assertAudioExists(manifest, `num.${n}`);
  });

  it('M4：L5~L7 每道题讲解要用的语音都在清单里且 mp3 存在（与 EquationDemo 的拼接一致）', () => {
    const manifest = rawManifest as Record<string, string>;
    let checked = 0;
    for (const level of [5, 6, 7]) {
      const { add, sub } = enumerateArithPairs(level);
      for (const { op, a, b, answer } of [...add, ...sub]) {
        const keys: string[] = [];
        if (level === 6) {
          keys.push(`hint.maketen.${a}`, `ans.add.10.${a + b - 10}`, `ans.add.${a}.${b}`);
        } else if (level === 7) {
          keys.push(`hint.split.${a}`, `ans.sub.10.${b}`, `ans.add.${10 - b}.${a - 10}`, `ans.sub.${a}.${b}`);
        } else {
          if (answer > 10) keys.push(`count.tenframe.${answer}`);
          keys.push(`ans.${op}.${a}.${b}`);
        }
        keys.push(`eq.${op}.${a}.${b}`);
        for (const key of keys) assertAudioExists(manifest, key);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(80);
  });
  it('M6：每个开源主题的物件名、加减法动作、主题表扬、数字接龙题目和特效音效都在清单里且 mp3 存在（与主题配置一致）', () => {
    const manifest = rawManifest as Record<string, string>;
    const publicDir = join(PROJECT_ROOT, 'public');
    const exists = (key: string) => {
      const file = join(publicDir, audioPath(key));
      expect(existsSync(file), `mp3 missing: ${file}`).toBe(true);
      expect(statSync(file).size).toBeGreaterThan(200);
    };
    for (const theme of ALL_THEMES.filter((t) => !t.private)) {
      for (const item of theme.items) {
        expect(manifest[item.nameAudio], `${theme.id} ${item.id} name`).toBe(item.label);
        exists(item.nameAudio);
        for (const key of [`act.add.${item.id}`, `act.sub.${item.id}`]) {
          expect(manifest[key], key).toContain(item.label as string);
          // 句子里除了物件名（如“三角龙”）不能有数字
          expect(manifest[key].replace(item.label as string, '')).not.toMatch(/[0-9一二三四五六七八九十两]/);
          exists(key);
        }
      }
      for (const key of [...theme.voice.praise, theme.voice.intro, `q.sequence.${theme.id}`, `q.sequence.tens.${theme.id}`]) {
        expect(manifest[key], key).toBeTruthy();
        exists(key);
      }
    }
    // 奥特曼的题目和表扬不依赖用户图片，必须一直在
    for (const key of ['q.sequence.ultraman', 'q.sequence.tens.ultraman', 'praise.ultraman.1', 'praise.ultraman.2', 'praise.ultraman.3']) {
      expect(manifest[key], key).toBeTruthy();
      exists(key);
    }
    for (const key of ['sfx.horn', 'sfx.roar', 'sfx.stomp', 'sfx.rocket', 'sfx.beam', 'sfx.ring']) exists(key);
    // 物件 id 在所有主题里唯一（act.add.<id> 是全局键）
    const ids = ALL_THEMES.flatMap((t) => t.items.map((it) => it.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
