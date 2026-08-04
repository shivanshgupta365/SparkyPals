#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "DATABASE_URL is required" >&2
  exit 1
fi

BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
FILE_PATH="${BACKUP_DIR}/sparkypals-${TIMESTAMP}.dump"

mkdir -p "${BACKUP_DIR}"
pg_dump "${DATABASE_URL}" --format=custom --file="${FILE_PATH}"
echo "Backup created: ${FILE_PATH}"

if command -v mc >/dev/null 2>&1 && [[ -n "${MINIO_ENDPOINT:-}" ]] && [[ -n "${MINIO_ROOT_USER:-}" ]] && [[ -n "${MINIO_ROOT_PASSWORD:-}" ]] && [[ -n "${MINIO_BUCKET:-}" ]]; then
  mc alias set sparky-minio "${MINIO_ENDPOINT}" "${MINIO_ROOT_USER}" "${MINIO_ROOT_PASSWORD}" >/dev/null
  mc mb --ignore-existing "sparky-minio/${MINIO_BUCKET}" >/dev/null
  mc cp "${FILE_PATH}" "sparky-minio/${MINIO_BUCKET}/postgres/${TIMESTAMP}.dump" >/dev/null
  echo "Backup uploaded to MinIO bucket ${MINIO_BUCKET}"
fi
