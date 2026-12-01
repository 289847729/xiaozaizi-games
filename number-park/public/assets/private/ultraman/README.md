# 奥特曼主题：请自己放图片

奥特曼是有版权的形象，所以这个主题的图片**不随项目提供，也不会进 git**。把下面的文件放进本目录（`public/assets/private/ultraman/`），奥特曼主题就会出现在“选一个主题乐园”里；缺任何一个文件，这个主题会自动隐藏（浏览器控制台会提示缺了哪些）。

## 需要的文件

| 文件 | 内容 | 规格 |
|---|---|---|
| `bg.png` | 背景 | 1920×1080，画面中间尽量留空，别太花 |
| `mascot-idle.png` | 主角：平常站着 | 透明 PNG，长边 256px 左右 |
| `mascot-happy.png` | 主角：开心（答对时） | 同上 |
| `mascot-think.png` | 主角：想一想（答错时） | 同上 |
| `item-1.png` ~ `item-4.png` | 加减法里用来数数的物件，建议 2 个奥特曼 + 2 个怪兽（第 3、4 个放怪兽，全对特效里会被光线“变成”星星） | 透明 PNG，长边 256px 左右，四个要一眼能分清 |
| `items.json` | 每个物件的名字（会读出来） | 见下面 |
| `path.png` | 数字接龙的踏脚石，中间要能写下数字 | 透明 PNG，256×256 左右 |
| `cover.png` | 主题卡封面 | 480×480 |

主角只有一张图也可以：把同一张图复制成 `mascot-idle.png`、`mascot-happy.png`、`mascot-think.png` 三份。

`items.json` 示例（名字会用在“迪迦奥特曼又来啦！”“有的哥莫拉走啦！”这类语音里）：

```json
{
  "item-1": "迪迦奥特曼",
  "item-2": "赛罗奥特曼",
  "item-3": "哥莫拉",
  "item-4": "巴尔坦星人"
}
```

## 放好之后

1. 生成物件名语音（在 `number-park` 目录下运行，需要联网）：
   ```bash
   node tools/build_manifest.mjs
   python3 tools/gen_audio.py --proxy http://127.0.0.1:7897
   ```
   语音会写到 `public/audio/private/ultraman/`，同样不进 git。
2. **重启 `npm run dev`**（或重新 `npm run build`）。图片是在 Vite 启动 / 构建时检测的，不重启不会出现。
3. 运行 `npm run check:assets` 可以检查尺寸和透明通道是否合规。
