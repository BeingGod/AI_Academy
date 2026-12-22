<img src="assets/icon.svg" width="64" height="64" alt="">

# 智学 AI

## 架构

![分层架构图](docs/architecture/A-layered.png)

## 部署

需要 Docker 和 Docker Compose（项目名 `ai_academy`），普通用户执行，不需要 sudo。共三个容器：`web`（nginx，对外端口 18080）、`api`（网站后端）、`cms`（内容管理系统 Directus，用来编辑教程）。

1. 准备配置：

   ```bash
   cp -n .env.example .env && chmod 600 .env
   ```

   按需填写 `.env`：发注册验证码邮件用 `SMTP_*`、`MAIL_FROM`，AI 助教用 `DEEPSEEK_API_KEY`。不配置时，对应功能自动关闭。其余配置项的说明见 `.env.example`。内容管理系统的令牌和 Directus 的密钥（`.env.cms`）由部署脚本首次运行时自动生成。`.env`、`.env.cms` 都不要提交。

2. 构建并启动：

   ```bash
   deploy/deploy.sh            # 生成缺少的密钥 → 构建镜像（含测试）→ 启动/更新容器 → 等待健康检查 → 同步内容管理系统的结构
   deploy/deploy.sh refresh    # 同上，并重新拉取最新的基础镜像
   ```

   启动后访问 `http://<主机>:18080`（端口可用 `AI_ACADEMY_PORT` 修改），教程管理后台在 `http://<主机>:18080/cms/admin`（对外地址用 `CMS_PUBLIC_URL` 修改）。基础镜像经 `dockerproxy.net` 拉取，可用环境变量 `DOCKER_MIRROR` 更换。

3. 创建首个网站管理员（密码从终端输入，不回显）：

   ```bash
   docker compose exec api node scripts/create-admin.js <用户名>           # 创建
   docker compose exec api node scripts/create-admin.js <用户名> --reset   # 重置密码
   ```

4. 登录教程管理后台：账号是 `.env.cms` 中的 `ADMIN_EMAIL`、`ADMIN_PASSWORD`。首次登录按提示设置项目所有者邮箱并接受 Directus 许可条款，授权弹窗选「我正在使用核心计划」（免费）。之后可在「用户」中为编辑创建账号，角色选「教程编辑」（免费方案最多 3 个后台账号）。

5. 新部署的内容管理系统是空的。已有目录格式的教程（`courses.json` + 各关目录）时，可以批量导入：把目录放到 `data/import/`，再执行

   ```bash
   deploy/deploy.sh cms-import /app/data/import [--replace]
   ```

- 教程在管理后台编辑，保存后网站几秒内自动更新，不需要重新部署；更新代码后执行 `git pull && deploy/deploy.sh`。修改 `.env` 后执行 `docker compose up -d` 生效。
- 数据都在 `data/`（网站数据库 `app.db`，教程数据库和上传文件 `cms/`），`docker compose down` 不会删除。备份时先执行 `docker compose stop api cms`，复制 `data/` 目录，再执行 `docker compose start api cms`。
- 常用命令：`docker compose ps`、`docker compose logs -f api`、`docker compose logs -f cms`、`docker compose restart api`。
