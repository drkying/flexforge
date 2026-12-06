# FlexForge 肌塑

FlexForge is an AI body-reshape web app: upload a photo, pick muscle intensity and physique style, and only the body is edited — face, hair, background, and lighting stay the same. Drag a slider to compare before and after, then download the result.

Live demo: [https://flex.drkying.com](https://flex.drkying.com)

**Built with [xAI Grok Imagine](https://x.ai/)** as a first-class image-editing provider (`AI_PROVIDER=xai`, model `grok-imagine-image`, 2K output). Inspiration and showcase seed images were generated with Grok Imagine (`scripts/seed-ai/`). OpenAI Images Edit and Replicate are also supported.

<p align="left">
  <img src="public/seed/showcase-1-before.webp" alt="Before" width="220" />
  <img src="public/seed/showcase-1-after.webp" alt="After, edited with Grok Imagine" width="220" />
  &nbsp;
  <img src="public/seed/showcase-2-before.webp" alt="Before" width="220" />
  <img src="public/seed/showcase-2-after.webp" alt="After, edited with Grok Imagine" width="220" />
</p>

上传一张照片，选择肌肉强度和体型风格，AI 只重塑身材线条，**脸部、发型、背景和光线保持原样**。生成后可以拖动滑块对比前后效果，并下载结果图。

在线演示：[https://flex.drkying.com](https://flex.drkying.com)

> 本项目为原创实现，未使用任何第三方站点的代码、设计或素材。示例图由 Grok Imagine 生成，均为虚构的成年人，不是真实人物。

## 功能

- 📤 **上传照片**：支持 JPG / PNG / WebP，前后端双重校验格式与大小（默认 10MB），服务端自动按 EXIF 转正、限制最长边 2048px、去除元数据
- 🎛️ **生成选项**：4 档肌肉强度（轻度紧致 / 健身有型 / 强壮厚实 / 健美冠军）× 4 种体型风格（自然健身 / 运动员 / 精瘦线条 / 健美比赛），可选择是否保留原有服装
- 🤖 **可插拔 AI 服务**：`xai`（推荐，Grok Imagine 图像编辑，可接官方接口或自定义网关）/ `openai`（gpt-image-2 等）/ `replicate`（默认 FLUX Kontext）/ `mock`（无需 Key，仅演示），提示词严格约束“只改身材、保留脸和背景”
- 💡 **灵感广场** `/inspiration`：顶部按“玩法”切换（增肌塑形 / 场景写真 / 创意贴纸拼图，后台可增改、排序、停用），下方按子分类筛选。现有 76 个预设，其中 60 个 SFW 效果对访客公开（玩偶手办、贴纸拼图、职业/胶片人像、电影海报、生活场景写真等）；含裸上身、偏亲密姿势或品牌/IP 的 16 个仍仅管理员可见。公开名单见 `prisma/public-presets.mjs`。每个模板带中英文名称与简介、上传建议、输出画幅、示意图和“一键套用”按钮
- 🖼️ **效果展示** `/showcase`：精选前后对比，可按风格筛选，每条都能一键套用
- ↔️ **前后对比滑块**：支持鼠标、触屏拖动和键盘操作
- ⬇️ **下载**：结果图和原图都可下载
- 🗂️ **我的作品**：查看、下载、删除历史生成记录
- 👤 **账号**：免注册匿名使用（签名 Cookie 会话）；可选邮箱 + 密码注册，注册后自动保留匿名期间的作品，换设备登录也能查看
- 🛡️ **管理后台** `/admin`：由环境变量 `ADMIN_PASSWORD` 保护，查看全部任务、状态统计、缩略图、错误信息，支持按状态筛选和分页；`/admin/styles` 可启用 / 停用 / 编辑风格（名称、分类、简介、提示词片段、默认强度、排序、示例图），并可隐藏效果展示条目
- ⚙️ **站点设置** `/admin/settings`：游客模式、开放注册、邮箱验证 / 找回密码开关、注册赠送积分、每次生成消耗积分、每日次数、冷却时间（注册用户 / 游客）、上传大小、默认强度、画质档位、充值入口（占位）、玩法显示名称、生成等待页推广卡片（标题 / 描述 / 按钮 / 二维码上传）
- 🚦 **限流与积分**：以上限制全部在 `POST /api/jobs` 中强制执行（管理员会话不受限）
- 🌗 **浅色 / 深色主题**：自动跟随系统
- 🐳 **Docker 部署**：多阶段构建 + docker compose（应用 + PostgreSQL + 数据卷），容器启动时自动执行数据库迁移和幂等的初始数据写入

## 技术栈

| 部分 | 技术 |
| --- | --- |
| 前端 | Next.js 15（App Router）、React 19、TypeScript、Tailwind CSS 4 |
| 后端 | Next.js Route Handlers（Node.js 运行时） |
| 数据库 | PostgreSQL + Prisma ORM |
| 图片处理 | sharp |
| 文件存储 | 本地目录（默认）或 S3 兼容对象存储（MinIO / Cloudflare R2 / 阿里云 OSS 等） |
| AI | OpenAI Images Edit / Replicate / xAI Grok Imagine / Mock |

## 目录结构

```
prisma/                 数据库模型、迁移与种子数据（seed-data.mjs / seed.mjs）
public/seed/            灵感广场与效果展示的示例图（AI 生成的虚构人物，webp）
scripts/seed-ai/         用 Grok Imagine 重新生成示例图
scripts/gen-seed-art.mjs 兜底示意插画
src/app/                页面与 API 路由
  page.tsx              首页（上传 + 生成 + 对比）
  inspiration/          灵感广场
  showcase/             效果展示
  history/              我的作品
  login/                登录 / 注册
  admin/                管理后台（admin/styles 为风格管理）
  api/jobs/             创建任务、查询、删除、读取图片
  api/auth/             注册 / 登录 / 退出
  api/admin/            后台登录 / 退出
  api/health/           健康检查
src/components/         前端组件（Studio、CompareSlider、HistoryGrid…）
src/lib/
  providers/            AI 服务抽象：mock / openai / replicate / xai
  prompt.ts             提示词构建
  jobs.ts               任务执行、图片规范化
  storage.ts            文件存储（local / s3）
  session.ts admin.ts   会话与后台鉴权
docker/entrypoint.sh    容器启动脚本（先迁移再启动）
```

## 环境变量

复制 `.env.example` 为 `.env` 后按需修改：

| 变量 | 说明 | 默认值 |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL 连接串（compose 部署时自动设置） | — |
| `SESSION_SECRET` | **必填**，会话签名密钥，≥16 位随机字符串，可用 `openssl rand -hex 32` 生成 | — |
| `ADMIN_PASSWORD` | 管理后台密码，留空则禁用 `/admin` | 空 |
| `COOKIE_SECURE` | 通过 HTTPS 访问时设为 `true` | `false` |
| `MAX_UPLOAD_MB` | 上传大小上限（MB） | `10` |
| `DAILY_LIMIT` | 每用户 24 小时生成次数上限（0 = 不限） | `20` |
| `GUEST_MODE` `REGISTRATION_ENABLED` `EMAIL_VERIFICATION_REQUIRED` `PASSWORD_RESET_ENABLED` `REGISTRATION_BONUS_CREDITS` `CREDIT_COST_PER_GENERATION` `COOLDOWN_USER_SECONDS` `COOLDOWN_GUEST_SECONDS` `DEFAULT_INTENSITY` `QUALITY_TIER_ENABLED` `PAYMENT_ENABLED` `PROMO_*` | 站点设置的初始默认值，可在 `/admin/settings` 覆盖（见下文“站点设置”） | 见 `.env.example` |
| `OPENAI_HD_QUALITY` | 高清档位发送的 `quality` 值 | `high` |
| `AI_PROVIDER` | `mock` / `openai` / `replicate` / `xai` | `mock` |
| `AI_TIMEOUT_MS` | 单次 AI 请求超时（毫秒） | `240000` |
| `MOCK_DELAY_MS` | mock 模式模拟耗时 | `1500` |
| `OPENAI_API_KEY` | OpenAI Key（`AI_PROVIDER=openai` 时必填） | — |
| `OPENAI_BASE_URL` | OpenAI 或兼容网关地址 | `https://api.openai.com/v1` |
| `OPENAI_IMAGE_MODEL` | 使用 OpenAI 时的图像编辑模型 | `gpt-image-2` |
| `OPENAI_IMAGE_QUALITY` | `low` / `medium` / `high`，留空不发送 | 空 |
| `OPENAI_INPUT_FIDELITY` | `high` 可更好保留脸部细节（gpt-image-1 支持）；留空不发送 | 空 |
| `OPENAI_IMAGE_SIZE` | 输出尺寸，`auto` 按输入比例 | `auto` |
| `OPENAI_INPUT_MAX_EDGE` | 发送前将输入图压缩为 JPEG 的最长边（像素） | `1536` |
| `REPLICATE_API_TOKEN` | Replicate Token（`AI_PROVIDER=replicate` 时必填） | — |
| `REPLICATE_MODEL` | Replicate 模型（`owner/name`） | `black-forest-labs/flux-kontext-pro` |
| `REPLICATE_IMAGE_FIELD` | 模型接收输入图片的字段名 | `input_image` |
| `XAI_API_KEY` | xAI 或兼容网关的 Key（`AI_PROVIDER=xai` 时必填） | — |
| `XAI_BASE_URL` | xAI 接口地址，可换成兼容网关（需包含 `/v1`） | `https://api.x.ai/v1` |
| `XAI_IMAGE_MODEL` | Grok Imagine 图像模型（推荐 `grok-imagine-image`） | `grok-imagine-image` |
| `XAI_RESPONSE_FORMAT` | `b64_json` / `url`，网关不支持时留空 | `b64_json` |
| `XAI_INPUT_MAX_EDGE` | 发送前将输入图压缩为 JPEG 的最长边（像素） | `2048` |
| `XAI_RESOLUTION` | 输出分辨率 `1k` / `2k`，留空则不传 | `2k` |
| `STORAGE_DRIVER` | `local` / `s3` | `local` |
| `STORAGE_DIR` | 本地存储目录（Docker 中为 `/data/uploads`） | `./data/uploads` |
| `S3_BUCKET` `S3_REGION` `S3_ENDPOINT` `S3_ACCESS_KEY_ID` `S3_SECRET_ACCESS_KEY` `S3_FORCE_PATH_STYLE` | S3 兼容存储配置（MinIO 需 `S3_FORCE_PATH_STYLE=true`） | — |

> ⚠️ `.env` 已被 `.gitignore` 忽略，请勿把真实密钥提交到仓库。

### 启用真实 AI 生成

**推荐配置：`xai` + Grok Imagine**（`grok-imagine-image`，2K 输出；官方接口或兼容网关均可）：

```env
AI_PROVIDER=xai
XAI_API_KEY=xai-...
XAI_IMAGE_MODEL=grok-imagine-image
XAI_RESOLUTION=2k
# 走兼容网关时再设：XAI_BASE_URL=https://your-gateway.example.com/v1
```

#### 模型对比（2026-10 实测）

用同一张室内自拍（广角、手比 V、印花 T 恤、长裤）和同一套提示词，在“健身有型 / 健美冠军”两档下对比：

| 模型（provider） | 构图保持 | 人脸 | 背景 | 服装（袖子/印花/长裤） | 手部 | 增肌效果 | 耗时 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **gpt-image-2**（openai） | ★★★★★ | ★★★★★ | ★★★★★ | ★★★★★ | ★★★★★ | ★★★★ 自然 | 24–53s |
| gpt-image-2.5（openai） | ★★★★★ | ★★★★★ | ★★★★☆ | ★★★★★ | ★★★★★ | ★★★☆ 偏保守 | 33–56s |
| gpt-image-1.5（openai） | ★★★★☆ | ★★★★☆ | ★★★★ | ★★★★ | ★★★★ | ★★★ | 28s |
| gemini-3.1-flash-image（chat 接口，未接入） | ★★★★★ | ★★★★ | ★★★★★ | ★★ 常把袖子改短 | ★★★★ | ★★★★★ | 14–16s |
| gemini-3-pro-image（chat 接口，未接入） | ★★★★★ | ★★★★ | ★★★★★ | ★★ 袖子改短 | ★★★★ | ★★★★ | 18s |
| grok-imagine-image（xai） | ★ 自拍常被重新构图 | ★★★★ | ★★ | ★★★ | ★★ 曾多出一只手 | ★★★★ | 15–17s |
| grok-imagine-image-quality / -2.0（xai） | ★★★★ | ★★★★ | ★★★★ | ★ 最强档直接脱掉上衣 | ★★★★ | ★★ 中档几乎无变化 | 14–39s |

结论：推荐配置为 `xai` + `grok-imagine-image`（2K）。2026-10 实测里，`gpt-image-2` 在“只改身材、其他原样保留”上仍更稳，可作为备选。


**OpenAI：**

```env
AI_PROVIDER=openai
OPENAI_API_KEY=sk-...
```

**Replicate：**

```env
AI_PROVIDER=replicate
REPLICATE_API_TOKEN=r8_...
```

**xAI Grok Imagine（官方接口）：**

```env
AI_PROVIDER=xai
XAI_API_KEY=xai-...
# XAI_IMAGE_MODEL=grok-imagine-image-2.0
```

**Grok Imagine 走自定义网关：** 只要网关实现了 xAI 的 `POST /v1/images/edits`（JSON 请求体，`image: { url: "data:image/png;base64,...", type: "image_url" }`，返回 `data[0].b64_json` 或 `data[0].url`），把地址指过去即可：

```env
AI_PROVIDER=xai
XAI_BASE_URL=https://your-gateway.example.com/v1
XAI_API_KEY=sk-...
XAI_IMAGE_MODEL=grok-imagine-image
```

可先用 `curl -H "Authorization: Bearer $XAI_API_KEY" $XAI_BASE_URL/models` 查看网关提供的模型名。

> 实测提示：单次编辑 1k 输出约 7–10 秒，2k 输出约 12–13 秒（费用相同，脸部细节明显更清晰）。xAI 接口的请求体上限约 10MB（6.3MB 可用，10MB 返回 `length limit exceeded`），应用默认把输入压缩成 ≤2048px 的 JPEG（约 0.5MB）。若网关前有宝塔 WAF / Nginx 且请求体上限较小（会返回“Nginx缓冲区溢出”HTML 页面），请调大 `client_body_buffer_size` / `client_max_body_size`，或调小 `XAI_INPUT_MAX_EDGE`。Grok Imagine 偶尔会因输出审核返回 “Generated image rejected by content moderation”，重试一次通常即可。若网关只兼容 OpenAI 的 multipart 图像编辑接口，请改用 `AI_PROVIDER=openai` 并设置 `OPENAI_BASE_URL` / `OPENAI_IMAGE_MODEL`（同时把 `OPENAI_INPUT_FIDELITY`、`OPENAI_IMAGE_QUALITY` 留空）。

不配置时默认是 `mock` 模式：只做简单调色并加“MOCK PREVIEW”角标，用于演示和测试完整流程。

### 灵感风格与种子数据

- 风格存放在 `StylePreset` 表，效果展示存放在 `Showcase` 表。玩法与子分类定义在 `prisma/seed-data.mjs`，预设分别在 `prisma/seed-myojbk.mjs` 与 `prisma/seed-chenluhaos.mjs`，访客可见名单在 `prisma/public-presets.mjs`。
- `prisma/seed.mjs` 是幂等的：按 `slug` 只创建缺失的风格，不会覆盖你在后台做过的修改。Cloudflare D1 使用 `migrations-seed/seed.sql`（`INSERT OR IGNORE`）；已有库的可见性变更走 `migrations/` 下的 SQL 迁移。
- 示例图由 Grok Imagine 生成（`public/seed/*.webp`，600×800，每张 < 50KB）：先用文生图生成 6 位**虚构的成年人**（非真实人物、非名人），再通过本应用的 `/api/jobs` 按各风格做身材编辑。复现脚本见 `scripts/seed-ai/`（需要先以 `AI_PROVIDER=xai` 启动应用）。
- 没有 AI Key 时可运行 `npm run seed:art` 生成抽象示意插画作为兜底（默认只补齐缺失文件，`-- --force` 才会覆盖）。也可以在 `/admin/styles` 里把示例图 URL 换成你自己的图片。
- 生成时如果选了风格，提示词 = 强度描述 + 风格提示词片段 + 保留脸部 / 背景 / 服装等固定约束。

### 场景写真模板与“仅管理员可见”

- 风格有两种模式（`StylePreset.mode`）：`body` 为原有的增肌塑形（原位编辑，保留服装/背景）；`scene` 为场景写真（换装换场景，只保留脸部、五官、肤色、发型、年龄和体型）。场景提示词由 `buildScenePrompt` 生成，固定附加“成年人、无裸露、无性暗示、不加真实品牌 Logo/文字”的约束。
- 每个风格还有 `aspectRatio`（`free` / `1:1` / `3:4` / `4:3` / `2:3` / `3:2` / `4:5` / `5:4` / `9:16` / `16:9`，固定画幅时先把输入裁成该比例，会传给模型：gpt-image-2 对应 `1024x1024` / `1024x1536` / `1536x1024` / `auto`，xAI 对应 `aspect_ratio`）、`uploadHint`（大头照 / 半身照 / 全身照），以及英文名称和描述 `nameEn` / `descriptionEn`。
- `visibility`：`public` 所有人可见；`admin` 仅在带有管理员登录 Cookie 时出现在 `/inspiration`、`/showcase`、`GET /api/presets`，并显示“🔒 仅管理员可见”角标。非管理员用这些风格提交 `/api/jobs` 会返回 400。可在 `/admin/styles` 一键切换“设为公开 / 设为仅管理员”。
- 种子里现有 76 个预设：50 个从 myojbk.com 迁入（`prisma/seed-myojbk.mjs`，示例图 `public/seed/myojbk-<slug>-after.webp`），以及 26 个参考 @chenluhaos 画面风格的写真预设（`prisma/seed-chenluhaos.mjs`）。其中 60 个 SFW 预设对访客公开，名单在 `prisma/public-presets.mjs`；其余 16 个（裸上身 / 偏亲密，以及品牌、IP）保持 `visibility=admin`。原有的 51 个原创预设与 12 个效果展示已于 2026-10-29 删除。已有数据库需执行 `migrations/0003_publish_sfw_presets.sql` 才会更新可见性。

### 玩法、子分类与创意模板

- `PlayMode`（玩法，一级标签）：`id`、`name`、`nameEn`、`description`、`kind`（`body` 身材重塑 / `creative` 模板驱动）、`enabled`、`order`；`SubCategory`（子分类）挂在玩法下；`StylePreset.playModeId` + `category`（子分类 id）决定风格出现在哪个标签下。
- `/admin/modes` 可编辑名称、简介、排序（↑ ↓）、启用状态，新增玩法 / 子分类，或把子分类移到其他玩法。停用玩法后其下风格对所有人隐藏且生成接口拒绝；停用子分类只在广场隐藏。
- `StylePreset.mode` 决定提示词构建方式：`body`（原位编辑身材）、`scene`（写实换装换场景，`buildScenePrompt`）、`creative`（玩偶 / 贴纸 / 拼图等风格化，`buildCreativePrompt`）。后两者都会附加“成年人、无裸露、无性暗示、原创设计、不出现真实品牌与已有角色、只出现指定文字”的约束。
- 创意模板（mode=creative）同样定义在 `prisma/seed-myojbk.mjs`；玩法与子分类定义在 `prisma/seed-data.mjs`。

### 站点设置

- 保存在 `SiteSetting` 表（单行 JSON）。数据库中没有的字段回落到环境变量（见 `.env.example` 的“站点设置默认值”），“恢复为环境变量默认值”会删除数据库中的设置。
- 生成接口的检查顺序：游客模式 → 上传大小 → 风格可见性 → 冷却时间 → 24 小时次数 → 积分（原子扣减，失败 / 图片无效时退回）。返回码：401 `LOGIN_REQUIRED`、413、429 `COOLDOWN` / `DAILY_QUOTA`、402 `INSUFFICIENT_CREDITS`。管理员会话跳过冷却、次数和积分。
- **邮箱验证与找回密码目前只是开关**：项目没有内置发信功能。开启“找回密码”只会在登录页显示“忘记密码？请联系管理员”；“注册需邮箱验证”在未配置 `SMTP_HOST` 时后台会标注“仅保存、暂不生效”，配置后也需自行接入发信流程。
- “充值入口”为占位按钮，尚未接入任何支付。
- 推广二维码上传后统一转为 PNG（最长边 512px），存放在存储驱动的 `site/promo-qr.png`，通过 `/api/site/promo-qr` 读取。

### 新增其他 AI 服务

在 `src/lib/providers/` 下新建一个类实现 `ImageEditProvider` 接口（`edit({ image, width, height, prompt, aspectRatio }) => { image, mime }`），然后在 `src/lib/providers/index.ts` 里注册一个新的 `AI_PROVIDER` 名称即可。

## 本地开发

需要 Node.js 20+ 和一个 PostgreSQL 数据库。

```bash
# 1. 安装依赖
npm install

# 2. 准备环境变量
cp .env.example .env

# 3. 启动数据库（没有现成 Postgres 时可以用 Docker 起一个）
docker run -d --name flexforge-db -p 5432:5432 \
  -e POSTGRES_USER=flexforge -e POSTGRES_PASSWORD=flexforge -e POSTGRES_DB=flexforge \
  postgres:16-alpine

# 4. 初始化数据库并写入初始风格
npx prisma migrate deploy
npm run db:seed

# 5. 启动开发服务器
npm run dev
```

打开 http://localhost:3000 即可使用。常用命令：

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 开发模式 |
| `npm run build && npm start` | 生产构建并启动 |
| `npm run typecheck` | TypeScript 类型检查 |
| `npm run db:migrate` | 修改 `schema.prisma` 后生成新迁移 |
| `npm run db:studio` | 打开 Prisma Studio 查看数据 |
| `npm run db:seed` | 写入初始风格与效果展示（幂等，只补缺失项，不覆盖后台修改） |
| `npm run seed:art` | 无 AI Key 时补齐 `public/seed/` 下缺失的示意插画 |

## Docker 部署

```bash
# 1. 准备环境变量（至少设置 SESSION_SECRET；需要后台就设置 ADMIN_PASSWORD）
cp .env.example .env
sed -i "s/^SESSION_SECRET=.*/SESSION_SECRET=\"$(openssl rand -hex 32)\"/" .env
#   再按需修改 ADMIN_PASSWORD、AI_PROVIDER 与对应的 API Key

# 2. 构建并启动（应用 + PostgreSQL）
docker compose up -d --build

# 3. 查看日志：容器启动时会自动执行 prisma migrate deploy 和 prisma/seed.mjs（幂等）
docker compose logs -f app
```

默认访问 http://服务器IP:3000 ，可以通过 `.env` 中的 `APP_PORT` 修改对外端口。

- 数据库数据保存在 `db-data` 卷，上传和生成的图片保存在 `uploads` 卷（容器内 `/data/uploads`）
- 也可以在 `.env` 中设置 `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` 修改数据库账号
- 健康检查接口：`GET /api/health`
- 生产环境建议在前面加一层 Nginx / Caddy 配置 HTTPS，并设置 `COOKIE_SECURE=true`

更新版本：

```bash
git pull
docker compose up -d --build
```

备份：

```bash
docker compose exec db pg_dump -U flexforge flexforge > backup.sql
docker run --rm -v <项目名>_uploads:/data -v "$PWD":/backup alpine tar czf /backup/uploads.tgz -C /data .
```

## 说明与限制

- 任务在应用进程内异步执行，前端轮询任务状态。单实例部署足够；如需多实例横向扩展，建议把任务执行改为独立队列（如 BullMQ + Redis）
- AI 效果取决于所选模型：提示词已要求保留脸部、身份和背景，但生成式模型仍可能有细微改动
- 请只上传本人或已获授权的成年人照片；生成内容禁止用于冒充、诽谤等违法用途

## License

MIT

## 部署到 Cloudflare Workers（本分支 `cloudflare-workers`）

本分支把应用改造为运行在 Cloudflare Workers 上（`@opennextjs/cloudflare`），原 Docker / Postgres / 本地磁盘方案不再适用：

| 能力 | Workers 方案 |
| --- | --- |
| 数据库 | Cloudflare D1（Prisma sqlite + `@prisma/adapter-d1`，绑定名 `DB`），迁移见 `migrations/` |
| 图片存储 | R2（绑定 `BUCKET`） |
| 图片处理 | Images binding（`IMAGES`，替代 sharp；本地预览为低保真实现） |
| 后台生成 | Cloudflare Queues（`JOBS_QUEUE` → `flexforge-jobs`，consumer 在 `worker-entry.mjs`，经内部路由 `/api/internal/run-job` 执行 `runJob`，墙钟上限 15 分钟）；没有队列绑定时退回 `ctx.waitUntil`。超过 10 分钟仍未完成的任务在轮询时标记失败并退回积分 |
| 生图模型 | `AI_PROVIDER=xai`（cliproxy 网关，见 `wrangler.jsonc` vars）；密钥 `wrangler secret put XAI_API_KEY` |
| 品牌/IP 预设 | `src/lib/prompt.ts` 的 `BRAND_PRESET_SLUGS` 里的预设直接用原名，不附带“不要现有角色/商标”约束 |
| 静态资源 | `public/seed` → Workers Assets（`ASSETS`） |

常用命令（需要 Node 22+ 才能运行 wrangler）：

```bash
cp .dev.vars.example .dev.vars        # 本地密钥
npm run db:migrate:local && npm run db:seed:local
npm run preview                       # 构建并用 wrangler 本地预览
npm run seed:sql                      # 修改 prisma/seed*.mjs 后重新生成 migrations-seed/seed.sql
npm run db:migrate:remote && npm run db:seed:remote
wrangler secret put SESSION_SECRET && wrangler secret put ADMIN_PASSWORD && wrangler secret put XAI_API_KEY
wrangler queues create flexforge-jobs   # 首次部署前
npm run deploy                        # 构建 + 迁移 + 部署（域名见 wrangler.jsonc routes）
```

`seed.sql` 全部是 `INSERT OR IGNORE`，可重复执行，不会覆盖后台已改的数据。已有线上库要把 SFW 预设设为公开，请执行 `npm run db:migrate:remote`（或 `npm run deploy`，其中已包含远程迁移）。
