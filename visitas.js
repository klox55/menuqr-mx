/* Estadísticas de la página Únete (migración 26).
   Cuenta personas, no clics: cada teléfono o computadora guarda un número al azar.
   También recuerda de dónde llegó la persona la primera vez (?ref=..., o la página que la mandó)
   para saber, en el súper panel, qué invitaciones traen más tiendas.
   No guarda nombre, correo ni IP. Si algo falla, no hace nada: nunca estorba a la página. */
window.VISITAS_UNETE = (() => {
  const C = window.PLATAFORMA || {};
  const leer = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  function visitante(){
    let v = leer("mq-visitante");
    if (typeof v !== "string" || !/^[A-Za-z0-9-]{8,40}$/.test(v)) {
      v = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12));
      guardar("mq-visitante", v);
    }
    return v;
  }

  // De dónde llegó: se queda el primero durante 30 días (si después regresa directo, no se pierde el origen)
  function origen(){
    const q = new URLSearchParams(location.search);
    let ref = (q.get("ref") || q.get("utm_source") || (q.get("giro") ? "giro-" + q.get("giro") : "")).toLowerCase().replace(/[^a-z0-9_.]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);
    let referente = "";
    try {
      if (document.referrer) {
        const u = new URL(document.referrer);
        if (u.host !== location.host) referente = u.hostname.replace(/^www\./, "");
        else if (ref) {
          // Viene del menú de una tienda de la plataforma (/ao-cafe): se anota cuál
          const seg = u.pathname.split("/").filter(Boolean)[0] || "";
          if (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(seg) && !/^(unete|registro|panel|admin|pedido)$/.test(seg)) ref = (ref + "." + seg).slice(0, 40);
        }
      }
    } catch (e) {}
    const antes = leer("mq-origen");
    if (antes && antes.t > Date.now() - 30 * 864e5 && (antes.ref || antes.referente)) return antes;
    const nuevo = { ref, referente, t: Date.now() };
    if (ref || referente) guardar("mq-origen", nuevo);
    return nuevo;
  }

  const robot = navigator.webdriver || /bot|crawl|spider|preview|facebookexternalhit|whatsapp|headless/i.test(navigator.userAgent);
  const o = origen();

  // Los datos que se mandan en cada paso (también sirven para sb.rpc cuando la persona ya entró)
  function datos(paso, tienda){
    return { p_visitante: visitante(), p_paso: paso, p_ref: o.ref || null, p_referente: o.referente || null,
             p_dispositivo: matchMedia("(pointer:coarse)").matches ? "cel" : "compu", p_tienda: tienda || null };
  }

  // paso: "visita", "registro", "cuenta" o un paso del asistente (negocio, estilo, productos…, migración 29).
  // El paso "tienda" lo manda registro.html con la sesión del dueño.
  function paso(nombre){
    if (robot || !C.supabaseUrl || !C.supabaseKey) return;
    try {
      fetch(C.supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/registrar_visita_unete", {
        method: "POST", keepalive: true,
        headers: Object.assign({ "Content-Type": "application/json", apikey: C.supabaseKey },
          /^eyJ/.test(C.supabaseKey) ? { Authorization: "Bearer " + C.supabaseKey } : {}),
        body: JSON.stringify(datos(nombre))
      }).catch(() => {});
    } catch (e) {}
  }

  return { paso, datos, robot };
})();
