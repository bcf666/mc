# 用 HTML 复刻 Minecraft（我的世界）实施计划

## 1. 仓库研究结论

- 工作目录 `/workspace` 目前只有一个空的 `index.html` 文件。
- 没有现有的前端构建工具链（Vite / React / Vue 等）。
- 用户要求"用 HTML 复刻"，因此目标是一个 **纯前端（HTML + CSS + JavaScript）可直接在浏览器打开运行的 3D voxel 沙盒游戏**。
- 为保证跨浏览器 3D 性能并避免手写 WebGL，选择通过 CDN 引入 **Three.js**（three.min.js + OrbitControls / PointerLockControls）作为 3D 渲染引擎。
- 游戏采用 Minecraft 经典的 **方块世界 + 第一人称视角 + 放/挖方块** 核心玩法。

## 2. 要编辑的文件与模块

| 文件 | 操作 | 作用 |
|------|------|------|
| `/workspace/index.html` | 重写（整体替换） | 游戏主页：Three.js CDN 引入、HUD 容器、Canvas 容器、菜单遮罩 |
| `/workspace/css/style.css` | 新建 | 游戏 UI 样式：准星、物品栏、菜单、提示文字、像素风字体 |
| `/workspace/js/constants.js` | 新建 | 方块类型 ID、颜色/材质映射、世界尺寸、重力、玩家尺寸等常量 |
| `/workspace/js/blocks.js` | 新建 | 方块定义与纹理生成（程序化 canvas 生成像素风贴图，避免外链资源） |
| `/workspace/js/world.js` | 新建 | 世界生成器：基于 value noise 的地形、草地/石头/沙子分层、Map 存储方块 |
| `/workspace/js/player.js` | 新建 | 玩家实体：位置、速度、视角、AABB 碰撞检测、跳跃、重力 |
| `/workspace/js/controls.js` | 新建 | 输入处理：键盘 WASD/Space/Shift、鼠标指针锁定、数字键切换方块、左键破坏/右键放置 |
| `/workspace/js/ui.js` | 新建 | HUD：物品栏高亮、方块计数、准星、F3 调试信息开关、开始遮罩 |
| `/workspace/js/renderer.js` | 新建 | Three.js 场景初始化、相机、光照、雾效、方块网格合并渲染、选中高亮框 |
| `/workspace/js/game.js` | 新建 | 主游戏循环：requestAnimationFrame、世界/玩家/UI 调度 |
| `/workspace/js/main.js` | 新建 | 入口：DOMContentLoaded 后启动 Game |

> 说明：所有代码均为纯 HTML/CSS/原生 JS，通过 `<script type="module">` 或普通 script 标签加载；Three.js 从 CDN（例如 `https://unpkg.com/three@0.158.0/build/three.min.js`）获取，**不引入任何 npm/打包工具依赖**，打开 `index.html` 即可游玩。

## 3. 修改与新功能的步骤

### 3.1 技术选型与方向

- **渲染**：Three.js（CDN）+ WebGL
- **世界表示**：`Map<string, BlockType>`，key = `"${x},${y},${z}"`
- **方块网格**：每种方块共享若干 `BoxGeometry(1,1,1)` + `MeshLambertMaterial`；使用 `InstancedMesh` 或逐 chunk 的 `BufferGeometry` 合并以提升性能（MVP 阶段使用普通 `Mesh` + 可见面剔除，满足"可玩"即可）。
- **程序化纹理**：用离屏 `canvas` 为每种方块绘制 16×16 像素贴图（草、泥土、石头、沙子、木头、树叶、玻璃、TNT、砖块）。这样无需外部图片资源。
- **碰撞**：玩家为 AABB（0.6 × 1.8 × 0.6），方块为单位立方体 AABB；按轴分别做 Swept-AABB（简化为分轴离散检测）处理移动与重力。
- **视角**：Three.js 内置 `PointerLockControls`（通过 CDN 的 examples/jsm/controls/PointerLockControls.js）实现第一人称鼠标视角。

### 3.2 核心功能模块实现顺序

1. **骨架页面 `index.html` + `style.css`**
   - 全屏 canvas；中心准星（十字"+"）；底部物品栏（9 格）；右上角坐标/FPS；居中"点击开始"遮罩。
   - 引入 Three.js 与 PointerLockControls。

2. **`constants.js` + `blocks.js`**
   - 定义 `BLOCK = { AIR:0, GRASS:1, DIRT:2, STONE:3, SAND:4, WOOD:5, LEAVES:6, GLASS:7, PLANKS:8, BRICK:9, TNT:10, WATER:11, SNOW:12 }`
   - 为每种方块提供 `{ top, side, bottom, transparent, solid }` 的贴图 canvas。
   - 使用 `CanvasTexture` + nearest-neighbor 采样获得像素风。

3. **`world.js` — 地形生成**
   - 尺寸：64×64 的水平区域，y ∈ [0, 32]。
   - 使用 2D value-noise（简单 hash + 双线性插值 + 多次叠加 fbm）生成高度图 `height(x,z)`。
   - 填充规则：y < height-4 → 石头；height-3..height-1 → 泥土；y === height → 草地；低于水面（y=12）→ 沙子/水方块（空气替换为水，顶部为静止水）。
   - 随机生成几棵"树"：木头柱子 + 附近一圈树叶。

4. **`renderer.js` — 场景与网格**
   - `Scene`、`PerspectiveCamera`、`WebGLRenderer`、`HemisphereLight + DirectionalLight`、`Fog`（天蓝色）。
   - 将世界中所有非空气方块以 `BoxGeometry(1,1,1)` + 6 面材质（face materials）绘制为 `Mesh`，并加入场景。
   - 另维护一个"选中框"（1.002 边长的线框 BoxHelper）跟随玩家视线的目标方块。

5. **`player.js` + `controls.js`**
   - 玩家初始生成在世界中央的某个高点之上，保证不会陷入地下。
   - 移动：WASD 相对相机朝向水平移动；Space 跳跃；Shift 加速（可选）；Ctrl 潜行（可选）。
   - 碰撞：对玩家 AABB 与附近方块（±1 格半径内的实体方块）按 X / Z / Y 三轴分别求解碰撞，支持站立与重力。
   - 视线目标：从相机出发做 Raycaster，步长 0.05，最大距离 6；命中最近方块后记录"目标方块"与"放置面法线"。
   - 交互：
     - 鼠标左键（按下）→ 将目标方块设为 AIR（破坏）。
     - 鼠标右键（单击）→ 在放置面法线方向放置一块当前选中方块。
     - 数字键 1-9 / 鼠标滚轮 → 切换物品栏方块。

6. **`ui.js`**
   - 物品栏 DOM：9 个 `<div>`，高亮当前选中；显示方块图标（使用 blocks.js 的贴图 canvas）。
   - 坐标/FPS 文本在右上角。
   - `F3` 键切换调试信息（fps、坐标、目标方块）。
   - 开始/退出指针锁定遮罩。

7. **`game.js` + `main.js`**
   - `class Game`：拥有 world / player / renderer / ui / controls 实例。
   - `loop(time)`：计算 `dt`，更新 player 物理与选中，更新 HUD，调用 `renderer.render()`，`requestAnimationFrame(loop)`。
   - `main.js` 在 `DOMContentLoaded` 时 `new Game().start()`。

### 3.3 美学与手感打磨

- **像素风**：所有材质 16×16 canvas，使用 `THREE.NearestFilter` 放大，关闭 mipmap；Canvas 像素清晰。
- **天空**：浅色渐变背景 + `THREE.Fog`，远处方块融入天色。
- **光照**：方向光模拟太阳（黄色），环境光模拟天空（浅蓝），使得方块表面有柔和阴影；不启用实时阴影贴图以保持性能。
- **动作反馈**：破坏/放置方块时播放轻微的"方块弹出"缩放动画（1 → 0 → 1，持续 120ms）。
- **UI**：物品栏方块使用与世界相同的 canvas 贴图，形成风格一致；准星为半透明白色"+"。

## 4. 潜在依赖与注意事项

- **Three.js CDN 不可用风险**：同时配置一个备用 CDN 源（如 `jsdelivr`），若 unpkg 失败则切换。
- **浏览器安全策略**：`file://` 直接打开使用 ES modules 会被浏览器 CORS 限制。计划中所有脚本使用普通 `<script>`（非 module），并通过 `window.MC` 命名空间共享对象，确保**双击 `index.html` 即可运行**。
- **Pointer Lock API**：必须在用户点击事件后才能请求；实现"点击开始游戏"遮罩。
- **性能**：世界 64×64×32 ≈ 13 万方块，但大部分被覆盖不可见；通过"只渲染暴露在外的方块（邻居至少一个为空气）"减少 mesh 数量，避免卡顿。
- **移动端**：不做移动端触屏适配（MVP），仅桌面浏览器。
- **WebGL 不可用降级**：若 `WebGLRenderer` 初始化失败，显示"您的浏览器/设备不支持 WebGL"提示。

## 5. 风险处理

| 风险 | 影响 | 对策 |
|------|------|------|
| Three.js CDN 加载失败 | 游戏完全无法运行 | 1) 同时引用两个 CDN；2) 提供降级提示与手动刷新按钮 |
| 渲染网格过多导致 < 30fps | 游戏体验差 | 1) 只渲染暴露在外的方块；2) 用 `THREE.InstancedMesh` 每材质一实例；3) 限制可视半径（视距 ~24 格） |
| 碰撞/穿墙 bug | 玩家卡入方块或掉入世界 | 将移动按轴分步求解，落地判定稳定，出生点置于高度 +2 处 |
| 像素风贴图看起来模糊 | 美学不达标 | 所有纹理统一设置 `magFilter = minFilter = THREE.NearestFilter`，`generateMipmaps = false` |
| 玩家不知如何操作 | 上手门槛高 | 首次进入显示操作提示面板（WASD 移动、Space 跳、左键破坏、右键放置、1-9 切换方块） |

## 6. 实施后的成功验证标准

- 在 Chrome/Firefox 最新版本中**直接双击打开 `index.html` 即可运行**，无 404，无控制台红色错误。
- 进入游戏后可见：草地、泥土、石头、沙子、树木（木头+树叶）组成的起伏地形；远处有雾。
- 第一人称可以：WASD 移动、Space 跳跃、鼠标看四周、不会穿墙、会落地。
- 左键可破坏方块（方块消失），右键可放置方块（在目标方块的空邻格）。
- 数字键 1-9 可切换当前方块类型，物品栏高亮跟随切换。
- HUD 右上角显示玩家坐标与 FPS，准星始终位于屏幕中心。
- 在中等硬件上稳定 ≥ 30 FPS（推荐 60 FPS）。
