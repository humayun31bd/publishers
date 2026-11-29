"""Registry of arggbd.com projects served by the shared support center.

One support team and one AI serve every project. Each project's widget sends its key as
data-assistant-id. Knowledge articles are tagged with a project key, and every project also
sees articles tagged "common" (company-wide arggbd.com information).
To add a project: add an entry here and create its articles in the agent console (Teach > Project).
"""
from typing import Any, Dict

PROJECTS: Dict[str, Dict[str, Any]] = {
    "publisher": {
        "name": "ARGG Publications",
        "domain": "publisher.arggbd.com",
        "brand_title": "ARGG Publications Support",
        "brand_title_bn": "ARGG পাবলিকেশন্স সাপোর্ট",
        "welcome": "Assalamu Alaikum! Welcome to ARGG Publications. Ask me about reading books, buying, payments, QR codes or publishing your manuscript.",
        "welcome_bn": "আসসালামু আলাইকুম! ARGG পাবলিকেশন্সে স্বাগতম। বই পড়া, কেনা, পেমেন্ট, QR কোড বা পাণ্ডুলিপি প্রকাশ সম্পর্কে জিজ্ঞেস করুন।",
        "prompts": ["How do I read a book?", "Are the books free?", "How do I publish my book?", "Payment methods"],
        "prompts_bn": ["কীভাবে বই পড়ব?", "বই কি ফ্রি?", "কীভাবে আমার বই প্রকাশ করব?", "পেমেন্ট পদ্ধতি"],
        "voice_greeting": "Hello, you are speaking with the ARGG Publications AI assistant. I can help with reading books, buying, payments and publishing. You can speak English or Bangla, and say agent at any time to reach a person.",
        "voice_greeting_bn": "আসসালামু আলাইকুম, ARGG পাবলিকেশন্সের এআই সহকারী বলছি। বই পড়া, কেনা, পেমেন্ট বা বই প্রকাশ নিয়ে সাহায্য করতে পারি। যেকোনো সময় এজেন্ট বললে একজন প্রতিনিধির সাথে কথা বলতে পারবেন।",
    },
}


def project_info(key: str) -> Dict[str, Any]:
    return PROJECTS.get(key or "", {})
