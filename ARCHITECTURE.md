# 技术架构

[运行与部署](README.md) · [产品、分镜与验收](PROJECT.md) · [资产导出](scripts/blender/README.md)

## 从照片到画面

1. [正文数据](public/data/journey.json) 提供章节、照片、图注、位置依据与地图分站。照片 ID 同时供网页锚点和近景调度使用。调整 ID 时检查深链接、分镜区间和测试。
2. [main.ts](src/main.ts) 组织页面，测量阅读区间。[journey.ts](src/journey.ts) 将阅读位置换算为章节、照片局部进度和路线进度。[story.ts](src/story.ts) 与 [motion.ts](src/motion.ts) 负责阅读与运动逻辑。
3. [map.ts](src/map.ts) 维护二维 SVG 地图，[map-memories.ts](src/map-memories.ts) 处理旅行记忆。[route-overview.ts](src/route-overview.ts) 管理路线回看，[lightbox.ts](src/lightbox.ts) 管理照片放大。
4. [world.ts](src/world.ts) 根据可见范围按需加载三维模块，传入照片位置与路线进度。加载时先显示配套的沙盘首帧，首次绘制后交给实时画布。三维行车由 `driveProgress` 按分站阅读区间连续插值，再由沙盘按路段弧长定位，二维回退单独使用 `stageProgress`。缺少 WebGL2、减少动态、加载失败或使用 `?flat` 时保留二维阅读。
5. [style.css](src/style.css) 控制图文叠放、遮罩和移动端构图。地图拖拽由 [observe.js](world/observe.js) 处理，观察角度独立于旅行进度。

## 三维模块

| 入口 | 职责 |
| --- | --- |
| [index.js](world/index.js) | 沙盘、路线、地名、车辆与近景切换，按需准备并释放场景 |
| [sandtable.js](world/sandtable.js) | 沙盘地貌着色和实例化树冠，配合 relief.bin 高程与 relief.webp 水体掩膜 |
| [sections.js](world/sections.js) | 照片 ID 到近景区间的唯一映射，首尾缺失时跳过，重叠区间在交点分开 |
| [landscape.js](world/landscape.js) | 按局部进度定位车辆、骑手、观察焦点与相机，处理手机取景 |
| [grove.js](world/grove.js) | 组装地形、道路、河流、植被和光源 |
| [environment.js](world/environment.js) | 预过滤环境光、主光与半球光 |
| [postprocessing.js](world/postprocessing.js) | 线性渲染、深度雾、低分辨率泛光、色调映射与显示转换 |
| [assets.js](world/assets.js) | 按需加载 GLB，复用网络响应，模型实例归场景管理 |
| [habitat.js](world/habitat.js) | 高精度实例按场景异步替换，采样地表三角面，生成接触遮蔽场；加载失败时保留原网格 |

### 按对象定位

- 天空与远山见 `world/air.js`、`peaks.js`。五处雪山由 `scripts/blender/export_snow.py` 生成，`habitat.js` 按景点异步接入。保留程序化远脊作为背景和加载回退，赛里木湖峰群就绪后刷新一次倒影。库尔德宁的 `windfall.js` 生成倒木网格和溪面接触范围，供 `grove.js` 与 `groundcover.js` 绘制水影和泡沫。地表与植被见 `groundcover.js`、`habitat.js`、`conifers.js`、`flax.js`。
- 水面与湖湾见 `lakes.js`、`inlet.js`。赛里木湖离场天气见 `departure.js`，特克斯湖见 `tekes.js`，喀拉峻见 `kalajun.js`，独库见 `pass.js`。
- 车辆见 `graphite.js`，骑手和马匹见 `saddle.js`。区分程序化模型和实际加载的 GLB，以资产注册表为准。
- Three.js 使用仓库内的 `world/three.js`，升级时同步核对 `world/addons/`、着色器插入点及第三方许可。

## 修改与排查

- 新增近景时先确认真实照片边界，再修改区间表、场景构造、观察范围和镜头。检查首尾帧、直接访问、倒滚，以及离场后是否释放几何、纹理和阴影资源。
- 地图位置异常时区分地图分站、照片阅读进度和相机焦点。不要用镜头偏移修正数据错误。
- 仅三维有问题时，用相同照片锚点对照二维模式。检查控制台、资源路径、WebGL 支持和着色器编译。子目录部署同时检查 base 与资源 URL。
- 性能排查区分场景首次加载、滚动绘制和静止更新。优先检查像素比、实例数量、阴影贴图、反射和后处理。浏览器模拟不能替代真机内存、发热和触控测试。
- 验证命令见 README。章节区间测试见 [scenes.test.js](tests/scenes.test.js)，阅读进度测试见 [journey.test.ts](src/journey.test.ts)。重点回归喀拉峻、特克斯湖、库尔德宁和独库之间的往返。
