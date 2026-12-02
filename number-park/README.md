# 数感乐园

给 3~6 岁孩子玩的数学小游戏：**加减法**（20 以内）、**比一比**（100 以内比大小）、**数字接龙**（1~100 数序），有小动物、恐龙、汽车、太空 4 个主题（还可以自己加奥特曼主题）。全程有语音，答错不扣分，会一步一步讲给孩子听。

## 家长：怎么打开和关闭

1. **双击桌面上的“数感乐园”**（或者本目录里的 `启动数感乐园.command`）。
   - 会弹出一个终端窗口，第一次运行或者游戏有更新时要准备 1~2 分钟，之后几秒就能打开。
   - 游戏用 Chrome 全屏打开，没有地址栏和标签页，**按 Esc 不会退出**，孩子不容易误关。
2. **按 `Cmd+Q` 退出游戏**。退出后本地服务会自动停掉，终端窗口显示“游戏已关闭”，可以直接关掉它。
3. 进度（关卡、星星、家长设置）保存在本目录的 `.chrome-profile/` 里，关掉再打开还在，也不受你平时用的 Chrome 清理数据的影响。

**第一次双击时，macOS 可能提示“无法打开，因为它来自身份不明的开发者”**：
- 在 Finder 里**右键点 `启动数感乐园.command` → 打开 → 再点“打开”**，以后双击就不会再问；
- 或者到“系统设置 → 隐私与安全性”，在下面找到这个文件，点“仍要打开”。

**桌面上没有“数感乐园”？** 在本目录运行 `bash tools/make-desktop-alias.sh` 重新创建。移动了游戏目录后也要重新运行一次。

**出错时**终端窗口会停住并显示原因（比如没装 Node.js、端口被占用），详细日志在 `.launcher.log`。需要先安装 [Node.js](https://nodejs.org/) 20 或更高版本和 Google Chrome。

## 家长页

在首页（或闯关地图）右下角的齿轮上**按住 3 秒**进入，单击不会进去（防止孩子误点）。可以：

- 看每个玩法玩到第几关、一共答了多少题、一次答对率；
- 把某个玩法直接解锁到第 N 关（孩子觉得太简单时）；
- 开关背景音乐；
- 设置休息提醒（关 / 10 / 15 / 20 分钟，默认 15 分钟）：时间到了回到首页休息 1 分钟；
- 重置全部进度（会再确认一次）。

## 奥特曼主题

奥特曼图片有版权，不随项目提供。按 [`public/assets/private/ultraman/README.md`](public/assets/private/ultraman/README.md) 自己放图片，重启后就会出现。这些图片不会被提交到 git。

## 开发

```bash
npm install
npm run dev            # 开发调试（浏览器打开终端里显示的地址）
npm run verify         # 素材检查 + 类型检查 + 单元测试 + 完整试玩（本机，约 20 分钟，CPU 占用高）
npm run verify:remote  # 同上，在远程服务器上跑（见 tools/verify-remote.sh）
npm run check:assets   # 只检查素材
```

- 设计文档：`../docs/number-park-design.md`；每个阶段的报告：`../docs/reports/`。
- 素材来源与授权：[`public/assets/CREDITS.md`](public/assets/CREDITS.md)。

## 致谢

- 背景音乐 *Carefree*：Kevin MacLeod（[incompetech.com](https://incompetech.com/)），Licensed under [Creative Commons: By Attribution 4.0](https://creativecommons.org/licenses/by/4.0/)。
- 太空主题背景 *Space Cartoon Background*：aetherna（[OpenGameArt](https://opengameart.org/content/space-cartoon-background)），Licensed under [CC-BY 3.0](https://creativecommons.org/licenses/by/3.0/)，裁剪缩放。
- 图片、音效：Kenney（CC0）、Openclipart（公有领域）、OpenGameArt 作者（CC0），详见 CREDITS.md。
