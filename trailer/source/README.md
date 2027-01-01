# 宣传片的制作源文件

全片 76 秒，60 帧。六个世界和蛇用的是游戏自己的模型，逐帧渲染；开场那张平面和上面的老式贪吃蛇是为影片另做的；标着“实机画面”的两段录自真实的游戏页面。这里的脚本只读取游戏文件，不改动它们。

```bash
./build.sh small   # 先出 960×540 小样，十来分钟
./build.sh         # 出 3840×2160 成片，一个多小时，需要 12 GB 空间
```

结果是 `out/small/film.mp4` 或 `out/full/film.mp4`。已经渲染好的镜头会跳过；改了某个镜头，先删掉它在 `out/` 里的文件再运行。

英文版在命令后面加 `en`：`./build.sh small en` 或 `./build.sh en`，结果是同一处的 `film-en.mp4`。它和中文版共用镜头、配乐和剪辑，只重画字幕，再用游戏的英文界面重录两段实机画面，所以中文版渲染过以后，英文版会快很多，另外再占约 7 GB 空间。

封面单独出图：运行 `./cover.sh`，不到一分钟，结果是 `out/cover.jpg`、`out/cover-2.jpg`、`out/cover-3.jpg`、`out/cover-4.jpg` 和 `out/cover-6.jpg`（都是 1920×1080）。第四张和第六张还有 4:3 的 `out/cover-4-4x3.jpg` 和 `out/cover-6-4x3.jpg`（1920×1440），是重新取景的，不是裁出来的。

游戏图标也在这里出图：运行 `./icon.sh`，几秒钟，结果是 `out/icon/` 里从 1024 到 16 像素的七个尺寸。仓库里只放最大的一张，就是 `icon/icon-1024.png`。

| 想改什么 | 看哪个文件 |
| --- | --- |
| 字幕的文字和时间 | `titles.js` 里的 `CHINESE` 和 `ENGLISH` 两个列表 |
| 镜头 | `shots/`：`opening` 开场，`worlds` 六个世界，`rule` 规则，`climax` 六连闭环，`night` 片名和片尾 |
| 实机画面的选段和取景 | `play.mjs` 录制，`pilot.js` 操作按键，`gamecut.py` 取景 |
| 配乐和音效 | `music/score.py` 是乐谱，`music/synth.py` 是乐器 |
| 镜头的先后和长度 | `assemble.py` |
| 第一张封面（旧屏幕变成甜甜圈） | `shots/cover.js` 是画面，`cover.js` 是标题 |
| 第二张封面（极光下的雪原） | `shots/cover-2.js`，画面和标题都在里面 |
| 第三张封面（六个世界在一张折叠地图上） | `shots/cover-3.js`：`PANELS` 是六格的颜色、名称和位置，`PATH` 和 `NECK` 是蛇的路线 |
| 第四张封面（六个世界绕着太阳转） | `shots/cover-4.js`：`SHAPE` 里是 16:9 和 4:3 两套取景，各有六颗星的大小（`sizes`，离我们越远看着越小，往后挪就要改大一点）和方向（`angles`）、蛇身的两头（`arc`）、第一条轨道从离太阳多远开始（`inner`）、蛇的轨道里外各留多少空（`room`，里面是环礁，外面是雪原）和标题的位置，出图的尺寸决定用哪一套；两套里雪原的轨道都要整圈露出来，不能被画面切掉；`PLANETS` 是轨迹的颜色和光线，`NECK` 是脖子的弯法。蛇头要停在 205 到 230 度之间，蛇在那里正朝我们游过来，脸自然对着观众；再往前，它就得扭回脖子才能看镜头。轨道的远近由星球大小算出来，蛇也占一条；留的空总比两颗星的半径加起来还大，所以转起来也不会相撞。想看它们转，运行 `node render.mjs cover-4 --size 1280x720 --fps 30 --lens 4 --try speed=48,seconds=15`（4:3 用 `--size 960x720`），结果是 `out/cover-4.mp4`（蛇停在原处） |
| 第六张封面（开始页面只留片名，上下各三个世界） | `shots/cover-6.js`：`SHAPE` 里是 16:9 和 4:3 两套位置，各有三列两行的中心（`columns` 和 `rows`）、世界放大多少（`scale`）、片名的底线和字号（`title`），出图的尺寸决定用哪一套。世界的大小只在 `SIZES` 里写一份。六条蛇的位置和六个世界的朝向，都取自游戏 README 里开始页面那张图的同一时刻（`COME` 和 `swing`）；`THICK` 是蛇比开始页面里粗多少。`TOP`、`MIDDLE`、`BOTTOM` 和 `EDGE` 是天空从上到下的颜色。`BARE` 让两个环面的孔里不长树，缩小以后孔还看得清 |
| 游戏图标（蛇在环礁上盘成一圈） | `shots/icon.js`：`POSES` 是取景、蛇身的路线、蛇头的位置和大小（`size`，越大头越大），`ring` 是选定的姿势，`tiny` 是 48 像素以下用的简化图，`pool` 是没有选用的另一种姿势（`./icon.sh pool`）；`SUNK` 是沉到水下的碎陆地。尺寸和圆角在 `icon.py` |
| 第二到第四张封面和图标里蛇的画法 | `shots/cover-parts.js` |

需要 macOS、Google Chrome、Node 20.11 以上、ffmpeg、Python 3（numpy 和 Pillow），以及字体 Noto Serif CJK SC（英文版和第六张封面的字体 Iowan Old Style 是 macOS 自带的）。

宣传片的渲染页面 `film.html` 从 jsDelivr 加载 Three.js，没有可用缓存时需要联网。游戏本身使用项目自带的 Three.js，可以离线游玩。
