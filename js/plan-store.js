/* رفيق — «أهدافي»: الجوانب الأربعة + الرؤية + الأدوار (بيانات).
   مفيش أرقام إنجاز ولا نسب ولا خصم نقاط. كل حاجة على الجهاز.
   المرحلة ١: الأوعية والرؤية بس. */
(function (root) {
  "use strict";

  var VERSION = 1;
  var KEY = "rafiq.plan.v1";
  var SIDES = [
    { id: "body", name: "جسمي" },
    { id: "mind", name: "عقلي" },
    { id: "soul", name: "روحي" },
    { id: "social", name: "علاقاتي" }
  ];
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/[ \t]+/g, " ").trim().slice(0, max); }
  function newId() { return "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function sideById(id) { for (var i = 0; i < SIDES.length; i++) { if (SIDES[i].id === id) return SIDES[i]; } return null; }

  function normDoc(doc) {
    var out = { version: VERSION, sides: {}, roles: [] };
    SIDES.forEach(function (s) {
      var v = doc && doc.sides && doc.sides[s.id] && doc.sides[s.id].vision;
      out.sides[s.id] = { vision: clean(v, 200) };
    });
    var roles = doc && Array.isArray(doc.roles) ? doc.roles : [];
    var seen = {};
    roles.forEach(function (r) {
      if (!r) return;
      var name = clean(r.name, 24);
      if (!name || seen[name]) return;
      seen[name] = 1;
      out.roles.push({ id: typeof r.id === "string" && r.id ? r.id.slice(0, 30) : newId(), name: name });
    });
    out.roles = out.roles.slice(0, 6);
    return out;
  }

  function read() {
    var doc = null;
    try { var raw = localStorage.getItem(KEY); if (raw) doc = JSON.parse(raw); } catch (e) { doc = null; }
    return normDoc(doc);
  }
  function write(doc) {
    var d = normDoc(doc);
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* مش مشكلة */ }
    return d;
  }

  function saveVision(sideId, text) {
    var d = read();
    if (!sideById(sideId)) return d;
    d.sides[sideId].vision = clean(text, 200);
    return write(d);
  }
  function addRole(name) {
    var d = read();
    var n = clean(name, 24);
    if (!n || d.roles.length >= 6) return d;
    var dup = d.roles.some(function (r) { return r.name === n; });
    if (dup) return d;
    d.roles.push({ id: newId(), name: n });
    return write(d);
  }
  function removeRole(id) {
    var d = read();
    d.roles = d.roles.filter(function (r) { return r.id !== id; });
    return write(d);
  }
  function visionCount() {
    var d = read(), c = 0;
    SIDES.forEach(function (s) { if (d.sides[s.id].vision) c++; });
    return c;
  }
  var ARF = new Intl.NumberFormat("ar-EG");
  function ar(v) { return ARF.format(v); }
  function countText(n, one, two, many) {
    if (!n) return "";
    if (n === 1) return one;
    if (n === 2) return two;
    return ar(n) + " " + many;
  }
  function line() {
    var d = read();
    var vc = 0;
    SIDES.forEach(function (s) { if (d.sides[s.id].vision) vc++; });
    var bits = [];
    bits.push(vc ? "رؤية " + countText(vc, "جانب واحد", "جانبين", "جوانب") : "لسه مفيش رؤية");
    bits.push(d.roles.length ? countText(d.roles.length, "دور واحد", "دورين", "أدوار") : "لسه مفيش أدوار");
    return bits.join(" · ");
  }
  function payload() { return read(); }

  /* التصدير: نضيف الخطة جوه قسم «الأهداف» الشخصي عشان تتصدّر معاه */
  try {
    var G = root.RafiqGoals;
    if (G && typeof G.payload === "function" && !G.__planWrapped) {
      var orig = G.payload;
      G.payload = function (kidId, name) {
        var p = orig(kidId, name);
        if (kidId === "me" && p) p.plan = payload();
        return p;
      };
      G.__planWrapped = true;
    }
  } catch (e) { /* مش مشكلة */ }

  root.RafiqPlan = {
    VERSION: VERSION, KEY: KEY, SIDES: SIDES,
    read: read, saveVision: saveVision, addRole: addRole, removeRole: removeRole,
    visionCount: visionCount, line: line, payload: payload
  };
})(window);
