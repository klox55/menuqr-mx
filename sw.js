/* Service worker del panel: muestra los avisos de pedidos (notificaciones push)
   y el aviso "tu pedido está listo" de la página de seguimiento del cliente.
   También hace que el panel se pueda instalar como app: solo atiende la página del panel
   (siempre la pide a internet; sin señal muestra un aviso). No guarda nada en caché
   ni toca el menú de los clientes. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

const SIN_SENAL = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#1f5a57">
<title>Mi panel</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#f7f1e6;color:#2b2118;font:16px system-ui,sans-serif;text-align:center;padding:24px">
<div><p style="font-size:48px;margin:0">📶</p><h1 style="font-size:22px">Sin internet</h1><p>Tu panel necesita conexión para ver los pedidos.<br>Revisa tu señal o el wifi.</p>
<button onclick="location.reload()" style="border:0;border-radius:99px;background:#1f5a57;color:#fff;font:inherit;font-weight:700;padding:12px 22px">Reintentar</button></div></body></html>`;
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.mode !== "navigate" || !new URL(r.url).pathname.startsWith("/panel")) return;   // todo lo demás pasa directo, como siempre
  e.respondWith(fetch(r).catch(() => new Response(SIN_SENAL, { headers: { "Content-Type": "text/html; charset=utf-8" } })));
});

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
