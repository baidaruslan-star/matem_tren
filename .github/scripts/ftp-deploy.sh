#!/usr/bin/env bash
# Завантажує зібраний сайт на FTP-хостинг: ftp-deploy.sh <папка зі збіркою>
# Змінні: FTP_HOST, FTP_USER, LFTP_PASSWORD, FTP_DIR; FTP_ALLOW_PLAIN=true дозволяє FTP без шифрування.
# Зайві файли на хостингу не видаляються.
set -euo pipefail
export LC_ALL=C.UTF-8 # інакше ламаються кириличні назви файлів
src=$1
for name in FTP_HOST FTP_USER LFTP_PASSWORD FTP_DIR; do
  if [ -z "${!name:-}" ]; then echo "::error::Не задано $name"; exit 1; fi
done
[ -f "$src/index.html" ] || { echo "::error::У $src немає index.html"; exit 1; }

force_tls=true
if [ "${FTP_ALLOW_PLAIN:-}" = true ]; then force_tls=false; fi

quote() { local s=${1//\\/\\\\}; printf '"%s"' "${s//\"/\\\"}"; }

# index.html іде останнім: доти відвідувачі бачать попередню версію цілою.
lftp -f /dev/stdin <<EOF
set cmd:fail-exit true
set net:max-retries 3
set net:timeout 30
set ftp:ssl-force $force_tls
set ftp:ssl-protect-data true
open --env-password -u $(quote "$FTP_USER") $(quote "ftp://$FTP_HOST")
cd $(quote "$FTP_DIR")
mirror --reverse --no-perms --verbose --exclude '^index\.html$' $(quote "$src") .
put -O . $(quote "$src/index.html")
bye
EOF
echo "Сайт завантажено на FTP."
