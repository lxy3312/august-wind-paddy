# 八月的风 · 2001

八月，14:30。戴上耳机，穿过青田，或留在原地听风。

## 运行

将源码包完整解压，在其根目录运行 `python -m http.server 8000 --bind 127.0.0.1`，在浏览器打开 `http://127.0.0.1:8000/`。源码版无运行时安装依赖，不向 CDN 加载资源。另有 `August-Wind-Offline.html`：下载后用浏览器打开单文件，无需服务器或联网。

浏览器支持 WebGL 2 时加载 Three.js 版；否则启动保留摄影质感、同样可漫游的 Canvas 2D 兼容版。手机和平板可在左下区域按住滑动行走、在其余画面滑动环顾。Chrome、Edge 和 Safari 的全屏能力因设备而异，无法全屏时可用纯画面。声音从点击蝉鸣按钮后才开始。

| 操作 | 控制 |
| --- | --- |
| 环顾 / 吹起一阵风 | 拖动 / 点击或轻触画面 |
| 行走 | WASD 或方向键；触屏摇杆 |
| 漫步 | 空格 |
| 近景 / 远景 | C |
| 电影运镜 | P；约 50 秒，任何拖动或手动移动可接管 |
| 午后 / 傍晚 | T |
| 蝉鸣 / 风声 | M |
| 田埂 / 青田 | V |
| 全屏 / 纯画面 | F / H；纯画面下可点击画面或按 H 唤回 |
| 回到起点 / 指南 | R / ? |

## 渲染和素材

- `assets/headphones.png`：原始 1774×887 四向透明图集，逐字节保留，未重绘或降采样。SHA‑256：`7c20ea68b077879c4ce2c2eb787cfb170d94e483ae8db3cef3d44cb5befc5dff`。
- `assets/sky.webp`：为本项目新制作的原创天空和远丘图像。现场只用原创合成环境声音，不用电影素材、原声或第三方录音。
- `js/main3d.js`：镜头、移动、输入、画质调节与可见性调度；`js/world3d.js`：分层 GPU 稻株、风阵、旗、田埂、电塔和天空；`js/portrait3d.js`：图集配准、角度迟滞、光线与投影。Three.js r180 的 MIT 许可随附于 `js/vendor/THREE-LICENSE.txt`。
- `js/world.js`、`js/film.js`、`js/scene.js`：原渲染器和升版后的 Canvas 兼容路径。两套路径共用 UI、资源和 `js/audio.js` 的立体声夏日环境。

### 重新制作离线单页

在项目根目录运行：

```sh
npx --yes esbuild@0.25.12 js/main3d.js --bundle --minify --legal-comments=inline --format=iife --outfile=august-inline.js
python scripts/offline.py august-inline.js August-Wind-Offline.html
```

## 验证口径

云端 Chrome 实拍来自 Canvas 兼容版（WebGL 2 在该浏览器中被禁用）。桌面画面实拍 1363×936，手机画面实拍来自 390×844 浏览器视口，不是实体手机。WebGL 核心在 Mesa OpenGL ES 3.2 上使用项目原始网格、纹理、着色器和相机参数离屏渲染；对应静帧单独标注，不能当作浏览器实拍。未实测 Windows 电脑或实体手机的 GPU 性能。
