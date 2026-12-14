# 圣诞心愿树的画面与声音

[场景入口](../src/three/main.ts) 用 Three.js 和 WebGL 2 在浏览器里实时绘制雪景。松针、雪檐、村舍、灯笼与挂饰都从几何体生成。远山、星空、月亮、极光和雪花使用着色器。光晕、景深与暖色灯光由[镜头处理](../src/three/lens.ts)完成。场景截图只用于说明文档。

## 从晨光到星夜

[天光](../src/three/day.ts)和钟楼共用设备的当地时钟。小镇有自己的冬季日照曲线。[天空着色器](../src/three/sky.ts)沿视线采样分子和气溶胶的密度，估算瑞利散射和米氏散射。山谷薄雾、受光的积雪、云缘和枝头共用光照方向。静态场景的阴影在光源移动后更新，环绕树身时可以复用。

[分享海报](../src/poster.ts)在按下分享时记录拍摄时间，按当前视角将场景重绘到正方形相纸。树名、纸纹和本地生成的二维码在浏览器里合成。

## 从树枝到手心

[松树](../src/three/tree.ts) 在生成时记录真实枝干的位置。每个挂点从附近枝干伸出细枝，末端生出松针并绕上金环。[吊绳](../src/three/hanging.ts) 沿挂饰顶部的几何表面固定，糖果棒和拍立得分别挂在弯钩和夹子上。摆动围绕绳结发生，固定端留在树上。

[小挂件](../src/three/charms.ts)、[信封、相框和礼盒](../src/three/keepsake.ts) 在树上和手中共用模型。近景用[单独的 WebGL 画布](../src/three/focus.ts)进行旋转、翻页、开盒与照片展开。[飞行动画](../src/flight.ts) 在挂点的屏幕坐标和近景之间往返。启用减少动态效果时会跳过飞行。

挂饰密集时，[远景](../src/three/canopy.ts) 用同一批模型在显存里生成缩略图集。每件挂饰保留自己的空间坐标和 ID。相机拉近后按视野选择需要恢复完整模型的枝条。树上的照片由用户上传，分享预览图从当前镜头渲染。

## 字体与音乐

- 中文界面使用本地托管的 Noto Serif SC。页面先加载常用字子集，用户内容可以按需使用完整简体字库。见[字体授权](../public/fonts/noto-serif-sc-OFL.txt)。
- 留言、拍立得白边、挂件小卡和礼物赠言使用[小赖字体 Xiaolai Regular v3.126](https://github.com/lxgw/kose-font/releases/tag/v3.126)，遵循 [SIL Open Font License 1.1](../public/fonts/xiaolai-OFL.txt)。常用祝词、拉丁字母与标点共用一个约 132 KiB 的 WOFF2 文件，其他汉字按 Unicode 范围分成 14 份，浏览器只加载用到的部分。缺字时使用本机字体。在字体就绪后重新排版，把字画到纸面纹理上。
- 字体子集已随项目提交。如需重新生成，下载上述版本的 `Xiaolai-Regular.ttf`，安装 `fonttools[woff]`，在项目根目录运行 `python scripts/handwriting.py /path/to/Xiaolai-Regular.ttf`，再运行 `npm run format`。脚本会校验源文件并生成站内字体文件和[对应的 CSS](../src/handwriting.css)。
- 树形标志和控件线稿分别见 [页面中的 SVG](../index.html) 和 [icons.ts](../src/icons.ts)。
- [音乐盒](../src/music.ts) 中的旋律与泛音包络由项目直接编写，用 Web Audio 实时合成。
