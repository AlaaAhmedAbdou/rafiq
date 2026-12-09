/* رفيق — السجل والتقرير والشهادة (بيانات).
   السجل بيجمع كل حاجة حصلت من مساحات الولد (المهام، النقاط، العادات) في خط زمني واحد.
   التقرير الأسبوعي والشهري والشهادة بيتحسبوا من نفس السجل. مفيش إرسال لأي مكان. */
(function (root) {
  "use strict";

  var VERSION = 1;
  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }
  function pad(v) { return String(v).padStart(2, "0"); }
  function dateKey(d) { var x = d instanceof Date ? d : new Date(); return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate()); }
  function parseKey(k) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(k || ""));
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  function addDays(d, n2) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n2); }
  function weekStart(d) {
    var x = d instanceof Date ? d : new Date();
    var back = (x.getDay() + 1) % 7;
    return addDays(new Date(x.getFullYear(), x.getMonth(), x.getDate()), -back);
  }
  function startOf(d) { var x = d instanceof Date ? d : new Date(); return new Date(x.getFullYear(), x.getMonth(), x.getDate()); }

  function K() { return root.RafiqKids || null; }
  function P() { return root.RafiqPoints || null; }
  function H() { return root.RafiqHabits || null; }
  function T() { return root.RafiqTraits || null; }

  /* ---------- خط الزمن ---------- */
  function events(kidId, opts) {
    var o = opts || {};
    var from = o.from ? startOf(o.from) : null;
    var to = o.to ? startOf(o.to) : null;
    var out = [];
    function inside(ts) {
      if (!ts) return false;
      var d = startOf(ts);
      if (from && d < from) return false;
      if (to && d > to) return false;
      return true;
    }
    var kid = K() && K().getKid(kidId);
    if (kid) {
      (kid.tasks || []).forEach(function (t) {
        Object.keys(t.checks || {}).forEach(function (key) {
          var e = t.checks[key];
          if (!e || !e.done) return;
          var ts = e.doneAt ? new Date(e.doneAt) : null;
          if (!ts || isNaN(ts.getTime()) || !inside(ts)) return;
          out.push({
            ts: ts.toISOString(),
            kind: "task",
            title: t.title || "مهمة",
            detail: e.approved ? "اتعمدت" : "مستنية الموافقة",
            points: e.approved ? (Number(t.points) || 0) : 0
          });
        });
      });
    }
    var hb = H() ? H().kidRead(kidId).log : {};
    Object.keys(hb).forEach(function (day) {
      var d = parseKey(day);
      if (!d || !inside(d)) return;
      (hb[day] || []).forEach(function (hid) {
        var found = H().habitById(hid);
        if (!found) return;
        out.push({
          ts: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0).toISOString(),
          kind: "habit",
          title: found.habit.name,
          detail: found.catName,
          points: 0
        });
      });
    });
    var pl = (P() && P().kidLog) ? (P().kidLog(kidId).log || []) : [];
    (pl || []).forEach(function (e) {
      var ts = e && e.ts ? new Date(e.ts) : (e && e.at ? new Date(e.at) : null);
      if (!ts || isNaN(ts.getTime()) || !inside(ts)) return;
      var name = e.name || (e.item && e.item.name) || (P().actionById && e.itemId ? ((P().actionById(e.itemId) || {}).name || "") : "") || "نقاط";
      out.push({
        ts: ts.toISOString(),
        kind: "points",
        title: name,
        detail: e.approved === false ? "مستنية الموافقة" : "نقاط",
        points: e.approved === false ? 0 : (Number(e.points) || 0)
      });
    });
    out.sort(function (a, b) { return a.ts < b.ts ? 1 : (a.ts > b.ts ? -1 : 0); });
    if (o.kind) out = out.filter(function (x) { return x.kind === o.kind; });
    return out;
  }

  function periodRange(kind, date) {
    var d = date instanceof Date ? date : new Date();
    if (kind === "month") {
      var s = new Date(d.getFullYear(), d.getMonth(), 1);
      var e = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      return { from: s, to: e, label: s.getFullYear() + " · " + n(s.getMonth() + 1) };
    }
    var ws = weekStart(d);
    var we = addDays(ws, 6);
    return { from: ws, to: we, label: n(ws.getDate()) + "/" + n(ws.getMonth() + 1) + " – " + n(we.getDate()) + "/" + n(we.getMonth() + 1) };
  }

  /* ---------- التقرير ---------- */
  function report(kidId, kind, date) {
    var range = periodRange(kind, date);
    var ev = events(kidId, { from: range.from, to: range.to });
    var kid = K() && K().getKid(kidId);
    var tasksApproved = ev.filter(function (e) { return e.kind === "task" && e.detail === "اتعمدت"; }).length;
    var tasksWaiting = ev.filter(function (e) { return e.kind === "task" && e.detail !== "اتعمدت"; }).length;
    var habitMarks = ev.filter(function (e) { return e.kind === "habit"; }).length;
    var points = ev.reduce(function (s, e) { return s + (Number(e.points) || 0); }, 0);
    var days = {};
    ev.forEach(function (e) { days[e.ts.slice(0, 10)] = true; });
    var activeDays = Object.keys(days).length;
    var habitsByCat = {};
    ev.forEach(function (e) {
      if (e.kind !== "habit") return;
      habitsByCat[e.detail] = (habitsByCat[e.detail] || 0) + 1;
    });
    var topCat = Object.keys(habitsByCat).sort(function (a, b) { return habitsByCat[b] - habitsByCat[a]; })[0] || "";
    var totalHabits = H() ? H().totalHabits() : 0;
    var best = 0;
    if (H()) {
      H().habits().forEach(function (x) {
        var s = H().streak(kidId, x.habit.id, range.to);
        if (s > best) best = s;
      });
    }
    return {
      kind: kind,
      from: dateKey(range.from),
      to: dateKey(range.to),
      label: range.label,
      kid: kid ? kid.name : "",
      tasksApproved: tasksApproved,
      tasksWaiting: tasksWaiting,
      habitMarks: habitMarks,
      habitsPerDay: activeDays ? Math.round((habitMarks / activeDays) * 10) / 10 : 0,
      totalHabits: totalHabits,
      activeDays: activeDays,
      daysInPeriod: kind === "month" ? new Date(range.to.getFullYear(), range.to.getMonth() + 1, 0).getDate() : 7,
      points: points,
      topCat: topCat,
      topCatCount: topCat ? habitsByCat[topCat] : 0,
      bestStreak: best,
      balance: (P() && P().balance) ? P().balance(kidId).points : 0,
      learned: (T() && T().stats) ? T().stats(kidId, new Date()).learned : 0
    };
  }

  function lines(r) {
    var out = [];
    if (r.tasksApproved) out.push(n(r.tasksApproved) + (r.tasksApproved === 1 ? " مهمة خلّصها واتعمدت" : " مهام خلّصها واتعمدت"));
    if (r.habitMarks) out.push(n(r.habitMarks) + " علامة عادات في " + n(r.activeDays) + " يوم");
    if (r.topCat) out.push("أكتر قسم اشتغل عليه: " + r.topCat + " (" + n(r.topCatCount) + ")");
    if (r.bestStreak > 1) out.push("أطول سلسلة أيام ورا بعض: " + n(r.bestStreak) + " يوم");
    if (r.points) out.push(n(r.points) + " نقطة اتكسبت في الفترة دي");
    if (r.learned) out.push(n(r.learned) + " سمة اتعلمت في مرحلته");
    if (!out.length) out.push("لسه مفيش حاجة مسجلة في الفترة دي");
    return out;
  }

  /* ---------- الشهادة ---------- */
  function certificate(kidId, kind, date) {
    var r = report(kidId, kind, date);
    var title = kind === "month" ? "شهادة الشهر" : "شهادة الأسبوع";
    var body = [];
    if (r.habitMarks) body.push("حافظ على " + n(r.habitMarks) + " عادة في " + n(r.activeDays) + " يوم");
    if (r.tasksApproved) body.push("خلّص " + n(r.tasksApproved) + " مهمة");
    if (r.bestStreak > 1) body.push("وصل لـ" + n(r.bestStreak) + " يوم ورا بعض");
    if (r.topCat) body.push("وأكتر حاجة اشتغل عليها: " + r.topCat);
    if (!body.length) body.push("بدأ الطريق، وده أهم خطوة");
    return {
      kidId: kidId,
      kid: r.kid,
      title: title,
      period: r.label,
      date: dateKey(new Date()),
      lines: body,
      report: r
    };
  }

  /* شهادة كملف HTML مستقل، يتفتح ويطبع أو يتحفظ PDF من غير إنترنت */
  function certificateHtml(cert) {
    var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); };
    return "<!doctype html><html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"utf-8\">" +
      "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
      "<title>" + esc(cert.title) + " — " + esc(cert.kid) + "</title>" +
      "<style>body{margin:0;background:#f6f1e4;color:#34302a;font-family:system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px}" +
      ".card{max-width:520px;width:100%;background:#fffdf7;border:2px solid #5c8a6b;border-radius:22px;padding:28px 24px;box-shadow:0 14px 40px -30px rgba(52,48,42,.6);text-align:center}" +
      "h1{font-size:22px;margin:0 0 6px}h2{font-size:17px;margin:0 0 14px;color:#5c8a6b}p{font-size:15px;line-height:1.9;margin:6px 0}" +
      ".name{font-size:26px;font-weight:800;margin:10px 0 2px}.per{font-size:13px;color:#6e665a;margin-bottom:16px}" +
      "ul{list-style:none;padding:0;margin:14px 0}li{font-size:15px;line-height:2;padding:6px 0;border-bottom:1px dashed #d9d0bd}li:last-child{border:0}" +
      ".foot{margin-top:18px;font-size:12px;color:#6e665a}</style></head><body><div class=\"card\">" +
      "<h1>" + esc(cert.title) + "</h1><h2>رفيق</h2>" +
      "<div class=\"name\">" + esc(cert.kid) + "</div>" +
      "<div class=\"per\">" + esc(cert.period) + "</div>" +
      "<ul>" + cert.lines.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ul>" +
      "<p>كمّل كده، خطوة كل يوم بتفرق.</p>" +
      "<div class=\"foot\">" + esc(cert.date) + " · كل حاجة على تليفونك بس</div>" +
      "</div></body></html>";
  }

  function certificateFileName(cert) {
    return "rafiq-شهادة-" + String(cert.kid || "").slice(0, 20) + "-" + cert.date + ".html";
  }

  var api = {
    VERSION: VERSION, dateKey: dateKey, weekStart: weekStart, periodRange: periodRange,
    events: events, report: report, lines: lines, certificate: certificate,
    certificateHtml: certificateHtml, certificateFileName: certificateFileName
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqLog = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
