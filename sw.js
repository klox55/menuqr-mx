/* Service worker del panel: solo muestra los avisos de pedidos (notificaciones push)
   y el aviso "tu pedido está listo" de la página de seguimiento del cliente.
   No guarda páginas en caché ni intercepta nada del sitio, así que no cambia cómo carga el menú. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { texto: e.data ? e.data.text() : "" }; }
  const titulo = d.titulo || "🛒 Tienes un aviso en tu panel";
  e.waitUntil(self.registration.showNotification(titulo, {
    body: d.texto || "Ábrelo en tu panel → Pedidos",
    icon: "/img/icono-192.png",
    badge: "/img/icono-192.png",
    tag: d.tag || "pedidos",
    renotify: true,
    requireInteraction: d.tipo === "pedido",   // el aviso de pedido nuevo se queda hasta que lo toques (en computadora)
    vibrate: [300, 120, 300, 120, 300],
    data: { url: d.url || "/panel.html" }
  }));
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/panel.html", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(ventanas => {
    const destino = new URL(url);
    if (destino.pathname !== "/panel.html") {   // aviso al cliente ("tu pedido está listo"): vuelve a su página de seguimiento
      const igual = ventanas.find(w => { const u = new URL(w.url); return u.pathname === destino.pathname && u.search === destino.search; });
      return igual ? igual.focus() : self.clients.openWindow(url);
    }
    const panel = ventanas.find(w => new URL(w.url).pathname === "/panel.html");
    if (panel) { panel.postMessage({ tipo: "abrir-aviso", url }); return panel.focus(); }
    return self.clients.openWindow(url);
  }));
});
