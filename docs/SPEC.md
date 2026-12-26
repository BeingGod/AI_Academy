# 智学 AI · 项目规格（SPEC）

> 状态：v1.3（2026-12-22），已确认。
> 变更记录：v0.2 Express + EJS 服务端渲染 → v0.3 前后端分离 → v0.4 增加 SQLite 数据库（用户鉴权、教程索引）、学习进度/收藏、管理后台、公网部署 → v0.5 改为 Docker 部署 → v0.6 开放注册（邮箱验证码）→ v0.7 学习内容改为 Python / 数据处理 / 机器学习 / 深度学习 / 大模型 / Agent 的 8 关闯关路线，界面改为知乎风格蓝色主题 → v0.8 上线第 4 关（机器学习的数学）和第 5 关（机器学习）→ v0.9 上线第 6 关（深度学习）→ v1.0 上线第 7 关（大模型）和第 8 关（Agent），8 关全部开放 → v1.1 增加 AI 助教（OpenAI Codex Agent，模型为 DeepSeek；课程问答用 Orama + jieba 检索），代码托管改为 GitHub → v1.2 教程改由内容管理系统 Directus 管理，不再放在代码仓库和镜像中 → v1.3 充实第 1–6 关教程（讲解、常见错误、综合案例、示意图），新增章末编程练习。
> 参考对象：菜鸟教程（runoob.com）。闯关路线的详细设计见 [LEARNING-PATH.md](LEARNING-PATH.md)。

## 1. 目标与范围

做一个仿菜鸟教程的编程自学网站「智学 AI」（AI_Academy）：以**图文教程**为主，教程中的代码实例可以点「尝试一下」**在线编辑并运行**。
学习内容是 Python → 数据处理 → 机器学习 → 深度学习 → 大模型 → Agent，组织成**逐级解锁的闯关路线**（8 关）。
采用**前后端分离**：后端只提供 JSON API，前端为独立的单页应用（SPA），两者仅通过 HTTP API 通信。

### 1.1 要做

| 模块 | 说明 | 是否需要登录 |
|---|---|---|
| 学习地图（首页） | 按 4 个阶段展示 8 关：已开放关卡显示进度与解锁状态，「即将开放」的关卡显示大纲；登录后显示等级卡片 | 否 |
| 关卡页 | 关卡简介、章节列表、关底挑战入口（测验 + 编程挑战）、跳级测验入口 | 否 |
| 教程阅读 | 左侧章节目录 + 正文 + 章末小练习 + 上一篇/下一篇，最后一章后接关底挑战 | 否 |
| 代码实例 | 代码块语法高亮；标记为「实例」的代码块带「尝试一下 »」按钮 | 否 |
| 在线运行 | 左边编辑器、右边运行结果（文字输出 + Matplotlib 图像），可修改后重新运行、重置代码 | 否 |
| 章末小练习 | 每章 2–3 道选择题，提交后显示对错和解析 | 否（登录后记录经验） |
| 编程练习 | 第 1–6 关每章若干道，在章节页内写代码、运行、提交，浏览器内用测试代码判题 | 否（登录后记录经验） |
| 关底测验 | 随机抽题、服务端判分、未通过冷却 | 是 |
| 编程挑战 | 编辑器写代码，浏览器内运行隐藏测试，通过后提交记录 | 是 |
| 经验与等级 | 读完章节、答对练习、通关得经验；Lv1–Lv10；徽章墙 | 是 |
| 站内搜索 | 按关卡名、章节标题、正文关键词搜索（走数据库全文索引） | 否 |
| AI 编程助教 | 在线运行页、编程挑战页的「🤖 AI 提示」：把当前代码和运行结果发给 AI 助教（Codex Agent），边生成边显示提示；挑战只给思路、不给完整答案 | 是 |
| AI 课程问答 | 页面右下角的悬浮球（在线运行页、编程挑战页除外）：点开后在浮窗里提问；先在全站教程中检索相关小节（RAG），再让大模型据此回答并标注参考章节；在章节页提问时默认结合当前章节，章节页的「问 AI」按钮也会打开它 | 是 |
| 注册 | 完全开放注册，无需邀请码；必须填写邮箱并通过邮箱验证码验证，注册后自动登录 | — |
| 登录 / 退出 / 修改密码 | 用户名 + 密码登录；管理员也可在后台直接创建账号 | — |
| 学习进度 / 收藏 | 章节「标记为已学完」、收藏；个人中心显示等级、徽章、各关进度与收藏 | 是 |
| 管理后台 | 用户管理；教程索引状态与手动重建；各关通过率与题目正确率统计 | 管理员 |
| 教程管理 | 内容管理系统 Directus（`/cms/admin`）：编辑阶段、关卡、章节、题库和编程挑战，章节可存为草稿，保存后网站几秒内自动更新 | Directus 管理员 / 教程编辑 |
| 404 页 / 响应式 | 友好的 404；手机端目录折叠为抽屉菜单 | 否 |

### 1.2 不做

找回密码（由管理员重置）、用邮箱登录、笔记/评论、排行榜、服务端执行用户代码、HTTPS。
教程内容在内容管理系统 Directus 中维护，保存后自动重建网站索引（见第 8 节）。

## 2. 内容

| 阶段 | 关卡（slug） | 状态 |
|---|---|---|
| 一 · Python 基础 | 1 Python 入门（`python-basics`）、2 Python 进阶（`python-advanced`） | 已上线 |
| 二 · 数据与数学 | 3 数据处理（`data-analysis`）、4 机器学习的数学（`ml-math`） | 已上线 |
| 三 · 机器学习 | 5 机器学习（`machine-learning`）、6 深度学习（`deep-learning`） | 已上线 |
| 四 · 大模型与 Agent（只讲概念） | 7 大模型（`llm`）、8 Agent（`agent`） | 已上线 |

8 关共 56 章、283 个可运行实例、200 道闯关题、166 道章末练习、6 道编程挑战（第 1–6 关各一道；第 7、8 关只讲概念，只考测验）。PyTorch 一章的框架代码只供阅读，不提供「尝试一下」；大模型与 Agent 的实例用 NumPy / 纯 Python 模拟，不接入真实大模型。HTML/CSS/JavaScript 教程已下线。
各关章节、挑战与上线计划见 [LEARNING-PATH.md](LEARNING-PATH.md)。

## 3. 架构

```
浏览器 ──► 宿主机 :18080 ──► web 容器（nginx :8080）──┬─ /       → Vue SPA 静态文件（构建时打入镜像）
                                                        ├─ /api/*  → api 容器 :3000（Express 5，仅 compose 内网可达）
                                                        │              ├─ SQLite /app/data/app.db（绑定挂载宿主机 ~/AI_Academy/data）
                                                        │              └─ 读取教程 → cms 容器 :8055（只读令牌）
                                                        └─ /cms/*  → cms 容器 :8055（Directus 12，教程管理后台与 API）
                                                                       ├─ SQLite /directus/database/data.db（宿主机 data/cms/database）
                                                                       └─ 内容变更 → Flow → api /api/cms/webhook → 重建索引
在线运行：iframe 沙箱 / Pyodide Web Worker，全部在浏览器内执行
```

- **server**：REST API。启动时、Directus 内容变更时及管理员触发时，从内容管理系统读取教程，建索引写入数据库；所有教程查询、搜索都走数据库。不渲染页面、不执行用户代码。
- **cms**：Directus 内容管理系统，只负责保存和编辑教程原始内容；网站访问不依赖它，它停机时网站继续使用最近一次的索引。
- **web**：负责全部页面、路由、交互和在线运行；只通过 `/api` 获取数据。
- 前端与 API 同源（开发时 Vite 代理、部署时 nginx 反向代理），因此不启用 CORS，Cookie 无需跨域。

## 4. 数据库（SQLite）

文件：`data/app.db`（不入库）。使用 Node 22 内置的 `node:sqlite`（无需编译原生模块；Ubuntu 20.04 的 glibc 2.31 无法加载 better-sqlite3 预编译包），WAL 模式，启动时按版本号执行迁移。

| 表 | 主要字段 | 说明 |
|---|---|---|
| `users` | `id`、`username`（唯一，不区分大小写）、`display_name`、`password_hash`、`role`（user/admin）、`status`（active/disabled）、`failed_logins`、`locked_until`、`created_at`、`last_login_at`、`email`（可空，非空时唯一，不区分大小写）、`registered_via`（admin/self）、`token_version`（令牌版本，加 1 即让该用户已签发的 JWT 全部失效） | 用户 |
| `email_codes` | `id`、`email`、`purpose`、`code_hash`、`ip`、`created_at`、`expires_at`、`attempts`、`consumed_at` | 邮箱验证码（只存哈希，超过 1 天的记录定时清理） |
| `revoked_tokens` | `jti`、`expires_at` | 已退出登录的 JWT（到期后定时清理） |
| `courses` | `slug`、`title`、`category`（阶段名）、`stage_summary`、`level`（关卡序号）、`icon`、`color`、`summary`、`badge`、`runner`、`status`（open/soon）、`outline`（JSON）、`quiz_size`、`quiz_pass`、`position` | 关卡（来自内容管理系统的阶段与关卡） |
| `lessons` | `id`、`course_slug`、`slug`、`title`、`position`、`html`、`text`、`examples`（JSON）、`source_path`、`source_hash`、`indexed_at` | 章节（来自内容管理系统中已发布的章节；`source_path` 记来源，如 `cms:lessons/12`） |
| `lessons_fts` | FTS5 虚拟表（`title`、`text`，`trigram` 分词） | 全文检索 |
| `progress` | `user_id`、`course_slug`、`lesson_slug`、`completed_at` | 学习进度 |
| `bookmarks` | `user_id`、`course_slug`、`lesson_slug`、`created_at` | 收藏 |
| `questions` | `course_slug`、`qid`、`lesson_slug`（空 = 闯关题库，非空 = 章末练习）、`position`、`type`（single/multi）、`question_html`、`options`（JSON）、`answer`（JSON）、`explanation_html` | 题目（来自内容管理系统的题目） |
| `challenges` | `course_slug`、`title`、`html`、`starter`、`test`、`solution`、`timeout_ms` | 编程挑战（来自关卡的编程挑战字段，`solution` 不对外提供） |
| `exercises` | `course_slug`、`eid`、`lesson_slug`、`position`、`difficulty`（easy/medium/hard）、`title`、`html`、`starter`、`test`、`solution`、`timeout_ms` | 章末编程练习（`solution` 不对外提供） |
| `quiz_attempts` | `id`、`user_id`、`course_slug`、`kind`（level/skip）、`questions`（JSON）、`started_at`、`expires_at`、`submitted_at`、`score`、`total`、`passed` | 测验记录 |
| `practice_solved` | `user_id`、`course_slug`、`qid`、`solved_at` | 已答对的章末练习 |
| `challenge_passes` | `user_id`、`course_slug`、`code`、`passed_at`、`updated_at` | 编程挑战通过记录 |
| `exercise_passes` | `user_id`、`course_slug`、`eid`、`code`、`passed_at`、`updated_at` | 编程练习通过记录 |
| `ai_requests` | `id`、`user_id`、`kind`（hint/ask）、`status`（pending/ok/failed/aborted）、`prompt_tokens`、`completion_tokens`、`created_at`、`finished_at` | AI 调用记录，用于每日限额与用量统计（不保存提问内容） |
| `meta` | `key`、`value` | 迁移版本、最后索引时间等 |

- **建索引**：从内容管理系统读取全部内容（开发时也可读取本地目录，见第 8 节），校验后渲染 Markdown、提取纯文本与实例，在一个事务内整体替换 `courses`/`lessons`/`questions`/`exercises`/`challenges` 并重建 `lessons_fts`；返回教程数、章节数、耗时。失败时回滚，旧索引保持可用。
- **搜索**：关键词 ≥ 3 个字符用 FTS5 短语匹配；1–2 个字符（如「表格」）用 `LIKE` 匹配；标题命中优先；摘要中关键词用 `<mark>` 高亮（服务端先转义 HTML 再插入标记）。
- 进度、收藏、练习、测验与挑战记录按 slug / 题目 id 关联，重建索引不会丢失用户数据。
- 解锁状态、经验值和等级不单独存表，每次由上述记录推导，规则调整后自动生效。

## 5. 用户鉴权

- **账号来源**：
  - 用户自助注册（2026-11-14 确认：完全开放，无需邀请码，必须邮箱验证）。注册账号一律为学员，接口忽略请求中的 `role`。
  - 管理员在后台创建（可不填邮箱）。首个管理员用命令行脚本创建（部署环境：`docker compose exec api node scripts/create-admin.js <用户名>`），密码从终端输入，不出现在命令行参数和代码里。
- **注册流程**：填写邮箱 → 发送验证码（6 位数字，10 分钟有效）→ 填写用户名、显示名称（可选）、验证码、密码 → 校验通过后创建账号并自动登录。
- **注册校验**：用户名为 3–32 位字母、数字、下划线，且不能使用 `admin`、`root`、`system`、`academy`、`ai_academy` 等保留名；密码 8–128 位，不能是常见弱密码、不能全为同一字符、不能包含用户名；邮箱格式校验并统一转小写，一个邮箱只能注册一个账号。
- **验证码与防滥用**：
  - 同一邮箱 60 秒内只能发送一次，每小时最多 5 次；每个 IP 每小时最多发送 10 次、提交注册 10 次；全站每天最多发送 200 封（均可通过环境变量调整）。
  - 每个验证码最多输错 5 次，超过即作废；重新获取后旧码作废；验证码只能使用一次，且只对申请时的邮箱有效。
  - 已注册的邮箱再次申请时，接口同样返回“已发送”，但只发送“该邮箱已注册”的提醒邮件，不发验证码，避免通过接口探测邮箱是否注册。
  - 表单带一个对用户隐藏的诱饵字段，被填写即拒绝（拦截简单机器人）。
  - 发信失败时返回 502，并删除这条记录，不占用冷却时间。
- **发信**：nodemailer 经 SMTP（SSL 465）发送；SMTP 账号与授权码只写在 workstation 的 `.env`（权限 600）中。未配置发信邮箱或设置 `REGISTRATION_ENABLED=false` 时，注册关闭，前端隐藏注册入口。
- **密码**：Node 内置 `scrypt`（随机 16 字节盐）哈希存储；长度 8–128；用户名 3–32 位字母、数字、下划线。
- **登录令牌（JWT）**：登录或注册成功后签发 HS256 JWT，声明为 `sub`（用户编号）、`tv`（令牌版本）、`jti`（令牌编号）、`iat`、`exp`，有效期 7 天（`JWT_TTL_DAYS`）。令牌写入 `HttpOnly`、`SameSite=Lax` 的 Cookie `token`，前端脚本读不到；API 也接受 `Authorization: Bearer <JWT>`。签名密钥取 `JWT_SECRET`，未设置时自动生成并保存在数据库 `meta` 表。
  - 校验：只接受 `alg=HS256`、`typ=JWT`，签名用常量时间比较，并检查 `exp`；通过后再查用户，要求账号为启用状态、`tv` 与用户当前 `token_version` 一致、`jti` 未被吊销。
  - 失效：退出登录时把该令牌的 `jti` 记入 `revoked_tokens`；改密、被禁用、被重置密码时 `token_version` 加 1，该用户已签发的令牌全部失效（改密的当前设备会拿到新令牌）。
- **防暴力破解**：登录接口按 IP 限流（15 分钟 10 次）；同一账号连续失败 5 次锁定 15 分钟。登录失败统一提示「用户名或密码错误」。
- **CSRF**：除 `SameSite=Lax` 外，所有写操作要求 `Content-Type: application/json`，且如带 `Origin` 头必须与站点同源。
- **权限**：未登录访问需要登录的接口返回 401；非管理员访问管理接口返回 403。管理员不能禁用或降级自己。
- **HTTP 风险说明**：按确认不上 HTTPS，密码与 Cookie 在网络上明文传输。站点不存放敏感数据，用户请勿使用与其他网站相同的密码。

## 6. 后端 API

统一前缀 `/api`，返回 JSON。错误格式：`{ "error": { "code": "NOT_FOUND", "message": "……" } }`（测验冷却时额外带 `retryAt`），配合相应 HTTP 状态码（400/401/403/404/409/415/429/500）。

| 方法与路径 | 说明 | 权限 |
|---|---|---|
| `GET /api/health` | 健康检查 | 公开 |
| `GET /api/path` | 学习地图：阶段、关卡（含状态、章节数、大纲） | 公开 |
| `GET /api/courses/:course` | 关卡信息 + 章节目录 + 测验规则、练习数、挑战标题、上一关/下一关 | 公开 |
| `GET /api/courses/:course/lessons/:lesson` | 章节：标题、HTML、上一篇/下一篇、实例列表、章末练习（不含答案）、编程练习（不含参考答案；登录后附带自己通过的代码） | 公开 |
| `GET /api/courses/:course/challenge` | 编程挑战：题面、起始代码、测试代码、时限（不含参考答案；登录后附带自己通过的代码） | 公开 |
| `POST /api/practice/check` | 判断章末练习（`course`、`id`、`answer`），返回对错与解析；登录时首次答对记经验 | 公开 |
| `GET /api/me/game` | 我的闯关状态：各关解锁/通过情况、冷却时间、经验、等级、徽章 | 登录 |
| `POST /api/courses/:course/quiz` | 开始测验（`kind`：`level` 关底测验 / `skip` 跳级测验），返回抽到的题目（不含答案） | 登录 |
| `POST /api/quiz-attempts/:id/submit` | 交卷（`answers`：每题所选选项下标数组），返回得分、逐题解析和新获得的徽章 | 登录 |
| `POST /api/courses/:course/challenge/pass` | 提交编程挑战通过记录（`code`） | 登录 |
| `POST /api/courses/:course/exercises/:id/pass` | 提交编程练习通过记录（`code`），首次通过得经验 | 登录 |
| `GET /api/courses/:course/lessons/:lesson/examples/:n` | 单个实例：语言、代码、所属章节 | 公开 |
| `GET /api/search?q=` | 搜索（`q` 1–50 字符，否则 400） | 公开 |
| `GET /api/auth/registration` | 注册是否开放、验证码冷却与有效期 | 公开 |
| `POST /api/auth/register/code` | 发送注册验证码（`email`） | 公开 |
| `POST /api/auth/register` | 注册（`username`、`displayName`、`email`、`code`、`password`），成功返回 201 并登录 | 公开 |
| `POST /api/auth/login` | 登录 | 公开 |
| `POST /api/auth/logout` | 退出 | 登录 |
| `GET /api/auth/me` | 当前用户（未登录返回 `user: null`） | 公开 |
| `POST /api/auth/password` | 修改自己的密码（需旧密码） | 登录 |
| `GET /api/me/progress` | 我的学习进度 | 登录 |
| `PUT` / `DELETE /api/me/progress/:course/:lesson` | 标记/取消已学完 | 登录 |
| `GET /api/me/bookmarks` | 我的收藏（含教程与章节标题） | 登录 |
| `PUT` / `DELETE /api/me/bookmarks/:course/:lesson` | 收藏/取消收藏 | 登录 |
| `GET /api/ai/status` | AI 功能是否开放；登录时返回今日已用/剩余次数 | 公开 |
| `POST /api/ai/hint` | AI 提示（`kind`：`challenge`/`exercise`/`example`，`course`、`lesson`、`n`、`exercise`、`code`、`output`、可选 `question`），以 NDJSON 事件流式返回 | 登录 |
| `POST /api/ai/ask` | AI 课程问答（`question`、可选 `course`/`lesson`/`history`），以 NDJSON 事件流式返回 | 登录 |
| `GET /api/admin/users` | 用户列表 | 管理员 |
| `POST /api/admin/users` | 创建用户 | 管理员 |
| `PATCH /api/admin/users/:id` | 改显示名、角色、状态，或重置密码 | 管理员 |
| `GET /api/admin/index` | 索引状态（教程数、章节数、最后索引时间、教程来源、最近一次失败原因） | 管理员 |
| `POST /api/admin/reindex` | 立即从内容管理系统重建教程索引 | 管理员 |
| `POST /api/cms/webhook` | Directus 通知内容变更（校验 `X-CMS-Secret`，防抖 3 秒后重建索引）；nginx 对外返回 404，只在 compose 内网可达 | 内网 |
| `GET /api/admin/stats` | 各关测验人次与通过率、挑战通过人数、题目正确率 | 管理员 |

**AI 接口**（2026-12-19 新增）：
- Agent 用 OpenAI Codex（`@openai/codex`，后端每次请求启动一个 `codex app-server` 子进程，经标准输入输出以 JSON-RPC 通信，用完即关），模型提供方配置为 DeepSeek 的 Responses 接口（`wire_api = "responses"`，默认 `deepseek-flash`、推理强度 `low`）。Codex 关闭 shell、图片查看、多代理、goals、skills 等内置工具和联网搜索，沙箱只读，只依据提示词作答；系统提示词通过 `thread/start` 的 `baseInstructions` 传入，`CODEX_HOME` 为每次请求单独创建、用完即删的临时目录，子进程只拿到 `PATH`、`HOME`/`CODEX_HOME`（指向该临时目录）和 `DEEPSEEK_API_KEY`。API key 只放在 `.env` 的 `DEEPSEEK_API_KEY`；未配置或 `AI_ENABLED=false` 时前端隐藏入口，接口返回 503。
- 响应为 NDJSON 流（`application/x-ndjson`，带 `X-Accel-Buffering: no`），每行一个事件：`start`（剩余次数；问答附带 `sources` 参考章节）→ `thinking` → `delta`（正文增量，逐段返回，前端依次拼接）→ `done` 或 `error`。参数错误、未登录、超限等在流开始前以普通 JSON 错误返回。
- 提示：服务端按 `course`/`lesson`/`n` 自行读取题面、初始代码、测试用例或教程原始代码，**不把参考答案发给模型**，提示词要求只给思路；学生代码截取前 12000 字符、运行结果截取后 3000 字符。
- 问答（RAG）：把已开放关卡的章节按 h2/h3 小节切块（单块约 900 字），用 Orama（`@orama/orama`）建内存全文索引并做 BM25 打分，分词器为 jieba（`@node-rs/jieba`，搜索引擎模式，英文转小写，去掉 Orama 中文停用词和“什么/怎么”等问句词）；标题命中加权（boost 2），限定章节时当前章节加权，每章最多取 2 块、共 5 块作为【课程资料】，要求模型用 [n] 标注出处。索引在内存中，随教程重建自动失效。
- 限额：每位学员每天 `AI_USER_DAILY_LIMIT` 次（默认 50，北京时间零点重置，管理员不限）、全站每天 `AI_GLOBAL_DAILY_CAP` 次、每人每分钟 `AI_PER_MINUTE_LIMIT` 次；上游失败不计次数。
- 前端用 markdown-it（`html: false`）渲染回答，外链新标签页打开，[n] 渲染为跳转到对应章节的角标。

章节 HTML 由服务端从 Markdown 生成，禁用原始 HTML 透传（markdown-it `html: false`）；实例的「尝试一下」渲染为在新标签页打开的 `/try/:course/:lesson/:n` 链接。

## 7. 前端页面与路由

| 路由 | 页面 | 权限 |
|---|---|---|
| `/` | 学习地图 | 公开 |
| `/:course` | 关卡页 | 公开 |
| `/:course/quiz` | 关底测验 / 跳级测验（`?kind=skip`） | 登录 |
| `/:course/challenge` | 编程挑战（全宽布局） | 公开（提交需登录） |
| `/:course/:lesson` | 章节阅读页（登录后显示「标记为已学完」「收藏」） | 公开 |
| `/try/:course/:lesson/:n` | 在线运行页 | 公开 |
| `/search?q=` | 搜索结果 | 公开 |
| `/login`、`/register` | 登录、注册（邮箱验证码） | 公开 |
| `/me` | 个人中心：等级、徽章墙、各关进度、收藏、修改密码 | 登录 |
| `/admin` | 管理后台：用户管理、索引管理、闯关统计 | 管理员 |
| 其他 | 404 | 公开 |

AI 课程问答不单独占路由，是全局悬浮球组件（对话保存在本标签页 sessionStorage，旧地址 `/ask` 重定向到首页）。

Vue Router history 模式；未登录访问需登录的页面跳转登录页并在登录后返回；页面标题随路由更新。通关时弹出徽章对话框。

**界面风格**（2026-11-14 确认）：参考知乎，白色卡片 + 浅灰背景，主色蓝 `#056de8`，圆角、细边框、克制的阴影；不使用 UI 组件库。

## 8. 内容管理（Directus）

教程内容不放在代码仓库和镜像中，而是存放在内容管理系统 Directus（`cms` 容器，SQLite 数据库与上传文件在宿主机 `data/cms/`），通过 `/cms/admin` 后台编辑。内容结构定义在 `server/src/cms/schema.js`，`deploy/deploy.sh` 每次部署后运行 `server/scripts/cms-setup.js`，按定义创建或更新集合、字段、关联、权限与 Flow（可重复执行）。

| 集合 | 主要字段 | 说明 |
|---|---|---|
| `stages` 阶段 | 名称、简介 | 学习地图上的阶段，拖动排序 |
| `courses` 关卡 | 所属阶段、标识（slug）、名称、图标文字、主题色、简介、通关称号、实例运行方式（`python` / `html`）、即将开放、大纲；「关底测验」组：每次抽题数（默认 10）、及格题数（默认 8）；「编程挑战」组：标题、时限（秒，默认 20）、题面、起始代码、测试代码、参考答案 | 同一阶段内拖动排序，关卡序号按阶段顺序依次编号；即将开放的关卡只需大纲；填写挑战标题即启用编程挑战 |
| `lessons` 章节 | 所属关卡、状态（已发布 / 草稿）、标识（slug）、标题、正文（Markdown） | 在关卡内拖动排序；草稿不发布 |
| `exercises` 编程练习 | 所属章节、练习编号、标题、难度（简单 / 中等 / 较难）、时限（秒，默认 10）、题面、起始代码、测试代码、参考答案 | 显示在章末练习之后，拖动排序；草稿章节的编程练习一并不发布 |
| `questions` 题目 | 所属关卡、题目编号、所属章节（可空）、题型（单选 / 多选）、题干、选项（每项文字 + 是否正确答案）、解析 | 选了章节的是该章的章末练习，留空的进入闯关题库；草稿章节的练习一并不发布 |

内容规则（建索引时校验，不通过则保留旧索引并在网站管理后台显示原因）：

- 正文中代码块语言后加 `try` 即为「实例」，渲染时附加「尝试一下 »」按钮；实例中含「预期报错」字样时，表示该实例故意演示报错。`python` 实例用 Pyodide 运行，展示 `print` 输出、报错信息和 Matplotlib 图像；不支持 `input()`。
- 关卡与章节的 slug 只能用小写字母、数字和连字符；章节 slug 在关卡内唯一，且不能使用 `quiz`、`challenge`、`skip-test`（与路由冲突）。
- 题目编号在关卡内唯一；每题 2–6 个选项，单选题恰好 1 个正确选项；题干、选项、解析支持 Markdown。闯关题库数量不得少于每次抽题数，及格题数不得大于抽题数。
- 编程挑战和编程练习的测试代码在学员代码之后、同一命名空间中运行，用 `assert` 加中文提示判定；参考答案只用于内容校验，不发给学员。
- 图片：在编辑器中上传到 Directus 文件库后插入，地址形如 `/cms/assets/<文件 id>`，任何人可读。

**发布流程**：编辑保存后，Directus Flow「教程变更后重建网站索引」调用 `http://api:3000/api/cms/webhook`（请求头带 `X-CMS-Secret`）；API 防抖 3 秒后用只读令牌 `CMS_TOKEN` 读取全部内容，校验、渲染后在一个事务内替换索引。同一时间只运行一次重建，运行中收到的通知合并为结束后的下一次。API 启动时也会重建一次，Directus 未就绪时每 15 秒重试。网站管理后台显示索引状态和最近一次失败原因，并可「立即重建索引」。

**账号与权限**：

- Directus 管理员：首次部署时自动生成，邮箱与密码在 `.env.cms`（`ADMIN_EMAIL`、`ADMIN_PASSWORD`，登录后可在 Directus 中修改）；部署脚本用 `ADMIN_TOKEN` 维护内容结构。
- 教程编辑：角色「教程编辑」，可增删改五个内容集合和文件库，不能修改结构、权限和设置；由管理员在 Directus「用户」中创建账号并分配此角色。
- 网站后端：只读账号「智学 AI 接口」，只能读取五个内容集合，令牌即 `.env` 中的 `CMS_TOKEN`。
- 公开访问：只能读取文件库中的文件（用于教程图片）。
- 授权：使用 Directus 12 免费的 Core 方案（MSCL-1.0-GPL 许可）：最多 3 个后台账号（管理员 + 2 名编辑）、25 个集合、5 个 Flow，修改历史保留 30 天，不支持字段级权限，并强制发送匿名使用统计。管理员首次登录时需设置项目所有者邮箱并接受 Directus 许可条款，授权弹窗选择「我正在使用核心计划」。

**批量导入与本地目录**：`server/scripts/cms-import.js`（`deploy/deploy.sh cms-import <容器内目录> [--replace]`）把目录格式的教程（`courses.json` + `<关卡>/NN-slug.md`、`quiz.json`、`challenge.md`、`exercises/<编号>.md`、`images/`）导入 Directus，导入后读回并与原目录逐项比对；正文用 `images/xxx.svg` 引用的图片会上传到文件库并改写地址。2026-12-22 已用它迁移原仓库中的 `content/` 目录（最后一版见提交 `6928dc2`）。`server/scripts/cms-update.js`（`deploy/deploy.sh cms-update <容器内目录> [关卡…] [--base <导出目录>] [--apply]`）用同样格式的目录增量更新已有内容：只改有差异的章节、编程练习和编程挑战，不删除内容；默认只预览。同一目录格式仍用于测试夹具（`server/test/fixtures/content/`）和不连接 Directus 的本机开发（`CMS_URL` 留空、`CONTENT_DIR` 指向目录）。

**内容校验**：`npm run check:content [关卡 slug[/章节 slug]…]` 从 Directus 读取内容（`.env` 中的 `CMS_URL`、`CMS_TOKEN`），在 Node 版 Pyodide 中运行全部实例（标注「预期报错」的必须报错），并验证每个编程挑战和编程练习「起始代码不能通过测试、参考答案必须通过测试」；加 `--dir <目录>` 改为校验本地目录。需先执行一次 `npm run build`（准备 Pyodide 与扩展包）。

## 9. 技术方案

| 部分 | 选型 |
|---|---|
| 运行环境 | Node.js 22（workstation 上 `~/.local/node`） |
| 仓库组织 | npm workspaces 单仓库：`server/`、`web/` 两个包，根目录统一脚本 |
| 后端 | Express 5、`node:sqlite`、markdown-it、gray-matter、highlight.js、express-rate-limit、nodemailer |
| 内容管理 | Directus 12（`directus/directus:12.8.0`，SQLite）；后端用 `@directus/sdk` 读取内容、维护结构 |
| AI 助教 | OpenAI Codex（`@openai/codex` 的 app-server，模型经 DeepSeek Responses 接口）；RAG 检索用 Orama（`@orama/orama`）+ jieba（`@node-rs/jieba`） |
| 前端 | Vue 3、Vite、Vue Router（JavaScript，不用 UI 组件库，手写知乎风格蓝色主题 CSS） |
| 编辑器 | CodeMirror 6（HTML/CSS/JS/Python 语言包） |
| Python 运行 | Pyodide 0.26.x，在 Web Worker 中运行；NumPy、Pandas、SciPy、scikit-learn、Matplotlib 及依赖共 18 个包（约 131 MB）在构建时按 lock 文件的 sha256 校验后下载、gzip 预压缩并打入镜像，按 `import` 按需加载 |
| 测试 | 后端接口用 `node:test` + 原生 `fetch`，使用临时数据库 |
| 部署 | Docker Compose：`api`（node:22-slim）+ `web`（nginx:stable-alpine，多阶段构建前端） |

目录结构：

```
AI_Academy/
  package.json          # workspaces + 根脚本（dev / build / test / create-admin / check:content）
  AGENTS.md             # AI 代理协作约束
  assets/icon.svg       # 网站图标
  .env.example          # 可配置项示例（无敏感信息）
  scripts/check-content.mjs  # 内容校验（运行全部实例与挑战）
  server/
    src/app.js  src/server.js  src/config.js  src/db.js
    src/content/（读取、校验、索引教程）  src/cms/（Directus 内容结构与客户端）
    src/auth/  src/routes/  src/ai/（Codex 调用、RAG 检索）  src/mail.js
    scripts/create-admin.js  scripts/cms-setup.js  scripts/cms-import.js
    test/fixtures/content/  # 目录格式的测试教程
    test/*.test.js
  web/
    src/main.js  src/router.js  src/api.js  src/session.js
    src/views/*.vue  src/components/*.vue  src/runners/*
    public/py-worker.js
    public/pyodide/     # 构建时生成（核心文件 + 扩展包），不入库
    scripts/fetch-pyodide-packages.js  # 下载扩展包到 web/.pyodide-cache（不入库）
  Dockerfile            # 多阶段：deps → pyodide（下载扩展包）→ build（跑测试、构建前端）→ api / web
  compose.yaml          # compose 项目 ai_academy：api + web + cms
  deploy/               # 容器内 nginx 配置、部署脚本
  data/                 # 网站数据库 app.db 与 Directus 数据 cms/，不入库
  docs/SPEC.md  docs/LEARNING-PATH.md
  docs/architecture/     # 架构图（SVG 源文件 + PNG）
```

## 10. 在线运行与安全

- 所有用户代码只在**浏览器端**执行，服务器不执行任何用户代码。
- HTML/CSS/JS（运行方式保留，当前没有使用它的关卡）：结果放在 `<iframe sandbox="allow-scripts allow-modals">`（不带 `allow-same-origin`），用 `srcdoc` 注入，无法访问本站 Cookie、存储和页面。
- Python：在 Web Worker 中运行 Pyodide；超时（实例 10 秒，编程练习和编程挑战按 `timeout` 设置，从 Pyodide 和所需包加载完成后开始计时）后终止 Worker 并提示；输出超过 100 KB 截断。Matplotlib 使用 Agg 后端，`plt.show()` 时把图像转成 PNG 显示。
- Pyodide 首次加载约 10 MB，首次使用数据分析包时再按需下载（nginx 以 gzip 预压缩文件提供），运行页显示加载状态，之后由浏览器缓存。
- 编程练习和编程挑战在浏览器判题，可被伪造；测验答案只在服务端，交卷后才返回解析。

## 11. 非功能要求

- 页面不依赖任何外部 CDN。
- 前端加载数据时显示加载状态，API 失败时显示错误提示和重试入口。
- 支持最近两年的 Chrome / Edge / Safari / Firefox。

## 12. 运行、部署与代码管理

- **开发与部署全程在 workstation 上进行**（2026-11-14 确认），不在其他机器开发、安装依赖或运行服务。项目目录 `workstation:~/AI_Academy`，Node.js 位于 `~/.local/node/bin`。
- **开发**：根目录 `npm run dev` 同时启动 server（`127.0.0.1:3000`）和 Vite（`127.0.0.1:5173`，`/api` 代理到 3000）；只监听本机，用 `ssh -L 5173:127.0.0.1:5173 workstation` 访问。
- **公网部署**：访问地址 **`http://workstation.beinggod.top:18080`**（运营商封锁 80/443/8080，实测 18080 可从外网访问）。
  - **Docker 部署**（2026-11-14 确认）：compose 项目名 `ai_academy`，独立网络，不影响同机的 travel-agent 容器。
    - `web` 容器：nginx 监听容器内 8080，映射到宿主机 `${AI_ACADEMY_PORT:-18080}`；`/api/` 反代到 `api:3000`，SPA 路由回退到 `index.html`。
    - `api` 容器：以 `node`（uid 1000，与宿主机 beinggod 一致）运行，不对外发布端口；`./data` 绑定挂载到 `/app/data`，数据库随宿主机目录保留；通过 `http://cms:8055` 读取教程。
    - `cms` 容器：官方镜像 `directus/directus:12.8.0`，以 uid 1000 运行，不对外发布端口，经 nginx `/cms/` 访问（`PUBLIC_URL` 默认 `http://workstation.beinggod.top:18080/cms`，可用 `CMS_PUBLIC_URL` 修改）；数据库与上传文件在 `data/cms/`；关闭 MCP 与 AI 功能；密钥与管理员账号只从 `.env.cms` 注入，看不到 `.env` 中的其他密钥。
    - 三个容器均为只读根文件系统、`cap_drop: ALL`、`no-new-privileges`、带健康检查、`restart: unless-stopped`（随 Docker 开机自启），日志轮转 10 MB × 3。
    - API 设置 `TRUST_PROXY=uniquelocal`，以便按真实客户端 IP 限流。
    - 镜像构建阶段运行全部测试，测试失败则不产出镜像。教程内容不在镜像中，在 Directus 中修改后无需重新部署。
    - Docker Hub 在国内不可直连：`deploy/deploy.sh` 经镜像站 `dockerproxy.net` 拉取 `node:22-slim`、`nginx:stable-alpine`、`directus/directus` 并打成官方标签；不修改 Docker daemon 配置（避免重启影响其他容器）。npm 依赖走 lock 文件中的 npmmirror 地址。
  - 部署脚本 `deploy/deploy.sh`：生成缺少的密钥（`.env` 中的 `CMS_TOKEN`、`CMS_WEBHOOK_SECRET`，`.env.cms` 中 Directus 的 `KEY`、`SECRET`、管理员账号与令牌）→ 准备基础镜像 → `docker compose build`（含测试）→ `docker compose up -d` → 等待健康检查 → 在 api 容器中运行 `cms-setup.js` 同步内容结构。
  - 宿主机原有的 systemd 服务和宿主机 nginx 已停用（2026-11-14）。
  - nginx 转发时须保留带端口的 Host（`proxy_set_header Host $http_host`），否则 API 的同源校验会拒绝所有写请求。
  - 已于 2026-11-14 部署上线，首个管理员账号为 `admin`（密码由用户设置，不记录在任何文件中）。
- **代码托管**（2026-12-19 起）：GitHub 公开仓库 `BeingGod/AI_Academy`，remote 为 `git@github.com:BeingGod/AI_Academy.git`，workstation 用 SSH 密钥推送。
  - 原 shuishan GitLab 仓库已废弃，不再推送。
  - 仓库公开：密钥、令牌、密码只放在被忽略的 `.env` 或权限 600 的本地文件中，提交前检查暂存区。
- **不得影响同机其他项目**（如 `travel-agent`），不修改其端口、配置与容器。

## 13. 敏感信息管理

- API key、令牌、用户密码等敏感信息**不得**出现在代码、配置文件、文档、提交说明、git 历史或 remote URL 中（2026-11-14 确认）。
- 运行时配置放在项目根目录的 `.env`，Directus 的密钥与管理员账号放在 `.env.cms`（均被 `.gitignore`、`.dockerignore` 忽略，权限 600），仓库只提交不含真实值的 `.env.example`。
- 数据目录 `data/`（网站数据库、Directus 数据库与上传文件）不入库；网站管理员初始密码只在创建时从终端输入。
- 提交前检查暂存区（`git diff --cached`）；如误提交敏感信息，立即作废对应凭据，并清理历史后再推送。

## 14. 验收标准

1. 首页学习地图显示 4 个阶段、8 关，全部可进入；标为「即将开放」的关卡只显示大纲。
2. 每章左侧目录高亮当前章节，上一篇/下一篇可连续读完整门教程。
3. 每个已开放关卡至少 6 章、3 个「尝试一下」实例，每章都有章末练习；修改代码后运行结果随之变化；NumPy/Pandas/Matplotlib 代码可运行并显示图像；`npm run check:content` 全部通过。
4. Python 实例能输出结果；死循环代码 10 秒后被终止并提示，页面不卡死。
5. 搜索「列表」「字典」「DataFrame」等关键词能找到对应章节，搜索走数据库。
6. 在 Directus 中修改并保存章节后，几秒内页面和搜索结果随之更新；章节存为草稿后不再出现在网站上；内容不合规时保留旧索引，网站管理后台显示失败原因。
7. 未登录可阅读和运行；登录后可标记进度、收藏，个人中心显示进度与收藏；退出后无法访问个人中心。
8. 管理员可创建用户、禁用用户（被禁用用户立即被登出且无法登录）、重置密码；普通用户访问管理接口返回 403。
9. 同一账号连续输错 5 次密码后被临时锁定。
10. 后端每个 API 至少一个正常用例和一个错误用例。
11. 从外网访问 `http://workstation.beinggod.top:18080` 可正常使用全部功能；API 端口不对外暴露；重启 workstation 后容器自动恢复。
12. 访客可用邮箱验证码完成注册并自动登录；验证码错误、过期、复用、超频均被拒绝；保留用户名与弱密码被拒绝。
13. 第 1 关默认解锁；通过关底测验（10 题对 8 题）和编程挑战（第 7、8 关只需测验）后获得徽章与经验并解锁下一关，通过第 8 关提示全部完成；未解锁的关卡不能开始测验；测验未通过需冷却 10 分钟；跳级测验通过后直接解锁对应关卡。

## 15. 已确认事项

1. 无框架要求；代码提交到 GitHub（`BeingGod/AI_Academy`）。
2. 首批教程：HTML、CSS、JavaScript、Python（已被第 12 条取代）。
3. 网站名称：智学 AI。
4. 前后端分离（2026-11-14）。
5. 开发与部署全程在 workstation 上进行（2026-11-14）。
6. 敏感信息不进代码和 git 历史（2026-11-14）。
7. 数据库：SQLite；用于用户鉴权与教程索引，搜索走数据库（2026-11-14）。
8. 学习进度、收藏、管理后台都做（2026-11-14）；账号来源见第 11 条。
9. 公网部署到 `workstation.beinggod.top`，端口 18080，不上 HTTPS（2026-11-14）。
10. 采用 Docker 部署（2026-11-14）。
11. 完全开放注册，不用邀请码；注册须填写邮箱并通过邮箱验证码验证（2026-11-14）。
12. 学习内容改为 Python、机器学习、AI、大模型、Agent，采用逐级闯关；大模型与 Agent 只讲概念；HTML/CSS/JS 下线；章节自由阅读、只锁关底挑战；不做排行榜；分批上线：先上线第 1–3 关，再上线第 4、5 关，然后上线第 6 关，最后上线第 7、8 关（2026-11-14）。
13. 界面参考知乎，蓝色主题（2026-11-14）。
14. 教程内容改由内容管理系统 Directus 管理，不再放在代码仓库和镜像中；保存后自动更新网站（2026-12-22）。
15. 第 1–6 关教程补充讲解、常见错误、综合案例、示意图和章末编程练习（2026-12-22）。
