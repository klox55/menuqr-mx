/* Utilidades compartidas por el menú, la tarjeta y el aviso de privacidad. */
window.API = (() => {
  const C = window.PLATAFORMA || {};
  const listo = C.supabaseUrl && !/TU-PROYECTO/.test(C.supabaseUrl) && C.supabaseKey && !/TU-ANON/.test(C.supabaseKey);

  // La tienda sale de ?t=slug, o del primer segmento de la ruta (/cafe-jacaranda), o del valor por defecto.
  function slug() {
    const p = new URLSearchParams(location.search).get("t");
    if (p) return p.toLowerCase();
    const seg = location.pathname.split("/").filter(Boolean)[0] || "";
    if (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(seg) && !/\.html?$/.test(seg)) return seg;
    return "";   // sin tienda en la dirección: el menú pregunta cuál es la tienda de inicio (súper panel)
  }

  async function rpc(nombre, args) {
    if (!listo) throw new Error("sin_config");
    const r = await fetch(C.supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/" + nombre, {
      method: "POST",
      // Las claves nuevas (sb_publishable_...) van solo en "apikey"; las clásicas (JWT "eyJ...") también en Authorization.
      headers: Object.assign({ "Content-Type": "application/json", apikey: C.supabaseKey },
        /^eyJ/.test(C.supabaseKey) ? { Authorization: "Bearer " + C.supabaseKey } : {}),
      body: JSON.stringify(args)
    });
    const txt = await r.text();
    const datos = txt ? JSON.parse(txt) : null;
    if (!r.ok) { const e = new Error((datos && datos.message) || "error_" + r.status); e.status = r.status; throw e; }
    return datos;
  }

  // Aplica el diseño de la tienda: colores, tipografías y tamaños (tema configurable en el panel).
  const VARS = { principal: "--top", acento: "--mango", fondo: "--bg", papel: "--papel", texto: "--ink", suave: "--mute", pie: "--cafe", linea: "--line",
                 p1: "--p1", p2: "--p2", p3: "--p3", p4: "--p4", p5: "--p5", p6: "--p6" };
  const FUENTES = { "Lora": "Lora:wght@500;600;700", "Playfair Display": "Playfair+Display:wght@500;700", "Merriweather": "Merriweather:wght@400;700",
                    "Poppins": "Poppins:wght@400;500;600;700", "Figtree": "Figtree:wght@400;500;600;700", "Nunito": "Nunito:wght@400;600;700",
                    "Montserrat": "Montserrat:wght@400;600;700", "Lato": "Lato:wght@400;700", "Pacifico": "Pacifico" };
  function fuente(nombre) {
    if (!FUENTES[nombre] || document.querySelector(`link[data-fuente="${nombre}"]`)) return;
    const l = document.createElement("link"); l.rel = "stylesheet"; l.dataset.fuente = nombre;
    l.href = "https://fonts.googleapis.com/css2?family=" + FUENTES[nombre] + "&display=swap"; document.head.appendChild(l);
  }
  function tema(t) {
    const s = document.documentElement.style, tm = (t && t.tema) || {};
    const color = v => typeof v === "string" && /^#[0-9a-f]{3,8}$/i.test(v);
    Object.entries(VARS).forEach(([k, css]) => { if (color(tm[k])) s.setProperty(css, tm[k]); else s.removeProperty(css); });
    if (color(tm.principal)) s.setProperty("--vio", tm.principal); else s.removeProperty("--vio");
    const num = (v, a, b) => { v = Number(v); return v >= a && v <= b ? v : null; };
    const et = num(tm.esc_texto, .8, 1.4), ec = num(tm.esc_titulos, .7, 1.6);
    et ? s.setProperty("--esc-txt", et) : s.removeProperty("--esc-txt");
    ec ? s.setProperty("--esc-tit", ec) : s.removeProperty("--esc-tit");
    if (FUENTES[tm.fuente_titulos]) { fuente(tm.fuente_titulos); s.setProperty("--f-tit", `"${tm.fuente_titulos}"`); } else s.removeProperty("--f-tit");
    if (FUENTES[tm.fuente_texto]) { fuente(tm.fuente_texto); s.setProperty("--f-txt", `"${tm.fuente_texto}"`); } else s.removeProperty("--f-txt");
    // Estilo del menú (clásico, cuadrícula, fotos grandes, lista compacta, carta elegante)
    const b = document.body;
    if (b) { ESTILOS.forEach(e => b.classList.remove("estilo-" + e)); if (ESTILOS.includes(tm.estilo) && tm.estilo !== "clasico") b.classList.add("estilo-" + tm.estilo); }
  }
  const ESTILOS = ["clasico", "cuadricula", "fotos", "lista", "carta"];

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Funciones que el súper admin puede prender o apagar por tienda (tiendas.funciones). Lo que no aparece está prendido.
  const FUNCIONES = [
    ["pedidos", "🛒 Pedidos por WhatsApp", "El menú deja armar y enviar pedidos"],
    ["domicilio", "🛵 Entrega a domicilio", "Opción de envío a domicilio y costo de envío"],
    ["mesas", "🍽️ Pedidos en mesa", "QR por mesa y pedidos desde la mesa"],
    ["cuentas", "👤 Cuentas de clientes", "Celular + PIN para recordar sus datos"],
    ["regalos", "🎁 Registro, regalos y caja", "Regalo de bienvenida, cumpleaños, visitas y caja"],
    ["promos", "🏷️ Promociones y paquetes", "Descuentos, ofertas, combos y 2x1"],
    ["seguimiento", "📦 Administrador de pedidos y chat", "Pestaña Pedidos, link de seguimiento y chat con el cliente"],
    ["opiniones", "⭐ Encuestas y calificaciones", "Encuesta de satisfacción y estrellas en los productos"],
    ["ia", "✨ Productos con foto (IA)", "Llenar productos desde una foto o PDF"],
    ["stats", "📊 Estadísticas", "Visitas, pedidos y productos más vistos"]
  ];
  const fOn = (t, k) => !t || !t.funciones || t.funciones[k] !== false;

  // Pasos del seguimiento de un pedido. Cada tienda puede apagar pasos intermedios o cambiarles el nombre
  // (tiendas.pedido_config.estados = { preparando: { on: false }, listo: { nombre: "Ya puedes pasar" } }).
  const PASOS_BASE = { domicilio: ["aceptado", "preparando", "en_camino", "entregado"], recoger: ["aceptado", "preparando", "listo", "entregado"], mesa: ["aceptado", "preparando", "listo", "entregado"] };
  const NOMBRE_PASO = { nuevo: "Recibido", aceptado: "Aceptado", preparando: "En preparación", listo: "Listo", en_camino: "En camino", entregado: "Entregado", cancelado: "Cancelado" };
  const cfgEstado = (cfg, k) => (cfg && cfg.estados && typeof cfg.estados[k] === "object" && cfg.estados[k]) || {};
  const pasoOn = (cfg, k) => k === "entregado" || cfgEstado(cfg, k).on !== false;
  const nombrePaso = (cfg, k, modo) => { const n = String(cfgEstado(cfg, k).nombre || "").trim(); return n || (k === "entregado" && modo === "mesa" ? "Servido" : NOMBRE_PASO[k] || k); };
  const pasosPedido = (cfg, modo) => (PASOS_BASE[modo] || PASOS_BASE.recoger).filter(k => pasoOn(cfg, k));
  return { listo, slug, rpc, tema, esc, FUENTES: Object.keys(FUENTES), FUNCIONES, fOn, PASOS_BASE, NOMBRE_PASO, pasoOn, nombrePaso, pasosPedido };
})();
