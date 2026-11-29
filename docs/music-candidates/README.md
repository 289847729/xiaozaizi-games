# 背景音乐与庆祝小曲：最终选择

- **背景音乐**：Carefree（Kevin MacLeod，CC BY 4.0）→ `number-park/public/audio/common/bgm-menu.mp3`（M3.3 转为 128 kbps）
- **庆祝小曲**：Win Jingle（Fupi，CC0）→ `number-park/public/audio/common/music-celebrate.ogg`
- 候选音频文件已在 M3.3 删除（从未提交到仓库），本目录只保留这份说明。来源与授权见 `number-park/public/assets/CREDITS.md`。

---

以下为 M3.2 第一步的候选说明原文，留作记录（文中的音频文件已删除）。

# 背景音乐与庆祝小曲候选（M3.2 第一步）

按设计文档 §6.4 准备：背景音乐 3 首候选 + 庆祝小曲 2 段候选，均为免费可用的儿童风格音乐。
直接双击文件试听，或在终端运行 `afplay <文件名>`。

## 背景音乐候选（菜单页循环播放，选 1 首）

| 文件 | 曲目 | 时长 | 作者 | 授权 | 风格说明 |
|---|---|---|---|---|---|
| `bgm-1-story-time.ogg` | Story Time | 0:55 | Augmentality | **CC0** | 舒缓温柔的小曲，OGA 上标签就是 Kids / Educational，曲子本身按可循环设计，接缝自然 |
| `bgm-2-caketown.mp3` | Caketown | 2:49 | Matthew Pablo | CC-BY-SA 3.0 | 俏皮可爱、童话感强（作者描述为“给蛋糕装饰小玩意时的音乐”），OGA 上最受欢迎的 cute 类曲目之一 |
| `bgm-3-carefree.mp3` | Carefree | 3:25 | Kevin MacLeod | CC BY 4.0 | 明快欢乐的尤克里里小品，儿童视频常用经典，情绪比前两首更外放 |

- 来源链接：
  - Story Time：<https://opengameart.org/content/story-time>
  - Caketown：<https://opengameart.org/content/caketown-cuteplayful>
  - Carefree：<https://incompetech.com/music/royalty-free/Carefree>（Kevin MacLeod / incompetech）
- 三首都不是严格的无缝循环，播完从头重播；55 秒 ~ 3 分钟的长度在菜单页听感上可以接受（页面切换时按 §6.4 不中断、只做淡入淡出）。
- 授权备注：只有 Story Time 是 CC0；Caketown 和 Carefree 是 CC-BY 系（需要在 CREDITS.md 写明作者，Caketown 还需随文件附上 CC-BY-SA 3.0 许可文本）。游戏只在本地玩，义务很容易满足，但仓库是公开的，提交音频文件时要照办。若想只用 CC0，选 Story Time。

## 庆祝小曲候选（奖励页，3~5 秒，选 1 段）

| 文件 | 曲目 | 时长 | 作者 | 授权 | 风格说明 |
|---|---|---|---|---|---|
| `celebrate-1-victory.mp3` | Victory | 4.9 s | celestialghost8 | **CC0** | 8-bit / FC 风格的胜利号角，热闹、有“过关”仪式感 |
| `celebrate-2-win-jingle.ogg` | Win Jingle（fretless 版） | 3.8 s | Fupi | **CC0** | 轻快的“干得漂亮”小调，更柔和；原包 winjingle.zip 里还有其他乐器版本可换 |

- 来源链接：
  - Victory：<https://opengameart.org/content/victory>
  - Win Jingle：<https://opengameart.org/content/win-jingle>
- 两段时长都落在 §6.4 要求的 3~5 秒内，且都是 CC0。

## 说明（与文档的两处出入，请知悉）

1. **FreePD.com 已于 2025 年关站**，拿不到它上面的 CC0 儿童音乐，背景音乐候选改为从 OpenGameArt（含 Kevin MacLeod 的 incompetech）挑选。
2. 文档提到庆祝小曲“可以从 Kenney 的音乐小曲素材里选”。实测 Kenney Music Jingles 包（85 个文件，CC0）**最长只有 1.8 秒**，达不到 3~5 秒要求，因此庆祝小曲改从 OGA 的 CC0 素材中挑选。若您更想要 Kenney 的短小曲（配在答对瞬间而不是奖励页），也可以说明，Kenney 风格候选有 Pizzicato（拨弦）和 Steel（钢片琴）两种可选。

## 下一步

选定后告诉我（例如“背景音乐选 1，庆祝小曲选 2”），我按 M3.2 第二步接入，并把选定曲目的来源和授权写进 `public/assets/CREDITS.md`。
