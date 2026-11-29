// Upsert arggbd.com "publications" page texts. Run inside the CorporateWebSite app dir: node upsert-publications-page.cjs page.json
const fs = require("fs");
const { PrismaClient } = require("@prisma/client");
const d = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const p = new PrismaClient();
(async () => {
  const prev = await p.page.findUnique({ where: { slug: "publications" } });
  if (prev) fs.writeFileSync("/root/backups/arggbd-publications-page-prev.json", JSON.stringify(prev, null, 1));
  const data = {
    title: "Publications", titleBn: "প্রকাশনা",
    content: { ...(prev?.content || {}), hero: d.en.hero, intro: d.en.intro },
    contentBn: { ...(prev?.contentBn || {}), hero: d.bn.hero, intro: d.bn.intro },
    metaTitle: "ARGG পাবলিকেশন্স | কিউআর কোড, এআই ও ডিজিটাল তথ্যভান্ডার",
    metaDescription: "কিউআর কোড স্ক্যান করে মূল দলিল ও তথ্য দেখুন, এআই অ্যাসিস্ট্যান্টকে প্রশ্ন করুন, ই-বুক পড়ুন এবং মতামত দিন।",
    metaKeywords: "ARGG পাবলিকেশন্স, কিউআর কোড, ই-বুক, এআই অ্যাসিস্ট্যান্ট, জন আকাঙ্ক্ষার বাংলাদেশ, ভিশন ২০৩৫, স্কিল পাসপোর্ট, মোঃ আব্দুর রহিম",
    isPublished: true,
  };
  await p.page.upsert({ where: { slug: "publications" }, update: data, create: { slug: "publications", ...data } });
  console.log("OK", prev ? "updated" : "created");
  await p.$disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
