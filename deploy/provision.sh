#!/bin/bash
# Provision publisher.arggbd.com on CloudPanel VPS. Idempotent. Usage: provision.sh <siteUserPass> <dbPass>
set -euo pipefail
SITE_PASS="$1"; DB_PASS="$2"
DOMAIN=publisher.arggbd.com
U=pubarggbd
PORT=3020
if [ ! -d /home/$U ]; then
  clpctl site:add:nodejs --domainName=$DOMAIN --nodejsVersion=22 --appPort=$PORT --siteUser=$U --siteUserPassword="$SITE_PASS"
fi
sudo -u postgres psql -v ON_ERROR_STOP=1 <<SQL
do \$\$ begin
  if not exists (select from pg_roles where rolname='argg_pub') then create role argg_pub login password '$DB_PASS';
  else alter role argg_pub password '$DB_PASS'; end if;
end \$\$;
SQL
sudo -u postgres psql -tc "select 1 from pg_database where datname='argg_publications'" | grep -q 1 || sudo -u postgres createdb -O argg_pub argg_publications
sudo -u postgres psql -d argg_publications -c "create extension if not exists pgcrypto; create extension if not exists citext;" || true
mkdir -p /home/$U/htdocs/$DOMAIN /home/$U/storage
chown -R $U:$U /home/$U/storage
echo PROVISIONED
