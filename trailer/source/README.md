# 宣传片的制作源文件

全片 76 秒，60 帧。六个世界和蛇用的是游戏自己的模型，逐帧渲染；开场那张平面和上面的老式贪吃蛇是为影片另做的；标着“实机画面”的两段录自真实的游戏页面。这里的脚本只读取游戏文件，不改动它们。

```bash
./build.sh small   # 先出 960×540 小样，十来分钟
./build.sh         # 出 3840×2160 成片，一个多小时，需要 12 GB 空间
```

结果是 `out/small/film.mp4` 或 `out/full/film.mp4`。已经渲染好的镜头会跳过；改了某个镜头，先删掉它在 `out/` 里的文件再运行。

| 想改什么 | 看哪个文件 |
| --- | --- |
| 字幕的文字和时间 | `titles.js` 里的 `FILM` 列表 |
| 镜头 | `shots/`：`opening` 开场，`worlds` 六个世界，`rule` 规则，`climax` 六连闭环，`night` 片名和片尾 |
| 实机画面的选段和取景 | `play.mjs` 录制，`pilot.js` 操作按键，`gamecut.py` 取景 |
| 配乐和音效 | `music/score.py` 是乐谱，`music/synth.py` 是乐器 |
| 镜头的先后和长度 | `assemble.py` |

需要 macOS、Google Chrome、Node 20.11 以上、ffmpeg、Python 3（numpy 和 Pillow），以及字体 Noto Serif CJK SC。渲染时要联网，因为游戏从网上加载 Three.js。
