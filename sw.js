/* Service worker מינימלי – מאפשר להתקין כאפליקציה. לא שומר מטמון, כך שעדכונים מגיעים מיד */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function () {});
