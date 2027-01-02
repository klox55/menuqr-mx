/* Utilidades compartidas por el menú, la tarjeta y el aviso de privacidad. */
window.API = (() => {
  const C = window.PLATAFORMA || {};
  const listo = C.supabaseUrl && !/TU-PROYECTO/.test(C.supabaseUrl) && C.supabaseKey && !/TU-ANON/.test(C.supabaseKey);

  // La tienda sale de ?t=slug, o del primer segmento de la ruta (/ao-cafe), o del valor por defecto.
  function slug() {
    const p = new URLSearchParams(location.search).get("t");
    if (p) return p.toLowerCase();
    const seg = location.pathname.split("/").filter(Boolean)[0] || "";
    if (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(seg) && !/\.html?$/.test(seg)) return seg;
    return "";   // sin tienda en la dirección: el menú pregunta cuál es la tienda de inicio (súper panel)
  }

  // Sesión del panel (dueño, caja o súper admin) abierta en este mismo navegador. Solo se usa para los cupones sin límite del equipo.
  function tokenEquipo() {
    try {
      const k = "sb-" + new URL(C.supabaseUrl).hostname.split(".")[0] + "-auth-token";
      let s = JSON.parse(localStorage.getItem(k) || "null"); s = s && (s.currentSession || s);
      if (s && s.access_token && (!s.expires_at || s.expires_at * 1000 > Date.now() + 60000)) return s.access_token;
    } catch (e) {}
    return null;
  }

  // opc.equipo: si hay sesión del panel, la manda para que la base sepa que es del equipo (si falla, se repite como cliente normal).
  async function rpc(nombre, args, opc) {
    if (!listo) throw new Error("sin_config");
    const tk = opc && opc.equipo ? tokenEquipo() : null;
    const r = await fetch(C.supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/" + nombre, {
      method: "POST",
      // Las claves nuevas (sb_publishable_...) van solo en "apikey"; las clásicas (JWT "eyJ...") también en Authorization.
      headers: Object.assign({ "Content-Type": "application/json", apikey: C.supabaseKey },
        tk ? { Authorization: "Bearer " + tk } : /^eyJ/.test(C.supabaseKey) ? { Authorization: "Bearer " + C.supabaseKey } : {}),
      body: JSON.stringify(args)
    });
    if (tk && (r.status === 401 || r.status === 403)) return rpc(nombre, args);
    const txt = await r.text();
    const datos = txt ? JSON.parse(txt) : null;
    if (!r.ok) { const e = new Error((datos && datos.message) || "error_" + r.status); e.status = r.status; throw e; }
    return datos;
  }
  rpc.hayEquipo = () => !!tokenEquipo();   // ¿hay sesión del panel en este navegador?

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
    // Estilo Vitrina: su propio fondo (oscuro por defecto), tarjetas, texto y precio, configurables en Diseño
    const vt = vitrina(tm);
    Object.entries(vt).forEach(([k, v]) => tm.estilo === "vitrina" ? s.setProperty(k, v) : s.removeProperty(k));
    // Estilo del menú (clásico, cuadrícula, fotos grandes, lista compacta, carta elegante)
    const b = document.body;
    if (b) { ESTILOS.forEach(e => b.classList.remove("estilo-" + e)); if (ESTILOS.includes(tm.estilo) && tm.estilo !== "clasico") b.classList.add("estilo-" + tm.estilo); }
    ponerFondo(tm, !!(t && t.id) && funEstado(t, "estilo_rapido") !== "on");
  }
  /* Fondo del menú y encabezado con color (tema.fondo_tipo, fondo_dibujo, fondo_fuerza, fondo_foto, cabecera).
     Todo es opcional: sin estos datos, o con la función apagada, el menú se ve liso como siempre. */
  const DIBUJOS = {
    cafe: ["☕ Café", '<ellipse cx="20" cy="20" rx="9" ry="13" transform="rotate(35 20 20)"/><path d="M26 10c-7 5-3 13-12 20"/>', '<path d="M8 34C8 16 20 8 34 8c0 16-8 26-26 26zM8 34 25 17M14 28h8M19 23h8"/>'],
    comida: ["🍴 Comida", '<path d="M14 6v10a5 5 0 0 0 5 5v15M19 6v10M24 6v10a5 5 0 0 1-5 5"/>', '<path d="M6 26a14 13 0 0 1 28 0zM6 31h28M12 20l2-2M19 17l2 1M26 20l2 1"/>'],
    postres: ["🧁 Postres", '<path d="M10 20h20l-3 15H13zM10 20c-4-6 2-9 4-8 1-7 11-7 12 0 3-1 8 2 4 8M17 21l1 13M23 21l-1 13"/>', '<circle cx="20" cy="20" r="13"/><circle cx="20" cy="20" r="4.5"/><path d="M12 14l2 2M27 13l-2 2M29 24l-3-1M14 28l2-2"/>'],
    flores: ["🌷 Flores", '<path d="M20 38V22M20 32c-7 0-9-5-9-8 6 0 9 3 9 8zM20 30c7 0 9-5 9-8-6 0-9 3-9 8zM13 7l3.5 4L20 5l3.5 6L27 7v8a7 7 0 0 1-14 0z"/>', '<circle cx="20" cy="20" r="4"/><path d="M20 16c-6-10 6-10 0 0M24 20c10-6 10 6 0 0M20 24c6 10-6 10 0 0M16 20c-10 6-10-6 0 0"/>'],
    ropa: ["👕 Ropa", '<path d="M14 7l-9 6 4 7 4-2v17h14V18l4 2 4-7-9-6c-2 4-10 4-12 0z"/>', '<path d="M20 13c0-3 4-3 4-6s-6-4-7 0M20 13 5 25c-2 2 0 4 2 4h26c2 0 4-2 2-4z"/>'],
    regalos: ["🎁 Regalos", '<path d="M7 17h26v7H7zM10 24h20v11H10zM20 17v18M20 17c-9 0-10-9-5-9 4 0 5 9 5 9zM20 17c9 0 10-9 5-9-4 0-5 9-5 9z"/>', '<path d="M20 6l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z"/>'],
    general: ["✨ General", '<path d="M20 8c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12 8-1 11-4 12-12z"/>', '<circle cx="20" cy="20" r="7"/><circle cx="20" cy="20" r="1.5"/>']
  };
  const svgUrl = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
  function mosaico(tipo, cual, color){
    if (tipo === "textura") return [svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28"><path d="M-7 7 7-7M0 28 28 0M21 35 35 21" stroke="${color}" stroke-width="1.6"/></svg>`), "28px"];
    const [, a, b] = DIBUJOS[cual] || DIBUJOS.general, g = (d, x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r} 20 20)">${d}</g>`;
    return [svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="190" height="190"><g fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${g(a, 12, 10, -12)}${g(b, 112, 26, 14)}${g(b, 38, 106, -20)}${g(a, 132, 122, 22)}</g></svg>`), "190px"];
  }
  const luzDe = h => { const n = i => parseInt(h.slice(i, i + 2), 16); return /^#[0-9a-f]{6}$/i.test(h || "") ? (0.299 * n(1) + 0.587 * n(3) + 0.114 * n(5)) / 255 : 1; };
  // { imagen, tamano, opacidad } del fondo elegido, o null si es liso. "sobre" es para el encabezado de color.
  function fondoDe(tm){
    const tipo = tm && tm.fondo_tipo, f = Math.max(0, Math.min(100, Number(tm && tm.fondo_fuerza != null ? tm.fondo_fuerza : 45)));
    if (tipo === "foto" && /^(https?:|data:image|blob:)/.test(tm.fondo_foto || "")) return { imagen: `url("${String(tm.fondo_foto).replace(/["\\\n]/g, "")}")`, tamano: "cover", opacidad: (.05 + f * .003).toFixed(3) };
    if (tipo !== "textura" && tipo !== "dibujos") return null;
    const fondo = tm.estilo === "vitrina" ? tm.vt_fondo || "#111418" : tm.fondo || "#f7f1e6", color = luzDe(fondo) < .45 ? tm.acento || "#ffffff" : tm.principal || "#1f5a57";
    const [imagen, tamano] = mosaico(tipo, tm.fondo_dibujo, color); return { imagen, tamano, opacidad: ((tipo === "textura" ? .04 : .06) + f * (tipo === "textura" ? .0018 : .0026)).toFixed(3) };
  }
  function ponerFondo(tm, apagado){
    const b = document.body, s = document.documentElement.style; if (!b) return;
    const fd = apagado ? null : fondoDe(tm), cab = !apagado && tm.cabecera === "color" && tm.estilo !== "vitrina";
    b.classList.toggle("con-fondo", !!fd); b.classList.toggle("cab-color", cab);
    if ((fd || cab) && !document.getElementById("css-fondo")) { const e = document.createElement("style"); e.id = "css-fondo";
      e.textContent = `body.con-fondo::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:var(--fd-img) center top/var(--fd-tam);opacity:var(--fd-op)}
body.con-fondo .hero:not(.x){background:none}
body.cab-color .hero:not(.x){background:linear-gradient(160deg,color-mix(in srgb,var(--cab) 88%,white),var(--cab) 45%,color-mix(in srgb,var(--cab) 82%,black));border:0;border-radius:0 0 26px 26px;--ink:var(--cab-tx);--cafe:var(--cab-tx);--mute:var(--cab-su);--line:var(--cab-li);--papel:var(--cab-ch);--soft:var(--cab-ch);color:var(--cab-tx)}
body.cab-color .hero::before{content:"";position:absolute;inset:0;pointer-events:none;background:var(--cab-img) center/150px;opacity:.13}
body.cab-color .hero .wrap{position:relative}
body.cab-color .hero .lang button[aria-pressed=true],body.cab-color .hero .regalo{background:var(--cab-tx);color:var(--cab)}
body.cab-color .hero .vit span{color:#1d1d1f}`; document.head.appendChild(e); }
    if (fd) { s.setProperty("--fd-img", fd.imagen); s.setProperty("--fd-tam", fd.tamano); s.setProperty("--fd-op", fd.opacidad); }
    if (cab) { const c = /^#[0-9a-f]{6}$/i.test(tm.principal || "") ? tm.principal : "#1f5a57", osc = luzDe(c) < .6, tx = osc ? "#ffffff" : "#1d1a16", a = (x, o) => osc ? `rgba(255,255,255,${x})` : `rgba(0,0,0,${o})`;
      Object.entries({ "--cab": c, "--cab-tx": tx, "--cab-su": a(.8, .66), "--cab-li": a(.28, .18), "--cab-ch": a(.14, .07), "--cab-img": tm.fondo_tipo === "liso" || !tm.fondo_tipo ? "none" : mosaico("dibujos", tm.fondo_dibujo, tx)[0] }).forEach(([k, v]) => s.setProperty(k, v)); }
  }
  const ESTILOS = ["clasico", "cuadricula", "fotos", "lista", "carta", "grupos", "historias", "abajo", "vitrina"];
  // Colores del estilo Vitrina. Lo que va sobre el fondo (nombre de la tienda, títulos, botones de grupo) se calcula claro u oscuro según el fondo.
  const VITRINA_DEF = { vt_fondo: "#111418", vt_tarjeta: "#ffffff", vt_texto: "#16181d" };
  function vitrina(tm){
    const ok = v => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
    const f = ok(tm.vt_fondo) ? tm.vt_fondo : VITRINA_DEF.vt_fondo, c = ok(tm.vt_tarjeta) ? tm.vt_tarjeta : VITRINA_DEF.vt_tarjeta, t = ok(tm.vt_texto) ? tm.vt_texto : VITRINA_DEF.vt_texto;
    const p = ok(tm.vt_precio) ? tm.vt_precio : ok(tm.principal) ? tm.principal : "#c2185b";
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), luz = h => { const [r, g, b] = rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
    const oscuro = luz(f) < 0.5, sobre = oscuro ? "#f5f5f7" : "#16181d";
    return { "--vt-fondo": f, "--vt-tarjeta": c, "--vt-texto": t, "--vt-precio": p, "--vt-sobre": sobre,
      "--vt-sobre-suave": oscuro ? "rgba(245,245,247,.68)" : "rgba(22,24,29,.62)", "--vt-linea": oscuro ? "rgba(255,255,255,.14)" : "rgba(0,0,0,.1)",
      "--vt-chip": oscuro ? "rgba(255,255,255,.08)" : "rgba(0,0,0,.05)", "--vt-texto-suave": luz(c) < 0.5 ? "rgba(255,255,255,.66)" : "rgba(0,0,0,.55)" };
  }

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Tamaños de un producto (platillos.presentaciones, migración 38): solo los que hay, con su precio completo.
  // Devuelve null si el producto tiene un solo precio, como siempre.
  const presDe = (q, todas) => {
    const L = q && Array.isArray(q.lista) ? q.lista.filter(x => x && x.id && x.nombre && x.nombre.es && Number(x.precio) >= 0 && (todas || x.on !== false)) : [];
    return q && Array.isArray(q.lista) && q.lista.length ? { nombre: q.nombre && q.nombre.es ? q.nombre : { es: "Tamaño", en: "Size" }, lista: L } : null;
  };
  // Con una promoción, el mismo descuento se aplica a cada tamaño (en pesos cerrados; el más barato queda exacto)
  const presOferta = (precio, base, oferta) => oferta == null || !(base > 0) ? Number(precio) : Number(precio) === Number(base) ? Number(oferta) : Math.round(Number(precio) * oferta / base);

  /* platillos.extra (migración 41): lo que un producto tiene además de nombre, precio y foto. Aquí se lee ya revisado.
     variantes: [{ id, nombre, ops: [{ id, nombre, hex?, on }] }] · fotos: [url] · cant: { modo, ops, min, max } · cotizar · anticipo (%) */
  const extraP = p => {
    const e = p && p.extra && typeof p.extra === "object" ? p.extra : {}, ent = v => { v = Math.floor(Number(v)); return v > 0 && v < 1000 ? v : null; }, c = e.cant || {};
    const cant = { modo: ["sugeridas", "limites", "una"].includes(c.modo) ? c.modo : "normal", ops: [...new Set((Array.isArray(c.ops) ? c.ops : []).map(ent).filter(Boolean))].sort((a, b) => a - b).slice(0, 8), min: ent(c.min), max: ent(c.max) };
    if (cant.modo === "sugeridas" && !cant.ops.length || cant.modo === "limites" && !cant.min && !cant.max) cant.modo = "normal";
    const pct = ent(e.anticipo);
    return { cant, cotizar: e.cotizar === true, anticipo: pct && pct <= 100 ? pct : null,
      fotos: (Array.isArray(e.fotos) ? e.fotos : []).filter(f => typeof f === "string" && /^(https:\/\/|img\/|data:image\/)/.test(f)).slice(0, 5),
      variantes: (Array.isArray(e.variantes) ? e.variantes : []).filter(v => v && v.nombre && Array.isArray(v.ops) && v.ops.length).slice(0, 3) };
  };
  // Colores por su nombre, para pintar el botón. Si no se reconoce, sale solo el texto.
  const COLORES = { rojo: "#d32f2f", vino: "#7b1e3a", guinda: "#7b1e3a", rosa: "#f48fb1", fucsia: "#d81b60", naranja: "#f57c00", coral: "#ff7f6a", durazno: "#ffbe98", amarillo: "#fdd835", dorado: "#c9a227", oro: "#c9a227", mostaza: "#d4a017", verde: "#2e7d32", menta: "#98e0c4", olivo: "#6b7232", azul: "#1e64c8", marino: "#17305c", celeste: "#81c7f5", turquesa: "#1fb5ad", morado: "#7b3fa0", lila: "#c3a6e0", lavanda: "#b9a7e0", negro: "#1c1c1e", blanco: "#ffffff", gris: "#8e8e93", plata: "#c0c0c5", plateado: "#c0c0c5", cafe: "#6f4a2f", chocolate: "#4e2f1c", beige: "#e3d3b5", crema: "#f5ecd7", hueso: "#efe8d8" };
  const colorDe = n => { const ps = String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z]+/).filter(Boolean); const k = [...ps].reverse().find(w => COLORES[w]); return k ? COLORES[k] : null; };
  // El día de hoy en la zona horaria de la tienda, "2027-02-14"
  const hoyDe = t => { try { return new Intl.DateTimeFormat("en-CA", { timeZone: (t && t.zona_horaria) || "America/Mexico_City" }).format(new Date()); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  // Temporadas (tiendas.temporadas): "antes", "activa" o "termino" según sus fechas
  const estadoTemp = (x, hoy) => x.on === false ? "apagada" : x.desde && hoy < x.desde ? "antes" : x.hasta && hoy > x.hasta ? "termino" : "activa";

  // Qué dibujo le queda a una sección por su nombre
  const dibujoDe = n => { const t = String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); return /cafe|bebida|te\b|jugo|malteada/.test(t) ? "cafe" : /pan|postre|pastel|galleta|dulce/.test(t) ? "postres" : /flor|ramo|planta|rosa/.test(t) ? "flores" : /ropa|playera|blusa|vestido|zapato|gorra/.test(t) ? "ropa" : /regalo|detalle|caja/.test(t) ? "regalos" : /taco|pizza|torta|comida|platillo|hot|burger|hamburg|desayuno/.test(t) ? "comida" : "general"; };
  /* Catálogo fácil: cada sección (categoría) tiene su puerta, sin conectar nada a mano. Se respeta lo guardado en tiendas.secciones:
     una puerta con varias categorías sigue igual, y una puerta vacía se une con la categoría del mismo nombre ("Bolsas de café" con "Bolsa de café"). */
  const puertasDe = (t, cats) => {
    const lista = ((t && t.secciones) || {}).lista, L = (Array.isArray(lista) ? lista : []).filter(s => s && s.nombre), ids = cats.map(c => String(c.id)), nom = c => String((c.nombre || {}).es || "");
    const raiz = n => String(n).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9ñ]+/).filter(Boolean).map(w => w.replace(/s$/, "")).join(" ");
    const ds = L.filter(s => (s.cats || []).length).map(s => ({ ...s, cats: s.cats.map(String).filter(c => ids.includes(c)) })).filter(s => s.cats.length), vacias = L.filter(s => !(s.cats || []).length);
    cats.forEach(c => { const id = String(c.id); if (ds.some(s => s.cats.includes(id))) return;
      const i = vacias.findIndex(s => raiz(s.nombre) === raiz(nom(c)));
      ds.push(i >= 0 ? { ...vacias.splice(i, 1)[0], cats: [id] } : { id: "c" + id.slice(0, 8), nombre: nom(c).slice(0, 30), cats: [id], vende: noComida(t) ? "productos" : "comida", dibujo: dibujoDe(nom(c)) }); });
    const lugar = s => Math.min(...s.cats.map(c => ids.indexOf(c)));
    return ds.sort((a, b) => lugar(a) - lugar(b));
  };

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
    ["stats", "📊 Estadísticas", "Visitas, pedidos y productos más vistos"],
    ["costos", "🧮 Calculadora de costos", "Costo de cada producto con sus insumos y precio sugerido"],
    ["mascota", "🐾 Mascota y Mi sitio", "Un personaje que saluda, recomienda y juega en el menú, y la página web de la tienda"],
    ["hechos", "☕ ¿De qué está hecho?", "Animación con las capas de bebidas, hamburguesas, pizzas o tacos"],
    ["presentaciones", "📏 Tamaños con su precio", "Un producto con varios tamaños y el precio completo de cada uno. Apagado, cada tamaño sale como un producto aparte"],
    ["juntar", "🧩 Juntar repetidos", "Si un producto viene varias veces con distinto tamaño, el lector y el panel te preguntan si lo juntas en uno. Nada se junta solo"],
    ["variantes", "👕 Tallas y colores", "El cliente toca un botón: Chica, Mediana, Rojo, Azul. Apagado, el producto se vende sin preguntarlo"],
    ["quedan", "🔢 Cuántos quedan", "Escribes cuántos tienes, baja con cada pedido y en cero dice Vendido. Apagado, no se cuentan"],
    ["por_hoy", "⏸️ Se acabó por hoy", "Un botón en cada producto que lo apaga hasta mañana y regresa solo"],
    ["fotos", "📷 Varias fotos por producto", "Hasta 6 fotos que el cliente desliza. Apagado, se ve solo la primera"],
    ["link_producto", "🔗 Link de cada producto", "Un botón para compartir un solo producto por WhatsApp"],
    ["cantidad", "🧮 Cantidad a la medida", "Botones de 6, 12 y 24, un mínimo o máximo, o una sola pieza. Apagado, todos usan − y +"],
    ["cotizar", "💬 Producto a cotizar", "En vez de precio dice Pide tu precio, y el cliente escribe qué necesita"],
    ["regalo", "🎁 Es para regalo", "El cliente pone quién lo recibe y una dedicatoria. El ticket del regalo sale sin precios"],
    ["secciones", "🚪 Portada por secciones", "Puertas grandes al entrar, como Bebidas o Café en grano. Apagado, se ve todo junto"],
    ["mascota_secc", "🗣️ La mascota comenta en cada sección", "Al entrar por una puerta de tu portada dice la frase que tú escribas, una vez por visita. Solo si la mascota está prendida"],
    ["resumen", "📬 Resumen de la semana", "Al abrir el panel: visitas, pedidos, cancelados, lo más visto y un consejo"],
    ["regresan", "💛 Clientes que regresan", "En Clientes, quién ya te compró varias veces, con un botón para mandarle un gracias o un cupón si aceptó promociones"],
    ["pide_cancelar", "✋ El cliente pide cancelar", "Desde el link de su pedido, con su motivo. Tú aceptas o contestas que no se puede, y si ya pagó te queda anotado para devolvérselo"],
    ["pide_pago", "💳 El cliente pide cambiar su pago", "Desde el link de su pedido elige otra forma de pago de las que aceptas, y tú la apruebas"],
    ["temporadas", "🗓️ Temporadas", "Productos que salen solo en sus fechas, con fecha límite y tope de pedidos por día"],
    ["anticipo", "💰 Anticipo en encargos", "Pide una parte antes de empezar. El cliente sube su comprobante y tú lo confirmas"],
    ["repetir", "🔁 Volver a pedir", "Un botón en Mis pedidos que revisa precios y disponibles antes de agregar"],
    ["duplicar", "📄 Duplicar producto", "Copias uno parecido y solo cambias el nombre, el precio y la foto"],
    ["estilo_rapido", "🎨 Estilo rápido y fondos", "Tres estilos listos con los colores de tu lista, y fondos con textura, dibujos o tu foto. Apagado, el menú vuelve a su fondo liso"],
    ["juego_espera", "🎮 El juego espera a tu primer pedido", "En tiendas nuevas la mascota saluda desde el inicio, y su juego con premio aparece después del primer pedido. Apagado, sale desde el principio"],
    ["panel5", "🧭 Panel en 5 áreas", "Inicio, Pedidos, Catálogo, Clientes y Mi negocio, con un solo siguiente paso en Inicio. Apagado, el panel queda en 3 grupos como antes"],
    ["por_completar", "✅ Lista Para completar", "En Inicio, lo que le falta a tu tienda y cuánto llevas. Apagada, Inicio solo muestra el siguiente paso"],
    ["prueba", "🧪 Pedido de prueba", "Haz un pedido de mentira para ver cómo te llega y cómo lo sigue tu cliente. Dice PRUEBA y no cuenta en tus ventas"],
    ["efectos", "🎉 Efectos de tienda", "Nieve, corazones, papel picado, globos… en el menú según la fecha. Empieza apagado: cada tienda lo prende"],
    ["point_cobro", "💳 Cobros en la terminal Point", "Cobrar pedidos o un monto libre en la terminal Mercado Pago Point desde el panel"],
    ["point_imprimir", "🖨️ Tickets en la terminal Point", "Imprimir el ticket de cada pedido en la terminal Mercado Pago Point"],
    ["pago_cambio", "💵 Pago con y cambio", "En efectivo a domicilio, lo que pone el cliente debe cubrir el total, y el pedido y el ticket dicen cuánto cambio llevar"],
    ["tienda_grupos", "🗂️ Pantalla agrupada en Mi tienda", "Mi tienda en 5 grupos con su resumen. Apagada, vuelve la lista anterior"],
    ["catalogo_facil", "🧺 Catálogo fácil", "Solo secciones y productos: lo diario a la vista y lo demás guardado en Más. La portada se arma sola con tus secciones. Apagado, vuelve la pantalla anterior"],
    ["kits", "🧰 Funciones según cómo vendes", "Al crear tu tienda se enciende solo lo que te sirve, y aquí mismo puedes cambiar cómo vendes. Apagado, tú eliges una por una"],
    ["estilo_alta", "🖌️ Estilo al crear la tienda", "Eliges tu logo y un estilo antes de publicar, y si lo dejaste para después, Inicio te lo recuerda. Apagado, ya no te lo pide"],
    ["fun_grupos", "🗃️ Funciones por grupos", "Esta lista en tres partes: lo que usas, lo recomendado para ti y lo demás, con buscador. Apagado, sale toda junta"],
    ["atajos", "⚡ Mis atajos", "En Inicio eliges los botones que más usas. Apagado, salen los cuatro de siempre"],
    ["apariencia", "🎨 Apariencia en un solo lugar", "Diseño, Mi sitio, Mascota y Efectos en una sola entrada, con tu tienda a la vista. Apagado, cada uno va por separado"],
    ["lateral", "🖥️ Menú ordenado en computadora", "En pantallas grandes, las áreas de tu panel a la izquierda y solo las secciones de la que estás usando. En el celular no cambia nada. Apagado, queda el acomodo anterior"],
    ["guia_auto", "❓ Guía automática", "La explicación de cada pantalla se abre sola la primera vez. Apagado, la ves solo cuando tocas Ayuda"],
    ["invita_panel", "✉️ Invitación al panel nuevo", "Un aviso para ver cómo queda tu panel nuevo antes de aceptarlo. Apagado, no te lo ofrecemos"],
    ["destacados", "🖼️ Destacados", "Imágenes con tus promociones al abrir el menú"], ["algo_mas", "➕ ¿Algo más?", "Sugiere productos antes de enviar el pedido"],
    ["envio_claro", "🚚 Envío claro", "El costo de envío se ve desde el inicio del menú"], ["cupon_segunda", "🎫 Cupón de segunda compra", "Un motivo para volver, al recibir su primer pedido"],
    ["recomienda", "🤝 Recomienda y gana", "Cada cliente tiene su código; tú eliges qué gana"], ["monedas", "🪙 Monedas y recompensas", "Monedas por comprar, premios, descuento y camino animado"],
    ["pantalla", "📱 La tienda en su pantalla", "Invita al cliente a guardar tu tienda como app"], ["origenes", "🧭 De dónde llegan", "Qué QR o link te trae visitas y pedidos"]];
  // Planes: Gratis (menú con QR, hasta 30 productos y pedidos por WhatsApp) y Pago (todo).
  // tiendas.plan = { tipo: "prueba"|"gratis"|"pago", prueba_hasta, hasta }. Al vencer, queda en Gratis.
  // Partes de la mascota que el súper admin puede apagar por tienda (funciones.msc_*); el dueño las configura en Mascota
  const PARTES_MASCOTA = [
    ["msc_mensajes", "💬 Mensajes de la mascota", "Saludos, recomendaciones y avisos"], ["msc_arrastrar", "✋ Arrastrar la mascota", "El cliente la mueve de lugar"],
    ["msc_jugueteo", "🤸 Jugueteo", "Al dejarla presionada"], ["msc_sonido", "🔊 Sonido de la mascota", "Sonidos al jugar"],
    ["msc_ocultar", "🙈 Esconder la mascota", "Botón ✕; regresa a los 5 minutos"], ["msc_juego", "🎮 Juego ¡Atrápame!", "Tocarla 5 veces en 15 segundos"],
    ["msc_premio", "🎁 Cupón sorpresa", "Descuento único por cliente al jugar"], ["msc_pista", "🤫 Pista del regalo", "Mensaje sutil que invita a jugar"],
    ["sitio_html", "🧩 Código HTML en Mi sitio", "Secciones con código propio, aisladas del resto de la página"]];
  // Partes de los efectos que el súper admin puede apagar por tienda (funciones.efx_*); el dueño los configura en Efectos de tienda
  const PARTES_EFECTOS = [
    ["efx_temporada", "🗓️ Efectos de temporada", "Nieve, corazones, papel picado, cempasúchil…"], ["efx_divertidos", "🫧 Efectos divertidos", "Burbujas, antojos, luciérnagas, confeti…"],
    ["efx_jugar", "👆 Jugar con los efectos", "El cliente mueve la nieve con el dedo, truena globos…"]];
  const PLAN_GRATIS_INCLUYE = ["pedidos", "pago_cambio", "tienda_grupos", "catalogo_facil", "presentaciones", "juntar", "panel5", "por_completar", "prueba", "variantes", "quedan", "por_hoy", "cantidad", "cotizar", "link_producto", "repetir", "duplicar", "resumen", "pide_cancelar", "pide_pago", "kits", "estilo_alta", "fun_grupos", "atajos", "apariencia", "lateral", "guia_auto", "invita_panel"], LIMITE_GRATIS = 30;
  // Campaña de venta: mientras el súper admin no la prenda, nadie ve planes ni cobros y todos tienen todo incluido
  let COBRO = false;
  const listoCobro = listo ? rpc("plataforma_cobro", {}).then(v => { COBRO = v === true; }).catch(() => {}) : Promise.resolve();
  const cobro = () => COBRO;
  const planGratis = t => {
    if (!COBRO) return false;
    const p = (t && t.plan) || {}, ahora = Date.now(), vence = f => f && new Date(f).getTime() < ahora;
    return p.tipo === "gratis" ? true : p.tipo === "pago" ? !!vence(p.hasta) : !!vence(p.prueba_hasta);
  };
  const planInfo = t => {
    const p = (t && t.plan) || {}, g = planGratis(t), dias = f => f ? Math.ceil((new Date(f) - Date.now()) / 864e5) : null;
    if (g) return { tipo: "gratis", nombre: "Gratis", texto: "Menú con QR, hasta " + LIMITE_GRATIS + " productos y pedidos por WhatsApp." };
    if (p.tipo === "pago") return { tipo: "pago", nombre: "Plan de Pago", dias: dias(p.hasta), hasta: p.hasta, texto: p.hasta ? "Activo hasta el " + new Date(p.hasta).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" }) + "." : "Activo." };
    return { tipo: "prueba", nombre: "Prueba gratis", dias: dias(p.prueba_hasta), hasta: p.prueba_hasta, pedidos: p.prueba_pedidos || null, texto: p.prueba_hasta ? "Tienes todo incluido hasta el " + new Date(p.prueba_hasta).toLocaleDateString("es-MX", { day: "numeric", month: "long" }) + (p.prueba_pedidos ? " o tus primeros " + p.prueba_pedidos + " pedidos, lo que pase primero" : "") + ". Después sigues en el plan Gratis." : "Tienes todo incluido." };
  };
  // Por qué una función está apagada: "super" (la apagó el súper admin), "plan" (no la incluye su plan), "pref" (la apagó el dueño)
  // Lo que decidió el dueño. Todo empieza prendido menos los efectos de tienda, que cada quien prende (preferencias.efectos.on)
  // y los cambios grandes de acomodo (NACEN_OFF): una tienda que ya existía los prende cuando quiera (preferencias.on)
  const NACEN_OFF = ["panel5", "catalogo_facil", "link_producto", "regalo", "repetir", "resumen", "regresan", "pide_cancelar", "pide_pago", "fun_grupos", "atajos", "apariencia", "lateral", "destacados", "algo_mas", "envio_claro", "cupon_segunda", "recomienda", "monedas", "pantalla", "origenes"];
  // Las que hacen que un cliente regrese: se ajustan en "Que tus clientes regresen" (regresar-panel.js)
  const REGRESO = ["destacados", "algo_mas", "envio_claro", "cupon_segunda", "recomienda", "monedas", "pantalla", "origenes"];
  // Negocios que no son de comida: se dice "catálogo" y "Preparación" en vez de "menú" y "Cocina"
  const noComida = t => ["flores", "ropa", "regalos", "productos"].includes(((t && t.preferencias) || {}).giro);
  const prefOn = (t, k) => {
    const p = (t && t.preferencias) || {};
    if (t && t._ver) { if (PANEL_NUEVO.includes(k)) return true; if (k === "guia_auto") return false; }   // probando el panel nuevo: no se guarda nada
    if (NACEN_OFF.includes(k)) return Array.isArray(p.on) && p.on.includes(k);
    return k === "efectos" ? !!(p.efectos && p.efectos.on === true) : !(Array.isArray(p.off) && p.off.includes(k));
  };
  const funEstado = (t, k) => {
    if (!t) return "on";
    if (t.funciones && t.funciones[k] === false) return "super";
    if (planGratis(t) && !PLAN_GRATIS_INCLUYE.includes(k)) return "plan";
    if (!prefOn(t, k)) return "pref";
    return "on";
  };
  /* Panel nuevo: el acomodo que se ofrece a las tiendas que ya existían. Solo cambia el panel del dueño y cómo se ordena. */
  const PANEL_NUEVO = ["panel5", "tienda_grupos", "catalogo_facil", "fun_grupos", "atajos", "apariencia", "lateral"];
  // Lo que todavía no usa y sí puede prender (lo que apagó la plataforma no cuenta)
  const faltaPanel = t => PANEL_NUEVO.filter(k => funEstado({ ...t, _ver: false }, k) === "pref");
  /* Funciones según cómo vende. Cada forma de vender suma las suyas; "base" va siempre.
     Lo que no está en ninguna lista nace apagado y se ofrece como recomendado o en Todas las demás. */
  const KITS = {
    comida: { n: "🍳 Comida preparada", d: "Se cocina o prepara al momento", on: ["por_hoy", "hechos"], rec: ["cantidad", "secciones", "costos", "repetir"] },
    productos: { n: "📦 Productos", d: "Con tamaños, colores o sabores", on: ["variantes", "quedan", "fotos", "link_producto"], rec: ["regalo", "cantidad", "secciones", "temporadas"] },
    encargo: { n: "🗓️ Por encargo", d: "Para una fecha o con dedicatoria", on: ["anticipo", "cotizar", "temporadas", "regalo"], rec: ["fotos", "link_producto", "pide_pago"] },
    local: { n: "🍽️ En mi local, con mesas", d: "Piden desde su mesa con un QR", on: ["mesas"], rec: ["point_cobro", "point_imprimir", "opiniones"] }
  };
  const KIT_BASE = ["pedidos", "seguimiento", "ia", "promos", "prueba", "mascota", "stats", "presentaciones", "juntar", "duplicar", "pago_cambio", "por_completar", "estilo_rapido", "juego_espera", "tienda_grupos", "panel5", "catalogo_facil", "kits", "estilo_alta"];
  const KIT_REC = ["cuentas", "destacados", "algo_mas", "envio_claro", "resumen", "regresan", "costos", "opiniones", "regalos", "pide_cancelar"];
  const KIT_PROPIAS = [...new Set(Object.values(KITS).flatMap(k => k.on))];   // las que dependen de cómo vende
  const formas = como => (Array.isArray(como) ? como : []).filter(k => KITS[k]);
  const kitDe = (como, giro) => { const c = formas(como), de = k => [...new Set(c.flatMap(x => KITS[x][k]))], on = de("on");
    if (["flores", "regalos", "postres"].includes(giro) && !on.includes("regalo")) on.push("regalo");
    return { on, rec: [...new Set([...de("rec"), ...KIT_REC])].filter(k => !on.includes(k)) }; };
  // Con qué funciones nace una tienda: { on, off } para preferencias. "ordenado" trae el acomodo nuevo del panel.
  const prefsNacer = (como, giro, { entregas = [], ordenado = true } = {}) => {
    const si = new Set([...KIT_BASE, ...kitDe(como, giro).on, ...(ordenado ? PANEL_NUEVO : ["guia_auto"]), ...(entregas.includes("domicilio") ? ["domicilio"] : []), ...(entregas.includes("mesa") ? ["mesas"] : [])]);
    const claves = FUNCIONES.map(f => f[0]).filter(k => k !== "efectos");
    return { on: claves.filter(k => NACEN_OFF.includes(k) && si.has(k)), off: claves.filter(k => !NACEN_OFF.includes(k) && !si.has(k)) };
  };
  // Prende o apaga varias en unas preferencias, sin tocar lo demás
  const conPrefs = (pref, cambios) => { const on = new Set((pref || {}).on || []), off = new Set((pref || {}).off || []);
    Object.entries(cambios).forEach(([k, v]) => { if (NACEN_OFF.includes(k)) v ? on.add(k) : on.delete(k); else v ? off.delete(k) : off.add(k); });
    return { ...(pref || {}), on: [...on], off: [...off] }; };
  const fOn = (t, k) => funEstado(t, k) === "on";
  // "Mostrar el menú también en inglés" apagado → tiendas.preferencias.solo_es = true: solo español, sin botón ES/EN ni campos en inglés.
  const soloEspanol = t => !!(t && t.preferencias && t.preferencias.solo_es === true);
  // El dueño puede ocultar su dirección y ubicación a los clientes (tiendas.preferencias.ocultar_direccion)
  const dirOculta = t => !!(t && t.preferencias && t.preferencias.ocultar_direccion);

  // Pasos del seguimiento de un pedido. Cada tienda puede apagar pasos intermedios o cambiarles el nombre
  // (tiendas.pedido_config.estados = { preparando: { on: false }, listo: { nombre: "Ya puedes pasar" } }).
  const PASOS_BASE = { domicilio: ["aceptado", "preparando", "en_camino", "entregado"], recoger: ["aceptado", "preparando", "listo", "entregado"], mesa: ["aceptado", "preparando", "listo", "entregado"] };
  const NOMBRE_PASO = { nuevo: "Recibido", aceptado: "Aceptado", preparando: "En preparación", listo: "Listo", en_camino: "En camino", entregado: "Entregado", cancelado: "Cancelado" };
  // Estados que crea la tienda (pedido_config.extras = [{ id: "x_abc", emoji, nombre, texto, on }]); van después de "En preparación".
  const extrasPedido = cfg => (cfg && Array.isArray(cfg.extras) ? cfg.extras : []).filter(x => x && /^x_[a-z0-9]{1,10}$/.test(x.id));
  const extraDe = (cfg, k) => extrasPedido(cfg).find(x => x.id === k);
  const cfgEstado = (cfg, k) => (cfg && cfg.estados && typeof cfg.estados[k] === "object" && cfg.estados[k]) || {};
  const pasoOn = (cfg, k) => k === "entregado" || (k.startsWith("x_") ? !!(extraDe(cfg, k) && extraDe(cfg, k).on !== false) : cfgEstado(cfg, k).on !== false);
  const nombrePaso = (cfg, k, modo) => { if (k.startsWith("x_")) return (extraDe(cfg, k) || {}).nombre || "En proceso"; const n = String(cfgEstado(cfg, k).nombre || "").trim(); return n || (k === "entregado" && modo === "mesa" ? "Servido" : NOMBRE_PASO[k] || k); };
  const emojiPaso = (cfg, k) => k.startsWith("x_") ? ((extraDe(cfg, k) || {}).emoji || "📌") : null;
  // pedido_config.orden = ["aceptado","x_abc","preparando",...] el orden que eligió la tienda; "entregado" siempre va al final.
  const ordenPasos = (cfg, modo) => {
    const b = PASOS_BASE[modo] || PASOS_BASE.recoger, i = b.indexOf("preparando") + 1;
    const def = [...b.slice(0, i), ...extrasPedido(cfg).map(x => x.id), ...b.slice(i)].filter(k => k !== "entregado");
    const o = cfg && Array.isArray(cfg.orden) ? cfg.orden : null;
    const pos = k => { const j = o ? o.indexOf(k) : -1; return j < 0 ? 1000 + def.indexOf(k) : j; };
    return [...(o ? def.slice().sort((x, y) => pos(x) - pos(y)) : def), "entregado"];
  };
  const pasosPedido = (cfg, modo) => ordenPasos(cfg, modo).filter(k => pasoOn(cfg, k));
  // Versión de la plataforma: súbela en cada entrega y anota los cambios en CAMBIOS.md (y aquí lo más visible).
  const VERSION = "2.6.0";
  const NOVEDADES = ["Que tus clientes regresen: destacados al abrir el menú, sugerencias antes de enviar, envío claro y un cupón para su segunda compra", "Monedas y recompensas: tus clientes juntan monedas, avanzan en un camino animado y las cambian por premios o descuento", "Recomienda y gana: cada cliente tiene su código y tú eliges el premio", "Tu tienda como app en la pantalla del cliente, y De dónde llegan: qué QR o link te trae pedidos", "En computadora, tu panel con el menú ordenado a la izquierda: solo ves las secciones del área que estás usando", "Tu panel nuevo, en un solo paso: míralo con tu tienda antes de aceptarlo y regresa cuando quieras", "Funciones en tres grupos con buscador, y Cambiar cómo vendo te dice qué se prende y qué se apaga", "Elige los atajos de tu Inicio, y encuentra Diseño, Mi sitio, Mascota y Efectos juntos en Apariencia", "Catálogo fácil: solo secciones y productos, con lo diario a la vista. Préndelo en Funciones", "La portada por secciones se apaga de una vez, sin borrar tus puertas, y ya te avisa si una no se ve", "Tu cliente puede pedir cancelar su pedido o cambiar su forma de pago desde su link, y tú decides", "Resumen de la semana: visitas, pedidos, cancelados, lo más visto y un consejo al abrir tu panel", "Clientes que regresan: ve quién ya te compró varias veces y mándale un gracias o un cupón", "La mascota comenta en cada sección de tu portada con la frase que tú escribas", "En el celular, los botones de guardar ya no quedan tapados por la barra de abajo"];
  return { VERSION, NOVEDADES, listo, slug, rpc, tema, vitrina, VITRINA_DEF, esc, presDe, presOferta, extraP, colorDe, hoyDe, estadoTemp, dibujoDe, puertasDe, DIBUJOS, mosaico, fondoDe, luzDe, FUENTES: Object.keys(FUENTES), FUNCIONES, NACEN_OFF, REGRESO, PANEL_NUEVO, faltaPanel, KITS, KIT_PROPIAS, formas, kitDe, prefsNacer, conPrefs, noComida, PARTES_MASCOTA, PARTES_EFECTOS, cobro, listoCobro, fOn, prefOn, soloEspanol, funEstado, dirOculta, planGratis, planInfo, LIMITE_GRATIS, PASOS_BASE, NOMBRE_PASO, pasoOn, nombrePaso, emojiPaso, extrasPedido, ordenPasos, pasosPedido };
})();
