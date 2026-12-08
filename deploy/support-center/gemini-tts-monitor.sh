#!/bin/bash
# Gemini voice (TTS) health check for support.arggbd.com. Runs from cron every 15 minutes.
# No email: results go to the log. Users see a notice in the chat window when the backup voice is used.
LOG=/var/log/gemini-tts-monitor.log
since=$(date '+%Y-%m-%d %H:%M:%S')

code=$(curl -s -m 90 -o /dev/null -w '%{http_code}' -X POST http://127.0.0.1:8100/api/v1/tts \
  -H 'Content-Type: application/json' -d "{\"text\":\"ঠিক আছে $(date +%H%M)\"}")  # varying text avoids the server's TTS cache
sleep 1
fail=$(journalctl -u customer-support --since "$since" --no-pager -o cat | grep -m1 'Gemini TTS failed' || true)

if [ "$code" = "200" ] && [ -z "$fail" ]; then status=ok; else status=fail; fi
echo "$(date -Is) http=$code status=$status ${fail:0:200}" >> "$LOG"
