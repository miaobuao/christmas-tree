# 圣诞心愿树 · 画面与素材

经典版的美术素材使用内置 imagegen 生成。当前使用文末的[灯带底图](#仅留灯带与顶星)，最初的构图保留在文档目录中。场景是固定镜位的横、竖两幅图，图中没有页面文字或交互控件。信封和礼盒分格导出，保留挂饰透明度，项目用 WebP 本地加载。树枝挂点写在 [场景代码](../src/scene.ts) 中，横版以 1672 × 941、竖版以 941 × 1672 为基准。应用会从当前构图提取暖色高光来定位灯泡。

3D 版用 [Three.js 场景代码](../src/three/main.ts) 生成几何体、光照、天空和粒子，页面不引用本节的美术文件。两版的照片均读取同一条用户上传记录。12 种小挂件共用[建模代码](../src/three/charms.ts)。3D 版在浏览器里即时渲染，经典版用 `npm run miniatures` 预先生成[透明缩略图](../public/miniatures)。

经典版桌面和手机使用不同的取景。切换断点时，需要同步更改 [页面](../index.html)、[样式](../src/classic.css) 和 [媒体查询](../src/dom.ts)。

## 字体与音乐

- 英文题字选用 Great Vibes，中文页面文字选用 Noto Serif SC。通过 Fontsource 获取，在站内托管。界面用常用字子集，用户自定义内容可使用完整简体字库。授权文件为 [Great Vibes](../public/fonts/great-vibes-OFL.txt)、[Noto Serif SC](../public/fonts/noto-serif-sc-OFL.txt)。
- 留言、拍立得白边、挂件小卡和礼物赠言使用[小赖字体 Xiaolai Regular v3.126](https://github.com/lxgw/kose-font/releases/tag/v3.126)，遵循 [SIL Open Font License 1.1](../public/fonts/xiaolai-OFL.txt)。常用祝词、拉丁字母与标点共用一个约 132 KiB 的 WOFF2 文件，其他汉字按 Unicode 范围分成 14 份，浏览器只加载用到的部分。缺字时使用本机字体。3D 版在字体就绪后重新排版，把字画到纸面纹理上。
- 字体子集已随项目提交。如需重新生成，下载上述版本的 `Xiaolai-Regular.ttf`，安装 `fonttools[woff]`，在项目根目录运行 `python scripts/handwriting.py /path/to/Xiaolai-Regular.ttf`，再运行 `npm run format`。脚本会校验源文件并生成站内字体文件和[对应的 CSS](../src/handwriting.css)。
- 树形标志和控件线稿分别见 [tree.svg](../public/tree.svg) 和 [icons.ts](../src/icons.ts)。
- [音乐盒](../src/music.ts) 中的旋律与泛音包络由项目直接编写，用 Web Audio 实时合成。

## 生成提示词

### 横版雪夜

[noel.webp](source/noel.webp)

```text
Use case: photorealistic-natural
Asset type: Cinematic widescreen establishing shot for an immersive interactive Christmas experience, a single full-bleed photograph, landscape 16:9, 3840x2160.
Create a breathtaking, almost impossibly beautiful Christmas Eve in a secluded snowy Alpine fairy tale village, with ONE magnificent, utterly photoreal decorated Christmas fir tree as the central subject. Symmetrical straight-on wide shot from low human eye height. See the COMPLETE tree centered exactly at x=50%, golden star at y=11% of the frame, its broad boughs spread to about 40% of the whole frame width, bottom boughs at y=80%. The tree must be HEROIC and close, have a gorgeous perfect yet organic tall triangle silhouette and be seen in full with some sky above the star. Tiers of fresh dark evergreen branches weighted with softly clumped natural white snow, glittering with HUNDREDS of tiny warm white glowing fairy lights garlanded in gently arcing swags, glints on glossy ruby red, antique gold and champagne mercury glass ball ornaments in varied sizes and a few rich crimson velvet bows. On the tip a single dazzling bright, delicate dimensional warm golden five pointed Christmas star emitting a radiating optical starburst through the mist. At its base, on softly undulating powder snow: a collection of luxurious real red, gold, and deep green wrapped Christmas presents tied with silk ribbons, old glowing brass candle lanterns casting pools of light onto the blue snow. A little open blue snow foreground bottom center.
The exquisitely detailed environment is just as important. Gorgeous deep midnight sapphire blue sky filling much of the upper half, scattered tiny stars, a slim luminous real crescent moon high to the right at x=77% y=21%, subtle blue atmospheric wisps of cloud, silhouettes of snowy jagged alpine peaks fading into luminous blue mist in the distance. On the far left and far right magical clusters of quaint European wooden chalets with steep steep snow laden roofs and softly glowing honey windowpanes, warm string lights along their gables, snow covered pine trees, a distant slender romantic church clocktower spire on the right. Beautiful depth. Village occupies the LOWER third, trees and rooftops at the edges frame the distant valley, they stay smaller and secondary. An ornate lit vintage street lamp at the near left edge. A sparse gentle fall of snow glinting in light. Absolutely quiet with no people. Fairytale realism, richly dark blue shadows contrasting radiant warm golden candle light, deep dimensional blacks, sparkling, high-end live-action holiday film still, world-class art direction, volumetric lighting, natural slight lens halation and bloom, magical realism, soft distance, crisp tactile foreground details, intricate photographic textures. Like seeing real Christmas magic through a cinema lens.
NO lettering, NO text or graphic design, no UI, no watermark, no frame. No people, no cartoon, no stylization, no illustration, no oversaturated HDR, no artificial perfect spirals.
```

### 竖版雪夜

[noel-portrait.webp](source/noel-portrait.webp)

输入参考为横版雪夜图。

```text
Use case: precise-object-edit
Produce a new portrait phone wallpaper composition, 9:16 VERTICAL portrait. This is the mobile version of this exact cinematic Christmas image. Same magical realistic film still quality, keep same lights and decorations on the snowy tree. Reframe vertically with considerably MORE negative space of dark, starry blue night sky at the TOP. Center the Christmas tree. CRITICAL: The very tip of the golden star of the Christmas tree should start one quarter DOWN the whole image at y=25% of height, and the gifts under the tree should appear at y=80% of height. The ENTIRE tree needs to be visible. The full tree spans about 80 percent of width. See the entire warm golden five pointed star and its beautiful starburst. Small delicately luminous crescent moon in the upper right at y=17%. Include the gabled wooden chalets and little glowing windows, church tower and distant mountains near the sides behind the tree. The top quarter above the star is all midnight navy blue sky with sparse tiny stars, falling snow. Let a little fir branch enter at the top left corner. The bottom fifth is mostly open fairly dark snowy foreground with a warm pool of light near the gifts. Slightly dreamy halation on the lights. Photographic textures, sparkling. No graphics, no text, no people.
```

### 透明挂饰

[letter.webp](../public/art/letter.webp) · [wish.webp](../public/art/wish.webp) · [ruby.webp](../public/art/ruby.webp) · [champagne.webp](../public/art/champagne.webp)

```text
Use case: product-mockup
Make a clean sprite sheet for an interactive Christmas tree. A square image divided into four invisible equal-sized quadrants. Four completely isolated, individual, photorealistic objects on actual transparent alpha. One object per quadrant. EMPTY GUTTERS, nothing touching, no overlap. The four objects should be as large as can fit within their quadrant WITH generous empty padding all around. All upright, straight, front-facing, no tilt. No text. Rich tactile physical material detail as if high end product photography in cozy glowing Christmas tree lights, elegant, hints of cool midnight blue rim light from above and warm golden light from below, high contrast.
TOP LEFT ONLY: a single closed horizontal cream ivory paper letter envelope with a V-shaped flap, VISIBLE ruby red wax seal embossed with a gold snowflake, delicate fine gold foil border, tiny sprig of holly under the wax seal. 
TOP RIGHT ONLY: One small square gift box, wrapped in rich luxurious RED velvet paper, elaborate dimensional shining metallic gold satin ribbon in a cross around it with gorgeous oversized loops of gold bow on top. Seen slightly from above, at a slight 3/4 angle, dimensional.
BOTTOM LEFT ONLY: a single closed horizontal ivory champagne paper envelope with a triangular flap and ruby red wax seal with gold star imprint, exquisite thin gold edge detail.
BOTTOM RIGHT ONLY: one small square gift wrapped in shiny champagne GOLD paper with a rich dark red crimson velvet ribbon bow on top, luxurious oversized red bow, seen slightly from above, at slight 3/4 angle.
The envelopes are wider than they are tall. NO background, no floor, no shadows outside the objects, no writing, no people, no scenery or other objects, no labels, no strings, no circles, no graphic elements. The objects must all be complete.
```
## 仅留灯带与顶星

使用内置 imagegen 分别编辑上述两张底图，去掉无内容的球饰、蝴蝶结和地面礼物，保留雪、星光和灯笼。原图保存在本目录的 source 中，不随站点发布。可阅读的挂件由代码在用户提交后添加。

### [横屏灯带版](../public/art/noel-lights.webp)

```text
Use case: precise-object-edit
Edit target: the attached landscape 16:9 winter village plate. Return a single full-bleed wide landscape 16:9 image at identical framing, no text.
Remove ALL Christmas ornaments from the fir tree except the radiant five-point star at its top and the numerous delicate warm-white fairy light strands looping along the boughs. Remove every hanging spherical ball, bauble, bell, bow, red ribbon, garland of beads, red decoration, and other large ornaments. Seamlessly replace each with richly detailed dark emerald fir needles and white snow on branches. The only decorations on the tree are the thin draped strings of hundreds of tiny golden pinpoint lights, and the star. The lights still glow beautifully, preserve their cinematic warmth and lovely arcs. Make clean shadowed spaces for users to hang decorations in later.
At the foot of the tree remove all wrapped gift boxes and bows. Keep the brass lanterns glowing in a few little pools of amber on undisturbed soft snowdrifts beneath the lowest branches. No colored objects on the snow.
Preserve the magical photoreal night mood, high-end lens depth, fine textures and warm glow. Keep exact tree shape, scale and location, the star centered at 50% width, 11.3% height, tree base at 81% height. Do not crop, zoom, pan, or move the tree. Keep the entire sky, crescent moon, village chalets, clock tower, lamppost and mountains unchanged. No people, letters, logos, watermarks or UI.
```

### [竖屏灯带版](../public/art/noel-lights-portrait.webp)

```text
Use case: precise-object-edit
Edit target: the attached portrait 9:16 winter village plate. Return a single full-bleed vertical portrait 9:16 image at identical framing, no text.
Remove ALL Christmas ornaments from the fir tree except the radiant five-point star at its top and the numerous delicate warm-white fairy light strands looping along the boughs. Remove every hanging spherical ball, bauble, bell, bow, red ribbon, garland of beads, red decoration, and other large ornaments. Seamlessly replace each with richly detailed dark emerald fir needles and white snow on branches. The only decorations on the tree are the thin draped strings of hundreds of tiny golden pinpoint lights, and the star. The lights still glow beautifully, preserve their cinematic warmth and lovely arcs. Make clean shadowed spaces for users to hang decorations in later.
At the foot of the tree remove all wrapped gift boxes and bows. Keep the brass lanterns glowing in a few little pools of amber on undisturbed soft snowdrifts beneath the lowest branches. No colored objects on the snow.
Preserve the magical photoreal night mood, high-end lens depth, fine textures and warm glow. Keep exact tree shape, scale and location, the star centered at 50% width, 30.6% height, tree base at 76% height. Do not crop, zoom, pan, or move the tree. Keep the entire sky, crescent moon, village chalets, clock tower, lamppost and mountains unchanged. No people, letters, logos, watermarks or UI.
```
