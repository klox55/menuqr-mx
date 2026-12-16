/* "Mi sitio": la página web de cada tienda (nosotros.html). La arma el dueño en el panel → Mi sitio,
   con una plantilla de diseño y secciones. Los datos viven en tiendas.historia (migración 19):
   { seccion, plantilla, animaciones, titulo, resumen, anio, portada, bloques: [{ t, ... }] } */
window.SITIO = (() => {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const urlOk = u => typeof u === "string" && /^(https:\/\/|data:image\/)/i.test(u);
  const tx = (o, l) => typeof o === "string" ? o : (o && (o[l] || o.es)) || "";

  /* ---------- Plantillas de diseño ---------- */
  const PLANTILLAS = {
    moderno: { nombre: "Moderno", desc: "Los colores de tu marca, tarjetas redondeadas y fotos grandes", muestra: ["var(--top,#1f5a57)", "#fffaf2", "#f7f1e6"], fuentes: "" },
    elegante: { nombre: "Elegante", desc: "Fondo oscuro, detalles dorados y letras finas", muestra: ["#c9a86a", "#1d1916", "#13100e"], fuentes: "Playfair+Display:wght@500;600;700&family=Montserrat:wght@400;500;600" },
    rustico: { nombre: "Rústico", desc: "Papel kraft, fotos tipo polaroid y letra a mano", muestra: ["#a0522d", "#f8efdd", "#efe2cb"], fuentes: "Bitter:wght@500;600;700&family=Caveat:wght@600;700&family=Lato:wght@400;700" },
    divertido: { nombre: "Divertido", desc: "Colores vivos, formas redondas y rebotes", muestra: ["#ff5fa2", "#ffc23d", "#fff7e6"], fuentes: "Baloo+2:wght@500;600;700;800" },
    minimalista: { nombre: "Minimalista", desc: "Blanco, negro y mucho aire", muestra: ["#111", "#fafafa", "#fff"], fuentes: "DM+Sans:wght@400;500;700" }
  };
  const plantillaDe = H => PLANTILLAS[H && H.plantilla] ? H.plantilla : "moderno";
  // Estructuras: cambian el acomodo de la página (no solo colores). Se combinan con cualquier plantilla.
  const ESTRUCTURAS = {
    clasica: { nombre: "Clásica", desc: "Portada grande y secciones una tras otra" },
    revista: { nombre: "Revista", desc: "Como revista de comida: portada partida y secciones numeradas" },
    capitulos: { nombre: "Capítulos", desc: "Tu historia contada por capítulos, con índice y barra de avance" },
    mosaico: { nombre: "Mosaico", desc: "Todo en tarjetas tipo bento, ideal para lucir tus productos" },
    lateral: { nombre: "Menú lateral", desc: "Barra fija con tu logo e índice y el contenido a un lado" }
  };
  const estructuraDe = H => ESTRUCTURAS[H && H.estructura] ? H.estructura : "clasica";

  /* ---------- Secciones ---------- */
  // [nombre, sugerencia para llenarla]
  const SECCIONES = {
    hero: ["🌟 Portada con botón", "Una frase corta que diga qué te hace especial, por ejemplo: «El café de especialidad de la colonia». Usa tu mejor foto, horizontal y con buena luz."],
    nosotros: ["👋 Quiénes somos", "Cuenta en 3 o 4 renglones quiénes son, desde cuándo y qué los mueve. Escribe como le hablarías a un cliente."],
    populares: ["🔥 Lo más pedido", "Se llena solo con lo que más te piden en el menú. También puedes elegir tú los productos."],
    galeria: ["🎞️ Galería de fotos", "De 4 a 9 fotos: tus platillos, el local y momentos con clientes. Las fotos con luz natural se ven mejor."],
    linea: ["📅 Línea del tiempo", "De 3 a 5 momentos clave: cuando abrieron, un logro, un cambio importante y cómo están hoy."],
    equipo: ["👥 Equipo", "Nombre, qué hace y una foto sonriendo. A los clientes les encanta saber quién los atiende."],
    resenas: ["⭐ Reseñas", "Copia lo que te dicen tus clientes en redes o en persona. Pídeles permiso y usa solo su nombre de pila."],
    video: ["🎬 Video", "Pega el enlace de YouTube o Vimeo: cómo preparan algo, un recorrido por el local…"],
    faq: ["❓ Preguntas frecuentes", "Las preguntas que más te hacen por WhatsApp: entregas, formas de pago, pedidos grandes, horarios."],
    horario: ["🕒 Horario y ubicación", "Se llena solo con tu horario, dirección y mapa de Mi tienda."],
    redes: ["📲 Redes sociales", "Se llena solo con tus redes y tu WhatsApp de Mi tienda."],
    hechos: ["☕ De qué está hecho", "Muestra la animación de capas que armas en Mascota → ¿De qué está hecho?"],
    texto: ["📝 Texto libre", "Para lo que quieras contar: eventos, pedidos especiales, temporada…"],
    foto: ["🖼️ Foto grande", "Una foto que se luzca: tu local, tu equipo o tu producto estrella."],
    cita: ["💬 Frase destacada", "Una frase que los represente, de ustedes o de un cliente."],
    html: ["🧩 Código HTML", "Para casos especiales: pega código HTML (un widget de reservas, un formulario, un diseño tuyo). Se muestra en una caja aislada del resto de tu página, así no puede tocar tu cuenta ni tus datos."]
  };
  // El súper admin puede apagar las secciones de código en una tienda o en todas
  const htmlOn = T => !(T && T.funciones && T.funciones.sitio_html === false);
  // Documento aislado para una sección de código: sin acceso a la página (sandbox sin same-origin); solo avisa su alto
  const docHTML = codigo => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base target="_blank">
<style>html,body{margin:0}body{font-family:system-ui,sans-serif;overflow-wrap:anywhere}img,video,iframe{max-width:100%}</style></head><body>${String(codigo || "").slice(0, 20000)}
<script>(function(){var u=0,f=function(){var h=Math.ceil(document.documentElement.scrollHeight);if(h!==u){u=h;parent.postMessage({tipo:"sitio-html-alto",h:h},"*")}};addEventListener("load",f);if(window.ResizeObserver)new ResizeObserver(f).observe(document.documentElement);setTimeout(f,60);setTimeout(f,800)})()<\/script></body></html>`;
  const nuevaSeccion = t => {
    const b = { t };
    if (t === "hero") Object.assign(b, { titulo: "", texto: "", foto: "", boton: "menu", boton_txt: "" });
    if (t === "nosotros") Object.assign(b, { titulo: "Quiénes somos", texto: "", foto: "" });
    if (t === "populares") Object.assign(b, { titulo: "Lo más pedido", modo: "auto", cantidad: 6, pids: [] });
    if (t === "galeria") b.fotos = [""];
    if (t === "linea") b.items = [{ anio: "", texto: "" }];
    if (t === "equipo") b.personas = [{ nombre: "", rol: "", foto: "" }];
    if (t === "resenas") Object.assign(b, { titulo: "Lo que dicen nuestros clientes", items: [{ nombre: "", texto: "", estrellas: 5 }] });
    if (t === "faq") Object.assign(b, { titulo: "Preguntas frecuentes", items: [{ p: "", r: "" }] });
    if (t === "horario") b.titulo = "Visítanos";
    if (t === "redes") b.titulo = "Síguenos";
    if (t === "html") Object.assign(b, { titulo: "", codigo: "" });
    return b;
  };

  /* ---------- Giros: textos de ejemplo para armar el sitio en un toque ---------- */
  const GIROS = {
    cafe: { estructura: "capitulos", n: "☕ Cafetería", plantilla: "rustico", lema: "Café de verdad, hecho con calma", sobre: (n, a) => `${a ? `Desde ${a}, en` : "En"} ${n} creemos que una buena taza puede cambiarte el día. Elegimos granos de calidad, los preparamos con cuidado y te recibimos como en casa.`, cita: "La vida es muy corta para tomar mal café.", hoy: "Seguimos sirviendo cada taza como la primera." },
    hamburguesas: { estructura: "mosaico", n: "🍔 Hamburguesas", plantilla: "divertido", lema: "Hamburguesas jugosas, hechas al momento", sobre: (n, a) => `${n} nació${a ? ` en ${a}` : ""} con una idea sencilla: hacer la hamburguesa que a nosotros nos gustaría comer. Carne a la parrilla, pan suave y mucho sabor.`, cita: "Cada hamburguesa se arma al momento, como debe ser.", hoy: "Hoy seguimos encendiendo la parrilla para ti." },
    pizzeria: { estructura: "mosaico", n: "🍕 Pizzería", plantilla: "moderno", lema: "Pizza recién horneada, como en casa", sobre: (n, a) => `En ${n} amasamos todos los días${a ? ` desde ${a}` : ""}. Masa reposada, salsa de la casa y los ingredientes que te gustan, directo del horno a tu mesa.`, cita: "La masa reposa, el horno se calienta y la magia sucede.", hoy: "Hoy seguimos horneando con la misma receta." },
    taqueria: { estructura: "clasica", n: "🌮 Taquería", plantilla: "divertido", lema: "Tacos con sabor de barrio", sobre: (n, a) => `${n} es${a ? `, desde ${a},` : ""} el lugar para echarse unos buenos tacos. Tortillas calientitas, salsas de la casa y la carne como te gusta.`, cita: "Unos tacos bien servidos arreglan cualquier día.", hoy: "Hoy seguimos con el trompo encendido." },
    panaderia: { estructura: "revista", n: "🥐 Panadería y postres", plantilla: "elegante", lema: "Pan y postres hechos a mano cada día", sobre: (n, a) => `En ${n} horneamos${a ? ` desde ${a}` : ""} con recetas de familia y mucha paciencia. Todo se hace a mano y en pequeñas cantidades para que llegue fresco a ti.`, cita: "Hecho a mano, horneado con cariño.", hoy: "Hoy el horno sigue encendido desde temprano." },
    restaurante: { estructura: "revista", n: "🍽️ Restaurante", plantilla: "elegante", lema: "Comida casera con sazón de verdad", sobre: (n, a) => `${n} abrió sus puertas${a ? ` en ${a}` : ""} para compartir la comida que nos gusta: recetas con sazón, ingredientes frescos y un lugar donde te sientas a gusto.`, cita: "Aquí se come como en casa.", hoy: "Hoy seguimos cocinando cada platillo al momento." },
    bebidas: { estructura: "mosaico", n: "🥤 Bebidas, jugos o bar", plantilla: "divertido", lema: "Bebidas preparadas al momento", sobre: (n, a) => `En ${n} preparamos${a ? ` desde ${a}` : ""} cada bebida al momento, con fruta fresca y mucha creatividad. Ven por tu favorita o descubre una nueva.`, cita: "Una bebida bien hecha alegra el día.", hoy: "Hoy seguimos inventando nuevas combinaciones." },
    otro: { estructura: "clasica", n: "🏪 Otro negocio", plantilla: "moderno", lema: "Hecho con cariño para ti", sobre: (n, a) => `${n}${a ? ` abrió en ${a} y` : ""} está hecho por personas que aman lo que hacen. Te atendemos con gusto y cuidamos cada detalle.`, cita: "Gracias por ser parte de nuestra historia.", hoy: "Hoy seguimos creciendo gracias a ti." }
  };
  const giroDeTipo = tipo => ({ cafe: "cafe", hamburguesa: "hamburguesas", pizza: "pizzeria", taco: "taqueria" })[tipo] || "otro";

  // Arma un sitio de ejemplo con los datos de la tienda. productos: [{ id, nombre, precio, foto, disponible }]
  function ejemplo(giro, T, productos){
    const g = GIROS[giro] || GIROS.otro, H = T.historia || {}, n = T.nombre || "Nuestro negocio";
    const anio = /^\d{4}$/.test(String(H.anio || "")) ? String(H.anio) : "";
    const fotos = (productos || []).filter(p => urlOk(p.foto) && p.disponible !== false).map(p => p.foto);
    const portada = urlOk(H.portada) ? H.portada : fotos[0] || "";
    const B = [];
    B.push({ t: "hero", titulo: n, texto: tx(T.lema, "es") || g.lema, foto: portada, boton: "menu", boton_txt: "Ver el menú" });
    B.push({ t: "nosotros", titulo: "Quiénes somos", texto: (H.resumen && String(H.resumen).trim()) || g.sobre(n, anio), foto: fotos[1] || fotos[0] || "" });
    B.push({ t: "populares", titulo: "Lo más pedido", modo: "auto", cantidad: 6, pids: [] });
    if (fotos.length >= 3) B.push({ t: "galeria", titulo: "Así se ve lo nuestro", fotos: fotos.slice(0, 9) });
    if (anio) B.push({ t: "linea", titulo: "Nuestra historia", items: [{ anio, texto: `Abrimos ${n}.` }, { anio: "Hoy", texto: g.hoy }] });
    if (H.hechos && Array.isArray(H.hechos.productos) && H.hechos.productos.length) B.push({ t: "hechos", titulo: "" });
    B.push({ t: "cita", texto: g.cita, autor: n });
    const ent = Array.isArray(T.entregas) && T.entregas.length ? T.entregas : [], pago = (T.pago && Array.isArray(T.pago.metodos) && T.pago.metodos.length) ? T.pago.metodos : [];
    const faq = [];
    if (ent.length) faq.push({ p: "¿Cómo puedo recibir mi pedido?", r: "Puedes pedir " + ent.map(e => ({ domicilio: "a domicilio", recoger: "para recoger", mesa: "en tu mesa" })[e] || e).join(", ").replace(/, ([^,]*)$/, " o $1") + ". Haz tu pedido desde nuestro menú." });
    if (pago.length) faq.push({ p: "¿Qué formas de pago aceptan?", r: "Aceptamos " + pago.map(x => ({ efectivo: "efectivo", transferencia: "transferencia", tarjeta: "tarjeta", link: "pago con link" })[x] || x).join(", ").replace(/, ([^,]*)$/, " y $1") + "." });
    faq.push({ p: "¿Puedo hacer un pedido grande o para un evento?", r: "¡Claro! Escríbenos por WhatsApp con unos días de anticipación y lo preparamos para ti." });
    B.push({ t: "faq", titulo: "Preguntas frecuentes", items: faq });
    B.push({ t: "horario", titulo: "Visítanos" });
    B.push({ t: "redes", titulo: "Síguenos" });
    return { plantilla: g.plantilla, estructura: g.estructura || "clasica", bloques: B };
  }

  /* ---------- Estilos ---------- */
  const CSS = `
.sitio{--s-bg:var(--bg,#f7f1e6);--s-ink:var(--ink,#2b2118);--s-tit:var(--cafe,#5a3a26);--s-mute:var(--mute,#7a6a5c);--s-acc:var(--top,#1f5a57);--s-acc-ink:#fff;--s-acc2:var(--mango,#b98a5e);--s-card:var(--papel,#fffaf2);--s-alt:var(--soft,#f1e8d9);--s-line:var(--line,#eadfcd);--s-r:22px;--s-ftit:var(--f-tit,Lora),Georgia,serif;--s-ftxt:var(--f-txt,Figtree),system-ui,sans-serif;--s-sombra:0 12px 34px rgba(73,48,28,.13);
  background:var(--s-bg);color:var(--s-ink);font:17px/1.65 var(--s-ftxt);min-height:100vh;overflow-x:clip}
.sitio *{box-sizing:border-box;min-width:0}
.sitio img{display:block;max-width:100%}
.sitio h1,.sitio h2,.sitio h3{font-family:var(--s-ftit);color:var(--s-tit);line-height:1.15;margin:0;text-wrap:balance;font-weight:700}
.sitio a{color:inherit}
.s-cont{max-width:1080px;margin:0 auto;padding:0 max(5vw,18px)}
.s-nav{position:sticky;top:0;z-index:20;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px max(5vw,18px);background:color-mix(in srgb,var(--s-bg) 86%,transparent);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-bottom:1px solid color-mix(in srgb,var(--s-line) 60%,transparent)}
.s-marca{display:flex;align-items:center;gap:10px;text-decoration:none;font:700 17px/1.2 var(--s-ftit);color:var(--s-tit)}
.s-marca img{width:34px;height:34px;border-radius:10px;object-fit:cover}
.s-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;border-radius:calc(var(--s-r) * .6 + 4px);background:var(--s-acc);color:var(--s-acc-ink)!important;text-decoration:none;font:700 16px/1.2 var(--s-ftxt);padding:10px 22px;border:0;cursor:pointer;transition:transform .2s ease,box-shadow .2s ease}
.s-btn:hover{transform:translateY(-2px);box-shadow:0 10px 22px rgba(0,0,0,.18)}
.s-btn.sec{background:transparent;color:var(--s-tit)!important;border:1.5px solid var(--s-line)}
.s-nav .s-btn{min-height:40px;padding:6px 16px;font-size:14px}
.s-hero{position:relative;min-height:min(88vh,760px);display:flex;align-items:flex-end;overflow:hidden;color:#fff;isolation:isolate}
.s-hero-bg{position:absolute;inset:0;background:linear-gradient(135deg,var(--s-acc),var(--s-acc2)) center/cover no-repeat;z-index:-2}
.s-hero-velo{position:absolute;inset:0;z-index:-1;background:linear-gradient(to top,rgba(0,0,0,.68),rgba(0,0,0,.12) 62%,rgba(0,0,0,.05))}
.s-hero .s-in{position:relative;width:100%;max-width:1080px;margin:0 auto;padding:40px max(5vw,18px) 64px;display:grid;gap:14px}
.s-ceja{font:700 13px/1 var(--s-ftxt);letter-spacing:.14em;text-transform:uppercase;opacity:.92}
.s-hero h1{color:#fff;font-size:clamp(38px,9vw,78px);max-width:16ch}
.s-hero h1 .w{display:inline-block}
.s-hero p{font-size:clamp(18px,4.2vw,22px);max-width:40ch;margin:0;opacity:.95}
.s-desde{justify-self:start;background:rgba(255,255,255,.2);backdrop-filter:blur(6px);border:1px solid rgba(255,255,255,.35);border-radius:99px;padding:4px 12px;font-size:14px;font-weight:700}
.s-hero-acc{display:flex;gap:10px;flex-wrap:wrap;margin-top:6px}
.s-hero .s-btn.sec{color:#fff!important;border-color:rgba(255,255,255,.6)}
.s-hero-msc{position:absolute;right:max(5vw,18px);bottom:26px;z-index:2}
.s-hero-msc .msc-btn{--msc-tam:92px}
.s-baja{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);font-size:22px;opacity:.85;animation:sBaja 1.8s ease-in-out infinite}
@keyframes sBaja{0%,100%{transform:translate(-50%,0)}50%{transform:translate(-50%,8px)}}
.s-sec{padding:clamp(56px,9vw,104px) 0}
.s-sec.s-alt{background:var(--s-alt)}
.s-sec h2{font-size:clamp(28px,6vw,44px);margin-bottom:18px}
.s-ojo{display:block;font:700 13px/1 var(--s-ftxt);letter-spacing:.14em;text-transform:uppercase;color:var(--s-acc);margin-bottom:10px}
.s-txt{white-space:pre-line;margin:0;font-size:clamp(17px,2.3vw,19px)}
.s-dos{display:grid;gap:clamp(24px,5vw,56px);align-items:center}
@media(min-width:820px){.s-dos{grid-template-columns:1.05fr .95fr}.s-dos.inv>:first-child{order:2}}
.zm{overflow:hidden;border-radius:var(--s-r);box-shadow:var(--s-sombra)}
.zm img{width:100%;height:100%;object-fit:cover;transform:scale(1.1);transition:transform 1.6s cubic-bezier(.2,.7,.2,1)}
.vis .zm img,.zm.vis img{transform:scale(1)}
.zm:hover img{transform:scale(1.04)}
.s-foto-g img{aspect-ratio:4/3}
.s-gal{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}
@media(min-width:700px){.s-gal{grid-template-columns:repeat(3,1fr);gap:14px}}
.s-gal button{all:unset;cursor:zoom-in;display:block}
.s-gal .zm{aspect-ratio:1}
.s-gal button:nth-child(5n+1) .zm{aspect-ratio:auto;height:100%}
.s-prods{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(46%,220px),1fr));gap:14px}
.s-prod{background:var(--s-card);border-radius:var(--s-r);overflow:hidden;box-shadow:var(--s-sombra);text-decoration:none;display:flex;flex-direction:column;transition:transform .25s ease}
.s-prod:hover{transform:translateY(-4px)}
.s-prod .zm{border-radius:0;box-shadow:none;aspect-ratio:1}
.s-prod .sin-f{aspect-ratio:1;display:grid;place-items:center;font-size:46px;background:var(--s-alt)}
.s-prod div{padding:12px 14px 14px;display:grid;gap:2px}
.s-prod b{font:700 16px/1.25 var(--s-ftxt);color:var(--s-tit)}
.s-prod span{color:var(--s-acc);font-weight:700}
.s-linea{list-style:none;margin:0;padding:0 0 0 26px;border-left:3px solid var(--s-line);display:grid;gap:26px}
.s-linea li{position:relative;display:grid;gap:4px}
.s-linea li:before{content:"";position:absolute;left:-36px;top:7px;width:17px;height:17px;border-radius:50%;background:var(--s-acc);box-shadow:0 0 0 5px var(--s-bg)}
.s-alt .s-linea li:before{box-shadow:0 0 0 5px var(--s-alt)}
.s-linea b{font:700 22px/1.2 var(--s-ftit);color:var(--s-acc)}
.s-eq{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:22px;text-align:center}
.s-eq .zm,.s-eq .sin-f{width:132px;height:132px;border-radius:50%;margin:0 auto 10px}
.s-eq .sin-f{display:grid;place-items:center;background:var(--s-card);font:700 44px var(--s-ftit);color:var(--s-tit);box-shadow:var(--s-sombra)}
.s-eq b{display:block;font-size:18px}.s-eq small{color:var(--s-mute)}
.s-res{display:grid;gap:16px}
@media(min-width:760px){.s-res{grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}}
.s-res figure{margin:0;background:var(--s-card);border-radius:var(--s-r);padding:22px;box-shadow:var(--s-sombra);display:grid;gap:10px}
.s-res .est{color:#f5a623;letter-spacing:2px;font-size:18px}
.s-res blockquote{margin:0;font-size:17px}
.s-res figcaption{font-weight:700;color:var(--s-tit)}
.s-vid{position:relative;aspect-ratio:16/9;border-radius:var(--s-r);overflow:hidden;background:#000;box-shadow:var(--s-sombra)}
.s-vid iframe,.s-vid video{position:absolute;inset:0;width:100%;height:100%;border:0}
.s-faq{display:grid;gap:10px;max-width:760px}
.s-faq details{background:var(--s-card);border-radius:calc(var(--s-r) * .7);border:1px solid var(--s-line);padding:0 18px}
.s-faq summary{cursor:pointer;list-style:none;font-weight:700;padding:16px 28px 16px 0;position:relative;color:var(--s-tit)}
.s-faq summary::-webkit-details-marker{display:none}
.s-faq summary:after{content:"+";position:absolute;right:0;top:12px;font-size:24px;transition:transform .25s}
.s-faq details[open] summary:after{transform:rotate(45deg)}
.s-faq p{margin:0 0 16px;white-space:pre-line}
.s-cita{max-width:820px;margin:0 auto;text-align:center}
.s-cita p{font:600 clamp(24px,5vw,38px)/1.3 var(--s-ftit);color:var(--s-tit);margin:0}
.s-cita cite{display:block;margin-top:14px;color:var(--s-mute);font-style:normal;font-weight:600}
.s-hor{display:grid;gap:20px}
@media(min-width:820px){.s-hor{grid-template-columns:.8fr 1.2fr;align-items:start}}
.s-hor .mapa{aspect-ratio:16/11;border-radius:var(--s-r);overflow:hidden;border:1px solid var(--s-line);box-shadow:var(--s-sombra)}
.s-hor iframe{width:100%;height:100%;border:0}
.s-hor .datos{display:grid;gap:12px;align-content:start}
.s-hor .datos p{margin:0}
.s-redes{display:flex;flex-wrap:wrap;gap:10px}
.s-redes a{display:inline-flex;align-items:center;gap:8px;border-radius:99px;padding:10px 18px;background:var(--s-card);border:1.5px solid var(--s-line);color:var(--s-tit);font-weight:700;text-decoration:none;min-height:46px;transition:transform .2s}
.s-redes a:hover{transform:translateY(-2px)}
.s-pie{padding:40px 0 120px;text-align:center;color:var(--s-mute);font-size:14px;border-top:1px solid var(--s-line)}
.s-flota{position:fixed;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:30;box-shadow:0 10px 28px rgba(0,0,0,.28);width:min(420px,calc(100% - 28px))}
@media(min-width:900px){.s-flota{display:none}}
.s-lupa{position:fixed;inset:0;z-index:80;background:rgba(0,0,0,.86);display:grid;place-items:center;padding:20px;cursor:zoom-out;animation:sFade .2s}
.s-lupa img{max-height:88vh;border-radius:12px}
@keyframes sFade{from{opacity:0}}
.b-hechos-c .hz{max-width:560px}
.s-html{display:block;width:100%;height:160px;border:0;background:transparent;color-scheme:normal}
/* Animaciones de entrada (al bajar) */
.sitio.anim .rv{opacity:0;transform:translateY(30px);transition:opacity .8s ease,transform .8s cubic-bezier(.2,.7,.2,1)}
.sitio.anim .rv.vis{opacity:1;transform:none}
.sitio.anim .rv .it{opacity:0;transform:translateY(18px);transition:opacity .6s ease calc(var(--i,0) * 80ms + .15s),transform .6s ease calc(var(--i,0) * 80ms + .15s)}
.sitio.anim .rv.vis .it{opacity:1;transform:none}
.sitio.anim .s-hero-bg{animation:sKb 16s ease-out both}
@keyframes sKb{from{transform:scale(1.18)}to{transform:scale(1)}}
.sitio.anim .s-hero .w,.sitio.anim .s-hero .ent{opacity:0;transform:translateY(.5em);animation:sSube .8s cubic-bezier(.2,.7,.2,1) forwards;animation-delay:calc(var(--i,0) * 90ms + .2s)}
@keyframes sSube{to{opacity:1;transform:none}}
/* ----- Elegante ----- */
.tpl-elegante{--s-bg:#13100e;--s-ink:#efe6d6;--s-tit:#f6eddc;--s-mute:#b5a690;--s-acc:#c9a86a;--s-acc-ink:#1a140e;--s-acc2:#7a5c34;--s-card:#1d1916;--s-alt:#191512;--s-line:#3a3129;--s-r:6px;--s-ftit:"Playfair Display",Georgia,serif;--s-ftxt:Montserrat,system-ui,sans-serif;--s-sombra:0 14px 40px rgba(0,0,0,.45);font-size:16px}
.tpl-elegante .s-sec h2{font-weight:500;letter-spacing:.01em}
.tpl-elegante .s-ojo{letter-spacing:.3em;font-weight:600}
.tpl-elegante .s-sec h2:after{content:"";display:block;width:56px;height:1px;background:var(--s-acc);margin-top:16px}
.tpl-elegante .s-cita h2:after,.tpl-elegante .s-cita p:after{display:none}
.tpl-elegante .s-hero-velo{background:linear-gradient(to top,rgba(10,8,6,.9),rgba(10,8,6,.25) 70%)}
.tpl-elegante .s-btn{text-transform:uppercase;letter-spacing:.12em;font-size:13px;font-weight:600}
.tpl-elegante.anim .rv{transform:none;transition:opacity 1.3s ease}
.tpl-elegante.anim .rv h2{letter-spacing:.12em;transition:letter-spacing 1.4s ease}
.tpl-elegante.anim .rv.vis h2{letter-spacing:.01em}
.tpl-elegante .s-res .est{color:var(--s-acc)}
/* ----- Rústico ----- */
.tpl-rustico{--s-bg:#efe2cb;--s-ink:#3b2a1a;--s-tit:#4a2f1a;--s-mute:#7c6247;--s-acc:#a0522d;--s-acc2:#6b4423;--s-card:#f8efdd;--s-alt:#e6d5b8;--s-line:#d2bb98;--s-r:6px;--s-ftit:Bitter,Georgia,serif;--s-ftxt:Lato,system-ui,sans-serif;--s-sombra:0 8px 22px rgba(74,47,26,.2);
  background-image:radial-gradient(rgba(120,80,40,.07) 1px,transparent 1px),radial-gradient(rgba(120,80,40,.05) 1px,transparent 1px);background-size:22px 22px,13px 13px;background-position:0 0,7px 9px}
.tpl-rustico .s-ojo{font:700 26px/1 Caveat,cursive;letter-spacing:0;text-transform:none;color:var(--s-acc)}
.tpl-rustico .zm{border:10px solid #fffdf7;border-bottom-width:34px;border-radius:2px;transform:rotate(-1.6deg)}
.tpl-rustico .s-dos.inv .zm,.tpl-rustico .s-gal button:nth-child(even) .zm{transform:rotate(1.8deg)}
.tpl-rustico .s-prod .zm,.tpl-rustico .s-eq .zm{border-width:6px;transform:none}
.tpl-rustico .s-sec.s-alt{background:rgba(160,82,45,.08)}
.tpl-rustico .s-cita p{font-family:Caveat,cursive;font-size:clamp(34px,7vw,54px)}
.tpl-rustico.anim .rv{transform:translateX(-36px) rotate(-1deg)}
.tpl-rustico.anim .rv.s-alt{transform:translateX(36px) rotate(1deg)}
.tpl-rustico.anim .rv.vis{transform:none}
/* ----- Divertido ----- */
.tpl-divertido{--s-bg:#fff7e6;--s-ink:#2a1b3d;--s-tit:#2a1b3d;--s-mute:#6d5a80;--s-acc:#ff5fa2;--s-acc2:#ffc23d;--s-card:#fff;--s-alt:#ffeccc;--s-line:#f3dcb4;--s-r:28px;--s-ftit:"Baloo 2",system-ui,sans-serif;--s-ftxt:"Baloo 2",system-ui,sans-serif;--s-sombra:0 10px 0 rgba(42,27,61,.08),0 14px 30px rgba(42,27,61,.1)}
.tpl-divertido .s-sec h2{font-weight:800;display:inline-block;background:linear-gradient(transparent 62%,color-mix(in srgb,var(--s-acc2) 70%,transparent) 62%)}
.tpl-divertido .s-ojo{color:var(--s-acc);font-weight:800}
.tpl-divertido .s-hero-velo{background:linear-gradient(to top,rgba(42,27,61,.72),rgba(255,95,162,.15) 70%)}
.tpl-divertido .s-hero:after,.tpl-divertido .s-hero:before{content:"";position:absolute;border-radius:50%;z-index:-1;opacity:.55;animation:sBlob 9s ease-in-out infinite alternate}
.tpl-divertido .s-hero:before{width:240px;height:240px;background:var(--s-acc2);top:-60px;right:-50px}
.tpl-divertido .s-hero:after{width:170px;height:170px;background:var(--s-acc);bottom:18%;left:-60px;animation-delay:-3s}
@keyframes sBlob{to{transform:translate(30px,40px) scale(1.15)}}
.tpl-divertido .s-btn{border-radius:99px;font-weight:800;box-shadow:0 5px 0 rgba(0,0,0,.18)}
.tpl-divertido .s-prod:nth-child(odd){transform:rotate(-1deg)}.tpl-divertido .s-prod:nth-child(even){transform:rotate(1deg)}
.tpl-divertido .s-prod:hover{transform:rotate(0) scale(1.03)}
.tpl-divertido.anim .rv{transform:scale(.86) translateY(24px);transition:opacity .5s ease,transform .7s cubic-bezier(.3,1.6,.5,1)}
.tpl-divertido.anim .rv .it{transform:scale(.6);transition:opacity .4s ease calc(var(--i,0) * 90ms + .1s),transform .6s cubic-bezier(.3,1.7,.5,1) calc(var(--i,0) * 90ms + .1s)}
.tpl-divertido.anim .rv.vis,.tpl-divertido.anim .rv.vis .it{transform:none}
/* ----- Minimalista ----- */
.tpl-minimalista{--s-bg:#fff;--s-ink:#141414;--s-tit:#0a0a0a;--s-mute:#6b6b6b;--s-acc:#111;--s-acc-ink:#fff;--s-acc2:#555;--s-card:#fafafa;--s-alt:#f5f5f4;--s-line:#e7e7e5;--s-r:0px;--s-ftit:"DM Sans",system-ui,sans-serif;--s-ftxt:"DM Sans",system-ui,sans-serif;--s-sombra:none}
.tpl-minimalista .s-sec{padding:clamp(70px,11vw,140px) 0}
.tpl-minimalista .s-sec h2{font-weight:500;letter-spacing:-.02em}
.tpl-minimalista .s-hero h1{font-weight:500;letter-spacing:-.03em}
.tpl-minimalista .s-hero-velo{background:linear-gradient(to top,rgba(0,0,0,.55),rgba(0,0,0,0) 70%)}
.tpl-minimalista .s-prod,.tpl-minimalista .s-res figure{border:1px solid var(--s-line)}
.tpl-minimalista.anim .rv{transform:translateY(12px);transition:opacity 1.1s ease,transform 1.1s ease}
.tpl-minimalista.anim .s-hero-bg{animation:none}
/* ===== Estructuras (acomodo de la página) ===== */
.sitio section[id]{scroll-margin-top:72px}
/* Revista */
.est-revista .s-hero-ed{padding:clamp(28px,6vw,72px) 0 clamp(28px,5vw,56px);border-bottom:1px solid var(--s-line)}
.s-hed{display:grid;gap:clamp(22px,4vw,48px);align-items:center}
@media(min-width:820px){.s-hed{grid-template-columns:1.1fr .9fr}}
.s-hed-txt{display:grid;gap:16px;align-content:center}
.s-hed-txt .s-ceja{color:var(--s-acc)}
.sitio .s-hed-txt h1{font-size:clamp(44px,10vw,96px);line-height:.98;letter-spacing:-.02em}
.s-hed-txt p{font-size:clamp(18px,3.6vw,22px);color:var(--s-mute);margin:0;max-width:36ch}
.s-hed-txt .s-desde{background:var(--s-alt);border-color:var(--s-line);color:var(--s-tit)}
.s-hed-foto{aspect-ratio:4/5;background:linear-gradient(135deg,var(--s-acc),var(--s-acc2))}
@media(max-width:819px){.s-hed-foto{aspect-ratio:4/3}}
.s-hed .s-hero-msc,.bt-cta .s-hero-msc{position:static}
.est-revista .s-sec{padding:clamp(44px,7vw,88px) 0;border-bottom:1px solid var(--s-line);background:none}
.s-ed{display:grid;gap:14px}
.s-ed-l{display:flex;align-items:baseline;gap:12px}
@media(min-width:820px){.s-ed{grid-template-columns:190px 1fr;gap:40px}.s-ed-l{position:sticky;top:84px;align-self:start;flex-direction:column;gap:8px}}
.s-num{font:700 clamp(42px,7vw,78px)/1 var(--s-ftit);color:transparent;-webkit-text-stroke:1.5px var(--s-acc)}
.s-ed-tag{font:700 12px/1.3 var(--s-ftxt);letter-spacing:.16em;text-transform:uppercase;color:var(--s-mute)}
.est-revista .s-ojo,.est-capitulos .s-ojo{display:none}
/* Capítulos */
.s-prog{position:fixed;left:0;top:0;height:3px;width:100%;z-index:40;pointer-events:none}
.s-prog i{display:block;height:100%;background:var(--s-acc);transform-origin:0 50%;transform:scaleX(var(--p,0))}
.est-capitulos .s-cap{min-height:86vh;display:flex;align-items:center}
.est-capitulos .s-cap>.s-cont{width:100%}
.s-capn{display:flex;align-items:center;gap:10px;font:700 13px/1 var(--s-ftxt);letter-spacing:.2em;text-transform:uppercase;color:var(--s-acc);margin-bottom:18px}
.s-capn:before{content:"";width:34px;height:2px;background:currentColor}
.est-capitulos .s-sec h2{font-size:clamp(32px,7vw,58px)}
.est-capitulos .s-hero{align-items:center;text-align:center;min-height:100vh}
.est-capitulos .s-hero .s-in{justify-items:center}
.est-capitulos .s-hero h1{max-width:18ch}
.est-capitulos .s-hero .s-desde{justify-self:center}
.s-indice{display:none}
@media(min-width:1000px){.s-indice{display:grid;position:fixed;right:20px;top:50%;transform:translateY(-50%);z-index:25;gap:8px}
  .s-indice a{display:flex;align-items:center;justify-content:flex-end;gap:10px;text-decoration:none;font:600 12px/1 var(--s-ftxt);color:var(--s-tit)}
  .s-indice a span{opacity:0;transform:translateX(6px);transition:.25s;background:var(--s-card);padding:5px 9px;border-radius:6px;box-shadow:var(--s-sombra)}
  .s-indice a:hover span,.s-indice a.act span{opacity:1;transform:none}
  .s-indice a:after{content:"";width:10px;height:10px;border-radius:50%;border:2px solid var(--s-acc);transition:.25s}
  .s-indice a.act:after{background:var(--s-acc);transform:scale(1.25)}
  .est-capitulos .s-cap .s-cont{padding-right:max(5vw,110px)}}
/* Mosaico */
.est-mosaico{--s-gap:clamp(10px,1.6vw,16px)}
.s-bhero{display:grid;gap:var(--s-gap);padding-top:var(--s-gap)}
@media(min-width:760px){.s-bhero{grid-template-columns:1.3fr 1fr}.bt-tit{grid-row:span 2}}
.bt{border-radius:var(--s-r);padding:clamp(22px,4vw,40px);background:var(--s-card);box-shadow:var(--s-sombra);position:relative;overflow:hidden}
.bt-tit{background:var(--s-acc);color:var(--s-acc-ink);display:grid;align-content:end;gap:14px;min-height:clamp(300px,50vw,520px)}
.sitio .bt-tit h1{color:inherit;font-size:clamp(40px,8vw,84px);line-height:1}
.bt-tit p{margin:0;font-size:clamp(17px,2.6vw,21px);opacity:.92}
.bt-foto{padding:0;min-height:230px;background:linear-gradient(135deg,var(--s-acc2),var(--s-acc)) center/cover no-repeat}
.bt-cta{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;background:var(--s-alt)}
.bt-cta b{font:700 clamp(20px,3vw,26px)/1.2 var(--s-ftit);color:var(--s-tit)}
.bt-cta div{display:grid;gap:10px}
.s-bento{display:grid;gap:var(--s-gap);padding-top:var(--s-gap)}
@media(min-width:760px){.s-bento{grid-template-columns:1fr 1fr}.s-bento .s-ancho{grid-column:1/-1}}
.est-mosaico .s-tile{padding:clamp(22px,4vw,40px);background:var(--s-card);border-radius:var(--s-r);box-shadow:var(--s-sombra);overflow:hidden}
.est-mosaico .s-tile:nth-child(3n+2){background:var(--s-alt)}
.est-mosaico .s-tile h2{font-size:clamp(24px,4.6vw,36px)}
.est-mosaico .s-cita p{font-size:clamp(22px,3.6vw,30px)}
.est-mosaico .s-pie{margin-top:var(--s-gap)}
.tpl-rustico.est-mosaico .bt-tit,.tpl-elegante.est-mosaico .bt-tit{color:var(--s-acc-ink)}
/* Menú lateral */
.s-lado{padding:20px max(5vw,18px);display:grid;gap:10px;background:var(--s-alt);border-bottom:1px solid var(--s-line)}
.s-lado .s-marca{font-size:22px}
.s-lado .s-marca img{width:56px;height:56px;border-radius:16px}
.s-lado p{margin:0;color:var(--s-mute);font-size:15px}
.s-lado nav,.s-lado-pie{display:none}
.s-chips{position:sticky;top:0;z-index:20;display:flex;gap:8px;overflow-x:auto;padding:10px max(5vw,18px);background:color-mix(in srgb,var(--s-bg) 90%,transparent);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-bottom:1px solid var(--s-line);scrollbar-width:none}
.s-chips::-webkit-scrollbar{display:none}
.s-chips a{flex:none;text-decoration:none;padding:8px 14px;border-radius:99px;background:var(--s-card);border:1px solid var(--s-line);font-weight:600;font-size:14px;color:var(--s-tit)}
.s-chips a.act{background:var(--s-acc);color:var(--s-acc-ink);border-color:var(--s-acc)}
.est-lateral .s-hero{min-height:min(72vh,640px)}
@media(min-width:900px){.s-lat{display:grid;grid-template-columns:280px minmax(0,1fr)}
  .s-lado{position:sticky;top:0;height:100vh;overflow:auto;align-content:start;gap:18px;padding:34px 24px;border-bottom:0;border-right:1px solid var(--s-line)}
  .s-lado nav{display:grid;gap:2px}
  .s-lado nav a{text-decoration:none;border-radius:10px;padding:9px 12px;font-weight:600;font-size:15px;color:var(--s-tit);transition:background .2s,color .2s}
  .s-lado nav a.act,.s-lado nav a:hover{background:var(--s-card);color:var(--s-acc)}
  .s-lado-pie{display:grid;gap:10px}
  .s-chips{display:none}}
@media(prefers-reduced-motion:reduce){.sitio .rv,.sitio .rv .it,.sitio .s-hero .w,.sitio .s-hero .ent{opacity:1!important;transform:none!important;animation:none!important;transition:none!important}.sitio .s-hero-bg,.s-baja,.tpl-divertido .s-hero:before,.tpl-divertido .s-hero:after{animation:none!important}.zm img{transform:none!important}}
`;
  function estilos(){ if (document.getElementById("sitio-css")) return; const s = document.createElement("style"); s.id = "sitio-css"; s.textContent = CSS; document.head.appendChild(s); }
  function fuentes(pl){
    const f = (PLANTILLAS[pl] || {}).fuentes; if (!f) return;
    const id = "sitio-f-" + pl; if (document.getElementById(id)) return;
    const l = document.createElement("link"); l.id = id; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=" + f + "&display=swap"; document.head.appendChild(l);
  }

  function videoEmbed(u){
    u = String(u || "").trim(); let m;
    if ((m = u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/))) return `<iframe src="https://www.youtube-nocookie.com/embed/${m[1]}" title="Video" allow="accelerometer; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe>`;
    if ((m = u.match(/vimeo\.com\/(\d+)/))) return `<iframe src="https://player.vimeo.com/video/${m[1]}" title="Video" allowfullscreen loading="lazy"></iframe>`;
    if (/^https:\/\/.+\.(mp4|webm)(\?|$)/i.test(u)) return `<video src="${esc(u)}" controls playsinline preload="metadata"></video>`;
    return "";
  }
  const dinero = n => n == null || n === "" ? "" : "$" + Number(n).toLocaleString("es-MX", { maximumFractionDigits: 2 });

  /* ---------- Pintar el sitio ----------
     D: { tienda, productos: {id: p}, lang, urlMenu, populares(): Promise<[pid]>, mascotaHTML, hechos(cont, bloque) } */
  function render(cont, D){
    estilos();
    const T0 = D.tienda || {}, T = window.API && API.dirOculta && API.dirOculta(T0) ? { ...T0, zona: "", direccion: "", ubicacion: null, redes: { ...(T0.redes || {}), mapa: "" } } : T0, H = T.historia || {}, l = D.lang === "en" ? "en" : "es", en = l === "en";
    const pl = plantillaDe(H), es = estructuraDe(H); fuentes(pl);
    const P = D.productos || {}, urlMenu = D.urlMenu || "./";
    const R = T.redes || {}, U = T.ubicacion;
    const NOMR = { instagram: "📸 Instagram", facebook: "👍 Facebook", tiktok: "🎵 TikTok", web: en ? "🌐 Website" : "🌐 Sitio web" };
    const redes = Object.keys(NOMR).filter(k => /^https:\/\//i.test(R[k] || "")).map(k => `<a href="${esc(R[k])}" target="_blank" rel="noopener">${NOMR[k]}</a>`).join("")
      + (T.whatsapp ? `<a href="https://wa.me/${esc(T.whatsapp)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : "");
    const okU = U && isFinite(U.lat) && isFinite(U.lng), q = okU ? (+U.lat).toFixed(6) + "," + (+U.lng).toFixed(6) : encodeURIComponent((T.nombre || "") + " " + (T.direccion || T.zona || ""));
    const boton = (k, t2) => k === "whatsapp" && T.whatsapp ? `<a class="s-btn" href="https://wa.me/${esc(T.whatsapp)}" target="_blank" rel="noopener">${esc(t2 || "💬 WhatsApp")}</a>`
      : k === "ubicacion" && (okU || T.direccion) ? `<a class="s-btn" href="https://www.google.com/maps/search/?api=1&query=${q}" target="_blank" rel="noopener">${esc(t2 || (en ? "📍 How to get here" : "📍 Cómo llegar"))}</a>`
      : k === "ninguno" ? "" : `<a class="s-btn" href="${esc(urlMenu)}">${esc(t2 || (en ? "🍽️ See the menu" : "🍽️ Ver el menú"))}</a>`;
    const bloques = (Array.isArray(H.bloques) ? H.bloques : []).filter(b => b && SECCIONES[b.t === "ubicacion" ? "horario" : b.t]);
    const anio = /^\d{4}$/.test(String(H.anio || "")) ? String(H.anio) : "";
    // Portada: el primer bloque si es "hero"; si no, una con el título y la foto de portada
    let hero = bloques[0] && bloques[0].t === "hero" ? bloques.shift() : { titulo: H.titulo || (en ? "Our story" : "Nuestra historia"), texto: H.resumen && !bloques.length ? "" : tx(T.lema, l), foto: H.portada, boton: "menu" };
    const palabras = s => esc(s).split(/\s+/).map((w, i) => `<span class="w" style="--i:${i}">${w}</span>`).join(" ");
    const mscH = D.mascotaHTML ? `<div class="s-hero-msc">${D.mascotaHTML}</div>` : "";
    const fondo = urlOk(hero.foto) ? ` style="background-image:url('${esc(hero.foto)}')"` : "";
    const desde = anio ? `<span class="s-desde ent" style="--i:5">✨ ${en ? "Since" : "Desde"} ${esc(anio)}</span>` : "";
    const heroRevista = `<header class="s-hero-ed rv"><div class="s-cont s-hed"><div class="s-hed-txt"><span class="s-ceja">${esc(T.nombre || "")}</span><h1>${esc(hero.titulo || T.nombre || "")}</h1>
        ${hero.texto ? `<p>${esc(hero.texto)}</p>` : ""}${desde}<div class="s-hero-acc">${boton(hero.boton || "menu", hero.boton_txt)}</div>${mscH}</div>
        <div class="zm s-hed-foto">${urlOk(hero.foto) ? `<img src="${esc(hero.foto)}" alt="">` : ""}</div></div></header>`;
    const heroMosaico = `<header class="s-bhero"><div class="bt bt-tit rv"><span class="s-ceja">${esc(T.nombre || "")}</span><h1>${esc(hero.titulo || T.nombre || "")}</h1>${hero.texto ? `<p>${esc(hero.texto)}</p>` : ""}</div>
        <div class="bt bt-foto rv"${fondo}></div>
        <div class="bt bt-cta rv"><div><b>${en ? "Hungry?" : "¿Se te antojó?"}</b>${desde}<span class="s-hero-acc" style="margin:0">${boton(hero.boton || "menu", hero.boton_txt)}</span></div>${mscH}</div></header>`;
    const heroHTML = `<header class="s-hero"><div class="s-hero-bg"${urlOk(hero.foto) ? ` style="background-image:url('${esc(hero.foto)}')"` : ""}></div><div class="s-hero-velo"></div>
      <div class="s-in"><span class="s-ceja ent" style="--i:0">${esc(T.nombre || "")}</span><h1>${palabras(hero.titulo || T.nombre || "")}</h1>
        ${hero.texto ? `<p class="ent" style="--i:4">${esc(hero.texto)}</p>` : ""}${anio ? `<span class="s-desde ent" style="--i:5">✨ ${en ? "Since" : "Desde"} ${esc(anio)}</span>` : ""}
        <div class="s-hero-acc ent" style="--i:6">${boton(hero.boton || "menu", hero.boton_txt)}</div></div>
      ${mscH}<span class="s-baja" aria-hidden="true">↓</span></header>`;
    let n = 0; const indice = [];
    const ANCHO = { nosotros: 1, populares: 1, galeria: 1, linea: 1, equipo: 1, resenas: 1, video: 1, horario: 1, hechos: 1, foto: 1, hero: 1 };
    const etiqueta = b => b.titulo || (b.t === "cita" ? (en ? "Our words" : "Frase") : (SECCIONES[b.t === "ubicacion" ? "horario" : b.t] || [""])[0].replace(/^\S+\s/, ""));
    const sec = (b, cuerpo, extra = "") => {
      const i = n++, id = "s-" + i, et = etiqueta(b); indice.push({ id, et });
      const cl = `s-sec sec-${b.t}`;
      if (es === "revista") return `<section id="${id}" class="${cl} rv"${extra}><div class="s-cont s-ed"><div class="s-ed-l"><span class="s-num">${String(i + 1).padStart(2, "0")}</span><span class="s-ed-tag">${esc(et)}</span></div><div class="s-ed-r">${cuerpo}</div></div></section>`;
      if (es === "capitulos") return `<section id="${id}" class="${cl} s-cap${i % 2 ? " s-alt" : ""} rv"${extra}><div class="s-cont"><span class="s-capn">${en ? "Chapter" : "Capítulo"} ${i + 1}</span>${cuerpo}</div></section>`;
      if (es === "mosaico") return `<section id="${id}" class="${cl} s-tile${ANCHO[b.t] ? " s-ancho" : ""} rv"${extra}>${cuerpo}</section>`;
      return `<section id="${id}" class="${cl}${i % 2 ? " s-alt" : ""} rv"${extra}><div class="s-cont">${cuerpo}</div></section>`;
    };
    const tit = (b, def) => (b.titulo || def) ? `<h2>${esc(b.titulo || def)}</h2>` : "";
    const html = bloques.map((b, bi) => {
      const t = b.t === "ubicacion" ? "horario" : b.t;
      if (t === "hero") return sec(b, `<div class="s-cita">${tit(b)}${b.texto ? `<p class="s-txt">${esc(b.texto)}</p>` : ""}<div style="margin-top:18px">${boton(b.boton || "menu", b.boton_txt)}</div></div>`);
      if (t === "nosotros") return b.texto || b.titulo || urlOk(b.foto) ? sec(b, `<div class="s-dos${n % 2 ? " inv" : ""}"><div><span class="s-ojo">${en ? "About us" : "Nosotros"}</span>${tit(b, en ? "Who we are" : "Quiénes somos")}<p class="s-txt">${esc(b.texto || "")}</p></div>${urlOk(b.foto) ? `<div class="zm s-foto-g"><img src="${esc(b.foto)}" alt="" loading="lazy"></div>` : ""}</div>`) : "";
      if (t === "texto") return b.texto || b.titulo ? sec(b, `<div style="max-width:760px">${tit(b)}<p class="s-txt">${esc(b.texto || "")}</p></div>`) : "";
      if (t === "foto") return urlOk(b.url) ? sec(b, `<figure style="margin:0"><div class="zm"><img src="${esc(b.url)}" alt="${esc(b.pie || "")}" loading="lazy" style="max-height:620px"></div>${b.pie ? `<figcaption style="text-align:center;color:var(--s-mute);margin-top:10px">${esc(b.pie)}</figcaption>` : ""}</figure>`) : "";
      if (t === "galeria") { const f = (b.fotos || []).filter(urlOk); return f.length ? sec(b, `${tit(b)}<div class="s-gal">${f.map((u, i) => `<button type="button" class="it" style="--i:${i}" data-lupa="${esc(u)}" aria-label="${en ? "Enlarge photo" : "Ver foto grande"}"><div class="zm"><img src="${esc(u)}" alt="" loading="lazy"></div></button>`).join("")}</div>`) : ""; }
      if (t === "populares") return sec(b, `<span class="s-ojo">${en ? "Favorites" : "Favoritos"}</span>${tit(b, en ? "Most ordered" : "Lo más pedido")}<div class="s-prods" data-populares="${bi}"></div><p style="margin:22px 0 0">${boton("menu", en ? "See the whole menu →" : "Ver todo el menú →")}</p>`);
      if (t === "linea") { const it = (b.items || []).filter(x => x && (x.anio || x.texto)); return it.length ? sec(b, `${tit(b, en ? "Our story" : "Nuestra historia")}<ol class="s-linea">${it.map((x, i) => `<li class="it" style="--i:${i}"><b>${esc(x.anio || "")}</b><span>${esc(x.texto || "")}</span></li>`).join("")}</ol>`) : ""; }
      if (t === "equipo") { const p = (b.personas || []).filter(x => x && x.nombre); return p.length ? sec(b, `${tit(b, en ? "Our team" : "Nuestro equipo")}<div class="s-eq">${p.map((x, i) => `<div class="it" style="--i:${i}">${urlOk(x.foto) ? `<div class="zm"><img src="${esc(x.foto)}" alt="" loading="lazy"></div>` : `<span class="sin-f">${esc((x.nombre || "?")[0])}</span>`}<b>${esc(x.nombre)}</b><small>${esc(x.rol || "")}</small></div>`).join("")}</div>`) : ""; }
      if (t === "resenas") { const r = (b.items || []).filter(x => x && x.texto); return r.length ? sec(b, `${tit(b, en ? "What our customers say" : "Lo que dicen nuestros clientes")}<div class="s-res">${r.map((x, i) => { const e = Math.max(1, Math.min(5, Math.round(+x.estrellas || 5))); return `<figure class="it" style="--i:${i}"><span class="est" aria-label="${e} de 5">${"★".repeat(e)}${"☆".repeat(5 - e)}</span><blockquote>“${esc(x.texto)}”</blockquote>${x.nombre ? `<figcaption>— ${esc(x.nombre)}</figcaption>` : ""}</figure>`; }).join("")}</div>`) : ""; }
      if (t === "video") { const v = videoEmbed(b.url); return v ? sec(b, `${tit(b)}<div class="s-vid">${v}</div>`) : ""; }
      if (t === "faq") { const f = (b.items || []).filter(x => x && x.p); return f.length ? sec(b, `${tit(b, en ? "FAQ" : "Preguntas frecuentes")}<div class="s-faq">${f.map((x, i) => `<details class="it" style="--i:${i}"><summary>${esc(x.p)}</summary><p>${esc(x.r || "")}</p></details>`).join("")}</div>`) : ""; }
      if (t === "cita") return b.texto ? sec(b, `<blockquote class="s-cita" style="margin:0 auto"><p>“${esc(b.texto)}”</p>${b.autor ? `<cite>— ${esc(b.autor)}</cite>` : ""}</blockquote>`) : "";
      if (t === "horario") {
        const hor = tx(T.horario && T.horario.texto, l);
        if (!hor && !T.direccion && !okU) return "";
        return sec(b, `<div class="s-hor"><div class="datos">${tit(b, en ? "Visit us" : "Visítanos")}${hor ? `<p>🕒 <b>${esc(hor)}</b></p>` : ""}${T.direccion ? `<p>📍 ${esc(T.direccion)}</p>` : ""}
          <div style="display:flex;gap:10px;flex-wrap:wrap">${okU || T.direccion ? boton("ubicacion") : ""}${T.whatsapp ? `<a class="s-btn sec" href="https://wa.me/${esc(T.whatsapp)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ""}</div></div>
          ${okU ? `<div class="mapa"><iframe loading="lazy" title="${en ? "Map" : "Mapa"}" src="https://maps.google.com/maps?q=${q}&z=16&output=embed"></iframe></div>` : ""}</div>`);
      }
      if (t === "redes") return redes ? sec(b, `${tit(b, en ? "Follow us" : "Síguenos")}<div class="s-redes">${redes}</div>`) : "";
      if (t === "html") return htmlOn(T) && String(b.codigo || "").trim() ? sec(b, `${tit(b)}<iframe class="s-html" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" loading="lazy" title="${esc(b.titulo || (en ? "Custom section" : "Sección personalizada"))}" srcdoc="${esc(docHTML(b.codigo))}"></iframe>`) : "";
      if (t === "hechos") return D.hechos ? sec(b, `${tit(b, en ? "What's inside?" : "¿De qué está hecho?")}<div class="b-hechos-c" data-hechos-bloque="${bi}"></div>`) : "";
      return "";
    }).join("");
    const logo = T.tema && urlOk(T.tema.logo) ? `<img src="${esc(T.tema.logo)}" alt="">` : "";
    const navTop = `<nav class="s-nav"><a class="s-marca" href="${esc(urlMenu)}">${logo}<span>${esc(T.nombre || "")}</span></a><a class="s-btn" href="${esc(urlMenu)}">🍽️ ${en ? "Menu" : "Ver el menú"}</a></nav>`;
    const pie = `<footer class="s-pie"><div class="s-cont">${esc(T.nombre || "")}${H.seccion ? " · " + esc(H.seccion) : ""}</div></footer>`;
    const links = indice.map(x => `<a href="#${x.id}" data-ir="${x.id}"><span>${esc(x.et)}</span></a>`).join("");
    let cuerpoHTML;
    if (es === "revista") cuerpoHTML = navTop + heroRevista + `<main>${html}</main>` + pie;
    else if (es === "mosaico") cuerpoHTML = navTop + `<div class="s-cont">${heroMosaico}<main class="s-bento">${html}</main></div>` + pie;
    else if (es === "capitulos") cuerpoHTML = `<div class="s-prog" aria-hidden="true"><i></i></div>` + navTop + heroHTML + `<nav class="s-indice" aria-label="${en ? "Chapters" : "Capítulos"}">${links}</nav><main>${html}</main>` + pie;
    else if (es === "lateral") cuerpoHTML = `<div class="s-lat"><aside class="s-lado"><a class="s-marca" href="${esc(urlMenu)}">${logo}<span>${esc(T.nombre || "")}</span></a>${tx(T.lema, l) ? `<p>${esc(tx(T.lema, l))}</p>` : ""}
        <nav aria-label="${en ? "Sections" : "Secciones"}">${links}</nav><div class="s-lado-pie"><a class="s-btn" href="${esc(urlMenu)}">🍽️ ${en ? "See the menu" : "Ver el menú"}</a></div></aside>
        <div class="s-lat-c">${indice.length ? `<nav class="s-chips" aria-label="${en ? "Sections" : "Secciones"}">${links}</nav>` : ""}${heroHTML}<main>${html}</main>${pie}</div></div>`;
    else cuerpoHTML = navTop + heroHTML + `<main>${html}</main>` + pie;
    cont.innerHTML = `<div class="sitio tpl-${pl} est-${es}${H.animaciones === false ? "" : " anim"}">${cuerpoHTML}
      <a class="s-btn s-flota" href="${esc(urlMenu)}">🍽️ ${en ? "See the menu" : "Ver el menú"}</a></div>`;
    const raiz = cont.querySelector(".sitio");
    // Lo más pedido
    raiz.querySelectorAll("[data-populares]").forEach(async c => {
      const b = bloques[+c.dataset.populares] || {}, cant = Math.max(2, Math.min(12, +b.cantidad || 6));
      let ids = b.modo === "elegir" && Array.isArray(b.pids) ? b.pids.filter(id => P[id]) : [];
      if (!ids.length && D.populares) { try { ids = ((await D.populares()) || []).filter(id => P[id]); } catch (e) { ids = []; } }
      if (ids.length < cant) ids = [...ids, ...Object.values(P).filter(p => urlOk(p.foto) && p.disponible !== false && !ids.includes(p.id)).map(p => p.id)];
      if (ids.length < cant) ids = [...ids, ...Object.values(P).filter(p => p.disponible !== false && !ids.includes(p.id)).map(p => p.id)];
      ids = ids.slice(0, cant);
      if (!ids.length) { const sc = c.closest("section"); raiz.querySelectorAll(`[data-ir="${sc.id}"]`).forEach(a => a.remove()); sc.remove(); return; }
      c.innerHTML = ids.map((id, i) => { const p = P[id]; return `<a class="s-prod it" style="--i:${i}" href="${esc(urlMenu)}">${urlOk(p.foto) ? `<div class="zm"><img src="${esc(p.foto)}" alt="" loading="lazy"></div>` : `<span class="sin-f">🍽️</span>`}<div><b>${esc(tx(p.nombre, l))}</b><span>${esc(dinero(p.oferta != null ? p.oferta : p.precio))}</span></div></a>`; }).join("");
      const s = c.closest(".rv"); if (s && s.classList.contains("vis")) { s.classList.remove("vis"); void s.offsetWidth; s.classList.add("vis"); }
    });
    if (D.hechos) raiz.querySelectorAll("[data-hechos-bloque]").forEach(c => D.hechos(c));
    // Fotos grandes
    raiz.addEventListener("click", e => {
      const b = e.target.closest("[data-lupa]"); if (!b) return;
      const v = document.createElement("div"); v.className = "s-lupa"; v.innerHTML = `<img src="${esc(b.dataset.lupa)}" alt="">`; v.onclick = () => v.remove(); document.body.appendChild(v);
    });
    // Índice: ir a la sección sin cambiar la dirección, marcar la sección actual y barra de avance
    raiz.addEventListener("click", e => { const a = e.target.closest("[data-ir]"); if (!a) return; const s = raiz.querySelector("#" + a.dataset.ir); if (s) { e.preventDefault(); s.scrollIntoView({ behavior: H.animaciones === false ? "auto" : "smooth" }); } });
    if (render.limpiar) render.limpiar();
    const ligas = raiz.querySelectorAll("[data-ir]"), barra = raiz.querySelector(".s-prog");
    let ioN = null; const alScroll = () => { if (!barra) return; const d = document.documentElement, max = d.scrollHeight - innerHeight; barra.style.setProperty("--p", max > 0 ? Math.min(1, scrollY / max) : 0); };
    if (ligas.length && "IntersectionObserver" in window) {
      ioN = new IntersectionObserver(es2 => es2.forEach(x => { if (x.isIntersecting) ligas.forEach(a => { const on = a.dataset.ir === x.target.id; a.classList.toggle("act", on); if (on && a.parentElement.classList.contains("s-chips")) a.parentElement.scrollTo({ left: a.offsetLeft - 20, behavior: "smooth" }); }); }), { rootMargin: "-45% 0px -50% 0px" });
      raiz.querySelectorAll("main section[id]").forEach(x => ioN.observe(x));
    }
    if (barra) { addEventListener("scroll", alScroll, { passive: true }); alScroll(); }
    // Alto de las secciones de código: solo se acepta el mensaje si viene de uno de nuestros iframes
    const alAlto = e => { if (!e.data || e.data.tipo !== "sitio-html-alto") return; const f = [...raiz.querySelectorAll("iframe.s-html")].find(x => x.contentWindow === e.source); if (f) f.style.height = Math.max(40, Math.min(5000, +e.data.h || 0)) + "px"; };
    addEventListener("message", alAlto);
    render.limpiar = () => { if (ioN) ioN.disconnect(); removeEventListener("scroll", alScroll); removeEventListener("message", alAlto); };
    // Aparecen al bajar
    const rv = raiz.querySelectorAll(".rv");
    if (H.animaciones === false || !("IntersectionObserver" in window)) rv.forEach(x => x.classList.add("vis"));
    else { const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add("vis"); io.unobserve(x.target); } }), { threshold: .12, rootMargin: "0px 0px -8% 0px" }); rv.forEach(x => io.observe(x)); }
    return raiz;
  }

  return { htmlOn, ESTRUCTURAS, estructuraDe, PLANTILLAS, SECCIONES, GIROS, nuevaSeccion, ejemplo, giroDeTipo, render, estilos, plantillaDe, videoEmbed };
})();
