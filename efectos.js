/* Efectos de tienda: nieve, corazones, papel picado, burbujas… sobre el menú del cliente.
   Lo usan el menú (index.html), que solo lo descarga si la tienda lo tiene prendido, y el panel (vista previa y miniaturas).

   Se configura en tiendas.preferencias.efectos (lo cambia el dueño en Configuración → Efectos de tienda):
     { on: true,            apagado mientras no diga true: cada tienda decide si lo quiere
       modo: "auto"|"uno",  según la fecha, o siempre el mismo
       uno: "nieve",        el efecto fijo cuando modo = "uno"
       fuera: "burbu",      qué sale cuando no hay temporada ("" = nada)
       cant: .5 | 1 | 1.8,  poquito, normal o mucho
       jugar: false,        apaga lo interactivo (mover la nieve con el dedo, tronar globos…)
       no: ["hallo"] }      efectos que la tienda no quiere
   El súper admin lo apaga con tiendas.funciones: efectos (todo), efx_temporada y efx_divertidos (cada grupo)
   y efx_jugar (lo interactivo).
   El cliente siempre lo puede quitar con el botón de arriba; se recuerda en su teléfono hasta que cambie el efecto. */
window.EFECTOS = (() => {
  const TAU = Math.PI * 2, R = (a, b) => a + Math.random() * (b - a), uno = a => a[Math.floor(Math.random() * a.length)];

  /* ---------- Dibujos (centrados en 0,0; s = tamaño) ---------- */
  const bola = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const caja = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fill(); };
  const corazon = (c, s) => { c.beginPath(); c.moveTo(0, s * .9); c.bezierCurveTo(-s * 1.5, -s * .2, -s * .7, -s * 1.2, 0, -s * .4); c.bezierCurveTo(s * .7, -s * 1.2, s * 1.5, -s * .2, 0, s * .9); c.fill(); };
  const petalo = (c, s) => { c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * .9, 0, 0, s); c.quadraticCurveTo(-s * .9, 0, 0, -s); c.fill(); };
  const hoja = (c, s) => { petalo(c, s * 1.2); c.strokeStyle = "rgba(60,25,5,.5)"; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -s); c.lineTo(0, s * 1.6); c.stroke(); };
  const flor = (c, s, centro) => { for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * TAU / 6); c.translate(0, -s * .6); petalo(c, s * .6); c.restore(); } c.fillStyle = centro; bola(c, 0, 0, s * .3); };
  const globo = (c, s) => {
    c.beginPath(); c.ellipse(0, 0, s * .8, s, 0, 0, TAU); c.fill();
    c.strokeStyle = "rgba(140,130,120,.8)"; c.lineWidth = 1; c.beginPath(); c.moveTo(0, s); c.quadraticCurveTo(s * .4, s * 1.7, 0, s * 2.4); c.stroke();
    c.fillStyle = "rgba(255,255,255,.45)"; c.beginPath(); c.ellipse(-s * .3, -s * .4, s * .14, s * .26, .4, 0, TAU); c.fill();
  };
  const fantasma = (c, s) => {
    c.beginPath(); c.arc(0, -s * .2, s * .8, Math.PI, 0); c.lineTo(s * .8, s); c.lineTo(s * .4, s * .7); c.lineTo(0, s); c.lineTo(-s * .4, s * .7); c.lineTo(-s * .8, s); c.closePath(); c.fill();
    c.shadowBlur = 0; c.fillStyle = "#2b211c"; bola(c, -s * .28, -s * .15, s * .12); bola(c, s * .28, -s * .15, s * .12);
  };
  const murcielago = (c, s) => {
    c.beginPath(); c.moveTo(0, -s * .3); c.quadraticCurveTo(s * .6, -s * .9, s * 1.5, -s * .3); c.quadraticCurveTo(s, -s * .1, s * .8, s * .3); c.quadraticCurveTo(s * .4, 0, 0, s * .5);
    c.quadraticCurveTo(-s * .4, 0, -s * .8, s * .3); c.quadraticCurveTo(-s, -s * .1, -s * 1.5, -s * .3); c.quadraticCurveTo(-s * .6, -s * .9, 0, -s * .3); c.fill();
  };
  const estrella = (c, s) => { c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * .42 : s, a = i * TAU / 10 - TAU / 4; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); };
  const media = (c, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(0, y, r, Math.PI, 0); c.closePath(); c.fill(); };
  // Lluvia de antojos: solo cae lo que la tienda vende (se busca en su giro, sus categorías y sus productos)
  const COMIDA = {
    taco: [/taco|quesadilla|birria|pastor|gringa/, (c, s) => { media(c, s * .4, s, "#f0b545"); c.fillStyle = "#5aa04a"; for (let i = -2; i < 3; i++) bola(c, i * s * .38, -s * .45 + Math.abs(i) * s * .16, s * .24); media(c, s * .55, s * .9, "#e09a2c"); }],
    hamburguesa: [/hambur|burger/, (c, s) => { media(c, -s * .05, s * .95, "#e5a04e"); c.fillStyle = "#6fae3f"; caja(c, -s, -s * .05, s * 2, s * .22, s * .1); c.fillStyle = "#6d3a1f"; caja(c, -s * .92, s * .16, s * 1.84, s * .3, s * .14); c.fillStyle = "#e5a04e"; caja(c, -s * .92, s * .48, s * 1.84, s * .36, s * .16); }],
    hotdog: [/hot ?dog|jocho|salchicha/, (c, s) => { c.fillStyle = "#e5a04e"; caja(c, -s * 1.1, -s * .5, s * 2.2, s, s * .48); c.fillStyle = "#c4452e"; caja(c, -s * 1.25, -s * .24, s * 2.5, s * .48, s * .23); c.strokeStyle = "#f7d046"; c.lineWidth = s * .14; c.beginPath(); for (let i = 0; i <= 8; i++) c.lineTo(-s * .95 + i * s * .2375, i % 2 ? -s * .1 : s * .1); c.stroke(); }],
    pizza: [/pizza/, (c, s) => { c.fillStyle = "#f2c14e"; c.beginPath(); c.moveTo(0, s); c.lineTo(-s * .8, -s * .6); c.lineTo(s * .8, -s * .6); c.closePath(); c.fill(); c.fillStyle = "#c98235"; caja(c, -s * .95, -s * .9, s * 1.9, s * .4, s * .18); c.fillStyle = "#c4342b"; bola(c, -s * .22, -s * .2, s * .2); bola(c, s * .28, -s * .12, s * .18); bola(c, 0, s * .32, s * .16); }],
    helado: [/helado|nieve|paleta|raspado|yogurt/, (c, s) => { c.fillStyle = "#d99b52"; c.beginPath(); c.moveTo(0, s * 1.2); c.lineTo(-s * .55, 0); c.lineTo(s * .55, 0); c.closePath(); c.fill(); c.fillStyle = "#f59bb6"; bola(c, 0, -s * .3, s * .66); c.fillStyle = "rgba(255,255,255,.5)"; bola(c, -s * .2, -s * .5, s * .14); }],
    dona: [/dona|postre|pan dulce|pastel|galleta|reposter|concha|panader|crepa|waffle/, (c, s) => { c.fillStyle = "#e8a34c"; bola(c, 0, 0, s); c.fillStyle = "#f07fa5"; bola(c, 0, 0, s * .82); c.fillStyle = "#7a4a2c"; bola(c, 0, 0, s * .3); }],
    taza: [/cafe|espresso|latte|capuc|capp|chocolate|\bte\b|matcha|chai/, (c, s) => { c.strokeStyle = "#fff6e8"; c.lineWidth = s * .2; c.beginPath(); c.arc(s * .75, 0, s * .32, 0, TAU); c.stroke(); c.fillStyle = "#fff6e8"; caja(c, -s * .8, -s * .6, s * 1.5, s * 1.3, s * .3); c.shadowBlur = 0; c.fillStyle = "#6b3f24"; c.beginPath(); c.ellipse(-s * .05, -s * .52, s * .66, s * .19, 0, 0, TAU); c.fill(); }],
    bebida: [/agua|refresco|limonada|jugo|licuado|smoothie|frapp|soda|cerveza|bebida/, (c, s) => { c.strokeStyle = "#e5485d"; c.lineWidth = s * .16; c.beginPath(); c.moveTo(s * .1, -s * .4); c.lineTo(s * .35, -s * 1.3); c.stroke(); c.fillStyle = "#f2a541"; c.beginPath(); c.moveTo(-s * .65, -s * .7); c.lineTo(s * .65, -s * .7); c.lineTo(s * .45, s); c.lineTo(-s * .45, s); c.closePath(); c.fill(); c.fillStyle = "rgba(255,255,255,.75)"; caja(c, -s * .72, -s * .86, s * 1.44, s * .26, s * .1); }],
    plato: [null, (c, s) => { c.fillStyle = "#fff6e8"; bola(c, 0, 0, s); c.shadowBlur = 0; c.fillStyle = "#dccbb2"; bola(c, 0, 0, s * .66); c.fillStyle = "#fff6e8"; bola(c, 0, 0, s * .58); }]
  };
  const limpio = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const comidas = textos => { const t = limpio((textos || []).join(" | ")), l = Object.keys(COMIDA).filter(k => COMIDA[k][0] && COMIDA[k][0].test(t)); return l.length ? l : ["plato"]; };

  /* ---------- Los efectos ----------
     g: grupo (t = temporada, d = divertido) · de/a: fechas mes*100+día · m: movimiento · q: cuántos hay en un celular
     suelo: se queda un rato en el piso · truena / rebota / salpica / sigue: qué hace con el dedo
     z: tamaño · v: velocidad (px por segundo) · gira · col: colores · f(c, s, p, t, motor): dibujo */
  const ORO = ["#f2b84b", "#ffd45e", "#ff9d5c"], FIESTA = ["#f2b84b", "#e5485d", "#3f9fd8", "#46b07a", "#a46be0"], TRICOLOR = ["#0b8a47", "#ffffff", "#d62f3a"];
  const FX = {
    luces: { g: "t", e: "💡", n: "Luces navideñas", en: "Christmas lights", d: "1 al 15 dic", de: 1201, a: 1215, arriba: "luces" },
    nieve: { g: "t", e: "❄️", n: "Nieve", en: "Snow", d: "16 dic al 6 ene", de: 1216, a: 106, m: "cae", q: 55, z: [1.4, 3.8], v: [22, 55], col: ["#ffffff"], claro: "#8fb4d0", f: (c, s) => bola(c, 0, 0, s), monton: true },
    anio: { g: "t", e: "🎆", n: "Fuegos artificiales", en: "Fireworks", d: "Año Nuevo, 31 dic y 1 ene", de: 1231, a: 101, solo: "fuego" },
    amor: { g: "t", e: "💘", n: "Corazones", en: "Hearts", d: "San Valentín, 7 al 14 feb", de: 207, a: 214, truena: 1, m: "sube", q: 18, z: [6, 13], v: [28, 60], col: ["#e5364f", "#ff7d95", "#ffb3c1"], f: corazon },
    jaca: { g: "t", e: "🌸", n: "Pétalos de jacaranda", en: "Jacaranda petals", d: "Primavera, 1 mar al 15 abr", de: 301, a: 415, suelo: 1, m: "cae", q: 26, z: [5, 9], v: [25, 50], gira: 1, col: ["#8e6fd1", "#b39ae6", "#7657bd"], f: petalo },
    nino: { g: "t", e: "🎈", n: "Globos", en: "Balloons", d: "Día del Niño, 25 al 30 abr", de: 425, a: 430, truena: 1, m: "sube", q: 11, z: [12, 20], v: [30, 60], col: FIESTA, f: globo },
    mama: { g: "t", e: "💐", n: "Flores", en: "Flowers", d: "Día de las Madres, 5 al 10 may", de: 505, a: 510, suelo: 1, m: "cae", q: 18, z: [8, 14], v: [22, 42], gira: 1, col: ["#ff8fb3", "#ffc2d4", "#f25c8a"], f: (c, s) => flor(c, s, "#f2b84b") },
    lluvia: { g: "t", e: "🌧️", n: "Lluvia", en: "Rain", d: "Verano, 1 jul al 31 ago", de: 701, a: 831, salpica: 1, m: "cae", q: 55, z: [7, 14], v: [420, 600], recto: 1, col: ["#8fc6e8"], claro: "#6aa9d0", f: (c, s) => { c.globalAlpha *= .7; c.fillRect(-.8, -s, 1.6, s * 2); } },
    patria: { g: "t", e: "🇲🇽", n: "Papel picado", en: "Papel picado", d: "Fiestas patrias, 1 al 16 sep", de: 901, a: 916, arriba: "papel", suelo: 1, m: "cae", q: 24, z: [3, 5], v: [35, 70], gira: 1, col: TRICOLOR, f: (c, s) => c.fillRect(-s, -s * .6, s * 2, s * 1.2) },
    hojas: { g: "t", e: "🍂", n: "Hojas de otoño", en: "Autumn leaves", d: "22 sep al 19 oct", de: 922, a: 1019, suelo: 1, m: "cae", q: 20, z: [7, 12], v: [25, 48], gira: 1, col: ["#d9762b", "#b8472a", "#e3a83b"], f: hoja },
    hallo: { g: "t", e: "👻", n: "Fantasmas y murciélagos", en: "Ghosts and bats", d: "Halloween, 20 al 27 oct", de: 1020, a: 1027, truena: 1, m: "flota", q: 11, z: [9, 16], v: [18, 40], col: ["#f4efe6", "#8a63c9"], f: (c, s, p) => p.i % 2 ? murcielago(c, s) : fantasma(c, s) },
    muertos: { g: "t", e: "🌼", n: "Cempasúchil", en: "Marigolds", d: "Día de Muertos, 28 oct al 2 nov", de: 1028, a: 1102, suelo: 1, m: "cae", q: 28, z: [6, 11], v: [25, 48], gira: 1, col: ["#ff9e1b", "#f57c00", "#ffbe3d"], f: (c, s, p) => p.r < .3 ? flor(c, s * 1.2, "#b8500a") : petalo(c, s) },
    antojo: { g: "d", e: "😋", n: "Lluvia de antojos", en: "Raining cravings", d: "Cae lo que vende tu tienda", rebota: 1, m: "cae", q: 12, z: [13, 19], v: [35, 65], mece: 1, col: ["#ffffff"], f: (c, s, p, t, mo) => COMIDA[mo.comidas[p.i % mo.comidas.length]][1](c, s) },
    burbu: { g: "d", e: "🫧", n: "Burbujas", en: "Bubbles", d: "Suben y se mecen", truena: 1, m: "sube", q: 20, z: [5, 16], v: [22, 50], col: ["#6bb8dc"], f: (c, s) => { const a = c.globalAlpha; c.strokeStyle = c.fillStyle; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, s, 0, TAU); c.stroke(); c.globalAlpha = a * .2; bola(c, 0, 0, s); c.globalAlpha = a * .7; c.fillStyle = "#fff"; bola(c, -s * .35, -s * .35, s * .2); } },
    vapor: { g: "d", e: "♨️", n: "Vapor de café", en: "Coffee steam", d: "Humito que sube de abajo", m: "sube", q: 15, z: [14, 26], v: [24, 44], col: ["#cbb8a3"], claro: "#a08c78", f: (c, s, p, t, mo) => { c.globalAlpha *= .4 * Math.max(0, Math.min(1, p.y / (mo.H * .7))); c.strokeStyle = c.fillStyle; c.lineWidth = 6; c.lineCap = "round"; c.beginPath(); c.moveTo(0, s); c.bezierCurveTo(s * .7, s * .4, -s * .7, -s * .4, 0, -s); c.stroke(); } },
    luci: { g: "d", e: "🌟", n: "Luciérnagas", en: "Fireflies", d: "Lucecitas que parpadean", sigue: 1, m: "flota", q: 22, z: [2, 3.6], v: [8, 20], col: ["#f5c53d"], claro: "#e0a000", f: (c, s, p, t) => { const a = .35 + .65 * Math.abs(Math.sin(t * 1.3 + p.fase)); c.globalAlpha = a * .28; bola(c, 0, 0, s * 3); c.globalAlpha = a; bola(c, 0, 0, s); } },
    confe: { g: "d", e: "🎉", n: "Confeti al agregar", en: "Confetti", d: "Sale al agregar un producto", solo: "agregar" },
    toque: { g: "d", e: "⭐", n: "Estrellitas al tocar", en: "Sparkles", d: "Brillan donde toca el dedo", solo: "tocar" }
  };
  const CLAVES = Object.keys(FX), GRUPOS = { t: "efx_temporada", d: "efx_divertidos" };

  /* ---------- Qué efecto toca ---------- */
  const leer = t => { const e = t && t.preferencias && t.preferencias.efectos; return e && typeof e === "object" && !Array.isArray(e) ? e : {}; };
  const config = t => { const e = leer(t); return { on: e.on === true, modo: e.modo === "uno" ? "uno" : "auto", uno: FX[e.uno] ? e.uno : "nieve", fuera: e.fuera === "" || FX[e.fuera] ? e.fuera : "burbu", cant: [.5, 1, 1.8].includes(+e.cant) ? +e.cant : 1, jugar: e.jugar !== false && !(t && t.funciones && t.funciones.efx_jugar === false), no: Array.isArray(e.no) ? e.no.filter(k => FX[k]) : [] }; };
  const grupoOn = (t, g) => !(t && t.funciones && t.funciones[GRUPOS[g]] === false);
  const permitido = (t, k) => !!FX[k] && grupoOn(t, FX[k].g) && !config(t).no.includes(k);
  const hoy = t => { const z = (t && t.zona_horaria) || "America/Mexico_City", de = zona => { const p = new Intl.DateTimeFormat("en-US", { timeZone: zona, month: "numeric", day: "numeric" }).formatToParts(new Date()), v = x => +p.find(y => y.type === x).value; return v("month") * 100 + v("day"); }; try { return de(z); } catch (e) { return de("America/Mexico_City"); } };
  const enFecha = (k, f) => { const x = FX[k]; return !!x.de && (x.de <= x.a ? f >= x.de && f <= x.a : f >= x.de || f <= x.a); };
  // Año Nuevo cae dentro de las fechas de la nieve: gana mientras la tienda lo tenga prendido
  const deTemporada = (t, f) => ["anio", ...CLAVES].find(k => enFecha(k, f) && permitido(t, k)) || null;
  // El efecto que sale hoy, sin revisar si la función está prendida (eso lo dice API.fOn)
  function elegir(t, fecha){
    const c = config(t);
    if (c.modo === "uno") return permitido(t, c.uno) ? c.uno : null;
    return deTemporada(t, fecha || hoy(t)) || (permitido(t, c.fuera) ? c.fuera : null);
  }

  /* ---------- Guirnaldas (van arriba, pegadas al encabezado) ---------- */
  function luces(c, W, t, dedo){
    const y = x => 5 + 13 * Math.abs(Math.sin(x / 150 * Math.PI)), n = Math.max(4, Math.round(W / 32));
    c.strokeStyle = "#2f6b45"; c.lineWidth = 2; c.beginPath(); for (let x = 0; x <= W + 5; x += 5) c.lineTo(x, y(x)); c.stroke();
    for (let i = 0; i < n; i++) {
      const x = (i + .5) * W / n, cerca = dedo && Math.hypot(dedo.x - x, dedo.y - y(x) - 9) < 46, on = cerca || t == null || Math.sin(t * 2.4 + i * 2.1) > -.3; c.fillStyle = FIESTA[i % 5];
      if (on) { c.globalAlpha = cerca ? .5 : .28; bola(c, x, y(x) + 9, cerca ? 20 : 13); }
      c.globalAlpha = on ? 1 : .45; c.beginPath(); c.ellipse(x, y(x) + 9, 4.5, 7, 0, 0, TAU); c.fill(); c.globalAlpha = 1; c.fillStyle = "#2f6b45"; c.fillRect(x - 2.5, y(x) - 1, 5, 5);
    }
  }
  function papel(c, W, t, dedo){
    const n = Math.max(3, Math.round(W / 48)), w = W / n; c.strokeStyle = "#b9a88f"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 2); c.lineTo(W, 2); c.stroke();
    for (let i = 0; i < n; i++) {
      const cerca = dedo && dedo.y < 70 && Math.abs(dedo.x - (i + .5) * w) < 70;
      c.save(); c.translate(i * w + w / 2, 2); c.transform(1, 0, t == null ? 0 : Math.sin(t * (cerca ? 9 : 1.6) + i) * (cerca ? .32 : .1), 1, 0, 0);
      const a = w * .43; c.fillStyle = TRICOLOR[i % 3]; c.beginPath(); c.moveTo(-a, 0); c.lineTo(a, 0); c.lineTo(a, 26); for (let j = 0; j < 4; j++) c.arc(a - (j + .5) * a / 2, 26, a / 4, 0, Math.PI); c.closePath();
      [[-.5, 10], [.5, 10], [0, 10], [-.5, 21], [.5, 21], [0, 21]].forEach(([x, y], j) => { const r = j % 3 === 2 ? 4 : 2.6; c.moveTo(x * a + r, y); c.arc(x * a, y, r, 0, TAU); });
      c.shadowColor = "rgba(0,0,0,.3)"; c.shadowBlur = 2; c.fill("evenodd"); c.restore();
    }
  }

  /* ---------- Motor: dibuja un efecto en un <canvas> ----------
     o.barra() → { x, y, w } del botón donde se junta la nieve (o null) · o.arriba() → dónde empieza la guirnalda · o.pausa() → true si algo lo tapa */
  function motor(canvas, o = {}){
    const c = canvas.getContext("2d"), mo = { W: 0, H: 0, comidas: comidas(o.textos), claro: !!o.claro, cant: o.cant || 1, jugar: o.jugar !== false };
    let k = null, ps = null, trozos = [], monte = null, dedo = null, barrido = 0, sigFuego = 0, antes = 0, raf = 0, borrado = true;
    const nace = (f, i, ya) => {
      const s = R(...f.z), p = { i, s, v: R(...f.v), col: f.col[i % f.col.length], r: Math.random(), fase: R(0, TAU), rot: f.gira ? R(0, TAU) : 0, ex: 0, ey: 0, piso: 0, x: R(0, mo.W), y: R(0, mo.H) };
      if (!ya && f.m !== "flota") p.y = f.m === "cae" ? -s * 2 : mo.H + s * 2.5;
      return p;
    };
    const estalla = (x, y, n, col, tipo) => {
      for (let i = 0; i < Math.round(n * mo.cant); i++) { const a = R(0, TAU), v = tipo === "fuego" ? R(70, 260) : R(40, 190); trozos.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (tipo === "fuego" ? 0 : 90), vida: tipo === "gota" ? R(.35, .7) : R(.8, 1.5), t: 0, col: uno(col), tipo, s: R(3, 6), rot: R(0, TAU) }); }
      if (trozos.length > 400) trozos.splice(0, trozos.length - 400);
      anda();
    };
    /* La nieve que ya cayó: una fila de columnas con su altura (h). Se junta sobre "Ver mi pedido" o, si no está, en el piso.
       El dedo la empuja hacia donde se mueve; lo que queda muy parado se derrumba y lo que sale del botón se cae. */
    const COL = 4;
    const piso = () => { const b = o.barra && o.barra(); return b ? { x: b.x - 2, y: b.y + 6, w: b.w + 4, barra: true } : { x: 0, y: mo.H, w: mo.W, barra: false }; };
    function monteDe(b){
      const n = Math.max(8, Math.round(b.w / COL));
      if (!monte || monte.barra !== b.barra || monte.h.length !== n) monte = { barra: b.barra, h: new Float32Array(n).fill(0), n };
      return Object.assign(monte, { x: b.x, y: b.y, w: b.w, col: b.w / n });
    }
    const copos = (x, y, n, vx) => { for (let i = 0; i < n; i++) trozos.push({ x: x + R(-8, 8), y, vx: vx * R(.3, 1) + R(-30, 30), vy: R(-130, -30), vida: R(.5, 1), t: 0, col: mo.claro ? "#b9d2e4" : "#ffffff", tipo: "copo", s: R(1.5, 4), rot: 0 }); };
    function nevar(b, dt, t){
      const m = monteDe(b), h = m.h, n = m.n; let suma = 0; for (let i = 0; i < n; i++) suma += h[i];
      const tope = (b.barra ? 15 : 22) * Math.min(1.5, .6 + mo.cant * .4), falta = 1 - suma / n / tope;
      if (falta > 0) for (let i = 0; i < n; i++) h[i] += dt * 2.6 * Math.min(1, falta * 2) * (1 + .5 * Math.sin(i * .11 + 1) + .3 * Math.sin(i * .37 + t * .2));
      for (let v = 0; v < 3; v++) for (let i = 0; i < n - 1; i++) { const d = h[i] - h[i + 1]; if (Math.abs(d) > 2.3) { const q = (Math.abs(d) - 2.3) * .3 * Math.sign(d); h[i] -= q; h[i + 1] += q; } }
      // En el botón las orillas van redondeadas: lo que se amontona ahí se cae
      if (b.barra) for (let i = 0; i < 5; i++) [i, n - 1 - i].forEach(j => { const max = 3 + i * 5; if (h[j] > max) { if (h[j] - max > 1.5 && Math.random() < .3) copos(m.x + j * m.col, m.y - max, 1, j < 5 ? -40 : 40); h[j] = max; } });
      c.save(); c.beginPath(); c.moveTo(m.x, m.y + 3);
      for (let i = 0; i < n; i++) { const a = h[Math.max(0, i - 1)], z = h[Math.min(n - 1, i + 1)]; c.lineTo(m.x + (i + .5) * m.col, m.y - (a + h[i] * 2 + z) / 4); }
      c.lineTo(m.x + m.w, m.y + 3); if (b.barra) for (let i = 16; i >= 0; i--) c.lineTo(m.x + m.w * i / 16, m.y + 2 + Math.sin(i * 1.9) * 1.2 - Math.min(2, suma / n / 4)); else c.lineTo(m.x, m.y + 3);
      c.closePath(); c.fillStyle = mo.claro ? "#e3edf5" : "#f2f3f5"; c.shadowColor = "rgba(40,60,80,.4)"; c.shadowBlur = 4; c.fill(); c.restore();
    }
    // El dedo pasa de (x0, y0) a (x1, y1): quita la nieve que toca y la pone adelante
    function barrer(x0, y0, x1, y1){
      const m = monte; if (!m || !m.w) return; const dx = x1 - x0, dir = Math.sign(dx) || 1, pasos = Math.max(1, Math.ceil(Math.abs(dx) / 6));
      for (let p = 1; p <= pasos; p++) {
        const x = x0 + dx * p / pasos, y = y0 + (y1 - y0) * p / pasos, cen = (x - m.x) / m.col, rad = 20 / m.col; let q = 0;
        if (y > m.y + 34) continue;   // muy abajo del borde ya no es la nieve
        for (let i = Math.max(0, Math.floor(cen - rad)); i <= Math.min(m.n - 1, Math.ceil(cen + rad)); i++) {
          const u = (i - cen) / rad; if (Math.abs(u) > 1) continue;
          const queda = Math.max(0, m.y - (y + 16 * Math.sqrt(1 - u * u))), s = m.h[i] - queda; if (s > 0) { m.h[i] = queda; q += s; }
        }
        if (q <= 0) continue; barrido += Math.abs(dx) / pasos;
        const ancho = Math.round(22 / m.col), ini = Math.round(cen + dir * rad); let puesto = 0;
        for (let i = 0; i < ancho; i++) { const j = ini + dir * i, parte = q * 2 * (ancho - i) / (ancho * (ancho + 1)); if (j >= 0 && j < m.n && m.h[j] < 60) { m.h[j] += parte; puesto += parte; } }
        if (q > 3 && Math.random() < .5) copos(x + dir * 18, m.y - 14, puesto < q * .6 ? 3 : 1, dir * 90);
      }
    }
    // Lo que flota o cae se aparta con el viento del dedo; las luciérnagas lo siguen
    function empujar(f, p, dt){
      const dx = p.x - dedo.x, dy = p.y - dedo.y, d = Math.hypot(dx, dy) || 1;
      if (f.sigue) { if (d < 190 && d > 16) { p.ex -= dx / d * 170 * dt; p.ey -= dy / d * 170 * dt; } return; }
      const r = 56 + p.s; if (d > r) return; const g = 1 - d / r, max = 520;
      p.ex = Math.max(-max, Math.min(max, p.ex + (dedo.vx * 5 + dx / d * 700) * g * dt)); p.ey = Math.max(-max, Math.min(max, p.ey + (dedo.vy * 5 + dy / d * 700) * g * dt));
    }
    function toque(x, y){
      const f = FX[k]; if (!f) return;
      if (k === "toque") estalla(x, y, 12, ORO, "estrella");
      else if (k === "anio") estalla(x, y, 40, [uno(FIESTA), "#ffd98a"], "fuego");
      else if (f.salpica) estalla(x, y, 9, [mo.claro ? f.claro : f.col[0]], "gota");
      else if (ps && (f.truena || f.rebota)) for (let i = 0; i < ps.length; i++) {
        const p = ps[i]; if (Math.hypot(p.x - x, p.y - y) > p.s + 16) continue;
        if (f.rebota) { p.ey = -420; p.ex = R(-160, 160); continue; }
        estalla(p.x, p.y, 10, k === "hallo" ? ["#ffb35c", "#c9a6ff"] : [p.col], k === "amor" ? "corazon" : k === "hallo" ? "estrella" : "gota"); ps[i] = nace(f, i, f.m === "flota"); if (f.m === "flota") ps[i].y = -20;
      }
    }
    function cuadro(ms){
      raf = 0; const t = ms / 1000;
      if (!canvas.isConnected) { k = null; return; }
      if (antes && t - antes < .028) return anda();   // unos 30 cuadros por segundo: se ve igual y gasta menos pila
      const dt = Math.min(.05, antes ? t - antes : .016); antes = t;
      if (dedo && ms - dedo.ms > 160) dedo.vx = dedo.vy = 0; if (dedo && !dedo.baja && ms - dedo.ms > 1200) dedo = null;
      if (o.pausa && o.pausa()) { if (!borrado) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height); borrado = true; } return k ? anda() : undefined; }
      const W = mo.W = canvas.clientWidth, H = mo.H = canvas.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1), f = FX[k];
      if (!W || !H) return k ? anda() : undefined;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); borrado = !f;
      if (!f) { trozos = []; return; }
      if (f.m) {
        const n = Math.max(3, Math.round(f.q * mo.cant * Math.max(.35, Math.min(2.4, W * H / 312000))));
        ps = ps || []; const primera = !ps.length, suelo = mo.H; while (ps.length < n) ps.push(nace(f, ps.length, primera || f.m === "flota")); ps.length = n;
        for (let i = 0; i < n; i++) {
          let p = ps[i];
          // En el piso: se queda un rato (se barre con el dedo) y luego se va
          if (p.piso) {
            p.piso -= dt; p.x += p.ex * dt; p.y = Math.min(suelo - p.s * .5, p.y + (p.ey + 90) * dt); p.rot += p.ex * dt * .03;
            if (p.piso <= 0) p = ps[i] = nace(f, i);
          } else {
          if (f.m === "cae") p.y += p.v * dt; else if (f.m === "sube") p.y -= p.v * dt; else { p.x += Math.cos(p.fase + t * .3) * p.v * dt; p.y += Math.sin(p.fase * 2 + t * .4) * p.v * dt; }
          if (!f.recto) p.x += Math.sin(t * 1.1 + p.fase) * 14 * dt;
          if (f.gira) p.rot += dt * (p.r - .5) * 2.4;
          p.x += p.ex * dt; p.y += p.ey * dt;
          if (f.suelo && p.y > suelo - p.s * .5 && p.ey >= 0) { p.piso = R(5, 14); p.y = suelo - p.s * .5; }
          }
          p.ex *= 1 - 2.2 * dt; p.ey *= 1 - 2.2 * dt;
          if (dedo) empujar(f, p, dt);
          if (p.y > H + p.s * 3 || p.y < -p.s * 4 || p.x < -40 || p.x > W + 40) { p = ps[i] = nace(f, i, f.m === "flota"); }
          c.save(); c.translate(p.x, p.y); c.rotate(f.mece ? Math.sin(t + p.fase) * .35 : p.rot); c.globalAlpha = p.piso ? Math.min(.9, p.piso) : .9; c.fillStyle = mo.claro && f.claro ? f.claro : p.col;
          if (mo.claro && (f.mece || p.col === "#ffffff" && k === "patria" || p.col === "#f4efe6")) { c.shadowColor = "rgba(0,0,0,.4)"; c.shadowBlur = 4; }
          f.f(c, p.s, p, t, mo); c.restore();
        }
      }
      if (f.arriba) { const y = o.arriba ? o.arriba() : 0; if (y > -60 && y < H) { c.save(); c.translate(0, y); (f.arriba === "luces" ? luces : papel)(c, W, t, dedo && { x: dedo.x, y: dedo.y - y }); c.restore(); } }
      if (f.monton) nevar(piso(), dt, t);
      if (f.solo === "fuego" && t > sigFuego) { estalla(R(.15, .85) * W, R(.12, .6) * H, 34, [uno(FIESTA), "#ffd98a"], "fuego"); sigFuego = t + R(.7, 1.6) / mo.cant; }
      trozos = trozos.filter(b => (b.t += dt) < b.vida);
      trozos.forEach(b => {
        b.x += b.vx * dt; b.y += b.vy * dt; b.vy += (b.tipo === "fuego" ? 50 : 260) * dt; b.vx *= .97; b.rot += dt * 5;
        c.save(); c.translate(b.x, b.y); c.rotate(b.rot); c.globalAlpha = 1 - b.t / b.vida; c.fillStyle = b.col;
        if (b.tipo === "estrella") estrella(c, b.s * 1.5); else if (b.tipo === "corazon") { c.rotate(-b.rot); corazon(c, b.s); } else if (b.tipo === "confeti") c.fillRect(-b.s, -b.s * .5, b.s * 2, b.s); else bola(c, 0, 0, b.s * .6); c.restore();
      });
      // "Al agregar" y "al tocar" descansan mientras no pase nada
      if (f.m || f.arriba || f.solo === "fuego" || trozos.length) anda(); else antes = 0;
    }
    function anda(){ if (!raf) raf = requestAnimationFrame(cuadro); }
    return {
      poner(n){ n = FX[n] ? n : null; if (n === k) return; k = n; ps = null; trozos = []; monte = null; dedo = null; sigFuego = 0; antes = 0; anda(); },
      ajustar(x){ Object.assign(mo, x); }, efecto: () => k,
      agregado(){   // el cliente agregó algo: confeti, o se sacude la nieve del botón
        const b = o.barra && o.barra(); if (!b) return;
        if (k === "confe") estalla(b.x + b.w / 2, b.y - 6, 46, FIESTA, "confeti");
        else if (k === "nieve" && monte && monte.barra) for (let i = 0; i < monte.n; i++) { if (monte.h[i] > 4 && i % 6 === 0) copos(monte.x + i * monte.col, monte.y - monte.h[i], 2, 0); monte.h[i] *= .35; }
      },
// El dedo o el mouse, en coordenadas del lienzo. tipo: "baja", "mueve" o "sube"
      dedo(x, y, tipo){
        if (tipo === "sube") { if (dedo) dedo.baja = false; return; }
        const ms = performance.now(), a = dedo;
        if (tipo === "baja") barrido = 0;
        const d = a && ms > a.ms ? Math.max(8, ms - a.ms) : 16, sigue = a && tipo !== "baja" && ms - a.ms < 300;
        if (mo.jugar && k === "nieve" && sigue && Math.abs(x - a.x) < 200) barrer(a.x, a.y, x, y);
        dedo = { x, y, ms, baja: tipo === "baja" || !!(a && a.baja), vx: sigue ? Math.max(-1500, Math.min(1500, (x - a.x) / d * 1000)) : 0, vy: sigue ? Math.max(-1500, Math.min(1500, (y - a.y) / d * 1000)) : 0 };
        if (!mo.jugar) dedo = null;
        if (tipo === "baja" && (mo.jugar || k === "toque")) toque(x, y);
      },
      barrido: () => barrido,
      demo(){ if (k === "confe") estalla(mo.W / 2 || 130, (mo.H || 400) * .55, 46, FIESTA, "confeti"); else if (k === "toque") estalla(mo.W / 2 || 130, (mo.H || 400) * .5, 14, ORO, "estrella"); },
      quitar(){ cancelAnimationFrame(raf); raf = 0; k = null; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height); }
    };
  }
  // Conecta el dedo y el mouse con el motor sin estorbar: no bloquea el scroll ni los botones de abajo
  function escuchar(zona, canvas, mo){
    const en = (x, y, tipo) => { const r = canvas.getBoundingClientRect(); if (r.width) mo.dedo((x - r.left) * canvas.clientWidth / r.width, (y - r.top) * canvas.clientHeight / r.height, tipo); }, op = { passive: true };
    zona.addEventListener("pointerdown", e => en(e.clientX, e.clientY, "baja"), op);
    zona.addEventListener("pointermove", e => { if (e.pointerType === "mouse") en(e.clientX, e.clientY, "mueve"); }, op);
    zona.addEventListener("touchmove", e => { const t = e.touches[0]; if (t) en(t.clientX, t.clientY, "mueve"); }, op);   // sigue llegando aunque la página se esté deslizando
    ["pointerup", "touchend", "touchcancel"].forEach(n => zona.addEventListener(n, () => mo.dedo(0, 0, "sube"), op));
  }
  // Dibujito fijo de cada efecto para el panel (48 × 48)
  function miniatura(canvas, k, textos){
    const f = FX[k]; if (!f) return; canvas.width = canvas.height = 96; const c = canvas.getContext("2d"), mo = { W: 48, H: 48, comidas: comidas(textos) }; c.scale(2, 2);
    const pon = (x, y, r, col, fn) => { c.save(); c.translate(x, y); c.rotate(r); c.fillStyle = col; fn(); c.restore(); };
    if (f.arriba === "luces") { c.scale(.6, .6); c.translate(-15, 22); return luces(c, 128, null); }
    if (f.arriba === "papel") { c.scale(.5, .5); c.translate(-24, 28); return papel(c, 144, null); }
    if (f.solo === "fuego") { for (let i = 0; i < 12; i++) [8, 13, 18].forEach(r => pon(24 + Math.cos(i * TAU / 12) * r, 24 + Math.sin(i * TAU / 12) * r, 0, FIESTA[i % 5], () => bola(c, 0, 0, r / 9))); return; }
    if (f.solo) { [[14, 15], [32, 12], [23, 26], [11, 34], [36, 32]].forEach(([x, y], i) => pon(x, y, i, FIESTA[i], () => k === "toque" ? estrella(c, 7) : c.fillRect(-5, -2.5, 10, 5))); return; }
    const s = { nieve: 3.4, luci: 3, vapor: 13, lluvia: 7 }[k] || 8;
    [[15, 15, .4], [34, 20, -.5], [20, 35, .2]].forEach(([x, y, r], i) => pon(x, y, f.gira ? r : 0, f.col[i % f.col.length], () => f.f(c, s * (i === 1 ? 1 : .85), { i, col: f.col[i % f.col.length], r: [.2, .5, .9][i], fase: 1.5, y: 48 }, 0, mo)));
  }

  /* ---------- En el menú del cliente ---------- */
  // ¿El fondo es claro? Sirve para pintar la nieve azulita donde el blanco no se vería
  function fondoClaro(el){
    try { const x = document.createElement("canvas"); x.width = x.height = 1; const c = x.getContext("2d"); c.fillStyle = getComputedStyle(el).backgroundColor; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return d[3] < 20 || (d[0] * .299 + d[1] * .587 + d[2] * .114) > 140; } catch (e) { return true; }
  }
  function montar({ tienda, slug, lang = () => "es", textos }){
    const k = elegir(tienda); if (!k) return null;
    const f = FX[k], cf = config(tienda), CL = "menuqr-efecto-no-" + slug, quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let guardado = null; try { guardado = localStorage.getItem(CL); } catch (e) {}
    // Quien pidió menos movimiento en su teléfono empieza sin efecto, pero lo puede prender
    let visto = guardado === "si-" + k ? true : guardado === k ? false : !quieto;
    const st = document.createElement("style");
    st.textContent = `.efx-lienzo{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:8}.hero-top{flex-wrap:wrap}.efx-guirnalda .hero>.wrap{padding-top:54px}.efx-btn{min-height:36px}@media print{.efx-lienzo{display:none}}`;
    document.head.appendChild(st);
    const cv = document.createElement("canvas"); cv.className = "efx-lienzo"; cv.setAttribute("aria-hidden", "true"); document.body.appendChild(cv);
    const $ = id => document.getElementById(id), hero = document.querySelector(".hero"), flota = $("flota"), velo = $("velo");
    const mo = motor(cv, {
      cant: cf.cant, jugar: cf.jugar, textos, claro: fondoClaro(document.body),
      barra: () => { if (!flota || !flota.classList.contains("ver")) return null; const r = flota.getBoundingClientRect(); return r.width ? { x: r.left, y: r.top, w: r.width } : null; },
      arriba: () => hero ? hero.getBoundingClientRect().top : 0,
      pausa: () => !!velo && velo.classList.contains("ver")   // con una hoja abierta (producto, pedido) no estorba ni gasta
    });
    const b = document.createElement("button"); b.type = "button"; b.className = "cta-top efx-btn";
    const pinta = () => {
      const en = lang() === "en";
      b.textContent = `${f.e} ${visto ? (en ? "Hide" : "Quitar") : (en ? "Show" : "Ver")}`;
      b.setAttribute("aria-label", (visto ? (en ? "Hide effect: " : "Quitar el efecto: ") : (en ? "Show effect: " : "Ver el efecto: ")) + (en ? f.en : f.n));
      document.body.classList.toggle("efx-guirnalda", visto && !!f.arriba); mo.poner(visto ? k : null);
    };
    b.onclick = () => { visto = !visto; try { localStorage.setItem(CL, visto ? "si-" + k : k); } catch (e) {} pinta(); };
    const top = document.querySelector(".hero-top"); if (top) top.insertBefore(b, top.firstChild);
    document.addEventListener("menuqr:agregado", () => setTimeout(() => mo.agregado(), 280));   // espera a que suba el botón "Ver mi pedido"
if (cf.jugar || k === "toque") escuchar(window, cv, mo);
    // Mover la nieve que está sobre "Ver mi pedido" no debe abrir el pedido; un toque normal sí
    document.addEventListener("click", e => { if (visto && mo.barrido() > 14 && flota && flota.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    new MutationObserver(pinta).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    pinta(); return { efecto: k, motor: mo };
  }
  return { FX, CLAVES, GRUPOS, config, elegir, permitido, grupoOn, hoy, comidas, motor, escuchar, miniatura, montar };
})();
