#!/bin/bash
# Fix CloudPanel acme regex for publisher vhost, issue LE cert, add Cloudflare real-ip. Touches only publisher.arggbd.com.
set -euo pipefail
V=/etc/nginx/sites-enabled/publisher.arggbd.com.conf
mkdir -p /root/backups && cp -a $V /root/backups/publisher.arggbd.com.conf.pre-acme
sed -i 's#\^/\\\\\.well-known/acme-challenge/#^/\\.well-known/acme-challenge/#' $V
grep -q 'location ^~ /.well-known/acme-challenge/' $V || sed -i '0,/server_name publisher.arggbd.com;/s##server_name publisher.arggbd.com;\n  location ^~ /.well-known/acme-challenge/ { allow all; }#' $V
# Cloudflare real client IP (copy list already maintained for arggbd.com)
if ! grep -q real_ip_header $V && grep -qE 'real_ip_header' /etc/nginx/sites-enabled/arggbd.com.conf; then
  grep -E 'set_real_ip_from|real_ip_header' /etc/nginx/sites-enabled/arggbd.com.conf > /tmp/pubcf.inc
  sed -i '\#root /home/pubarggbd/htdocs/publisher.arggbd.com;#r /tmp/pubcf.inc' $V
fi
# allow larger manuscript uploads
grep -q client_max_body_size $V || sed -i '0,/server_name publisher.arggbd.com;/s##server_name publisher.arggbd.com;\n  client_max_body_size 50m;#' $V
nginx -t && systemctl reload nginx || { cp /root/backups/publisher.arggbd.com.conf.pre-acme $V; nginx -t && systemctl reload nginx; echo REVERTED; exit 1; }
grep -n 'acme\|real_ip_header\|client_max' $V
clpctl lets-encrypt:install:certificate --domainName=publisher.arggbd.com
openssl x509 -in /etc/nginx/ssl-certificates/publisher.arggbd.com.crt -noout -issuer -enddate
