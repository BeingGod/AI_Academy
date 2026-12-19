#!/usr/bin/env bash
# Docker 部署脚本（在 workstation 上以 beinggod 执行，无需 sudo）
#   deploy/deploy.sh          拉取基础镜像 → 构建（含测试）→ 启动/更新容器 → 等待健康检查
#   deploy/deploy.sh images   只准备基础镜像
#   deploy/deploy.sh status   查看容器状态
# Docker Hub 在国内不可直连，基础镜像经 DOCKER_MIRROR（默认 dockerproxy.net）拉取后打成官方标签。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MIRROR="${DOCKER_MIRROR:-dockerproxy.net}"
BASE_IMAGES=(node:22-slim nginx:stable-alpine)
cd "$ROOT"

ensure_images() {
  for image in "${BASE_IMAGES[@]}"; do
    if [[ "${1:-}" != "--refresh" ]] && docker image inspect "$image" >/dev/null 2>&1; then
      continue
    fi
    echo "拉取基础镜像 $image（经 $MIRROR）"
    docker pull -q "$MIRROR/library/$image"
    docker tag "$MIRROR/library/$image" "$image"
  done
}

wait_healthy() {
  for _ in $(seq 1 30); do
    local api web
    api=$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q api)" 2>/dev/null || true)
    web=$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q web)" 2>/dev/null || true)
    if [[ "$api" == healthy && "$web" == healthy ]]; then
      echo "部署完成：http://workstation.beinggod.top:${AI_ACADEMY_PORT:-18080}"
      return 0
    fi
    sleep 2
  done
  echo "容器未在 60 秒内变为 healthy：" >&2
  docker compose ps >&2
  docker compose logs --tail 30 >&2
  return 1
}

deploy() {
  ensure_images "$@"
  mkdir -p data
  chmod 700 data
  docker compose build
  docker compose up -d --remove-orphans
  wait_healthy
  docker image prune -f --filter "label=com.docker.compose.project=ai_academy" >/dev/null || true
}

case "${1:-deploy}" in
  deploy) deploy ;;
  refresh) deploy --refresh ;;
  images) ensure_images --refresh ;;
  status) docker compose ps ;;
  *) echo "用法：$0 [deploy|refresh|images|status]" >&2; exit 2 ;;
esac
