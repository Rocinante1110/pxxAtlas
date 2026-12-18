# 近景 GLB 资产

在仓库根目录运行以下命令可重新生成岩石、夏塔峰群和植被资产。已在 Blender 5.3.0（内置 Python 3.13）验证。浏览网页仅需仓库中的 GLB 文件。

```powershell
& 'D:\Blender\blender-5.3.0-windows-x64\blender.exe' -b --factory-startup --python-exit-code 1 --python scripts/blender/export_shingle.py
& 'D:\Blender\blender-5.3.0-windows-x64\blender.exe' -b --factory-startup --python-exit-code 1 --python scripts/blender/export_alpine.py
npm.cmd run dev -- --port 5186 --strictPort
```

若 Vite 已运行，直接打开 [赛里木湖预览](http://127.0.0.1:5186/lens-demo/sayram.html)。进度条 20%、45%、67%、84% 分别查看公路、花坡、湖岸和云杉。拖动观察，双击复位。预览与相册共用近景渲染器，竖屏预览使用完整画幅。正式相册从 [赛里木湖](http://127.0.0.1:5186/#photo-sayram-jump) 进入。

## 加载约定

- 以米为单位，导出单文件 GLB，使用 glTF 默认 Y 向上。几何体应用变换后再做实例化。首批不依赖外部纹理、Draco 或 Meshopt 解码器。
- 在 `world/assets.js` 登记 `public/models/` 下的相对路径。车辆的 `traveller` 槽位保留给后续工作。
- `terrain/xiata.glb` 是依据旅行照片构图制作的艺术化主峰，运行时与背景山脊共用雪线和岩层材质，不代表实测高程。
- `vegetation/alpine.glb` 包含三种雪岭云杉和两种灌木。枝叶 UV 对应 `world/conifers.js` 的针叶纹理。近景按实例替换，中远景保持低面数。
- `rocks/sayram-shingle.glb` 包含四组岩石，0–3 是近景，4–7 是对应的简化网格。岩石与树木按地表三角面采样，投影遮蔽强度和实例预算见 `world/habitat.js`。
- GLTFLoader 仅按需导入，与本地 Three.js 均来自 three@0.160.0。插件源码在 `world/addons/`，许可证在 `public/licenses/three-LICENSE.txt`。
- `loadModel` 复用网络响应字节，每个场景单独解析和释放 GPU 资源。加载失败时保留程序化湖岸。预览页可在浏览器控制台查看 `document.body.dataset.rocks`，成功时为 `loaded`。
- 渲染微调集中在 `world/environment.js` 和 `world/postprocessing.js`。不支持浮点颜色附件时采用直接渲染。
