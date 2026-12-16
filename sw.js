/* رفيق — خدمة العمل بدون إنترنت */
var CACHE = "rafiq-v62";
var SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./share.html",
  "./js/prayer.js",
  "./js/store.js",
  "./js/kids-store.js",
  "./js/stars.js",
  "./js/points-store.js",
  "./js/app.js",
  "./js/kids.js",
  "./js/points.js",
  "./js/cal-store.js",
  "./js/cal.js",
  "./js/home-store.js",
  "./js/debts-store.js",
  "./js/lock-store.js",
  "./js/search.js",
  "./js/home.js",
  "./js/car-store.js",
  "./js/car.js",
  "./js/family-store.js",
  "./js/family.js",
  "./js/traits-store.js",
  "./js/traits.js",
  "./js/habits-store.js",
  "./js/habits.js",
  "./js/log-store.js",
  "./js/log.js",
  "./js/notes-store.js",
  "./js/notes.js",
  "./js/tasks2-store.js",
  "./js/tasks2.js",
  "./js/goals-store.js",
  "./js/goals.js",
  "./js/plan-store.js",
  "./js/plan.js",
  "./js/reminders-store.js",
  "./js/reminders.js",
  "./js/backup-store.js",
  "./js/backup.js",
  "./js/a11y-store.js",
  "./js/a11y.js",
  "./js/scan-store.js",
  "./js/scan-core.js",
  "./js/voice-store.js",
  "./js/voice.js",
  "./js/scan.js",
  "./js/overview.js",
  "./js/heat.js",
  "./js/kid-report.js",
  "./js/work.js",
  "./js/work-store.js",
  "./js/me.js",
  "./js/life-store.js",
  "./js/ai-hub.js",
  "./js/life-ui.js",
  "./js/local-pro.js",
  "./manifest.webmanifest",
  "./icons/icon.svg"
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return /^rafiq-v[0-9]+$/.test(k) && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;

  /* الشبكة الأول، والكاش لو مفيش نت: أي تحديث بيوصل على طول */
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        if (hit) return hit;
        if (req.mode === "navigate") return caches.match("./index.html");
        return Response.error();
      });
    })
  );
});

/* لما حد يدوس على الإشعار بيفتح رفيق */
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].url.indexOf(self.registration.scope) === 0 && "focus" in list[i]) return list[i].focus();
    }
    if (clients.openWindow) return clients.openWindow(self.registration.scope);
  }));
});
