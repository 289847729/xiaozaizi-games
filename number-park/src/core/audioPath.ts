/**
 * 语音文件路径，规则与 tools/gen_audio.py 的 resolve_output_path 一致：
 * - 奥特曼物件名和动作语音来自用户自备的 items.json，放在不进 git 的 audio/private/ultraman/；
 * - theme.<主题>.* 放在 audio/themes/<主题>/；
 * - 其余放在 audio/common/。
 */
export function audioPath(key: string): string {
  if (/^theme\.ultraman\.item\.|^act\.(add|sub)\.item-\d+$/.test(key)) return `audio/private/ultraman/${key}.mp3`;
  const m = /^theme\.([a-z]+)\./.exec(key);
  if (m) return `audio/themes/${m[1]}/${key}.mp3`;
  return `audio/common/${key}.mp3`;
}
