# ARGG shared Support Center integration (support.arggbd.com)

One support team and one AI assistant serve every arggbd.com project. Each project's
answers are kept separate. Every project also sees company-wide `common` answers.

## What publisher.arggbd.com gets

| Channel | How | 24/7 AI |
|---|---|---|
| Chat (text + spoken replies, TTS) | Widget bottom-right, every page | yes |
| AI voice call (speak and listen, STT + TTS) | Widget "Talk to the AI by voice" or footer button, opens `support.arggbd.com/voice?project=publisher&lang=bn` | yes |
| Video call / conference with agents | Widget "Video call with an agent" or footer, opens `support.arggbd.com/meet` | agents |
| Human handoff | "Need a human?" in widget, or say "agent" in a call | agents |
| Email | support@arggbd.com | - |

The language follows the site toggle (বাংলা / English). The widget greeting, quick prompts,
buttons, AI replies and the voice call greeting all switch.

## Project filter (support.arggbd.com changes)

* `kb_articles.project` column (`default` = original articles, `publisher`, `common`, ...).
* Retrieval only uses `{conversation project} + common`. Verified live:
  the publisher chat does not answer shop questions, and the default project does not see publication answers.
* Agent console `/agent`: a project filter on the ticket queue, a project badge on tickets,
  a project selector and field in Teach > Knowledge.
* `services/projects.py`: registry of project branding, greetings and prompts (bn/en).
  To add another project: add an entry there, embed the widget with `data-assistant-id="<key>"`,
  then create articles with that project key in the console.

## Files

* `support-projects-patch.tgz`: the changed support-center files (CRLF, as on the server).
* `apply.sh`: install + restart + load KB (`kb_publisher.json`, idempotent).
* Backups made before applying: `/root/backups/support-pre-projects.tgz`, `/root/backups/support_assistant-pre-projects.db`.
* Publication KB source: `../support-kb-publisher.json`.

Verify: `node web/scripts/check-support.mjs`
