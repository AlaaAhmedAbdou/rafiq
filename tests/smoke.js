#!/usr/bin/env node
/* رفيق — فحص تلقائي شامل قبل الرفع (Syntax + Local-First + Egyptian NLP + SW Shell) */
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");
let passed = 0;

function assert(cond, msg) {
  if (!cond) throw new Error("FAIL: " + msg);
  passed++;
}

/* 1. فحص Syntax لكل ملفات JS في المشروع */
const jsDir = path.join(rootDir, "js");
const jsFiles = fs.readdirSync(jsDir).filter((f) => f.endsWith(".js")).map((f) => path.join("js", f));
jsFiles.push("sw.js");
for (const rel of jsFiles) {
  const src = fs.readFileSync(path.join(rootDir, rel), "utf8");
  new vm.Script(src, { filename: rel });
}
console.log("1) SYNTAX_OK:", jsFiles.length, "JS files parsed cleanly.");
passed++;

/* 2. التحقق من أن ai-hub.js محلي 100% بدون أي روابط AI سحابية */
const aiSrc = fs.readFileSync(path.join(rootDir, "js/ai-hub.js"), "utf8");
assert(!/generativelanguage\.googleapis\.com|api\.openai\.com/.test(aiSrc), "ai-hub.js must have zero external AI URLs");
console.log("2) LOCAL_ONLY_OK: zero external AI endpoints.");

/* 3. التحقق من أن كل ملفات SHELL في sw.js موجودة فعليًا */
const swSrc = fs.readFileSync(path.join(rootDir, "sw.js"), "utf8");
const shellMatches = [...swSrc.matchAll(/"\.\/([^"]+)"/g)].map((m) => m[1]);
for (const rel of shellMatches) {
  assert(fs.existsSync(path.join(rootDir, rel)), "Missing SW asset: " + rel);
}
console.log("3) SW_SHELL_OK:", shellMatches.length, "precached assets verified on disk.");

/* 4. اختبارات المحلل المحلي للعامية المصرية */
const store = {};
const ctx = {
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  },
  document: { readyState: "loading", addEventListener: () => {}, getElementById: () => null },
  Intl, Date, Math, Number, String, Array, Object, JSON, RegExp, Promise, Error, encodeURIComponent, console
};
ctx.globalThis = ctx;
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(rootDir, "js/life-store.js"), "utf8"), ctx);
vm.runInContext(aiSrc, ctx);

const AI = ctx.RafiqAI;

const t1 = AI.parseLocal("صرفت خمسمية جنيه خضار، وجبت مية ونص بنزين للعربية");
assert(t1.actions.length === 2, "t1 count=" + t1.actions.length);
assert(t1.actions[0].type === "home_expense" && t1.actions[0].amount === 500, "t1[0] home 500");
assert(t1.actions[1].type === "car_expense" && t1.actions[1].amount === 150, "t1[1] car 150");

const t2 = AI.parseLocal("دفعت 150 جنيه بنزين وصليت الفجر وكلمت ماما وبكرة عندي اجتماع الساعة 10");
assert(t2.actions.length === 4, "t2 no silent drop: " + t2.actions.length);
assert(t2.actions.some((a) => a.type === "calendar_event" && a.time === "10:00"), "t2 meeting 10:00");

const t3 = AI.parseLocal("بكرة عندي ميعاد دكتور الساعة 6 المغرب");
assert(t3.actions[0].type === "calendar_event" && t3.actions[0].time === "18:00", "t3 6 PM -> 18:00, got " + JSON.stringify(t3.actions[0]));

const t4 = AI.parseLocal("فكرني كل جمعة الساعة 9 ونص الصبح قبل نص ساعة أقرأ سورة الكهف");
assert(t4.actions[0].type === "scheduled_task" && t4.actions[0].repeat === "weekly" && t4.actions[0].time === "09:30" && t4.actions[0].remind === 30, "t4 weekly 09:30 rem 30, got " + JSON.stringify(t4.actions[0]));

const t5 = AI.parseLocal("وزني 84 كيلو وضغطي 120 على 80 ونمت سبع ساعات ونص");
assert(t5.actions.length === 1 && t5.actions[0].type === "health_log" && t5.actions[0].weight === 84 && t5.actions[0].bp === "120/80" && t5.actions[0].sleep === 7.5, "t5 health merged: " + JSON.stringify(t5.actions));

const t6 = AI.parseLocal("صرفت تمانين جنيه قهوة شخصي وقبضت ألفين جنيه فريلانس");
assert(t6.actions.length === 2 && t6.actions[0].type === "personal_expense" && t6.actions[0].amount === 80 && t6.actions[1].type === "personal_income" && t6.actions[1].amount === 2000, "t6 personal wallet: " + JSON.stringify(t6.actions));

const t7 = AI.parseLocal("وعدت أحمد أبعتله التقرير الخميس الجاي");
assert(t7.actions[0].type === "promise" && t7.actions[0].dir === "i_promised" && t7.actions[0].person === "أحمد", "t7 promise: " + JSON.stringify(t7.actions[0]));

const t8 = AI.parseLocal("لخص يومي");
assert(t8.briefRequested === true, "t8 briefRequested");

console.log("4) EGYPTIAN_NLP_OK: all 8 colloquial scenarios passed.");

/* 5. اختبارات سُلّم المكافآت الشهرية وبونص الترحيل وجدول الـ ٧ أيام */
vm.runInContext(fs.readFileSync(path.join(rootDir, "js/store.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(rootDir, "js/kids-store.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(rootDir, "js/stars.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(rootDir, "js/points-store.js"), "utf8"), ctx);
const P = ctx.RafiqPoints;
const kid = ctx.RafiqKids.addKid("يوسف");
assert(Array.isArray(P.REWARD_TIERS) && P.REWARD_TIERS.length === 8, "8 reward tiers");
const tf0 = P.tierFor(1450);
assert(tf0.current.id === "t4" && tf0.current.rollover === 300 && tf0.toNext === 150, "tierFor 1450 -> t4, rollover 300");
assert(P.claimRolloverBonus(kid.id, 200, "١٠٠٠ – ١٣٠٠") === null, "caller-supplied bonus amount is not accepted");
const wm = P.weekMatrix(kid.id);
assert(wm.days.length === 7 && wm.weekTotal === 0 && wm.cumulative === 0, "weekMatrix 7 days");
console.log("5) KIDS_TIERS_OK: tiers and weekly summary verified; run node --test tests/rewards.test.cjs for rollover regressions.");
console.log("ALL_SMOKE_TESTS_PASSED (" + passed + " checks)");
