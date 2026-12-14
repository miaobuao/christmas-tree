# 圣诞心愿树 · 画面与素材

四组美术素材使用内置 imagegen 生成。场景是固定镜位的横、竖两幅图，图中没有页面文字或交互控件。挂饰和示例相片分格导出，保留挂饰透明度，项目用 WebP 本地加载。树枝挂点写在 [场景代码](../src/scene.ts) 中，横版以 1672 × 941、竖版以 941 × 1672 为基准。应用会从当前构图提取暖色高光来定位灯泡。

桌面和手机使用不同的取景。切换断点时，需要同步更改 [页面](../index.html)、[样式](../src/style.css) 和 [媒体查询](../src/dom.ts)。

## 字体与音乐

- 英文题字选用 Great Vibes，中文页面文字选用 Noto Serif SC。通过 Fontsource 获取，在站内托管。界面用常用字子集，用户自定义内容可使用完整简体字库。授权文件为 [Great Vibes](../public/fonts/great-vibes-OFL.txt)、[Noto Serif SC](../public/fonts/noto-serif-sc-OFL.txt)。
- 树形标志和控件线稿分别见 [tree.svg](../public/tree.svg) 和 [icons.ts](../src/icons.ts)。
- [音乐盒](../src/music.ts) 中的旋律与泛音包络由项目直接编写，用 Web Audio 实时合成。

## 生成提示词

### 横版雪夜

[noel.webp](../public/art/noel.webp)

```text
Use case: photorealistic-natural
Asset type: Cinematic widescreen establishing shot for an immersive interactive Christmas experience, a single full-bleed photograph, landscape 16:9, 3840x2160.
Create a breathtaking, almost impossibly beautiful Christmas Eve in a secluded snowy Alpine fairy tale village, with ONE magnificent, utterly photoreal decorated Christmas fir tree as the central subject. Symmetrical straight-on wide shot from low human eye height. See the COMPLETE tree centered exactly at x=50%, golden star at y=11% of the frame, its broad boughs spread to about 40% of the whole frame width, bottom boughs at y=80%. The tree must be HEROIC and close, have a gorgeous perfect yet organic tall triangle silhouette and be seen in full with some sky above the star. Tiers of fresh dark evergreen branches weighted with softly clumped natural white snow, glittering with HUNDREDS of tiny warm white glowing fairy lights garlanded in gently arcing swags, glints on glossy ruby red, antique gold and champagne mercury glass ball ornaments in varied sizes and a few rich crimson velvet bows. On the tip a single dazzling bright, delicate dimensional warm golden five pointed Christmas star emitting a radiating optical starburst through the mist. At its base, on softly undulating powder snow: a collection of luxurious real red, gold, and deep green wrapped Christmas presents tied with silk ribbons, old glowing brass candle lanterns casting pools of light onto the blue snow. A little open blue snow foreground bottom center.
The exquisitely detailed environment is just as important. Gorgeous deep midnight sapphire blue sky filling much of the upper half, scattered tiny stars, a slim luminous real crescent moon high to the right at x=77% y=21%, subtle blue atmospheric wisps of cloud, silhouettes of snowy jagged alpine peaks fading into luminous blue mist in the distance. On the far left and far right magical clusters of quaint European wooden chalets with steep steep snow laden roofs and softly glowing honey windowpanes, warm string lights along their gables, snow covered pine trees, a distant slender romantic church clocktower spire on the right. Beautiful depth. Village occupies the LOWER third, trees and rooftops at the edges frame the distant valley, they stay smaller and secondary. An ornate lit vintage street lamp at the near left edge. A sparse gentle fall of snow glinting in light. Absolutely quiet with no people. Fairytale realism, richly dark blue shadows contrasting radiant warm golden candle light, deep dimensional blacks, sparkling, high-end live-action holiday film still, world-class art direction, volumetric lighting, natural slight lens halation and bloom, magical realism, soft distance, crisp tactile foreground details, intricate photographic textures. Like seeing real Christmas magic through a cinema lens.
NO lettering, NO text or graphic design, no UI, no watermark, no frame. No people, no cartoon, no stylization, no illustration, no oversaturated HDR, no artificial perfect spirals.
```

### 竖版雪夜

[noel-portrait.webp](../public/art/noel-portrait.webp)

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

### 示例相片

[cookie.webp](../public/art/cookie.webp) · [cottage.webp](../public/art/cottage.webp) · [snowman.webp](../public/art/snowman.webp)

只使用了前三张相片。

```text
Use case: photorealistic-natural
Asset type: A square sheet consisting of FOUR different exquisite, joyful Christmas photographs in a precise 2 by 2 grid, with NO margins and NO gutters, full bleed touching at the edges. All four square photographs exactly the same size. Real photography taken on an analog 50mm lens, nostalgic cozy warm glowing memories to put in a photo album, Christmas in the Alps. Warm fairy light bokeh, gorgeous texture. Top left: An adorable fluffy golden retriever puppy in a red Santa hat, looking at us with a happy face in the snow, Christmas tree lights bokeh in background. Top right: A little snow covered wooden chalet at dusk with windows glowing orange, Christmas lights and a little puff of smoke, snow pines and gorgeous purple pink sunset sky. Bottom left: A little snowman outdoors in a red scarf, black top hat and carrot nose, falling snow and warmly lit winter village in the background. Bottom right: close up of a red enamel mug full of cocoa, marshmallows and a striped candy cane on a wooden cottage table by the window with christmas bokeh lights, pine cones and cookies. No borders, no film frames, no text, no people.
```
