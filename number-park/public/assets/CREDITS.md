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

> M6 起，恐龙、汽车、太空主题的**所有图片都来自下列现成的开源素材**，没有新画图形。处理只有：统一缩放成 256×256 透明 PNG（内容占 224×224 居中）、白底图去掉外圈白色、Kenney 方形背景横向拼接后裁成 1920×1080、封面由本主题背景 + 主角 + 两个物件拼成 480×480。

### 恐龙主题（`public/assets/themes/dinosaurs/`）
- **主角与物件**：[Openclipart](https://openclipart.org/) 用户 `user_811257` 的“宝宝恐龙”系列，授权 **Public Domain（CC0）**
  - `mascot-idle.png` ← [T-rex baby 2](https://openclipart.org/detail/282508)、`mascot-happy.png` ← [T-rex baby 1](https://openclipart.org/detail/282507)、`mascot-think.png` ← [T-rex baby 3](https://openclipart.org/detail/282510)
  - `triceratops.png` ← [Triceratops baby 2](https://openclipart.org/detail/284558)、`stegosaurus.png` ← [Stegosaurus baby 1](https://openclipart.org/detail/285957)、`brontosaurus.png` ← [Apatosaurus baby 2](https://openclipart.org/detail/286144)、`ankylosaurus.png` ← [Ankylosaurus baby 1](https://openclipart.org/detail/286149)
- **背景**（`bg.png`）：[Kenney — Background Elements Redux](https://kenney.nl/assets/background-elements-redux) 的 `backgroundColorForest.png`，CC0
- **踏脚石**（`path.png`）：[Kenney — Racing Pack](https://kenney.nl/assets/racing-pack) 的 `rock1.png`，CC0

### 汽车主题（`public/assets/themes/vehicles/`）
- **主角与物件**：[Kenney — Car Kit](https://kenney.nl/assets/car-kit)（3D 模型，CC0）。用 three.js 按素材包预览图相同的角度把 `.glb` 模型渲染成 512px 透明 PNG 再缩放（素材包自带的预览图只有 64px）。
  - `taxi.png`、`police.png`、`ambulance.png`、`firetruck.png` ← 同名模型；`mascot-*.png` ← `sedan.glb`（三种状态同一张图，靠动画区分）
- **背景**（`bg.png`）：Kenney Background Elements Redux 的 `backgroundColorGrass.png`，CC0
- **踏脚石**（`path.png`）：[Kenney — New Platformer Pack](https://kenney.nl/assets/new-platformer-pack) 的 `Tiles/Double/sign.png`，CC0

### 太空主题（`public/assets/themes/space/`，v2.9 重做）
- **主角**（`mascot-*.png`，三种状态同一张图，靠动画区分）：Openclipart [Waving Astronaut](https://openclipart.org/detail/304180)（作者 Firkin），**Public Domain**
- **物件**：
  - `rocket.png` ← Openclipart [Cartoon Moon Rocket remix 6](https://openclipart.org/detail/261327)（作者 rygle），Public Domain
  - `star.png` ← Openclipart [Smiling Star](https://openclipart.org/detail/286833)（作者 GDJ），Public Domain
  - `saturn.png` ← Openclipart [Happy Saturn](https://openclipart.org/detail/349806)（作者 Hyperslower），Public Domain
  - `moon.png` ← Openclipart [Moon Happy Glowing](https://openclipart.org/detail/338443)（作者 Technaturally），Public Domain
- **背景**（`bg.png`，封面也从它裁）：**“Space Cartoon Background” by aetherna**，来源 https://opengameart.org/content/space-cartoon-background ，授权 **CC-BY 3.0**（https://creativecommons.org/licenses/by/3.0/）。修改：按高度裁成 16:9（取右侧）并缩放到 1920×1080。
- **踏脚石**（`path.png`）：[Kenney — Space Shooter Extension](https://kenney.nl/assets/space-shooter-extension) 的 `Meteors/spaceMeteors_001.png`，CC0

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
- **M6 主题特效音效**（只做了音量、淡出、截短，转成 mp3）：
  - `sfx.horn.mp3`（汽车喇叭）← OpenGameArt [Car signal](https://opengameart.org/content/car-signal)（作者 yaroslavnovikov）`car2.wav`，**CC0**
  - `sfx.roar.mp3`（恐龙“吼”，已调低音量并滤掉高频，不吓人）← OpenGameArt [80 CC0 creature SFX](https://opengameart.org/content/80-cc0-creature-sfx)（作者 rubberduck）`roar_02.ogg`，**CC0**
  - `sfx.stomp.mp3`（恐龙脚步）← [Kenney — Impact Sounds](https://kenney.nl/assets/impact-sounds) `impactSoft_heavy_000.ogg`，CC0
  - `sfx.rocket.mp3`（火箭升空）← [Kenney — Sci-Fi Sounds](https://kenney.nl/assets/sci-fi-sounds) `thrusterFire_000.ogg`，CC0
  - `sfx.beam.mp3`（奥特曼光线）、`sfx.ring.mp3`（光环）← Kenney Sci-Fi Sounds `laserLarge_000.ogg`、`forceField_000.ogg`，CC0
- **奥特曼物件语音**（`public/audio/private/ultraman/`）：根据用户自备的 `items.json` 本地合成，不进 git。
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
