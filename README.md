<img src="assets/icon.svg" width="64" height="64" alt="">

# 智学 AI

## 架构

![分层架构图](docs/architecture/A-layered.png)

## 部署

需要 Docker 和 Docker Compose（项目名 `ai_academy`），普通用户执行，不需要 sudo。

1. 准备配置：

   ```bash
   cp -n .env.example .env && chmod 600 .env
   ```

   按需填写 `.env`：发注册验证码邮件用 `SMTP_*`、`MAIL_FROM`，AI 助教用 `DEEPSEEK_API_KEY`。不配置时，对应功能自动关闭。其余配置项的说明见 `.env.example`。`.env` 不要提交。

2. 构建并启动：

   ```bash
   deploy/deploy.sh            # 构建镜像（含测试）→ 启动/更新容器 → 等待健康检查
   deploy/deploy.sh refresh    # 同上，并重新拉取最新的基础镜像
   ```

   启动后访问 `http://<主机>:18080`（端口可用 `AI_ACADEMY_PORT` 修改）。基础镜像经 `dockerproxy.net` 拉取，可用环境变量 `DOCKER_MIRROR` 更换。

3. 创建首个管理员（密码从终端输入，不回显）：

   ```bash
   docker compose exec api node scripts/create-admin.js <用户名>           # 创建
   docker compose exec api node scripts/create-admin.js <用户名> --reset   # 重置密码
   ```

- 修改 `.env` 后执行 `docker compose up -d` 生效；更新代码或教程后执行 `git pull && deploy/deploy.sh`。
- 数据库在 `data/app.db`，`docker compose down` 不会删除。备份时先执行 `docker compose stop api`，复制 `data/` 目录，再执行 `docker compose start api`。
- 常用命令：`docker compose ps`、`docker compose logs -f api`、`docker compose restart api`。
