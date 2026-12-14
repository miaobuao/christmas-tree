# 圣诞心愿树 · The Wishing Tree

[打开圣诞心愿树](https://christmas.yangqiuyi.com/) · [手机画面](docs/views/model-pocket.webp) · [画面、字体与音乐](docs/art-direction.md)

把一封手写的信夹在松针间，给照片的白边写上日期，或把一场极光装进礼盒，留给下一个来树下的人。空树只有灯带和顶星，所有挂饰都由来访者亲手挂上。

![雪夜中的圣诞心愿树](docs/views/model.webp)

## 逛一逛

- 左右拖动环绕树身，上下拖动调整视角。双指、滚轮或加减按钮都能缩放。右下角可以自动环绕，也可以一键回到正面。键盘支持方向键、`+`、`-` 和 `Home`。
- 留言和照片各有 16 种挂法。默认是信封与拍立得。琉璃球、金星和雪花中能看到信封或圆形照片。还可以把心愿藏在糖果棒、姜饼人、麋鹿、圣诞老人、圣诞帽、圣诞袜、铃铛、雪人、手套、花环、小鼓或木马里。
- 写信时可以添加照片，挂照片时也可以写字。拍立得白边上印着手写留言。点开挂饰，它会从原来的枝头飞到面前。拖动可以侧看模型，长信可以翻页，轻触相纸可看完整照片。按 Esc 或点击空白处让它飞回去。
- 礼盒里可以装极光、烟花或流星雨。拆开后能看到赠言并重播特效。点击树顶星星也可以看流星雨。音乐默认关闭，开启沉浸模式后轻触画面可唤回控件。
- 右上角可以分享整棵树。打开挂饰后可分享单条心愿，链接为 `/?wish=ID`。心愿簿按类别和发布者筛选，按时间倒序每页 48 件。

## 挂点和容量

挂点由[心愿 ID](src/three/placement.ts) 决定。前 48 个 ID 分布在树的正反两面，后续沿整个树冠分布。摘下一件会留下空隙，其他挂点保持原位。树上没有条数截断，密集时会自然重叠。可以旋转、放大，或从心愿簿打开任意一件。

小规模时直接实例化立体模型。超过 384 件时，浏览器分批读取每件挂饰的 ID 和造型，在全景中独立绘制。极小的挂件以微光显示。拉近后能看到造型，再放大会恢复立体挂件、吊绳和枝条。倍率上限随密度提高。实时增删只更新相应挂点，断线重连时重新校准。具体实现见[挂点索引](src/branches.ts)和[分级渲染](src/three/canopy.ts)。

**心愿没有到期时间。** 同一棵树使用一个 SQLite 型 Durable Object，绑定为 `TREE`，实例名为 `village`。[Worker](worker/index.ts) 把文字、署名、礼物与发布时间存入 `wishes`，把自选造型存入 `pendants`，把 JPEG 主图和缩略图存入 `images`。写入使用同一个事务。摘下心愿会级联删除图片和造型。更新现有部署时请保留绑定、类名、迁移历史和实例名。

浏览器最多接受 24 MiB 的图片，重新编码成最长边 1600 像素、最大 900 KiB 的主图和最长边 240 像素、最大 64 KiB 的缩略图。服务器只保存这两张 JPEG，收到文件后检查大小、类型和文件标志。原始文件请自行保留。

可保存的总量受[Cloudflare 单个 SQLite Durable Object 存储限制](https://developers.cloudflare.com/durable-objects/platform/limits/)以及设备内存、图形性能影响。当前免费计划每个对象 1 GB，付费计划 10 GB。大量照片比文字更快用满空间。接近容量前应安排备份、分片或图片迁移。

## 本地运行

需要 Node.js 22.19 或以上版本，以及支持 WebGL 2 的浏览器。

```sh
npm ci
npm run dev
```

打开 Wrangler 显示的地址，默认为 `http://localhost:8787/`。也可以用 `npm run dev -- --port 8791` 指定端口。本地开发无需 Cloudflare 账户，数据保存在 `.wrangler/state`，重启后保留。

## 部署到 Cloudflare Workers

一个 Worker 同时负责[静态资源](https://developers.cloudflare.com/workers/static-assets/)和后端 API。配置文件 [wrangler.jsonc](wrangler.jsonc) 声明了名为 `TREE` 的 [SQLite 型 Durable Object](https://developers.cloudflare.com/durable-objects/get-started/) 和首次迁移。不需要单独创建 D1、KV 或 R2。

1. 检查配置中的 Worker 名称 `christmas-wishing-tree`。如果账户已有同名项目，请换一个名称，以免更新到已有服务。仓库配置绑定了 `christmas.yangqiuyi.com`。部署自己的树时，请将 `routes` 中的 `pattern` 改为你在 Cloudflare 托管的可用子域名。若只用 `workers.dev`，请移除 `routes` 并将 `workers_dev` 设为 `true`。
2. 运行 `npm run deploy:check` 检查类型和本地打包。这个命令不发布。
3. 首次在这台机器部署时，按 [Wrangler 登录说明](https://developers.cloudflare.com/workers/wrangler/commands/general/#login) 运行 `npx wrangler login`。已认证的环境可以直接部署。
4. 执行 `npm run deploy`。构建步骤自动包含在 Wrangler 配置中。打开命令输出的 HTTPS 地址，分别用普通窗口和隐私窗口验证同步。本地开发时提交的心愿不会随代码上传。

### 公开范围和管理

默认每个部署只有一棵共享树。**所有能打开页面的人都能浏览、发布并分享全部内容**。礼物是带赠言的数字特效。拆封只控制阅读体验，卡片内容没有加密。请勿上传隐私照片或兑换码。希望限于小范围使用时，可以先为站点配置访问控制。

发布者身份来自当前浏览器的 HttpOnly Cookie，每次成功发布后有效期为一年。数据库只保存随机凭据的哈希。「心愿簿 → 我的」可以摘下自己发布的内容。更换浏览器、清理 Cookie 或凭据过期后，用户将无法再自行删除，已挂出的心愿仍然保留。同一来源 IP 每分钟最多提交 12 次，包括验证失败的提交。项目没有接入自动内容审核或验证码。

可选的管理员删除接口默认关闭。需要人工管理时，通过 `npx wrangler secret put TREE_ADMIN_KEY` 设置独立的高强度[服务端密钥](https://developers.cloudflare.com/workers/configuration/secrets/)，不要将密钥写入客户端或仓库。管理端仅在确认要移除具体心愿时，对 `/api/wishes/{正整数 ID}` 发送 DELETE 请求，并在 `Authorization` 头中传入 `Bearer <管理员密钥>`。摘下照片时，主图和缩略图一起删除。

## 测试和构建

```sh
npx playwright install chromium
npm test
npm run build
npm run deploy:check
```

常规测试在本机 8795 端口运行独立 Wrangler，覆盖多访客同步、照片与手写字、立体阅读、权限与删除、触摸手势、挂点稳定性、分页以及 WebGL 渲染。使用 `TREE_STILLS=/tmp/tree-stills npm test` 可以保存空树画面。`npm run format` 统一格式。

### 300 万件压力测试

```sh
npm run test:stress
```

该命令在本机 8798 端口使用[独立的测试 Worker](tests/stress/worker.ts) 和全新的 `.wrangler/tests` 目录。单次运行需要几百 MiB 的本地存储。它批量写入 300 万条带不同造型的短留言和礼物，使用与正常部署相同的读取和渲染路径。[浏览器测试](tests/millions.load.ts) 统计全景与转动后单帧的 WebGL 挂点提交数，验证远景点选、近景立体模型、增删同步和请求数量。测试还会通过网页挂上一张带手写留言的拍立得，验证自动定位、打开和摘下。测试入口仅在独立配置中存在。

在支持 Vulkan 的 Linux 主机上，可用 `TREE_GPU=vulkan npm run test:stress` 追加连续环绕测试。它会启用动画，预热 60 帧，随后统计 1920 × 1080 视口下连续 600 帧的实际挂点提交数、绘图缓冲区尺寸和帧间隔。使用软件渲染器时这项附加测试会明确报错。

一次本地 Chromium 测试使用 Radeon AI PRO R9700。挂点索引通过 92 个请求读取，解码前的 JSON 共 3,002,819 字节。从开始导航到首次截取全量画面用时 5.17 秒。连续环绕 600 帧期间，每帧均提交 3,000,000 个挂点，平均 59.99 帧/秒，帧间隔的第 95 百分位为 16.7 毫秒。

测试不包含 300 万张照片、大量并发访客或线上网络延迟。提交给 WebGL 的挂点可以彼此遮挡。实际加载时间与流畅度取决于网络、设备和可用资源。
