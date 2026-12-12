/* رفيق — المخزن الموحّد لميزات v2: الوارد، ميقاتي (الصلوات والأذكار)، الوعود، الصحة، التعلّم،
   ونظام التحفيز الشخصي والوضع الحازم. جميع المفاتيح معزولة ببادئة rafiq.* فقط. */
(function (root) {
  "use strict";

  var KEYS = {
    inbox: "rafiq.inbox.v1",
    worship: "rafiq.worship.v1",
    promises: "rafiq.promises.v1",
    health: "rafiq.health.v1",
    meds: "rafiq.meds.v1",
    wallet: "rafiq.wallet.v1",
    drawings: "rafiq.drawings.v1",
    learning: "rafiq.learning.v1",
    game: "rafiq.game.v1",
    backupMeta: "rafiq.backup.meta.v1"
  };

  function uid(p) { return (p || "x") + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max || 200); }
  function pad2(n) { return String(n).padStart(2, "0"); }
  function todayKey(d) {
    var x = d instanceof Date ? d : new Date();
    return x.getFullYear() + "-" + pad2(x.getMonth() + 1) + "-" + pad2(x.getDate());
  }
  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var v = JSON.parse(raw);
      return v != null ? v : fallback;
    } catch (e) { return fallback; }
  }
  function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; }
    catch (e) { return false; }
  }

  /* ================== 1. الوارد والفرز (Inbox) ================== */
  function inboxList() {
    var doc = read(KEYS.inbox, { items: [] });
    return Array.isArray(doc.items) ? doc.items : [];
  }
  function addInbox(text, source) {
    var t = clean(text, 400);
    if (!t) return null;
    var items = inboxList();
    var item = { id: uid("in"), text: t, source: source || "quick", at: new Date().toISOString() };
    items.unshift(item);
    write(KEYS.inbox, { items: items.slice(0, 200) });
    return item;
  }
  function removeInbox(id) {
    var items = inboxList().filter(function (x) { return x.id !== id; });
    write(KEYS.inbox, { items: items });
    return true;
  }

  /* ================== 2. ميقاتي (الصلوات والأذكار اليومية) ================== */
  var WORSHIP_ITEMS = [
    { id: "fajr", label: "الفجر", kind: "prayer" },
    { id: "dhuhr", label: "الظهر", kind: "prayer" },
    { id: "asr", label: "العصر", kind: "prayer" },
    { id: "maghrib", label: "المغرب", kind: "prayer" },
    { id: "isha", label: "العشاء", kind: "prayer" },
    { id: "adhkar_am", label: "أذكار الصباح", kind: "adhkar" },
    { id: "adhkar_pm", label: "أذكار المساء", kind: "adhkar" }
  ];
  function worshipDoc() {
    var d = read(KEYS.worship, { days: {} });
    if (!d || typeof d.days !== "object") d = { days: {} };
    return d;
  }
  function worshipOf(day) {
    var k = day || todayKey();
    var d = worshipDoc();
    return Array.isArray(d.days[k]) ? d.days[k].slice() : [];
  }
  function toggleWorship(id, day, forceVal) {
    if (!WORSHIP_ITEMS.some(function (w) { return w.id === id; })) return null;
    var k = day || todayKey();
    var d = worshipDoc();
    var list = Array.isArray(d.days[k]) ? d.days[k].slice() : [];
    var idx = list.indexOf(id);
    var on;
    if (forceVal === true) { if (idx < 0) list.push(id); on = true; }
    else if (forceVal === false) { if (idx >= 0) list.splice(idx, 1); on = false; }
    else if (idx >= 0) { list.splice(idx, 1); on = false; }
    else { list.push(id); on = true; }
    d.days[k] = list;
    write(KEYS.worship, d);
    return { id: id, on: on, list: list };
  }
  function worshipStats(day) {
    var list = worshipOf(day);
    var prayers = list.filter(function (id) { return id !== "adhkar_am" && id !== "adhkar_pm"; }).length;
    var adhkar = list.filter(function (id) { return id === "adhkar_am" || id === "adhkar_pm"; }).length;
    return { prayers: prayers, adhkar: adhkar, total: list.length, max: WORSHIP_ITEMS.length };
  }
  function fajrStreak() {
    var d = worshipDoc().days || {};
    var streak = 0;
    var now = new Date();
    for (var i = 0; i < 365; i++) {
      var dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      var k = todayKey(dt);
      var arr = d[k] || [];
      if (arr.indexOf("fajr") >= 0) streak++;
      else if (i > 0) break;
    }
    return streak;
  }

  /* ================== 3. الوعود والمتابعات (Two-Way Personal CRM) ================== */
  function promisesList() {
    var doc = read(KEYS.promises, { items: [] });
    return Array.isArray(doc.items) ? doc.items : [];
  }
  function addPromise(o) {
    var text = clean(o && o.text, 220);
    if (!text) return null;
    var dir = o && o.dir === "promised_me" ? "promised_me" : "i_promised";
    var item = {
      id: uid("pr"),
      dir: dir,
      person: clean(o && o.person, 60) || "شخص",
      text: text,
      due: clean(o && o.due, 20),
      done: false,
      at: new Date().toISOString()
    };
    var list = promisesList();
    list.unshift(item);
    write(KEYS.promises, { items: list.slice(0, 300) });
    return item;
  }
  function togglePromise(id) {
    var list = promisesList();
    var hit = null;
    list.forEach(function (x) {
      if (x.id === id) { x.done = !x.done; x.doneAt = x.done ? new Date().toISOString() : null; hit = x; }
    });
    write(KEYS.promises, { items: list });
    return hit;
  }
  function updatePromise(id, patch) {
    var list = promisesList(), hit = null;
    list = list.map(function (x) {
      if (!x || x.id !== id) return x;
      var p = Object.assign({}, x, patch || {});
      var text = clean(p.text, 220);
      if (!text) return x;
      hit = Object.assign({}, x, {
        text: text,
        person: clean(p.person, 60) || x.person || "شخص",
        dir: p.dir === "promised_me" ? "promised_me" : (p.dir === "i_promised" ? "i_promised" : x.dir),
        due: clean(p.due, 20)
      });
      return hit;
    });
    if (!hit) return null;
    write(KEYS.promises, { items: list.slice(0, 300) });
    return hit;
  }
  function removePromise(id) {
    var list = promisesList().filter(function (x) { return x.id !== id; });
    write(KEYS.promises, { items: list });
    return true;
  }

  /* ================== 4. الصحة (وزن، ضغط، نوم، أدوية) + تقرير الدكتور ================== */
  function healthList() {
    var doc = read(KEYS.health, { items: [] });
    return Array.isArray(doc.items) ? doc.items : [];
  }
  function addHealth(o) {
    var note = clean(o && o.note, 300);
    var sleep = o && o.sleep !== "" && o.sleep != null ? Math.max(0, Math.min(24, Number(o.sleep) || 0)) : null;
    var weight = o && o.weight !== "" && o.weight != null ? Math.max(20, Math.min(300, Number(o.weight) || 0)) : null;
    var bp = clean(o && o.bp, 20);
    var symptom = clean(o && o.symptom, 120);
    if (!note && sleep == null && weight == null && !bp && !symptom) return null;
    var item = {
      id: uid("hl"),
      date: clean(o && o.date, 20) || todayKey(),
      weight: weight,
      bp: bp,
      sleep: sleep,
      symptom: symptom,
      note: note,
      at: new Date().toISOString()
    };
    var list = healthList();
    list.unshift(item);
    write(KEYS.health, { items: list.slice(0, 400) });
    return item;
  }
  function updateHealth(id, patch) {
    var list = healthList(), hit = null;
    list = list.map(function (x) {
      if (!x || x.id !== id) return x;
      var p = Object.assign({}, x, patch || {});
      var weight = p.weight !== "" && p.weight != null && isFinite(Number(p.weight)) ? Math.max(20, Math.min(300, Number(p.weight))) : null;
      var sleep = p.sleep !== "" && p.sleep != null && isFinite(Number(p.sleep)) ? Math.max(0, Math.min(24, Number(p.sleep))) : null;
      var bp = clean(p.bp, 20), note = clean(p.note, 300), symptom = clean(p.symptom, 120);
      if (!note && sleep == null && weight == null && !bp && !symptom) return x;
      hit = Object.assign({}, x, {
        date: clean(p.date, 20) || x.date,
        weight: weight, bp: bp, sleep: sleep, symptom: symptom, note: note
      });
      return hit;
    });
    if (!hit) return null;
    write(KEYS.health, { items: list.slice(0, 400) });
    return hit;
  }
  function removeHealth(id) {
    write(KEYS.health, { items: healthList().filter(function (x) { return x.id !== id; }) });
    return true;
  }

  /* الأدوية اليومية */
  function medsDoc() {
    var d = read(KEYS.meds, { meds: [], log: {} });
    if (!d || typeof d !== "object") d = { meds: [], log: {} };
    if (!Array.isArray(d.meds)) d.meds = [];
    if (!d.log || typeof d.log !== "object") d.log = {};
    return d;
  }
  function medsList() { return medsDoc().meds; }
  /* الدوا ممكن يكون أكتر من مرة في اليوم: بنقرأ الأوقات من times أو من نص الوقت القديم */
  function medTimes(m) {
    var raw = [];
    if (m && Array.isArray(m.times) && m.times.length) raw = m.times.slice();
    else if (m && m.time) raw = String(m.time).split(/[،,\-–]|\s+و\s+/);
    var out = [];
    raw.forEach(function (t) {
      var v = String(t || "").trim();
      var mm = /^(\d{1,2}):(\d{2})$/.exec(v);
      if (!mm) return;
      var hh = Number(mm[1]), mi = Number(mm[2]);
      if (hh > 23 || mi > 59) return;
      var k = String(hh).padStart(2, "0") + ":" + String(mi).padStart(2, "0");
      if (out.indexOf(k) < 0 && out.length < 6) out.push(k);
    });
    return out.sort();
  }
  function slotLog() {
    var d = medsDoc();
    if (!d.slots || typeof d.slots !== "object") d.slots = {};
    return d;
  }
  function slotState(medId, time, day) {
    var d = slotLog();
    var k = day || todayKey();
    var row = d.slots[k] && d.slots[k][medId];
    return row && row[time] ? row[time] : "";
  }
  function setSlot(medId, time, state, day) {
    var d = slotLog();
    var k = day || todayKey();
    if (!d.slots[k]) d.slots[k] = {};
    if (!d.slots[k][medId]) d.slots[k][medId] = {};
    if (d.slots[k][medId][time] === state) delete d.slots[k][medId][time];
    else d.slots[k][medId][time] = state === "missed" ? "missed" : "taken";
    write(KEYS.meds, d);
    return d.slots[k][medId][time] || "";
  }
  function dayMedLog(day) {
    var k = day || todayKey();
    var out = [];
    medsList().forEach(function (m) {
      var times = medTimes(m);
      if (!times.length) {
        out.push({ med: m, time: "", state: isMedTaken(m.id, k) ? "taken" : "" });
        return;
      }
      times.forEach(function (t) {
        out.push({ med: m, time: t, state: slotState(m.id, t, k) });
      });
    });
    return out;
  }
  function addMed(o) {
    var name = clean(o && o.name, 80);
    if (!name) return null;
    var d = medsDoc();
    var m = { id: uid("md"), name: name, dose: clean(o && o.dose, 40), time: clean(o && o.time, 30), times: [], at: new Date().toISOString() };
    m.times = medTimes(m);
    if (m.times.length) m.time = m.times.join(" · ");
    d.meds.unshift(m);
    write(KEYS.meds, d);
    return m;
  }
  function updateMed(id, patch) {
    var d = medsDoc(), hit = null;
    d.meds = d.meds.map(function (x) {
      if (!x || x.id !== id) return x;
      var p = Object.assign({}, x, patch || {});
      var name = clean(p.name, 80);
      if (!name) return x;
      var upd = { id: x.id, name: name, dose: clean(p.dose, 40), time: clean(p.time, 30), times: [] };
      upd.times = medTimes(upd);
      if (upd.times.length) upd.time = upd.times.join(" · ");
      hit = Object.assign({}, x, { name: upd.name, dose: upd.dose, time: upd.time, times: upd.times });
      return hit;
    });
    if (!hit) return null;
    write(KEYS.meds, d);
    return hit;
  }
  function removeMed(id) {
    var d = medsDoc();
    d.meds = d.meds.filter(function (x) { return x.id !== id; });
    write(KEYS.meds, d);
    return true;
  }
  function isMedTaken(id, day) {
    var k = day || todayKey();
    var d = medsDoc();
    var arr = d.log[k] || [];
    if (arr.indexOf(id) >= 0) return true;
    var m = (d.meds || []).filter(function (x) { return x.id === id; })[0];
    var times = m ? medTimes(m) : [];
    if (!times.length) return false;
    var row = d.slots && d.slots[k] ? d.slots[k][id] : null;
    if (!row) return false;
    return times.every(function (t) { return row[t] === "taken"; });
  }
  function toggleMedTaken(id, day) {
    var k = day || todayKey();
    var d = medsDoc();
    var arr = Array.isArray(d.log[k]) ? d.log[k].slice() : [];
    var idx = arr.indexOf(id);
    var on;
    if (idx >= 0) { arr.splice(idx, 1); on = false; }
    else { arr.push(id); on = true; }
    d.log[k] = arr;
    write(KEYS.meds, d);
    return { id: id, on: on };
  }

  function doctorReportHtml() {
    var items = healthList().slice(0, 60);
    var meds = medsList();
    var sleepVals = items.filter(function (x) { return x.sleep != null; }).map(function (x) { return x.sleep; });
    var avgSleep = sleepVals.length ? (sleepVals.reduce(function (a, b) { return a + b; }, 0) / sleepVals.length).toFixed(1) : "—";
    var lastWeight = items.filter(function (x) { return x.weight != null; })[0];
    var lastBp = items.filter(function (x) { return x.bp; })[0];
    var medsHtml = meds.length
      ? "<h2>الأدوية الحالية</h2><ul>" + meds.map(function (m) {
          return "<li><b>" + esc(m.name) + "</b>" + (m.dose ? " · " + esc(m.dose) : "") + (m.time ? " · " + esc(m.time) : "") + "</li>";
        }).join("") + "</ul>"
      : "";
    var rows = items.map(function (x) {
      return "<tr><td>" + esc(arFullDate(x.date)) + "</td><td>" + (x.weight != null ? esc(x.weight + " كجم") : "—") +
        "</td><td>" + esc(x.bp || "—") + "</td><td>" + (x.sleep != null ? esc(x.sleep + " س") : "—") +
        "</td><td>" + esc(x.symptom || "—") + "</td><td>" + esc(x.note || "—") + "</td></tr>";
    }).join("");
    return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>تقرير صحي — رفيق</title>' +
      '<style>body{font-family:Segoe UI,Tahoma,Arial,sans-serif;max-width:860px;margin:24px auto;padding:16px;color:#2c2822;background:#faf7f0}' +
      'h1{margin:0 0 6px;color:#426b52}h2{margin:18px 0 8px;color:#426b52;font-size:17px}p.meta{color:#6e665a;margin:0 0 14px}' +
      'table{width:100%;border-collapse:collapse;background:#fff;border-radius:10px;overflow:hidden}' +
      'th,td{padding:10px;border-bottom:1px solid #e5decb;text-align:right;font-size:14px}th{background:#e4eee6;color:#2c4a38}</style></head><body>' +
      '<h1>تقرير المتابعة الصحية</h1><p class="meta">تاريخ الإصدار: ' + esc(todayKey()) +
      ' · آخر وزن: ' + esc(lastWeight ? lastWeight.weight + " كجم" : "—") +
      ' · آخر ضغط: ' + esc(lastBp ? lastBp.bp : "—") +
      ' · متوسط النوم: ' + esc(avgSleep) + ' ساعة</p>' + medsHtml +
      '<h2>سجل القياسات والملاحظات</h2><table><thead><tr><th>التاريخ</th><th>الوزن</th><th>الضغط</th><th>النوم</th><th>الأعراض</th><th>ملاحظات</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="6">لا توجد سجلات صحية بعد.</td></tr>') + '</tbody></table></body></html>';
  }

  /* ================== 4ب. فلوسك الشخصية (منفصلة تمامًا عن مصاريف البيت) ================== */
  var WALLET_CATS = ["شخصي", "قهوة وخروج", "تطوير وتعلّم", "صحة ورياضة", "صدقة", "فريلانس / دخل", "مدخرات", "أخرى"];
  function walletList() {
    var doc = read(KEYS.wallet, { items: [] });
    return Array.isArray(doc.items) ? doc.items : [];
  }
  function addWallet(o) {
    var amount = Math.round((Number(o && o.amount) || 0) * 100) / 100;
    if (!(amount > 0)) return null;
    var kind = o && o.kind === "in" ? "in" : "out";
    var item = {
      id: uid("wl"),
      kind: kind,
      amount: amount,
      category: clean(o && o.category, 30) || (kind === "in" ? "فريلانس / دخل" : "شخصي"),
      note: clean(o && o.note, 160),
      date: clean(o && o.date, 20) || todayKey(),
      at: new Date().toISOString()
    };
    var list = walletList();
    list.unshift(item);
    write(KEYS.wallet, { items: list.slice(0, 1000) });
    return item;
  }
  function updateWallet(id, patch) {
    var list = walletList(), hit = null;
    list = list.map(function (x) {
      if (!x || x.id !== id) return x;
      var p = Object.assign({}, x, patch || {});
      var amount = Math.round((Number(p.amount) || 0) * 100) / 100;
      if (!(amount > 0)) return x;
      hit = Object.assign({}, x, {
        kind: p.kind === "in" ? "in" : "out",
        amount: amount,
        category: clean(p.category, 30) || x.category,
        note: clean(p.note, 160),
        date: clean(p.date, 20) || x.date
      });
      return hit;
    });
    if (!hit) return null;
    write(KEYS.wallet, { items: list.slice(0, 1000) });
    return hit;
  }
  function removeWallet(id) {
    write(KEYS.wallet, { items: walletList().filter(function (x) { return x.id !== id; }) });
    return true;
  }
  function walletSummary(monthPrefix) {
    var m = monthPrefix || todayKey().slice(0, 7);
    var inSum = 0, outSum = 0, byCat = {}, count = 0;
    walletList().forEach(function (x) {
      if (!x.date || x.date.slice(0, 7) !== m) return;
      if (x.kind === "in") inSum += Number(x.amount) || 0;
      else {
        outSum += Number(x.amount) || 0;
        byCat[x.category] = (byCat[x.category] || 0) + (Number(x.amount) || 0);
      }
      count++;
    });
    return { month: m, inSum: Math.round(inSum), outSum: Math.round(outSum), balance: Math.round(inSum - outSum), byCat: byCat, count: count };
  }

  /* ================== 4ج. الرسومات السريعة (Keep Drawing) ================== */
  function drawingsList() {
    var doc = read(KEYS.drawings, { items: [] });
    return Array.isArray(doc.items) ? doc.items : [];
  }
  var DRAW_MAX_ITEMS = 12;
  var DRAW_MAX_BYTES = 1600000;
  function trimDrawings(list) {
    var kept = [], total = 0;
    (list || []).some(function (x) {
      if (!x) return false;
      var sz = x.dataUrl ? x.dataUrl.length : 0;
      if (kept.length && (kept.length >= DRAW_MAX_ITEMS || total + sz > DRAW_MAX_BYTES)) return true;
      kept.push(x); total += sz;
      return false;
    });
    return kept;
  }
  function addDrawing(title, dataUrl) {
    if (!dataUrl || String(dataUrl).indexOf("data:image/") !== 0) return null;
    var item = { id: uid("dr"), title: clean(title, 80) || ("رسمة " + todayKey()), dataUrl: dataUrl, date: todayKey(), at: new Date().toISOString() };
    var list = drawingsList();
    list.unshift(item);
    var kept = trimDrawings(list);
    if (write(KEYS.drawings, { items: kept })) return item;
    /* مساحة الجهاز ضيقة: نقلل عدد الرسومات المحفوظة ونحاول تاني */
    for (var n = kept.length - 1; n >= 1; n--) {
      if (write(KEYS.drawings, { items: kept.slice(0, n) })) return item;
    }
    return null;
  }
  function removeDrawing(id) {
    write(KEYS.drawings, { items: drawingsList().filter(function (x) { return x.id !== id; }) });
    return true;
  }

  /* ================== 5. التعلّم اليومي والكورسات (Spec ميقاتي) ================== */
  function learningDoc() {
    var d = read(KEYS.learning, { days: {}, courses: [] });
    if (!d || typeof d !== "object") d = { days: {}, courses: [] };
    if (!d.days || typeof d.days !== "object") d.days = {};
    if (!Array.isArray(d.courses)) d.courses = [];
    return d;
  }
  function markLearnedToday(note, day) {
    var k = day || todayKey();
    var d = learningDoc();
    d.days[k] = { done: true, note: clean(note, 200), at: new Date().toISOString() };
    write(KEYS.learning, d);
    return d.days[k];
  }
  function unmarkLearnedToday(day) {
    var k = day || todayKey();
    var d = learningDoc();
    delete d.days[k];
    write(KEYS.learning, d);
  }
  function learningStreak() {
    var d = learningDoc().days || {};
    var s = 0, now = new Date();
    for (var i = 0; i < 365; i++) {
      var dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      var k = todayKey(dt);
      if (d[k] && d[k].done) s++;
      else if (i > 0) break;
    }
    return s;
  }
  function addCourse(o) {
    var title = clean(o && o.title, 100);
    if (!title) return null;
    var total = Math.max(1, Number(o && o.total) || 10);
    var done = Math.max(0, Math.min(total, Number(o && o.done) || 0));
    var d = learningDoc();
    var c = { id: uid("cr"), title: title, url: clean(o && o.url, 220), total: total, done: done, unit: clean(o && o.unit, 20) || "ساعة", at: new Date().toISOString() };
    d.courses.unshift(c);
    write(KEYS.learning, d);
    return c;
  }
  function stepCourse(id, delta) {
    var d = learningDoc();
    var hit = null;
    d.courses.forEach(function (c) {
      if (c.id === id) {
        c.done = Math.max(0, Math.min(c.total, Number((c.done + (delta || 1)).toFixed(1))));
        hit = c;
      }
    });
    write(KEYS.learning, d);
    if (hit && delta > 0) markLearnedToday("تقدم في: " + hit.title);
    return hit;
  }
  function removeCourse(id) {
    var d = learningDoc();
    d.courses = d.courses.filter(function (c) { return c.id !== id; });
    write(KEYS.learning, d);
  }

  /* ================== 6. نظام التحفيز والـ Gamification الشخصي + الوضع الحازم ================== */
  function gameDoc() {
    var d = read(KEYS.game, null);
    if (!d || typeof d !== "object") {
      d = {
        mode: "calm", /* quiet | calm | strict */
        sadaqahAmount: 50,
        sadaqahLog: [],
        hardcoreHabits: [],
        kidModePin: false
      };
    }
    if (!Array.isArray(d.sadaqahLog)) d.sadaqahLog = [];
    if (!Array.isArray(d.hardcoreHabits)) d.hardcoreHabits = [];
    return d;
  }
  /* ---------- تحدي الأسبوع: بيتجدد كل أسبوع ومكافأته رمزية ---------- */
  var CHALLENGES = [
    { id: "ch-water", title: "٥ قياسات صحية", desc: "سجّل وزنك أو ضغطك أو نومك ٥ مرات", metric: "health", target: 5, xp: 60 },
    { id: "ch-walk", title: "٧ أيام دوا في ميعاده", desc: "علّم على الدوا ٧ مرات", metric: "meds", target: 7, xp: 60 },
    { id: "ch-money", title: "٧ حركات فلوس متسجلة", desc: "سجّل دخلك ومصروفك الشخصي ٧ مرات", metric: "wallet", target: 7, xp: 50 },
    { id: "ch-family", title: "٣ زيارات أو اتصالات", desc: "اطمن على ٣ من قرايبك", metric: "family", target: 3, xp: 70 },
    { id: "ch-promise", title: "وفّي بوعدين", desc: "خلّص وعدين من اللي عليك", metric: "promises", target: 2, xp: 70 },
    { id: "ch-learn", title: "٤ أيام تعلّم", desc: "سجّل تعلّم في ٤ أيام", metric: "learning", target: 4, xp: 50 }
  ];
  function weekKey(d) {
    var x = d instanceof Date ? d : new Date();
    var t = new Date(x.getFullYear(), x.getMonth(), x.getDate());
    var day = (t.getDay() + 6) % 7; /* الاثنين بداية */
    t.setDate(t.getDate() - day);
    return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
  }
  function lastNDays(n) {
    var out = [], d = new Date();
    for (var i = 0; i < n; i++) {
      var dt = new Date(d.getFullYear(), d.getMonth(), d.getDate() - i);
      out.push(dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0"));
    }
    return out;
  }
  function metricCount(metric) {
    var days = lastNDays(7);
    function inWeek(k) { return days.indexOf(String(k)) >= 0; }
    if (metric === "health") return healthList().filter(function (x) { return inWeek(x.date); }).length;
    if (metric === "wallet") return walletList().filter(function (x) { return inWeek(x.date); }).length;
    if (metric === "meds") {
      var md = medsDoc();
      var slots = md.slots || {}, plain = md.log || {}, c = 0;
      days.forEach(function (k) {
        if (Array.isArray(plain[k])) c += plain[k].length;
        if (slots[k]) Object.keys(slots[k]).forEach(function (mid) { Object.keys(slots[k][mid]).forEach(function (t) { if (slots[k][mid][t] === "taken") c++; }); });
      });
      return c;
    }
    if (metric === "family") {
      var F = root.RafiqFamily;
      var lg = F && F.log ? (F.log() || []) : [];
      return lg.filter(function (x) { return inWeek(x.date); }).length;
    }
    if (metric === "promises") {
      var pr = promisesList().filter(function (p) { return p.done && p.doneAt && inWeek(String(p.doneAt).slice(0, 10)); });
      return pr.length;
    }
    if (metric === "learning") {
      var ld = learningDoc().days || {};
      return Object.keys(ld).filter(inWeek).length;
    }
    return 0;
  }
  function currentChallenge(now) {
    var wk = weekKey(now);
    var idx = 0;
    try {
      var parts = wk.split("-").map(Number);
      var t = new Date(parts[0], parts[1] - 1, parts[2]).getTime();
      idx = Math.floor(t / (7 * 24 * 3600 * 1000)) % CHALLENGES.length;
    } catch (e) { idx = 0; }
    var ch = CHALLENGES[idx];
    var progress = Math.min(ch.target, metricCount(ch.metric));
    var g = gameDoc();
    var doneMap = g.challenges && typeof g.challenges === "object" ? g.challenges : {};
    var done = !!doneMap[wk + "|" + ch.id];
    if (!done && progress >= ch.target) {
      doneMap[wk + "|" + ch.id] = new Date().toISOString();
      g.challenges = doneMap;
      write(KEYS.game, g);
      done = true;
    }
    return { week: wk, id: ch.id, title: ch.title, desc: ch.desc, target: ch.target, progress: progress, done: done, xp: ch.xp, doneAt: doneMap[wk + "|" + ch.id] || null };
  }

  /* شارات محفوظة بالتاريخ + معرض */
  function badgesList() {
    var g = gameDoc();
    return Array.isArray(g.badges) ? g.badges : [];
  }
  function syncBadges(list) {
    var g = gameDoc();
    if (!Array.isArray(g.badges)) g.badges = [];
    var have = {};
    g.badges.forEach(function (b) { var t = (b && b.title) || (typeof b === "string" ? b : ""); if (t) have[t] = true; });
    var added = [];
    (list || []).forEach(function (title) {
      if (!title || have[title]) return;
      var b = { id: uid("bd"), title: String(title).slice(0, 60), at: new Date().toISOString() };
      g.badges.push(b);
      have[title] = true;
      added.push(b);
    });
    if (added.length) write(KEYS.game, g);
    return added;
  }

  function saveGame(patch) {
    var d = Object.assign({}, gameDoc(), patch || {});
    write(KEYS.game, d);
    return d;
  }
  function addSadaqahPledge(reason, amount) {
    var d = gameDoc();
    var amt = Math.max(5, Number(amount) || Number(d.sadaqahAmount) || 50);
    var item = { id: uid("sd"), reason: clean(reason, 140) || "صدقة التزام", amount: amt, paid: false, date: todayKey(), at: new Date().toISOString() };
    d.sadaqahLog.unshift(item);
    write(KEYS.game, d);
    return item;
  }
  function toggleSadaqahPaid(id) {
    var d = gameDoc();
    d.sadaqahLog.forEach(function (x) { if (x.id === id) x.paid = !x.paid; });
    write(KEYS.game, d);
    return d;
  }

  /* حساب XP ومستواك الشخصي + شريط طاقة اليوم + التقييم الأسبوعي الصريح (لك أنت فقط، منفصل عن الأولاد) */
  function personalMetrics() {
    var st = root.RafiqStore;
    var hb = root.RafiqHabits;
    var wk = root.RafiqWork;
    var day = st && st.dayKey ? st.dayKey(new Date()) : todayKey();
    var xp = 0;

    /* 1. مهامك اليومية آخر 30 يوم */
    var tasksDoneTotal = 0, tasksOpenToday = 0, tasksDoneToday = 0;
    try {
      var now = new Date();
      for (var i = 0; i < 30; i++) {
        var dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        var k = todayKey(dt);
        var list = st && st.getTasks ? (st.getTasks(k) || []) : [];
        list.forEach(function (t) {
          if (t.done) { tasksDoneTotal++; xp += 15; if (i === 0) tasksDoneToday++; }
          else if (i === 0) tasksOpenToday++;
        });
      }
    } catch (e) { /* مش مشكلة */ }

    /* 2. صلواتك وأذكارك */
    var wDoc = worshipDoc().days || {};
    var totalWorshipMarks = 0;
    Object.keys(wDoc).forEach(function (k) { totalWorshipMarks += (wDoc[k] || []).length; });
    xp += totalWorshipMarks * 10;
    var todayW = worshipStats(day);

    /* 3. عاداتك الشخصية (me) */
    var myHabitsDoneToday = 0, myHabitsTotal = 0, myBestStreak = 0;
    try {
      if (hb && hb.habits) {
        var myH = hb.habits("me") || [];
        myHabitsTotal = myH.length;
        myH.forEach(function (x) {
          if (hb.isDone("me", day, x.habit.id)) { myHabitsDoneToday++; xp += 12; }
          var s = hb.streak("me", x.habit.id, new Date());
          if (s > myBestStreak) myBestStreak = s;
          xp += s * 5;
        });
      }
    } catch (e) { /* مش مشكلة */ }

    /* 4. الشغل والوعود والتعلّم */
    var workDoneWeek = 0, workLate = 0;
    try {
      if (wk && wk.summary) {
        var ws = wk.summary(new Date());
        workDoneWeek = ws.doneWeek || 0;
        workLate = ws.late || 0;
        xp += (ws.done || 0) * 20;
      }
    } catch (e) { /* مش مشكلة */ }

    var promises = promisesList();
    var promisesDone = promises.filter(function (p) { return p.done; }).length;
    var promisesOpen = promises.filter(function (p) { return !p.done; }).length;
    xp += promisesDone * 25;

    var lStreak = learningStreak();
    var lDaysCount = Object.keys(learningDoc().days || {}).length;
    xp += lDaysCount * 20;

    /* 5. الصحة والفلوس الشخصية وصلة الرحم بيدّوا XP كمان */
    var healthCount = 0, medsTakenDays = 0, walletCount = 0, familyLogs = 0;
    try { healthCount = healthList().length; } catch (e) { healthCount = 0; }
    try {
      var md = medsDoc().log || {};
      medsTakenDays = Object.keys(md).filter(function (k) { return (md[k] || []).length > 0; }).length;
    } catch (e) { medsTakenDays = 0; }
    try { walletCount = walletList().length; } catch (e) { walletCount = 0; }
    try {
      var F = root.RafiqFamily;
      var flog = F && F.log ? F.log() : [];
      familyLogs = Array.isArray(flog) ? flog.length : 0;
    } catch (e) { familyLogs = 0; }
    xp += Math.min(300, healthCount * 10);
    xp += Math.min(200, medsTakenDays * 8);
    xp += Math.min(150, walletCount * 5);
    xp += Math.min(250, familyLogs * 15);

    /* 6. «خطتي»: تسجيل الخطوة بيدّي XP صغير، وإنجاز الهدف كامل بيدّي XP أكبر.
       كل خطوة وكل هدف بيتحسبوا مرة واحدة بس، ومفيش أي خصم. */
    var planSteps = 0, planGoals = 0;
    try {
      var PG = root.RafiqGoals;
      var planList = PG && PG.goals ? (PG.goals("me") || []) : [];
      planList.forEach(function (pg) {
        if (pg && pg.done) planGoals++;
        ((pg && pg.steps) || []).forEach(function (ps) { if (ps && ps.done) planSteps++; });
      });
    } catch (e) { planSteps = 0; planGoals = 0; }
    var planXp = (planSteps * 5) + (planGoals * 25);
    xp += planXp;

    /* تحدي الأسبوع: مكافأة رمزية لما يخلص */
    var challenge = null;
    try { challenge = currentChallenge(); } catch (e) { challenge = null; }
    if (challenge && challenge.done) xp += challenge.xp;

    /* خريطة السنة: بنحفظ أعلى XP لكل شهر، والفرق بين الشهور هو XP الشهر */
    var nowD = new Date();
    var yKey = nowD.getFullYear();
    var gd = gameDoc();
    if (!gd.xpSnap || typeof gd.xpSnap !== "object") gd.xpSnap = {};
    var mkNow = yKey + "-" + (nowD.getMonth() + 1 < 10 ? "0" : "") + (nowD.getMonth() + 1);
    if (xp > (Number(gd.xpSnap[mkNow]) || 0)) { gd.xpSnap[mkNow] = xp; write(KEYS.game, gd); }
    var snapKeys = Object.keys(gd.xpSnap).filter(function (k) { return /^\d{4}-\d{2}$/.test(k); }).sort();
    var gainMap = {}, baseXp = 0;
    snapKeys.forEach(function (k) {
      var v = Number(gd.xpSnap[k]) || 0;
      gainMap[k] = Math.max(0, v - baseXp);
      if (v > baseXp) baseXp = v;
    });
    var MONTH_LBL = ["ينا", "فبر", "مار", "أبر", "ماي", "يون", "يول", "أغس", "سبت", "أكت", "نوف", "ديس"];
    var yearMonths = [], yearTotal = 0, yearBest = null;
    for (var mi = 0; mi < 12; mi++) {
      var k2 = yKey + "-" + (mi + 1 < 10 ? "0" : "") + (mi + 1);
      var xv = gainMap[k2] || 0;
      yearTotal += xv;
      var mcell = { key: k2, label: MONTH_LBL[mi], xp: xv, current: k2 === mkNow };
      if (xv > 0 && (!yearBest || xv > yearBest.xp)) yearBest = mcell;
      yearMonths.push(mcell);
    }

    /* المستويات */
    var level = Math.floor(xp / 150) + 1;
    var levelXp = xp % 150;
    var levelPct = Math.round((levelXp / 150) * 100);
    var titles = ["بداية الطريق", "مثابر", "منضبط", "قائد يومه", "متقن", "قدوة في الانضباط", "أستاذ العادات",
      "حكيم الأيام", "باني نفسه", "سيد وقته", "صاحب الأثر", "ركيزة البيت", "القدوة الكبيرة"];
    var title = titles[Math.min(titles.length - 1, Math.floor((level - 1) / 2))];

    /* حديقة العادات (بذرة -> نبتة -> شجرة مثمرة) */
    var gardenStage = myBestStreak >= 90 ? "🌳 شجرة مثمرة (٩٠+ يوم)" : myBestStreak >= 30 ? "🌿 شجرة قوية (٣٠+ يوم)" : myBestStreak >= 7 ? "🌱 نبتة نامية (٧+ أيام)" : "🌰 بذرة في البداية";

    /* شريط طاقة/انضباط اليوم (HP: 0..100) */
    var hp = 50 + (todayW.prayers * 7) + (todayW.adhkar * 4) + (tasksDoneToday * 8) + (myHabitsDoneToday * 6) - (workLate * 10);
    hp = Math.max(10, Math.min(100, hp));

    /* التقييم الأسبوعي الصريح (A+ .. F) */
    var scoreWeek = Math.min(100, Math.round((hp * 0.45) + (Math.min(10, workDoneWeek) * 3) + (Math.min(7, fajrStreak()) * 4) + (Math.min(7, lStreak) * 3) - (workLate * 6)));
    var grade = scoreWeek >= 92 ? "A+" : scoreWeek >= 85 ? "A" : scoreWeek >= 76 ? "B+" : scoreWeek >= 68 ? "B" : scoreWeek >= 58 ? "C+" : scoreWeek >= 45 ? "C" : "D";

    /* الشارات الشخصية */
    var badges = [];
    if (fajrStreak() >= 7) badges.push("🌅 أسبوع الفجر");
    if (tasksDoneTotal >= 10) badges.push("✅ منجز المهام");
    if (workDoneWeek >= 5) badges.push("💼 انضباط الشغل");
    if (promisesDone >= 3) badges.push("🤝 وفيّ بالوعود");
    if (lStreak >= 3) badges.push("📚 طالب علم");
    if (myBestStreak >= 7) badges.push("🌱 صاحب عادة");
    if (healthCount >= 5) badges.push("⚖️ متابع صحته");
    if (medsTakenDays >= 5) badges.push("💚 منتظم في الدوا");
    if (walletCount >= 10) badges.push("💰 منظم فلوسه");
    if (familyLogs >= 5) badges.push("🤍 واصل أهله");
    var newBadges = [];
    try { newBadges = syncBadges(badges); } catch (e) { newBadges = []; }

    /* حالة إنذار آخر اليوم (بعد الساعة 9 مساءً في الوضع الحازم) */
    var hour = new Date().getHours();
    var urgent = hour >= 21 && (tasksOpenToday > 0 || todayW.prayers < 5);

    var g = gameDoc();
    var unpaidSadaqah = g.sadaqahLog.filter(function (x) { return !x.paid; }).reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0);

    return {
      xp: xp, level: level, levelXp: levelXp, levelPct: levelPct, title: title,
      hp: hp, grade: grade, scoreWeek: scoreWeek, gardenStage: gardenStage,
      badges: badges, urgent: urgent,
      todayPrayers: todayW.prayers, todayAdhkar: todayW.adhkar,
      tasksDoneToday: tasksDoneToday, tasksOpenToday: tasksOpenToday,
      workDoneWeek: workDoneWeek, workLate: workLate,
      promisesOpen: promisesOpen, promisesDone: promisesDone,
      learningStreak: lStreak, fajrStreak: fajrStreak(),
      unpaidSadaqah: unpaidSadaqah, mode: g.mode,
      healthCount: healthCount, medsTakenDays: medsTakenDays, walletCount: walletCount, familyLogs: familyLogs,
      challenge: challenge,
      planSteps: planSteps, planGoals: planGoals, planXp: planXp,
      year: { y: yKey, total: yearTotal, months: yearMonths, best: yearBest },
      newBadges: newBadges, badgesSaved: badgesList()
    };
  }

  /* ================== 7. تذكير النسخة الاحتياطية + تصدير Obsidian Markdown ================== */
  function markBackupDone() {
    write(KEYS.backupMeta, { lastAt: new Date().toISOString() });
  }
  function backupDaysSince() {
    var m = read(KEYS.backupMeta, null);
    if (!m || !m.lastAt) return null;
    var diff = Math.floor((Date.now() - new Date(m.lastAt).getTime()) / 86400000);
    return isFinite(diff) ? Math.max(0, diff) : null;
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function arFullDate(key) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(key || ""));
    if (!m) return String(key || "");
    try {
      return new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", year: "numeric" }).format(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    } catch (e) { return String(key || ""); }
  }
  function exportObsidianMd() {
    var d = todayKey();
    var lines = [
      "---",
      'title: "Rafiq Daily Export ' + d + '"',
      "type: daily-export",
      "source: rafiq",
      "created: " + d,
      "tags: [rafiq, second-brain]",
      "---",
      "",
      "# ملخص رفيق — " + arFullDate(d),
      ""
    ];
    try {
      var st = root.RafiqStore;
      var tasks = st && st.getTasks ? (st.getTasks(d) || []) : [];
      if (tasks.length) {
        lines.push("## مهام اليوم");
        tasks.forEach(function (t) { lines.push("- [" + (t.done ? "x" : " ") + "] " + t.text); });
        lines.push("");
      }
    } catch (e) { /* مش مشكلة */ }
    var prs = promisesList().filter(function (p) { return !p.done; });
    if (prs.length) {
      lines.push("## الوعود المفتوحة");
      prs.forEach(function (p) {
        lines.push("- " + (p.dir === "i_promised" ? "➡️ وعدتُ " : "⬅️ وعدني ") + "**" + p.person + "**: " + p.text + (p.due ? " (حتى " + arFullDate(p.due) + ")" : ""));
      });
      lines.push("");
    }
    try {
      var N = root.RafiqNotes;
      var notes = N && N.notes ? (N.notes("me") || []) : [];
      if (notes.length) {
        lines.push("## ملاحظاتي");
        notes.slice(0, 30).forEach(function (x) { lines.push("- " + x.text + (x.tag ? " #" + x.tag : "")); });
        lines.push("");
      }
      var diary = N && N.diary ? (N.diary("me", 14) || []) : [];
      if (diary.length) {
        lines.push("## اليوميات");
        diary.forEach(function (x) { lines.push("### " + arFullDate(x.date) + "\n" + x.text + "\n"); });
      }
    } catch (e) { /* مش مشكلة */ }
    var hl = healthList().slice(0, 14);
    if (hl.length) {
      lines.push("## المتابعة الصحية");
      hl.forEach(function (x) {
        lines.push("- **" + arFullDate(x.date) + "**: " + (x.weight != null ? "وزن " + x.weight + " كجم · " : "") + (x.bp ? "ضغط " + x.bp + " · " : "") + (x.sleep != null ? "نوم " + x.sleep + " س · " : "") + (x.symptom ? x.symptom + " · " : "") + (x.note || ""));
      });
      lines.push("");
    }
    var ws = walletSummary();
    if (ws.count) {
      lines.push("## فلوسي الشخصية (" + ws.month + ")");
      lines.push("- دخل: " + ws.inSum + " ج · صرف: " + ws.outSum + " ج · صافي: " + ws.balance + " ج");
      lines.push("");
    }
    return lines.join("\n");
  }

  function waShareUrl(text) {
    return "https://wa.me/?text=" + encodeURIComponent(String(text || ""));
  }

  function downloadText(filename, content, mime) {
    var blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 300);
  }

  var api = {
    KEYS: KEYS, WORSHIP_ITEMS: WORSHIP_ITEMS, WALLET_CATS: WALLET_CATS, todayKey: todayKey,
    inboxList: inboxList, addInbox: addInbox, removeInbox: removeInbox,
    worshipOf: worshipOf, toggleWorship: toggleWorship, worshipStats: worshipStats, fajrStreak: fajrStreak,
    promisesList: promisesList, addPromise: addPromise, togglePromise: togglePromise, removePromise: removePromise,
    healthList: healthList, addHealth: addHealth, removeHealth: removeHealth, doctorReportHtml: doctorReportHtml,
    medsList: medsList, addMed: addMed, removeMed: removeMed, isMedTaken: isMedTaken, toggleMedTaken: toggleMedTaken,
    walletList: walletList, addWallet: addWallet, removeWallet: removeWallet, walletSummary: walletSummary,
    drawingsList: drawingsList, addDrawing: addDrawing, removeDrawing: removeDrawing,
    learningDoc: learningDoc, markLearnedToday: markLearnedToday, unmarkLearnedToday: unmarkLearnedToday,
    learningStreak: learningStreak, addCourse: addCourse, stepCourse: stepCourse, removeCourse: removeCourse,
    gameDoc: gameDoc, saveGame: saveGame, addSadaqahPledge: addSadaqahPledge, toggleSadaqahPaid: toggleSadaqahPaid,
    badgesList: badgesList, syncBadges: syncBadges, currentChallenge: currentChallenge, CHALLENGES: CHALLENGES,
    updatePromise: updatePromise, updateHealth: updateHealth, updateMed: updateMed, updateWallet: updateWallet,
    medTimes: medTimes, slotState: slotState, setSlot: setSlot, dayMedLog: dayMedLog,
    personalMetrics: personalMetrics,
    markBackupDone: markBackupDone, backupDaysSince: backupDaysSince,
    exportObsidianMd: exportObsidianMd, waShareUrl: waShareUrl, downloadText: downloadText
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqLife = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
