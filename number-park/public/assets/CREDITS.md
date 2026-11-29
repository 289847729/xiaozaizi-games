# 素材来源与授权说明（CREDITS）

本项目仅使用可明确溯源的 CC0 / SIL OFL 开源素材、系统/自绘占位素材及本地自备素材。

## 1. 图形与图标素材

### 小动物主题（`public/assets/themes/animals/`）
- **动物角色与可数物件**：[Kenney — Animal Pack Remastered](https://kenney.nl/assets/animal-pack-remastered)
  - 作者：Kenney (`kenney.nl`)
  - 授权：**CC0 1.0 Universal (Public Domain)**
  - 使用文件：`panda.png`（主角基础形象，衍生 `mascot-idle.png` / `mascot-happy.png` / `mascot-think.png`）、`rabbit.png`、`dog.png`、`chick.png`、`frog.png`、`pig.png`、`duck.png`（来自 `PNG/Round (outline)/` 目录，统一缩放为长边 256px 透明 PNG）。
- **背景、荷叶踏脚石与主题卡封面**（`bg.png`、`path.png`、`cover.png`）：
  - 来源：本项目原创程序绘制（结合上述 CC0 小动物拼合封面），无第三方版权限制。

### 恐龙 / 汽车 / 太空主题占位素材（`public/assets/themes/{dinosaurs,vehicles,space}/`）
- 来源：本项目 M1 阶段程序生成的纯色圆润占位 PNG（待 M4 替换为正式开源素材）。

### 奥特曼主题（`public/assets/private/ultraman/`）
- 来源：用户本地自备图片，受 `.gitignore` 严格忽略，不随仓库分发。

## 2. 音频素材（`public/audio/common/`）

- **UI 与反馈音效**：[Kenney — Interface Sounds](https://kenney.nl/assets/interface-sounds)
  - 作者：Kenney (`kenney.nl`)
  - 授权：**CC0 1.0 Universal (Public Domain)**
  - 使用映射：
    - `sfx.click.mp3` ← `click_002.ogg`
    - `sfx.correct.mp3` ← `confirmation_002.ogg`
    - `sfx.star.mp3` ← `maximize_006.ogg`
- **中文旁白与数字语音**（`num.0.mp3` ~ `num.100.mp3`、`nav.*.mp3`）：
  - 通过 `tools/gen_audio.py` 调用 Microsoft Edge TTS（音色 `zh-CN-YunxiaNeural`，语速 `-10%`）于本地合成，并用 `ffmpeg` 裁除首尾静音。
- **背景音乐**（`bgm-menu.mp3`，菜单类页面循环播放，所有主题共用）：
  - 曲目：*Carefree*
  - 作者：Kevin MacLeod（incompetech.com）
  - 来源：https://incompetech.com/music/royalty-free/Carefree
  - 授权：**Creative Commons BY 4.0**（https://creativecommons.org/licenses/by/4.0/）
  - 署名要求：已在本文档及 README 中注明作者与来源；游戏仅本地使用、不公开分发。
  - 仅重新编码为 128 kbps mp3（3:25），内容未作其他修改。
- **奖励页庆祝小曲**（`music-celebrate.ogg`，每局结束播放一次，3.8 秒）：
  - 曲目：*Win Jingle*（fretless 版）
  - 作者：Fupi
  - 来源：https://opengameart.org/content/win-jingle
  - 授权：**CC0 1.0 Universal (Public Domain)**
  - 文件未经修改。

## 3. 字体（`public/assets/fonts/`）

- **Fredoka**（`Fredoka.ttf`，用于数字卡 96px+ 圆润数字显示）
  - 作者：Milena Brandao / Google Fonts
  - 来源：https://github.com/google/fonts/tree/main/ofl/fredoka
  - 授权：**SIL Open Font License 1.1 (OFL-1.1)**
