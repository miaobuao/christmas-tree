# 圣诞心愿树 · The Wishing Tree

和朋友共用一棵圣诞树。把一封手写祝福、一张照片，或一场专属的极光、烟花和流星雨挂在枝头。点击树顶星星也能看流星雨。

![桌面版雪夜圣诞树](docs/views/winter.webp)

[手机竖版](docs/views/pocket.webp) · [冬夜极光](docs/views/lights.webp) · [星光烟花](docs/views/firework.webp) · [素材、授权与生成提示词](docs/art-direction.md)

## 本地运行

使用 Node.js 22.19 及以上版本，建议使用 24 LTS。项目使用 npm 锁定依赖版本。

```sh
npm ci
npm run dev
```

打开终端显示的本机地址，通常是 `http://localhost:8787`。也可以用 `npm run dev -- --port 8791` 指定端口。本地开发不需要 Cloudflare 账户。Wrangler 启动前会自动构建前端，数据在项目的 `.wrangler/state` 下，重启服务后保留。直接打开 HTML 文件无法使用后端。

### 玩法

- 点击信封读留言，点击相纸看大图。点击礼盒后选「拆开礼物」，卡片会显示赠言，夜空会播放可重看的动画。
- 从底部选择「写留言」「挂照片」「送礼物」。一棵树最多同时展示最近九件挂饰，其余心愿可在「心愿簿」里按类别翻阅。初次打开有八件示例挂饰，示例不占用数据库空间。
- 轻触雪地会迸出金色火花。用滚轮、双指或加减按钮缩放，放大后拖动场景。点右上角的沉浸模式，片刻后界面淡出，轻触或移动指针即可唤回。音乐默认关闭。
- 右上角分享整棵树，打开单件挂饰后可以分享专属链接。示例直达链接为 `/?wish=-2`。本机回环地址仅供本机使用，分享给其他人请使用部署后的域名。

## 部署到 Cloudflare Workers

一个 Worker 同时负责[静态资源](https://developers.cloudflare.com/workers/static-assets/)和后端 API。配置文件 [wrangler.jsonc](wrangler.jsonc) 声明了名为 `TREE` 的 [SQLite 型 Durable Object](https://developers.cloudflare.com/durable-objects/get-started/) 和首次迁移。不需要单独创建 D1、KV 或 R2。

1. 检查配置中的 Worker 名称 `christmas-wishing-tree`。如果账户已有同名项目，请换一个名称，以免更新到已有服务。
2. 运行 `npm run deploy:check` 检查类型和本地打包。这个命令不发布。
3. 首次在这台机器部署时，按 [Wrangler 登录说明](https://developers.cloudflare.com/workers/wrangler/commands/general/#login) 运行 `npx wrangler login`。已认证的环境可以直接部署。
4. 执行 `npm run deploy`。构建步骤自动包含在 Wrangler 配置中。打开命令输出的 HTTPS 地址，分别用普通窗口和隐私窗口验证同步。本地开发时提交的心愿不会随代码上传。

### 公开范围和管理

默认每个部署只有一棵共享树。**所有能打开页面的人都能浏览、发布并分享全部内容**。礼物是带赠言的数字特效。拆封只控制阅读体验，卡片内容没有加密。请勿上传隐私照片或兑换码。希望限于小范围使用时，可以先为站点配置访问控制。

发布者身份来自当前浏览器的 HttpOnly Cookie，数据库只保存随机凭据的哈希。「心愿簿 → 我的」可以摘下自己发布的内容。更换浏览器、清理 Cookie 或凭据过期后，用户将无法再自行删除。同一来源 IP 每分钟最多提交 12 次，包括验证失败的提交。项目没有接入自动内容审核或验证码。

可选的管理员删除接口默认关闭。需要人工管理时，通过 `npx wrangler secret put TREE_ADMIN_KEY` 设置独立的高强度[服务端密钥](https://developers.cloudflare.com/workers/configuration/secrets/)，不要将密钥写入客户端或仓库。管理端仅在确认要移除具体心愿时，对 `/api/wishes/{正整数 ID}` 发送 DELETE 请求，并在 `Authorization` 头中传入 `Bearer <管理员密钥>`。摘下照片时，主图和缩略图一起删除。

## 技术与资源

- Vite + TypeScript。两张固定视角的雪夜场景分别服务横、竖屏。前端按画面上的真实亮点生成灯光，给信封、礼盒和夹在树上的照片独立的交互位置。支持缩放和平移，不支持绕树旋转。
- WebGL 2 点精灵绘制分层降雪、星芒、环绕树身的金色粒子和烟花。极光由独立 GLSL 着色器绘制。无 WebGL 2 时使用 Canvas 2D 和 CSS。系统开启减少动态效果时保留静态光效。Web Audio 在本地合成音乐盒旋律和提示音。
- 浏览器读取最多 24 MiB 的照片并重新编码。上传的 JPEG 主图最长边 1600 像素、上限 900 KiB，缩略图最长边 240 像素、上限 64 KiB。后端检查请求体积、文件类型和 JPEG 文件标志。服务端不做完整图像解码。
- 心愿和图片分表存储，写入使用同一事务。WebSocket 只通知其他页面重新读取心愿。断线后自动退避重试。每页 36 条，按递增 ID 向前翻页。公开访问量增长时请关注 [Durable Objects 用量限制](https://developers.cloudflare.com/durable-objects/platform/limits/)。
- 前端入口见 [main.ts](src/main.ts)，交互与弹窗见 [sheets.ts](src/sheets.ts)，粒子编排见 [magic.ts](src/magic.ts)，Worker 入口和表结构见 [worker/index.ts](worker/index.ts)。

## 测试与构建

```sh
npx playwright install chromium
npm test
npm run build
npm run deploy:check
```

Playwright 在本地 8795 端口启动独立 Worker，每次运行使用独立的 `.wrangler/tests` 数据目录。测试覆盖双访客同步、分享、权限、图片缩放和级联删除、礼物、横竖屏、无 GPU 环境、着色器和输入边界。可以用 `TREE_STILLS=/tmp/tree-stills npm test` 同时保存默认页、竖屏和两种礼物效果的截图。`npm run format` 统一格式。
