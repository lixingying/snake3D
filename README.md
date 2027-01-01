# Snake on Surfaces

[Play online](https://www.xingyingli.com/snake3D/) · [中文说明](#中文说明)

Snake on Surfaces is a browser game that turns the classic snake mechanic into a topology playground. Instead of moving on a flat rectangle, the snake lives on surfaces such as the sphere, torus, genus-2 surface, Mobius strip, projective plane, and Klein bottle.

![Start page with all six surfaces: sphere, torus, double torus, Mobius strip, projective plane, and Klein bottle](snake3D-home.jpg)

![Snake on Surfaces screenshot](snake3D.jpg)

The goal is usually to form an Ouroboros: the snake closes into a loop. Different surfaces use different winning conditions, so the game makes fundamental-group and surface-identification ideas visible through play.

## Features

- Six playable surfaces, each a small world of its own: the Meadow (sphere), the Lagoon (torus), the Snowfield (genus 2), the Dunes (Mobius strip), the Crystal Grotto (projective plane, drawn as a cross-cap), and the Bottled Sea (Klein bottle, made of glass).
- Two views side by side: the whole surface, and a local chart filmed by a camera above the snake's head. A fine line on the surface marks what this camera sees.
- The snake can be seen through the surface when it is on the far side.
- Four foods: a golden apple adds one segment, a mushroom takes away up to three segments, an ice pop slows the snake down, and a green chili speeds it up.
- Surface-specific loop detection.
- Optional topology hints showing cuts and the current group calculation.
- Music and sounds, made in the browser without any sound file. The home page and every world have a tune of their own: the longer the snake, the more instruments join in, and each apple plays the next note of the theme.
- English and Chinese UI.
- Continuous movement with hold-to-steer keyboard and touch controls.
- Mobile 3D gestures: one-finger rotate, two-finger pinch zoom.

## Play

[Play online](https://www.xingyingli.com/snake3D/). To play offline, download and unzip the project, then open `index.html` in a browser. Both versions share the copy of Three.js in `lib/`. Keep that folder alongside `index.html` when copying or hosting the game.

The Classic / New version button on the home page switches between the original grid-based game and this continuous-movement version. Both versions are included; the original is in `classic/`.

The loudspeaker button on the home page switches the sound off and on, in the levels too, and the choice is remembered. Most browsers keep a page silent until the first click, touch or key, and the music waits for it.

## Controls

Desktop:

- Hold Left/Right or A/D: turn the snake; release to continue forward. Holding the mouse on the left/right half of the local chart, or on the arrow beside it, does the same
- P or Space: pause
- Drag the 3D view: rotate the surface
- Mouse wheel: zoom
- R or Reset Camera: reset the view

Mobile:

- Hold the left/right half of the chart or touch band: turn left/right
- Drag the 3D view with one finger: rotate the surface
- Pinch the 3D view with two fingers: zoom

## Winning Goals

- Sphere: form any closed loop.
- Torus: form a nontrivial loop.
- Genus 2: form a nontrivial loop.
- Projective plane: use temporary portals to change local sides, then form a nontrivial loop on the original surface; teleportation adds no winding and leaves the surface intact.
- Mobius strip: form a nontrivial loop without crossing the boundary.
- Klein bottle: form a nontrivial loop.

Any other loop does not count: the tail behind the bite falls off, and the game goes on.

The score is the length of the ring that wins, in segments. The tail behind the bite is not part of it, so the closer to the tip the snake bites, the better. Each map keeps its longest ring.

## Customization

The rules and the looks are kept apart. Movement settings are in `continuous-snake.js`, with the way across the seams in `surface-navigation.js` and local coordinates in `surface-atlas.js`. The files below only change how the game looks and sounds; the page also runs without the `world-*.js` files, on plain surfaces and in silence.

| File | What it holds |
|---|---|
| `worlds.js` | Each world's colors, sky, light, ground, plants, and opening view |
| `world-terrain.js`, `world-surface.js` | Noise, land and water, and the material of the surface |
| `world-props.js` | Trees, houses, crystals, corals, and how they bend under the snake |
| `world-stage.js` | Sky, stars, moon, light, snow, bubbles, and sparks |
| `clay-actors.js` | The snake and the foods |
| `surface-portals.js` | Portals |
| `world-chart.js`, `chart-view.js` | The camera above the snake and the golden frame around its picture, and the flat chart used without them |
| `surface-models.js` | Shapes of the surfaces, shared with the rules |
| `world-gallery.js` | The worlds on the home page |
| `world-sound.js` | Music, the sounds of the game, and when they may be heard |
| `style.css` | Interface of both pages |

- Initial speed: `INITIAL_SPEED_MS` in `snake3d.html`. Smaller values are faster.
- Opening view of a surface: `view` in `worlds.js` (attitude in degrees, distance, and the width to keep in sight on narrow screens).
- Camera above the snake: `lens` in `worlds.js` (its height, and how far the ground reaches from the head to the rim).
- Frame of the local chart, a golden snake biting its tail: `createChartFrame` in `world-chart.js`. The stones on it: `gem` in `worlds.js`.
- Music: `SONGS` in `world-sound.js`. The tempo, the tune, and the notes and loudness of every instrument are written there as text.
- Snake length, radius, and turning speed: `initialLength`, `segmentLength`, `radius`, `turnRate`. Start with 4 segments; each growth food adds one segment (0.15 length units).
- Projective-plane portals: `PROJECTIVE_PORTALS` in `snake3d.html`. Start with one; every 5 seconds of play, a 40% chance to spawn another, up to two. Each lasts 60 seconds and remains active until the tail teleports.
- Food weights: `FOOD_DEF` in `snake3d.html`. Food colors: `FOOD_TINT` in `clay-actors.js`.

The home page shows the living worlds. To show a picture instead, set `data-image` on a `.map-card` in `index.html`.

The scripts in `trailer/source/` make the promo film: they render the worlds of the game frame by frame and write the music. The rendered videos are not kept in this repository.

## Repository

GitHub: <https://github.com/lixingying/snake3D>

## Rights, License, and Attribution

Copyright 2026 Xingying Li.

This project is licensed under the Apache License, Version 2.0. See `LICENSE` and `NOTICE`.

In practical terms, this means others may use, copy, modify, and distribute the code, but they must keep the copyright notice, the license text, and the NOTICE attribution. Modified versions should also make clear that they changed the original work.

Suggested attribution:

```text
Based on Snake on Surfaces by Xingying Li.
```

If you publish a modified version, please keep the project name and author attribution in the source, documentation, or credits area.

The bundled Three.js r174 (`lib/three-r174.min.js`) is distributed under the [MIT license](lib/three-LICENSE.txt).

## 中文说明

# 蛇蛇教你学拓扑

[在线试玩](https://www.xingyingli.com/snake3D/)

Snake on Surfaces 是一个把经典贪吃蛇玩法放到拓扑曲面上的浏览器游戏。蛇不再生活在普通平面上，而是在球面、环面、双孔曲面、莫比乌斯带、射影平面、克莱因瓶等曲面上移动。

游戏目标通常是形成 衔尾蛇，也就是蛇首尾相接形成闭合环路。不同曲面有不同的胜利条件，因此玩家可以在游戏中直观看到基本群、边粘合、cut 和非平凡环路等概念。

## 功能

- 六张曲面地图，每张是一个小世界：草甸（球面）、环礁（环面）、雪原（双孔曲面）、沙丘（莫比乌斯带）、晶洞（射影平面，画成交叉帽）、瓶中海（克莱因瓶，玻璃做的）。
- 左侧是整个 3D 曲面，右侧的局部地图由蛇头上方的镜头实时拍摄。曲面上的细线标出镜头拍到的范围。
- 蛇走到曲面背面时，可以透过曲面看到它的轮廓。
- 四种食物：金苹果让蛇长一节，蘑菇最多减三节，冰棍让蛇变慢，青辣椒让蛇变快。
- 针对不同曲面的环路判定。
- 可选拓扑提示：显示 cut 和当前群计算。
- 音乐和音效都由浏览器当场合成，没有声音文件。首页和每个世界各有一首曲子：蛇越长，加入的乐器越多；每吃一个苹果，就奏出主旋律的下一个音。
- 英文和中文界面。
- 连续自由移动，支持键盘和触屏按住转向。
- 手机端 3D 手势：单指旋转，双指捏合缩放。

## 运行

可以[在线试玩](https://www.xingyingli.com/snake3D/)，也可以下载并解压项目，双击 `index.html` 离线游玩。新版和原版共用 `lib/` 里的 Three.js。复制游戏或部署到网站时，请将 `lib/` 文件夹和 `index.html` 放在同一目录下。

首页的“原版 / 新版”按钮可切换格子移动的原版与连续移动的新版。本分支同时包含两个版本，原版位于 `classic/`。

首页的小喇叭按钮开关声音，对所有关卡都有效，选择会被记住。多数浏览器要等玩家先点一下或按一下键，才让网页出声，音乐也就从那时开始。

## 操作

桌面端：

- 按住左/右方向键或 A/D：持续转向；松开后继续向前。用鼠标按住局部地图的左/右半边或两侧的箭头也可以
- P 或空格：暂停
- 拖拽 3D 视图：旋转曲面
- 鼠标滚轮：缩放
- R 或重置视角：重置视图

手机端：

- 按住局部地图或触控区域的左/右半边：向左/右转向
- 在 3D 视图单指拖拽：旋转曲面
- 在 3D 视图双指捏合：缩放

## 胜利目标

- 球面：形成任意闭合环路。
- 环面：形成非平凡环路。
- 双孔曲面：形成非平凡环路。
- 射影平面：通过限时传送点切换局部侧，再形成原曲面上的非平凡环路；传送不增加绕行，曲面保持完整。
- 莫比乌斯带：形成不跨边界的非平凡环路。
- 克莱因瓶：形成非平凡环路。

其他环路不算赢：咬住处后面的尾巴会断掉，游戏继续。

得分就是获胜时围成的圈有多长，按节算。咬住处后面的尾巴不算在内，所以咬得越靠近尾巴尖，得分越高。每张地图记住最长的一次。

## 自定义参数

规则和画面是分开的。运动参数在 `continuous-snake.js` 中，蛇怎样穿过接缝在 `surface-navigation.js` 中，局部坐标在 `surface-atlas.js` 中。下面这些文件只影响画面和声音；没有 `world-*.js` 时页面也能玩，只是曲面变成素色，也没有声音。

| 文件 | 内容 |
|---|---|
| `worlds.js` | 每个世界的配色、天空、光照、地面、植被和开场视角 |
| `world-terrain.js`、`world-surface.js` | 噪声、陆地和水面、曲面的材质 |
| `world-props.js` | 树、房子、水晶、珊瑚，以及蛇经过时它们怎么弯下去 |
| `world-stage.js` | 天空、星星、月亮、光照、雪花、气泡和火花 |
| `clay-actors.js` | 蛇和食物 |
| `surface-portals.js` | 传送门 |
| `world-chart.js`、`chart-view.js` | 蛇头上方的镜头和画面外的金色边框，以及没有它们时使用的平面局部地图 |
| `surface-models.js` | 各曲面的形状，规则也用它 |
| `world-gallery.js` | 首页上的六个世界 |
| `world-sound.js` | 音乐、游戏里的音效，以及什么时候可以出声 |
| `style.css` | 两个页面的界面 |

- 初始速度：`snake3d.html` 中的 `INITIAL_SPEED_MS`。数值越小，蛇越快。
- 每个曲面的开场视角：`worlds.js` 中的 `view`（姿态角度、距离，以及窄屏上要保证看到的宽度）。
- 蛇头上方的镜头：`worlds.js` 中的 `lens`（高度，以及从蛇头到画面边缘能看到多远的地面）。
- 局部地图的边框是一条咬住自己尾巴的金蛇：`world-chart.js` 中的 `createChartFrame`。上面的宝石颜色：`worlds.js` 中的 `gem`。
- 音乐：`world-sound.js` 中的 `SONGS`。速度、主旋律、每种乐器的音符和音量都用文字写在里面。
- 蛇的长度、粗细和转向速度：`initialLength`、`segmentLength`、`radius`、`turnRate`。初始 4 节，每个增长食物增加 1 节，每节长度为 0.15。
- 射影平面传送点：`snake3d.html` 中的 `PROJECTIVE_PORTALS`。开局一个，游玩时每 5 秒有 40% 概率新增，同时最多两个；持续 60 秒，蛇身尚在传送时等蛇尾通过再消失。
- 食物权重：`snake3d.html` 中的 `FOOD_DEF`。食物颜色：`clay-actors.js` 中的 `FOOD_TINT`。

首页直接显示六个活动的小世界。想换成自己的图片，在 `index.html` 的 `.map-card` 上填写 `data-image`。

`trailer/source/` 里是宣传片的制作脚本：逐帧渲染游戏里的世界，并生成配乐。渲染出的视频不放在仓库里。

## 代码仓库

GitHub：<https://github.com/lixingying/snake3D>

## 权利、许可证与署名

版权所有 2026 Xingying Li。

本项目基于 Apache License, Version 2.0 发布。请查看 `LICENSE` 和 `NOTICE`。

通俗地说，别人可以使用、复制、修改和发布这份代码，但必须保留版权声明、许可证文本和 NOTICE 署名信息。修改版本也应该说明它是基于原作修改的。

建议署名格式：

```text
Based on Snake on Surfaces by Xingying Li.
```

如果别人发布修改版，请在源码、文档或致谢区域保留项目名称和作者署名。

随游戏提供的 Three.js r174（`lib/three-r174.min.js`）采用 [MIT 许可证](lib/three-LICENSE.txt)。
