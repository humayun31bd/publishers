set -e
cd /home/suparggbd/app/backend
cp app/services/projects.py /root/backups/projects.py.pre-marketplace
cp /home/suparggbd/data/support_assistant.db /root/backups/support_assistant-pre-marketplace.db
python3 - <<'PY'
import re
p="app/services/projects.py"
s=open(p,encoding="utf-8").read()
if '"marketplace"' not in s:
    entry='''    "marketplace": {
        "name": "ARGG Marketplace",
        "domain": "marketplace.arggbd.com",
        "brand_title": "ARGG Marketplace Support",
        "brand_title_bn": "ARGG মার্কেটপ্লেস সাপোর্ট",
        "welcome": "Assalamu Alaikum! Welcome to ARGG Marketplace. Ask me about orders, payments, delivery and your PIN, returns, selling or the AI Basket.",
        "welcome_bn": "আসসালামু আলাইকুম! ARGG মার্কেটপ্লেসে স্বাগতম। অর্ডার, পেমেন্ট, ডেলিভারি ও পিন, রিটার্ন, বিক্রেতা হওয়া বা এআই বাস্কেট নিয়ে জিজ্ঞেস করুন।",
        "prompts": ["How do I place an order?", "Payment methods", "How does the delivery PIN work?", "How do I become a seller?"],
        "prompts_bn": ["কীভাবে অর্ডার করব?", "পেমেন্ট পদ্ধতি", "ডেলিভারি পিন কীভাবে কাজ করে?", "কীভাবে বিক্রেতা হব?"],
        "voice_greeting": "Hello, you are speaking with the ARGG Marketplace AI assistant. I can help with orders, payments, delivery, returns and selling. You can speak English or Bangla, and say agent at any time to reach a person.",
        "voice_greeting_bn": "আসসালামু আলাইকুম, ARGG মার্কেটপ্লেসের এআই সহকারী বলছি। অর্ডার, পেমেন্ট, ডেলিভারি, রিটার্ন বা বিক্রি নিয়ে সাহায্য করতে পারি। যেকোনো সময় এজেন্ট বললে একজন প্রতিনিধির সাথে কথা বলতে পারবেন।",
    },
'''
    crlf = "\r\n" in s
    s=s.replace("\r\n","\n")
    s=re.sub(r"\n}\n\n\ndef project_info", "\n"+entry+"}\n\n\ndef project_info", s, count=1)
    assert '"marketplace"' in s, "insert failed"
    if crlf: s=s.replace("\n","\r\n")
    open(p,"w",encoding="utf-8",newline="").write(s)
print("projects ok")
PY
.venv/bin/python -c "import sys;sys.path.insert(0,'.');from app.services.projects import PROJECTS;print(list(PROJECTS))"
.venv/bin/python load_project_kb.py /tmp/support-kb-marketplace.json
chown -R suparggbd:suparggbd app/services/projects.py
grep -q "marketplace: 'Marketplace'" ../agent/index.html && grep -q 'value="marketplace"' ../agent/index.html || sed -i 's#<option value="publisher">Publication (publisher.arggbd.com)</option>#<option value="publisher">Publication (publisher.arggbd.com)</option><option value="marketplace">Marketplace (marketplace.arggbd.com)</option>#' ../agent/index.html
grep -c 'value="marketplace"' ../agent/index.html
systemctl restart customer-support
sleep 4
curl -s "http://127.0.0.1:8100/api/v1/widget/config?assistant_id=marketplace"
echo
rm -f /tmp/support-kb-marketplace.json
