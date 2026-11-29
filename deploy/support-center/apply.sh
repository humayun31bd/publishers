#!/bin/bash
# Apply project-scoped support changes to support.arggbd.com. Backups already in /root/backups.
set -euo pipefail
A=/home/suparggbd/app
S=/tmp/supnew
cp $S/main.py $S/config_unused 2>/dev/null || true
install -o suparggbd -g suparggbd -m 644 $S/main.py $A/backend/app/main.py
for f in rag_engine llm_service kb_admin voice projects; do install -o suparggbd -g suparggbd -m 644 $S/services/$f.py $A/backend/app/services/$f.py; done
install -o suparggbd -g suparggbd -m 644 $S/models/database.py $A/backend/app/models/database.py
install -o suparggbd -g suparggbd -m 644 $S/backend/app/models/schemas.py $A/backend/app/models/schemas.py
install -o suparggbd -g suparggbd -m 644 $S/widget/widget.js $A/widget/widget.js
install -o suparggbd -g suparggbd -m 644 $S/agent/index.html $A/agent/index.html
install -o suparggbd -g suparggbd -m 644 $S/voice/index.html $A/voice/index.html
install -o suparggbd -g suparggbd -m 644 $S/load_project_kb.py $A/backend/load_project_kb.py
install -o suparggbd -g suparggbd -m 644 $S/support-kb-publisher.json $A/backend/app/data/kb_publisher.json
systemctl restart customer-support
for i in $(seq 1 30); do curl -sf http://127.0.0.1:8100/api/v1/health >/dev/null && break; sleep 1; done
curl -s -o /dev/null -w 'health %{http_code}\n' http://127.0.0.1:8100/api/v1/health
cd $A/backend && sudo -u suparggbd bash -c 'set -a; . ./.env; set +a; .venv/bin/python load_project_kb.py app/data/kb_publisher.json'
# reload RAG in the running service
systemctl restart customer-support
for i in $(seq 1 30); do curl -sf http://127.0.0.1:8100/api/v1/health >/dev/null && break; sleep 1; done
systemctl is-active customer-support
journalctl -u customer-support --since '-2 min' --no-pager | grep -iE 'error|traceback' | tail -5 || true
echo APPLIED
