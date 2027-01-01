/* Catálogo compartido por el panel y el registro:
   - TEMAS: combinaciones de colores y letras listas para usar.
   - ESTILOS: formas de acomodar el menú (clásico, cuadrícula, fotos grandes, lista, carta, por grupos).
   - Galerías visuales para elegir tema y estilo.
   - "Llenar con una foto": manda la foto a la función leer-foto y deja revisar el resultado. */
window.CATALOGO = (() => {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- Colores ---------- */
  const hex = h => { h = h.replace("#", ""); if (h.length === 3) h = h.split("").map(x => x + x).join(""); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const mezcla = (a, b, t) => "#" + hex(a).map((v, i) => Math.round(v * (1 - t) + hex(b)[i] * t).toString(16).padStart(2, "0")).join("");
  // Pasteles (etiquetas, avisos) derivados de los colores del tema, sobre su propio fondo.
  const pasteles = t => ({ p1: mezcla(t.acento, t.fondo, .72), p2: mezcla(t.principal, t.fondo, .82), p3: mezcla(t.acento, t.fondo, .5),
                           p4: mezcla(t.principal, "#000000", .25), p5: mezcla(t.principal, t.fondo, .68), p6: mezcla(t.acento, t.fondo, .6) });

  const BASE = {
    "AO Café":        { principal: "#1f5a57", acento: "#b98a5e", fondo: "#f7f1e6", papel: "#fffaf2", texto: "#2b2118", suave: "#7a6a5c", pie: "#5a3a26", linea: "#eadfcd", fuente_titulos: "Lora", fuente_texto: "Figtree",
                        p1: "#f6ecc5", p2: "#d7e6ee", p3: "#dcc3a3", p4: "#6b4130", p5: "#cfe0b4", p6: "#f3d9a8", para: "Cafetería" },
    "Taquería":       { principal: "#b8321e", acento: "#f2b134", fondo: "#fff6ea", papel: "#ffffff", texto: "#2a1a12", suave: "#7b5d4b", pie: "#7a2416", linea: "#f1dcc4", fuente_titulos: "Poppins", fuente_texto: "Nunito", para: "Tacos y antojitos" },
    "Mexicano":       { principal: "#c2185b", acento: "#f4a300", fondo: "#fff8ef", papel: "#ffffff", texto: "#2a1b1b", suave: "#7a5f5a", pie: "#00796b", linea: "#f3dcc8", fuente_titulos: "Poppins", fuente_texto: "Nunito", para: "Cocina mexicana" },
    "Fresco":         { principal: "#2f7a55", acento: "#f08a5d", fondo: "#f3f8f2", papel: "#ffffff", texto: "#1d2a22", suave: "#5d6f63", pie: "#245c41", linea: "#d9e8dd", fuente_titulos: "Montserrat", fuente_texto: "Lato", para: "Jugos y ensaladas" },
    "Matcha":         { principal: "#5b7f3a", acento: "#c7a76c", fondo: "#f5f7ef", papel: "#ffffff", texto: "#23301a", suave: "#66735a", pie: "#3f5a26", linea: "#dfe6d2", fuente_titulos: "Lora", fuente_texto: "Nunito", para: "Té y saludable" },
    "Espresso":       { principal: "#6f4e37", acento: "#d4a373", fondo: "#f5efe8", papel: "#fffcf8", texto: "#2b1e16", suave: "#7d6a5d", pie: "#3e2a1e", linea: "#e6d9cb", fuente_titulos: "Merriweather", fuente_texto: "Lato", para: "Café de especialidad" },
    "Repostería":     { principal: "#c2577a", acento: "#e7a0b3", fondo: "#fff5f7", papel: "#ffffff", texto: "#3a2229", suave: "#8a6670", pie: "#8f3b57", linea: "#f6dbe2", fuente_titulos: "Pacifico", fuente_texto: "Nunito", para: "Pasteles y postres" },
    "Panadería":      { principal: "#a0632b", acento: "#e9b872", fondo: "#fbf4e6", papel: "#fffdf7", texto: "#33240f", suave: "#80684a", pie: "#6e4214", linea: "#efdfc0", fuente_titulos: "Lora", fuente_texto: "Nunito", para: "Pan y bollería" },
    "Pizzería":       { principal: "#c0392b", acento: "#2e8b57", fondo: "#fffaf0", papel: "#ffffff", texto: "#2b1d14", suave: "#7a6553", pie: "#8e2a1f", linea: "#f0e2cc", fuente_titulos: "Playfair Display", fuente_texto: "Lato", para: "Pizza y pasta" },
    "Mariscos":       { principal: "#0e6e8c", acento: "#f2994a", fondo: "#f2f9fb", papel: "#ffffff", texto: "#12303a", suave: "#5a7782", pie: "#0b4f66", linea: "#d4e9ef", fuente_titulos: "Montserrat", fuente_texto: "Lato", para: "Mariscos y playa" },
    "Burgers":        { principal: "#1f1f1f", acento: "#f2b705", fondo: "#fffbea", papel: "#ffffff", texto: "#1f1f1f", suave: "#6b6250", pie: "#1f1f1f", linea: "#f0e6c0", fuente_titulos: "Montserrat", fuente_texto: "Lato", para: "Hamburguesas y alitas" },
    "Lavanda":        { principal: "#6c5ba7", acento: "#f3b562", fondo: "#f7f5fc", papel: "#ffffff", texto: "#27223a", suave: "#6d6785", pie: "#4b3f80", linea: "#e4dff2", fuente_titulos: "Poppins", fuente_texto: "Figtree", para: "Bebidas y snacks" },
    "Minimal":        { principal: "#111111", acento: "#9a9a9a", fondo: "#ffffff", papel: "#f7f7f7", texto: "#111111", suave: "#666666", pie: "#111111", linea: "#e6e6e6", fuente_titulos: "Poppins", fuente_texto: "Figtree", para: "Moderno y limpio" },
    "Japonés":        { principal: "#b22234", acento: "#2d2d2d", fondo: "#faf7f2", papel: "#ffffff", texto: "#1d1d1d", suave: "#6b6460", pie: "#1d1d1d", linea: "#ebe4da", fuente_titulos: "Merriweather", fuente_texto: "Figtree", para: "Sushi y ramen" },
    "Noche":          { principal: "#c9a45c", acento: "#e07a5f", fondo: "#1e1b18", papel: "#2a2622", texto: "#f5efe6", suave: "#b9ad9e", pie: "#e6c88f", linea: "#3d3731", fuente_titulos: "Playfair Display", fuente_texto: "Figtree", para: "Bar y cena" },
    "Medianoche":     { principal: "#4fb3bf", acento: "#f2c14e", fondo: "#14202b", papel: "#1c2b38", texto: "#eef4f7", suave: "#9fb3c2", pie: "#7fd1da", linea: "#2c3e4e", fuente_titulos: "Montserrat", fuente_texto: "Figtree", para: "Coctelería" }
  };
  const CLAVES_TEMA = ["principal", "acento", "fondo", "papel", "texto", "suave", "pie", "linea", "p1", "p2", "p3", "p4", "p5", "p6", "fuente_titulos", "fuente_texto"];
  const TEMAS = Object.fromEntries(Object.entries(BASE).map(([k, t]) => {
    const { para, ...col } = t; return [k, { ...pasteles(col), ...col, para }];
  }));
  // Colores que se copian al tema de la tienda (sin "para").
  const colores = nombre => { const { para, ...c } = TEMAS[nombre]; return c; };
  // ¿Qué tema coincide con lo guardado? (para marcarlo como elegido)
  const temaActual = tm => Object.keys(TEMAS).find(k => ["principal", "acento", "fondo"].every(c => (tm[c] || "").toLowerCase() === TEMAS[k][c])) || null;

  /* ---------- Estilos del menú ---------- */
  const ESTILOS = {
    clasico:    { nombre: "Clásico",        desc: "Foto a un lado, descripción y precio. Funciona para todo." },
    cuadricula: { nombre: "Cuadrícula",     desc: "Dos columnas con foto grande. Ideal si tienes fotos de casi todo." },
    fotos:      { nombre: "Fotos grandes",  desc: "Una tarjeta grande por producto, como en Instagram. Para lucir platillos." },
    lista:      { nombre: "Lista compacta", desc: "Foto chiquita y renglones cortos. Para menús largos." },
    carta:      { nombre: "Carta elegante", desc: "Sin fotos: nombre, puntitos y precio, como un menú de restaurante." },
    historias:  { nombre: "Historias",      desc: "Una página por grupo que se desliza a la derecha, con fotos de fondo. Al tocar un nombre baja su foto y lo que lleva." },
    abajo:      { nombre: "Historias hacia abajo", desc: "Como Historias, pero se baja con el dedo: un grupo tras otro con su foto de fondo. Al tocar un nombre baja su foto y lo que lleva." },
    grupos:     { nombre: "Por grupos",     desc: "Títulos grandes y solo nombres. Al tocar un nombre se abre su foto, qué lleva y cómo se prepara." },
    vitrina:    { nombre: "Vitrina",        desc: "Fondo oscuro, un producto grande por grupo y los demás en tarjetas de dos en dos con nombre, precio y foto. Tú eliges sus colores." }
  };
  // Dibujito de cada estilo con los colores del tema (vista previa en la galería).
  function miniEstilo(k, t){
    t = { ...TEMAS["AO Café"], ...(t || {}) };
    const foto = (w, h, r = 6) => `<i style="width:${w};height:${h};border-radius:${r}px;background:linear-gradient(135deg,${t.acento},${t.principal})"></i>`;
    const linea = (w, c = t.texto, h = 5) => `<b style="width:${w};height:${h}px;background:${c}"></b>`;
    const precio = `<b style="width:22%;height:6px;background:${t.principal}"></b>`;
    const card = (cont, est = "") => `<div class="me-card" style="background:${t.papel};border-color:${t.linea};${est}">${cont}</div>`;
    let c = "";
    if (k === "cuadricula") c = `<div class="me-g2">${[0, 1, 2, 3].map(() => card(foto("100%", "34px", 5) + `<div class="me-tx">${linea("80%")}${precio}</div>`, "padding:0;overflow:hidden")).join("")}</div>`;
    else if (k === "fotos") c = [0, 1].map(() => card(foto("100%", "52px", 0) + `<div class="me-tx">${linea("70%", t.texto, 6)}${linea("90%", t.suave, 4)}${precio}</div>`, "padding:0;overflow:hidden")).join("");
    else if (k === "lista") c = `<div class="me-card" style="background:${t.papel};border-color:${t.linea};padding:4px 6px">${[0, 1, 2, 3, 4, 5].map(() => `<div class="me-row" style="border-color:${t.linea}">${foto("14px", "14px", 4)}${linea("55%")}<span style="flex:1"></span>${precio}</div>`).join("")}</div>`;
    else if (k === "carta") c = `<div class="me-cat" style="color:${t.pie}">— Menú —</div>${[0, 1, 2, 3, 4].map(() => `<div class="me-carta">${linea("38%", t.texto, 6)}<span class="me-dots" style="border-color:${t.suave}"></span>${precio}</div><div style="padding:0 0 4px">${linea("60%", t.suave, 3)}</div>`).join("")}`;
    else if (k === "historias") c = `<div style="display:flex;gap:3px">${[0,1,2,3].map(i => `<i style="flex:1;height:3px;border-radius:2px;background:${i ? t.linea : t.texto}"></i>`).join("")}</div>`
      + `<div style="border-radius:8px;height:122px;padding:10px 8px;display:grid;gap:5px;align-content:end;background:linear-gradient(180deg,rgba(0,0,0,.15),rgba(0,0,0,.55)),linear-gradient(135deg,${t.acento},${t.principal})">${linea("70%", "#fff", 11)}${[0,1,2].map(i => `<div style="display:flex;gap:4px;align-items:center">${linea(["50%","38%","44%"][i], "#fff", 6)}${linea("10%", "rgba(255,255,255,.7)", 3)}</div>`).join("")}</div>`;
    else if (k === "abajo") c = [0, 1].map(i => `<div style="border-radius:8px;height:64px;padding:8px;display:grid;gap:4px;align-content:end;background:linear-gradient(180deg,rgba(0,0,0,.1),rgba(0,0,0,.55)),linear-gradient(${i ? 200 : 135}deg,${t.acento},${t.principal})">${linea("55%", "#fff", 9)}${linea("40%", "#fff", 5)}${linea("46%", "#fff", 5)}</div>`).join("")
      + `<div style="text-align:center;color:${t.suave};font-size:12px;line-height:1">↓</div>`;
    else if (k === "grupos") c = `<div style="display:flex;gap:4px;align-items:center;border-bottom:2px solid ${t.texto};padding-bottom:3px">${linea("8%", t.acento, 4)}${linea("55%", t.texto, 9)}</div>`
      + [0, 1, 2, 3].map(i => `<div style="display:flex;gap:4px;align-items:center">${linea(["46%", "38%", "52%", "30%"][i], t.texto, 6)}${linea("10%", t.suave, 3)}</div>`).join("")
      + foto("100%", "40px", 6);
    else if (k === "vitrina") { const f = t.vt_fondo || "#111418", tj = t.vt_tarjeta || "#ffffff", tx = t.vt_texto || "#16181d", pr = t.vt_precio || t.principal;
      const vc = (big) => `<div style="background:${tj};border-radius:6px;padding:${big ? "7px" : "5px"};display:grid;gap:3px">${linea(big ? "70%" : "85%", tx, big ? 7 : 5)}${linea("30%", pr, big ? 5 : 4)}${foto("100%", big ? "44px" : "26px", 4)}</div>`;
      return `<div class="me" style="background:${f}">${vc(true)}<div class="me-g2">${vc()}${vc()}</div></div>`; }
    else c = [0, 1, 2].map(() => card(`<div class="me-row" style="border:0;padding:0">${foto("26px", "26px")}<div class="me-tx" style="flex:1;padding:0">${linea("70%")}${linea("90%", t.suave, 3)}${precio}</div></div>`)).join("");
    return `<div class="me" style="background:${t.fondo}">${c}</div>`;
  }

  /* ---------- Galerías (tema y estilo) ---------- */
  let cssListo = false;
  function css(){
    if (cssListo) return; cssListo = true;
    const s = document.createElement("style");
    s.textContent = `
.gal{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}
.gal-op{border:2px solid var(--line,#eadfcd);border-radius:16px;padding:0;overflow:hidden;background:#fff;text-align:left;cursor:pointer;display:grid;color:inherit;font:inherit;position:relative}
.gal-op[aria-pressed=true]{border-color:var(--vio,#1f5a57);box-shadow:0 0 0 3px color-mix(in srgb,var(--vio,#1f5a57) 25%,transparent)}
.gal-op[aria-pressed=true]::after{content:"✓";position:absolute;top:8px;right:8px;width:24px;height:24px;border-radius:50%;background:var(--vio,#1f5a57);color:#fff;display:grid;place-items:center;font-weight:800;font-size:14px}
.gal-op .pie-op{padding:8px 10px 10px;display:grid;gap:2px;background:#fff}
.gal-op .pie-op b{font-size:14px;color:#2b2118}.gal-op .pie-op small{font-size:12px;color:#7a6a5c;line-height:1.3}
.tema-prev{padding:12px 10px 10px;display:grid;gap:7px;min-height:96px}
.tema-prev .tt{font-size:19px;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tema-prev .sw{display:flex;gap:4px}.tema-prev .sw i{width:18px;height:18px;border-radius:50%;border:1px solid rgba(0,0,0,.12)}
.tema-prev .bt{justify-self:start;border-radius:99px;padding:3px 10px;font-size:11px;font-weight:700;color:#fff}
.me{height:150px;padding:8px;display:grid;gap:5px;align-content:start;overflow:hidden}
.me i,.me b{display:block;flex:none}.me b{border-radius:99px}
.me-card{border:1px solid;border-radius:8px;padding:5px;display:grid;gap:4px}
.me-tx{display:grid;gap:3px;padding:4px 5px 5px}
.me-g2{display:grid;grid-template-columns:1fr 1fr;gap:5px}
.me-row{display:flex;gap:6px;align-items:center;padding:3px 0;border-bottom:1px solid}
.me-row:last-child{border-bottom:0}
.me-cat{text-align:center;font:600 11px Georgia,serif;letter-spacing:.1em;margin-bottom:2px}
.me-carta{display:flex;align-items:center;gap:4px}.me-dots{flex:1;border-bottom:2px dotted;height:0;opacity:.6}
/* Revisar productos leídos de una foto */
.ia-fondo{position:fixed;inset:0;background:rgba(43,33,24,.55);z-index:60;display:grid;place-items:center;padding:12px}
.ia-caja{background:#fffaf2;color:#3b2a1e;border-radius:20px;max-width:720px;width:100%;max-height:92vh;display:grid;grid-template-rows:auto minmax(0,1fr) auto;box-shadow:0 20px 50px rgba(0,0,0,.3);overflow:hidden}
.ia-cab{padding:18px 18px 10px;display:grid;gap:4px}.ia-cab h2{font:600 22px Lora,Georgia,serif;margin:0}
.ia-cab p{margin:0;color:#7a6555;font-size:14px}.ia-aviso{background:#fff1d6;color:#7a4a00;border-radius:10px;padding:8px 12px;font-size:14px}
.ia-lista{overflow:auto;padding:0 18px}
.ia-prod{display:grid;grid-template-columns:28px minmax(0,1fr) 100px;gap:8px 10px;align-items:start;padding:12px 0;border-top:1px solid #eadfcd}
.ia-prod.off{opacity:.45}
.ia-prod input[type=checkbox]{width:22px;height:22px;min-height:0;margin-top:10px;accent-color:#1f5a57}
.ia-prod .c2{display:grid;gap:6px}.ia-prod textarea{min-height:44px}
.ia-prod .sin-precio{border-color:#e0a040!important;background:#fff6e5!important}
.ia-prod input,.ia-prod textarea,.ia-prod select{border:1px solid #eadfcd;background:#f7f1e6;border-radius:10px;padding:8px 10px;font:inherit;font-size:15px;width:100%;color:inherit}
.ia-prod .pr{position:relative}.ia-prod .pr input{padding-left:20px;font-weight:700}.ia-prod .pr::before{content:"$";position:absolute;left:8px;top:10px;color:#7a6555;font-weight:700}
.ia-pie{padding:12px 18px 16px;display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;border-top:1px solid #eadfcd;background:#fffaf2}
.ia-pie button{border:0;border-radius:99px;min-height:44px;padding:8px 18px;font:700 15px Figtree,system-ui,sans-serif;cursor:pointer}
.ia-pie .si{background:#1f5a57;color:#fff}.ia-pie .no{background:#f1e4cf;color:#5a3a26}
.ia-cargando{background:#fffaf2;border-radius:20px;padding:28px 24px;max-width:360px;text-align:center;display:grid;gap:10px;justify-items:center}
.ia-cargando .rueda{width:42px;height:42px;border-radius:50%;border:4px solid #eadfcd;border-top-color:#1f5a57;animation:iaGira 1s linear infinite}
@keyframes iaGira{to{transform:rotate(360deg)}}
.mm{position:relative;overflow:hidden;border-radius:12px;width:112px;height:96px;flex:none;display:block;text-align:left}.mm-g{width:100%;height:270px;border-radius:16px;border:1px solid #eadfcd}
.mm-f{position:absolute;inset:0;pointer-events:none}.mm-c{position:relative;display:grid;align-content:center;height:34px;padding:0 9px;border-radius:0 0 10px 10px;overflow:hidden}.mm-c b{font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;position:relative}.mm-g .mm-c{height:84px;padding:0 18px;border-radius:0 0 20px 20px}.mm-g .mm-c b{font-size:24px}.mm-c small{font-size:13px;opacity:.85;position:relative}
.mm-p{position:relative;display:grid;gap:5px;padding:7px 8px}.mm-p span{display:flex;align-items:center;justify-content:space-between;gap:4px;border:1px solid;border-radius:6px;padding:4px 5px}.mm-p b{font-size:7px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mm-p em{font-style:normal;border-radius:99px;width:14px;height:7px;flex:none}
.mm-g .mm-p{grid-template-columns:1fr 1fr;gap:10px;padding:14px}.mm-g .mm-p span{display:grid;grid-template-columns:minmax(0,1fr) auto;padding:0 0 9px;border-radius:12px;overflow:hidden;align-items:center}.mm-g .mm-p img,.mm-g .mm-s{grid-column:1/-1;width:100%;height:96px;object-fit:cover;display:block}.mm-g .mm-p b{font-size:13px;padding-left:9px}.mm-g .mm-p em{width:auto;height:auto;font-size:12px;font-weight:700;padding:3px 8px;margin-right:7px}
.er-op{display:flex;gap:14px;align-items:center;width:100%;text-align:left;border:2px solid #eadfcd;background:#fff;border-radius:16px;padding:9px;margin:0 0 10px;font:inherit;color:inherit;cursor:pointer}.er-op[aria-pressed=true]{border-color:#1f5a57;box-shadow:0 0 0 1px #1f5a57}.er-op>span{display:grid;gap:3px}.er-op small{color:#7a6555}.er-c{display:flex;gap:6px;margin-top:4px}.er-c i{width:22px;height:22px;border-radius:50%;border:1px solid rgba(0,0,0,.15)}.er-mas{border:0;background:none;color:#1f5a57;font:700 15px Figtree,system-ui,sans-serif;text-decoration:underline;padding:10px 0 14px;cursor:pointer}
.er-prev{margin-bottom:12px}.be-logo{display:flex;align-items:center;gap:12px;margin:0 0 12px}.be-logo>span:nth-child(2){flex:1;min-width:0}.be-logo small{display:block;color:#7a6555;font-size:14px;font-weight:400}.be-vista{width:56px;height:56px;border-radius:14px;border:1px solid #eadfcd;background:#fff;display:grid;place-items:center;font-size:26px;overflow:hidden;flex:none}.be-vista img{width:100%;height:100%;object-fit:cover}.be-logo .btn{cursor:pointer;display:inline-flex;align-items:center}
.be-ops{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px}.be-ops button{border:2px solid #eadfcd;background:#fff;color:#3b2a1e;border-radius:14px;padding:9px 6px;min-height:64px;display:grid;gap:5px;justify-items:center;align-content:center;font:600 14px/1.2 Figtree,system-ui,sans-serif;cursor:pointer}.be-ops [aria-checked=true]{border-color:#1f5a57;box-shadow:0 0 0 1px #1f5a57}.be-ops .er-c{margin:0}.be-ops .er-c i{width:18px;height:18px}.fd-op{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:10px}.fd-op button{border:0;background:none;font:600 13px Figtree,system-ui,sans-serif;color:inherit;padding:0;display:grid;gap:5px;cursor:pointer}.fd-op span{position:relative;height:56px;border-radius:12px;border:2px solid #eadfcd;overflow:hidden;display:grid;place-items:center;font-size:20px}.fd-op span i{position:absolute;inset:0}.fd-op span img{width:100%;height:100%;object-fit:cover}.fd-op [aria-pressed=true] span{border-color:#1f5a57;box-shadow:0 0 0 1px #1f5a57}
.fd-dib{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.fd-dib button{border:1px solid #eadfcd;background:#fff;color:#3b2a1e;border-radius:99px;padding:7px 11px;font:600 13px Figtree,system-ui,sans-serif;cursor:pointer}.fd-dib [aria-pressed=true]{background:#1f5a57;color:#fff;border-color:#1f5a57}
.fd-int{display:grid;gap:4px;font-weight:600;font-size:14px;margin-bottom:8px}.fd-int input{width:100%;accent-color:#1f5a57}.fd-cab{display:flex;flex-direction:row;gap:10px;align-items:center;font-weight:600;font-size:14px;margin:6px 0 12px}.fd-cab input{width:22px;height:22px;min-height:0;accent-color:#1f5a57}
.ia-pres{display:grid;gap:6px}.ia-pres label{display:grid;gap:2px;font-size:13px;font-weight:600}.ia-prod:has(.ia-pres){grid-template-columns:28px minmax(0,1fr) 110px}
.ia-preg{max-width:460px}.ia-preg .ia-pie{display:grid;justify-content:stretch}.ia-preg .ia-pie .si{order:-1}.ia-asi{color:#7a6555;font-size:14px;margin:6px 0}.ia-jun{display:grid;gap:2px;padding:9px 0;border-top:1px solid #eadfcd}.ia-jun span{color:#7a6555;font-size:14px}
.ia-op{display:flex;flex-direction:row;gap:10px;align-items:center;border:1px solid #eadfcd;border-radius:12px;padding:10px 12px;margin-bottom:8px;font-weight:600;cursor:pointer}.ia-op input{width:22px;height:22px;min-height:0;accent-color:#1f5a57;flex:none}.ia-op small{display:block;color:#7a6555;font-weight:400}.ia-obl{background:#eef5f3}
@media(max-width:560px){.ia-prod:has(.ia-pres){grid-template-columns:24px minmax(0,1fr)}.ia-pres{grid-column:2;grid-template-columns:repeat(auto-fill,minmax(90px,1fr))}.ia-prod .ia-pres .pr{grid-column:auto}.ia-prod{grid-template-columns:24px minmax(0,1fr)}.ia-prod .pr{grid-column:2}}`;
    document.head.appendChild(s);
  }
  function galeriaTemas(actual){
    css();
    return `<div class="gal" role="group" aria-label="Temas de color">${Object.entries(TEMAS).map(([k, t]) => `<button type="button" class="gal-op" data-tema="${esc(k)}" aria-pressed="${k === actual}">
      <div class="tema-prev" style="background:${t.fondo};color:${t.texto}"><span class="tt" style="font-family:'${t.fuente_titulos}',Georgia,serif;color:${t.pie}">${esc(k)}</span>
        <span class="sw"><i style="background:${t.principal}"></i><i style="background:${t.acento}"></i><i style="background:${t.p1}"></i><i style="background:${t.p2}"></i><i style="background:${t.papel}"></i></span>
        <span class="bt" style="background:${t.principal};color:${t.fondo}">Agregar +</span></div>
      <span class="pie-op"><small>${esc(t.para)}</small></span></button>`).join("")}</div>`;
  }
  function galeriaEstilos(actual, tema){
    css();
    return `<div class="gal" role="group" aria-label="Estilos del menú">${Object.entries(ESTILOS).map(([k, e]) => `<button type="button" class="gal-op" data-estilo="${k}" aria-pressed="${k === (actual || "clasico")}">
      ${miniEstilo(k, tema)}<span class="pie-op"><b>${e.nombre}</b><small>${e.desc}</small></span></button>`).join("")}</div>`;
  }
  // Carga las letras de los temas para que la galería se vea con su tipografía.
  function cargarLetras(){
    if (document.querySelector("link[data-letras-temas]")) return;
    const f = [...new Set(Object.values(TEMAS).flatMap(t => [t.fuente_titulos, t.fuente_texto]))].map(x => "family=" + x.replace(/ /g, "+") + (x === "Pacifico" ? "" : ":wght@600")).join("&");
    const l = document.createElement("link"); l.rel = "stylesheet"; l.dataset.letrasTemas = "1"; l.href = "https://fonts.googleapis.com/css2?" + f + "&display=swap"; document.head.appendChild(l);
  }

  /* ---------- Llenar con una foto ---------- */
  async function aBase64(file, max){
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(async () => { const i = new Image(); i.src = URL.createObjectURL(file); await i.decode(); return i; });
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const cx = c.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(bmp, 0, 0, c.width, c.height);
    for (const q of [0.85, 0.75, 0.6]) { const d = c.toDataURL("image/jpeg", q); if (d.length < 4_800_000) return d.split(",")[1]; }
    return c.toDataURL("image/jpeg", 0.5).split(",")[1];
  }
  const esPdf = f => f && (f.type === "application/pdf" || /\.pdf$/i.test(f.name || ""));
  function pdfABase64(file){
    return new Promise((ok, mal) => { const r = new FileReader();
      r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = () => mal(new Error("No se pudo abrir el PDF")); r.readAsDataURL(file); });
  }
  function cargando(texto){
    css();
    const f = document.createElement("div"); f.className = "ia-fondo";
    f.innerHTML = `<div class="ia-cargando" role="status"><div class="rueda"></div><b>${esc(texto)}</b><small style="color:#7a6555">Esto tarda de 10 a 40 segundos.</small></div>`;
    document.body.appendChild(f); return () => f.remove();
  }
  // Manda la foto a la función "leer-foto". Devuelve { productos, aviso }.
  async function leerFoto({ sb, tiendaId, file, modo, categorias }){
    const C = window.PLATAFORMA;
    const pdf = esPdf(file);
    if (pdf && file.size > 10 * 1024 * 1024) throw new Error("El PDF pesa más de 10 MB. Súbelo por partes o como fotos.");
    if (pdf) modo = "menu";
    const quitar = cargando(pdf ? "Leyendo tu PDF… puede tardar un minuto" : modo === "menu" ? "Leyendo tu menú…" : "Viendo tu producto…");
    try {
      const imagen = pdf ? await pdfABase64(file) : await aBase64(file, modo === "menu" ? 2200 : 1400);
      const { data: { session } } = await sb.auth.getSession();
      if (!session) throw new Error("Vuelve a iniciar sesión");
      const r = await fetch(C.supabaseUrl.replace(/\/$/, "") + "/functions/v1/leer-foto", {
        method: "POST", headers: { "Content-Type": "application/json", apikey: C.supabaseKey, Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ tienda_id: tiendaId, modo, tipo: pdf ? "application/pdf" : "image/jpeg", imagen, categorias }) });
      let j = {}; try { j = await r.json(); } catch (e) {}
      if (r.status === 404) throw new Error("La función de fotos aún no está instalada en el servidor.");
      if (!r.ok || j.error) throw new Error(j.error || "Error " + r.status);
      return j;
    } finally { quitar(); }
  }
  /* ---------- Estilo rápido ----------
     Tres estilos listos (el primero con los colores que vimos en su lista) y el fondo. Siempre es una sugerencia. */
  const luz = c => { const [r, g, b] = hex(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
  const aHsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l];
    return [((M === r ? (g - b) / d + (g < b ? 6 : 0) : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60), l > .5 ? d / (2 - M - m) : d / (M + m), l]; };
  const deHsl = (h, s, l) => { const f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); }; return "#" + f(0) + f(8) + f(4); };
  // Los colores que más se ven en la foto de su lista: { principal, acento, fondo } o null si casi no tiene color
  async function coloresDeFoto(file){
    try {
      if (!file || !/^image\//.test(file.type)) return null;
      const bmp = await createImageBitmap(file), c = document.createElement("canvas"); c.width = c.height = 72; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(bmp, 0, 0, 72, 72);
      const d = x.getImageData(0, 0, 72, 72).data, b = Array.from({ length: 24 }, () => [0, 0, 0, 0]); let claros = 0;
      for (let i = 0; i < d.length; i += 4) { const [h, s, l] = aHsl([d[i], d[i + 1], d[i + 2]]); if (l > .8) claros++; if (s < .22 || l < .08 || l > .9) continue; const k = b[Math.floor(h / 15) % 24], p = s; k[0] += p; k[1] += h * p; k[2] += s * p; k[3] += l * p; }
      const o = b.map(k => k[0] ? { p: k[0], h: k[1] / k[0], s: k[2] / k[0], l: k[3] / k[0] } : null).filter(Boolean).sort((a, z) => z.p - a.p);
      if (!o.length || o[0].p < 25) return null;
      const lejos = (a, z) => { const q = Math.abs(a.h - z.h); return Math.min(q, 360 - q) > 28; }, a = o[0], z = o.find(q => q !== a && lejos(a, q) && q.p > a.p * .08);
      const principal = deHsl(a.h, Math.min(.75, Math.max(.35, a.s)), Math.min(.34, Math.max(.16, a.l)));
      return { principal, acento: z ? deHsl(z.h, Math.min(.75, Math.max(.4, z.s)), .54) : deHsl((a.h + 35) % 360, .5, .56), fondo: deHsl(z ? z.h : a.h, .32, claros > 1800 ? .955 : .93) };
    } catch (e) { return null; }
  }
  // Un tema completo a partir de 3 colores
  const temaDe = ({ principal, acento, fondo }) => ({ principal, acento, fondo, papel: "#ffffff", texto: mezcla("#1d1a16", principal, .12), suave: mezcla("#6b655d", principal, .15), pie: mezcla(principal, "#000000", .15), linea: mezcla(fondo, principal, .12), fuente_titulos: "Lora", fuente_texto: "Figtree", ...pasteles({ principal, acento, fondo }) });
  const GIRO_DIBUJO = { cafe: "cafe", hotdogs: "comida", tacos: "comida", pizza: "comida", comida: "comida", postres: "postres", flores: "flores", ropa: "ropa", regalos: "regalos" };
  const GIRO_TEMA = { cafe: "AO Café", hotdogs: "Burgers", tacos: "Taquería", pizza: "Pizzería", comida: "Mexicano", postres: "Repostería", flores: "Fresco", ropa: "Minimal", regalos: "Lavanda" };
  // Qué dibujo le queda, por su giro o por lo que dicen sus productos
  function dibujoPara(giro, textos){
    if (GIRO_DIBUJO[giro]) return GIRO_DIBUJO[giro]; const t = plano((textos || []).join(" "));
    return /\b(flor(es)?|ramo|rosas?|tulipan|arreglos? floral)/.test(t) ? "flores" : /\b(playera|vestido|pantalon|blusa|falda|ropa|talla)/.test(t) ? "ropa" : /\b(regalo|peluche|globos?|detalles?)\b/.test(t) ? "regalos" : /\b(cafe|latte|capuchino|espresso)/.test(t) ? "cafe"
      : /\b(pastel|galletas?|postre|cupcake|pan dulce)/.test(t) ? "postres" : /\b(tacos?|pizza|hamburguesas?|torta|hotdog|dogos?|platillo|comida|sushi|alitas)/.test(t) ? "comida" : "general";
  }
  function estilosListos(giro, colores3){
    const tg = GIRO_TEMA[giro] || "AO Café", t = n => { const { para, ...c } = TEMAS[n]; return c; }, calido = tg === "Espresso" ? "Panadería" : "Espresso";
    return [colores3 ? ["Como tu lista", "Con los colores que vimos en tu foto", temaDe(colores3)] : ["Para tu negocio", "Pensado para lo que vendes", t(tg)], ["Cálido", "Café tostado y canela", t(calido)], ["De noche", "Fondo oscuro con dorado", t("Noche")]];
  }
  // Vista previa chica de un menú con ese tema
  function miniMenu(tm, nombre, lema, productos, grande){
    const fd = API.fondoDe(tm), cab = tm.cabecera === "color", tx = API.luzDe(tm.principal) < .6 ? "#fff" : "#1d1a16", pat = cab && tm.fondo_tipo && tm.fondo_tipo !== "liso" ? API.mosaico("dibujos", tm.fondo_dibujo, tx)[0] : null;
    const q = s => String(s).replace(/"/g, "'"), ps = (productos || []).slice(0, grande ? 4 : 2);
    return `<div class="mm${grande ? " mm-g" : ""}" style="background:${tm.fondo};color:${tm.texto}">${fd ? `<i class="mm-f" style="background-image:${q(fd.imagen)};background-size:${fd.tamano === "cover" ? "cover" : grande ? "150px" : "70px"};opacity:${fd.opacidad}"></i>` : ""}
      <div class="mm-c" style="background:${cab ? tm.principal : "transparent"};color:${cab ? tx : tm.texto}">${pat ? `<i class="mm-f" style="background-image:${q(pat)};background-size:${grande ? "120px" : "60px"};opacity:.16"></i>` : ""}<b style="font-family:'${tm.fuente_titulos}',Georgia,serif">${esc(nombre)}</b>${grande && lema ? `<small>${esc(lema)}</small>` : ""}</div>
      <div class="mm-p">${ps.map(p => `<span style="background:${tm.papel};border-color:${tm.linea}">${grande ? (p.foto ? `<img src="${esc(p.foto)}" alt="">` : `<i class="mm-s" style="background:${tm.p1 || tm.fondo}"></i>`) : ""}<b>${esc(p.nombre)}</b><em style="background:${tm.principal};color:${API.luzDe(tm.principal) < .6 ? "#fff" : "#1d1a16"}">${grande ? p.precio : ""}</em></span>`).join("")}</div></div>`;
  }
  // El fondo: 4 botones, dibujo e intensidad. Lo usan Estilo rápido y Diseño.
  function controlFondo(tm, conCab){
    css(); const tipo = tm.fondo_tipo || "liso", f = tm.fondo_fuerza ?? 45;
    const mu = k => { const x = API.fondoDe({ ...tm, fondo_tipo: k, fondo_fuerza: 90 }); return x && k !== "foto" ? `style="background-color:${tm.fondo || "#f7f1e6"}"><i style="background-image:${x.imagen.replace(/"/g, "'")};background-size:${k === "dibujos" ? "95px" : "20px"};opacity:.45"></i>` : `style="background:${tm.fondo || "#f7f1e6"}">${k === "foto" ? (tm.fondo_foto ? `<img src="${esc(tm.fondo_foto)}" alt="">` : "📷") : ""}`; };
    return `<div class="fd-op" role="group" aria-label="Fondo">${[["liso", "Liso"], ["textura", "Textura"], ["dibujos", "Dibujos"], ["foto", "Tu foto"]].map(([k, n]) => `<button type="button" data-fd="${k}" aria-pressed="${tipo === k}"><span ${mu(k)}</span>${n}</button>`).join("")}</div>
      <input type="file" accept="image/*" data-fd-foto hidden>
      ${tipo === "foto" && tm.fondo_foto ? `<button type="button" class="btn sec chico" data-fd-otra>Cambiar foto</button>` : ""}
      ${tipo === "dibujos" ? `<div class="fd-dib">${Object.entries(API.DIBUJOS).map(([k, d]) => `<button type="button" data-dib="${k}" aria-pressed="${(tm.fondo_dibujo || "general") === k}">${d[0]}</button>`).join("")}</div>` : ""}
      ${tipo !== "liso" ? `<label class="fd-int">Intensidad<input type="range" min="0" max="100" step="5" data-fd-f value="${f}"></label>` : ""}
      ${conCab ? `<label class="fd-cab"><input type="checkbox" data-fd-cab${tm.cabecera === "color" ? " checked" : ""}> Encabezado con tu color</label>` : ""}`;
  }
  // Conecta esos controles. "cambia(parcial)" recibe lo que cambió; "subir(file)" devuelve la dirección de la foto.
  function activarFondo(caja, cambia, subir){
    caja.addEventListener("click", e => { const b = e.target.closest("[data-fd],[data-dib],[data-fd-otra]"); if (!b) return; e.stopPropagation();
      if (b.dataset.dib) return cambia({ fondo_dibujo: b.dataset.dib });
      if ("fdOtra" in b.dataset || (b.dataset.fd === "foto" && !caja.dataset.foto)) return caja.querySelector("[data-fd-foto]").click();
      cambia({ fondo_tipo: b.dataset.fd }); });
    caja.addEventListener("input", e => { if ("fdF" in e.target.dataset) { e.stopPropagation(); cambia({ fondo_fuerza: +e.target.value }, true); } });
    caja.addEventListener("change", async e => { const el = e.target;
      if ("fdCab" in el.dataset) { e.stopPropagation(); return cambia({ cabecera: el.checked ? "color" : "" }); }
      if (!("fdFoto" in el.dataset)) return; e.stopPropagation(); const f = el.files[0]; el.value = ""; if (!f) return; const u = await subir(f); if (u) { caja.dataset.foto = "1"; cambia({ fondo_tipo: "foto", fondo_foto: u }); } });
  }
  // Los tres estilos ya armados con el logo, el fondo y la forma de sus productos. Los usan Estilo rápido, el registro y el súper panel.
  function estilosPara({ tienda, productos, colores, deLogo }){
    const pf = tienda.preferencias || {}, ps = productos || [], { logo } = tienda.tema || {}, dib = dibujoPara(pf.giro, [tienda.nombre, ...ps.flatMap(p => [p.nombre, p.categoria])]);
    const conFoto = ps.filter(p => p.foto).length >= Math.max(2, ps.length / 2);
    return estilosListos(pf.giro, colores || pf.colores_lista).map(([n, d, c], i) => ({ nombre: i || !deLogo ? n : "Como tu logo", desc: i || !deLogo ? d : "Con los colores de tu logo",
      tema: { ...(tienda.tema || {}), ...c, ...(logo ? { logo } : {}), estilo: (tienda.tema || {}).estilo || (conFoto ? "cuadricula" : "clasico"), cabecera: "color", fondo_tipo: "dibujos", fondo_dibujo: dib, fondo_fuerza: 45 } }));
  }
  /* Bloque de logo y estilo, para poner dentro de un formulario. "datos()" trae la tienda y sus productos; "subir(file)" sube el logo.
     Devuelve { tema() } con lo elegido, o null si lo dejó para después. */
  function bloqueEstilo(caja, { datos, subir, previo }){
    css(); cargarLetras();
    const E = previo || { n: 0, logo: "", colores: null };
    const lista = () => { const d = datos(); return estilosPara({ ...d, tienda: { ...d.tienda, tema: { ...(d.tienda.tema || {}), ...(E.logo ? { logo: E.logo } : {}) } }, colores: E.colores, deLogo: !!E.colores }); };
    const pinta = () => {
      const d = datos(), L = lista(), ps = d.productos.length ? d.productos : [{ nombre: "Tu producto", precio: "$50" }, { nombre: "Otro más", precio: "$80" }], logo = E.logo || (d.tienda.tema || {}).logo;
      caja.innerHTML = `<div class="be-logo"><span class="be-vista">${logo ? `<img src="${esc(logo)}" alt="Tu logo">` : "🏪"}</span><span><b>Tu logo</b><small>${E.subiendo ? "Subiendo…" : logo ? "Listo" : "Si no lo tienes a la mano, lo subes después"}</small></span><label class="btn sec chico">${logo ? "Cambiar" : "Subir"}<input type="file" accept="image/*" data-be-logo hidden></label></div>
        ${E.n == null ? "" : miniMenu(L[E.n].tema, d.tienda.nombre || "Tu negocio", (d.tienda.lema || {}).es, ps, true)}
        <div class="be-ops" role="radiogroup" aria-label="Estilo">${L.map((x, i) => `<button type="button" role="radio" data-be="${i}" aria-checked="${i === E.n}"><span class="er-c">${["principal", "acento", "fondo"].map(k => `<i style="background:${x.tema[k]}"></i>`).join("")}</span><b>${esc(x.nombre)}</b></button>`).join("")}</div>
        <button type="button" class="er-mas" data-be-no>${E.n == null ? "Lo eliges después en tu panel. Ver los estilos" : "Lo elijo después"}</button>`;
    };
    caja.addEventListener("click", e => { const b = e.target.closest("[data-be],[data-be-no]"); if (!b) return; E.n = b.dataset.be ? +b.dataset.be : E.n == null ? 0 : null; pinta();
      const f = caja.querySelector(b.dataset.be ? `[data-be="${b.dataset.be}"]` : "[data-be-no]"); if (f) f.focus({ preventScroll: true }); });
    caja.addEventListener("change", async e => { const i = e.target; if (!("beLogo" in i.dataset)) return; e.stopPropagation(); const f = i.files[0]; i.value = ""; if (!f) return;
      E.subiendo = true; pinta(); const u = await subir(f), c = u ? await coloresDeFoto(f) : null; E.subiendo = false; if (u) { E.logo = u; E.colores = c; } pinta(); });
    pinta();
    return { estado: E, pinta, tema: () => { const t = (datos().tienda.tema || {}); return E.n == null ? (E.logo ? { ...t, logo: E.logo } : null) : lista()[E.n].tema; } };
  }
  // La hoja de 2 pasos. Resuelve con el tema elegido, "mas" (ver todo en Diseño) o null.
  function estiloRapido({ tienda, productos, subir }){
    css(); cargarLetras();
    return new Promise(resolve => {
      const pf = tienda.preferencias || {}, E = estilosPara({ tienda, productos }), listos = E.map(x => [x.nombre, x.desc]), temas = E.map(x => x.tema); let n = 0, paso = 1, tm = temas[0];
      const f = document.createElement("div"); f.className = "ia-fondo"; document.body.appendChild(f);
      const fin = v => { f.remove(); resolve(v); };
      const previa = () => miniMenu(tm, tienda.nombre, (tienda.lema || {}).es, productos.length ? productos : [{ nombre: "Tu producto", precio: "$50" }, { nombre: "Otro más", precio: "$80" }], true);
      const pintar = () => {
        f.innerHTML = `<div class="ia-caja er" role="dialog" aria-modal="true" aria-labelledby="erT"><div class="ia-cab"><h2 id="erT">${paso === 1 ? "Elige un estilo" : "Elige el fondo"}</h2><p>${paso === 1 ? (pf.colores_lista ? "El primero usa los colores que vimos en tu lista. Es solo una idea." : "Lo puedes cambiar cuando quieras.") : "Así se ve tu menú. Nada cambia hasta que lo guardes."}</p></div>
          <div class="ia-lista">${paso === 1 ? temas.map((t, i) => `<button type="button" class="er-op" data-er="${i}" aria-pressed="${i === n}">${miniMenu(t, tienda.nombre, "", productos)}<span><b>${listos[i][0]}</b><small>${listos[i][1]}</small><span class="er-c">${["principal", "acento", "fondo"].map(k => `<i style="background:${t[k]}"></i>`).join("")}</span></span></button>`).join("") + `<button type="button" class="er-mas" data-er-mas>Elegir mis colores y ver más estilos</button>`
            : `<div class="er-prev">${previa()}</div><div class="er-fd" data-foto="${tm.fondo_foto ? 1 : ""}">${controlFondo(tm, true)}</div>`}</div>
          <div class="ia-pie">${paso === 1 ? `<button type="button" class="no" data-er-no>Ahora no</button><button type="button" class="si" data-er-sig>Seguir</button>` : `<button type="button" class="no" data-er-atras>Atrás</button><button type="button" class="si" data-er-ok>Usar este estilo</button>`}</div></div>`;
        if (paso === 2) activarFondo(f.querySelector(".er-fd"), (c, vivo) => { tm = { ...tm, ...c }; vivo ? f.querySelector(".er-prev").innerHTML = previa() : pintar(); }, subir);
      };
      f.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
        if (d.er) { n = +d.er; tm = temas[n]; pintar(); } else if ("erMas" in d) fin("mas"); else if ("erNo" in d) fin(null); else if ("erSig" in d) { paso = 2; pintar(); } else if ("erAtras" in d) { temas[n] = tm; paso = 1; pintar(); } else if ("erOk" in d) fin(tm); });
      pintar();
    });
  }
  /* ---------- Productos repetidos por tamaño ----------
     "Latte chico", "Latte grande" → "Latte" con 2 tamaños y su precio. Solo propone: el dueño decide. */
  const RE_TAM = new RegExp("(?:^|[\\s(,·/-])(" + [
    "(?:media\\s+)?docena", "extra\\s*(?:grande|chic[oa]s?)", "chic[oa]s?", "median[oa]s?", "grandes?", "jumbo", "familiar(?:es)?", "individual(?:es)?", "personal(?:es)?", "mini",
    "talla\\s+[\\w.]+",
    "(?:1/2|½|1/4|¼|3/4|¾|medio|media|un|cuarto\\s+de)\\s*(?:kilos?|litros?|kg|lts?|l|orden)",
    "\\d+(?:[.,/]\\d+)?\\s*(?:kg|kilos?|k|gramos?|grs?|g|lbs?|litros?|lts?|l|ml|onzas?|oz|cm|metros?|mts?|m|piezas?|pzas?|pzs?|pz|tazas?|personas?|rosas?)"
  ].join("|") + ")(?=$|[\\s),·/-])", "giu");
  const RE_LETRA = /(?:^|[\s(,·-])(XXS|XS|XXL|XL|CH|S|M|G|L)\)?\s*$/;
  const plano = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  function partirTam(texto){
    const s = String(texto || ""), todos = [...s.matchAll(RE_TAM)]; let m = todos[todos.length - 1], tam = m && m[1], ini = m && m.index + m[0].length - m[1].length;
    if (!m) { m = s.match(RE_LETRA); if (!m) return null; tam = m[1]; ini = m.index + m[0].indexOf(m[1]); }
    const resto = (s.slice(0, ini) + " " + s.slice(ini + tam.length)).replace(/\(\s*\)/g, " ").replace(/\s+/g, " ").replace(/^[\s,·/-]+|[\s,·/(-]+$/g, "").replace(/\s+(?:de|en|tamaño|talla)$/i, "").trim();
    return { tam: tam.trim().replace(/\s+/g, " ").replace(/^\p{Ll}/u, c => c.toUpperCase()), resto };
  }
  // Recibe [{ nombre, precio, categoria, descripcion }] y devuelve [{ nombre, descripcion, etiqueta, miembros: [{ i, tam, precio }] }]
  function repetidos(lista){
    const gs = new Map(), cuantos = {};
    lista.forEach(p => { const k = plano(p.categoria) + "|" + plano(p.nombre); cuantos[k] = (cuantos[k] || 0) + 1; });
    lista.forEach((p, i) => {
      let x = partirTam(p.nombre), nombre = x && x.resto, desc = p.descripcion || "";
      // Mismo nombre dos veces: el tamaño puede venir en la descripción
      if (!x && cuantos[plano(p.categoria) + "|" + plano(p.nombre)] > 1 && (x = partirTam(p.descripcion))) { nombre = p.nombre.trim(); desc = x.resto; }
      if (!x || !nombre || nombre.length < 2) return;
      const k = plano(p.categoria) + "|" + plano(nombre);
      if (!gs.has(k)) gs.set(k, { nombre, descripcion: desc, miembros: [] });
      gs.get(k).miembros.push({ i, tam: x.tam, precio: Number(p.precio) || 0 });
    });
    return [...gs.values()].filter(g => g.miembros.length > 1 && new Set(g.miembros.map(m => plano(m.tam))).size === g.miembros.length)
      .map(g => ({ ...g, etiqueta: g.miembros.every(m => /^(talla .+|XXS|XS|XXL|XL|CH|S|M|G|L)$/i.test(m.tam)) ? "Talla" : "Tamaño", miembros: g.miembros.map(m => ({ ...m, tam: m.tam.replace(/^talla /i, "") })).sort((a, b) => a.precio - b.precio) }));
  }
  const nuevoId = () => Math.random().toString(36).slice(2, 8);
  const presDeGrupo = g => ({ nombre: { es: g.etiqueta, en: "Size" }, lista: g.miembros.map(m => ({ id: nuevoId(), nombre: { es: m.tam }, precio: m.precio, on: true })) });
  // Una pregunta sencilla con botones. Devuelve la clave elegida (null si se cierra).
  function preguntar({ titulo, texto, html, botones }){
    css();
    return new Promise(resolve => {
      const f = document.createElement("div"); f.className = "ia-fondo";
      f.innerHTML = `<div class="ia-caja ia-preg" role="dialog" aria-modal="true" aria-labelledby="iaPreg"><div class="ia-cab"><h2 id="iaPreg">${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ""}</div>
        <div class="ia-lista">${html || ""}</div><div class="ia-pie">${botones.map(([k, t, s]) => `<button type="button" class="${s || "no"}" data-pr="${k}">${esc(t)}</button>`).join("")}</div></div>`;
      f.addEventListener("click", e => { const b = e.target.closest("[data-pr]"); if (!b) return; const r = { k: b.dataset.pr, caja: f }; f.remove(); resolve(r); });
      document.body.appendChild(f); f.querySelector("[data-pr]").focus();
    });
  }
  const pesos = n => "$" + Number(n).toLocaleString("es-MX", { maximumFractionDigits: 2 });
  // Pregunta una sola vez si junta lo que leyó. Devuelve la lista de productos ya junta (o igual si no quiso).
  async function preguntarJuntar(productos){
    const gs = repetidos(productos); if (!gs.length) return productos;
    const n = gs.reduce((a, g) => a + g.miembros.length, 0), r = await preguntar({
      titulo: gs.length === 1 ? `Encontramos "${gs[0].nombre}" en ${gs[0].miembros.length} tamaños` : `${n} de estos son ${gs.length} productos en varios tamaños`,
      texto: "¿Los juntamos? Tu cliente elige el producto y luego el tamaño.",
      html: `<p class="ia-asi">Así quedaría</p>` + gs.slice(0, 6).map(g => `<div class="ia-jun"><b>${esc(g.nombre)}</b><span>${g.miembros.map(m => esc(m.tam) + " " + (m.precio ? pesos(m.precio) : "sin precio")).join(" · ")}</span></div>`).join("") + (gs.length > 6 ? `<p class="ia-asi">y ${gs.length - 6} más</p>` : ""),
      botones: [["no", "Dejar separados"], ["si", "Sí, juntar", "si"]] });
    if (r.k !== "si") return productos;
    const fuera = new Set(), primero = new Map();
    gs.forEach(g => { const is = g.miembros.map(m => m.i), p0 = Math.min(...is); is.forEach(i => { if (i !== p0) fuera.add(i); }); primero.set(p0, g); });
    return productos.flatMap((p, i) => fuera.has(i) ? [] : !primero.has(i) ? [p] : (g => [{ ...p, nombre: g.nombre, nombre_en: "", descripcion: g.descripcion, precio: g.miembros[0].precio,
      precio_visible: g.miembros.every(m => m.precio > 0), presentaciones: presDeGrupo(g) }])(primero.get(i)));
  }
  // Lo que suele faltar según lo que vende. Por ahora: café en bolsa → molienda.
  const SUGIERE = [{ si: p => /caf[eé]/i.test(p.nombre + " " + (p.categoria || "")) && ((p.presentaciones || {}).lista || [{ nombre: { es: p.nombre + " " + (p.descripcion || "") } }]).some(x => /\d\s*(?:kg|kilos?|grs?|g|gramos?|lbs?)\b|\b(?:kilo|1\/[24]\s*kg)\b/i.test(x.nombre.es)),
    nombre: "Molienda", pregunta: "¿Tu cliente elige la molienda?", obligatorio: "Ningún pedido llega sin molienda", ops: ["En grano", "Gruesa", "Media", "Fina", "Extra fina"] }];
  // Devuelve { nombre, ops, obligatorio, cuales: [índices] } o null
  async function preguntarFalta(productos, yaTiene){
    for (const s of SUGIERE) {
      const cuales = productos.map((p, i) => s.si(p) ? i : -1).filter(i => i >= 0);
      if (!cuales.length || (yaTiene || []).some(n => /molienda|molido/i.test(n))) continue;
      const r = await preguntar({ titulo: s.pregunta, texto: "Desmarca las que no manejes.",
        html: s.ops.map(o => `<label class="ia-op"><input type="checkbox" value="${esc(o)}" checked> ${esc(o)}</label>`).join("") + `<label class="ia-op ia-obl"><input type="checkbox" data-obl checked> <span><b>Obligatoria</b><small>${s.obligatorio}</small></span></label>`,
        botones: [["no", "No, seguir sin " + s.nombre.toLowerCase()], ["si", cuales.length === 1 ? "Sí, agregarla" : `Sí, agregar a los ${cuales.length}`, "si"]] });
      const ops = [...r.caja.querySelectorAll("input[value]:checked")].map(x => x.value).filter(v => v !== "on");
      if (r.k === "si" && ops.length) return { nombre: s.nombre, ops, obligatorio: r.caja.querySelector("[data-obl]").checked, cuales };
    }
    return null;
  }
  // Guarda ese grupo de opciones y lo liga a sus productos
  async function guardarGrupo(sb, tiendaId, g, pids, orden){
    const r = await sb.from("grupos_opciones").insert({ tienda_id: tiendaId, nombre: { es: g.nombre }, minimo: g.obligatorio ? 1 : 0, maximo: 1, orden: orden || 0 }).select().single(); if (r.error) throw r.error;
    const o = await sb.from("opciones").insert(g.ops.map((n, j) => ({ grupo_id: r.data.id, nombre: { es: n }, precio: 0, orden: j }))).select(); if (o.error) throw o.error;
    const l = await sb.from("platillo_grupos").insert(pids.map(pid => ({ platillo_id: pid, grupo_id: r.data.id, orden: orden || 0 }))).select("platillo_id, orden"); if (l.error) throw l.error;
    return { ...r.data, opciones: o.data, platillo_grupos: l.data };
  }
  // Muestra lo que se leyó para que el dueño lo corrija. Resuelve con la lista elegida o null.
  async function revisar({ productos, aviso, categorias, modo, juntar }){
    css();
    if (juntar && productos.length > 1) productos = await preguntarJuntar(productos);
    return new Promise(resolve => {
      const lista = productos.map(p => ({ ...p, ok: true }));
      const cats = [...new Set([...(categorias || []), ...lista.map(p => p.categoria).filter(Boolean)])];
      const f = document.createElement("div"); f.className = "ia-fondo";
      const pintar = () => {
        const n = lista.filter(p => p.ok).length;
        f.innerHTML = `<div class="ia-caja" role="dialog" aria-modal="true" aria-labelledby="iaTit">
          <div class="ia-cab"><h2 id="iaTit">${lista.length ? (modo === "menu" ? `Encontramos ${lista.length} producto${lista.length === 1 ? "" : "s"}` : "Esto es lo que vimos") : "No encontramos productos"}</h2>
            <p>Revisa y corrige lo que haga falta. Nada se guarda hasta que toques <b>Agregar</b>.</p>
            ${aviso ? `<div class="ia-aviso">${esc(aviso)}</div>` : ""}
            ${lista.some(p => !p.precio_visible) ? `<div class="ia-aviso">Los precios en amarillo no se veían en la foto: escríbelos.</div>` : ""}</div>
          <div class="ia-lista">${lista.map((p, i) => `<div class="ia-prod${p.ok ? "" : " off"}" data-i="${i}">
              <input type="checkbox" data-k="ok"${p.ok ? " checked" : ""} aria-label="Agregar ${esc(p.nombre)}">
              <div class="c2"><input data-k="nombre" value="${esc(p.nombre)}" maxlength="80" aria-label="Nombre">
                <textarea data-k="descripcion" maxlength="300" placeholder="Descripción (opcional)" aria-label="Descripción">${esc(p.descripcion)}</textarea>
                <select data-k="categoria" aria-label="Categoría">${cats.map(c => `<option${c === p.categoria ? " selected" : ""}>${esc(c)}</option>`).join("")}${p.categoria ? "" : `<option selected value="">— Categoría —</option>`}</select></div>
              ${p.presentaciones ? `<div class="ia-pres">${p.presentaciones.lista.map((x, j) => `<label><span>${esc(x.nombre.es)}</span><span class="pr"><input data-k="pres" data-j="${j}" inputmode="decimal" value="${x.precio || ""}" placeholder="0" class="${x.precio ? "" : "sin-precio"}" aria-label="Precio de ${esc(x.nombre.es)}"></span></label>`).join("")}</div>`
              : `<div class="pr"><input data-k="precio" inputmode="decimal" value="${p.precio || ""}" placeholder="0" class="${p.precio_visible || p.precio ? "" : "sin-precio"}" aria-label="Precio"></div>`}</div>`).join("")}</div>
          <div class="ia-pie"><button type="button" class="no" data-ia="no">Cancelar</button>${lista.length ? `<button type="button" class="si" data-ia="si"${n ? "" : " disabled"}>Agregar ${n} al menú</button>` : ""}</div></div>`;
      };
      f.addEventListener("input", e => {
        const el = e.target, fila = el.closest("[data-i]"); if (!fila) return;
        const p = lista[+fila.dataset.i], k = el.dataset.k;
        if (k === "ok") { p.ok = el.checked; fila.classList.toggle("off", !p.ok); const b = f.querySelector("[data-ia=si]"), n = lista.filter(x => x.ok).length; b.textContent = `Agregar ${n} al menú`; b.disabled = !n; }
        else if (k === "pres") { p.presentaciones.lista[+el.dataset.j].precio = Number(String(el.value).replace(/[$,\s]/g, "")) || 0; p.precio = Math.min(...p.presentaciones.lista.map(x => x.precio)); el.classList.remove("sin-precio"); }
        else if (k === "precio") { p.precio = Number(String(el.value).replace(/[$,\s]/g, "")) || 0; el.classList.remove("sin-precio"); }
        else p[k] = el.value;
      });
      f.addEventListener("click", e => {
        const b = e.target.closest("[data-ia]"); if (!b) return;
        if (b.dataset.ia === "no") { f.remove(); resolve(null); return; }
        const elegidos = lista.filter(p => p.ok && p.nombre.trim());
        const sinCat = elegidos.find(p => !p.categoria);
        if (sinCat) { alert(`Elige la categoría de "${sinCat.nombre}".`); return; }
        f.remove(); resolve(elegidos.map(({ ok, precio_visible, ...p }) => ({ ...p, nombre: p.nombre.trim(), descripcion: (p.descripcion || "").trim() })));
      });
      pintar(); document.body.appendChild(f);
    });
  }

  return { TEMAS, ESTILOS, colores, temaActual, galeriaTemas, galeriaEstilos, miniEstilo, cargarLetras, leerFoto, revisar, estiloRapido, estilosPara, bloqueEstilo, coloresDeFoto, dibujoPara, controlFondo, activarFondo, repetidos, preguntarJuntar, preguntarFalta, guardarGrupo, preguntar, presDeGrupo, nuevoId, pesos, css, mezcla, esPdf };
})();
