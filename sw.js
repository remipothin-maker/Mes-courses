// Service worker minimal — met en cache la coquille de l'app pour un usage hors ligne.
const CACHE = "carnet-v3";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  // On ne touche pas aux appels Firebase (synchro) : ils doivent aller au réseau.
  if (req.url.includes("firebaseio.com") || req.url.includes("firebasedatabase.app") ||
      req.url.includes("gstatic.com") || req.url.includes("googleapis.com")) {
    return;
  }
  const isPage = req.mode === "navigate" || req.destination === "document" ||
                 req.url.endsWith("index.html") || req.url.endsWith("/");
  if (isPage) {
    // Page de l'app : réseau d'abord (pour recevoir les mises à jour), cache en secours.
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put("./index.html", copy));
        return res;
      }).catch(() => caches.match("./index.html"))
    );
    return;
  }
  // Autres ressources (icônes, manifeste) : cache d'abord.
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (req.method === "GET" && res.status === 200 && res.type === "basic") {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match("./index.html")))
  );
});
