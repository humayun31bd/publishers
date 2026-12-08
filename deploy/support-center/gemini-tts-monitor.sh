#!/bin/bash
# Gemini voice (TTS) health check for support.arggbd.com. Runs from cron every 15 minutes.
# Emails ALERT_TO once when Gemini voice starts failing, and once when it recovers.
ALERT_TO="${ALERT_TO:-kabir31bd@gmail.com}"
STATE=/var/lib/gemini-tts-monitor.state
LOG=/var/log/gemini-tts-monitor.log
since=$(date '+%Y-%m-%d %H:%M:%S')

code=$(curl -s -m 90 -o /dev/null -w '%{http_code}' -X POST http://127.0.0.1:8100/api/v1/tts \
  -H 'Content-Type: application/json' -d "{\"text\":\"ঠিক আছে $(date +%H%M)\"}")  # varying text avoids the server's TTS cache
sleep 1
fail=$(journalctl -u customer-support --since "$since" --no-pager -o cat | grep -m1 'Gemini TTS failed' || true)

if [ "$code" = "200" ] && [ -z "$fail" ]; then status=ok; else status=fail; fi
prev=$(cat "$STATE" 2>/dev/null || echo ok)
echo "$(date -Is) http=$code status=$status ${fail:0:200}" >> "$LOG"

if [ "$status" != "$prev" ]; then
  if [ "$status" = fail ]; then
    printf 'Gemini voice (gemini-3.8-flash-lite-tts) is failing on support.arggbd.com.\n\nHTTP: %s\nError: %s\n\nReplies are falling back to the slow local voice. Check billing/quota/key in Google AI Studio.\nLog: %s\n' "$code" "$fail" "$LOG" \
      | mail -s "ALERT: Gemini voice failing (support.arggbd.com)" "$ALERT_TO"
  else
    echo "Gemini voice is working again on support.arggbd.com." | mail -s "RECOVERED: Gemini voice (support.arggbd.com)" "$ALERT_TO"
  fi
  echo "$status" > "$STATE"
fi
