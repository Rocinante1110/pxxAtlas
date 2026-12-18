# 新疆 · 一路所见

**一段从伊犁河谷走向南疆的自驾旅行，一本随地图展开的影像游记。**

2026 年 6 月 13—20 日，我们从伊宁出发，走过湖岸、雪山、草原和森林，沿独库公路一路向南，最后在博斯腾湖留下合照。这个网站把沿途的照片、游记和小插曲串在一起：向下滚动，风景展开，地图也随阅读前行。

## 从哪里开始

- 查看设计、景点进度、素材依据和待办 → [项目总览](PROJECT.md)
- 修改游记 → [文案填写稿](文案填写稿.md)。填写后核对并同步到 [网站数据](public/data/journey.json)，不会自动发布。
- 维护代码 → [技术架构](ARCHITECTURE.md) · [AI 开发指引](AGENTS.md) · [Blender 资产说明](scripts/blender/README.md)

滚动浏览照片，拖动三维背景观察，双击恢复视角。地址末尾加 `?flat` 可对照二维地图。

## 本地运行

使用 **Node.js 24** 和 npm。访问私有仓库需要相应的 GitHub 权限。

```bash
git clone https://github.com/stu-sky/xinjiang-travel.git
cd xinjiang-travel
npm ci
npm run dev
```

启动后，在浏览器打开终端显示的地址，默认是 `http://127.0.0.1:5173/`。

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动本地开发服务 |
| `npm run build` | 检查 TypeScript 并生成生产文件 |
| `npm run preview` | 本地预览生产构建，需先执行 build |
| `npm test` | 运行测试 |
| `npm run lint` | 检查代码规范 |

## 静态部署

网站使用 TypeScript、Vite、Three.js 和 D3 Geo，无需数据库。公开发布前检查构建目录，排除原图、素材核对清单、私人路径和不应公开的定位信息。

- **GitHub Pages** 已有[部署工作流](.github/workflows/pages.yml)。推送到 main 或手动触发后，工作流以 `npm run build -- --base=/xinjiang-travel/` 构建。部署是否成功以 Actions 和实际站点为准。
- **EdgeOne Pages** 可从[控制台](https://console.cloud.tencent.com/edgeone/pages)导入 GitHub 仓库，只授权所需项目。按下表设置根路径部署。构建成功后按控制台提示配置域名、DNS 与 HTTPS，再从手机网络实测图片、路线和页面刷新。

| 配置 | 值 |
| --- | --- |
| Node.js | `24` |
| 安装命令 | `npm ci` |
| 构建命令 | `npm run build` |
| 输出目录 | `dist` |
| 生产分支 | `main` |

部署到子目录时请同步调整 Vite 的 base。开发用的独立预览页不作为正式主页。

## 数据与素材致谢

- 地图数据：[OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，遵循 ODbL；区域水系使用 [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) 公有领域数据。
- 地形数据：Mapzen Terrain Tiles，来源包含 USGS 与 NOAA，详见 [地形数据署名](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)。
- 三维渲染使用 [Three.js](public/licenses/three-LICENSE.txt)。
- 字体：霞鹜文楷，随项目保留 [字体许可](public/licenses/LXGW-WenKai-OFL.txt) 与 [Webfont 包许可](public/licenses/lxgw-wenkai-webfont-MIT.txt)。

照片与游记是个人旅行记录，章节插画用于视觉表达。仓库未提供统一开源许可证；第三方数据与字体分别遵循各自许可。
