/* رفيق — صندوق الإدخال الواحد (صوت / كتابة) + محرك التوزيع الذكي الهجين (الطريقة 1 + الطريقة 3)
   + بطاقات التأكيد (Confirmation Cards) + ملخص «لخّص يومي».
   مفتاح الـ API يتحفظ في rafiq.ai.v1 على الجهاز فقط ولا يدخل في النسخة الاحتياطية غير المشفرة. */
(function (root) {
  "use strict";

  var AI_KEY = "rafiq.ai.v1";
  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(v); }
  function toast(t, a, fn, ms) { if (root.RafiqUI && root.RafiqUI.toast) root.RafiqUI.toast(t, a, fn, ms); }
  function showSheet(id) { if (root.RafiqUI && root.RafiqUI.showSheet) root.RafiqUI.showSheet(id); }
  function hideSheets() { if (root.RafiqUI && root.RafiqUI.hideSheets) root.RafiqUI.hideSheets(); }

  /* ---------- إعدادات الذكاء (محلية فقط) ---------- */
  function getConfig() {
    var def = {
      mode: "local", /* محلي فقط */
      provider: "gemini", /* gemini | custom */
      geminiKey: "",
      geminiModel: "gemini-2.5-flash",
      customUrl: "",
      customKey: "",
      customModel: "gpt-4o-mini"
    };
    try {
      var raw = localStorage.getItem(AI_KEY);
      if (raw) return Object.assign(def, JSON.parse(raw) || {});
    } catch (e) { /* مش مشكلة */ }
    return def;
  }
  function saveConfig(patch) {
    var cfg = Object.assign(getConfig(), patch || {});
    try { localStorage.setItem(AI_KEY, JSON.stringify(cfg)); } catch (e) { /* مش مشكلة */ }
    return cfg;
  }
  /* كل حاجة محلية: مفيش أي إرسال لأي خدمة برّه الجهاز (ولا أسماء الأولاد ولا الفواتير) */
  function hasCloudKey(cfg) {
    return false;
  }

  /* ---------- سياق خفيف بدون تسريب بيانات حساسة ---------- */
  function buildContextHint() {
    var kids = [];
    try { if (root.RafiqKids) kids = (root.RafiqKids.listKids() || []).map(function (k) { return k.name; }); } catch (e) { /* ok */ }
    var bills = [];
    try { if (root.RafiqHome) bills = (root.RafiqHome.bills() || []).map(function (b) { return b.name; }); } catch (e) { /* ok */ }
    return {
      today: root.RafiqLife ? root.RafiqLife.todayKey() : new Date().toISOString().slice(0, 10),
      kids: kids,
      bills: bills
    };
  }

  var TYPE_META = {
    task: { label: "تاسك يومي", cls: "ai-t-task" },
    scheduled_task: { label: "مهمة بموعد / تكرار", cls: "ai-t-task" },
    work: { label: "العمل", cls: "ai-t-work" },
    personal_expense: { label: "مصروف شخصي (محفظتي)", cls: "ai-t-home" },
    personal_income: { label: "دخل شخصي (محفظتي)", cls: "ai-t-home" },
    home_expense: { label: "مصروف بيت", cls: "ai-t-home" },
    car_expense: { label: "العربية", cls: "ai-t-car" },
    car_odometer: { label: "عداد العربية", cls: "ai-t-car" },
    prayer_adhkar: { label: "ميقاتي (صلاة/أذكار)", cls: "ai-t-prayer" },
    promise: { label: "وعد / متابعة", cls: "ai-t-promise" },
    calendar_event: { label: "موعد بالتقويم", cls: "ai-t-cal" },
    kid_habit: { label: "الأولاد / العادات", cls: "ai-t-kid" },
    health_log: { label: "الصحة (وزن/ضغط/نوم/دوا)", cls: "ai-t-health" },
    med_taken: { label: "الدوا (جرعة اتخدت)", cls: "ai-t-health" },
    habit_done: { label: "العادة (عملتها)", cls: "ai-t-health" },
    trait_mark: { label: "سمة عند الولد", cls: "ai-t-kid" },
    kid_point: { label: "نقاط الولد (بند)", cls: "ai-t-kid" },
    family_log: { label: "الأهل (زيارة/مكالمة)", cls: "ai-t-family" },
    learning_log: { label: "التعلّم", cls: "ai-t-learn" },
    journal: { label: "يومية / ملاحظة", cls: "ai-t-note" },
    sadaqah: { label: "صدقة التزام", cls: "ai-t-sadaqah" },
    inbox: { label: "الوارد للفرز", cls: "ai-t-inbox" }
  };

  /* ---------- مطابقة عربية: توحيد الهمزات والتاء المربوطة، وشيل «ال/و/ب» من أول الكلمة ---------- */
  function arNormText(v) {
    var x = String(v == null ? "" : v);
    x = x.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "");
    x = x.replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي");
    return x;
  }
  function arWordSet(text) {
    var set = {};
    arNormText(text).split(/[^\u0621-\u064A0-9]+/).forEach(function (w) {
      if (!w) return;
      set[w] = true;
      var v = w;
      ["وال", "بال", "كال", "فال", "ال", "و", "ب", "ك", "ف"].forEach(function (p) {
        if (v.indexOf(p) === 0 && v.length > p.length + 1) set[v.slice(p.length)] = true;
      });
    });
    return set;
  }
  /* مطابقة على كلمة كاملة، مش جزء من كلمة */
  function keywordHit(text, keywords) {
    var norm = arNormText(text);
    var set = arWordSet(text);
    var list = keywords || [];
    for (var i = 0; i < list.length; i++) {
      var k = arNormText(list[i]).trim();
      if (!k) continue;
      if (k.indexOf(" ") >= 0) { if (norm.indexOf(k) >= 0) return k; continue; }
      if (set[k] || set["ال" + k]) return k;
    }
    return "";
  }

  /* كل سمات الأولاد (مع المحور والمرحلة) */
  function allTraits() {
    var out = [];
    try {
      var T = root.RafiqTraits;
      if (!T || !T.stages) return out;
      (T.stages() || []).forEach(function (st) {
        (st.axes || []).forEach(function (ax) {
          (ax.traits || []).forEach(function (tr) {
            if (tr && tr.keywords && tr.keywords.length) {
              out.push({ stageId: st.id, axisId: ax.id, id: tr.id, name: tr.name, keywords: tr.keywords });
            }
          });
        });
      });
    } catch (e) { out = []; }
    return out;
  }

  /* كل بنود نقاط الأولاد اللي ليها كلمات مفتاحية */
  function allPointItems() {
    var out = [];
    try {
      var P = root.RafiqPoints;
      if (!P || !P.system) return out;
      (P.system().items || []).forEach(function (it) {
        if (it && it.keywords && it.keywords.length) out.push({ id: it.id, name: it.name, points: it.points, keywords: it.keywords });
      });
    } catch (e) { out = []; }
    return out;
  }

  /* ---------- كل بند: بيتسجل فين، وكام XP بياخد مرة واحدة ---------- */
  var TYPE_DEST = {
    task: { where: "تاسكات النهاردة", xp: 15 },
    scheduled_task: { where: "المهام والمواعيد", xp: 15 },
    work: { where: "العمل", xp: 0 },
    personal_expense: { where: "فلوسك · المصروف الشخصي", xp: 5 },
    personal_income: { where: "فلوسك · الدخل", xp: 5 },
    home_expense: { where: "البيت · مصروف الشهر", xp: 0 },
    car_expense: { where: "العربية · مصاريفها", xp: 0 },
    car_odometer: { where: "العربية · العداد", xp: 0 },
    prayer_adhkar: { where: "ميقاتي · الصلاة والأذكار", xp: 10 },
    promise: { where: "الوعود", xp: 25 },
    calendar_event: { where: "التقويم", xp: 0 },
    kid_habit: { where: "الأولاد · متابعة", xp: 0 },
    family_log: { where: "أهلك · سجل التواصل", xp: 15 },
    med_taken: { where: "صحتك · الدوا", xp: 8 },
    habit_done: { where: "عاداتك", xp: 12 },
    trait_mark: { where: "السمات", xp: 0 },
    kid_point: { where: "نقاط الولد", xp: 0 },
    health_log: { where: "صحتك · قياس صحي", xp: 10 },
    learning_log: { where: "التعلّم اليومي", xp: 20 },
    journal: { where: "يومياتك", xp: 0 },
    sadaqah: { where: "الصدقات", xp: 0 },
    inbox: { where: "الوارد للفرز", xp: 0 }
  };

  /* ---------- أرقام عربية -> إنجليزية ---------- */
  function normalizeDigits(str) {
    return String(str || "").replace(/[٠-٩]/g, function (d) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(d)); });
  }
  function arDigits(v) {
    return String(v == null ? "" : v).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[+d]; });
  }
  function extractNumber(str) {
    var s = normalizeDigits(str);
    var m = s.match(/(\d+(?:\.\d+)?)/);
    return m ? Number(m[1]) : 0;
  }

  /* ================== الطريقة 3: المحلل المحلي الذكي للعامية المصرية (مجاني + أوفلاين) ================== */
  function parseLocal(rawText) {
    var text = String(rawText || "").trim();
    if (!text) return { actions: [], question: "" };
    if (/لخّ?ص\s*يومي|ملخص\s*اليوم|إيه\s*ورايا|ايه\s*ورايا/i.test(text)) {
      return { actions: [], briefRequested: true, question: "" };
    }

    var ctx = buildContextHint();
    /* بنقسم الجملة على الواو اللي بعدها فعل، وأسماء الأولاد بقت من بياناته */
    var splitWords = "صرفت|دفعت|فوّ?لت|صليت|وعدت|وعدني|عندي|فكرني|فكّرني|نمت|اتعلمت|ذاكرت|العداد|زرت|زور|اتصلت|كلمت|خدت|أخدت|اخدت|عملت|قرأت|قريت|اتصدق|اتمرنت|خدت";
    var kidNames = (ctx.kids || []).filter(Boolean).map(function (k) { return String(k).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); });
    if (kidNames.length) splitWords += "|" + kidNames.join("|");
    var parts = text
      .split(new RegExp("\\n+|[،,؛;]+|\\s+و(?=(?:" + splitWords + "))"))
      .map(function (p) { return p.trim(); })
      .filter(function (p) { return p.length >= 2; });
    if (!parts.length) parts = [text];

    var actions = [];
    var question = "";

    parts.forEach(function (seg) {
      var s = normalizeDigits(seg);
      var amt = extractNumber(s);

      /* 1. صلوات وأذكار */
      var worshipHits = [];
      if (/الفجر|فجر/.test(s) && /صليت|صلى|تم/.test(s)) worshipHits.push("fajr");
      if (/الظهر|الضهر|ضهر|ظهر/.test(s) && /صليت|تم/.test(s)) worshipHits.push("dhuhr");
      if (/العصر|عصر/.test(s) && /صليت|تم/.test(s)) worshipHits.push("asr");
      if (/المغرب|مغرب/.test(s) && /صليت|تم/.test(s)) worshipHits.push("maghrib");
      if (/العشاء|العشا|عشا/.test(s) && /صليت|تم/.test(s)) worshipHits.push("isha");
      if (/أذكار الصباح|اذكار الصباح|ورد الصبح/.test(s)) worshipHits.push("adhkar_am");
      if (/أذكار المساء|اذكار المساء|ورد المساء/.test(s)) worshipHits.push("adhkar_pm");

      /* هل الجملة تخص طفل؟ (بنعرف ده الأول عشان كلمات السمة والنقاط تحتاجه) */
      var matchedKid = null;
      ctx.kids.forEach(function (kn) {
        if (kn && s.indexOf(kn) >= 0) matchedKid = kn;
      });
      /* كلمات مفتاحية: سمة أو بند نقاط ولد */
      var traitHit = null;
      var traits = allTraits();
      for (var ti = 0; ti < traits.length; ti++) {
        if (keywordHit(s, traits[ti].keywords)) { traitHit = traits[ti]; break; }
      }
      if (traitHit) {
        actions.push({ type: "trait_mark", title: seg, traitId: traitHit.id, traitName: traitHit.name, axisId: traitHit.axisId, stageId: traitHit.stageId, kidName: matchedKid || "" });
        return;
      }
      var pointHit = null;
      var pitems = allPointItems();
      for (var pi = 0; pi < pitems.length; pi++) {
        if (keywordHit(s, pitems[pi].keywords)) { pointHit = pitems[pi]; break; }
      }
      if (pointHit && matchedKid) {
        actions.push({ type: "kid_point", title: pointHit.name, itemId: pointHit.id, itemName: pointHit.name, kidName: matchedKid });
        return;
      }

      if (matchedKid) {
        actions.push({ type: "kid_habit", title: seg, kidName: matchedKid, amount: 0, person: matchedKid });
        return;
      }

      if (worshipHits.length) {
        worshipHits.forEach(function (wid) {
          var wObj = root.RafiqLife ? root.RafiqLife.WORSHIP_ITEMS.filter(function (w) { return w.id === wid; })[0] : null;
          actions.push({ type: "prayer_adhkar", title: wObj ? wObj.label : wid, worshipId: wid });
        });
        return;
      }

      /* 1ب. الوزن: «وزنت ٨٠» — بنشوفه قبل قواعد الفلوس عشان ميتحسبش مصروف */
      var wmEarly = s.match(/(?:وزن|وزني|وزنت)[^\d]{0,12}(\d{2,3}(?:\.\d+)?)/);
      if (wmEarly && !/ميعاد|موعد|بكرة|الساعة/.test(s)) {
        var wv = Number(wmEarly[1]);
        if (wv >= 20 && wv <= 300) {
          actions.push({ type: "health_log", title: "وزن " + num(wv) + " كجم", weight: wv, amount: 0 });
          return;
        }
      }

      /* 2. عداد العربية */
      if (/عداد|كيلو|كم/.test(s) && /عربية|السيارة|عداد/.test(s) && amt >= 100) {
        actions.push({ type: "car_odometer", title: "تحديث عداد العربية", amount: Math.round(amt) });
        return;
      }

      /* 2ب. تذكير/مهمة بموعد: «فكرني/ذكرني/لازم» + وقت = مهمة، ومش مصروف إلا لو فيه مبلغ */
      var remindWord = /فكرني|فكّرني|ذكرني|ذكّرني|نبهني|نبّهني|لازم/.test(s);
      var clockWord = /الساعة|الساعه|\d{1,2}:\d{2}|بكرة|بكره|النهاردة|النهارده|بعد\s*\d+\s*(دقيقة|دقايق|ساعة|ساعات)/.test(s);
      var moneyAmount = /\d+(?:\.\d+)?\s*(جنيه|ج\b|ريال|دولار|يورو)/.test(s);
      if (remindWord && clockWord && !moneyAmount) {
        var dd = new Date();
        if (/بكرة|بكره/.test(s)) dd.setDate(dd.getDate() + 1);
        var dk = dd.getFullYear() + "-" + String(dd.getMonth() + 1).padStart(2, "0") + "-" + String(dd.getDate()).padStart(2, "0");
        var tm = "";
        var hm = /(\d{1,2}):(\d{2})/.exec(s);
        if (hm) tm = String(hm[1]).padStart(2, "0") + ":" + hm[2];
        else {
          var hr = /(?:الساعة|الساعه)\s*(\d{1,2})/.exec(s);
          if (hr) { var hh = Number(hr[1]); if (hh >= 0 && hh <= 23) tm = String(hh).padStart(2, "0") + ":00"; }
        }
        actions.push({ type: "scheduled_task", title: seg, date: dk, time: tm, remind: tm ? 10 : null, repeat: "none" });
        return;
      }

      /* 3. مصروف عربية */
      if (/بنزين|تفويل|فوّ?لت|زيت|صيانة|كاوتش|غسيل عربية|عربية|رخصة/.test(s) && amt > 0) {
        actions.push({ type: "car_expense", title: seg, amount: amt });
        return;
      }

      /* 4. صدقة التزام */
      if (/صدقة|اتصدق|تبرع/.test(s) && amt > 0) {
        actions.push({ type: "sadaqah", title: seg, amount: amt });
        return;
      }

      /* 5. مصروف أو دخل شخصي (منفصل عن البيت) */
      if (/شخصي|لنفسي|محفظتي|جيبي|قهوة|كافيه|فريلانس|استشارة/.test(s) && amt > 0) {
        var isIn = /جالي|دخل|قبضت|استلمت|حولتلي|ربح/.test(s);
        actions.push({ type: isIn ? "personal_income" : "personal_expense", title: seg, amount: amt });
        return;
      }

      /* 5أ. دخل شخصي: «قبضت ٥٠٠٠ مرتب» */
      if (amt > 0 && /قبضت|استلمت|جالي|جالى|دخل|مرتب|راتب|ربح|حولتلي/.test(s) && !/فاتورة|كهربا|غاز|إيجار|بنزين/.test(s)) {
        actions.push({ type: "personal_income", title: seg, amount: amt });
        return;
      }

      /* 5ب. مصروف بيت أو فاتورة */
      if (/صرفت|دفعت|فاتورة|كهربا|مايه|ميه|غاز|نت|انترنت|تليفون|خضار|سوبر ماركت|أكل|فطار|غدا|عشا|جنيه|ج\b/.test(s) && amt > 0) {
        actions.push({ type: "home_expense", title: seg, amount: amt });
        if (!/فاتورة|كهربا|مايه|ميه|غاز|نت|خضار|أكل|فطار|غدا|سوبر|بيت/.test(s)) {
          question = "هل مبلغ " + num(amt) + " ج يخص مصروف البيت أم مصروفك الشخصي أم العربية؟ (تقدر تغيّر القسم من البطاقة)";
        }
        return;
      }

      /* 6. وعود ومتابعات */
      if (/وعدت|وعدني|هرد على|أبعتل|ابعتل|مستني رد/.test(s)) {
        var dir = /وعدني|مستني رد/.test(s) ? "promised_me" : "i_promised";
        var pm = seg.match(/(?:وعدت|وعدني|مع|لـ)\s+([^\s،,]+)/);
        actions.push({ type: "promise", title: seg, dir: dir, person: pm ? pm[1] : "شخص" });
        return;
      }

      /* 6ب. أهل وصلة رحم: زيارة أو مكالمة */
      var famHit = null;
      try {
        var famPeople = (root.RafiqFamily && root.RafiqFamily.people) ? (root.RafiqFamily.people() || []) : [];
        for (var fi = 0; fi < famPeople.length; fi++) {
          var pn = String(famPeople[fi].name || "").trim();
          if (pn && s.indexOf(pn) >= 0) { famHit = famPeople[fi]; break; }
        }
      } catch (e) { famHit = null; }
      if (/زرت|زور|اتصلت|كلمت|رننت|مكالمة|زيارة|عدت|شفت/.test(s)) {
        if (famHit) {
          actions.push({ type: "family_log", title: seg, person: famHit.name, personId: famHit.id, kind: /اتصلت|كلمت|رننت|مكالمة/.test(s) ? "call" : "visit" });
        } else {
          question = "مين اللي زورته أو كلمته؟ ضيفه في «أهلك» الأول عشان يتسجل في سجله.";
          actions.push({ type: "inbox", title: seg });
        }
        return;
      }

      /* 6ج. دوا مأخوذ: «خدت الفيتامين» */
      var medHit = null;
      try {
        var meds = (root.RafiqLife && root.RafiqLife.medsList) ? (root.RafiqLife.medsList() || []) : [];
        for (var mi = 0; mi < meds.length; mi++) {
          var mn = String(meds[mi].name || "").trim();
          if (mn && s.indexOf(mn) >= 0) { medHit = meds[mi]; break; }
        }
      } catch (e) { medHit = null; }
      if (medHit && /خدت|أخدت|اخدت|شربت|جرعة/.test(s)) {
        actions.push({ type: "med_taken", title: medHit.name, medId: medHit.id });
        return;
      }

      /* 6د. عادة: اسم العادة أو اسم بابها */
      var habitHit = null, habitCat = "";
      try {
        var hb = root.RafiqHabits;
        var all = (hb && hb.habits) ? (hb.habits() || []) : [];
        for (var hi = 0; hi < all.length; hi++) {
          var row = all[hi] || {};
          var hObj = row.habit || row;
          var hn = normalizeDigits(String((hObj && hObj.name) || "").trim());
          var cn = normalizeDigits(String(row.catName || "").trim());
          if (hn && s.indexOf(hn) >= 0) { habitHit = hObj; habitCat = row.catName || ""; break; }
          if (!habitHit && cn && s.indexOf(cn) >= 0) { habitHit = hObj; habitCat = row.catName; }
        }
      } catch (e) { habitHit = null; }
      if (habitHit && /عملت|خلصت|تممت|أتممت|اتمرنت|شربت|قرأت|قريت/.test(s)) {
        actions.push({ type: "habit_done", title: habitHit.name, habitId: habitHit.id, habitCat: habitCat });
        return;
      }

      /* 7. صحة (وزن، ضغط، نوم، دواء، أعراض) */
      if (/وزن|وزني|ضغط|ضغطي|نمت|صداع|دواء|دوا|علاج|جرعة|سكر|حرارة|تعبان|أعراض|دكتور/.test(s) && !/ميعاد|موعد|بكرة|الساعة/.test(s)) {
        var wm = s.match(/(?:وزن|وزني)[^\d]{0,12}(\d{2,3}(?:\.\d+)?)/);
        var bpm = s.match(/(\d{2,3})\s*[\/\\]\s*(\d{2,3})/);
        var slm = s.match(/نمت[^\d]{0,10}(\d+(?:\.\d+)?)/);
        var symm = s.match(/(صداع|دوخة|دوخه|مغص|كحة|كحه|سخونة|حرارة|إسهال|اسهال|أرق|ارق|تعبان)/);
        actions.push({
          type: "health_log",
          title: seg,
          weight: wm ? Number(wm[1]) : null,
          bp: bpm ? (bpm[1] + "/" + bpm[2]) : "",
          sleep: slm ? Number(slm[1]) : null,
          symptom: (symm && !wm && !bpm && !slm) ? symm[1] : ""
        });
        return;
      }

      /* 8. تعلّم */
      if (/اتعلمت|تعلمت|كورس|فيديو|ذاكرت|قرأت|قريت|يوتيوب/.test(s)) {
        actions.push({ type: "learning_log", title: seg });
        return;
      }

      /* 9. مهمة بموعد مستقبلي أو تكرار أو تنبيه */
      var rep = /كل يوم|يوميًا|يوميا/.test(s) ? "daily"
        : /أيام الشغل|ايام الشغل/.test(s) ? "weekdays"
        : /كل أسبوع|كل اسبوع|أسبوعيًا|اسبوعيا|كل جمعة|كل سبت|كل أحد/.test(s) ? "weekly"
        : /كل شهر|شهريًا|شهريا/.test(s) ? "monthly" : "none";
      var rem = /قبل يوم/.test(s) ? 1440 : /قبل ساعة/.test(s) ? 60 : /قبل نص ساعة|قبل 30/.test(s) ? 30 : /قبل 10|قبل عشر/.test(s) ? 10 : /تنبيه|فكرني|فكّرني/.test(s) ? 0 : null;
      var tm2 = s.match(/(\d{1,2}):(\d{2})/) || s.match(/الساعة\s*(\d{1,2})/);
      var timeStr = tm2 ? (tm2[2] ? pad2(tm2[1]) + ":" + tm2[2] : pad2(tm2[1]) + ":00") : "";
      var dm = s.match(/(\d{4}-\d{2}-\d{2})/);
      var dueStr = dm ? dm[1] : (/بكرة/.test(s) ? tomorrowKey() : (/بعد بكرة/.test(s) ? shiftDayKey(2) : (rep !== "none" ? ctx.today : "")));

      if (rep !== "none" || (dueStr && /فكرني|فكّرني|مهمة|تاسك|تنبيه/.test(s))) {
        actions.push({
          type: "scheduled_task",
          title: seg.replace(/^(?:فكرني|فكّرني|ضيف مهمة|تاسك|مهمة)\s+/i, "") || seg,
          date: dueStr || ctx.today,
          time: timeStr,
          repeat: rep,
          remind: rem
        });
        return;
      }

      /* 9ب. مواعيد وتقويم */
      if (/ميعاد|موعد|اجتماع|بكرة|الساعة|يوم السبت|يوم الأحد|يوم الاثنين|يوم الثلاثاء|يوم الأربعاء|يوم الخميس|يوم الجمعة/.test(s)) {
        actions.push({ type: "calendar_event", title: seg, time: timeStr, date: dueStr || ctx.today });
        return;
      }

      /* 10. شغل */
      if (/شغل|عميل|تقرير|عرض|مشروع|مصنع|جودة|ايميل|إيميل/.test(s)) {
        actions.push({ type: "work", title: seg });
        return;
      }

      /* 11. يومية طويلة */
      if (seg.length > 90) {
        actions.push({ type: "journal", title: seg });
        return;
      }

      /* 12. الافتراضي: تاسك يومي */
      actions.push({ type: "task", title: seg.replace(/^(?:فكرني|فكّرني|ضيف مهمة|تاسك|مهمة)\s+/i, "") || seg });
    });

    /* دمج سجلات الصحة المتعددة من نفس الجملة في كارت صحي واحد مرتب */
    var merged = [];
    var healthIdx = -1;
    actions.forEach(function (a) {
      if (a.type === "health_log") {
        if (healthIdx < 0) { healthIdx = merged.length; merged.push(a); }
        else {
          var prev = merged[healthIdx];
          prev.title = prev.title + " · " + a.title;
          if (a.weight != null) prev.weight = a.weight;
          if (a.bp) prev.bp = a.bp;
          if (a.sleep != null) prev.sleep = a.sleep;
        }
      } else merged.push(a);
    });

    return { actions: merged, question: question, engine: "local" };
  }

  function pad2(v) { return String(Number(v) || 0).padStart(2, "0"); }
  function shiftDayKey(days) {
    var d = new Date(Date.now() + (days || 0) * 86400000);
    return root.RafiqLife ? root.RafiqLife.todayKey(d) : d.toISOString().slice(0, 10);
  }
  function tomorrowKey() { return shiftDayKey(1); }

  /* ================== الطريقة 1: الذكاء السحابي (Gemini Audio/Text أو Custom OpenAI-Compatible) ================== */
  function buildSystemPrompt(ctx) {
    return [
      "You are Rafiq's Egyptian-Arabic Life OS router. Parse the user's natural Egyptian Arabic speech or text into structured JSON actions.",
      "Today's date: " + ctx.today + ". Kids names: " + (ctx.kids.join(", ") || "none") + ". Home bills: " + (ctx.bills.join(", ") || "none") + ".",
      "Return ONLY valid JSON with shape:",
      '{"transcript":"optional Arabic text if audio","briefRequested":false,"question":"optional single short Egyptian Arabic clarifying question if ambiguous, else empty string","actions":[{"type":"task|scheduled_task|work|personal_expense|personal_income|home_expense|car_expense|car_odometer|prayer_adhkar|promise|calendar_event|kid_habit|health_log|learning_log|journal|sadaqah|inbox","title":"short clean Arabic title","amount":0,"person":"","dir":"i_promised|promised_me","date":"YYYY-MM-DD","time":"HH:MM","repeat":"none|daily|weekdays|weekly|monthly","remind":null,"worshipId":"fajr|dhuhr|asr|maghrib|isha|adhkar_am|adhkar_pm","kidName":"","weight":null,"bp":"","sleep":null}]}',
      "Rules: Split compound sentences into multiple actions. Use scheduled_task for future/recurring/reminder tasks. Keep personal_expense/personal_income strictly separate from home_expense. Extract weight (kg), bp (e.g. 120/80), sleep (hours) for health_log. Never invent fake numbers. If user asks to summarize their day ('لخص يومي'), set briefRequested:true."
    ].join("\n");
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () {
        var s = String(r.result || "");
        var idx = s.indexOf(",");
        resolve(idx >= 0 ? s.slice(idx + 1) : s);
      };
      r.onerror = function () { reject(new Error("read failed")); };
      r.readAsDataURL(blob);
    });
  }

  function extractJsonBlock(text) {
    var s = String(text || "").trim();
    s = s.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
    var first = s.indexOf("{"), last = s.lastIndexOf("}");
    if (first >= 0 && last > first) s = s.slice(first, last + 1);
    return JSON.parse(s);
  }

  function callGemini(cfg, text, audioBlob) {
    var ctx = buildContextHint();
    var model = cfg.geminiModel || "gemini-2.5-flash";
    var url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(cfg.geminiKey.trim());

    var p = audioBlob ? blobToBase64(audioBlob) : Promise.resolve(null);
    return p.then(function (b64) {
      var parts = [{ text: buildSystemPrompt(ctx) }];
      if (text) parts.push({ text: "User input:\n" + text });
      if (b64 && audioBlob) {
        parts.push({ inline_data: { mime_type: (audioBlob.type || "audio/webm").split(";")[0], data: b64 } });
      }
      return fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: parts }],
          generationConfig: { temperature: 0.15, responseMimeType: "application/json" }
        })
      });
    }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (data) {
      var outText = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text;
      var parsed = extractJsonBlock(outText || "{}");
      parsed.engine = "gemini";
      if (!Array.isArray(parsed.actions)) parsed.actions = [];
      return parsed;
    });
  }

  function callCustomOpenAI(cfg, text) {
    var ctx = buildContextHint();
    var base = String(cfg.customUrl || "").trim().replace(/\/+$/, "");
    var endpoint = /\/chat\/completions$/i.test(base) ? base : base + "/chat/completions";
    return fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + String(cfg.customKey || "").trim()
      },
      body: JSON.stringify({
        model: cfg.customModel || "gpt-4o-mini",
        temperature: 0.15,
        messages: [
          { role: "system", content: buildSystemPrompt(ctx) },
          { role: "user", content: text }
        ]
      })
    }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (data) {
      var outText = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      var parsed = extractJsonBlock(outText || "{}");
      parsed.engine = "custom";
      if (!Array.isArray(parsed.actions)) parsed.actions = [];
      return parsed;
    });
  }

  /* الموجه الهجين الرئيسي (Option 1 -> Fallback Option 3) */
  function analyzeInput(text, audioBlob) {
    var cfg = getConfig();
    var online = typeof navigator === "undefined" || navigator.onLine !== false;
    if (cfg.mode === "hybrid" && online && hasCloudKey(cfg)) {
      var cloudPromise = cfg.provider === "gemini"
        ? callGemini(cfg, text, audioBlob)
        : (text ? callCustomOpenAI(cfg, text) : Promise.reject(new Error("no text for custom endpoint")));
      return cloudPromise.catch(function () {
        if (text) {
          var loc = parseLocal(text);
          loc.fallbackUsed = true;
          return loc;
        }
        throw new Error("تعذّر الاتصال بالذكاء السحابي — جرّب الكتابة أو فعّل الوضع المحلي.");
      });
    }
    if (text) return Promise.resolve(parseLocal(text));
    return Promise.reject(new Error("التحليل بيحصل على جهازك بس. اكتب النص، أو استخدم الإملاء الصوتي في الكيبورد."));
  }

  /* ================== تنفيذ الإجراءات بعد تأكيد المستخدم فقط ================== */
  function kidIdByName(name) {
    var kids = [];
    try { kids = (root.RafiqKids && root.RafiqKids.listKids()) ? root.RafiqKids.listKids() : []; } catch (e) { kids = []; }
    var nm = String(name || "").trim();
    if (nm) {
      for (var i = 0; i < kids.length; i++) if (String(kids[i].name).trim() === nm) return kids[i].id;
    }
    return kids.length ? kids[0].id : "me";
  }

  function commitActions(actions) {
    var st = root.RafiqStore;
    var day = st && st.dayKey ? st.dayKey(new Date(), st.getSettings().dayStart) : (root.RafiqLife ? root.RafiqLife.todayKey() : new Date().toISOString().slice(0, 10));
    var count = 0;

    (actions || []).forEach(function (a) {
      if (!a || !a.type) return;
      var title = String(a.title || "").trim();
      var amt = Number(a.amount) || 0;
      try {
        if (a.type === "task" && st && st.addTask && title) {
          st.addTask(day, title); count++;
        } else if (a.type === "scheduled_task" && title) {
          if (root.RafiqTasks && root.RafiqTasks.add) {
            root.RafiqTasks.add(title, {
              due: a.date || day,
              time: a.time || "",
              repeat: a.repeat || "none",
              remind: a.remind != null ? a.remind : (a.time ? 10 : null),
              priority: 2
            });
            count++;
          } else if (st && st.addTask) {
            st.addTask(day, title); count++;
          }
        } else if (a.type === "work" && root.RafiqWork && title) {
          root.RafiqWork.add({ text: title, who: a.person || "", due: a.date || "" }); count++;
        } else if ((a.type === "personal_expense" || a.type === "personal_income") && root.RafiqLife && amt > 0) {
          root.RafiqLife.addWallet({ kind: a.type === "personal_income" ? "in" : "out", amount: amt, note: title, date: a.date || day }); count++;
        } else if (a.type === "home_expense" && root.RafiqHome && amt > 0) {
          root.RafiqHome.addEntry({ kind: "out", amount: amt, category: "c-other", date: a.date || day, note: title || "مصروف" }); count++;
        } else if (a.type === "car_expense" && root.RafiqCar && amt > 0) {
          root.RafiqCar.addExpense({ kind: /بنزين|تفويل/.test(title) ? "k-fuel" : "k-other", amount: amt, date: a.date || day, note: title }); count++;
        } else if (a.type === "car_odometer" && root.RafiqCar && amt > 0) {
          root.RafiqCar.updateCar({ odo: Math.round(amt) }); count++;
        } else if (a.type === "prayer_adhkar" && root.RafiqLife && a.worshipId) {
          root.RafiqLife.toggleWorship(a.worshipId, day, true); count++;
        } else if (a.type === "promise" && root.RafiqLife && title) {
          root.RafiqLife.addPromise({ text: title, person: a.person || "شخص", dir: a.dir === "promised_me" ? "promised_me" : "i_promised", due: a.date || "" }); count++;
        } else if (a.type === "calendar_event" && root.RafiqCal && title) {
          if (root.RafiqCal.addFamilyEvent) {
            root.RafiqCal.addFamilyEvent({ title: title, date: a.date || day, time: a.time || "12:00" }); count++;
          } else if (root.RafiqLife) {
            root.RafiqLife.addInbox("موعد: " + title, "ai"); count++;
          }
        } else if (a.type === "kid_habit" && root.RafiqKids && title) {
          var kids = root.RafiqKids.listKids() || [];
          var kid = kids.filter(function (k) { return k.name === a.kidName || title.indexOf(k.name) >= 0; })[0] || kids[0];
          if (kid && root.RafiqNotes && root.RafiqNotes.addNote) {
            root.RafiqNotes.addNote(kid.id, title, "متابعة"); count++;
          } else if (root.RafiqLife) {
            root.RafiqLife.addInbox(title, "ai"); count++;
          }
        } else if (a.type === "family_log" && root.RafiqFamily && a.personId) {
          var fl = root.RafiqFamily.addLog(a.personId, a.kind === "call" ? "call" : "visit", a.date || day, title);
          if (fl) count++;
        } else if (a.type === "med_taken" && root.RafiqLife && root.RafiqLife.toggleMedTaken && a.medId) {
          var dayK = day;
          var takenNow = root.RafiqLife.isMedTaken ? root.RafiqLife.isMedTaken(a.medId, dayK) : false;
          if (!takenNow) { root.RafiqLife.toggleMedTaken(a.medId, dayK); count++; }
        } else if (a.type === "trait_mark" && root.RafiqTraits && a.traitId) {
          var tKid = kidIdByName(a.kidName);
          if (tKid && root.RafiqTraits.mark) { root.RafiqTraits.mark(tKid, a.traitId, "training"); count++; }
        } else if (a.type === "kid_point" && root.RafiqPoints && a.itemId) {
          var pKid = kidIdByName(a.kidName);
          if (pKid) { var madeP = root.RafiqPoints.addEntry(pKid, a.itemId, 1); if (madeP) count++; }
        } else if (a.type === "habit_done" && root.RafiqHabits && a.habitId) {
          var doneNow = root.RafiqHabits.isDone ? root.RafiqHabits.isDone("me", day, a.habitId) : false;
          if (!doneNow) { root.RafiqHabits.toggle("me", day, a.habitId); count++; }
        } else if (a.type === "health_log" && root.RafiqLife) {
          var hNote = (a.weight && /^وزن\s/.test(title)) ? "" : title; /* الوزن بيتكتب مرة واحدة بس */
          root.RafiqLife.addHealth({ note: hNote, weight: a.weight, bp: a.bp, sleep: a.sleep, symptom: a.symptom, date: a.date || day }); count++;
        } else if (a.type === "learning_log" && root.RafiqLife) {
          root.RafiqLife.markLearnedToday(title, day); count++;
        } else if (a.type === "journal" && root.RafiqNotes && title) {
          root.RafiqNotes.addNote("me", title, "يومية"); count++;
        } else if (a.type === "sadaqah" && root.RafiqLife) {
          root.RafiqLife.addSadaqahPledge(title, amt || undefined); count++;
        } else if (root.RafiqLife && title) {
          root.RafiqLife.addInbox(title, "ai"); count++;
        }
      } catch (e) { /* تجاهل خطأ بند واحد ومتابعة الباقي */ }
    });

    /* تحديث كل الواجهات */
    refreshAllViews();
    return count;
  }

  function refreshAllViews() {
    try { if (root.RafiqLifeUI && root.RafiqLifeUI.refresh) root.RafiqLifeUI.refresh(); } catch (e) {}
    try { if (root.RafiqOverviewUI && root.RafiqOverviewUI.refresh) root.RafiqOverviewUI.refresh(); } catch (e) {}
    try { if (root.RafiqMeUI && root.RafiqMeUI.refresh) root.RafiqMeUI.refresh(); } catch (e) {}
    try { if (root.RafiqHomeUI && root.RafiqHomeUI.refresh) root.RafiqHomeUI.refresh(); } catch (e) {}
    try { if (root.RafiqCarUI && root.RafiqCarUI.refresh) root.RafiqCarUI.refresh(); } catch (e) {}
    try { if (root.RafiqWorkUI && root.RafiqWorkUI.refresh) root.RafiqWorkUI.refresh(); } catch (e) {}
    try { if (root.RafiqCalUI && root.RafiqCalUI.refresh) root.RafiqCalUI.refresh(); } catch (e) {}
    try { if (root.RafiqKidsUI && root.RafiqKidsUI.refresh) root.RafiqKidsUI.refresh(); } catch (e) {}
    try {
      /* تحديث تاسكات اليومي والسكور عبر إرسال حدث تغيير بسيط أو إعادة الضغط لو لزم */
      var day = root.RafiqStore && root.RafiqStore.dayKey(new Date(), root.RafiqStore.getSettings().dayStart);
      if (root.RafiqStore && $("taskCount")) {
        var list = root.RafiqStore.getTasks(day);
        var done = list.filter(function (t) { return t.done; }).length;
        $("taskCount").textContent = num(done) + " من " + num(list.length);
      }
    } catch (e) {}
  }

  /* ================== ملخص «لخّص يومي» ================== */
  function openDailyBrief() {
    var box = $("aiBriefBody");
    if (!box) return;
    box.textContent = "";
    var L = root.RafiqLife;
    var m = L ? L.personalMetrics() : null;
    var nextPrayer = ($("nextName") ? $("nextName").textContent : "—") + " · " + ($("countdown") ? $("countdown").textContent : "");
    var rows = [
      ["الصلاة الجاية", nextPrayer],
      ["الصلوات والأذكار اليوم", m ? num(m.todayPrayers) + " من ٥ صلوات · " + num(m.todayAdhkar) + " من ٢ أذكار" : "—"],
      ["تاسكات اليوم", m ? "خلصت " + num(m.tasksDoneToday) + " · متبقي " + num(m.tasksOpenToday) : "—"],
      ["الشغل", m ? "أنجزت " + num(m.workDoneWeek) + " هذا الأسبوع" + (m.workLate ? " · متأخر " + num(m.workLate) : "") : "—"],
      ["الوعود المفتوحة", m ? num(m.promisesOpen) + " وعد" : "٠"],
      ["سلسلة التعلّم", m ? num(m.learningStreak) + " يوم" : "٠"],
      ["مستواك الشخصي", m ? "المستوى " + num(m.level) + " (" + m.title + ") · طاقة اليوم " + num(m.hp) + "٪ · التقييم " + m.grade : "—"]
    ];
    rows.forEach(function (r) {
      var d = document.createElement("div");
      d.className = "ov-kv";
      var k = document.createElement("span"); k.className = "ov-k"; k.textContent = r[0];
      var v = document.createElement("span"); v.className = "ov-v"; v.textContent = r[1];
      d.appendChild(k); d.appendChild(v);
      box.appendChild(d);
    });
    showSheet("sheetAIBrief");
  }

  /* ================== شاشة بطاقات التأكيد (Confirmation Cards) ================== */
  var pendingState = { actions: [], rawText: "", question: "", engine: "local" };

  /* خانة رقم بأرقام عربية (بنقراها وبنحولها لرقم عند الحفظ) */
  function numField(val, placeholder, onChange) {
    var inp = document.createElement("input");
    inp.type = "text";
    inp.setAttribute("inputmode", "decimal");
    inp.className = "ai-card-num";
    inp.value = (val == null || val === "") ? "" : arDigits(val);
    inp.placeholder = placeholder;
    inp.addEventListener("input", function () {
      var raw = normalizeDigits(inp.value).replace(/[^\d.]/g, "");
      onChange(raw === "" ? null : Number(raw));
    });
    return inp;
  }

  function renderConfirmSheet() {
    var body = $("aiConfirmList");
    var qBox = $("aiConfirmQuestion");
    var badge = $("aiConfirmEngine");
    if (!body) return;
    body.textContent = "";

    if (badge) {
      badge.textContent = pendingState.engine === "gemini" ? "Gemini ذكي" : pendingState.engine === "custom" ? "Endpoint ذكي" : "محلل محلي (أوفلاين)";
    }
    if (qBox) {
      qBox.hidden = !pendingState.question;
      qBox.textContent = pendingState.question || "";
    }

    if (!pendingState.actions.length) {
      var p = document.createElement("p");
      p.className = "hint";
      p.textContent = "مفيش بنود جاهزة. تقدر تحفظ النص في «الوارد» للفرز لاحقًا.";
      body.appendChild(p);
      return;
    }

    pendingState.actions.forEach(function (a, idx) {
      var card = document.createElement("div");
      card.className = "ai-card";

      var top = document.createElement("div");
      top.className = "ai-card-top";
      var sel = document.createElement("select");
      sel.className = "ai-type-sel";
      sel.setAttribute("aria-label", "القسم");
      Object.keys(TYPE_META).forEach(function (k) {
        var o = document.createElement("option");
        o.value = k; o.textContent = TYPE_META[k].label;
        if (k === a.type) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener("change", function () { pendingState.actions[idx].type = sel.value; });

      var del = document.createElement("button");
      del.type = "button"; del.className = "task-del"; del.textContent = "✕";
      del.setAttribute("aria-label", "حذف البند");
      del.addEventListener("click", function () {
        pendingState.actions.splice(idx, 1);
        renderConfirmSheet();
      });
      top.appendChild(sel); top.appendChild(del);
      card.appendChild(top);

      var inp = document.createElement("input");
      inp.type = "text"; inp.className = "ai-card-in";
      inp.value = a.title || "";
      inp.placeholder = "الوصف";
      inp.addEventListener("input", function () { pendingState.actions[idx].title = inp.value; });
      card.appendChild(inp);

      if (a.type === "personal_expense" || a.type === "personal_income" || a.type === "home_expense" || a.type === "car_expense" || a.type === "car_odometer" || a.type === "sadaqah" || a.amount > 0) {
        card.appendChild(numField(a.amount || "", a.type === "car_odometer" ? "العداد (كم)" : "المبلغ (جنيه)", function (v) {
          pendingState.actions[idx].amount = v || 0;
        }));
      }

      if (a.type === "health_log") {
        card.appendChild(numField(a.weight, "الوزن (كجم) — لو مش وزن سيبها فاضية", function (v) {
          pendingState.actions[idx].weight = v;
        }));
      }

      var dest = TYPE_DEST[a.type];
      if (dest) {
        var destLine = document.createElement("p");
        destLine.className = "ai-card-dest";
        var destWho = a.person ? " · " + a.person : "";
        if (a.type === "trait_mark" && a.traitName) destWho = " · " + a.traitName + (a.kidName ? " عند " + a.kidName : "");
        if (a.type === "kid_point" && a.itemName) destWho = " · " + a.itemName + (a.kidName ? " لـ" + a.kidName : "");
        destLine.textContent = "هيتسجل مرة واحدة في: " + dest.where + destWho + (dest.xp ? " · و" + num(dest.xp) + " XP مرة واحدة" : "");
        card.appendChild(destLine);
      }

      /* مفيش كلمة مطابقة؟ زرار صغير يختار منه السمة أو بند الولد */
      if (a.type !== "trait_mark" && a.type !== "kid_point") {
        var traitsList = allTraits(), itemsList = allPointItems();
        if (traitsList.length || itemsList.length) {
          var pickRow = document.createElement("div");
          pickRow.className = "ai-card-pick";
          var pick = document.createElement("select");
          pick.className = "ai-pick-sel";
          pick.setAttribute("aria-label", "سجّلها على سمة أو بند نقاط ولد");
          var pickLab = document.createElement("p");
          pickLab.className = "ai-pick-lab";
          pickLab.textContent = "سجّلها كمان على سمة أو بند ولد؟";
          pickRow.appendChild(pickLab);
          var o0 = document.createElement("option");
          o0.value = "";
          o0.textContent = "اختر…";
          pick.appendChild(o0);
          if (traitsList.length) {
            var g1 = document.createElement("optgroup");
            g1.label = "سمات";
            traitsList.forEach(function (tr) {
              var o = document.createElement("option");
              o.value = "t|" + tr.id + "|" + tr.axisId + "|" + tr.stageId + "|" + tr.name;
              o.textContent = tr.name;
              g1.appendChild(o);
            });
            pick.appendChild(g1);
          }
          if (itemsList.length) {
            var g2 = document.createElement("optgroup");
            g2.label = "نقاط الأولاد";
            itemsList.forEach(function (it) {
              var o = document.createElement("option");
              o.value = "p|" + it.id + "|" + it.name;
              o.textContent = it.name;
              g2.appendChild(o);
            });
            pick.appendChild(g2);
          }
          pick.addEventListener("change", function () {
            var v = pick.value;
            if (!v) return;
            var parts = v.split("|");
            if (parts[0] === "t") {
              pendingState.actions[idx] = { type: "trait_mark", title: a.title, traitId: parts[1], axisId: parts[2], stageId: parts[3], traitName: parts[4], kidName: a.kidName || "" };
            } else {
              pendingState.actions[idx] = { type: "kid_point", title: parts[2], itemId: parts[1], itemName: parts[2], kidName: a.kidName || "" };
            }
            renderConfirmSheet();
          });
          pickRow.appendChild(pick);
          card.appendChild(pickRow);
        }
      }

      if (a.type === "promise") {
        var perIn = document.createElement("input");
        perIn.type = "text"; perIn.className = "ai-card-num";
        perIn.value = a.person || "";
        perIn.placeholder = "اسم الشخص";
        perIn.addEventListener("input", function () { pendingState.actions[idx].person = perIn.value; });
        card.appendChild(perIn);
      }

      body.appendChild(card);
    });
  }

  function openConfirm(res, rawText) {
    if (res && res.briefRequested) { openDailyBrief(); return; }
    pendingState = {
      actions: (res && Array.isArray(res.actions) ? res.actions : []).slice(),
      rawText: (res && res.transcript) || rawText || "",
      question: (res && res.question) || "",
      engine: (res && res.engine) || "local"
    };
    renderConfirmSheet();
    showSheet("sheetAIConfirm");
  }

  /* ================== تسجيل الصوت (MediaRecorder + Web Speech API ar-EG) ================== */
  var voiceState = { active: false, recognition: null, mr: null, chunks: [], stream: null, transcript: "" };

  function stopVoiceCapture(autoSubmit) {
    voiceState.active = false;
    var btn = $("aiMicBtn");
    if (btn) { btn.classList.remove("recording"); btn.setAttribute("aria-pressed", "false"); }
    var stEl = $("aiCaptureStatus");
    if (stEl) stEl.textContent = "";

    if (voiceState.recognition) {
      try { voiceState.recognition.stop(); } catch (e) {}
      voiceState.recognition = null;
    }
    var mr = voiceState.mr;
    voiceState.mr = null;
    if (mr && mr.state !== "inactive") {
      mr._autoSubmit = !!autoSubmit;
      try { mr.stop(); } catch (e) {}
    } else {
      if (voiceState.stream) {
        try { voiceState.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        voiceState.stream = null;
      }
      if (autoSubmit && $("aiCaptureInput") && $("aiCaptureInput").value.trim()) {
        handleSubmitText($("aiCaptureInput").value.trim(), null);
      }
    }
  }

  function startVoiceCapture() {
    var SpeechRec = root.SpeechRecognition || root.webkitSpeechRecognition;
    var cfg = getConfig();
    var wantAudio = cfg.mode === "hybrid" && cfg.provider === "gemini" && hasCloudKey(cfg) && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && root.MediaRecorder;
    var inp = $("aiCaptureInput");
    var btn = $("aiMicBtn");
    var stEl = $("aiCaptureStatus");

    voiceState.active = true;
    voiceState.transcript = "";
    if (btn) { btn.classList.add("recording"); btn.setAttribute("aria-pressed", "true"); }
    if (stEl) stEl.textContent = "بيسمعك… اتكلم بالعامية واضغط المايك تاني لما تخلص.";

    /* 1. تشغيل Web Speech API للكتابة الفورية (Option 3) */
    if (SpeechRec) {
      try {
        var r = new SpeechRec();
        r.lang = "ar-EG";
        r.continuous = true;
        r.interimResults = true;
        r.onresult = function (e) {
          var txt = "";
          for (var i = 0; i < e.results.length; i++) txt += e.results[i][0].transcript + " ";
          voiceState.transcript = txt.trim();
          if (inp) inp.value = voiceState.transcript;
        };
        r.onerror = function () { /* لو فشل نعتمد على الصوت المسجل لو موجود */ };
        r.start();
        voiceState.recognition = r;
      } catch (e) {}
    }

    /* 2. تسجيل Audio Blob لـ Gemini Audio المباشر (Option 1) */
    if (wantAudio) {
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        if (!voiceState.active) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
        voiceState.stream = stream;
        voiceState.chunks = [];
        var mr = new MediaRecorder(stream);
        voiceState.mr = mr;
        mr.addEventListener("dataavailable", function (e) { if (e.data && e.data.size) voiceState.chunks.push(e.data); });
        mr.addEventListener("stop", function () {
          var blob = voiceState.chunks.length ? new Blob(voiceState.chunks, { type: mr.mimeType || "audio/webm" }) : null;
          voiceState.chunks = [];
          try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
          voiceState.stream = null;
          if (mr._autoSubmit) {
            var txt = (inp ? inp.value.trim() : "") || voiceState.transcript;
            handleSubmitText(txt, blob);
          }
        });
        mr.start(500);
      }).catch(function () {
        if (!SpeechRec) {
          stopVoiceCapture(false);
          toast("محتاج إذن المايك من المتصفح.");
        }
      });
    } else if (!SpeechRec) {
      stopVoiceCapture(false);
      toast("المتصفح مش بيدعم الإملاء الصوتي المباشر — اكتب هنا بدل الصوت.");
    }
  }

  /* ================== معالجة الإرسال (ذكي / محلي / يدوي) ================== */
  var manualTarget = "auto"; /* auto | task | work | home_expense | car_expense | promise | calendar_event | journal | health_log | inbox */

  function handleSubmitText(text, audioBlob) {
    var t = String(text || "").trim();
    if (!t && !audioBlob) return;
    var cfg = getConfig();
    var stEl = $("aiCaptureStatus");

    /* لو المستخدم اختار شارة يدوية محددة أو الوضع يدوي صرف */
    if (manualTarget !== "auto" || cfg.mode === "manual") {
      var targetType = manualTarget === "auto" ? "task" : manualTarget;
      var amt = extractNumber(t);
      openConfirm({ actions: [{ type: targetType, title: t, amount: amt }], question: "", engine: "local" }, t);
      if ($("aiCaptureInput")) $("aiCaptureInput").value = "";
      return;
    }

    if (stEl) stEl.textContent = "جاري التحليل وتوزيع البنود…";
    analyzeInput(t, audioBlob).then(function (res) {
      if (stEl) stEl.textContent = "";
      if ($("aiCaptureInput")) $("aiCaptureInput").value = "";
      openConfirm(res, t);
    }).catch(function (err) {
      if (stEl) stEl.textContent = "";
      toast(err && err.message ? err.message : "حصلت مشكلة في التحليل.");
    });
  }

  function updateCaptureModeHint() {
    var cfg = getConfig();
    var chip = $("aiModeBadge");
    if (!chip) return;
    chip.textContent = cfg.mode === "manual" ? "يدوي من مكان واحد" : "محلي أوفلاين";
  }

  function wire() {
    var form = $("aiCaptureForm");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (voiceState.active) { stopVoiceCapture(true); return; }
        var inp = $("aiCaptureInput");
        handleSubmitText(inp ? inp.value : "", null);
      });
    }
    var mic = $("aiMicBtn");
    if (mic) {
      mic.addEventListener("click", function () {
        if (voiceState.active) stopVoiceCapture(true);
        else startVoiceCapture();
      });
    }
    var chips = $("aiQuickTargets");
    if (chips) {
      chips.addEventListener("click", function (e) {
        var b = e.target.closest("[data-target]");
        if (!b) return;
        manualTarget = b.dataset.target;
        Array.prototype.forEach.call(chips.querySelectorAll("[data-target]"), function (x) {
          x.classList.toggle("on", x === b);
          x.setAttribute("aria-pressed", x === b ? "true" : "false");
        });
      });
    }
    var briefBtn = $("aiBriefBtn");
    if (briefBtn) briefBtn.addEventListener("click", openDailyBrief);
    var headBtn = $("btnQuickAI");
    if (headBtn) headBtn.addEventListener("click", function () {
      if (root.RafiqKidsUI && root.RafiqKidsUI.setTab) root.RafiqKidsUI.setTab("today");
      var inp = $("aiCaptureInput");
      if (inp) { inp.scrollIntoView({ behavior: "smooth", block: "center" }); inp.focus(); }
    });

    /* بطاقة التأكيد */
    var applyBtn = $("aiConfirmApply");
    if (applyBtn) {
      applyBtn.addEventListener("click", function () {
        var c = commitActions(pendingState.actions);
        hideSheets();
        toast(c ? "اتسجلت مرة واحدة، واتوزعت لوحدها على " + num(c) + " مكان في رفيق." : "مفيش بنود اتحفظت.");
      });
    }
    var inboxBtn = $("aiConfirmInbox");
    if (inboxBtn) {
      inboxBtn.addEventListener("click", function () {
        if (root.RafiqLife && pendingState.rawText) root.RafiqLife.addInbox(pendingState.rawText, "capture");
        hideSheets();
        refreshAllViews();
        toast("اتحفظ في الوارد للفرز لاحقًا.");
      });
    }

    updateCaptureModeHint();
  }

  root.RafiqAI = {
    getConfig: getConfig, saveConfig: saveConfig, parseLocal: parseLocal,
    analyzeInput: analyzeInput, commitActions: commitActions, openDailyBrief: openDailyBrief,
    openConfirm: openConfirm, TYPE_DEST: TYPE_DEST
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();
})(typeof globalThis !== "undefined" ? globalThis : this);
