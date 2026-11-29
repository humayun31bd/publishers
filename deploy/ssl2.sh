#!/bin/bash
set -euo pipefail
V=/etc/nginx/sites-enabled/publisher.arggbd.com.conf
cp -a $V /root/backups/publisher.arggbd.com.conf.pre-redir
python3 - "$V" <<'PY'
import sys
p=sys.argv[1]; s=open(p).read()
old='''  if ($scheme != "https") {
    rewrite ^ https://$host$request_uri permanent;
  }'''
new='''  set $redir_https 0;
  if ($scheme != "https") { set $redir_https 1; }
  if ($uri ~ ^/\\.well-known/acme-challenge/) { set $redir_https 0; }
  if ($redir_https = 1) {
    rewrite ^ https://$host$request_uri permanent;
  }'''
if old in s: s=s.replace(old,new); open(p,'w').write(s); print('patched')
else: print('already patched')
PY
nginx -t 2>&1 | tail -1 && systemctl reload nginx || { cp /root/backups/publisher.arggbd.com.conf.pre-redir $V; systemctl reload nginx; echo REVERTED; exit 1; }
curl -s -o /dev/null -w 'acme local %{http_code}\n' -H 'Host: publisher.arggbd.com' http://127.0.0.1/.well-known/acme-challenge/t
clpctl lets-encrypt:install:certificate --domainName=publisher.arggbd.com
openssl x509 -in /etc/nginx/ssl-certificates/publisher.arggbd.com.crt -noout -issuer -enddate
rm -f /home/pubarggbd/htdocs/publisher.arggbd.com/.well-known/acme-challenge/t
