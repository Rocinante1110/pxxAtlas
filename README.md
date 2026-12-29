<p align="center"><img src="docs/media/atlas-mark.svg" width="76" height="76" alt=""></p>

<h1 align="center">pxxAtlas · 拼西西新疆之旅</h1>

<p align="center">一本随滚动展开的新疆影像游记<br>八天 · 七章 · 从伊犁河谷到博斯腾湖</p>

<p align="center"><a href="https://pxx-travel.vercel.app/"><strong>打开三维游记 ↗</strong></a>　·　<a href="https://pxx-travel.vercel.app/?flat">二维地图</a>　·　<a href="#本地运行">本地运行</a></p>

<p align="center">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&amp;logoColor=white">
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-244b46?logo=threedotjs&amp;logoColor=white">
  <a href="https://pxx-travel.vercel.app/"><img alt="在线游记 · Vercel" src="https://img.shields.io/badge/Vercel-在线游记-244b46?logo=vercel"></a>
</p>

[![赛里木湖实机画面：左侧湖边跃起的合影，右侧雪山、湖岸与环湖公路](docs/media/sayram.jpg)](https://pxx-travel.vercel.app/#photo-sayram-jump)

*赛里木湖 · 左侧是湖边跃起的瞬间，右侧是沿岸展开的三维旅程。*

## 沿路线阅读

2026 年 6 月 13—20 日，从伊宁出发，经伊犁河谷驶向南疆，最后在博斯腾湖合影。可以从头阅读，也可以直接进入其中一幕。

| 章节 | 打开后可以看到 |
| --- | --- |
| [赛里木湖](https://pxx-travel.vercel.app/#photo-sayram-jump) | 湖边跃起的合影与三维湖岸同屏，远处是雪峰。 |
| [夏塔](https://pxx-travel.vercel.app/#photo-P083) | 视线沿碎石河床穿过林缘，抵达冰川下的休息点。 |
| [库尔德宁](https://pxx-travel.vercel.app/#photo-P032) | 从溪水里的倒木出发，随照片进入林间马队。 |

滚动控制行程进度，拖动三维背景可以环顾四周，双击恢复默认视角。

## 本地运行

使用 Node.js 24 和 npm。

```bash
git clone https://github.com/Rocinante1110/pxxAtlas.git
cd pxxAtlas
npm ci
npm run dev
```

打开终端显示的本地地址。用 `npm test` 运行测试，`npm run lint` 检查代码，`npm run build` 构建生产版本，再用 `npm run preview` 预览。

## 实现与内容

- **阅读与地图**使用 TypeScript、Three.js 和 D3 Geo。照片、路线进度与相机共用同一段行程。[技术架构](ARCHITECTURE.md)
- **近景模型**由 Blender 脚本导出为 GLB，供浏览器按景点加载。[模型与导出说明](scripts/blender/README.md)
- **游记内容**收录在[章节数据](public/data/journey.json)。编辑文字时参照[文案填写稿](文案填写稿.md)，景点设计见[项目总览](PROJECT.md)。

## 部署

在线版本部署在 [Vercel](https://pxx-travel.vercel.app/)。使用 Vite 静态构建，安装命令为 `npm ci`，构建命令为 `npm run build`，输出目录为 `dist/`。仓库也提供 [GitHub Pages 工作流](.github/workflows/pages.yml)，构建时按仓库名称设置子路径。

## 数据与素材致谢

- 地图数据：[OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，遵循 ODbL；区域水系使用 [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) 公有领域数据。
- 地形数据：Mapzen Terrain Tiles，来源包含 USGS 与 NOAA，详见 [地形数据署名](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)。
- 三维渲染使用 [Three.js](public/licenses/three-LICENSE.txt)。
- 字体：霞鹜文楷，随项目保留 [字体许可](public/licenses/LXGW-WenKai-OFL.txt) 与 [Webfont 包许可](public/licenses/lxgw-wenkai-webfont-MIT.txt)。

照片与游记是个人旅行记录，章节插画用于视觉表达。仓库未提供统一开源许可证；第三方数据与字体分别遵循各自许可。
