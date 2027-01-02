// Fiches clients : réception des notifications, et ouverture de l'enveloppe sans réseau
var ENV = "enveloppe-1";   // seulement cette page et ses images. Les fiches sont dans « hors-fiches », géré par index.html : jamais servi ici
self.addEventListener("install", function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(ENV).then(function (c) {
    return c.addAll(["./", "manifest.json", "logo-192.png", "logo-512.png"].map(function (u) { return new Request(u, { cache: "reload" }); }));
  }).catch(function () {}));
});
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });

// Le réseau d'abord, pour avoir toujours la dernière version ; sans réponse en 4 s, la page gardée
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url), page = e.request.mode === "navigate" && (u.href.split(/[?#]/)[0] === self.registration.scope || /\/index\.html$/.test(u.pathname));
  if (e.request.method !== "GET" || u.origin !== location.origin || u.href.indexOf(self.registration.scope) !== 0 || u.searchParams.has("ping")) return;
  if (!page && !/\.(png|json)$/.test(u.pathname)) return;
  e.respondWith((async function () {
    var c = await caches.open(ENV), cle = page ? "./" : e.request, garde = await c.match(cle, { ignoreSearch: true });
    var reseau = fetch(e.request).then(function (r) { if (r.ok && r.type === "basic") c.put(cle, r.clone()); return r; });
    if (!garde) return reseau;
    reseau.catch(function () {});
    return Promise.race([reseau.catch(function () { return garde; }), new Promise(function (ok) { setTimeout(function () { ok(garde); }, 4000); })]);
  })());
});

self.addEventListener("push", function (e) {
  var d = {};
  try { d = (e.data ? e.data.json() : {}).data || {}; } catch (x) {}
  e.waitUntil((async function () {
    var groupe = d.groupe || "fiches", titre = d.titre || "Fiches clients", n = 1;
    if (d.compter) {   // plusieurs messages de la même conversation : une seule ligne, avec le nombre
      var deja = await self.registration.getNotifications({ tag: groupe });
      if (deja.length) n = ((deja[0].data && deja[0].data.n) || 1) + 1;
    }
    await self.registration.showNotification(titre + (n > 1 ? " (" + n + ")" : ""), {
      body: d.texte || "", tag: groupe, renotify: true, icon: "logo-masque-192.png", badge: "icone-notif.png", lang: "fr",
      data: { ouvrir: d.ouvrir || "", n: n }
    });
    // appli ouverte : elle met ses pastilles à jour
    var pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    pages.forEach(function (p) { p.postMessage({ fiches: "nouveau", ouvrir: d.ouvrir || "", groupe: groupe }); });
  })());
});

self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var cible = (e.notification.data && e.notification.data.ouvrir) || "";
  e.waitUntil((async function () {
    var pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (pages.length) {
      var p = pages[0];
      try { p = await p.focus() || p; } catch (x) {}
      p.postMessage({ fiches: "ouvrir", ouvrir: cible });
      return;
    }
    await self.clients.openWindow("./" + (cible ? "?ouvrir=" + encodeURIComponent(cible) : ""));
  })());
});
