#!/usr/bin/env bash
# Docker 部署脚本（在 workstation 上以 beinggod 执行，无需 sudo）
#   deploy/deploy.sh          准备密钥与基础镜像 → 构建（含测试）→ 启动/更新容器 → 等待健康检查 → 初始化内容管理系统
#   deploy/deploy.sh refresh  同上，并重新拉取基础镜像
#   deploy/deploy.sh images   只准备基础镜像
#   deploy/deploy.sh status   查看容器状态
#   deploy/deploy.sh cms-import / cms-update   批量导入 / 增量更新教程内容（用法见 server/scripts/ 下同名脚本）
# Docker Hub 在国内不可直连，基础镜像经 DOCKER_MIRROR（默认 dockerproxy.net）拉取后打成官方标签。
# 首次部署时自动生成随机密钥：.env（CMS_TOKEN、CMS_WEBHOOK_SECRET）、.env.cms（Directus 的 KEY、SECRET、管理员账号与令牌），权限 600。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MIRROR="${DOCKER_MIRROR:-dockerproxy.net}"
CMS_IMAGE="directus/directus:${CMS_IMAGE_TAG:-12.8.0}"
BASE_IMAGES=(node:22-slim nginx:stable-alpine "$CMS_IMAGE")
cd "$ROOT"

ensure_images() {
  for image in "${BASE_IMAGES[@]}"; do
    if [[ "${1:-}" != "--refresh" ]] && docker image inspect "$image" >/dev/null 2>&1; then
      continue
    fi
    local source="$MIRROR/$image"
    [[ "$image" == */* ]] || source="$MIRROR/library/$image"
    echo "拉取基础镜像 $image（经 $MIRROR）"
    docker pull -q "$source"
    docker tag "$source" "$image"
  done
}

random_secret() {
  od -An -N32 -tx1 /dev/urandom | tr -d ' \n'
}

# 文件中没有该项或值为空时，写入给定值（不会覆盖已有值）
ensure_setting() {
  local file="$1" name="$2" value="$3"
  touch "$file"
  chmod 600 "$file"
  if grep -q "^$name=." "$file"; then
    return 0
  elif grep -q "^$name=$" "$file"; then
    sed -i "s|^$name=$|$name=$value|" "$file"
  else
    printf '%s=%s\n' "$name" "$value" >>"$file"
  fi
}

ensure_secrets() {
  ensure_setting .env CMS_TOKEN "$(random_secret)"
  ensure_setting .env CMS_WEBHOOK_SECRET "$(random_secret)"
  ensure_setting .env.cms KEY "$(random_secret)"
  ensure_setting .env.cms SECRET "$(random_secret)"
  ensure_setting .env.cms ADMIN_EMAIL "admin@example.com"
  ensure_setting .env.cms ADMIN_PASSWORD "$(random_secret | cut -c1-24)"
  ensure_setting .env.cms ADMIN_TOKEN "$(random_secret)"
}

# 在 api 容器中运行 CMS 脚本；Directus 管理员令牌只通过环境变量传入，不出现在命令行
run_cms_script() {
  local token
  token=$(sed -n 's/^ADMIN_TOKEN=//p' .env.cms)
  CMS_ADMIN_TOKEN="$token" docker compose exec -T -e CMS_ADMIN_TOKEN api node scripts/"$@"
}

wait_healthy() {
  for _ in $(seq 1 60); do
    local api web cms
    api=$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q api)" 2>/dev/null || true)
    web=$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q web)" 2>/dev/null || true)
    cms=$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q cms)" 2>/dev/null || true)
    if [[ "$api" == healthy && "$web" == healthy && "$cms" == healthy ]]; then
      echo "部署完成：http://workstation.beinggod.top:${AI_ACADEMY_PORT:-18080}"
      return 0
    fi
    sleep 2
  done
  echo "容器未在 120 秒内变为 healthy：" >&2
  docker compose ps >&2
  docker compose logs --tail 30 >&2
  return 1
}

deploy() {
  ensure_secrets
  ensure_images "$@"
  mkdir -p data/cms/database data/cms/uploads
  chmod 700 data
  docker compose build
  docker compose up -d --remove-orphans
  wait_healthy
  run_cms_script cms-setup.js
  docker image prune -f --filter "label=com.docker.compose.project=ai_academy" >/dev/null || true
}

case "${1:-deploy}" in
  deploy) deploy ;;
  refresh) deploy --refresh ;;
  images) ensure_images --refresh ;;
  status) docker compose ps ;;
  cms-import) shift; run_cms_script cms-import.js "$@" ;;
  cms-update) shift; run_cms_script cms-update.js "$@" ;;
  *) echo "用法：$0 [deploy|refresh|images|status|cms-import|cms-update]" >&2; exit 2 ;;
esac
