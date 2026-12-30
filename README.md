# 这破车还能开 · Still Runs

一个手机优先的 3D 公路送货游戏。把修理厂的旧风扇焊在面包车上，开过 345 米的峡谷山路，尽量把一箱冰完整送上山。当前为单人试玩版，支持触屏和键鼠。

## 直接试玩

在支持 WebGL 2 的浏览器打开构建产物 `web/dist/index.html` 即可。首选横屏，竖屏也能玩。游戏可以离线运行，最高收入和最快用时保存在本机浏览器。

1. 点工作台上的风扇，再点车尾焊接。风扇出风朝后能推车向前，装在一侧会带来偏转。点车上已装的零件可拆下。
2. 点上车，按住油门。左侧控制方向，助推用电，松开后自动回电。方向有辅助，变道捡零件和躲路障需要主动操作。
3. 穿过绿色拱门交货。三张运单共用同一段路，路障位置和加奖目标会变。可以挑战捡齐 6 枚零件、保住 80% 货物以及 25 秒内送达。

键鼠支持 WASD、鼠标拖动视角、点击拿取或焊接、Q 转向、F 上下车、Shift 刹车、空格助推、R 扶正、Esc 暂停。

## 构建网页

使用 Node.js 22 或更高版本，在仓库根目录执行以下命令。

```sh
cd web
npm ci
npm test
npm run build
```

部署只需要把生成的 `web/dist/index.html` 放到静态托管服务上。它包含所有脚本和模型，没有运行时 CDN 依赖。

## 工程结构

- `web/` 是当前手机版。Three.js 渲染场景，`garage.js` 构建车体、车窗、轮毂、油泵等细节，`drive.js` 用固定步长计算车辆运动和偏置推力。助推按钮使用 [Agent Sprite Forge](https://github.com/0x0funky/agent-sprite-forge) 渲染的风扇图标。独立的 GLB 模型使用相同零件尺寸构建。
- `src/` 和 `project.godot` 保留 Godot 4.7.2 桌面原型和关卡源文件。网页使用独立的触控界面和精细模型，桌面原型只用于早期验证。
- `web/scene.json` 是导出的场景数据，常规网页开发无需安装 Godot。修改场景后，在项目根目录重新导出。更改路线时同步检查网页版的道路曲线和碰撞数据。

```sh
godot --headless --import --path .
godot --headless --path . --script res://tests/bake.gd -- --bake --smoke
godot --headless --path . --script res://tests/trips.gd -- --smoke
```

目前采用简化的车辆运动和碰撞规则，车载零件影响重量、推力、配重和得分，尚无独立的零件碰撞、多人同步或跨运单改装存档。
