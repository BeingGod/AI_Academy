# AI 协作约束

在本仓库工作的 AI 代理必须遵守以下约束。

## 环境

- 开发和部署都在 workstation 上进行：`ssh workstation`，项目目录 `~/AI_Academy`。Node.js 在 `~/.local/node/bin`，使用前先执行 `export PATH=$HOME/.local/node/bin:$PATH`。不要在其他机器上开发、安装依赖或运行服务。
- Docker Compose 项目名为 `ai_academy`。不要影响同机其他项目（如 `~/travel-agent`）的端口、配置和容器。
- 不要修改 Docker daemon 配置：重启 Docker 会影响同机其他容器。拉取镜像需要换源时用 `DOCKER_MIRROR`。

## 敏感信息

- API key、令牌、用户密码等不得写入代码、配置文件、文档、提交说明、git 历史或 remote URL。需要时放在被 `.gitignore` 忽略的 `.env`（权限 600）里，或用环境变量传入。
- 仓库是公开的。提交前用 `git diff --cached` 检查暂存区里有没有敏感信息；一旦误提交，立即告诉用户，并作废对应凭据。

## 内容与命名

- 项目里不得出现原所属学校的中英文名称或缩写。

## 提交与验证

- 代码推送到 GitHub `git@github.com:BeingGod/AI_Academy.git`。旧的 shuishan GitLab 仓库已废弃，不再推送。
- 提交前执行 `npm test`。改了教程内容的话，先执行 `npm run build`，再执行 `npm run check:content <关卡 slug>`。
- 需求、设计和内容格式见 [docs/SPEC.md](docs/SPEC.md)，闯关路线见 [docs/LEARNING-PATH.md](docs/LEARNING-PATH.md)。
