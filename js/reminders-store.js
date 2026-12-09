/* رفيق — التنبيهات المحلية (بيانات).
   كل حاجة على الجهاز: مفيش إنترنت، مفيش إرسال خارجي. بنقول إيه المستني دلوقتي وامتى ننبّه. */
(function (root) {
  "use strict";

  var VERSION = 1;
  var KEY = "rafiq.reminders.v1";
  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }
  function pad(v) { return String(v).padStart(2, "0"); }
  function dateKey(d) { var x = d instanceof Date ? d : new Date(); return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate()); }
  function isTime(t) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || "")); }
  function mins(t) { var p = String(t || "0:0").split(":"); return Number(p[0]) * 60 + Number(p[1] || 0); }

  var KINDS = [
    { id: "tasks", name: "مهام الأولاد", hint: "المهام اليومية اللي لسه ما اتعملتش" },
    { id: "habits", name: "العادات", hint: "العادات اللي لسه عليها علامة النهاردة" },
    { id: "bills", name: "فواتير البيت", hint: "الفواتير المستنية أو اللي عدّى ميعادها" },
    { id: "car", name: "مواعيد العربية", hint: "الرخصة والتأمين والصيانة" },
    { id: "family", name: "صلة الرحم", hint: "القرايب اللي بقالهم مدة" }
  ];
  var DEFAULTS = {
    tasks: { on: true, time: "17:00" },
    habits: { on: true, time: "20:00" },
    bills: { on: true, time: "10:00" },
    car: { on: true, time: "09:00" },
    family: { on: true, time: "12:00" }
  };

  function normItem(id, raw) {
    var d = DEFAULTS[id] || { on: true, time: "09:00" };
    var x = raw && typeof raw === "object" ? raw : {};
    return { on: x.on === undefined ? d.on : !!x.on, time: isTime(x.time) ? String(x.time) : d.time };
  }
  function read() {
    var doc = null;
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) doc = JSON.parse(raw);
    } catch (e) { doc = null; }
    if (!doc || typeof doc !== "object") doc = {};
    var items = {};
    KINDS.forEach(function (k) {
      var src = doc.items && doc.items[k.id];
      items[k.id] = normItem(k.id, src);
    });
    var fired = {};
    if (doc.fired && typeof doc.fired === "object") {
      Object.keys(doc.fired).forEach(function (key) { if (typeof doc.fired[key] === "string") fired[key] = doc.fired[key]; });
    }
    return { version: VERSION, on: !!doc.on, items: items, fired: fired };
  }
  function write(doc) {
    doc.version = VERSION;
    try { localStorage.setItem(KEY, JSON.stringify(doc)); return true; }
    catch (e) { return false; }
  }

  function settings() { return read(); }
  function saveSettings(patch) {
    var doc = read();
    if (patch && typeof patch === "object") {
      if (patch.on !== undefined) doc.on = !!patch.on;
    }
    write(doc);
    return doc;
  }
  function item(id) { return read().items[id] || normItem(id, null); }
  function saveItem(id, patch) {
    var doc = read();
    if (!doc.items[id]) return null;
    doc.items[id] = normItem(id, Object.assign({}, doc.items[id], patch || {}));
    write(doc);
    return doc.items[id];
  }
  function restoreDefaults() {
    var doc = read();
    var added = 0;
    KINDS.forEach(function (k) {
      if (!doc.items[k.id]) { doc.items[k.id] = normItem(k.id, null); added++; }
    });
    write(doc);
    return added;
  }

  /* ---------- إيه المستني دلوقتي ---------- */
  function tasksPending(now) {
    var K = root.RafiqKids;
    if (!K || !K.listKids) return null;
    var lines = [], total = 0;
    (K.listKids() || []).forEach(function (kid) {
      var doc = K.getKid(kid.id);
      if (!doc) return;
      var sum = K.todaySummary(kid.id);
      var left = Math.max(0, (sum.daily - sum.done));
      if (left > 0) {
        total += left;
        lines.push(kid.name + ": " + n(left));
      }
    });
    if (!total) return null;
    return { kind: "tasks", title: "مهام مستنية النهاردة", body: lines.join(" · "), count: total };
  }
  function habitsPending(now) {
    var H = root.RafiqHabits, K = root.RafiqKids;
    if (!H || !H.dayScore || !K || !K.listKids) return null;
    var day = H.dateKey ? H.dateKey(now || new Date()) : dateKey(now || new Date());
    var lines = [], total = 0;
    (K.listKids() || []).forEach(function (kid) {
      var sc = H.dayScore(kid.id, day);
      var left = Math.max(0, (sc.total || 0) - (sc.done || 0));
      if (left > 0) { total += left; lines.push(kid.name + ": " + n(left)); }
    });
    if (!total) return null;
    return { kind: "habits", title: "عادات فاضلة النهاردة", body: lines.join(" · "), count: total };
  }
  function billsPending(now) {
    var Home = root.RafiqHome;
    if (!Home || !Home.billsStatus) return null;
    var rows = Home.billsStatus(now || new Date()) || [];
    var hit = rows.filter(function (r) { return r.status && (r.status.state === "due" || r.status.state === "late"); });
    if (!hit.length) return null;
    var lines = hit.slice(0, 4).map(function (r) { return r.bill.name + (r.status.state === "late" ? " (عدّى)" : ""); });
    return { kind: "bills", title: hit.length === 1 ? "فاتورة مستنية" : n(hit.length) + " فواتير مستنية", body: lines.join(" · "), count: hit.length };
  }
  function carPending(now) {
    var C = root.RafiqCar;
    if (!C || !C.duesStatus) return null;
    var rows = C.duesStatus(now || new Date()) || [];
    var hit = rows.filter(function (r) { return r.status && (r.status.state === "late" || r.status.state === "soon"); });
    if (!hit.length) return null;
    var lines = hit.slice(0, 4).map(function (r) {
      var nm = C.kindName ? C.kindName(r.due.kind) : "موعد";
      if (r.status.state === "late") return nm + " عدّى";
      if (r.status.days === 0) return nm + " النهاردة";
      return nm + " باقي " + n(r.status.days);
    });
    return { kind: "car", title: "مواعيد العربية", body: lines.join(" · "), count: hit.length };
  }
  function familyPending(now) {
    var F = root.RafiqFamily;
    if (!F || !F.peopleStatus) return null;
    var rows = F.peopleStatus(now || new Date()) || [];
    var hit = rows.filter(function (r) { return r.status && (r.status.state === "late" || r.status.state === "soon"); });
    if (!hit.length) return null;
    var lines = hit.slice(0, 4).map(function (r) { return r.person.name; });
    return { kind: "family", title: "وقت صلة الرحم", body: "جرّب تطمن على " + lines.join(" و "), count: hit.length };
  }

  var BUILDERS = { tasks: tasksPending, habits: habitsPending, bills: billsPending, car: carPending, family: familyPending };

  /* كل اللي مستني دلوقتي، من غير ما نبص على المواعيد */
  function pending(now) {
    var out = [];
    KINDS.forEach(function (k) {
      var fn = BUILDERS[k.id];
      if (!fn) return;
      var res = null;
      try { res = fn(now); } catch (e) { res = null; }
      if (res) out.push(res);
    });
    return out;
  }
  function pendingCount(now) {
    var total = 0;
    pending(now).forEach(function (p) { total += p.count || 1; });
    return total;
  }

  /* اللي المفروض ينبّه دلوقتي: الوقت عدّى، والبند شغال، ولسه ما نبّهش النهاردة */
  function dueNow(now) {
    var doc = read();
    if (!doc.on) return [];
    var t = now instanceof Date ? now : new Date();
    var today = dateKey(t);
    var cur = t.getHours() * 60 + t.getMinutes();
    var out = [];
    pending(t).forEach(function (p) {
      var st = doc.items[p.kind];
      if (!st || !st.on) return;
      if (cur < mins(st.time)) return;
      if (doc.fired[today + "|" + p.kind]) return;
      out.push(p);
    });
    return out;
  }
  function markFired(kind, now) {
    var doc = read();
    var today = dateKey(now || new Date());
    doc.fired[today + "|" + kind] = new Date().toISOString();
    /* نمسح اللي من أيام فاتت */
    Object.keys(doc.fired).forEach(function (k) { if (k.indexOf(today + "|") !== 0) delete doc.fired[k]; });
    write(doc);
    return doc;
  }
  function clearFired() {
    var doc = read();
    doc.fired = {};
    write(doc);
    return doc;
  }
  function firedToday(now) {
    var doc = read();
    var today = dateKey(now || new Date());
    return KINDS.filter(function (k) { return !!doc.fired[today + "|" + k.id]; }).map(function (k) { return k.id; });
  }
  function nextTime(now) {
    var doc = read();
    if (!doc.on) return null;
    var t = now instanceof Date ? now : new Date();
    var cur = t.getHours() * 60 + t.getMinutes();
    var best = null;
    KINDS.forEach(function (k) {
      var st = doc.items[k.id];
      if (!st || !st.on) return;
      var m = mins(st.time);
      if (m <= cur) return;
      if (!best || m < best.mins) best = { kind: k.id, name: k.name, time: st.time, mins: m };
    });
    return best;
  }

  var api = {
    VERSION: VERSION, KINDS: KINDS, DEFAULTS: DEFAULTS,
    settings: settings, saveSettings: saveSettings, item: item, saveItem: saveItem, restoreDefaults: restoreDefaults,
    pending: pending, pendingCount: pendingCount, dueNow: dueNow, markFired: markFired, clearFired: clearFired, firedToday: firedToday, nextTime: nextTime
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqReminders = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
