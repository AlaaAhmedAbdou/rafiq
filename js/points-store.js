/* رفيق — نظام النقاط والمكافآت: قوايم مشتركة للعيلة + سجل لكل ولد لوحده.
   مفيش خصم أبدًا: النقاط تزيد بس. الملاحظات بتتسجل ومش بتدخل الرصيد. */
(function (root) {
  "use strict";

  var K = root.RafiqKids;
  var VERSION = 1;
  var KEY = "rafiq.points.v1";

  var CATEGORIES = ["دين", "دراسة", "نوم", "آداب عامة", "بيت", "مهارات"];
  var RULES = [
    { id: "once",   label: "مرة واحدة", unit: "" },
    { id: "rakah",  label: "لكل ركعة",  unit: "ركعة" },
    { id: "ayah",   label: "لكل آية",   unit: "آية" },
    { id: "hadith", label: "لكل حديث",  unit: "حديث" },
    { id: "alf",    label: "لكل ألف",   unit: "ألف" },
    { id: "madda",  label: "لكل مادة",  unit: "مادة" },
    { id: "ward",   label: "لكل ورد",   unit: "ورد" }
  ];

  /* القايمة الافتراضية من ملف الإكسل بتاعه — مفيش رقم مخترع هنا */
  var DEFAULT_ITEMS = [
    { name: "صلاة الفرض", category: "دين", points: 10, rule: "rakah", kind: "action" },
    { name: "صلاة السنة", category: "دين", points: 0, rule: "once", kind: "action" },
    { name: "ختام الصلاة", category: "دين", points: 10, rule: "once", kind: "action" },
    { name: "الصلاة على النبي", category: "دين", points: 10, rule: "alf", kind: "action" },
    { name: "الاستغفار", category: "دين", points: 0, rule: "once", kind: "action" },
    { name: "الذكر", category: "دين", points: 0, rule: "once", kind: "action" },
    { name: "القرآن", category: "دين", points: 1, rule: "ayah", kind: "action" },
    { name: "حفظ القرآن", category: "دين", points: 10, rule: "ayah", kind: "action" },
    { name: "حفظ حديث", category: "دين", points: 10, rule: "hadith", kind: "action" },
    { name: "ورد الصبح", category: "دين", points: 10, rule: "ward", kind: "action" },
    { name: "ورد المساء", category: "دين", points: 10, rule: "ward", kind: "action" },
    { name: "حضور الدرس أو المدرسة", category: "دراسة", points: 10, rule: "once", kind: "action" },
    { name: "الواجب", category: "دراسة", points: 10, rule: "madda", kind: "action" },
    { name: "المذاكرة", category: "دراسة", points: 10, rule: "once", kind: "action" },
    { name: "ملاحظة جيدة من المدرسة أو الدرس", category: "دراسة", points: 100, rule: "once", kind: "action" },
    { name: "الاستيقاظ مبكرًا", category: "نوم", points: 10, rule: "once", kind: "action" },
    { name: "النوم مبكرًا", category: "نوم", points: 10, rule: "once", kind: "action" },
    { name: "الاحترام المتبادل", category: "آداب عامة", points: 150, rule: "once", kind: "action" },
    { name: "الأمانة", category: "آداب عامة", points: 50, rule: "once", kind: "action" },
    { name: "الصدق", category: "آداب عامة", points: 50, rule: "once", kind: "action" },
    { name: "التعاون", category: "آداب عامة", points: 50, rule: "once", kind: "action" },
    { name: "المحافظة على الأدوات", category: "آداب عامة", points: 50, rule: "once", kind: "action" },
    { name: "النظافة الشخصية", category: "آداب عامة", points: 50, rule: "once", kind: "action" },
    { name: "النظام والترتيب واحترام الوقت", category: "آداب عامة", points: 50, rule: "once", kind: "action" },
    { name: "مساعدة الآخرين", category: "آداب عامة", points: 50, rule: "once", kind: "action" },
    { name: "آداب الحديث", category: "آداب عامة", points: 50, rule: "once", kind: "action" },
    { name: "تنفيذ التوجيهات", category: "آداب عامة", points: 50, rule: "once", kind: "action" },
    { name: "عمل شيء إيجابي", category: "آداب عامة", points: 50, rule: "once", kind: "action" },
    { name: "التصرف بأدب", category: "آداب عامة", points: 50, rule: "once", kind: "action" },
    { name: "الحفاظ على النعمة وعدم الإسراف", category: "آداب عامة", points: 50, rule: "once", kind: "action" },
    { name: "قراءة كتاب أو قصة", category: "آداب عامة", points: 50, rule: "once", kind: "action" },
    { name: "تناول الطعام مع العائلة", category: "آداب عامة", points: 50, rule: "once", kind: "action" },
    { name: "التخطيط لليوم التالي", category: "آداب عامة", points: 50, rule: "once", kind: "action" },
    { name: "لعبة مفيدة", category: "آداب عامة", points: 50, rule: "once", kind: "action" },
    { name: "تعلم مهارة جديدة", category: "آداب عامة", points: 50, rule: "once", kind: "action" },
    { name: "العناد أو الصراخ", category: "آداب عامة", points: 0, rule: "once", kind: "note" },
    { name: "التأخر خارج البيت", category: "آداب عامة", points: 0, rule: "once", kind: "note" },
    { name: "إساءة التصرف أمام أحد", category: "آداب عامة", points: 0, rule: "once", kind: "note" }
  ];

  /* سعر المكافأة بيتاخد من ملفه بس: إما سعر مكتوب عنده، أو نفس المكافأة في مستوى من مستوياته */
  var DEFAULT_REWARDS = [
    { name: "الذهاب للمكتبة", cost: null },
    { name: "الذهاب للنادي", cost: null },
    { name: "الذهاب للحديقة", cost: 700, priceFrom: "مستوى ٧٠٠–١٠٠٠ (رحلة إلى الحديقة)" },
    { name: "الذهاب للسينما", cost: null },
    { name: "الذهاب للملاهي", cost: null },
    { name: "اللعب باللعبة المفضلة", cost: null },
    { name: "شراء لعبة جديدة", cost: 1300, priceFrom: "مستوى ١٣٠٠–١٦٠٠" },
    { name: "الحديث في التليفون", cost: null },
    { name: "اللعب على التليفون أو التاب ربع ساعة", cost: null },
    { name: "مشاهدة التلفزيون ربع ساعة", cost: null },
    { name: "اللعب مع الأصدقاء ربع ساعة", cost: null },
    { name: "شراء حاجة حلوة", cost: null },
    { name: "قراءة قصة قبل النوم", cost: null },
    { name: "مشاهدة فيلم أو مسلسل", cost: null },
    { name: "المشاركة في اللعب مع الأب أو الأم", cost: null },
    { name: "العزومة على الغداء أو العشاء", cost: null },
    { name: "طلب أو اختيار نوع الطعام", cost: null },
    { name: "طلب أو اختيار حلوى", cost: null },
    { name: "هدية مالية بسيطة ١٠ جنيه", cost: 5000, priceFrom: "سعر مكتوب في ملفه" },
    { name: "الخروج لزيارة أحد الأقارب", cost: null },
    { name: "هدية بسيطة", cost: 1000, priceFrom: "سعر مكتوب في ملفه" },
    { name: "دعوة صديق لقضاء وقت معانا", cost: null },
    { name: "الاستيقاظ لمدة ساعة زيادة", cost: 700, priceFrom: "مستوى ٧٠٠–١٠٠٠" },
    { name: "مبلغ من النقود", cost: null },
    { name: "مصروف جيب ٥٠ جنيه", cost: null },
    { name: "استبدال النقط بالفلوس", cost: null },
    { name: "حضور حفلة مع صديق", cost: null },
    { name: "موعد عشاء خاص مع أمي", cost: 1300, priceFrom: "شريحة ١٣٠٠–١٦٠٠" },
    { name: "موعد عشاء خاص مع أبي", cost: 1300, priceFrom: "شريحة ١٣٠٠–١٦٠٠" },
    { name: "تخييم وفيلم في البيت من اختيار الطفل", cost: 700, priceFrom: "شريحة ٧٠٠–١٠٠٠" },
    { name: "طلب صنع طبخة مفضلة", cost: 500, priceFrom: "شريحة ٥٠٠–٧٠٠" },
    { name: "طلب صنع حلوى مفضلة", cost: 500, priceFrom: "شريحة ٥٠٠–٧٠٠" }
  ];

  /* سُلّم المكافآت الشهرية المتدرّج (٨ شرائح) + بونص ترحيل للشهر الجاي */
  var REWARD_TIERS = [
    { id: "t0", min: 0, max: 499, label: "أقل من ٥٠٠", rollover: 0,
      rewards: ["هدية بسيطة مثل قطعة حلوى صغيرة", "هدية بسيطة مثل بالون"] },
    { id: "t1", min: 500, max: 699, label: "٥٠٠ – ٦٩٩", rollover: 0,
      rewards: ["طلب صنع طبخة مفضلة", "طلب صنع حلوى مفضلة", "هدية بسيطة"] },
    { id: "t2", min: 700, max: 999, label: "٧٠٠ – ٩٩٩", rollover: 100,
      rewards: ["تخييم وفيلم في البيت من اختيار الطفل", "شراء حلويات من البقالة", "سهر نص ساعة زيادة في العطلة", "+١٠٠ نجمة بونص للشهر الجاي"] },
    { id: "t3", min: 1000, max: 1299, label: "١٠٠٠ – ١٢٩٩", rollover: 200,
      rewards: ["رحلة إلى الحديقة", "شراء كتاب جديد", "سهر ساعة زيادة في العطلة", "+٢٠٠ نجمة بونص للشهر الجاي"] },
    { id: "t4", min: 1300, max: 1599, label: "١٣٠٠ – ١٥٩٩", rollover: 300,
      rewards: ["موعد عشاء خاص مع أمي", "موعد عشاء خاص مع أبي", "ساعة على الكمبيوتر", "+٣٠٠ نجمة بونص للشهر الجاي"] },
    { id: "t5", min: 1600, max: 1999, label: "١٦٠٠ – ١٩٩٩", rollover: 400,
      rewards: ["شراء لعبة جديدة", "دعوة صديق لقضاء وقت معنا", "سهر ساعة زيادة يومين في الشهر", "+٤٠٠ نجمة بونص للشهر الجاي"] },
    { id: "t6", min: 2000, max: 2499, label: "٢٠٠٠ – ٢٤٩٩", rollover: 500,
      rewards: ["هدية بقيمة مشجعة", "الذهاب لمدينة الألعاب", "سهر ساعة زيادة ٣ أيام في الشهر", "+٥٠٠ نقطة بونص للشهر الجاي"] },
    { id: "t7", min: 2500, max: null, label: "٢٥٠٠ فأكثر", rollover: 500,
      rewards: ["مبلغ نقدي مشجع", "مكافأة كبيرة من اختيار الطفل", "+٥٠٠ نقطة بونص للشهر الجاي"] }
  ];

  /* قاعدة الأقوال = ١ / الأفعال = ١٠ */
  var WORDS_VS_ACTIONS = { words: 1, actions: 10 };

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var v = JSON.parse(raw);
      return v && typeof v === "object" ? v : fallback;
    } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }
  function ruleLabel(id) {
    for (var i = 0; i < RULES.length; i++) if (RULES[i].id === id) return RULES[i].label;
    return RULES[0].label;
  }
  function ruleUnit(id) {
    for (var i = 0; i < RULES.length; i++) if (RULES[i].id === id) return RULES[i].unit;
    return "";
  }

  /* كلمات مفتاحية: توحيد الهمزات والتاء المربوطة وشيل «ال» من أول الكلمة */
  function arNormWord(w) {
    var x = String(w == null ? "" : w);
    x = x.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "");
    x = x.replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي");
    x = x.replace(/^ال/, "");
    return x.trim();
  }
  function normKeywords(v) {
    var out = [], seen = {};
    (Array.isArray(v) ? v : String(v || "").split(/[،,\n]/)).forEach(function (w) {
      var k = arNormWord(w).slice(0, 30);
      if (!k || seen[k]) return;
      seen[k] = true;
      out.push(k);
    });
    return out.slice(0, 20);
  }
  function system() {
    var sys = read(KEY, null);
    if (!sys || !Array.isArray(sys.items) || !Array.isArray(sys.rewards)) {
      sys = { version: VERSION, items: [], rewards: [], rate: { enabled: false, pointsPerUnit: 400, unit: "جنيه" }, seeded: false };
    }
    sys.items = sys.items.filter(function (x) { return x && typeof x === "object" && x.id; });
    sys.rewards = sys.rewards.filter(function (x) { return x && typeof x === "object" && x.id; });
    if (!sys.rate || typeof sys.rate !== "object") sys.rate = { enabled: false, pointsPerUnit: 400, unit: "جنيه" };
    /* الرصيد واحد: قايمة المستخدم (كلمة ١ وفعل ١٠). النجوم بقت عرض تقدّم بس، مش رصيد تاني. */
    sys.mode = "lists";
    if (!Array.isArray(sys.stars)) sys.stars = [];
    if (!Array.isArray(sys.starItems)) sys.starItems = [];
    if (!Array.isArray(sys.notes)) sys.notes = [];
    if (!sys.money || typeof sys.money !== "object" || !Array.isArray(sys.money.jars)) {
      sys.money = { unit: "جنيه", jars: [
        { id: "spend", name: "أصرف", pct: 50 },
        { id: "save", name: "أوفر", pct: 40 },
        { id: "give", name: "أتصدق", pct: 10 }
      ] };
    }
    return sys;
  }
  function save(sys) {
    sys.version = VERSION;
    sys.updatedAt = new Date().toISOString();
    return write(KEY, sys);
  }

  /* أول مرة: نحمّل الافتراضي من الإكسل، وبعدها النجوم لو لسه مش موجودة */
  function seedIfEmpty() {
    var sys = system();
    if (sys.seeded && sys.stars.length && sys.notes.length) return sys;
    if (sys.seeded) {
      /* ترقية: نضيف النجوم والملاحظات من غير ما نلمس حاجة موجودة */
      var ST0 = root.RafiqStars || { STARS: [], NOTES: [] };
      (ST0.STARS || []).forEach(function (st) {
        sys.stars.push({ id: st.id, name: st.name, points: st.points, color: st.color });
        (st.items || []).forEach(function (it) {
          sys.starItems.push({ id: uid("s"), starId: st.id, name: it.name, rule: it.rule || "once", createdAt: new Date().toISOString() });
        });
      });
      (ST0.NOTES || []).forEach(function (nm) { sys.notes.push({ id: uid("n"), name: nm }); });
      save(sys);
      return sys;
    }
    DEFAULT_ITEMS.forEach(function (d) { sys.items.push({ id: uid("i"), name: d.name, category: d.category, points: d.points, rule: d.rule, kind: d.kind, createdAt: new Date().toISOString() }); });
    DEFAULT_REWARDS.forEach(function (d) { sys.rewards.push({ id: uid("r"), name: d.name, cost: d.cost, priceFrom: d.priceFrom || null, createdAt: new Date().toISOString() }); });
    var ST = root.RafiqStars || { STARS: [], NOTES: [] };
    (ST.STARS || []).forEach(function (st) {
      sys.stars.push({ id: st.id, name: st.name, points: st.points, color: st.color });
      (st.items || []).forEach(function (it) {
        sys.starItems.push({ id: uid("s"), starId: st.id, name: it.name, rule: it.rule || "once", createdAt: new Date().toISOString() });
      });
    });
    (ST.NOTES || []).forEach(function (nm) {
      sys.notes.push({ id: uid("n"), name: nm });
    });
    sys.mode = "stars";
    sys.seeded = true;
    save(sys);
    return sys;
  }

  /* ---------- النجوم ---------- */
  function starById(id) {
    var sys = system();
    for (var i = 0; i < sys.stars.length; i++) if (sys.stars[i].id === id) return sys.stars[i];
    return null;
  }
  function starItemsOf(starId) {
    return system().starItems.filter(function (i) { return i.starId === starId; });
  }
  /* تغيير قيمة نجمة بيسري على الجاي بس: كل سجل قديم محفوظ بقيمته وقت التسجيل */
  function setStarPoints(starId, points) {
    var sys = system();
    for (var i = 0; i < sys.stars.length; i++) {
      if (sys.stars[i].id !== starId) continue;
      sys.stars[i].points = Math.max(0, Math.round(Number(points) || 0));
      save(sys);
      return sys.stars[i];
    }
    return null;
  }
  function renameStar(starId, name) {
    var sys = system();
    for (var i = 0; i < sys.stars.length; i++) {
      if (sys.stars[i].id !== starId) continue;
      var nm = clean(name, 40);
      if (nm) sys.stars[i].name = nm;
      save(sys);
      return sys.stars[i];
    }
    return null;
  }
  function addStarItem(starId, o) {
    var sys = system();
    var name = clean(o && o.name, 80);
    if (!name || !starById(starId)) return null;
    var item = { id: uid("s"), starId: starId, name: name, rule: RULES.some(function (r) { return r.id === (o && o.rule); }) ? o.rule : "once", createdAt: new Date().toISOString() };
    sys.starItems.push(item);
    save(sys);
    return item;
  }
  function updateStarItem(id, patch) {
    var sys = system();
    for (var i = 0; i < sys.starItems.length; i++) {
      if (sys.starItems[i].id !== id) continue;
      var it = sys.starItems[i];
      if (patch.name != null) { var nm = clean(patch.name, 80); if (nm) it.name = nm; }
      if (patch.rule != null && RULES.some(function (r) { return r.id === patch.rule; })) it.rule = patch.rule;
      if (patch.starId != null && starById(patch.starId)) it.starId = patch.starId;
      it.updatedAt = new Date().toISOString();
      save(sys);
      return it;
    }
    return null;
  }
  function removeStarItem(id) {
    var sys = system();
    var at = -1;
    for (var i = 0; i < sys.starItems.length; i++) if (sys.starItems[i].id === id) { at = i; break; }
    if (at < 0) return null;
    var item = sys.starItems.splice(at, 1)[0];
    save(sys);
    return { item: item, index: at };
  }
  function restoreStarItem(item, at) {
    var sys = system();
    sys.starItems.splice(Math.max(0, Math.min(at || 0, sys.starItems.length)), 0, item);
    save(sys);
  }

  /* الرصيد واحد بس: مفيش تبديل لنظام تاني */
  function setMode() {
    var sys = system();
    sys.mode = "lists";
    save(sys);
    return "lists";
  }

  /* القايمة الفعّالة حسب النظام المختار */
  function actions() {
    var sys = system();
    if (sys.mode === "lists") {
      return sys.items.filter(function (i) { return i.kind !== "note"; }).map(function (i) {
        return { id: i.id, name: i.name, category: i.category, points: i.points, rule: i.rule, kind: "action", star: null };
      });
    }
    var out = [];
    sys.stars.forEach(function (st) {
      sys.starItems.filter(function (i) { return i.starId === st.id; }).forEach(function (i) {
        out.push({ id: i.id, name: i.name, category: st.name, points: st.points, rule: i.rule, kind: "action", star: { id: st.id, name: st.name, color: st.color, points: st.points } });
      });
    });
    return out;
  }
  function notesList() {
    var sys = system();
    if (sys.notes.length) return sys.notes.map(function (n) { return { id: n.id, name: n.name }; });
    return sys.items.filter(function (i) { return i.kind === "note"; }).map(function (i) { return { id: i.id, name: i.name }; });
  }
  function actionById(id) {
    var list = actions();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  /* ---------- مراجعة اليوم (من غير نقاط) ---------- */
  function reviewItems() {
    var ST = root.RafiqStars || { REVIEW: [] };
    return ST.REVIEW || [];
  }
  function reviewDay(kidId, dayKey) {
    var doc = kidDoc(kidId);
    if (!doc) return [];
    if (!doc.review || typeof doc.review !== "object") doc.review = {};
    var arr = doc.review[dayKey];
    return Array.isArray(arr) ? arr : [];
  }
  function toggleReview(kidId, dayKey, idx) {
    var doc = kidDoc(kidId);
    if (!doc) return null;
    if (!doc.review || typeof doc.review !== "object") doc.review = {};
    var arr = Array.isArray(doc.review[dayKey]) ? doc.review[dayKey].slice() : [];
    var at = arr.indexOf(idx);
    if (at >= 0) arr.splice(at, 1); else arr.push(idx);
    doc.review[dayKey] = arr;
    K.saveKid(doc);
    return arr;
  }

  /* ---------- قايمة الأعمال ---------- */
  function addItem(o) {
    var sys = system();
    var name = clean(o && o.name, 60);
    if (!name) return null;
    var item = {
      id: uid("i"), name: name,
      category: CATEGORIES.indexOf(o.category) >= 0 ? o.category : CATEGORIES[0],
      points: Math.max(0, Math.round(Number(o.points) || 0)),
      rule: RULES.some(function (r) { return r.id === o.rule; }) ? o.rule : "once",
      kind: o.kind === "note" ? "note" : "action",
      keywords: normKeywords(o && o.keywords),
      createdAt: new Date().toISOString()
    };
    sys.items.push(item);
    save(sys);
    return item;
  }
  function updateItem(id, patch) {
    var sys = system();
    for (var i = 0; i < sys.items.length; i++) {
      if (sys.items[i].id !== id) continue;
      var it = sys.items[i];
      if (patch.name != null) { var nm = clean(patch.name, 60); if (nm) it.name = nm; }
      if (patch.category != null && CATEGORIES.indexOf(patch.category) >= 0) it.category = patch.category;
      if (patch.points != null) it.points = Math.max(0, Math.round(Number(patch.points) || 0));
      if (patch.rule != null && RULES.some(function (r) { return r.id === patch.rule; })) it.rule = patch.rule;
      if (patch.kind != null) it.kind = patch.kind === "note" ? "note" : "action";
      if (patch.keywords != null) it.keywords = normKeywords(patch.keywords);
      it.updatedAt = new Date().toISOString();
      save(sys);
      return it;
    }
    return null;
  }
  function removeItem(id) {
    var sys = system();
    var at = -1;
    for (var i = 0; i < sys.items.length; i++) if (sys.items[i].id === id) { at = i; break; }
    if (at < 0) return null;
    var item = sys.items.splice(at, 1)[0];
    save(sys);
    return { item: item, index: at };
  }
  function restoreItem(item, at) {
    var sys = system();
    sys.items.splice(Math.max(0, Math.min(at || 0, sys.items.length)), 0, item);
    save(sys);
  }

  /* ---------- قايمة المكافآت ---------- */
  function addReward(o) {
    var sys = system();
    var name = clean(o && o.name, 60);
    if (!name) return null;
    var cost = o.cost === "" || o.cost == null ? null : Math.max(0, Math.round(Number(o.cost)));
    if (!Number.isFinite(cost)) cost = null;
    var reward = { id: uid("r"), name: name, cost: cost, createdAt: new Date().toISOString() };
    sys.rewards.push(reward);
    save(sys);
    return reward;
  }
  function updateReward(id, patch) {
    var sys = system();
    for (var i = 0; i < sys.rewards.length; i++) {
      if (sys.rewards[i].id !== id) continue;
      var r = sys.rewards[i];
      if (patch.name != null) { var nm = clean(patch.name, 60); if (nm) r.name = nm; }
      if (patch.cost !== undefined) {
        var c = patch.cost === "" || patch.cost == null ? null : Math.max(0, Math.round(Number(patch.cost)));
        r.cost = Number.isFinite(c) ? c : null;
      }
      r.updatedAt = new Date().toISOString();
      save(sys);
      return r;
    }
    return null;
  }
  function removeReward(id) {
    var sys = system();
    var at = -1;
    for (var i = 0; i < sys.rewards.length; i++) if (sys.rewards[i].id === id) { at = i; break; }
    if (at < 0) return null;
    var reward = sys.rewards.splice(at, 1)[0];
    save(sys);
    return { reward: reward, index: at };
  }
  function restoreReward(reward, at) {
    var sys = system();
    sys.rewards.splice(Math.max(0, Math.min(at || 0, sys.rewards.length)), 0, reward);
    save(sys);
  }

  /* رجّع الافتراضي: بيضيف الناقص بس، ومايمسحش أي حاجة هو عاملها */
  function restoreDefaults() {
    var sys = system();
    var haveItems = {};
    sys.items.forEach(function (x) { haveItems[clean(x.name, 60)] = true; });
    var haveRewards = {};
    sys.rewards.forEach(function (x) { haveRewards[clean(x.name, 60)] = true; });
    var addedItems = 0, addedRewards = 0;
    DEFAULT_ITEMS.forEach(function (d) {
      if (haveItems[d.name]) return;
      sys.items.push({ id: uid("i"), name: d.name, category: d.category, points: d.points, rule: d.rule, kind: d.kind, createdAt: new Date().toISOString() });
      addedItems++;
    });
    DEFAULT_REWARDS.forEach(function (d) {
      if (haveRewards[d.name]) return;
      sys.rewards.push({ id: uid("r"), name: d.name, cost: d.cost, priceFrom: d.priceFrom || null, createdAt: new Date().toISOString() });
      addedRewards++;
    });
    sys.seeded = true;
    save(sys);
    return { addedItems: addedItems, addedRewards: addedRewards };
  }

  function setRate(enabled, pointsPerUnit) {
    var sys = system();
    sys.rate.enabled = !!enabled;
    var v = Math.max(1, Math.round(Number(pointsPerUnit) || 400));
    sys.rate.pointsPerUnit = v;
    save(sys);
    return sys.rate;
  }

  /* ---------- سجل كل ولد ---------- */
  function kidDoc(id) { return K && K.getKid ? K.getKid(id) : null; }
  function kidLog(id) {
    var doc = kidDoc(id);
    if (!doc) return { log: [], claims: [] };
    if (!doc.points || typeof doc.points !== "object") doc.points = { log: [], claims: [] };
    if (!Array.isArray(doc.points.log)) doc.points.log = [];
    if (!Array.isArray(doc.points.claims)) doc.points.claims = [];
    return doc.points;
  }
  function saveKidPoints(id, points) {
    var doc = kidDoc(id);
    if (!doc) return false;
    doc.points = points;
    return K.saveKid(doc);
  }

  function entryTotal(item, count) {
    if (!item || item.kind === "note") return 0;
    var n = item.rule === "once" ? 1 : Math.max(1, Math.round(Number(count) || 1));
    return Math.max(0, Math.round(Number(item.points) || 0)) * n;
  }

  function addEntry(id, itemId, count) {
    var sys = system();
    var item = actionById(itemId);
    if (!item) {
      for (var j = 0; j < sys.items.length; j++) if (sys.items[j].id === itemId) { item = sys.items[j]; break; }
    }
    if (!item) return null;
    var n = item.rule === "once" ? 1 : Math.max(1, Math.round(Number(count) || 1));
    var entry = {
      id: uid("e"),
      itemId: item.id,
      name: item.name,
      category: item.category,
      kind: item.kind,
      rule: item.rule,
      ruleLabel: ruleLabel(item.rule),
      count: n,
      unitPoints: item.points,
      star: item.star || null,
      total: entryTotal(item, n),
      at: new Date().toISOString(),
      status: item.kind === "note" ? "note" : "pending"
    };
    var pts = kidLog(id);
    pts.log.unshift(entry);
    return saveKidPoints(id, pts) ? entry : null;
  }
  function addNoteEntry(id, name) {
    var nm = clean(name, 90);
    if (!nm) return null;
    var entry = { id: uid("e"), itemId: null, name: nm, category: "ملاحظات", kind: "note", rule: "once", ruleLabel: "مرة واحدة", count: 1, unitPoints: 0, star: null, total: 0, at: new Date().toISOString(), status: "note" };
    var pts = kidLog(id);
    pts.log.unshift(entry);
    return saveKidPoints(id, pts) ? entry : null;
  }

  function approveEntry(id, entryId) {
    var pts = kidLog(id);
    for (var i = 0; i < pts.log.length; i++) {
      if (pts.log[i].id !== entryId) continue;
      if (pts.log[i].kind === "note") return null;
      pts.log[i].status = "approved";
      pts.log[i].approvedAt = new Date().toISOString();
      saveKidPoints(id, pts);
      return pts.log[i];
    }
    return null;
  }
  function removeEntry(id, entryId) {
    var pts = kidLog(id);
    var at = -1;
    for (var i = 0; i < pts.log.length; i++) if (pts.log[i].id === entryId) { at = i; break; }
    if (at < 0) return null;
    var e = pts.log.splice(at, 1)[0];
    var paidMonth = K.rolloverSourceMonth(e);
    if (paidMonth) {
      pts.rolloverMonths = K.cleanRolloverMonths(pts.rolloverMonths);
      pts.rolloverMonths[paidMonth] = true;
    }
    if (!saveKidPoints(id, pts)) return null;
    return { entry: e, index: at };
  }
  function restoreEntry(id, entry, at) {
    if (!entry || !entry.id) return false;
    var pts = kidLog(id);
    var sourceMonth = entry.itemId === "rollover" && entry.sourceMonth;
    if (pts.log.some(function (e) {
      return e && (e.id === entry.id || (sourceMonth && K.rolloverSourceMonth(e) === sourceMonth));
    })) return false;
    pts.log.splice(Math.max(0, Math.min(at || 0, pts.log.length)), 0, entry);
    return saveKidPoints(id, pts);
  }

  function addClaim(id, rewardId) {
    if (!kidDoc(id)) return null;
    var sys = system();
    var reward = null;
    for (var i = 0; i < sys.rewards.length; i++) if (sys.rewards[i].id === rewardId) { reward = sys.rewards[i]; break; }
    if (!reward || reward.cost == null) return null;
    var b = balance(id);
    if (b.points < reward.cost) return { error: "الرصيد مش كفاية لسه." };
    var claim = { id: uid("c"), rewardId: reward.id, name: reward.name, cost: reward.cost, at: new Date().toISOString(), status: "pending" };
    var pts = kidLog(id);
    pts.claims.unshift(claim);
    return saveKidPoints(id, pts) ? claim : null;
  }
  function approveClaim(id, claimId) {
    var pts = kidLog(id);
    var claim = null;
    for (var i = 0; i < pts.claims.length; i++) if (pts.claims[i].id === claimId) { claim = pts.claims[i]; break; }
    if (!claim || claim.status !== "pending") return null;
    var b = balance(id);
    if (b.points < claim.cost) return { error: "الرصيد اتغير، مش كفاية دلوقتي." };
    claim.status = "approved";
    claim.approvedAt = new Date().toISOString();
    return saveKidPoints(id, pts) ? claim : null;
  }
  function rejectClaim(id, claimId) {
    var pts = kidLog(id);
    for (var i = 0; i < pts.claims.length; i++) {
      if (pts.claims[i].id !== claimId || pts.claims[i].status !== "pending") continue;
      pts.claims[i].status = "rejected";
      pts.claims[i].rejectedAt = new Date().toISOString();
      return saveKidPoints(id, pts) ? pts.claims[i] : null;
    }
    return null;
  }

  /* ---------- المصروف وجرار التوفير ---------- */
  function moneySys() { return system().money; }
  function jars() { return moneySys().jars; }
  function jarById(id) {
    var js = jars();
    for (var i = 0; i < js.length; i++) if (js[i].id === id) return js[i];
    return null;
  }
  function setJar(id, patch) {
    var sys = system();
    for (var i = 0; i < sys.money.jars.length; i++) {
      if (sys.money.jars[i].id !== id) continue;
      var j = sys.money.jars[i];
      if (patch.name != null) { var nm = clean(patch.name, 30); if (nm) j.name = nm; }
      if (patch.pct != null) j.pct = Math.max(0, Math.min(100, Math.round(Number(patch.pct) || 0)));
      save(sys);
      return j;
    }
    return null;
  }
  function addJar(name, pct) {
    var sys = system();
    var nm = clean(name, 30);
    if (!nm) return null;
    var id = "j" + Date.now().toString(36).slice(-4);
    var j = { id: id, name: nm, pct: Math.max(0, Math.min(100, Math.round(Number(pct) || 0))) };
    sys.money.jars.push(j);
    save(sys);
    return j;
  }
  function removeJar(id) {
    var sys = system();
    var at = -1;
    for (var i = 0; i < sys.money.jars.length; i++) if (sys.money.jars[i].id === id) { at = i; break; }
    if (at < 0 || sys.money.jars.length <= 1) return null;
    var j = sys.money.jars.splice(at, 1)[0];
    save(sys);
    return { jar: j, index: at };
  }
  function restoreJar(jar, at) {
    var sys = system();
    sys.money.jars.splice(Math.max(0, Math.min(at || 0, sys.money.jars.length)), 0, jar);
    save(sys);
  }

  function moneyEntries(kidId) {
    var doc = kidDoc(kidId);
    if (!doc) return [];
    if (!doc.money || typeof doc.money !== "object") doc.money = { entries: [] };
    if (!Array.isArray(doc.money.entries)) doc.money.entries = [];
    return doc.money.entries;
  }
  function saveMoney(kidId, entries) {
    var doc = kidDoc(kidId);
    if (!doc) return false;
    if (!doc.money || typeof doc.money !== "object") doc.money = { entries: [] };
    doc.money.entries = entries.slice(0, 500);
    return K.saveKid(doc);
  }
  function moneyBalance(kidId) {
    var out = {}, total = 0;
    jars().forEach(function (j) { out[j.id] = 0; });
    moneyEntries(kidId).forEach(function (e) {
      if (!e || !e.jarId) return;
      if (!(e.jarId in out)) out[e.jarId] = 0;
      out[e.jarId] += (e.dir === "out" ? -1 : 1) * (Number(e.amount) || 0);
      total += (e.dir === "out" ? -1 : 1) * (Number(e.amount) || 0);
    });
    return { jars: out, total: total, unit: moneySys().unit };
  }

  /* دخل: يا جرة واحدة، يا تقسيم على الجرار بنسبها */
  function addIncome(kidId, o) {
    var amount = Math.max(0, Number(o && o.amount) || 0);
    if (!amount) return null;
    var list = moneyEntries(kidId).slice();
    var at = new Date().toISOString();
    var kind = o.kind || "allowance";
    if (o.split) {
      var js = jars(), totalPct = js.reduce(function (a, j) { return a + (Number(j.pct) || 0); }, 0);
      if (!totalPct) return null;
      var left = amount;
      js.forEach(function (j, idx) {
        var share = idx === js.length - 1 ? left : Math.round((amount * (Number(j.pct) || 0) / totalPct) * 100) / 100;
        share = Math.max(0, Math.min(left, share));
        left = Math.round((left - share) * 100) / 100;
        if (share > 0) list.unshift({ id: uid("m"), dir: "in", kind: kind, amount: share, jarId: j.id, note: clean(o.note, 60), at: at, split: true });
      });
    } else {
      var jar = jarById(o.jarId) ? o.jarId : (jars()[0] || {}).id;
      list.unshift({ id: uid("m"), dir: "in", kind: kind, amount: amount, jarId: jar, note: clean(o.note, 60), at: at });
    }
    saveMoney(kidId, list);
    return list[0];
  }
  function addExpense(kidId, o) {
    var amount = Math.max(0, Number(o && o.amount) || 0);
    if (!amount) return null;
    var jar = jarById(o.jarId) ? o.jarId : (jars()[0] || {}).id;
    var bal = moneyBalance(kidId).jars[jar] || 0;
    if (amount > bal) return { error: "اللي في الجرة " + num0(bal) + " بس." };
    var list = moneyEntries(kidId).slice();
    var entry = { id: uid("m"), dir: "out", kind: "spend", amount: amount, jarId: jar, note: clean(o.note, 60), at: new Date().toISOString() };
    list.unshift(entry);
    saveMoney(kidId, list);
    return entry;
  }
  function removeMoneyEntry(kidId, entryId) {
    var list = moneyEntries(kidId);
    var at = -1;
    for (var i = 0; i < list.length; i++) if (list[i].id === entryId) { at = i; break; }
    if (at < 0) return null;
    var copy = list.slice();
    var e = copy.splice(at, 1)[0];
    saveMoney(kidId, copy);
    return { entry: e, index: at };
  }
  function restoreMoneyEntry(kidId, entry, at) {
    var list = moneyEntries(kidId).slice();
    list.splice(Math.max(0, Math.min(at || 0, list.length)), 0, entry);
    saveMoney(kidId, list);
  }
  function num0(v) { return String(Math.round(v * 100) / 100); }

  /* استبدال نقاط بفلوس: بيتخصم من النقاط ويدخل الجرة اللي يختارها الأب */
  function exchangePoints(kidId, o) {
    var rate = system().rate;
    var pts = Math.max(0, Math.round(Number(o && o.points) || 0));
    if (!pts) return null;
    if (pts > balance(kidId).points) return { error: "النقاط مش كفاية لسه." };
    var per = Number(rate.pointsPerUnit) || 400;
    var egp = Math.round((pts / per) * 100) / 100;
    if (egp <= 0) return { error: "المبلغ صغير جدًا، محتاج " + per + " نقطة على الأقل للجنيه." };
    var jar = jarById(o.jarId) ? o.jarId : (jars()[0] || {}).id;
    var list = moneyEntries(kidId).slice();
    var entry = { id: uid("m"), dir: "in", kind: "exchange", amount: egp, pointsSpent: pts, jarId: jar, note: "استبدال نقاط", at: new Date().toISOString() };
    list.unshift(entry);
    saveMoney(kidId, list);
    return entry;
  }
  function exchangedPoints(kidId) {
    return moneyEntries(kidId).reduce(function (a, e) {
      return a + (e && e.kind === "exchange" ? (Number(e.pointsSpent) || 0) : 0);
    }, 0);
  }

  /* الرصيد: المعتمد بس، والمكافآت المعتمدة بتتخصم منه (استبدال مش عقاب) */
  function balance(id) {
    var pts = kidLog(id);
    var earned = 0, pending = 0, spent = 0, pendingClaims = 0;
    pts.log.forEach(function (e) {
      if (e.kind === "note") return;
      if (e.status === "approved") earned += Number(e.total) || 0;
      else if (e.status === "pending") pending += Number(e.total) || 0;
    });
    pts.claims.forEach(function (c) {
      if (c.status === "approved") spent += Number(c.cost) || 0;
      else if (c.status === "pending") pendingClaims += Number(c.cost) || 0;
    });
    var rate = system().rate;
    /* نقاط المهام المعتمدة من قسم الأولاد بتتحسب في نفس الرصيد */
    var base = 0;
    try { base = K && K.points ? (Number(K.points(id).total) || 0) : 0; } catch (e) { base = 0; }
    spent += exchangedPoints(id);
    var points = Math.max(0, base + earned - spent);
    return {
      base: base,
      earned: earned,
      spent: spent,
      points: points,
      pending: pending,
      pendingClaims: pendingClaims,
      egp: rate.enabled ? points / (Number(rate.pointsPerUnit) || 400) : null,
      rate: rate
    };
  }

  function remaining(id, cost) {
    if (cost == null) return null;
    return Math.max(0, cost - balance(id).points);
  }

  /* الشريحة الحالية والشريحة القادمة في سُلّم المكافآت الشهرية */
  function tierFor(points) {
    var n = Number(points);
    var p = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    var cur = REWARD_TIERS[0], next = REWARD_TIERS[1] || null;
    for (var i = 0; i < REWARD_TIERS.length; i++) {
      var t = REWARD_TIERS[i];
      if (p >= t.min && (t.max == null || p <= t.max)) {
        cur = t;
        next = REWARD_TIERS[i + 1] || null;
        break;
      }
    }
    var toNext = next ? Math.max(0, next.min - p) : 0;
    var span = next ? Math.max(1, next.min - cur.min) : 1;
    var pct = next ? Math.min(100, Math.round(((p - cur.min) / span) * 100)) : 100;
    return { current: cur, next: next, toNext: toNext, pct: pct, points: p };
  }

  /* جدول الـ ٧ أيام الأخيرة للطفل (نقاط كل يوم + مجموع الأسبوع + التراكمي + بعد صرف الجوائز) */
  function weekMatrix(kidId) {
    var pts = kidLog(kidId);
    var bal = balance(kidId);
    var dayNames = ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];
    var days = [];
    var byKey = {};
    var now = new Date();
    for (var i = 6; i >= 0; i--) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      var k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      var row = { key: k, label: dayNames[d.getDay()], pts: 0 };
      days.push(row);
      byKey[k] = row;
    }
    pts.log.forEach(function (e) {
      if (!e || e.kind === "note" || e.status !== "approved" || !e.at) return;
      var k = String(e.at).slice(0, 10);
      if (byKey[k]) byKey[k].pts += Number(e.total) || 0;
    });
    var weekTotal = days.reduce(function (s, x) { return s + x.pts; }, 0);
    return { days: days, weekTotal: weekTotal, cumulative: bal.points, spent: bal.spent };
  }

  function earnedInMonth(doc, month) {
    var total = 0;
    function add(v) {
      var n = Number(v);
      if (Number.isFinite(n) && n > 0) total += n;
    }
    var log = doc.points && Array.isArray(doc.points.log) ? doc.points.log : [];
    log.forEach(function (entry) {
      if (!entry || entry.status !== "approved" || entry.kind === "note" || entry.itemId === "rollover") return;
      if (K.rewardMonth(entry.at || entry.approvedAt) === month) add(entry.total);
    });
    doc.tasks.forEach(function (task) {
      if (!task) return;
      Object.keys(task.checks || {}).forEach(function (key) {
        var check = task.checks[key];
        if (!check || !check.approved) return;
        var m = K.rewardMonth(check.doneAt) || K.rewardMonth(check.approvedAt);
        // Legacy daily checks can have a dated key but no timestamps.
        if (!m && /^\d{4}-\d{2}-\d{2}$/.test(key)) m = key.slice(0, 7);
        if (m === month) add(task.points);
      });
    });
    return total;
  }

  function monthlyTier(kidId) {
    var month = K.rewardMonth(new Date());
    var doc = kidDoc(kidId);
    return Object.assign(tierFor(doc ? earnedInMonth(doc, month) : 0), { month: month });
  }

  function rolloverFor(doc, now) {
    var creditMonth = K.rewardMonth(now);
    var sourceMonth = K.previousRewardMonth(creditMonth);
    var pts = doc.points || {};
    var earned = earnedInMonth(doc, sourceMonth);
    var tier = tierFor(earned).current;
    var claimed = (pts.rolloverMonths || {})[sourceMonth] === true ||
      (Array.isArray(pts.log) ? pts.log : []).some(function (entry) { return K.rolloverSourceMonth(entry) === sourceMonth; });
    return { sourceMonth: sourceMonth, creditMonth: creditMonth, earned: earned,
      tier: tier, bonus: tier.rollover, claimed: claimed, eligible: !claimed && tier.rollover > 0 };
  }
  function rolloverOffer(kidId) {
    var doc = kidDoc(kidId);
    return doc ? rolloverFor(doc, new Date()) : null;
  }

  /* بنحسب الشريحة من التخزين عند الصرف؛ الزر مش مصدر للمبلغ أو الشهر. */
  function claimRolloverBonus(kidId, expectedSourceMonth) {
    var doc = kidDoc(kidId);
    if (!doc) return null;
    var now = new Date();
    var offer = rolloverFor(doc, now);
    if (!offer.eligible || offer.sourceMonth !== expectedSourceMonth) return null;
    var pts = doc.points && typeof doc.points === "object" ? doc.points : (doc.points = {});
    if (!Array.isArray(pts.log)) pts.log = [];
    if (!Array.isArray(pts.claims)) pts.claims = [];
    pts.rolloverMonths = K.cleanRolloverMonths(pts.rolloverMonths);
    var entry = {
      id: "rollover:" + offer.sourceMonth, itemId: "rollover",
      name: "بونص ترحيل الشهر (" + offer.tier.label + ")", category: "بونص",
      points: offer.bonus, rule: "once", count: 1, total: offer.bonus, kind: "action",
      status: "approved", at: now.toISOString(), sourceMonth: offer.sourceMonth, creditMonth: offer.creditMonth
    };
    pts.log.unshift(entry);
    pts.rolloverMonths[offer.sourceMonth] = true;
    return K.saveKid(doc) ? entry : null;
  }

  /* نجاحات الولد: عرض تقدّم من السجل المعتمد، مش رصيد مالي منفصل */
  function starProgress(id) {
    var sys = system();
    var pts = kidLog(id);
    var map = {};
    pts.log.forEach(function (e) {
      if (!e || !e.star || !e.star.id) return;
      if (e.status !== "approved") return;
      if (!map[e.star.id]) map[e.star.id] = { id: e.star.id, name: e.star.name || "", color: e.star.color || "#5c8a6b", count: 0, points: 0 };
      map[e.star.id].count += 1;
      map[e.star.id].points += Number(e.total) || 0;
    });
    return sys.stars.map(function (st) {
      return map[st.id] || { id: st.id, name: st.name, color: st.color, count: 0, points: 0 };
    }).filter(function (x) { return x.count > 0; });
  }

  var api = {
    VERSION: VERSION, CATEGORIES: CATEGORIES, RULES: RULES,
    DEFAULT_ITEMS: DEFAULT_ITEMS, DEFAULT_REWARDS: DEFAULT_REWARDS,
    REWARD_TIERS: REWARD_TIERS, WORDS_VS_ACTIONS: WORDS_VS_ACTIONS,
    tierFor: tierFor, monthlyTier: monthlyTier, weekMatrix: weekMatrix,
    rolloverOffer: rolloverOffer, claimRolloverBonus: claimRolloverBonus,
    ruleLabel: ruleLabel, ruleUnit: ruleUnit, entryTotal: entryTotal, arNormWord: arNormWord, normKeywords: normKeywords,
    system: system, save: save, seedIfEmpty: seedIfEmpty,
    addItem: addItem, updateItem: updateItem, removeItem: removeItem, restoreItem: restoreItem,
    addReward: addReward, updateReward: updateReward, removeReward: removeReward, restoreReward: restoreReward,
    restoreDefaults: restoreDefaults, setRate: setRate,
    kidLog: kidLog, addEntry: addEntry, addNoteEntry: addNoteEntry, approveEntry: approveEntry, removeEntry: removeEntry, restoreEntry: restoreEntry,
    starById: starById, starItemsOf: starItemsOf, setStarPoints: setStarPoints, renameStar: renameStar,
    addStarItem: addStarItem, updateStarItem: updateStarItem, removeStarItem: removeStarItem, restoreStarItem: restoreStarItem,
    setMode: setMode, starProgress: starProgress, actions: actions, notesList: notesList, actionById: actionById,
    reviewItems: reviewItems, reviewDay: reviewDay, toggleReview: toggleReview,
    moneySys: moneySys, jars: jars, jarById: jarById, setJar: setJar, addJar: addJar, removeJar: removeJar, restoreJar: restoreJar,
    moneyEntries: moneyEntries, moneyBalance: moneyBalance, addIncome: addIncome, addExpense: addExpense,
    removeMoneyEntry: removeMoneyEntry, restoreMoneyEntry: restoreMoneyEntry, exchangePoints: exchangePoints, exchangedPoints: exchangedPoints,
    addClaim: addClaim, approveClaim: approveClaim, rejectClaim: rejectClaim,
    balance: balance, remaining: remaining
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqPoints = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
