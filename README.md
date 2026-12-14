# 八月的风 / AETHER

浏览器里的夏日青田。一段短路和一个正在听歌的人。这个分支是独立的 WebGL 2 试作，参照本仓库最早可玩的 [332d35a](https://github.com/lxy3312/august-wind-paddy/tree/332d35a013bc08f1c3aa6c2ad036593dda00940d)，不作为原版或 GitHub Pages 的发布替换。

## 本地运行

下载并完整解压这个分支，在含有 `index.html` 的目录启动本地服务器（显式给 `.mjs` 设置 JavaScript MIME 类型）：

```sh
python -c "import mimetypes,runpy; mimetypes.add_type('text/javascript','.mjs'); runpy.run_module('http.server',run_name='__main__')" 8000 --bind 127.0.0.1
```

Windows 可以把开头的 `python` 换成 `py`。在支持 WebGL 2 的桌面浏览器独立标签打开 [本机预览](http://127.0.0.1:8000/)。不需要安装 npm 依赖或访问 CDN；不要直接双击 HTML 文件。这是先推的试作检查点，合成后的浏览器验收仍在进行。


## 操作

- 进入前，点「近景」或按 C，镜头会沿着田里的一条短线推近。点「田埂」或按 V 可换到背后的农路。
- 点「进入稻田」或画面锁定鼠标。直接移动鼠标环顾，WASD 或方向键行走，按住 Shift 加快、按住 Q 俯身。单击吹起一阵风。
- Esc 释放鼠标，R 回到开场，M 切换环境声。漫游中不显示常驻界面。
- 触控布局：左下拖动行走，右侧拖动环顾，双指轻点退出。未做手机真机验收。

## 制作与来源

开场、近景、人物各方向和农路使用同一套三维场景，并非预渲染视频。稻株、稻梗、风标、白衫、耳机、播放器、田埂和天光由代码建模。环境声由 Web Audio 合成，部分节律及镜头关系沿用本仓库初版。

- `assets/headphones.png` 是初版原文件，逐字节保留，不作人物贴片。
- `assets/boy-sculpt.mjs` 的解剖基础来自 [MakeHuman CC0 资产](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.ASSETS.md)，经重新塑形、摆姿和顶点着色。详见文件头。人物的光照接触信息按组合网格烘焙在 `assets/contact.mjs`。
- Three.js 使用 [MIT 许可证](vendor/THREE-LICENSE.txt)，已随项目附带。
- 项目不含电影片段、电影音轨或地图影像。
