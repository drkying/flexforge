#!/bin/sh
set -e

echo "[flexforge] 执行数据库迁移…"
i=0
until node /prisma-cli/node_modules/prisma/build/index.js migrate deploy --schema ./prisma/schema.prisma; do
  i=$((i + 1))
  if [ "$i" -ge 15 ]; then
    echo "[flexforge] 数据库迁移失败，退出" >&2
    exit 1
  fi
  echo "[flexforge] 数据库暂不可用，3 秒后重试（$i/15）…"
  sleep 3
done

echo "[flexforge] 写入初始风格数据（幂等）…"
node ./prisma/seed.mjs || echo "[flexforge] 种子数据写入失败，跳过" >&2

echo "[flexforge] 启动应用"
exec "$@"
