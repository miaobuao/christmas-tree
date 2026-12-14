# 圣诞心愿树 · The Wishing Tree

[在线打开经典版](https://christmas.yangqiuyi.com/) · [在线打开 3D 版](https://christmas.yangqiuyi.com/3d/)

和朋友共用一棵圣诞树。把一封手写祝福、一张照片，或一场专属的极光、烟花和流星雨挂在枝头。点击树顶星星也能看流星雨。

同一个 Worker 提供两个前端。两版共用一棵树、同一份照片和心愿簿。新部署的树从 0 条心愿开始，页面只显示用户实际发布的内容。右上角可随时切换版本。

| 经典版 `/` | 3D 版 `/3d/` |
| --- | --- |
| ![经典版](docs/views/winter.webp) | ![3D 版](docs/views/model.webp) |
| [经典版竖屏](docs/views/pocket.webp) | [3D 版竖屏](docs/views/model-pocket.webp) |

[画面、字体与音乐](docs/art-direction.md)

## 本地运行

使用 Node.js 22.19 及以上版本，建议使用 24 LTS。项目使用 npm 锁定依赖版本。

```sh
npm ci
npm run dev
```

打开终端显示的本机地址，通常是 `http://localhost:8787/` 和 `http://localhost:8787/3d/`。也可以用 `npm run dev -- --port 8791` 指定端口。本地开发不需要 Cloudflare 账户。Wrangler 启动前会自动构建前端，数据在项目的 `.wrangler/state` 下，重启服务后保留。直接打开 HTML 文件无法使用后端。

### 玩法

- 空树上只有灯带和顶星。枝头每一件挂饰都来自一条真实心愿。点击它，挂饰会从原来的枝头飞到眼前。点空白处、关闭按钮或按 Esc 让它飞回去。系统选择减少动态效果时直接显示内容。
- 可以直接点飞近的礼盒，也可以按「拆开礼物」。展开的卡片显示赠言，夜空会播放可重看的动画。
- 从底部选择「写留言」「挂照片」「送礼物」。经典版和 3D 版正面都展示最近的 24 件挂饰。3D 版绕到背面还能看到之前的 24 件，共 48 件。在两个版本的「心愿簿」中都可以按类别翻阅全部心愿。
- 留言和照片各有 16 种挂法。留言默认用信封，照片默认用拍立得。琉璃球、金星和雪花会露出小信封或圆形照片。还可以把内容藏进糖果棒、姜饼人、麋鹿、圣诞老人、圣诞帽、圣诞袜、铃铛、雪人、手套、花环、小鼓或木马里，打开挂件才会看到。
- 可以在「挂照片」中填写留言，也可以在「写留言」时点「添加照片」。图文归入心愿簿的「照片」。拍立得把手写留言留在相纸的白边上。点开可读分行原文，再点照片可查看未裁切的大图。
- 3D 版的信封会翻开，带字的信纸会从袋口升起。拖动可以从侧面看信纸、照片、挂饰和礼盒，松手后会回正。长留言可以用纸张下方的箭头翻页。
- 用滚轮、双指或加减按钮缩放。经典版放大后可拖动画面。3D 版左右拖动绕树，上下拖动调整视角。右下角的环绕按钮可以自动运镜，准星按钮恢复正面全景。键盘也可使用方向键、`+`、`-` 和 `Home`。
- 轻触雪地会迸出金色火花。点右上角的沉浸模式，片刻后界面淡出，轻触或移动指针即可唤回。音乐默认关闭。
- 右上角分享整棵树，打开单件挂饰后可以分享专属链接。分享链接会保留当前的经典版或 3D 版入口。本机回环地址仅供本机使用，分享给其他人请使用部署后的域名。

## 部署到 Cloudflare Workers

一个 Worker 同时负责[静态资源](https://developers.cloudflare.com/workers/static-assets/)和后端 API。配置文件 [wrangler.jsonc](wrangler.jsonc) 声明了名为 `TREE` 的 [SQLite 型 Durable Object](https://developers.cloudflare.com/durable-objects/get-started/) 和首次迁移。不需要单独创建 D1、KV 或 R2。

1. 检查配置中的 Worker 名称 `christmas-wishing-tree`。如果账户已有同名项目，请换一个名称，以免更新到已有服务。仓库配置绑定了 `christmas.yangqiuyi.com`。部署自己的树时，请将 `routes` 中的 `pattern` 改为你在 Cloudflare 托管的可用子域名。若只用 `workers.dev`，请移除 `routes` 并将 `workers_dev` 设为 `true`。
2. 运行 `npm run deploy:check` 检查类型和本地打包。这个命令不发布。
3. 首次在这台机器部署时，按 [Wrangler 登录说明](https://developers.cloudflare.com/workers/wrangler/commands/general/#login) 运行 `npx wrangler login`。已认证的环境可以直接部署。
4. 执行 `npm run deploy`。构建步骤自动包含在 Wrangler 配置中。打开命令输出的 HTTPS 地址，分别用普通窗口和隐私窗口验证同步。本地开发时提交的心愿不会随代码上传。

### 公开范围和管理

默认每个部署只有一棵共享树。**所有能打开页面的人都能浏览、发布并分享全部内容**。礼物是带赠言的数字特效。拆封只控制阅读体验，卡片内容没有加密。请勿上传隐私照片或兑换码。希望限于小范围使用时，可以先为站点配置访问控制。

发布者身份来自当前浏览器的 HttpOnly Cookie，数据库只保存随机凭据的哈希。「心愿簿 → 我的」可以摘下自己发布的内容。更换浏览器、清理 Cookie 或凭据过期后，用户将无法再自行删除。同一来源 IP 每分钟最多提交 12 次，包括验证失败的提交。项目没有接入自动内容审核或验证码。

可选的管理员删除接口默认关闭。需要人工管理时，通过 `npx wrangler secret put TREE_ADMIN_KEY` 设置独立的高强度[服务端密钥](https://developers.cloudflare.com/workers/configuration/secrets/)，不要将密钥写入客户端或仓库。管理端仅在确认要移除具体心愿时，对 `/api/wishes/{正整数 ID}` 发送 DELETE 请求，并在 `Authorization` 头中传入 `Bearer <管理员密钥>`。摘下照片时，主图和缩略图一起删除。

## 技术与资源

- Vite + TypeScript 双入口构建。经典版用横、竖两张雪夜场景图，按画面上的亮点生成灯光。浏览器只在进入 3D 版时加载 Three.js。
- 3D 版使用 Three.js 和 WebGL 2。松针、积雪、房屋、礼盒、信封和挂饰由代码生成几何体，GLSL 绘制星空、月亮、极光、雪花、灯光和景深。枝头、近景和造型选择器都使用程序生成的模型。照片来自用户上传，手写字形按需从本站加载，绘制到立体信纸与相纸上。分享预览图由当前镜头即时渲染。
- 经典版的 12 种小挂件使用[同一套几何模型](src/three/charms.ts)预先渲染的透明 WebP。修改造型后，安装 Playwright Chromium 并运行 `npm run miniatures` 更新图片。字体子集的生成方式见[字体与音乐](docs/art-direction.md#字体与音乐)。
- 两个入口共用 [应用逻辑](src/app.ts) 和 [心愿簿与阅读交互](src/sheets.ts)、[挂饰造型](src/ornament.ts) 和[飞近与归位动画](src/flight.ts)。系统开启减少动态效果时保留静态光效。Web Audio 在本地合成音乐盒旋律和提示音。缺少 WebGL 2 时可沿用原心愿链接进入经典版，经典版支持 Canvas 2D 和 CSS。
- 浏览器读取最多 24 MiB 的照片并重新编码。上传的 JPEG 主图最长边 1600 像素、上限 900 KiB，缩略图最长边 240 像素、上限 64 KiB。后端检查请求体积、文件类型和 JPEG 文件标志。服务端不做完整图像解码。
- 心愿、图片和可选挂饰造型分表存储，写入使用同一事务。已有部署启动时会自动创建造型表。旧内容继续显示为信封、拍立得或礼盒，无需重传。WebSocket 只通知其他页面重新读取心愿。断线后自动退避重试。每页 48 条，按递增 ID 向前翻页。公开访问量增长时请关注 [Durable Objects 用量限制](https://developers.cloudflare.com/durable-objects/platform/limits/)。
- 前端入口分别见 [经典版](src/main.ts) 和 [3D 版](src/three/main.ts)，Worker 入口和表结构见 [worker/index.ts](worker/index.ts)。

## 测试与构建

```sh
npx playwright install chromium
npm test
npm run build
npm run deploy:check
```

Playwright 在本地 8795 端口启动独立 Worker，每次运行使用独立的 `.wrangler/tests` 数据目录。测试覆盖空树、挂满 24 件时的点击范围、飞近与中途折返、侧转和翻页时的手写文字、造型同步、跨版本发布与摘下、双访客同步、分享、权限、图片缩放和级联删除、礼物、横竖屏、触摸与双指缩放、无 GPU 环境、着色器、3D 版资源请求和输入边界。可以用 `TREE_STILLS=/tmp/tree-stills npm test` 保存两版空树和礼物效果的截图。`npm run format` 统一格式。
