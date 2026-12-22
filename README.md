<img src="assets/icon.svg" width="64" height="64" alt="">

# 智学 AI

仿菜鸟教程的编程自学网站：Python → 数据处理 → 机器学习 → 深度学习 → 大模型 → Agent 的 8 关闯关路线，图文教程中的实例可在浏览器中在线运行（含 NumPy、Pandas、scikit-learn、Matplotlib），每关有章末练习和关底测验，第 1–6 关另有编程挑战（大模型与 Agent 两关只讲概念）。前后端分离：Vue 3 + Vite 前端，Express 5 + SQLite（`node:sqlite`）后端，使用 Docker Compose 部署。

- 线上地址：<http://workstation.beinggod.top:18080>
- 需求与设计：[docs/SPEC.md](docs/SPEC.md)；闯关路线：[docs/LEARNING-PATH.md](docs/LEARNING-PATH.md)

## 工作规则（必读）

1. **开发与部署全程在 workstation 上进行**：`ssh workstation`，项目目录 `~/AI_Academy`，Node.js 在 `~/.local/node/bin`（先执行 `export PATH=$HOME/.local/node/bin:$PATH`）。不要在其他机器上开发、安装依赖或运行服务。
2. **敏感信息不得进入任何他人可访问的地方**：API key、令牌、用户密码等不得写入代码、配置文件、文档、提交说明、git 历史或 remote URL。需要时放在被忽略的 `.env`（权限 600）或环境变量中。提交前用 `git diff --cached` 检查；一旦误提交，立即作废对应凭据并清理历史。
3. 不要影响同机其他项目（如 `~/travel-agent`）的端口、配置和容器。

## 目录

```
content/   教程内容（courses.json + <关卡>/NN-slug.md、quiz.json、challenge.md）
scripts/   内容校验脚本 check-content.mjs
server/    API 服务（Express 5、node:sqlite）及测试
web/       前端（Vue 3、Vite、CodeMirror 6、Pyodide）
deploy/    容器内 nginx 配置、部署脚本
Dockerfile、compose.yaml   Docker 镜像与编排
data/      SQLite 数据库（不入库）
docs/      规格说明
```

## 开发

```bash
cd ~/AI_Academy
export PATH=$HOME/.local/node/bin:$PATH
npm ci
cp -n .env.example .env && chmod 600 .env   # 按需修改，不要提交
npm run dev        # API 127.0.0.1:3000 + Vite 127.0.0.1:5173
npm test           # 后端测试（含正式教程内容校验）
npm run build      # 构建前端（首次会下载约 131 MB 的 Pyodide 扩展包到 web/.pyodide-cache）
npm run check:content   # 在 Pyodide 中运行全部实例和编程挑战（需先 build）
```

开发服务只监听本机，在自己电脑上用 `ssh -L 5173:127.0.0.1:5173 workstation` 后访问 <http://localhost:5173>。

## 账号

访客可以在 `/register` 用邮箱验证码自助注册，注册后是学员身份。注册依赖发信邮箱：在 `.env` 中填写 `SMTP_HOST`、`SMTP_PORT`、`SMTP_USER`、`SMTP_PASS`、`MAIL_FROM`（见 `.env.example`；QQ 邮箱的 `SMTP_PASS` 是邮箱设置里生成的授权码），然后执行 `docker compose up -d` 生效。未配置时注册入口显示“暂未开放”。如遇刷号，在 `.env` 中设 `REGISTRATION_ENABLED=false` 再执行 `docker compose up -d` 即可临时关闭注册。

本机开发调试注册时，可设 `MAIL_TRANSPORT=log`，验证码会打印在 API 日志里，不真正发信。

首个管理员在 workstation 上创建，密码从终端输入（不回显），不会出现在命令行或历史记录中：

```bash
cd ~/AI_Academy
docker compose exec api node scripts/create-admin.js <用户名>           # 创建管理员
docker compose exec api node scripts/create-admin.js <用户名> --reset   # 忘记密码时重置
```

本机开发环境用 `npm run create-admin -- <用户名>`，写入的是同一个 `data/app.db`。

其他用户由管理员在网站「管理后台」创建。

## AI 助教

在线运行页和编程挑战页的「🤖 AI 提示」、页面右下角的「AI 课程问答」悬浮球由 OpenAI Codex Agent（模型为 DeepSeek）提供，需要登录使用。在 `.env` 中填写 `DEEPSEEK_API_KEY`（只能写在 `.env` 里，绝不提交），执行 `docker compose up -d` 生效；未配置时这些入口自动隐藏。每人每天次数、全站上限、模型与推理强度等见 `.env.example` 中的 `AI_*`、`DEEPSEEK_*` 配置。临时关闭：设 `AI_ENABLED=false` 后执行 `docker compose up -d`。

## 编写教程

内容格式的完整说明见 [SPEC 第 8 节](docs/SPEC.md#8-内容格式)，下面是要点。

1. **关卡**在 `content/courses.json` 中登记（阶段、顺序、图标、颜色、称号、`runner`、测验规则）。尚未写好的关卡设 `"comingSoon": true` 并给出 `outline` 大纲。
2. **章节**：在 `content/<关卡>/` 下新增 `NN-slug.md`，文件头写 `title`。代码块语言后加 `try` 即生成「尝试一下」实例；故意演示报错的实例要在代码中写上「预期报错」。

   ````markdown
   ---
   title: 字典与集合
   ---
   # 字典与集合

   ```python try
   student = {"name": "张三"}
   print(student["name"])
   ```
   ````

3. **题库** `content/<关卡>/quiz.json`：带 `lesson` 的题是该章的章末练习（每章 2–3 道），不带的进入闯关题库（不少于每次抽题数，建议 ≥ 20 道）。

   ```json
   { "questions": [
     { "id": "p-loops-1", "lesson": "loops", "question": "…", "options": ["A", "B"], "answer": 1, "explanation": "…" },
     { "id": "q-1", "type": "multi", "question": "…", "options": ["A", "B", "C"], "answer": [0, 2], "explanation": "…" }
   ] }
   ```

4. **编程挑战** `content/<关卡>/challenge.md`：front matter 写 `title`、`timeout`（秒）；正文是题面，加上 ` ```python starter `、` ```python test `（用 `assert` 加中文提示）和 ` ```python solution ` 三个代码块。
5. 写完后执行 `npm test` 和 `npm run check:content <关卡 slug>`，确认实例都能运行、起始代码不能通过测试、参考答案能通过测试。
6. 教程内容打包在镜像里，修改后执行 `deploy/deploy.sh` 重新部署即可（API 启动时自动重建索引）。

## 提交代码

仓库：GitHub 公开仓库 [BeingGod/AI_Academy](https://github.com/BeingGod/AI_Academy)，workstation 通过 SSH 推送（remote `git@github.com:BeingGod/AI_Academy.git`）。原 shuishan GitLab 仓库已废弃，不再向其推送。仓库公开，提交前务必检查暂存区中没有任何密钥或密码。

## 部署

使用 Docker Compose（项目名 `ai_academy`），以 beinggod 执行，无需 sudo：

```bash
cd ~/AI_Academy
git pull
deploy/deploy.sh            # 准备基础镜像 → 构建镜像（含测试）→ 启动/更新容器 → 等待健康检查
deploy/deploy.sh refresh    # 同上，并重新拉取最新的基础镜像
```

- 两个容器：`web`（nginx，对外 `18080` → 容器 `8080`，内含前端静态文件）和 `api`（Node，仅 compose 内网可达）。
- Docker Hub 在国内不可直连，脚本经 `dockerproxy.net` 拉取基础镜像（可用环境变量 `DOCKER_MIRROR` 更换）。不要为此修改 Docker daemon 配置，重启 Docker 会影响同机其他项目的容器。
- 常用命令：`docker compose ps`、`docker compose logs -f api`、`docker compose restart api`、`docker compose down`。
- 数据库在宿主机 `data/app.db`（挂载到 api 容器的 `/app/data`），`docker compose down` 不会删除数据。备份：先 `docker compose stop api`，复制 `data/` 目录，再 `docker compose start api`。
