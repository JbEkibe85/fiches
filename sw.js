// Fiches clients : réception des notifications (aucune donnée de l'appli n'est gardée ici)
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });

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
