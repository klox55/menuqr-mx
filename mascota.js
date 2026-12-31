/* Mascota de la tienda, "Nuestra historia" y "¿De qué está hecho?".
   Lo usan el menú (index.html), la página de historia (nosotros.html), el panel y el registro.
   Se guarda en tiendas.mascota y tiendas.historia (migración 19). */
window.MASCOTA = (() => {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const color = (v, d) => typeof v === "string" && /^#[0-9a-f]{3,8}$/i.test(v) ? v : d;
  const urlOk = u => typeof u === "string" && /^(https:\/\/|data:image\/)/i.test(u);
  const tx = (o, l) => typeof o === "string" ? o : (o && (o[l] || o.es)) || "";
  // Números al azar que se repiten igual (para que los ingredientes no "brinquen" de lugar)
  const azar = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* ---------- Tipos de mascota ---------- */
  const TIPOS = {
    cafe: { nombre: "Tacita", emoji: "☕", nombreDef: "Tacita", pista: /caf[eé]|coffee|espresso|cafeter|barista|\bt[eé]\b|matcha|frapp/i, jugueteo: "temblor", sonido: "burbujas", forma: "taza" },
    hamburguesa: { nombre: "Hamburguesa", emoji: "🍔", nombreDef: "Burgui", pista: /hambur|burger|smash/i, jugueteo: "aplastar", sonido: "boing", forma: "hamburguesa" },
    pizza: { nombre: "Pizza", emoji: "🍕", nombreDef: "Pizzi", pista: /pizz/i, jugueteo: "giro", sonido: "campanita", forma: "pizza" },
    taco: { nombre: "Taco", emoji: "🌮", nombreDef: "Taquito", pista: /taco|taquer|pastor|birria|suadero|carnitas/i, jugueteo: "baile", sonido: "risita", forma: "taco" },
    generico: { nombre: "Estrellita", emoji: "⭐", nombreDef: "Estrellita", pista: null, jugueteo: "brinco", sonido: "pop", forma: null },
    propia: { nombre: "Mi propio dibujo o logo", emoji: "🖼️", nombreDef: "", pista: null, jugueteo: "brinco", sonido: "pop", forma: null }
  };
  // Adivina el tipo por el nombre de la tienda y sus categorías
  function adivinar(textos){
    // Primero el nombre de la tienda; si no dice nada, lo que más se repite en las categorías
    const L = (textos || []).map(x => String(x || "")), orden = ["taco", "pizza", "hamburguesa", "cafe"];
    for (const k of orden) if (TIPOS[k].pista.test(L[0] || "")) return k;
    let mejor = "generico", max = 0;
    orden.forEach(k => { const n = L.slice(1).filter(x => TIPOS[k].pista.test(x)).length; if (n > max) { max = n; mejor = k; } });
    return mejor;
  }
  const tipoDe = m => TIPOS[m && m.tipo] && (m.tipo !== "propia" || urlOk(m.imagen)) ? m.tipo : "generico";

  // Carita: ojos que parpadean, cachetes y sonrisa
  const cara = (x, y, s = 1) => `<g class="m-cara"><g class="m-ojos"><ellipse cx="${x - 12 * s}" cy="${y}" rx="${3.8 * s}" ry="${4.8 * s}" fill="#2b1d14"/><ellipse cx="${x + 12 * s}" cy="${y}" rx="${3.8 * s}" ry="${4.8 * s}" fill="#2b1d14"/><circle cx="${x - 10.6 * s}" cy="${y - 1.8 * s}" r="${1.4 * s}" fill="#fff"/><circle cx="${x + 13.4 * s}" cy="${y - 1.8 * s}" r="${1.4 * s}" fill="#fff"/></g>
    <ellipse cx="${x - 20 * s}" cy="${y + 7 * s}" rx="${4.6 * s}" ry="${2.8 * s}" fill="#ff7f7f" opacity=".5"/><ellipse cx="${x + 20 * s}" cy="${y + 7 * s}" rx="${4.6 * s}" ry="${2.8 * s}" fill="#ff7f7f" opacity=".5"/>
    <path class="m-boca" d="M${x - 6 * s} ${y + 6 * s}q${6 * s} ${6.5 * s} ${12 * s} 0" fill="none" stroke="#2b1d14" stroke-width="${2.6 * s}" stroke-linecap="round"/></g>`;
  // Dónde va la cabeza (para el gorro) y los ojos (para los lentes y el bigote) de cada tipo
  const ANCLA = { cafe: [60, 33, 60, 77, .9], hamburguesa: [60, 21, 60, 45, .9], pizza: [60, 18, 60, 52, .8], taco: [60, 34, 60, 75, .85], generico: [60, 22, 60, 62, .8] };
  function accesorio(a, tipo, c){
    const [hx, hy, ex, ey, s] = ANCLA[tipo] || ANCLA.generico;
    if (a === "gorro") return `<g transform="translate(${hx - 20} ${hy - 30})"><g fill="#fff" stroke="#e2d8cc" stroke-width="1.6"><circle cx="9" cy="14" r="9"/><circle cx="20" cy="9" r="11"/><circle cx="31" cy="14" r="9"/><rect x="5" y="16" width="30" height="13" rx="2"/></g></g>`;
    if (a === "gorra") return `<g transform="translate(${hx - 22} ${hy - 16})"><path d="M2 16Q4 0 22 0Q40 0 42 16Z" fill="${c}"/><path d="M30 14h22q2 0 0 3H28z" fill="${c}" opacity=".85"/><circle cx="22" cy="1" r="2.4" fill="#fff" opacity=".8"/></g>`;
    if (a === "mono") return `<g transform="translate(${hx + 14} ${hy - 6})"><path d="M0 8L-12 0V16Z" fill="${c}"/><path d="M0 8L12 0V16Z" fill="${c}"/><circle cx="0" cy="8" r="3.6" fill="${c}" stroke="#fff" stroke-width="1"/></g>`;
    if (a === "lentes") return `<g transform="translate(${ex} ${ey})"><rect x="${-20 * s}" y="${-6 * s}" width="${15 * s}" height="${11 * s}" rx="${4 * s}" fill="#1d1d1f"/><rect x="${5 * s}" y="${-6 * s}" width="${15 * s}" height="${11 * s}" rx="${4 * s}" fill="#1d1d1f"/><path d="M${-5 * s} ${-2 * s}h${10 * s}" stroke="#1d1d1f" stroke-width="${2 * s}"/><path d="M${-17 * s} ${-3 * s}l${5 * s} 0" stroke="#fff" stroke-width="${1.4 * s}" opacity=".6"/></g>`;
    if (a === "bigote") return `<path transform="translate(${ex} ${ey + 8 * s}) scale(${s})" d="M0 0q-6-5-13-1q-5 3-11 0q5 9 13 6q7-2 11-5q4 3 11 5q8 3 13-6q-6 3-11 0q-7-4-13 1z" fill="#3a2414"/>`;
    return "";
  }
  // Disfraces de temporada: "auto" se pone solo según la fecha (hora de México); también se puede elegir uno fijo o "no"
  const DISFRACES = { auto: "🗓️ Automático según la fecha", no: "Sin disfraz", navidad: "🎅 Navidad (gorro)", muertos: "🌼 Día de Muertos (corona de cempasúchil)", sanvalentin: "💘 San Valentín (corazones)", patrias: "🇲🇽 Fiestas patrias (banderita)" };
  function disfrazHoy(m){
    const d = m && m.disfraz; if (d === "no") return null; if (d && d !== "auto") return DISFRACES[d] ? d : null;
    let mes, dia; try { const f = new Intl.DateTimeFormat("en-US", { timeZone: "America/Mexico_City", month: "numeric", day: "numeric" }).formatToParts(new Date()); mes = +f.find(x => x.type === "month").value; dia = +f.find(x => x.type === "day").value; } catch (e) { const x = new Date(); mes = x.getMonth() + 1; dia = x.getDate(); }
    if ((mes === 12 && dia >= 1) || (mes === 1 && dia <= 6)) return "navidad";
    if ((mes === 10 && dia >= 28) || (mes === 11 && dia <= 2)) return "muertos";
    if (mes === 2 && dia >= 7 && dia <= 14) return "sanvalentin";
    if (mes === 9 && dia <= 16) return "patrias";
    return null;
  }
  function disfraz(dz, tipo){
    const [hx, hy] = ANCLA[tipo] || ANCLA.generico;
    if (dz === "navidad") return `<g transform="translate(${hx - 24} ${hy - 30})"><path d="M2 26Q10 2 30 1Q46 1 52 14L44 18Q38 9 30 10Q18 12 14 26Z" fill="#d62f2f"/><circle cx="50" cy="17" r="5.5" fill="#fff"/><rect x="0" y="22" width="34" height="9" rx="4.5" fill="#fff"/></g>`;
    if (dz === "muertos") return `<g transform="translate(${hx} ${hy - 4})">${[-22, -11, 0, 11, 22].map((x, i) => `<circle cx="${x}" cy="${Math.abs(x) / 3}" r="${i % 2 ? 5.2 : 6.4}" fill="${i % 2 ? "#ff9e1b" : "#f57c00"}"/><circle cx="${x}" cy="${Math.abs(x) / 3}" r="2" fill="#b34700"/>`).join("")}</g>`;
    if (dz === "sanvalentin") return `<g fill="#e5364f"><path transform="translate(${hx + 22} ${hy - 12}) scale(.9)" d="M0 4C0-2 8-2 8 4C8-2 16-2 16 4C16 10 8 14 8 16C8 14 0 10 0 4Z"/><path transform="translate(${hx - 36} ${hy - 4}) scale(.6)" d="M0 4C0-2 8-2 8 4C8-2 16-2 16 4C16 10 8 14 8 16C8 14 0 10 0 4Z"/></g>`;
    if (dz === "patrias") return `<g transform="translate(${hx + 18} ${hy - 26})"><rect x="0" y="0" width="1.8" height="30" fill="#8a6a4a"/><rect x="1.8" y="1" width="7" height="13" fill="#0b7a3e"/><rect x="8.8" y="1" width="7" height="13" fill="#fff"/><rect x="15.8" y="1" width="7" height="13" fill="#ce1126"/><circle cx="12.3" cy="7.5" r="1.8" fill="#8a5a2b"/></g>`;
    return "";
  }
  const SVG = {
    cafe: c => `<ellipse cx="60" cy="107" rx="46" ry="8" fill="#e6d6bf"/><ellipse cx="60" cy="104" rx="36" ry="5" fill="#f2e7d6"/>
      <g class="m-vapor" fill="none" stroke="#cdbba6" stroke-width="3.2" stroke-linecap="round"><path d="M46 28c-5-6 5-10 0-17"/><path d="M60 26c-5-6 5-10 0-17"/><path d="M74 28c-5-6 5-10 0-17"/></g>
      <path d="M90 51c16 0 16 30-3 30" fill="none" stroke="#d9c9b4" stroke-width="12" stroke-linecap="round"/><path d="M90 51c16 0 16 30-3 30" fill="none" stroke="#fffaf2" stroke-width="7" stroke-linecap="round"/>
      <path d="M25 37h70l-7 55q-2 10-12 10H44q-10 0-12-10z" fill="#fffaf2" stroke="#d9c9b4" stroke-width="2.5"/>
      <path d="M27.4 55h65.2l-1.5 11H28.9z" fill="${c}"/>
      <ellipse cx="60" cy="37" rx="35" ry="7" fill="#6b3f24" stroke="#d9c9b4" stroke-width="2.5"/><ellipse cx="54" cy="36" rx="12" ry="2.2" fill="#a26a43" opacity=".7"/>`,
    hamburguesa: () => `<ellipse cx="60" cy="108" rx="44" ry="6" fill="rgba(0,0,0,.1)"/>
      <rect x="22" y="86" width="76" height="18" rx="9" fill="#e5a04e"/>
      <rect x="17" y="73" width="86" height="15" rx="7.5" fill="#6d3a1f"/>
      <path d="M18 68h84v3l-6 9-6-6-7 8-6-7-7 8-6-7-7 8-6-7-7 8-6-7-7 8-6-7z" fill="#ffc83a"/>
      <path d="M15 64q6 7 12 0t12 0 12 0 12 0 12 0 12 0 12 0q4 3 3 7H15q-2-4 0-7z" fill="#79bf45"/>
      <path d="M18 65Q18 19 60 19Q102 19 102 65Z" fill="#f2b15a"/><path d="M26 58Q27 32 50 25" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="5" stroke-linecap="round"/>
      <g fill="#fff3d6"><ellipse cx="44" cy="29" rx="2.8" ry="1.5" transform="rotate(-25 44 29)"/><ellipse cx="62" cy="25" rx="2.8" ry="1.5"/><ellipse cx="80" cy="30" rx="2.8" ry="1.5" transform="rotate(25 80 30)"/><ellipse cx="34" cy="40" rx="2.8" ry="1.5" transform="rotate(-40 34 40)"/><ellipse cx="88" cy="42" rx="2.8" ry="1.5" transform="rotate(40 88 42)"/></g>`,
    pizza: () => `<ellipse cx="60" cy="111" rx="22" ry="4.5" fill="rgba(0,0,0,.1)"/>
      <path d="M17 29Q60 13 103 29L63 105Q60 111 57 105Z" fill="#ffd45e"/>
      <path d="M48 80q-2 10 2 14q3-4 1-14z" fill="#ffd45e"/>
      <path d="M17 29Q60 13 103 29" fill="none" stroke="#db9244" stroke-width="13" stroke-linecap="round"/><path d="M24 25Q60 13 96 25" fill="none" stroke="#efb565" stroke-width="3" stroke-linecap="round" opacity=".8"/>
      <g fill="#cf4b35"><circle cx="34" cy="41" r="6.5"/><circle cx="87" cy="41" r="6"/><circle cx="62" cy="88" r="5.5"/><circle cx="45" cy="70" r="4.6"/></g><g fill="#a8321f" opacity=".5"><circle cx="32" cy="40" r="1.4"/><circle cx="89" cy="40" r="1.3"/><circle cx="61" cy="87" r="1.2"/></g>`,
    taco: () => `<ellipse cx="60" cy="108" rx="44" ry="6" fill="rgba(0,0,0,.1)"/>
      <path d="M13 58q2-16 14-11q4-12 15-6q6-11 17-4q9-9 17 2q11-6 16 5q11-2 12 14z" fill="#79bf45"/>
      <path d="M19 60q5-11 14-6q7-8 15-2q8-8 15 0q8-7 15 1q9-6 14 7z" fill="#8a4a26"/>
      <g fill="#e2463a"><circle cx="31" cy="49" r="4"/><circle cx="66" cy="44" r="4"/><circle cx="90" cy="51" r="3.6"/></g><g fill="#fff"><rect x="47" y="47" width="5" height="4" rx="1"/><rect x="78" y="48" width="5" height="4" rx="1"/></g>
      <path d="M11 58A49 47 0 0 0 109 58Q60 66 11 58Z" fill="#f4c96b" stroke="#d99f45" stroke-width="2.5"/>
      <g fill="#d99f45" opacity=".45"><ellipse cx="30" cy="80" rx="3" ry="2"/><ellipse cx="88" cy="84" rx="2.6" ry="1.8"/><ellipse cx="70" cy="98" rx="2.2" ry="1.6"/><ellipse cx="42" cy="96" rx="2" ry="1.4"/></g>`,
    generico: c => `<ellipse cx="60" cy="110" rx="32" ry="5" fill="rgba(0,0,0,.1)"/><path d="M60 12l14 29 32 4-23 22 6 32-29-15-29 15 6-32-23-22 32-4z" fill="${c}" stroke="${c}" stroke-width="9" stroke-linejoin="round"/><path d="M60 22l9 20" stroke="#fff" stroke-opacity=".45" stroke-width="4" stroke-linecap="round"/>`
  };
  const COLOR_DEF = { cafe: "#1f5a57", hamburguesa: "#d9472b", pizza: "#2d8a4e", taco: "#e0a21b", generico: "#ffc23d", propia: "#1f5a57" };
  function svgMascota(m, extra = ""){
    m = m || {}; const tipo = tipoDe(m), c = color(m.color, COLOR_DEF[tipo]);
    if (tipo === "propia") return `<img class="m-img${extra ? " " + extra : ""}" src="${esc(m.imagen)}" alt="" draggable="false">`;
    const [, , ex, ey, s] = ANCLA[tipo];
    const dz = disfrazHoy(m), acc = dz && ["gorro", "gorra", "mono"].includes(m.accesorio) && dz !== "sanvalentin" ? "" : accesorio(m.accesorio, tipo, c);
    return `<svg class="m-svg${extra ? " " + extra : ""}" viewBox="0 0 120 120" aria-hidden="true">${SVG[tipo](c)}${cara(ex, ey, s)}${acc}${dz ? disfraz(dz, tipo) : ""}</svg>`;
  }

  /* ---------- Sonidos cortitos (se hacen en el momento, sin archivos) ---------- */
  const SONIDOS = { pop: "Pop", boing: "Boing", campanita: "Campanita", burbujas: "Burbujas", risita: "Risita" };
  let ac = null;
  function sonar(nombre){
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume();
      const t0 = ac.currentTime, nota = (f, ini, dur, tipo = "sine", vol = .18, f2) => {
        const o = ac.createOscillator(), g = ac.createGain(); o.type = tipo; o.connect(g); g.connect(ac.destination);
        o.frequency.setValueAtTime(f, t0 + ini); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + ini + dur);
        g.gain.setValueAtTime(.0001, t0 + ini); g.gain.exponentialRampToValueAtTime(vol, t0 + ini + .015); g.gain.exponentialRampToValueAtTime(.0001, t0 + ini + dur);
        o.start(t0 + ini); o.stop(t0 + ini + dur + .02);
      };
      if (nombre === "boing") nota(180, 0, .45, "triangle", .22, 520);
      else if (nombre === "campanita") { nota(1318, 0, .5, "sine", .14); nota(1760, .08, .6, "sine", .1); }
      else if (nombre === "burbujas") [0, .07, .15, .22].forEach((d, i) => nota(420 + i * 90, d, .09, "sine", .14, 900 + i * 120));
      else if (nombre === "risita") [0, .1, .2, .3].forEach((d, i) => nota(760 - i * 40, d, .08, "square", .05, 980 - i * 40));
      else nota(520, 0, .12, "sine", .2, 1100);
    } catch (e) {}
  }

  /* ---------- Estilos (se agregan una vez) ---------- */
  const CSS = `
.m-svg .m-ojos{transform-box:fill-box;transform-origin:center;animation:mParp 4.6s infinite}
.m-svg .m-vapor path{animation:mVapor 2.6s ease-in-out infinite;opacity:.0}
.m-svg .m-vapor path:nth-child(2){animation-delay:.6s}.m-svg .m-vapor path:nth-child(3){animation-delay:1.2s}
@keyframes mParp{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.12)}}
@keyframes mVapor{0%{opacity:0;transform:translateY(6px)}40%{opacity:.9}100%{opacity:0;transform:translateY(-8px)}}
.msc{position:fixed;right:12px;bottom:max(14px,env(safe-area-inset-bottom));z-index:7;transition:bottom .25s ease,top .25s ease,left .25s ease,opacity .25s ease,transform .25s ease}
.msc,.msc *,.msc-juego,.msc-juego *{-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
.msc ::selection,.msc-juego ::selection{background:transparent}
.msc.escondida{display:none}
.msc.arrastrando{transition:none}
.msc.arrastrando .msc-btn{animation:none;filter:drop-shadow(0 14px 16px rgba(0,0,0,.3))}
.msc.arrastrando .msc-btn .m-svg,.msc.arrastrando .msc-btn .m-img{transform:scale(1.12)}
.msc.regresa .msc-btn{animation:mRegresa .8s cubic-bezier(.3,1.6,.5,1)}
@keyframes mRegresa{from{transform:translateY(60px) scale(.3);opacity:0}}
.msc-x{position:absolute;top:-7px;right:-7px;z-index:1;width:22px;height:22px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.95);color:#6b5d50;font:700 15px/22px system-ui,sans-serif;box-shadow:0 1px 5px rgba(0,0,0,.25);cursor:pointer;opacity:.8;outline:none}
.msc-x:before{content:"";position:absolute;inset:-9px}
.msc-x:focus-visible{opacity:1;box-shadow:0 0 0 3px #fff,0 0 0 5px rgba(0,0,0,.45)}
.msc.izq .msc-x{right:auto;left:-7px}
.msc.abajo .msc-globo{bottom:auto;top:calc(100% + 8px);transform-origin:top right}
.msc.abajo.izq .msc-globo{transform-origin:top left}
.msc.abajo .msc-globo:after{top:auto;bottom:100%;border-top-color:transparent;border-bottom-color:#fff}
.msc.izq{right:auto;left:12px}
.msc.oculta{opacity:0;pointer-events:none;transform:translateY(20px)}
.msc-btn{display:block;width:var(--msc-tam,66px);height:var(--msc-tam,66px);border:0;background:none!important;padding:0;cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;-webkit-user-drag:none;outline:none;box-shadow:none;appearance:none;-webkit-appearance:none;filter:drop-shadow(0 6px 10px rgba(0,0,0,.2));animation:mFlota 3.4s ease-in-out infinite}
.msc-btn::-moz-focus-inner{border:0}
.msc-btn:focus,.msc-btn:active{outline:none;background:none}
.msc-btn:focus-visible{outline:none;filter:drop-shadow(0 0 3px #fff) drop-shadow(0 0 6px rgba(0,0,0,.35)) drop-shadow(0 6px 10px rgba(0,0,0,.2))}
.msc-btn svg,.msc-btn img{pointer-events:none;-webkit-user-drag:none}
.msc-btn .m-svg,.msc-btn .m-img{width:100%;height:100%;display:block;transform:rotate(var(--incl,0deg));transition:transform .35s ease}
.m-img{border-radius:50%;object-fit:cover;border:3px solid #fff;background:#fff}
.msc-btn.apreta .m-svg,.msc-btn.apreta .m-img{transform:scale(1.08,.86);transition:transform .12s ease}
@keyframes mFlota{0%,100%{translate:0 0}50%{translate:0 -5px}}
.j-brinco{animation:jBrinco .9s cubic-bezier(.3,1.6,.5,1)}
.j-giro{animation:jGiro 1s ease-in-out}
.j-aplastar{animation:jAplastar .9s ease}
.j-temblor{animation:jTemblor .7s linear}
.j-baile{animation:jBaile 1.1s ease-in-out}
@keyframes jBrinco{0%{transform:translateY(0)}30%{transform:translateY(-38px) rotate(-8deg)}55%{transform:translateY(0) scale(1.1,.88)}75%{transform:translateY(-12px)}100%{transform:none}}
@keyframes jGiro{0%{transform:rotate(0)}70%{transform:rotate(380deg) scale(1.1)}100%{transform:rotate(360deg)}}
@keyframes jAplastar{0%{transform:none}20%{transform:scale(1.25,.7)}40%{transform:scale(.8,1.25) translateY(-10px)}60%{transform:scale(1.12,.9)}80%{transform:scale(.97,1.04)}100%{transform:none}}
@keyframes jTemblor{0%,100%{transform:none}10%,50%,90%{transform:translateX(-4px) rotate(-6deg)}30%,70%{transform:translateX(4px) rotate(6deg)}}
@keyframes jBaile{0%,100%{transform:none}20%{transform:rotate(-14deg) translateY(-6px)}40%{transform:rotate(12deg)}60%{transform:rotate(-10deg) translateY(-8px)}80%{transform:rotate(8deg)}}
.msc-chispa{position:absolute;left:50%;top:30%;font-size:18px;pointer-events:none;animation:mChispa 1.1s ease-out forwards}
@keyframes mChispa{0%{opacity:0;transform:translate(-50%,0) scale(.4)}20%{opacity:1}100%{opacity:0;transform:translate(calc(-50% + var(--dx,0px)),-70px) scale(1.1) rotate(var(--rot,0deg))}}
.msc-globo{position:absolute;bottom:calc(100% + 8px);right:0;width:max-content;max-width:min(270px,calc(100vw - 28px));background:#fff;color:#2b2118;border-radius:16px;padding:10px 32px 10px 13px;box-shadow:0 10px 28px rgba(0,0,0,.2);font:500 14px/1.38 var(--f-txt,system-ui),system-ui,sans-serif;text-align:left;transform-origin:bottom right;animation:mGlobo .35s cubic-bezier(.3,1.5,.5,1)}
.msc.izq .msc-globo{right:auto;left:0;transform-origin:bottom left}
.msc-preg{display:grid;gap:6px;margin-top:8px}
.msc-preg button{border:1px solid #e6dccd;background:#fffaf2;color:#2b2118;border-radius:12px;padding:8px 10px;font:600 13px/1.3 var(--f-txt,system-ui),system-ui,sans-serif;text-align:left;cursor:pointer}
.msc-preg button:hover{border-color:var(--top,#1f5a57)}
.msc-globo:after{content:"";position:absolute;top:100%;right:24px;border:8px solid transparent;border-top-color:#fff}
.msc.izq .msc-globo:after{right:auto;left:24px}
.msc-globo .x{position:absolute;top:2px;right:2px;width:30px;height:30px;border:0;background:none;font-size:18px;color:#8a7b6c;cursor:pointer;border-radius:50%}
.msc-globo .acc{display:inline-block;margin-top:7px;border:0;border-radius:99px;background:var(--top,#1f5a57);color:#fff;font:700 13px/1 system-ui,sans-serif;padding:8px 13px;cursor:pointer}
@keyframes mGlobo{from{opacity:0;transform:scale(.6) translateY(10px)}to{opacity:1;transform:none}}
.msc-velo{position:fixed;inset:0;z-index:60;background:rgba(20,14,8,.55);display:flex;align-items:flex-end;justify-content:center;animation:mFade .2s ease}
@keyframes mFade{from{opacity:0}}
.msc-hoja{position:relative;background:var(--papel,#fffaf2);color:var(--ink,#2b2118);width:min(560px,100%);max-height:92vh;overflow:auto;overscroll-behavior:contain;border-radius:22px 22px 0 0;padding:0 0 max(18px,env(safe-area-inset-bottom));animation:mSube .28s ease}
@media(min-width:700px){.msc-velo{align-items:center}.msc-hoja{border-radius:22px;max-height:88vh}}
@keyframes mSube{from{transform:translateY(40px);opacity:.4}}
.msc-hoja .cerrar-h{position:absolute;top:10px;right:10px;z-index:2;width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.92);font-size:22px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.15)}
.msc-hoja .sonido-h{position:absolute;top:10px;right:58px;z-index:2;width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.92);font-size:18px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.15)}
.h-portada{height:170px;background:var(--top,#1f5a57) center/cover no-repeat;border-radius:22px 22px 0 0}
.h-portada.sin{height:84px;background:linear-gradient(135deg,var(--top,#1f5a57),var(--mango,#b98a5e))}
.h-cab{display:flex;gap:12px;align-items:flex-end;padding:0 18px;margin-top:-40px;position:relative}
.h-cab .m-svg,.h-cab .m-img{width:86px;height:86px;flex:none;filter:drop-shadow(0 6px 10px rgba(0,0,0,.2))}
.h-cab .h-tit{padding-bottom:4px}
.h-cab h2{margin:0;font:700 calc(22px * var(--esc-tit,1))/1.2 var(--f-tit,Lora),Georgia,serif;color:var(--cafe,#5a3a26)}
.h-cab small{color:var(--mute,#7a6a5c);font-weight:600}
.h-cuerpo{padding:12px 18px 0}
.h-cuerpo p{line-height:1.55;margin:0 0 10px;white-space:pre-line}
.h-fotos{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:8px 0 12px}
.h-fotos img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:12px}
.h-acc{display:grid;gap:8px;margin:12px 0 4px}
.h-btn{display:flex;align-items:center;justify-content:center;gap:8px;min-height:48px;border-radius:14px;border:0;background:var(--top,#1f5a57);color:#fff;font:700 15px/1.2 var(--f-txt,Figtree),system-ui,sans-serif;text-decoration:none;cursor:pointer;padding:10px 16px}
.h-btn.sec{background:var(--papel,#fffaf2);color:var(--cafe,#5a3a26);border:1.5px solid var(--line,#eadfcd)}
.h-desde{display:inline-block;background:var(--soft,#f1e8d9);border-radius:99px;padding:4px 11px;font-size:13px;font-weight:700;color:var(--cafe,#5a3a26);margin:0 0 10px}
.hz{margin:6px 0 8px}
.hz-chips{display:flex;gap:6px;overflow-x:auto;padding:2px 2px 8px;scrollbar-width:none}
.hz-chips::-webkit-scrollbar{display:none}
.hz-chips button{flex:none;border:1.5px solid var(--line,#eadfcd);background:var(--papel,#fffaf2);color:var(--cafe,#5a3a26);border-radius:99px;padding:8px 13px;font:600 14px/1 var(--f-txt,Figtree),system-ui,sans-serif;cursor:pointer;min-height:38px}
.hz-chips button[aria-pressed=true]{background:var(--top,#1f5a57);border-color:var(--top,#1f5a57);color:#fff}
.hz-esc{background:radial-gradient(circle at 40% 40%,#fff,var(--soft,#f1e8d9));border-radius:18px;padding:6px}
.hz-esc svg{display:block;width:100%;height:auto;overflow:visible}
.hz-esc text{font:600 12.5px var(--f-txt,Figtree),system-ui,sans-serif;fill:#3b2a1c}
.hz-ini .hz-cae{transform:translateY(-140px);opacity:0}
.hz-ini .hz-llena{transform:scaleY(0)}
.hz-ini .hz-pop{transform:scale(0);opacity:0}
.hz-ini .hz-et{opacity:0;transform:translateX(8px)}
.hz-cae{transition:transform .55s cubic-bezier(.3,1.35,.5,1),opacity .25s ease}
.hz-llena{transform-box:fill-box;transform-origin:50% 100%;transition:transform .6s cubic-bezier(.4,0,.3,1)}
.hz-pop{transform-box:fill-box;transform-origin:center;transition:transform .35s cubic-bezier(.3,1.6,.5,1),opacity .2s}
.hz-et{transition:opacity .35s ease,transform .35s ease}
.hz-vacio{padding:24px;text-align:center;color:var(--mute,#7a6a5c)}
.hz-nota{font-size:13px;color:var(--mute,#7a6a5c);margin:6px 2px 0;text-align:center}
.msc-confeti{position:fixed;inset:0;pointer-events:none;z-index:90;overflow:hidden}
.msc-confeti i{position:absolute;top:-20px;display:block;animation:mConf 2s cubic-bezier(.2,.6,.4,1) forwards}
@keyframes mConf{to{transform:translate(var(--dx,0),110vh) rotate(var(--rot,360deg))}}
.msc-premio{text-align:center;padding:24px 20px max(20px,env(safe-area-inset-bottom))}
.pr-regalo{position:relative;height:112px;display:flex;justify-content:center;align-items:flex-end}
.pr-regalo .m-svg,.pr-regalo .m-img{width:98px;height:98px;filter:drop-shadow(0 8px 12px rgba(0,0,0,.2));animation:prSale .8s .75s cubic-bezier(.3,1.6,.5,1) both}
.pr-caja{position:absolute;bottom:4px;font-size:66px;line-height:1;animation:prCaja 1s ease both}
@keyframes prCaja{0%{transform:scale(.4)}30%{transform:scale(1.1) rotate(-10deg)}50%{transform:scale(1.1) rotate(10deg)}70%{opacity:1;transform:scale(1.15)}100%{opacity:0;transform:scale(1.6)}}
@keyframes prSale{from{transform:translateY(34px) scale(.2);opacity:0}}
.msc-premio h2{margin:10px 0 4px;font:800 calc(24px * var(--esc-tit,1))/1.2 var(--f-tit,Lora),Georgia,serif;color:var(--cafe,#5a3a26)}
.msc-premio p{margin:0 0 6px;line-height:1.45}
.pr-ticket{margin:14px auto 10px;max-width:300px;border:2.5px dashed var(--top,#1f5a57);border-radius:16px;padding:12px;display:grid;gap:2px;background:var(--soft,#f1e8d9);user-select:text;-webkit-user-select:text}
.pr-ticket small{color:var(--mute,#7a6a5c);font-weight:700}
.pr-ticket b{font:800 30px/1.15 ui-monospace,Menlo,monospace;letter-spacing:3px;color:var(--ink,#2b2118)}
.pr-ticket span{font:800 18px/1 var(--f-txt,Figtree),system-ui,sans-serif;color:var(--top,#1f5a57)}
.pr-nota{font-size:13px;color:var(--mute,#7a6a5c)}
.msc-juego{position:fixed;left:0;right:0;top:0;z-index:55;background:rgba(20,14,8,.38);touch-action:none;overflow:hidden;animation:mFade .2s ease}
.mj-hud{position:absolute;top:max(10px,env(safe-area-inset-top));left:10px;right:10px;display:flex;gap:8px;align-items:center}
.mj-hud>span{background:#fff;border-radius:99px;padding:8px 13px;font:800 15px/1 var(--f-txt,Figtree),system-ui,sans-serif;color:#2b2118;box-shadow:0 2px 8px rgba(0,0,0,.2)}
.mj-t.poco{color:#d9472b;animation:jTemblor .6s linear infinite}
.mj-salir{margin-left:auto;border:0;border-radius:99px;background:#fff;color:#2b2118;padding:9px 14px;min-height:40px;font:700 14px/1 var(--f-txt,Figtree),system-ui,sans-serif;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.2)}
.mj-msg{position:absolute;top:calc(max(10px,env(safe-area-inset-top)) + 54px);left:50%;transform:translateX(-50%);max-width:92vw;width:max-content;background:#fff;color:#2b2118;border-radius:14px;padding:8px 14px;font:700 15px/1.3 var(--f-txt,Figtree),system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.2);text-align:center}
.mj-msg.ver{animation:mjMsg .3s cubic-bezier(.3,1.5,.5,1)}
@keyframes mjMsg{from{opacity:0;transform:translateX(-50%) scale(.7)}}
.mj-bicho{position:absolute;left:0;top:0;width:78px;height:78px;border:0;background:none;padding:0;cursor:pointer;touch-action:none;outline:none;will-change:transform}
.mj-bicho svg,.mj-bicho img{width:100%;height:100%;display:block;pointer-events:none;filter:drop-shadow(0 8px 10px rgba(0,0,0,.3))}
.mj-bicho:focus-visible svg,.mj-bicho:focus-visible img{filter:drop-shadow(0 0 4px #fff) drop-shadow(0 8px 10px rgba(0,0,0,.3))}
.mj-bicho.pum svg,.mj-bicho.pum img{animation:jAplastar .4s ease}
.mj-cara{position:absolute;top:-16px;right:-14px;font-size:30px;line-height:1;opacity:0;transform:scale(.3);transition:opacity .2s,transform .25s cubic-bezier(.3,1.6,.5,1);pointer-events:none}
.mj-cara.ver{opacity:1;transform:scale(1)}
.mj-rastro{position:absolute;font-size:22px;line-height:1;pointer-events:none;transform:translate(-50%,-50%);animation:mjRastro .7s ease-out forwards}
@keyframes mjRastro{to{opacity:0;transform:translate(-50%,-110%) scale(1.6)}}
.mj-fantasma{position:absolute;left:0;top:0;width:78px;height:78px;opacity:.35;pointer-events:none;animation:mjFant .42s forwards}
.mj-fantasma svg,.mj-fantasma img{width:100%;height:100%}
@keyframes mjFant{to{opacity:0}}
.mj-fin{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(320px,86vw);background:var(--papel,#fffaf2);color:var(--ink,#2b2118);border-radius:20px;padding:20px;text-align:center;display:grid;gap:6px;box-shadow:0 14px 40px rgba(0,0,0,.3);font-family:var(--f-txt,Figtree),system-ui,sans-serif}
.mj-fin b{font-size:19px}.mj-fin span{color:var(--mute,#7a6a5c)}
.mj-fin div{display:grid;gap:8px;margin-top:8px}
@media(prefers-reduced-motion:reduce){.msc-btn,.m-svg .m-ojos,.m-svg .m-vapor path{animation:none}.m-svg .m-vapor path{opacity:.6}.hz-cae,.hz-llena,.hz-pop,.hz-et{transition:none}.mj-t.poco,.pr-caja,.pr-regalo .m-svg,.pr-regalo .m-img{animation:none}.pr-caja{display:none}}
`;
  function estilos(){ if (document.getElementById("mascota-css")) return; const s = document.createElement("style"); s.id = "mascota-css"; s.textContent = CSS; document.head.appendChild(s); }

  /* ---------- Jugueteo (al dejarla presionada) ---------- */
  const JUGUETEOS = { auto: "El de su tipo", brinco: "Brinco", giro: "Vuelta", aplastar: "Se aplasta y rebota", temblor: "Tiembla de emoción", baile: "Bailecito" };
  const CHISPAS = { cafe: ["☁️", "💨", "✨", "❤️"], hamburguesa: ["🧀", "✨", "❤️", "😋"], pizza: ["🍅", "✨", "❤️", "🌿"], taco: ["🌶️", "🎶", "❤️", "✨"], generico: ["✨", "⭐", "❤️", "💫"], propia: ["✨", "❤️", "💫", "⭐"] };
  function juguetear(btn, m, conSonido){
    const tipo = tipoDe(m), j = JUGUETEOS[m && m.jugueteo] && m.jugueteo !== "auto" ? m.jugueteo : TIPOS[tipo].jugueteo;
    const fig = btn.querySelector(".m-svg,.m-img"); if (!fig) return;
    fig.classList.remove(...Object.keys(JUGUETEOS).map(k => "j-" + k)); void fig.getBoundingClientRect(); fig.classList.add("j-" + j);
    fig.addEventListener("animationend", () => fig.classList.remove("j-" + j), { once: true });
    if (!matchMedia("(prefers-reduced-motion:reduce)").matches) {
      const cont = btn.parentElement, lista = CHISPAS[tipo] || CHISPAS.generico;
      for (let i = 0; i < 5; i++) setTimeout(() => {
        const s = document.createElement("span"); s.className = "msc-chispa"; s.textContent = lista[i % lista.length];
        s.style.setProperty("--dx", (Math.random() * 70 - 35).toFixed(0) + "px"); s.style.setProperty("--rot", (Math.random() * 60 - 30).toFixed(0) + "deg");
        cont.appendChild(s); setTimeout(() => s.remove(), 1200);
      }, i * 90);
    }
    if (conSonido) sonar(SONIDOS[m && m.sonido_tipo] ? m.sonido_tipo : TIPOS[tipo].sonido);
    if (navigator.vibrate) try { navigator.vibrate(18); } catch (e) {}
  }
  // Toque corto = onTap; dejar presionado = jugueteo
  function presionable(btn, onTap, onJuego){
    let t = null, jugo = false;
    const fin = () => { clearTimeout(t); btn.classList.remove("apreta"); };
    btn.addEventListener("pointerdown", e => { if (e.button > 0) return; jugo = false; btn.classList.add("apreta"); t = setTimeout(() => { jugo = true; btn.classList.remove("apreta"); onJuego(); }, 450); });
    ["pointerup", "pointerleave", "pointercancel"].forEach(ev => btn.addEventListener(ev, fin));
    btn.addEventListener("contextmenu", e => e.preventDefault());
    btn.addEventListener("click", e => { e.preventDefault(); if (jugo) { jugo = false; return; } onTap(); });
  }

  /* ---------- ¿De qué está hecho? ---------- */
  // [nombre es, nombre en, color, dibujo]
  const INGS = {
    taza: {
      espresso: ["Espresso", "Espresso", "#3b2314"], cafe: ["Café", "Coffee", "#5a3418"], cold_brew: ["Cold brew", "Cold brew", "#43260f"], americano: ["Café americano", "Americano", "#6b3b1d"],
      agua: ["Agua", "Water", "#d9eef7"], leche: ["Leche", "Milk", "#f7eee0"], leche_vapor: ["Leche vaporizada", "Steamed milk", "#efe0c7"], leche_veg: ["Leche vegetal", "Plant milk", "#ebdcc0"],
      espuma: ["Espuma de leche", "Milk foam", "#fffaf2", "espuma"], chocolate: ["Chocolate", "Chocolate", "#5b2c17"], caramelo: ["Caramelo", "Caramel", "#c47a2c"],
      vainilla: ["Jarabe de vainilla", "Vanilla syrup", "#ecd29b"], jarabe: ["Jarabe", "Syrup", "#d9a441"], crema: ["Crema batida", "Whipped cream", "#fffdf8", "crema"],
      hielo: ["Hielo", "Ice", "#e4f4fb", "hielo"], matcha: ["Matcha", "Matcha", "#8cb456"], te: ["Té", "Tea", "#b8743a"], chai: ["Chai", "Chai", "#c08a55"],
      horchata: ["Horchata", "Horchata", "#efe4cf"], fresa: ["Fresa", "Strawberry", "#e45b6a"], canela: ["Canela", "Cinnamon", "#9a5a2a", "polvo"], cacao: ["Cacao en polvo", "Cocoa powder", "#6d3b20", "polvo"]
    },
    hamburguesa: {
      carne_res: ["Carne de res", "Beef patty", "#6d3a1f", "carne"], pollo: ["Pollo", "Chicken", "#d9a35a", "carne"], arrachera: ["Arrachera", "Skirt steak", "#7a3b22", "carne"],
      queso_amarillo: ["Queso amarillo", "Cheddar", "#ffc83a", "queso"], queso_blanco: ["Queso manchego", "White cheese", "#fbe7a6", "queso"],
      lechuga: ["Lechuga", "Lettuce", "#79bf45", "lechuga"], jitomate: ["Jitomate", "Tomato", "#e2463a", "rodaja"], cebolla: ["Cebolla", "Onion", "#efd8ee", "aros"],
      cebolla_caram: ["Cebolla caramelizada", "Caramelized onion", "#b9733a", "salsa"], tocino: ["Tocino", "Bacon", "#b8432f", "tocino"], pepinillos: ["Pepinillos", "Pickles", "#7c9a3a", "rodaja"],
      aguacate: ["Aguacate", "Avocado", "#a6c95a", "rodaja"], jalapenos: ["Jalapeños", "Jalapeños", "#3f8a3a", "rodaja"], pina: ["Piña", "Pineapple", "#f6cf3f", "rodaja"],
      champinones: ["Champiñones", "Mushrooms", "#c9a98a", "rodaja"], huevo: ["Huevo", "Egg", "#fffaf0", "huevo"],
      catsup: ["Cátsup", "Ketchup", "#c8261c", "salsa"], mostaza: ["Mostaza", "Mustard", "#e8b91c", "salsa"], mayonesa: ["Mayonesa", "Mayo", "#fbf3dc", "salsa"], bbq: ["Salsa BBQ", "BBQ sauce", "#6a2a14", "salsa"]
    },
    pizza: {
      salsa: ["Salsa de tomate", "Tomato sauce", "#d23a26", "salsa"], salsa_blanca: ["Salsa blanca", "White sauce", "#f5ecd8", "salsa"], queso: ["Queso mozzarella", "Mozzarella", "#fff1c4", "queso"],
      pepperoni: ["Pepperoni", "Pepperoni", "#c8432f", "disco"], jamon: ["Jamón", "Ham", "#f2a3a3", "cuadro"], salchicha: ["Salchicha", "Sausage", "#b8634a", "disco"], chorizo: ["Chorizo", "Chorizo", "#a8321f", "grano"],
      pollo: ["Pollo", "Chicken", "#e6c08a", "cuadro"], tocino: ["Tocino", "Bacon", "#b8432f", "tira"], champinones: ["Champiñones", "Mushrooms", "#cdb497", "champi"],
      pimiento: ["Pimiento", "Bell pepper", "#3b9a43", "aro"], cebolla: ["Cebolla", "Onion", "#c88ac2", "aro"], aceitunas: ["Aceitunas", "Olives", "#2b2b2b", "aro"],
      jalapeno: ["Jalapeño", "Jalapeño", "#2f7a2e", "aro"], pina: ["Piña", "Pineapple", "#f6cf3f", "cuadro"], elote: ["Elote", "Corn", "#f4c430", "grano"], albahaca: ["Albahaca", "Basil", "#3d8b3d", "hoja"]
    },
    taco: {
      tortilla_harina: ["Tortilla de harina", "Flour tortilla", "#f3e2bd", "tortilla"],
      carne_asada: ["Carne asada", "Grilled beef", "#6d3a1f", "banda"], pastor: ["Al pastor", "Al pastor", "#c8562a", "banda"], suadero: ["Suadero", "Suadero", "#8a4a26", "banda"],
      pollo: ["Pollo", "Chicken", "#d9a35a", "banda"], carnitas: ["Carnitas", "Carnitas", "#b97a3e", "banda"], chorizo: ["Chorizo", "Chorizo", "#a8321f", "banda"], birria: ["Birria", "Birria", "#7a2a1a", "banda"],
      pescado: ["Pescado", "Fish", "#f0d8a8", "banda"], camaron: ["Camarón", "Shrimp", "#f49a6a", "banda"], frijoles: ["Frijoles", "Beans", "#5a3220", "banda"], papa: ["Papa", "Potato", "#e9cf8a", "banda"],
      lechuga: ["Lechuga", "Lettuce", "#79bf45", "banda"], guacamole: ["Guacamole", "Guacamole", "#86b84a", "banda"],
      cebolla: ["Cebolla", "Onion", "#fbf6ff", "pizca"], cilantro: ["Cilantro", "Cilantro", "#3f9a3a", "pizca"], pina: ["Piña", "Pineapple", "#f6cf3f", "pizca"], queso: ["Queso", "Cheese", "#fff4d6", "pizca"],
      rabano: ["Rábano", "Radish", "#e2556a", "pizca"], salsa_verde: ["Salsa verde", "Green salsa", "#4f9a2a", "chorro"], salsa_roja: ["Salsa roja", "Red salsa", "#c8261c", "chorro"], crema: ["Crema", "Sour cream", "#fffaf0", "chorro"]
    }
  };
  const FORMAS = { taza: "☕ Taza (bebidas)", hamburguesa: "🍔 Hamburguesa", pizza: "🍕 Pizza (vista de arriba)", taco: "🌮 Taco" };
  const ingDe = (forma, i) => (INGS[forma] || {})[i];
  const nomCapa = (forma, c, l) => (c.n && String(c.n).trim()) || ((ingDe(forma, c.i) || [])[l === "en" ? 1 : 0]) || c.i;
  const capasValidas = (forma, capas) => (Array.isArray(capas) ? capas : []).filter(c => c && ingDe(forma, c.i)).slice(0, 14);
  const cantDe = c => Math.max(1, Math.min(4, Math.round(+c.c || 1)));

  // Etiquetas a la derecha con su línea, sin que se encimen
  function etiquetas(items, x0, xt, minSep = 17, yMin = 14, yMax = 250){
    const L = items.slice().sort((a, b) => b.y - a.y); let ult = Infinity;
    L.forEach(it => { it.ly = Math.min(it.y, ult - minSep); ult = it.ly; });
    const exceso = yMin - Math.min(...L.map(i => i.ly), yMin); if (exceso > 0) L.forEach(i => i.ly += exceso);
    return L.map(it => `<g class="hz-et" style="transition-delay:${it.d}s"><path d="M${it.x} ${it.y}L${x0} ${it.ly}H${xt - 4}" fill="none" stroke="#9c8a77" stroke-width="1.2"/><circle cx="${it.x}" cy="${it.y}" r="2.6" fill="#9c8a77"/><text x="${xt}" y="${it.ly + 4.5}">${esc(it.t.length > 22 ? it.t.slice(0, 21) + "…" : it.t)}</text></g>`).join("");
  }
  const PASO = .38;
  function dibujoTaza(capas, l){
    const tot = capas.reduce((s, c) => s + cantDe(c), 0) || 1, yb = 222, yt = 46, H = yb - yt;
    const xIzq = y => 52 + (y - 30) * (14 / 198), xDer = y => 188 - (y - 30) * (14 / 198);
    let y = yb, bandas = "", et = [], r = azar(7);
    capas.forEach((c, i) => {
      const [, , col, tex] = ingDe("taza", c.i), h = H * cantDe(c) / tot, top = y - h, d = (i * PASO).toFixed(2);
      let extra = "";
      if (tex === "espuma") for (let k = 0; k < Math.max(4, h / 3); k++) extra += `<circle cx="${(60 + r() * 120).toFixed(1)}" cy="${(top + 3 + r() * Math.max(2, h - 6)).toFixed(1)}" r="${(1.4 + r() * 2.6).toFixed(1)}" fill="#fff" opacity=".9" stroke="#efe3d0" stroke-width=".6"/>`;
      if (tex === "hielo") for (let k = 0; k < Math.max(2, h / 16); k++) { const cx = 66 + r() * 100, cy = top + 4 + r() * Math.max(2, h - 22); extra += `<rect x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" width="18" height="18" rx="4" fill="#fff" fill-opacity=".55" stroke="#bfe0ee" stroke-width="1.4" transform="rotate(${(r() * 40 - 20).toFixed(0)} ${(cx + 9).toFixed(1)} ${(cy + 9).toFixed(1)})"/>`; }
      if (tex === "crema") { extra += `<path d="M50 ${top + 8}` + Array.from({ length: 7 }, (_, k) => `q10 -14 20 0`).join("") + `V${y}H50z" fill="${col}" stroke="#efe6d6" stroke-width="1"/>`; }
      if (tex === "polvo") for (let k = 0; k < 26; k++) extra += `<circle cx="${(58 + r() * 124).toFixed(1)}" cy="${(top + r() * h).toFixed(1)}" r="1.3" fill="${col}"/>`;
      bandas += `<g class="hz-llena" style="transition-delay:${d}s"><rect x="40" y="${top.toFixed(1)}" width="160" height="${(h + .6).toFixed(1)}" fill="${tex === "polvo" ? "#f3e6d2" : col}"/>${extra}</g>`;
      const ym = top + h / 2; et.push({ x: xDer(ym) - 6, y: ym, t: nomCapa("taza", c, l), d: (i * PASO + .3).toFixed(2) });
      y = top;
    });
    return `<svg viewBox="0 0 330 262" role="img"><defs><clipPath id="hzVaso"><path d="M52 30H188L176 222Q174 230 166 230H74Q66 230 64 222Z"/></clipPath></defs>
      <ellipse cx="120" cy="240" rx="92" ry="12" fill="#e6d6bf"/><ellipse cx="120" cy="236" rx="70" ry="7" fill="#f2e7d6"/>
      <path d="M184 70c34 0 34 70-6 70" fill="none" stroke="#d8ccbe" stroke-width="14" stroke-linecap="round"/><path d="M184 70c34 0 34 70-6 70" fill="none" stroke="#fbf8f3" stroke-width="8" stroke-linecap="round"/>
      <path d="M52 30H188L176 222Q174 230 166 230H74Q66 230 64 222Z" fill="#fff" fill-opacity=".55"/>
      <g clip-path="url(#hzVaso)">${bandas}</g>
      <path d="M52 30H188L176 222Q174 230 166 230H74Q66 230 64 222Z" fill="none" stroke="#bcae9c" stroke-width="3"/>
      <path d="M64 44L74 212" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".55"/>
      ${etiquetas(et, 222, 228)}</svg>`;
  }
  function capaHamb(tipo, col, w, x){
    const x2 = x + w;
    if (tipo === "carne") return [16, y => `<rect x="${x - 2}" y="${y}" width="${w + 4}" height="16" rx="8" fill="${col}"/><path d="M${x + 14} ${y + 5}h${w - 28}" stroke="#000" stroke-opacity=".18" stroke-width="2" stroke-dasharray="6 8"/>`];
    if (tipo === "queso") return [7, y => `<path d="M${x - 4} ${y}H${x2 + 4}V${y + 4}L${x2 - 8} ${y + 13}L${x2 - 22} ${y + 4}H${x + 40}L${x + 28} ${y + 14}L${x + 16} ${y + 4}H${x - 4}Z" fill="${col}"/>`];
    if (tipo === "lechuga") return [9, y => `<path d="M${x - 6} ${y + 9}` + Array.from({ length: 9 }, () => `q${(w + 12) / 18} -12 ${(w + 12) / 9} 0`).join("") + `V${y + 9}Z" fill="${col}"/><path d="M${x - 6} ${y + 9}H${x2 + 6}" stroke="#5d9a33" stroke-width="2"/>`];
    if (tipo === "rodaja") return [9, y => Array.from({ length: 4 }, (_, k) => `<ellipse cx="${x + w * (k + .5) / 4}" cy="${y + 4.5}" rx="${w / 8 + 3}" ry="4.5" fill="${col}" stroke="#000" stroke-opacity=".12"/>`).join("")];
    if (tipo === "aros") return [7, y => Array.from({ length: 5 }, (_, k) => `<ellipse cx="${x + w * (k + .5) / 5}" cy="${y + 3.5}" rx="${w / 10 + 2}" ry="3.2" fill="none" stroke="${col}" stroke-width="2.6"/>`).join("")];
    if (tipo === "tocino") return [8, y => `<path d="M${x} ${y + 4}` + Array.from({ length: 6 }, () => `q${w / 12} -6 ${w / 6} 0`).join("") + `" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round"/><path d="M${x} ${y + 4}` + Array.from({ length: 6 }, () => `q${w / 12} -6 ${w / 6} 0`).join("") + `" fill="none" stroke="#f1c0a8" stroke-width="1.6"/>`];
    if (tipo === "huevo") return [12, y => `<ellipse cx="${x + w / 2}" cy="${y + 6}" rx="${w / 2 - 6}" ry="6" fill="${col}"/><ellipse cx="${x + w / 2}" cy="${y + 4}" rx="14" ry="5" fill="#ffc21a"/>`];
    return [5, y => `<path d="M${x + 4} ${y + 2}` + Array.from({ length: 6 }, () => `q${(w - 8) / 12} 6 ${(w - 8) / 6} 0`).join("") + `" fill="none" stroke="${col}" stroke-width="4.5" stroke-linecap="round"/>`];
  }
  function dibujoHamb(capas, l){
    const x = 40, w = 160, piezas = [];
    piezas.push({ h: 26, svg: y => `<path d="M${x} ${y}H${x + w}V${y + 12}Q${x + w} ${y + 26} ${x + w - 16} ${y + 26}H${x + 16}Q${x} ${y + 26} ${x} ${y + 12}Z" fill="#e5a04e"/><path d="M${x} ${y}H${x + w}V${y + 4}H${x}Z" fill="#f4d29a"/>`, t: l === "en" ? "Bottom bun" : "Pan", pan: 1 });
    capas.forEach(c => { const [, , col, tipo] = ingDe("hamburguesa", c.i), [h, f] = capaHamb(tipo, col, w, x); for (let k = 0; k < cantDe(c); k++) piezas.push({ h: h + 1, svg: f, t: nomCapa("hamburguesa", c, l), c, k }); });
    piezas.push({ h: 58, svg: y => `<path d="M${x - 4} ${y + 58}Q${x - 4} ${y} ${x + w / 2} ${y}Q${x + w + 4} ${y} ${x + w + 4} ${y + 58}Z" fill="#f2b15a"/><path d="M${x + 12} ${y + 48}Q${x + 14} ${y + 16} ${x + 56} ${y + 9}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="7" stroke-linecap="round"/>` +
      [[.3, .32, -25], [.5, .2, 0], [.7, .3, 25], [.2, .55, -40], [.82, .55, 40], [.45, .45, -10], [.62, .5, 15]].map(([a, b, rt]) => `<ellipse cx="${x + w * a}" cy="${y + 58 * b}" rx="3.6" ry="1.9" fill="#fff3d6" transform="rotate(${rt} ${x + w * a} ${y + 58 * b})"/>`).join(""), t: l === "en" ? "Top bun" : "Pan", pan: 1 });
    const total = piezas.reduce((s, p) => s + p.h, 0), esc2 = Math.min(1, 214 / total), base = 236;
    let y = base, out = "", et = [], vistos = new Set();
    piezas.forEach((p, i) => {
      y -= p.h; const d = (i * .22).toFixed(2);
      out += `<g class="hz-cae" style="transition-delay:${d}s">${p.svg(y)}</g>`;
      const clave = p.pan ? "pan" + i : p.c.i;
      if (!p.pan && !vistos.has(clave)) { vistos.add(clave); const n = cantDe(p.c); et.push({ x: x + w + 2, y: (base - (base - y - p.h / 2) * esc2), t: (n > 1 ? n + "× " : "") + p.t, d: (+d + .35).toFixed(2) }); }
      if (p.pan && i === 0) et.push({ x: x + w + 2, y: base - (base - y - p.h / 2) * esc2, t: p.t, d: (+d + .3).toFixed(2) });
    });
    return `<svg viewBox="0 0 330 262" role="img"><ellipse cx="120" cy="246" rx="96" ry="9" fill="rgba(0,0,0,.08)"/><g transform="translate(120 ${base}) scale(${esc2.toFixed(3)}) translate(-120 -${base})">${out}</g>${etiquetas(et, 222, 228)}</svg>`;
  }
  function figuraPizza(tipo, col, x, y, r, a){
    if (tipo === "disco") return `<circle cx="${x}" cy="${y}" r="${7.5 * r}" fill="${col}"/><circle cx="${x - 2}" cy="${y - 2}" r="${1.5 * r}" fill="#000" opacity=".15"/>`;
    if (tipo === "cuadro") return `<rect x="${x - 6 * r}" y="${y - 5 * r}" width="${12 * r}" height="${10 * r}" rx="2" fill="${col}" transform="rotate(${a} ${x} ${y})" stroke="#000" stroke-opacity=".1"/>`;
    if (tipo === "aro") return `<circle cx="${x}" cy="${y}" r="${5.5 * r}" fill="none" stroke="${col}" stroke-width="${2.8 * r}"/>`;
    if (tipo === "hoja") return `<path d="M${x - 8} ${y}q8 -9 16 0q-8 9 -16 0z" fill="${col}" transform="rotate(${a} ${x} ${y})"/>`;
    if (tipo === "tira") return `<path d="M${x - 10} ${y}q5 -4 10 0t10 0" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" transform="rotate(${a} ${x} ${y})"/>`;
    if (tipo === "champi") return `<path d="M${x - 7} ${y}a7 6 0 0 1 14 0z" fill="${col}"/><rect x="${x - 2.5}" y="${y}" width="5" height="6" rx="1.5" fill="${col}" transform="rotate(${a / 4} ${x} ${y})"/>`;
    return `<circle cx="${x}" cy="${y}" r="${3.4 * r}" fill="${col}"/>`;
  }
  function dibujoPizza(capas, l){
    const cx = 118, cy = 131, R = 104, r = azar(11);
    let out = `<circle cx="${cx}" cy="${cy + 6}" r="${R + 2}" fill="rgba(0,0,0,.08)"/><g class="hz-pop"><circle cx="${cx}" cy="${cy}" r="${R}" fill="#e3a65a"/><circle cx="${cx}" cy="${cy}" r="${R - 9}" fill="#f2cd86"/></g>`;
    const ley = [{ t: l === "en" ? "Dough" : "Masa", col: "#e3a65a", d: 0 }];
    let medio = false;
    capas.forEach((c, i) => {
      const [, , col, tipo] = ingDe("pizza", c.i), d = ((i + 1) * PASO).toFixed(2), m = c.m === "izq" || c.m === "der" ? c.m : "";
      if (m) medio = true;
      const recorte = m ? ` clip-path="url(#hzMitad${m === "izq" ? "I" : "D"})"` : "";
      if (tipo === "salsa") out += `<g${recorte}><circle class="hz-pop" style="transition-delay:${d}s" cx="${cx}" cy="${cy}" r="${R - 14}" fill="${col}" opacity=".95"/></g>`;
      else if (tipo === "queso") {
        let b = ""; for (let k = 0; k < 22; k++) { const a = r() * 6.283, rr = r() * (R - 34); b += `<circle cx="${(cx + Math.cos(a) * rr).toFixed(1)}" cy="${(cy + Math.sin(a) * rr).toFixed(1)}" r="${(12 + r() * 12).toFixed(1)}"/>`; }
        out += `<g${recorte}><g class="hz-pop" style="transition-delay:${d}s" fill="${col}" opacity=".93"><circle cx="${cx}" cy="${cy}" r="${R - 24}"/>${b}</g></g>`;
      } else {
        const n = 6 * cantDe(c) + (tipo === "grano" ? 10 : 0); let t = "";
        for (let k = 0; k < n; k++) {
          let a = r() * 6.283; const rr = 12 + Math.sqrt(r()) * (R - 32);
          if (m === "izq") a = Math.PI / 2 + r() * Math.PI; if (m === "der") a = -Math.PI / 2 + r() * Math.PI;
          t += `<g class="hz-pop" style="transition-delay:${(+d + k * .03).toFixed(2)}s">${figuraPizza(tipo, col, +(cx + Math.cos(a) * rr).toFixed(1), +(cy + Math.sin(a) * rr).toFixed(1), 1, Math.round(r() * 180))}</g>`;
        }
        out += t;
      }
      ley.push({ t: (m === "izq" ? "← " : m === "der" ? "→ " : "") + nomCapa("pizza", c, l), col, d: +d + .2 });
    });
    const cortes = Array.from({ length: 4 }, (_, k) => { const a = k * Math.PI / 4; return `<path d="M${(cx - Math.cos(a) * (R - 6)).toFixed(1)} ${(cy - Math.sin(a) * (R - 6)).toFixed(1)}L${(cx + Math.cos(a) * (R - 6)).toFixed(1)} ${(cy + Math.sin(a) * (R - 6)).toFixed(1)}" stroke="#c98a45" stroke-width="1.6" opacity=".55"/>`; }).join("");
    const dLey = ley.map((x, i) => `<g class="hz-et" style="transition-delay:${(+x.d).toFixed(2)}s"><circle cx="238" cy="${24 + i * 19}" r="6" fill="${x.col}" stroke="#0002"/><text x="249" y="${28.5 + i * 19}" style="font-size:12px">${esc(x.t.length > 15 ? x.t.slice(0, 14) + "…" : x.t)}</text></g>`).join("");
    return `<svg viewBox="0 0 330 262" role="img"><defs><clipPath id="hzMitadI"><rect x="0" y="0" width="${cx}" height="262"/></clipPath><clipPath id="hzMitadD"><rect x="${cx}" y="0" width="${330 - cx}" height="262"/></clipPath></defs>${out}
      ${medio ? `<g class="hz-et" style="transition-delay:${(ley.length * .1).toFixed(2)}s"><text x="232" y="${30 + ley.length * 19 + 8}" style="font-size:11px;fill:#7a6a5c">${l === "en" ? "← left half · → right" : "← mitad izq. · → der."}</text></g>` : ""}
      <g class="hz-et" style="transition-delay:${((capas.length + 1) * PASO + .2).toFixed(2)}s">${cortes}${medio ? `<path d="M${cx} ${cy - R}V${cy + R}" stroke="#fff" stroke-width="2.4" stroke-dasharray="7 6"/>` : ""}</g>${dLey}</svg>`;
  }
  function dibujoTaco(capas, l){
    const cx = 120, top0 = 140, r = azar(5);
    const harina = capas.some(c => c.i === "tortilla_harina"), tort = harina ? "#f3e2bd" : "#f2c46b", borde = harina ? "#d9bf8a" : "#d99f45";
    const lista = capas.filter(c => c.i !== "tortilla_harina");
    let y = top0 + 4, bandas = "", pizcas = "", chorros = "", et = [], ancho = 188, i = 0;
    const etq = [];
    lista.forEach(c => {
      const [, , col, tipo] = ingDe("taco", c.i), d = (++i * PASO).toFixed(2), n = cantDe(c);
      if (tipo === "banda") {
        const h = 10 + 7 * n, x0 = cx - ancho / 2, top = y - h, ondas = 8;
        bandas += `<g class="hz-cae" style="transition-delay:${d}s"><path d="M${x0} ${y + 10}V${top + 6}` + Array.from({ length: ondas }, () => `q${ancho / ondas / 2} ${-8 - r() * 6} ${ancho / ondas} 0`).join("") + `V${y + 10}Z" fill="${col}"/>` +
          (c.i === "pastor" ? `<g fill="#f6cf3f">${[0, 1, 2].map(() => `<rect x="${(x0 + 20 + r() * (ancho - 40)).toFixed(0)}" y="${(top + 6 + r() * Math.max(1, h - 10)).toFixed(0)}" width="6" height="5" rx="1"/>`).join("")}</g>` : "") + `</g>`;
        etq.push({ x: cx + ancho / 2 - 4, y: top + h / 2 + 4, t: nomCapa("taco", c, l), d: (+d + .3).toFixed(2) });
        y = top + 4; ancho = Math.max(120, ancho - 12);
      } else if (tipo === "pizca") {
        let t = ""; for (let k = 0; k < 8 * n; k++) { const x = cx - ancho / 2 + 10 + r() * (ancho - 20), yy = y - 6 + r() * 12;
          t += `<g class="hz-pop" style="transition-delay:${(+d + k * .025).toFixed(2)}s">${c.i === "cilantro" ? `<path d="M${x.toFixed(1)} ${yy.toFixed(1)}q4 -6 8 0q-4 5 -8 0z" fill="${col}"/>` : `<rect x="${x.toFixed(1)}" y="${yy.toFixed(1)}" width="5.5" height="5" rx="1.4" fill="${col}" stroke="#0002" stroke-width=".6"/>`}</g>`; }
        pizcas += t; etq.push({ x: cx + ancho / 2 - 14, y: y, t: nomCapa("taco", c, l), d: (+d + .3).toFixed(2) });
      } else {
        const x0 = cx - ancho / 2 + 12; chorros += `<path class="hz-pop" style="transition-delay:${d}s" d="M${x0} ${y - 2}` + Array.from({ length: 7 }, () => `q${(ancho - 24) / 14} ${-10} ${(ancho - 24) / 7} 0`).join("") + `" fill="none" stroke="${col}" stroke-width="${3 + n}" stroke-linecap="round" stroke-opacity=".95"/>`;
        etq.push({ x: cx + ancho / 2 - 12, y: y - 4, t: nomCapa("taco", c, l), d: (+d + .3).toFixed(2) });
      }
    });
    et = etq;
    et.push({ x: cx + 84, y: top0 + 34, t: harina ? nomCapa("taco", capas.find(c => c.i === "tortilla_harina"), l) : (l === "en" ? "Corn tortilla" : "Tortilla de maíz"), d: "0.10" });
    return `<svg viewBox="0 0 330 262" role="img"><ellipse cx="${cx}" cy="${top0 + 84}" rx="96" ry="9" fill="rgba(0,0,0,.08)"/>
      <path d="M${cx - 108} ${top0}Q${cx} ${top0 - 22} ${cx + 108} ${top0}" fill="none" stroke="${borde}" stroke-width="6" stroke-linecap="round" opacity=".75"/>
      ${bandas}${chorros}${pizcas}
      <path d="M${cx - 110} ${top0}C${cx - 108} ${top0 + 96} ${cx + 108} ${top0 + 96} ${cx + 110} ${top0}Q${cx} ${top0 + 16} ${cx - 110} ${top0}Z" fill="${tort}" stroke="${borde}" stroke-width="3"/>
      <path d="M${cx - 92} ${top0 + 22}C${cx - 80} ${top0 + 64} ${cx - 30} ${top0 + 74} ${cx} ${top0 + 74}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="6" stroke-linecap="round"/>
      <g fill="${borde}" opacity=".4"><ellipse cx="${cx - 52}" cy="${top0 + 34}" rx="4" ry="2.6"/><ellipse cx="${cx + 46}" cy="${top0 + 40}" rx="3.4" ry="2.2"/><ellipse cx="${cx + 8}" cy="${top0 + 58}" rx="3" ry="2"/><ellipse cx="${cx - 22}" cy="${top0 + 50}" rx="2.6" ry="1.8"/><ellipse cx="${cx + 70}" cy="${top0 + 22}" rx="2.4" ry="1.6"/></g>
      ${etiquetas(et, 236, 242)}</svg>`;
  }
  const DIBUJOS = { taza: dibujoTaza, hamburguesa: dibujoHamb, pizza: dibujoPizza, taco: dibujoTaco };
  // Pinta un producto y arranca la animación (se llena por capas)
  function pintarHechos(caja, prod, l = "es"){
    const forma = DIBUJOS[prod && prod.forma] ? prod.forma : "taza", capas = capasValidas(forma, prod && prod.capas);
    if (!capas.length) { caja.innerHTML = `<div class="hz-vacio">${l === "en" ? "No ingredients yet." : "Todavía no tiene ingredientes."}</div>`; return; }
    caja.classList.add("hz-ini"); caja.innerHTML = DIBUJOS[forma](capas, l);
    requestAnimationFrame(() => requestAnimationFrame(() => caja.classList.remove("hz-ini")));
  }
  // Lista de productos para elegir + dibujo animado. productos: [{ pid, nombre (texto), forma, capas }]
  function vistaHechos(cont, productos, l = "es", inicial){
    const L = (productos || []).filter(p => capasValidas(p.forma, p.capas).length);
    if (!L.length) { cont.innerHTML = `<div class="hz-vacio">${l === "en" ? "Coming soon." : "Muy pronto."}</div>`; return; }
    let sel = L.find(p => String(p.pid) === String(inicial)) || L[0];
    cont.innerHTML = `<div class="hz">${L.length > 1 ? `<div class="hz-chips" role="group">${L.map(p => `<button type="button" data-hz="${esc(p.pid)}" aria-pressed="${p === sel}">${esc(p.nombre)}</button>`).join("")}</div>` : `<h3 style="margin:0 0 6px;text-align:center">${esc(sel.nombre)}</h3>`}
      <div class="hz-esc" aria-live="polite"></div><p class="hz-nota">${l === "en" ? "Tap a product to see how it's made." : "Toca un producto para ver cómo se prepara."}</p></div>`;
    const esc2 = cont.querySelector(".hz-esc"), pinta = () => { esc2.setAttribute("aria-label", sel.nombre + ": " + capasValidas(sel.forma, sel.capas).map(c => nomCapa(sel.forma, c, l)).join(", ")); pintarHechos(esc2, sel, l); };
    cont.querySelectorAll("[data-hz]").forEach(b => b.onclick = () => { sel = L.find(p => String(p.pid) === b.dataset.hz) || sel; cont.querySelectorAll("[data-hz]").forEach(x => x.setAttribute("aria-pressed", x === b)); b.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); pinta(); });
    pinta();
  }
  // Productos de "De qué está hecho" con su nombre (busca el producto en el menú)
  function productosHechos(historia, buscar, l){
    const h = (historia && historia.hechos) || {};
    return (Array.isArray(h.productos) ? h.productos : []).map(x => { const p = buscar(x.pid); return p ? { pid: x.pid, nombre: tx(p.nombre, l), forma: x.forma, capas: x.capas } : null; })
      .filter(x => x && capasValidas(x.forma, x.capas).length);
  }

  /* ---------- Textos de la mascota ---------- */
  const DEF = {
    es: { manana: "¡Buenos días{, nombre}! ☀️ ¿Qué se te antoja hoy?", tarde: "¡Buenas tardes{, nombre}! 😊 ¿Se te antoja algo?", noche: "¡Buenas noches{, nombre}! 🌙 ¿Qué se te antoja?",
      cafeManana: "¡Buenos días{, nombre}! ☕ ¿Un cafecito para empezar el día?", regresas: "¡Qué gusto verte de nuevo{, nombre}! 🤗",
      leal: (v, n, c) => `Llevas ${v} de ${n} visitas para tu ${c} 🎁`, lealListo: c => `¡Ya juntaste tus visitas! Pide tu ${c} 🎉`,
      recomienda: p => `Te recomiendo ${p} 😋`, popular: p => `Lo que más piden aquí: ${p} 🔥`, promo: p => `¡Hoy hay promo! ${p} 🏷️`, ver: "Ver",
      cierra: m => `¡Cerramos en ${m} min! Aún alcanzas a pedir ⏰`, cerrado: "Ahorita estamos cerrados, pero puedes ver el menú 😊",
      soy: (n, t) => n ? `¡Hola! Soy ${n}, de ${t}.` : `¡Hola! Somos ${t}.`, cosquillas: ["¡Jiji, me haces cosquillas! 😆", "¡Otra vez, otra vez! 🎉", "¡Wiii! 🤸"],
      conocer: "Conocer nuestra historia", hechos: "¿De qué están hechos?", hechosT: { taza: "¿De qué están hechas nuestras bebidas?", hamburguesa: "¿Qué lleva cada hamburguesa?", pizza: "¿Qué lleva cada pizza?", taco: "¿Qué lleva cada taco?" },
      desde: a => `Desde ${a}`, nuestra: "Nuestra historia", volver: "← Volver", sonOn: "Sonido prendido", sonOff: "Sonido apagado", cerrar: "Cerrar", hola: "Toca para conocernos · déjame presionado para jugar", esconder: n => `Esconder${n ? " a " + n : ""} por 5 minutos`, regrese: "¡Ya regresé! 👋",
      pista: "Psst… si juegas conmigo, a lo mejor te llevas una sorpresa 🎁", pistaJuego: "Psst… si me atrapas, a lo mejor te llevas una sorpresa 🎁",
      reto: "¿A que no me atrapas? 😜", aJugar: "¡A jugar!", ya: "¡Ya! ¡Atrápame!", atrapame: "¡Atrápame!", segundos: "Segundos que quedan", salir: "Salir", otra: "Otra vez",
      instrucciones: (n, s) => `Tócame ${n} veces en ${s} segundos`, gano: "¡Me atrapaste! 🎉", perdio: "¡Casi! Inténtalo otra vez", llevas: (n, m) => `Me atrapaste ${n} de ${m} veces.`,
      burlas: ["¡Por aquí! 😜", "¡Muy lento! 😝", "¡Uy, casi! 🙈", "¡Atrápame si puedes! 🏃"], ay: ["¡Ay! 😵", "¡Me diste! 😳", "¡Nooo! 🙀", "¡Otra vez no! 😆"], campeon: "¡Eres rapidísimo! 🏆",
      premioT: "🎁 ¡Sorpresa!", yaTienes: "🎁 ¡Ya tienes tu sorpresa!", premioTxt: p => `Descubriste: ${premioTexto(p, false)}.`, tuCodigo: "Tu código", uno: "Es uno por cliente.",
      comoUsar: "Se aplica al hacer tu pedido desde este teléfono, o muéstralo en caja.", vence: d => `Válido hasta el ${d}.`, usar: "Usarlo en mi pedido", copiar: "Copiar código", copiado: "Código copiado ✓", despues: "Lo uso después", jugar: "🎮 ¡Atrápame!",
      cumple: "¡Feliz cumpleaños{, nombre}! 🎂🎉 Hoy es tu día.", cumpleRegalo: r => `¡Feliz cumpleaños{, nombre}! 🎂 Tienes de regalo: ${r}.`, verRegalo: "Ver mi regalo",
      vivo: { nuevo: n => `Tu pedido #${n} ya llegó a la tienda 📨`, aceptado: n => `¡Ya aceptaron tu pedido #${n}! 👍`, preparando: n => `Tu pedido #${n} se está preparando 👩‍🍳`, listo: n => `¡Tu pedido #${n} ya está listo! ✅`, en_camino: n => `Tu pedido #${n} ya va en camino 🛵`, otro: n => `Tu pedido #${n} va avanzando 📦` }, verPedido: "Ver pedido",
      calificar: n => `¿Qué tal estuvo tu pedido #${n}? Califícalo en 10 segundos ⭐`, calificarB: "Calificar",
      repetir: n => `¿Lo de siempre{, nombre}? Repito tu último pedido${n ? ` (${n})` : ""} con un toque 🔁`, repetirB: "¡Sí, repítelo!",
      vence: (c, d) => `Tu cupón ${c} vence ${d}. ¿Lo usamos? 🏷️`, diaSig: "mañana", hoy: "hoy", usarlo: "Usarlo",
      envioFalta: v => `¡Te faltan ${v} para el envío gratis! 🚚`, cuponFalta: (v, c) => `Te faltan ${v} para usar tu cupón ${c} 🏷️`, pareja: (a, b) => `${a} va muy bien con ${b} 😋`, agrega: p => `¿Le agregas ${p}? Es de lo más pedido 🔥`, agregar: "Agregar", verCarrito: "Ver mi pedido",
      ayuda: "¿En qué te ayudo?", historia: "📖 Nuestra historia" },
    en: { manana: "Good morning{, nombre}! ☀️ What are you craving?", tarde: "Good afternoon{, nombre}! 😊 Feeling hungry?", noche: "Good evening{, nombre}! 🌙 What are you craving?",
      cafeManana: "Good morning{, nombre}! ☕ Coffee to start your day?", regresas: "So good to see you again{, nombre}! 🤗",
      leal: (v, n, c) => `You have ${v} of ${n} visits for your ${c} 🎁`, lealListo: c => `You did it! Ask for your ${c} 🎉`,
      recomienda: p => `I recommend the ${p} 😋`, popular: p => `Most ordered here: ${p} 🔥`, promo: p => `Deal today! ${p} 🏷️`, ver: "See it",
      cierra: m => `We close in ${m} min! There's still time to order ⏰`, cerrado: "We're closed right now, but you can browse the menu 😊",
      soy: (n, t) => n ? `Hi! I'm ${n}, from ${t}.` : `Hi! We're ${t}.`, cosquillas: ["Hehe, that tickles! 😆", "Again, again! 🎉", "Wheee! 🤸"],
      conocer: "Read our story", hechos: "What's inside?", hechosT: { taza: "What's in our drinks?", hamburguesa: "What's in each burger?", pizza: "What's on each pizza?", taco: "What's in each taco?" },
      desde: a => `Since ${a}`, nuestra: "Our story", volver: "← Back", sonOn: "Sound on", sonOff: "Sound off", cerrar: "Close", hola: "Tap to meet us · press and hold to play", esconder: n => `Hide${n ? " " + n : ""} for 5 minutes`, regrese: "I'm back! 👋",
      pista: "Psst… play with me and you might get a surprise 🎁", pistaJuego: "Psst… catch me and you might get a surprise 🎁",
      reto: "Bet you can't catch me! 😜", aJugar: "Let's play!", ya: "Go! Catch me!", atrapame: "Catch me!", segundos: "Seconds left", salir: "Exit", otra: "Try again",
      instrucciones: (n, s) => `Tap me ${n} times in ${s} seconds`, gano: "You caught me! 🎉", perdio: "So close! Try again", llevas: (n, m) => `You caught me ${n} of ${m} times.`,
      burlas: ["Over here! 😜", "Too slow! 😝", "Oops, almost! 🙈", "Catch me if you can! 🏃"], ay: ["Ouch! 😵", "Got me! 😳", "Nooo! 🙀", "Not again! 😆"], campeon: "You're super fast! 🏆",
      premioT: "🎁 Surprise!", yaTienes: "🎁 You already have your surprise!", premioTxt: p => `You found: ${premioTexto(p, true)}.`, tuCodigo: "Your code", uno: "One per customer.",
      comoUsar: "It applies when you order from this phone, or show it at the counter.", vence: d => `Valid until ${d}.`, usar: "Use it in my order", copiar: "Copy code", copiado: "Code copied ✓", despues: "Use it later", jugar: "🎮 Catch me!",
      cumple: "Happy birthday{, nombre}! 🎂🎉 Today is your day.", cumpleRegalo: r => `Happy birthday{, nombre}! 🎂 Your gift: ${r}.`, verRegalo: "See my gift",
      vivo: { nuevo: n => `Your order #${n} reached the store 📨`, aceptado: n => `Your order #${n} was accepted! 👍`, preparando: n => `Your order #${n} is being prepared 👩‍🍳`, listo: n => `Your order #${n} is ready! ✅`, en_camino: n => `Your order #${n} is on its way 🛵`, otro: n => `Your order #${n} is moving along 📦` }, verPedido: "See order",
      calificar: n => `How was your order #${n}? Rate it in 10 seconds ⭐`, calificarB: "Rate it",
      repetir: n => `The usual{, nombre}? I can repeat your last order${n ? ` (${n})` : ""} in one tap 🔁`, repetirB: "Yes, repeat it!",
      vence: (c, d) => `Your coupon ${c} expires ${d}. Shall we use it? 🏷️`, diaSig: "tomorrow", hoy: "today", usarlo: "Use it",
      envioFalta: v => `You're ${v} away from free delivery! 🚚`, cuponFalta: (v, c) => `You're ${v} away from using your coupon ${c} 🏷️`, pareja: (a, b) => `${a} goes great with ${b} 😋`, agrega: p => `Add ${p}? It's a favorite 🔥`, agregar: "Add", verCarrito: "See my order",
      ayuda: "How can I help?", historia: "📖 Our story" }
  };
  // "{, nombre}" se vuelve ", Ana" si hay nombre y desaparece si no; "{nombre}" igual.
  const ponNombre = (s, n) => String(s || "").replace(/\{(,?\s*)nombre\}/gi, (_, pre) => n ? (pre || "") + n : "").replace(/\s+([!?.,])/g, "$1").trim();
  const horaEn = tz => { try { return +new Intl.DateTimeFormat("en-US", { timeZone: tz || "America/Mexico_City", hour: "numeric", hourCycle: "h23" }).format(new Date()) % 24; } catch (e) { return new Date().getHours(); } };
  const momento = tz => { const h = horaEn(tz); return h >= 5 && h < 12 ? "manana" : h >= 12 && h < 19 ? "tarde" : "noche"; };
  const FRECUENCIA = { pocas: 2, normal: 4, muchas: 6 };
  // Frases propias: antes eran solo texto; ahora { t, on, alta } en el orden que eligió el dueño
  const frasesDe = m => (Array.isArray(m && m.frases) ? m.frases : []).map(f => typeof f === "string" ? { t: f, on: true, alta: false }
    : f && typeof f === "object" ? { t: String(f.t || ""), on: f.on !== false, alta: !!f.alta } : null).filter(f => f && f.t.trim());
  const preguntasDe = m => (Array.isArray(m && m.preguntas) ? m.preguntas : []).filter(q => q && String(q.p || "").trim() && String(q.r || "").trim()).slice(0, 6);
  const ses = { get: k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: k => { try { sessionStorage.setItem(k, "1"); } catch (e) {} } };

  /* ---------- Mascota flotante en el menú ---------- */
  // Partes que el súper admin puede apagar por tienda (tiendas.funciones.msc_*)
  const PARTES = [["msc_mensajes", "💬 Mensajes de la mascota"], ["msc_arrastrar", "✋ Arrastrarla"], ["msc_jugueteo", "🤸 Jugueteo al dejarla presionada"], ["msc_sonido", "🔊 Sonido"],
    ["msc_ocultar", "🙈 Esconderla 5 minutos"], ["msc_pista", "🤫 Pista del regalo"], ["msc_premio", "🎁 Cupón sorpresa"], ["msc_juego", "🎮 Juego ¡Atrápame!"]];
  const superOn = (T, k) => !(T && T.funciones && T.funciones[k] === false);
  // ¿Qué partes están prendidas? (el dueño en mascota.* y el súper admin en funciones.msc_*)
  function partes(T){
    const m = (T && T.mascota) || {}, p = m.premio && typeof m.premio === "object" ? m.premio : {};
    const pct = Math.max(1, Math.min(50, Math.round(+p.pct || 10)));
    return {
      mensajes: superOn(T, "msc_mensajes") && m.mensajes !== false,
      arrastrar: superOn(T, "msc_arrastrar") && m.arrastrar !== false,
      jugueteo: superOn(T, "msc_jugueteo") && m.jugar !== false,
      sonido: superOn(T, "msc_sonido") && m.sonido === true,
      ocultar: superOn(T, "msc_ocultar") && m.ocultar !== false,
      juego: superOn(T, "msc_juego") && m.juego !== false && !((T.preferencias || {}).juego_espera && superOn(T, "juego_espera") && !((T.preferencias.off || []).includes("juego_espera"))),   // en tiendas nuevas espera a su primer pedido
      premio: superOn(T, "msc_premio") && p.on === true ? pct : null,
      pista: superOn(T, "msc_pista") && superOn(T, "msc_premio") && p.on === true && p.pista !== false,
      pistaTxt: typeof p.pista_txt === "string" ? p.pista_txt.trim().slice(0, 160) : "",
      toques: Math.max(3, Math.min(20, Math.round(+p.toques || 6)))
    };
  }
  const premioPct = T => partes(T).premio;
  // Tipos de premio: % de descuento, un producto gratis o 2x1 en un producto
  const tipoPremio = p => p && ["producto", "2x1"].includes(p.tipo) && p.producto ? p.tipo : "descuento";
  const nomP = n => typeof n === "string" ? n : (n && (n.es || n.en)) || "";
  function premioTexto(p, en){
    const tp = tipoPremio(p), n = nomP(p && p.producto);
    if (tp === "producto") return en ? `a free ${n}` : `${n} gratis`;
    if (tp === "2x1") return en ? `2-for-1 on ${n}` : `2x1 en ${n}`;
    return en ? `${(p && p.pct) || 10}% off` : `${(p && p.pct) || 10}% de descuento`;
  }
  function premioCorto(p, en){ const tp = tipoPremio(p); return tp === "producto" ? (en ? "Free" : "Gratis") : tp === "2x1" ? "2x1" : `−${(p && p.pct) || 10}%`; }
  // Premio de muestra (vista previa del panel): usa la configuración de la tienda. nombreDe(pid) devuelve el nombre del producto.
  function premioDemo(T, nombreDe){
    const c = (T && T.mascota && T.mascota.premio) || {}, pct = premioPct(T) || 10, n = c.pid && nombreDe ? nombreDe(c.pid) : "";
    const tipo = ["producto", "2x1"].includes(c.tipo) && n ? c.tipo : "descuento";
    return { codigo: "DEMO" + (tipo === "descuento" ? pct : tipo === "2x1" ? "2X1" : "GRATIS"), pct, tipo, pid: tipo === "descuento" ? null : c.pid, producto: tipo === "descuento" ? null : n, vence: null, usado: false, demo: true };
  }
  const OCULTA_MS = 5 * 60 * 1000;
  const lee = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
  const guarda = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));

  // ctx: { tienda, slug, lang(), productos {id: p}, paquetes [], abrirProducto(pid), cliente(), lealtad(), abierto(), minutosCierre(), redesHTML(), populares(): Promise<[pid]>, ocupado(), vista,
  //        premio(crear): Promise<{codigo,pct,vence,usado,nuevo}|null>, alPremio(p), usarPremio(p) }
  function montar(ctx){
    estilos();
    const T = ctx.tienda || {}, m = Object.assign({}, T.mascota || {}), H = T.historia || {}, tipo = tipoDe(m), P = partes(T);
    const L = () => DEF[ctx.lang && ctx.lang() === "en" ? "en" : "es"], lang = () => ctx.lang && ctx.lang() === "en" ? "en" : "es";
    const nombreM = (m.nombre && String(m.nombre).trim()) || (TIPOS[tipo].nombreDef || "");
    const sl = ctx.slug || "";
    const claveS = "msc-sonido-" + sl, claveV = "msc-visitas-" + sl, claveCalla = "msc-calla-" + sl, claveP = "msc-pos-" + sl, claveO = "msc-oculta-" + sl, claveJ = "msc-juegos-" + sl;
    const sonidoOn = () => P.sonido && (() => { try { return localStorage.getItem(claveS) !== "0"; } catch (e) { return true; } })();
    const el = document.createElement("div"); el.className = "msc" + (m.lado === "izq" ? " izq" : ""); el.style.setProperty("--msc-tam", (({ chico: 50, grande: 78 })[m.tam] || 60) + "px");
    el.innerHTML = `<button class="msc-btn" type="button" aria-haspopup="dialog" aria-label="${esc((nombreM ? nombreM + " · " : "") + L().nuestra)}" title="${esc(L().hola)}">${svgMascota(m)}</button>${P.ocultar ? `<button class="msc-x" type="button" aria-label="${esc(L().esconder(nombreM))}" title="${esc(L().esconder(nombreM))}">×</button>` : ""}`;
    document.body.appendChild(el);
    const btn = el.querySelector(".msc-btn");
    if (P.arrastrar) btn.style.touchAction = "none";
    let globo = null, tGlobo = null, mostrados = 0, callado = !P.mensajes, ultimoScroll = 0, jugando = false;
    try { if (sessionStorage.getItem(claveCalla) === "1") callado = true; } catch (e) {}

    // Posición: la que eligió el cliente al arrastrarla (fracciones de la pantalla) o la de la tienda
    let pos = P.arrastrar ? lee(claveP, null) : null;
    if (!pos || typeof pos.x !== "number" || typeof pos.y !== "number") pos = null;
    // Lo de abajo que no debe tapar: "Ver mi pedido", invitaciones y avisos
    const fondoLibre = () => { let fondo = innerHeight;
      document.querySelectorAll(".flota.ver,.invita.ver,.envio-tip:not([hidden])").forEach(x => { const r = x.getBoundingClientRect(); if (r.height && r.top < fondo && r.bottom > innerHeight - 220) fondo = Math.min(fondo, r.top); });
      return fondo; };
    function acomodar(){
      if (el.classList.contains("arrastrando")) return;
      const fondo = fondoLibre(), tam = btn.offsetWidth || 60;
      if (pos) {
        const maxTop = Math.min(innerHeight - tam - 14, fondo - tam - 10);
        const top = lim(8 + pos.y * Math.max(1, innerHeight - tam - 16), 8, Math.max(8, maxTop)), left = lim(8 + pos.x * Math.max(1, innerWidth - tam - 16), 4, innerWidth - tam - 4);
        el.style.top = top + "px"; el.style.left = left + "px"; el.style.right = "auto"; el.style.bottom = "auto";
        el.classList.toggle("izq", pos.x < .5); el.classList.toggle("abajo", top < 150);
      } else {
        const ins = document.body.classList.contains("con-insignia") ? 58 : 0;
        el.style.top = el.style.left = el.style.right = ""; el.classList.toggle("izq", m.lado === "izq"); el.classList.remove("abajo");
        el.style.bottom = fondo < innerHeight ? (innerHeight - fondo + 10) + "px" : `calc(max(14px, env(safe-area-inset-bottom)) + ${ins}px)`;
      }
      const oc = jugando || (ctx.ocupado && ctx.ocupado()); el.classList.toggle("oculta", !!oc); if (oc) quitarGlobo();
    }
    let rafA = 0, tA = null; const pedir = () => { if (!rafA) rafA = requestAnimationFrame(() => { rafA = 0; acomodar(); }); clearTimeout(tA); tA = setTimeout(acomodar, 320); };   // otra vez al terminar las animaciones de entrada
    new MutationObserver(pedir).observe(document.body, { attributes: true, subtree: true, attributeFilter: ["class", "hidden"] });
    new MutationObserver(pedir).observe(document.body, { childList: true });   // ventanas que se abren y cierran (cupón, historia, juego)
    addEventListener("resize", pedir); setTimeout(acomodar, 50);
    // Se inclina hacia donde bajas o subes
    let yAnt = scrollY, tInc = null;
    addEventListener("scroll", () => { const dy = scrollY - yAnt; yAnt = scrollY; ultimoScroll = Date.now();
      btn.style.setProperty("--incl", Math.max(-12, Math.min(12, dy * .8)).toFixed(1) + "deg"); clearTimeout(tInc); tInc = setTimeout(() => btn.style.setProperty("--incl", "0deg"), 180); }, { passive: true });

    function quitarGlobo(){ clearTimeout(tGlobo); if (globo) { globo.remove(); globo = null; } }
    const evento = (k, a, v) => { if (k && ctx.ev) try { ctx.ev(k, a, v); } catch (e) {} };
    function decir(texto, accion, forzar, k){
      quitarGlobo(); if (!texto || (callado && !forzar) || el.classList.contains("escondida")) return;
      evento(k, "ver");
      globo = document.createElement("div"); globo.className = "msc-globo"; globo.setAttribute("role", "status");
      globo.innerHTML = `<span>${esc(texto)}</span>${accion ? `<br><button type="button" class="acc">${esc(accion.txt)} →</button>` : ""}<button type="button" class="x" aria-label="${L().cerrar}">×</button>`;
      el.appendChild(globo);
      globo.querySelector(".x").onclick = e => { e.stopPropagation(); quitarGlobo(); callado = true; try { sessionStorage.setItem(claveCalla, "1"); } catch (x) {} };
      if (accion) globo.querySelector(".acc").onclick = e => { e.stopPropagation(); quitarGlobo(); evento(k, "toque"); if (ctx.marca) ctx.marca(k); accion.fn(); };
      tGlobo = setTimeout(quitarGlobo, accion ? 9000 : 7000);
    }

    /* --- Cupón sorpresa --- */
    let premio = null;   // {codigo, pct, vence, usado}
    const premioListo = P.premio && ctx.premio ? ctx.premio(false).then(p => { premio = p || null; return premio; }).catch(() => null) : Promise.resolve(null);
    async function ganarPremio(){
      if (!P.premio || !ctx.premio) return false;
      await premioListo;
      if (premio && premio.usado) return false;
      let p = premio;
      if (!p) { try { p = await ctx.premio(true); } catch (e) { p = null; } }
      if (!p || p.usado || p.vencido) return false;
      premio = p; if (ctx.alPremio) ctx.alPremio(p);
      mostrarPremio(ctx, m, p, !p.nuevo); premio = Object.assign({}, p, { nuevo: false }); return true;
    }
    function contarJuego(){
      if (!P.premio || (premio && premio.codigo)) return;
      const n = (+lee(claveJ, 0) || 0) + 1; guarda(claveJ, n);
      if (n >= P.toques) { guarda(claveJ, 0); setTimeout(ganarPremio, 700); }
    }

    /* --- ¡Atrápame! --- */
    async function iniciarJuego(){
      if (jugando || !P.juego) return;
      jugando = true; quitarGlobo(); acomodar();
      const gano = await atrapame(ctx, m, sonidoOn());
      jugando = false; acomodar();
      if (gano) { const dio = await ganarPremio(); if (!dio) decir(L().campeon, null, true); }
    }
    ctx._jugar = P.juego ? iniciarJuego : null;

    // Arma la fila de mensajes de esta visita
    let visitas = 0; try { visitas = +localStorage.getItem(claveV) || 0; if (!ctx.vista) localStorage.setItem(claveV, visitas + 1); } catch (e) {}
    function cola(){
      const t = L(), q = [], c = ctx.cliente && ctx.cliente(), nom = m.por_nombre !== false && c && c.nombre ? String(c.nombre).split(" ")[0] : "";
      const mc = (ctx.mascotaCliente && ctx.mascotaCliente()) || {};
      const sal = m.saludos || {}, mo = momento(T.zona_horaria);
      let saludo = sal[mo] && String(sal[mo]).trim() ? sal[mo] : (mo === "manana" && tipo === "cafe" ? t.cafeManana : t[mo]);
      if (visitas > 0 && !(sal[mo] && String(sal[mo]).trim()) && Math.random() < .4) saludo = t.regresas;
      // 🎂 Cumpleaños: lo felicita por su nombre y le enseña su regalo
      if (m.cumple !== false && mc.cumple) q.push(mc.regalo_cumple && ctx.verRegalos ? { k: "cumple", txt: ponNombre(t.cumpleRegalo(mc.regalo_cumple.descripcion), nom), accion: { txt: t.verRegalo, fn: ctx.verRegalos } } : { k: "cumple", txt: ponNombre(t.cumple, nom) });
      else q.push({ k: "saludo", txt: ponNombre(saludo, nom) });
      // 📦 Pedido en vivo: cómo va (una vez por estado)
      const pv = m.vivo !== false && ctx.pedidoVivo ? ctx.pedidoVivo() : null;
      if (pv && !ses.get("msc-vivo-" + pv.c + "-" + pv.estado)) { ses.set("msc-vivo-" + pv.c + "-" + pv.estado); q.push({ k: "pedido", txt: (t.vivo[pv.estado] || t.vivo.otro)(pv.id || ""), accion: { txt: t.verPedido, fn: () => { location.href = pv.url; } } }); }
      // ⭐ Calificar el pedido anterior (una sola vez por pedido)
      const cal = m.calificar !== false && mc.calificar;
      if (cal && !lee("msc-calif-" + cal.id, false)) { guarda("msc-calif-" + cal.id, true); q.push({ k: "calificar", txt: t.calificar(cal.id), accion: { txt: t.calificarB, fn: () => { location.href = "/pedido?c=" + encodeURIComponent(cal.codigo) + "#opinion"; } } }); }
      // Frases propias: primero las de prioridad alta, en el orden elegido y rotando entre visitas
      const fr = frasesDe(m).filter(f => f.on), rota = (L2, n) => L2.length ? Array.from({ length: Math.min(n, L2.length) }, (_, i) => L2[(visitas + i) % L2.length]) : [];
      rota(fr.filter(f => f.alta), 2).forEach(f => q.push({ k: "frase", txt: ponNombre(f.t, nom) }));
      // 🔁 ¿Lo de siempre?
      const rp = m.repetir !== false && ctx.repetible ? ctx.repetible() : null;
      if (rp) q.push({ k: "repetir", txt: ponNombre(t.repetir(rp.resumen), nom), accion: { txt: t.repetirB, fn: rp.fn } });
      // 🏷️ Cupones por vencer
      (m.vencer !== false && ctx.porVencer ? ctx.porVencer() : []).slice(0, 1).forEach(x => q.push({ k: "vencer", txt: t.vence(x.codigo, x.dias <= 0 ? t.hoy : t.diaSig), accion: { txt: t.usarlo, fn: x.fn } }));
      const ab = ctx.abierto ? ctx.abierto() : null, min = ctx.minutosCierre ? ctx.minutosCierre() : null;
      if (ab === false) q.push({ k: "cierre", txt: t.cerrado });
      else if (m.cierre !== false && min != null && min > 0 && min <= 45) q.push({ k: "cierre", txt: t.cierra(min) });
      q.push({ pista: true });
      const le = m.lealtad !== false && ctx.lealtad && ctx.lealtad();
      if (le && le.para_cortesia && le.cortesia) q.push({ k: "lealtad", txt: (le.visitas || 0) >= le.para_cortesia ? t.lealListo(le.cortesia) : t.leal(le.visitas || 0, le.para_cortesia, le.cortesia) });
      if (m.promos !== false && (ctx.paquetes || []).length) { const k = ctx.paquetes[Math.floor(Math.random() * ctx.paquetes.length)]; q.push({ k: "promo", txt: t.promo(tx(k.nombre, lang())), accion: { txt: t.ver, fn: () => ctx.abrirProducto(k.id) } }); }
      else if (m.promos !== false) { const of = Object.values(ctx.productos || {}).filter(p => p.oferta != null); if (of.length) { const p = of[Math.floor(Math.random() * of.length)]; q.push({ k: "promo", txt: t.promo(tx(p.nombre, lang())), accion: { txt: t.ver, fn: () => ctx.abrirProducto(p.id) } }); } }
      if (m.recomendar !== "no") q.push({ rec: true });
      rota(fr.filter(f => !f.alta), 2).forEach(f => q.push({ k: "frase", txt: ponNombre(f.t, nom) }));
      if (P.juego) q.push({ reto: true });
      return q;
    }
    // La pista solo sale si la tienda da cupón y el cliente aún no lo descubre
    async function pista(){
      if (!P.pista) return null;
      await premioListo; if (premio) return null;
      const t = L();
      return { k: "pista", txt: P.pistaTxt || (P.juego ? t.pistaJuego : t.pista), accion: P.juego ? { txt: t.aJugar, fn: iniciarJuego } : null, pista: true };
    }
    let recPids = null;
    async function recomendacion(){
      const t = L(), PR = ctx.productos || {};
      let lista = m.recomendar === "elegir" && Array.isArray(m.recomendados) ? m.recomendados.filter(id => PR[id]) : [];
      let popular = false;
      if (!lista.length && ctx.populares) { if (recPids === null) { try { recPids = (await ctx.populares()) || []; } catch (e) { recPids = []; } } lista = recPids.filter(id => PR[id]); popular = lista.length > 0; }
      if (!lista.length) lista = Object.values(PR).filter(p => p.foto).map(p => p.id);
      if (!lista.length) return null;
      const p = PR[lista[Math.floor(Math.random() * Math.min(lista.length, 3))]];
      return { k: "rec", txt: (popular ? t.popular : t.recomienda)(tx(p.nombre, lang())), accion: { txt: t.ver, fn: () => ctx.abrirProducto(p.id) } };
    }
    const max = FRECUENCIA[m.frecuencia] || FRECUENCIA.normal;
    let Q = null, pistaDada = false, secHasta = 0;
    async function siguiente(){
      if (mostrados >= max + (pistaDada ? 1 : 0)) return;
      if (callado && (pistaDada || !P.pista)) return;
      if ((ctx.ocupado && ctx.ocupado()) || jugando || el.classList.contains("escondida") || document.visibilityState !== "visible" || document.querySelector(".msc-velo")) return setTimeout(siguiente, 4000);
      if (Date.now() < secHasta) return setTimeout(siguiente, secHasta - Date.now() + 1500);   // deja leer la frase de la sección
      Q = Q || cola(); let it = Q.shift(); if (!it) return;
      if (it.pista) { it = await pista(); if (!it) return siguiente(); pistaDada = true; }
      else if (callado) return siguiente();   // con los mensajes apagados solo sale la pista
      else if (it.rec) { it = await recomendacion(); if (!it) return siguiente(); }
      else if (it.reto) { if (pistaDada && P.pista && !premio) return siguiente(); it = { k: "reto", txt: L().reto, accion: { txt: L().aJugar, fn: iniciarJuego } }; }
      mostrados++; decir(it.txt, it.accion, !!it.pista, it.k);
      // El siguiente mensaje sale después de un rato y solo si la persona sigue viendo el menú
      const espera = mostrados === 1 ? 14000 : 22000;
      setTimeout(function esperar(){ if (Date.now() - ultimoScroll < 60000 || mostrados < 2) siguiente(); else setTimeout(esperar, 8000); }, espera);
    }
    const clienteListo = ctx.cargarCliente ? Promise.race([ctx.cargarCliente().catch(() => null), new Promise(r => setTimeout(r, 2500))]) : Promise.resolve();
    setTimeout(() => clienteListo.then(siguiente), 2600);

    /* --- Empujoncito cuando hay algo en el carrito (máximo 2 por visita, cada idea una sola vez) --- */
    let tEmp = null, empujones = 0;
    document.addEventListener("menuqr:carrito", () => {
      clearTimeout(tEmp); if (m.empujon === false || !ctx.empujon || empujones >= 2) return;
      tEmp = setTimeout(function probar(){
        if (callado || jugando || el.classList.contains("escondida") || document.visibilityState !== "visible") return;
        if ((ctx.ocupado && ctx.ocupado()) || globo) { tEmp = setTimeout(probar, 5000); return; }
        const x = ctx.empujon(L()); if (!x || ses.get("msc-emp-" + sl + "-" + x.clave)) return;
        ses.set("msc-emp-" + sl + "-" + x.clave); empujones++; decir(x.txt, x.accion, false, "empujon");
      }, 6000);
    });

    /* --- Al entrar a una sección de la portada: la frase que escribió la tienda, una vez por sección en cada visita --- */
    let tSec = null;
    document.addEventListener("menuqr:seccion", e => {
      clearTimeout(tSec); const { id, txt } = e.detail || {}; if (!txt || ses.get("msc-sec-" + sl + "-" + id)) return;
      let n = 0;
      tSec = setTimeout(function probar(){
        if (callado || el.classList.contains("escondida")) return;
        if (jugando || (ctx.ocupado && ctx.ocupado()) || document.querySelector(".msc-velo")) { if (++n < 6) tSec = setTimeout(probar, 2500); return; }
        ses.set("msc-sec-" + sl + "-" + id); secHasta = Date.now() + 8000; decir(txt, null, false, "seccion");
      }, 700);
    });

    /* --- Esconderla 5 minutos --- */
    let tVuelve = null;
    function esconder(){
      quitarGlobo(); el.classList.add("escondida"); guarda(claveO, Date.now());
      clearTimeout(tVuelve); tVuelve = setTimeout(volver, OCULTA_MS);
    }
    function volver(){
      try { localStorage.removeItem(claveO); } catch (e) {}
      el.classList.remove("escondida"); el.classList.add("regresa"); setTimeout(() => el.classList.remove("regresa"), 900); acomodar();
      if (!callado) setTimeout(() => decir(L().regrese), 700);
    }
    if (P.ocultar) {
      const o = +lee(claveO, 0) || 0, falta = o + OCULTA_MS - Date.now();
      if (falta > 0) { el.classList.add("escondida"); tVuelve = setTimeout(volver, falta); }
      el.querySelector(".msc-x").addEventListener("click", e => { e.stopPropagation(); esconder(); });
    }

    /* --- Tocar, dejar presionada (jugueteo) y arrastrar --- */
    const PREG = preguntasDe(m);
    function menuPreguntas(){
      quitarGlobo(); globo = document.createElement("div"); globo.className = "msc-globo msc-menu"; globo.setAttribute("role", "dialog");
      globo.innerHTML = `<span><b>${esc(L().ayuda)}</b></span><div class="msc-preg">${ctx.comoPedir ? `<button type="button" data-como>🧭 ${esc(ctx.comoPedir.txt)}</button>` : ""}${PREG.map((q, i) => `<button type="button" data-q="${i}">${esc(q.p)}</button>`).join("")}<button type="button" data-h>${esc(L().historia)}</button></div><button type="button" class="x" aria-label="${L().cerrar}">×</button>`;
      el.appendChild(globo);
      globo.onclick = e => {
        e.stopPropagation(); const b = e.target.closest("button"); if (!b) return;
        if (b.classList.contains("x")) return quitarGlobo();
        if (b.hasAttribute("data-h")) { quitarGlobo(); return abrirHistoria(ctx); }
        if (b.hasAttribute("data-como")) { quitarGlobo(); evento("guia", "toque"); return ctx.comoPedir.fn(); }
        const q = PREG[+b.dataset.q]; evento("pregunta", "toque"); if (q) decir(ponNombre(q.r, ""), null, true, null);
      };
      evento("pregunta", "ver"); clearTimeout(tGlobo); tGlobo = setTimeout(quitarGlobo, 15000);
    }
    const alTocar = () => { if (PREG.length || ctx.comoPedir) { if (globo && globo.classList.contains("msc-menu")) return quitarGlobo(); return menuPreguntas(); } quitarGlobo(); abrirHistoria(ctx); };
    const alJugar = () => { if (!P.jugueteo) return; juguetear(btn, m, sonidoOn()); const c = L().cosquillas; if (!callado) decir(c[Math.floor(Math.random() * c.length)]); contarJuego(); };
    let tP = null, jugo = false, drag = null, movio = false;
    btn.addEventListener("pointerdown", e => {
      if (e.button > 0) return; jugo = false; movio = false; btn.classList.add("apreta");
      const r = el.getBoundingClientRect(); drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, l: r.left, t: r.top };
      tP = setTimeout(() => { if (movio) return; jugo = true; btn.classList.remove("apreta"); alJugar(); }, 450);
    });
    btn.addEventListener("pointermove", e => {
      if (!drag || !P.arrastrar || jugo) return;
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      if (!movio && Math.hypot(dx, dy) < 9) return;
      if (!movio) { movio = true; clearTimeout(tP); btn.classList.remove("apreta"); try { btn.setPointerCapture(drag.id); } catch (x) {} el.classList.add("arrastrando"); quitarGlobo(); }
      const tam = btn.offsetWidth || 60;
      el.style.left = lim(drag.l + dx, 4, innerWidth - tam - 4) + "px"; el.style.top = lim(drag.t + dy, 4, innerHeight - tam - 4) + "px"; el.style.right = el.style.bottom = "auto";
    });
    const soltar = () => {
      clearTimeout(tP); btn.classList.remove("apreta");
      if (movio && drag) {
        const r = el.getBoundingClientRect(), tam = btn.offsetWidth || 60;
        pos = { x: lim((r.left - 8) / Math.max(1, innerWidth - tam - 16), 0, 1), y: lim((r.top - 8) / Math.max(1, innerHeight - tam - 16), 0, 1) };
        guarda(claveP, pos); el.classList.remove("arrastrando"); acomodar();
      }
      drag = null;
    };
    btn.addEventListener("pointerup", soltar); btn.addEventListener("pointercancel", soltar);
    btn.addEventListener("pointerleave", () => { if (!movio) { clearTimeout(tP); btn.classList.remove("apreta"); } });
    btn.addEventListener("contextmenu", e => e.preventDefault());
    btn.addEventListener("dragstart", e => e.preventDefault());
    btn.addEventListener("click", e => { e.preventDefault(); if (movio) { movio = false; return; } if (jugo) { jugo = false; return; } alTocar(); });
    return { decir, quitar: () => el.remove(), acomodar, jugar: iniciarJuego, esconder, premio: () => premio };
  }

  /* ---------- Confeti ---------- */
  function confeti(n = 70){
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) n = 18;
    const c = document.createElement("div"); c.className = "msc-confeti"; c.setAttribute("aria-hidden", "true");
    const cols = ["#ff5a5f", "#ffc23d", "#2d8a4e", "#3b82f6", "#a855f7", "#ff8c42"];
    for (let i = 0; i < n; i++) { const s = document.createElement("i");
      s.style.cssText = `left:${Math.random() * 100}%;background:${cols[i % cols.length]};--dx:${(Math.random() * 160 - 80).toFixed(0)}px;--rot:${(Math.random() * 900 - 450).toFixed(0)}deg;animation-duration:${(1.6 + Math.random() * 1.4).toFixed(2)}s;animation-delay:${(Math.random() * .35).toFixed(2)}s;${Math.random() < .4 ? "border-radius:50%;" : ""}width:${6 + Math.random() * 6 | 0}px;height:${8 + Math.random() * 8 | 0}px`;
      c.appendChild(s); }
    document.body.appendChild(c); setTimeout(() => c.remove(), 3400);
  }

  /* ---------- Ventana del cupón sorpresa ---------- */
  function mostrarPremio(ctx, m, p, yaLoTenia){
    estilos();
    const l = ctx.lang && ctx.lang() === "en" ? "en" : "es", t = DEF[l];
    const vence = p.vence ? new Date(p.vence + "T12:00:00").toLocaleDateString(l === "en" ? "en-US" : "es-MX", { day: "numeric", month: "long" }) : "";
    const velo = document.createElement("div"); velo.className = "msc-velo"; velo.setAttribute("role", "dialog"); velo.setAttribute("aria-modal", "true"); velo.setAttribute("aria-label", t.premioT);
    velo.innerHTML = `<div class="msc-hoja msc-premio"><button type="button" class="cerrar-h" aria-label="${t.cerrar}">×</button>
      <div class="pr-regalo" aria-hidden="true"><span class="pr-caja">🎁</span>${svgMascota(m)}</div>
      <h2>${esc(yaLoTenia ? t.yaTienes : t.premioT)}</h2>
      <p>${esc(t.premioTxt(p))}</p>
      <div class="pr-ticket"><small>${t.tuCodigo}</small><b>${esc(p.codigo)}</b><span>${esc(premioCorto(p, l === "en"))}</span></div>
      <p class="pr-nota">${esc(t.comoUsar)}${vence ? " " + esc(t.vence(vence)) : ""} ${esc(t.uno)}</p>
      <div class="h-acc">${ctx.usarPremio ? `<button type="button" class="h-btn" data-pr="usar">${t.usar}</button>` : ""}<button type="button" class="h-btn sec" data-pr="copiar">${t.copiar}</button><button type="button" class="h-btn sec" data-pr="cerrar">${t.despues}</button></div></div>`;
    const antes = document.body.style.overflow; document.body.style.overflow = "hidden";
    document.body.appendChild(velo); if (!yaLoTenia) confeti();
    const cerrar = () => { velo.remove(); document.body.style.overflow = antes; document.removeEventListener("keydown", tecla); };
    const tecla = e => { if (e.key === "Escape") cerrar(); }; document.addEventListener("keydown", tecla);
    velo.addEventListener("click", async e => {
      if (e.target === velo || e.target.closest(".cerrar-h")) return cerrar();
      const b = e.target.closest("[data-pr]"); if (!b) return;
      if (b.dataset.pr === "cerrar") return cerrar();
      if (b.dataset.pr === "usar") { cerrar(); return ctx.usarPremio(p); }
      if (b.dataset.pr === "copiar") { try { await navigator.clipboard.writeText(p.codigo); b.textContent = t.copiado; } catch (x) {} }
    });
    setTimeout(() => (velo.querySelector("[data-pr=usar]") || velo.querySelector(".cerrar-h")).focus(), 60);
  }

  /* ---------- Juego ¡Atrápame! ---------- */
  // Tócala 5 veces en 15 segundos. Cada vez salta más rápido. Nunca tapa "Ver mi pedido" y se puede salir cuando quieras.
  function atrapame(ctx, m, conSonido){
    estilos();
    const l = ctx.lang && ctx.lang() === "en" ? "en" : "es", t = DEF[l], META = 5, SEG = 15, tipo = tipoDe(m);
    const quieto = matchMedia("(prefers-reduced-motion:reduce)").matches;
    return new Promise(fin => {
      let fondo = innerHeight;
      document.querySelectorAll(".flota.ver,.invita.ver").forEach(x => { const r = x.getBoundingClientRect(); if (r.height && r.top < fondo && r.bottom > innerHeight - 220) fondo = Math.min(fondo, r.top); });
      const capa = document.createElement("div"); capa.className = "msc-juego"; capa.style.bottom = Math.max(0, innerHeight - fondo) + "px";
      capa.setAttribute("role", "dialog"); capa.setAttribute("aria-label", t.atrapame);
      capa.innerHTML = `<div class="mj-hud"><span class="mj-t" aria-label="${t.segundos}">⏱ <b>${SEG}</b></span><span class="mj-n">🎯 <b>0</b>/${META}</span><button type="button" class="mj-salir">${t.salir} ✕</button></div>
        <div class="mj-msg" role="status">${esc(t.instrucciones(META, SEG))}</div>
        <button type="button" class="mj-bicho" aria-label="${t.atrapame}">${svgMascota(m)}<span class="mj-cara" aria-hidden="true"></span></button>`;
      document.body.appendChild(capa);
      const bicho = capa.querySelector(".mj-bicho"), msg = capa.querySelector(".mj-msg"), hudT = capa.querySelector(".mj-t b"), hudN = capa.querySelector(".mj-n b"), cara = capa.querySelector(".mj-cara");
      let n = 0, t0 = 0, tMov = null, tReloj = null, activo = false, x = 0, y = 0, terminado = false;
      const TAM = 78;
      const caja = () => { const r = capa.getBoundingClientRect(), hud = capa.querySelector(".mj-hud").getBoundingClientRect().bottom - r.top; return { w: r.width, h: r.height, arriba: hud + 60 }; };
      const ponCara = (c, ms = 700) => { cara.textContent = c; cara.classList.remove("ver"); void cara.offsetWidth; cara.classList.add("ver"); clearTimeout(ponCara.t); ponCara.t = setTimeout(() => cara.classList.remove("ver"), ms); };
      const decirMsg = s => { msg.textContent = s; msg.classList.remove("ver"); void msg.offsetWidth; msg.classList.add("ver"); };
      function colocar(nx, ny, rapido){
        const vel = quieto ? 0 : Math.max(.16, .5 - n * .07);
        bicho.style.transition = rapido === false ? "none" : `transform ${vel}s cubic-bezier(.3,1.4,.5,1)`;
        bicho.style.transform = `translate(${nx}px,${ny}px)`; x = nx; y = ny;
      }
      function rastro(){
        if (quieto) return;
        const s = document.createElement("span"); s.className = "mj-rastro"; s.textContent = ["💨", "✨", "💨", "⭐"][Math.random() * 4 | 0];
        s.style.left = (x + TAM / 2) + "px"; s.style.top = (y + TAM / 2) + "px"; capa.appendChild(s); setTimeout(() => s.remove(), 700);
        const g = document.createElement("span"); g.className = "mj-fantasma"; g.innerHTML = svgMascota(m); g.style.transform = `translate(${x}px,${y}px)`; capa.appendChild(g); setTimeout(() => g.remove(), 420);
      }
      function saltar(){
        const c = caja(); let nx, ny, i = 0;
        do { nx = Math.random() * Math.max(10, c.w - TAM - 16) + 8; ny = c.arriba + Math.random() * Math.max(10, c.h - c.arriba - TAM - 12); i++; }
        while (i < 20 && Math.hypot(nx - x, ny - y) < Math.min(c.w, c.h) * .3);
        rastro(); colocar(nx, ny);
        if (Math.random() < .35) ponCara(["😜", "😝", "🙈", "🏃"][Math.random() * 4 | 0]);
      }
      const ritmo = () => Math.max(430, 1250 - n * 170);
      function programar(){ clearTimeout(tMov); if (!activo) return; tMov = setTimeout(() => { saltar(); if (Math.random() < .3) decirMsg(t.burlas[Math.random() * t.burlas.length | 0]); programar(); }, ritmo()); }
      function reloj(){
        const quedan = Math.max(0, SEG - (Date.now() - t0) / 1000); hudT.textContent = Math.ceil(quedan);
        capa.querySelector(".mj-t").classList.toggle("poco", quedan <= 5);
        if (quedan <= 0) return perder();
        tReloj = setTimeout(reloj, 100);
      }
      function empezar(){
        n = 0; hudN.textContent = "0"; terminado = false;
        const c = caja(); colocar((c.w - TAM) / 2, c.arriba + (c.h - c.arriba - TAM) / 2, false);
        capa.querySelectorAll(".mj-fin").forEach(e => e.remove()); bicho.hidden = false;
        decirMsg(t.reto); ponCara("😜", 1200);
        setTimeout(() => { if (terminado) return; activo = true; t0 = Date.now(); reloj(); saltar(); programar(); decirMsg(t.ya); }, 900);
      }
      function atrapada(e){
        e.preventDefault(); e.stopPropagation(); if (!activo) return;
        n++; hudN.textContent = n; ponCara(["😵", "😳", "🙀", "😆", "🤩"][Math.min(n - 1, 4)]);
        bicho.classList.remove("pum"); void bicho.offsetWidth; bicho.classList.add("pum");
        if (conSonido) sonar(SONIDOS[m.sonido_tipo] ? m.sonido_tipo : TIPOS[tipo].sonido);
        if (navigator.vibrate) try { navigator.vibrate(25); } catch (x) {}
        if (n >= META) return ganar();
        decirMsg(t.ay[Math.random() * t.ay.length | 0]);
        clearTimeout(tMov); setTimeout(() => { if (activo) { saltar(); programar(); } }, 160);
      }
      function fallo(e){
        if (!activo || e.target.closest(".mj-hud,.mj-bicho,.mj-fin")) return;
        const r = capa.getBoundingClientRect(), s = document.createElement("span"); s.className = "mj-rastro"; s.textContent = "💨";
        s.style.left = (e.clientX - r.left) + "px"; s.style.top = (e.clientY - r.top) + "px"; capa.appendChild(s); setTimeout(() => s.remove(), 700);
      }
      function parar(){ activo = false; terminado = true; clearTimeout(tMov); clearTimeout(tReloj); }
      function ganar(){
        parar(); ponCara("🥳", 2000); decirMsg(t.gano); confeti();
        setTimeout(() => cerrar(true), 1500);
      }
      function perder(){
        parar(); ponCara("😝", 2000); decirMsg(t.perdio);
        const f = document.createElement("div"); f.className = "mj-fin";
        f.innerHTML = `<b>${esc(t.perdio)}</b><span>${esc(t.llevas(n, META))}</span><div><button type="button" class="h-btn" data-mj="otra">${t.otra}</button><button type="button" class="h-btn sec" data-mj="salir">${t.salir}</button></div>`;
        capa.appendChild(f); setTimeout(() => f.querySelector("[data-mj=otra]").focus(), 50);
      }
      function cerrar(gano){ parar(); capa.remove(); document.removeEventListener("keydown", tecla); fin(!!gano); }
      const tecla = e => { if (e.key === "Escape") cerrar(false); };
      document.addEventListener("keydown", tecla);
      bicho.addEventListener("pointerdown", atrapada);
      bicho.addEventListener("click", e => { e.preventDefault(); if (e.detail === 0) atrapada(e); });
      capa.addEventListener("pointerdown", fallo);
      capa.addEventListener("click", e => {
        if (e.target.closest(".mj-salir")) return cerrar(false);
        const b = e.target.closest("[data-mj]"); if (!b) return;
        if (b.dataset.mj === "otra") empezar(); else cerrar(false);
      });
      empezar();
      setTimeout(() => capa.querySelector(".mj-salir").focus({ preventScroll: true }), 50);
    });
  }

  /* ---------- Ventana "Nuestra historia" ---------- */
  function abrirHistoria(ctx, vista){
    estilos();
    const T = ctx.tienda || {}, m = T.mascota || {}, H = T.historia || {}, l = ctx.lang && ctx.lang() === "en" ? "en" : "es", t = DEF[l], tipo = tipoDe(m);
    const nombreM = (m.nombre && String(m.nombre).trim()) || TIPOS[tipo].nombreDef || "";
    const prods = ctx.hechosOn === false ? [] : productosHechos(H, id => (ctx.productos || {})[id], l);
    const formaH = (prods[0] || {}).forma || TIPOS[tipo].forma || "taza";
    const fotos = (Array.isArray(H.fotos) ? H.fotos : []).filter(urlOk).slice(0, 6);
    const hayMas = Array.isArray(H.bloques) && H.bloques.length > 0, P = partes(T), secc = String(H.seccion || "").trim();
    const velo = document.createElement("div"); velo.className = "msc-velo"; velo.setAttribute("role", "dialog"); velo.setAttribute("aria-modal", "true"); velo.setAttribute("aria-label", H.titulo || t.nuestra);
    const antes = document.body.style.overflow; document.body.style.overflow = "hidden";
    const cerrar = () => { velo.remove(); document.body.style.overflow = antes; document.removeEventListener("keydown", tecla); };
    const tecla = e => { if (e.key === "Escape") cerrar(); };
    document.addEventListener("keydown", tecla);
    const sonOn = () => { try { return localStorage.getItem("msc-sonido-" + (ctx.slug || "")) !== "0"; } catch (e) { return true; } };
    const principal = () => `
      <div class="h-portada${urlOk(H.portada) ? `" style="background-image:url('${esc(H.portada)}')` : " sin"}"></div>
      <div class="h-cab"><button type="button" class="msc-btn h-mascota" style="--msc-tam:86px;animation:none" aria-label="${esc(nombreM || t.nuestra)}">${svgMascota(m)}</button><div class="h-tit"><small>${esc(t.soy(nombreM, T.nombre || ""))}</small><h2>${esc(H.titulo || t.nuestra)}</h2></div></div>
      <div class="h-cuerpo">${/^\d{4}$/.test(String(H.anio || "")) ? `<span class="h-desde">✨ ${esc(t.desde(H.anio))}</span>` : ""}
        ${H.resumen ? `<p>${esc(H.resumen)}</p>` : tx(T.lema, l) ? `<p>${esc(tx(T.lema, l))}</p>` : ""}
        ${fotos.length ? `<div class="h-fotos">${fotos.map(f => `<img src="${esc(f)}" alt="" loading="lazy">`).join("")}</div>` : ""}
        <div class="h-acc">${prods.length ? `<button type="button" class="h-btn" data-h="hechos">${esc(H.hechos && H.hechos.titulo ? H.hechos.titulo : t.hechosT[formaH] || t.hechos)}</button>` : ""}
          ${hayMas && ctx.urlHistoria ? `<a class="h-btn${prods.length ? " sec" : ""}" href="${esc(ctx.urlHistoria)}">${esc(secc ? t.ver + " " + secc : t.conocer)} →</a>` : ""}
          ${ctx._jugar ? `<button type="button" class="h-btn sec" data-h="jugar">${t.jugar}</button>` : ""}</div>
        ${ctx.redesHTML ? `<div class="redes" style="margin:10px 0 4px">${ctx.redesHTML()}</div>` : ""}</div>`;
    const hechosV = pid => `<div class="h-cuerpo" style="padding-top:58px"><button type="button" class="h-btn sec" data-h="volver" style="min-height:40px;margin-bottom:10px">${t.volver}</button><h2 style="margin:0 0 8px;font:700 20px/1.25 var(--f-tit,Lora),Georgia,serif;color:var(--cafe,#5a3a26)">${esc(H.hechos && H.hechos.titulo ? H.hechos.titulo : t.hechosT[formaH] || t.hechos)}</h2><div id="hzCaja"></div></div>`;
    velo.innerHTML = `<div class="msc-hoja"><button type="button" class="cerrar-h" aria-label="${t.cerrar}">×</button>${P.sonido ? `<button type="button" class="sonido-h" aria-pressed="${sonOn()}" aria-label="${sonOn() ? t.sonOn : t.sonOff}">${sonOn() ? "🔊" : "🔇"}</button>` : ""}<div class="h-dentro"></div></div>`;
    document.body.appendChild(velo);
    const dentro = velo.querySelector(".h-dentro");
    const pintar = (modo, pid) => {
      dentro.innerHTML = modo === "hechos" ? hechosV(pid) : principal();
      if (modo === "hechos") vistaHechos(dentro.querySelector("#hzCaja"), prods, l, pid);
      const hm = dentro.querySelector(".h-mascota"); if (hm && P.jugueteo) presionable(hm, () => juguetear(hm, m, P.sonido && sonOn()), () => juguetear(hm, m, P.sonido && sonOn()));
      velo.querySelector(".msc-hoja").scrollTop = 0;
    };
    velo.addEventListener("click", e => {
      if (e.target === velo || e.target.closest(".cerrar-h")) return cerrar();
      const s = e.target.closest(".sonido-h"); if (s) { const on = !sonOn(); try { localStorage.setItem("msc-sonido-" + (ctx.slug || ""), on ? "1" : "0"); } catch (x) {} s.textContent = on ? "🔊" : "🔇"; s.setAttribute("aria-pressed", on); s.setAttribute("aria-label", on ? t.sonOn : t.sonOff); return; }
      const b = e.target.closest("[data-h]"); if (!b) return;
      if (b.dataset.h === "hechos") pintar("hechos"); else if (b.dataset.h === "volver") pintar("inicio");
      else if (b.dataset.h === "jugar") { cerrar(); ctx._jugar(); }
    });
    pintar(vista && vista.hechos ? "hechos" : "inicio", vista && vista.pid);
    setTimeout(() => velo.querySelector(".cerrar-h").focus(), 30);
    return cerrar;
  }

  /* ---------- Página completa de la historia (bloques) ---------- */
  const BLOQUES = { texto: "📝 Texto", foto: "🖼️ Foto", galeria: "🎞️ Galería", linea: "📅 Línea del tiempo", equipo: "👥 Equipo", video: "🎬 Video", cita: "💬 Frase", ubicacion: "📍 Ubicación", hechos: "☕ De qué está hecho" };
  function videoEmbed(u){
    u = String(u || "").trim(); let m;
    if ((m = u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/))) return `<iframe src="https://www.youtube-nocookie.com/embed/${m[1]}" title="Video" allow="accelerometer; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe>`;
    if ((m = u.match(/vimeo\.com\/(\d+)/))) return `<iframe src="https://player.vimeo.com/video/${m[1]}" title="Video" allowfullscreen loading="lazy"></iframe>`;
    if (/^https:\/\/.+\.(mp4|webm)(\?|$)/i.test(u)) return `<video src="${esc(u)}" controls playsinline preload="metadata"></video>`;
    return "";
  }
  function bloquesHTML(H, opts = {}){
    const l = opts.lang === "en" ? "en" : "es";
    return (Array.isArray(H && H.bloques) ? H.bloques : []).map((b, i) => {
      if (!b || !BLOQUES[b.t]) return "";
      const tit = b.titulo ? `<h2>${esc(b.titulo)}</h2>` : "";
      if (b.t === "texto") return b.texto || b.titulo ? `<section class="b-texto">${tit}<p>${esc(b.texto || "")}</p></section>` : "";
      if (b.t === "foto") return urlOk(b.url) ? `<figure class="b-foto"><img src="${esc(b.url)}" alt="${esc(b.pie || "")}" loading="lazy">${b.pie ? `<figcaption>${esc(b.pie)}</figcaption>` : ""}</figure>` : "";
      if (b.t === "galeria") { const f = (b.fotos || []).filter(urlOk); return f.length ? `<section class="b-galeria">${tit}<div class="gal">${f.map(u => `<img src="${esc(u)}" alt="" loading="lazy">`).join("")}</div></section>` : ""; }
      if (b.t === "linea") { const it = (b.items || []).filter(x => x && (x.anio || x.texto)); return it.length ? `<section class="b-linea">${tit}<ol>${it.map(x => `<li><b>${esc(x.anio || "")}</b><span>${esc(x.texto || "")}</span></li>`).join("")}</ol></section>` : ""; }
      if (b.t === "equipo") { const p = (b.personas || []).filter(x => x && x.nombre); return p.length ? `<section class="b-equipo">${tit}<div class="eq">${p.map(x => `<div>${urlOk(x.foto) ? `<img src="${esc(x.foto)}" alt="" loading="lazy">` : `<span class="sin-f">${esc((x.nombre || "?")[0])}</span>`}<b>${esc(x.nombre)}</b><small>${esc(x.rol || "")}</small></div>`).join("")}</div></section>` : ""; }
      if (b.t === "video") { const v = videoEmbed(b.url); return v ? `<section class="b-video">${tit}<div class="vid">${v}</div></section>` : ""; }
      if (b.t === "cita") return b.texto ? `<blockquote class="b-cita"><p>“${esc(b.texto)}”</p>${b.autor ? `<cite>— ${esc(b.autor)}</cite>` : ""}</blockquote>` : "";
      if (b.t === "ubicacion") return opts.ubicacion ? `<section class="b-ubi">${tit || `<h2>${l === "en" ? "Visit us" : "Visítanos"}</h2>`}${opts.ubicacion}</section>` : "";
      if (b.t === "hechos") return `<section class="b-hechos">${tit || `<h2>${l === "en" ? "What's inside?" : "¿De qué está hecho?"}</h2>`}<div data-hechos-bloque="${i}"></div></section>`;
      return "";
    }).join("");
  }

  /* ---------- Ayuda para escribir la historia (sin IA: arma un texto con las respuestas) ---------- */
  function armarTexto(r){
    const n = (r.nombre || "nuestro negocio").trim(), partes = [];
    const anio = /^\d{4}$/.test(String(r.anio || "")) ? r.anio : "";
    if (r.inicio) partes.push((anio ? `Desde ${anio}, ` : "") + r.inicio.trim().replace(/^./, c => anio ? c.toLowerCase() : c.toUpperCase()).replace(/\.?$/, "."));
    else if (anio) partes.push(`${n} abrió sus puertas en ${anio}.`);
    if (r.unico) partes.push(`Lo que nos hace diferentes: ${r.unico.trim().replace(/^./, c => c.toLowerCase()).replace(/\.?$/, ".")}`);
    if (r.quien) partes.push(`Detrás de cada pedido está ${r.quien.trim().replace(/\.?$/, ".")}`);
    if (r.mensaje) partes.push(r.mensaje.trim().replace(/^./, c => c.toUpperCase()).replace(/[.!]?$/, "!"));
    if (!partes.length) partes.push(`En ${n} preparamos todo con cariño para ti. ¡Gracias por visitarnos!`);
    return partes.join(" ");
  }

  return { DISFRACES, disfrazHoy, frasesDe, preguntasDe, PARTES, partes, premioPct, tipoPremio, premioTexto, premioCorto, premioDemo, confeti, atrapame, mostrarPremio, TIPOS, COLOR_DEF, JUGUETEOS, SONIDOS, INGS, FORMAS, BLOQUES, svgMascota, adivinar, tipoDe, estilos, sonar, juguetear, presionable, montar, abrirHistoria, pintarHechos, vistaHechos, productosHechos, bloquesHTML, armarTexto, nomCapa, capasValidas, ponNombre, DEF, urlOk };
})();
