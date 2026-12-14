/* Service worker: תמיד מביא את הגרסה הכי חדשה מהשרת (בלי מטמון), כדי שעדכונים יגיעו מיד */
var V = "3";
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(fetch(req, { cache: "no-store" }).catch(function () { return fetch(req); }));
});
