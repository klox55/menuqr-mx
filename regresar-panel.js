/* Panel: "Que tus clientes regresen" (migración 45). Ocho funciones con su switch y sus ajustes.
   Lo que se guarda vive en tiendas.regresar. */
window.REGPANEL = X => {   // X = lo que presta el panel: tienda, plats, cats, tab, sb, toast…
  const esc = API.esc, num = n => Number(n || 0).toLocaleString("es-MX"), $ = id => document.getElementById(id), id8 = () => Math.random().toString(36).slice(2, 10);
  const CSS = `
.rgp{max-width:720px;display:grid;gap:14px}.rgp .caja{margin:0;display:grid;gap:12px}.rgp .caja>h3{margin:0;font-size:18px}.rgp p{margin:0}.rgp label{font-size:15px;color:var(--ink);align-content:start}
.rgp input,.rgp select{font-size:16px;min-height:48px}.rgp small,.rgp .mute{font-size:14.5px;color:var(--mute);font-weight:400;line-height:1.35}
.rgp input[role=switch]{appearance:none;-webkit-appearance:none;flex:none;position:relative;width:52px;height:32px;min-height:0;margin:0;padding:0;border:0;border-radius:99px;background:#a8998a;cursor:pointer;transition:background-color .15s}
.rgp input[role=switch]::before{content:"";position:absolute;top:3px;left:3px;width:26px;height:26px;border-radius:50%;background:#fff;transition:transform .15s}.rgp input[role=switch]:checked{background:var(--vio)}.rgp input[role=switch]:checked::before{transform:translateX(20px)}.rgp input[role=switch]:disabled{opacity:.5;cursor:default}
.rgp-f{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--line)}.rgp-f:first-of-type{border-top:0}.rgp-f>div{flex:1;min-width:0;line-height:1.3}.rgp-f b{font-size:16px;display:block;overflow-wrap:anywhere}.rgp-f .falta{color:#8a4b00;font-weight:600}
.rgp>.cf-barra{display:flex;align-items:center;justify-content:flex-start;gap:12px;margin:0}.rgp>.cf-barra button{min-height:44px;border:0;background:none;color:var(--vio);font-weight:700;font-size:16px;padding:0}.rgp-f:only-child{padding:0}.rgp-op b{font-weight:700}
.rgp-aj{border:0;background:none;color:var(--vio);font-weight:700;font-size:15px;min-height:44px;padding:0 6px;cursor:pointer;flex:none}
.rgp-dos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.rgp-dos label{align-content:end}.rgp-oro{background:#f3dfae;color:#3b2a1e;border-radius:14px;padding:12px 14px;font-size:15px;line-height:1.4}
.rgp-op{display:grid;gap:8px}.rgp-op label{display:flex;align-items:center;gap:12px;border:2px solid var(--line);border-radius:14px;padding:10px 14px;cursor:pointer}.rgp-op label:has(:checked){border-color:var(--vio);background:#e7f0ee}.rgp-op input{width:20px;height:20px;min-height:0;flex:none;accent-color:var(--vio)}.rgp-op b{display:block}
.rgp-item{border:1px solid var(--line);border-radius:14px;padding:12px;display:grid;gap:10px;background:var(--soft)}.rgp-cab{display:flex;align-items:center;gap:10px}.rgp-cab>div{flex:1;min-width:0;line-height:1.3}.rgp-cab b{display:block;overflow-wrap:anywhere}.rgp-item input,.rgp-item select{background:var(--bg)}
.rgp-mini{width:52px;height:52px;border-radius:12px;background:var(--crema);display:grid;place-items:center;overflow:hidden;flex:none;font-size:24px}.rgp-mini.alta{height:76px}.rgp-mini img{width:100%;height:100%;object-fit:cover}
.rgp-bts{display:flex;flex-wrap:wrap;gap:8px}.rgp-bts .btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;cursor:pointer;color:var(--cafe);font-size:15px;text-decoration:none}.rgp-bts .btn.peligro{color:var(--mal)}.rgp-bts .btn:disabled{opacity:.45}
.rgp-bar{display:grid;gap:5px;padding:9px 0;border-top:1px solid var(--line)}.rgp-bar>div{display:flex;justify-content:space-between;gap:10px;align-items:baseline;flex-wrap:wrap}.rgp-bar i{display:block;height:12px;border-radius:9px;background:var(--crema);overflow:hidden}.rgp-bar i::before{content:"";display:block;height:100%;width:var(--w);background:var(--vio);border-radius:9px}
.rgp-num{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px}.rgp-num div{background:var(--soft);border-radius:12px;padding:10px 12px;font-size:14.5px;line-height:1.3}.rgp-num b{display:block;font-size:22px}
.rgp-pie{position:sticky;bottom:0;z-index:4;padding:10px 0 max(10px,env(safe-area-inset-bottom));background:linear-gradient(transparent,var(--papel,var(--soft)) 30%)}.p5 .rgp-pie{bottom:64px}.rgp-pie .btn{width:100%;min-height:50px}@media(min-width:701px){.p5.lat .rgp-pie{bottom:0}}
.rgp-ico{width:96px;height:96px;border-radius:24px;object-fit:cover;box-shadow:0 4px 14px rgba(59,42,30,.18);background:#fff}.rgp [hidden]{display:none!important}
.regalo.rgp-c{align-items:center}`;
  const F = {
    destacados: ["Destacados", "Promociones al abrir el menú"], algo_mas: ["¿Algo más?", "Sugerencias antes de enviar el pedido"], envio_claro: ["Envío claro", "Costo de envío desde el inicio"],
    cupon_segunda: ["Cupón de segunda compra", "Un motivo para volver"], recomienda: ["Recomienda y gana", "Código propio para cada cliente"], monedas: ["Monedas y recompensas", "Premios, descuento y el camino"],
    pantalla: ["La tienda en su pantalla", "Invita a guardarla como app"], origenes: ["De dónde llegan", "Qué QR o link trae pedidos"] };
  // Dónde se guarda cada una dentro de tiendas.regresar
  const DONDE = { destacados: "destacados", algo_mas: "algo", cupon_segunda: "segunda", recomienda: "recomienda", monedas: "monedas", pantalla: "pantalla", origenes: "origenes" };
  const CUENTAS = ["recomienda", "monedas"];
  const hay = () => !!X.tienda && "regresar" in X.tienda, cfg = k => (X.tienda.regresar || {})[DONDE[k]];
  // Estas piden que la tienda elija algo antes de encenderse
  const falta = k => hay() && (k === "destacados" ? !((cfg(k) || {}).items || []).length : ["cupon_segunda", "recomienda", "monedas"].includes(k) ? !cfg(k) : false);
  let V = null, D = null, sucio = false, NUM = null, ORI = null;

  const vivos = () => X.plats.filter(p => !(p.etiquetas || []).includes("ejemplo"));
  const prod = id => X.plats.find(p => p.id === id), nomProd = id => (prod(id) || { nombre: { es: "" } }).nombre.es;
  const selProd = (attrs, v, vacio = "Elige un producto") => `<select ${attrs}><option value="">${vacio}</option>${X.cats.map(c => { const L = vivos().filter(p => p.categoria_id === c.id); return L.length ? `<optgroup label="${esc(c.nombre.es)}">${L.map(p => `<option value="${p.id}"${p.id === v ? " selected" : ""}>${esc(p.nombre.es)}</option>`).join("")}</optgroup>` : ""; }).join("")}</select>`;
  const sel = (attrs, v, L) => `<select ${attrs}>${L.map(([k, n]) => `<option value="${k}"${String(v) === k ? " selected" : ""}>${n}</option>`).join("")}</select>`;
  const nro = (k, n, v, min, max, extra = "") => `<label>${n}<input type="number" inputmode="numeric" data-d="${k}" value="${v ?? ""}" min="${min}" max="${max}" ${extra}></label>`;
  const sw = (attrs, on, nom) => `<input type="checkbox" role="switch" ${attrs}${on ? " checked" : ""} aria-label="${esc(nom)}">`;
  const fotoBtn = (attrs, n) => `<label class="btn sec">${n}<input type="file" accept="image/*" ${attrs} hidden></label>`;
  const cabeza = (k, t) => `<div class="cf-barra"><button type="button" data-r="volver">‹ Regresar</button><b>${t}</b></div>`;
  const pct = v => Math.min(100, Math.max(0, v));

  const INICIAL = {
    destacados: () => ({ items: [], cuando: "dia" }), algo_mas: () => ({ ids: [] }), cupon_segunda: () => ({ tipo: "monto", valor: 15, dias: 7, minimo: 0 }),
    recomienda: () => ({ tipo: "2x1", pid: "", valor: 15, nombre: "", amigo_tipo: "monto", amigo: 10, tope: 5, dias: 30 }),
    monedas: () => ({ por_peso: 1, valen: 10, descuento: true, tope: 20, minimo: 100, dias: 90, bono: 100, camino: true, premios: [{ id: id8(), tipo: "envio", nombre: "Envío gratis", costo: 200, on: true }] }),
    pantalla: () => ({ icono: "" }), origenes: () => [] };
  const abre = k => { V = k; sucio = false; NUM = null; ORI = null; D = DONDE[k] ? JSON.parse(JSON.stringify(cfg(k) || INICIAL[k]())) : {}; if (!(history.state && history.state.rgp)) history.pushState({ rgp: 1 }, ""); vista(); scrollTo(0, 0); datos(k); };
  const deja = () => !sucio || confirm("Tienes cambios sin guardar. ¿Salir sin guardarlos?");
  addEventListener("popstate", () => { if (!V || X.tab !== "regresar") return; if (!deja()) return history.pushState({ rgp: 1 }, ""); V = null; sucio = false; vista(); scrollTo(0, 0); });

  /* ---------- Lista con los ocho switches ---------- */
  function resumen(k){
    const c = cfg(k);
    if (k === "destacados") { const n = ((c || {}).items || []).filter(x => x.on !== false).length; return n ? `${n} ${n === 1 ? "imagen" : "imágenes"}` : ""; }
    if (k === "cupon_segunda" && c) return ganaTxt(c) + `, válido ${c.dias || 7} días`;
    if (k === "recomienda" && c) return "Gana " + ganaTxt(c);
    if (k === "monedas" && c) { const n = (c.premios || []).filter(x => x.on !== false).length; return `${n} premio${n === 1 ? "" : "s"} para canjear`; }
    return "";
  }
  function lista(){
    return `<div class="caja"><p class="mute">Enciende solo lo que quieras usar. Puedes apagarlo cuando gustes y tus clientes conservan lo que ya ganaron.</p>
      <div>${API.REGRESO.map(k => { const e = API.funEstado(X.tienda, k), bloq = e === "super" || e === "plan", on = e === "on", ctas = on && CUENTAS.includes(k) && !X.fOn("cuentas"), r = resumen(k);
        return `<div class="rgp-f"><div><b>${F[k][0]}</b><small>${bloq ? (e === "super" ? "🔒 Desactivada por la plataforma" : "🔒 Plan de Pago") : on && r ? esc(r) : F[k][1]}</small>${ctas ? `<small class="falta"><br>Le falta Cuentas de clientes</small>` : ""}</div>${bloq ? "" : `<button type="button" class="rgp-aj" data-abre="${k}" aria-label="Ajustar ${esc(F[k][0])}">Ajustar</button>`}${sw(`data-pref="${k}"${bloq ? " disabled" : ""}`, on, F[k][0])}</div>`; }).join("")}</div></div>`;
  }

  /* ---------- Ajustes de cada una ---------- */
  const ganaTxt = c => ({ "2x1": `2x1${c.pid ? " en " + nomProd(c.pid) : ""}`, precio: `${c.pid ? nomProd(c.pid) : "Un producto"} a $${num(c.valor)}`, pct: `${num(c.valor)}% de descuento`, monto: `$${num(c.valor)} de descuento`, envio: "Envío gratis", monedas: `${num(c.valor)} monedas`, otro: c.nombre || "Un regalo" })[c.tipo] || "";
  const campoGana = c => ["2x1", "precio"].includes(c.tipo) ? `<label>Producto${selProd('data-d="pid"', c.pid)}</label>${c.tipo === "precio" ? nro("valor", "Precio especial ($)", c.valor, 0, 100000) : ""}` : c.tipo === "pct" ? nro("valor", "Porcentaje", c.valor, 1, 100) : c.tipo === "monto" ? nro("valor", "Cantidad ($)", c.valor, 1, 100000) : c.tipo === "monedas" ? nro("valor", "Monedas", c.valor, 1, 100000)
    : c.tipo === "otro" ? `<label>Nombre del premio<input data-d="nombre" maxlength="80" value="${esc(c.nombre || "")}" placeholder="Galleta de la casa"></label><div class="rgp-cab"><span class="rgp-mini">${c.img ? `<img src="${esc(c.img)}" alt="">` : "🎁"}</span><div class="rgp-bts">${fotoBtn('data-foto="img"', c.img ? "Cambiar foto" : "Subir foto (opcional)")}</div></div>` : "";
  const numeros = L => NUM && (X.fOn(V) || L.some(x => +x[0])) ? `<div class="caja"><h3>Últimos 30 días</h3><div class="rgp-num">${L.map(([n, t]) => `<div><b>${num(n)}</b>${t}</div>`).join("")}</div></div>` : "";
  const avisoCuentas = () => X.fOn("cuentas") ? "" : `<div class="rgp-oro"><b>Necesita Cuentas de clientes</b><br>Así cada quien guarda lo suyo con su celular. ${API.funEstado(X.tienda, "cuentas") === "pref" ? `<button type="button" class="rgp-aj" data-r="cuentas">Encender Cuentas de clientes</button>` : "Esa función la tiene apagada la plataforma."}</div>`;
  const VISTAS = {
    destacados: () => `<div class="caja"><h3>Tus imágenes</h3><p class="mute">Hasta 5. Salen en este orden. Se ven mejor las fotos verticales.</p>
      ${D.items.map((x, i) => `<div class="rgp-item"><div class="rgp-cab"><span class="rgp-mini alta">${x.img ? `<img src="${esc(x.img)}" alt="">` : "🖼️"}</span><div><b>${esc(x.titulo || "Sin título")}</b><small>${x.desde || x.hasta ? "Con fechas" : "Siempre"}</small></div>${sw(`data-d="items.${i}.on"`, x.on !== false, "Mostrar " + (x.titulo || "imagen " + (i + 1)))}</div>
        <details${x._ab ? " open" : ""} data-ab="${i}"><summary class="rgp-aj" style="list-style:none;display:flex;align-items:center">Editar</summary><div style="display:grid;gap:10px;padding-top:6px">
        <label>Título<input data-d="items.${i}.titulo" maxlength="60" value="${esc(x.titulo || "")}" placeholder="Dos Latte Frío por $75"></label><label>Texto (opcional)<input data-d="items.${i}.texto" maxlength="120" value="${esc(x.texto || "")}"></label>
        <label>Al tocar el botón${sel(`data-d="items.${i}.accion" data-pinta`, x.accion || "nada", [["producto", "Agregar un producto"], ["cupon", "Usar un cupón"], ["invita", "Invitar a un amigo"], ["recompensas", "Ver sus recompensas"], ["nada", "Solo mostrar la imagen"]])}</label>
        ${x.accion === "producto" ? `<label>Producto${selProd(`data-d="items.${i}.ref"`, x.ref)}</label>` : x.accion === "cupon" ? `<label>Código del cupón<input data-d="items.${i}.ref" maxlength="20" value="${esc(x.ref || "")}" placeholder="HOLA10" autocapitalize="characters"></label>` : ""}
        ${(x.accion || "nada") !== "nada" ? `<label>Texto del botón<input data-d="items.${i}.boton" maxlength="30" value="${esc(x.boton || "")}" placeholder="Agregar"></label>` : ""}
        <div class="rgp-dos"><label>Desde<input type="date" data-d="items.${i}.desde" value="${esc(x.desde || "")}"></label><label>Hasta<input type="date" data-d="items.${i}.hasta" value="${esc(x.hasta || "")}"></label></div>
        <div class="rgp-bts">${fotoBtn(`data-foto="items.${i}.img"`, "Cambiar imagen")}<button type="button" class="btn sec" data-sube="${i}"${i ? "" : " disabled"}>Subir un lugar</button><button type="button" class="btn peligro" data-quita="items.${i}">Quitar</button></div></div></details></div>`).join("")}
      ${D.items.length < 5 ? `<div class="rgp-bts">${fotoBtn('data-foto="nuevo"', "+ Agregar imagen")}</div><label>O usa la foto de un producto${selProd('data-de-prod', "", "Elegir producto")}</label>` : ""}</div>
      <div class="caja"><label>¿Cuándo salen?${sel('data-d="cuando"', D.cuando || "dia", [["dia", "Una vez al día"], ["siempre", "Cada vez que abren el menú"], ["toca", "Solo al tocar Hoy"]])}</label></div>`,
    algo_mas: () => `<div class="caja"><h3>¿Qué quieres sugerir?</h3><p class="mute">Elige hasta 6. Solo salen los que hay y que el cliente todavía no lleva. Si no eliges, sugerimos algo de otra sección de tu menú.</p>
      ${D.ids.map((id, i) => prod(id) ? `<div class="rgp-f"><span class="rgp-mini">${prod(id).foto ? `<img src="${esc(prod(id).foto)}" alt="">` : "🍽️"}</span><div><b>${esc(nomProd(id))}</b></div><button type="button" class="rgp-aj" data-quita="ids.${i}" aria-label="Quitar ${esc(nomProd(id))}">Quitar</button></div>` : "").join("")}
      ${D.ids.length < 6 ? `<label>Agregar un producto${selProd("data-algo", "")}</label>` : ""}</div>`,
    envio_claro: () => `<div class="caja"><h3>Así lo ve tu cliente</h3><p class="mute">Debajo de la portada de tu menú sale cuánto cuesta el envío, desde cuánto es gratis y que recoger no cuesta. Usa el costo que ya tienes en Mi tienda.</p><div class="rgp-bts"><button type="button" class="btn sec" data-r="envio">Revisar mi costo de envío</button><a class="btn sec" href="${esc(X.urlMenu())}" target="_blank" rel="noopener">Ver mi menú</a></div></div>`,
    cupon_segunda: () => `${numeros([[NUM && NUM.segunda.dados, "cupones dados"], [NUM && NUM.segunda.usados, "compras con ese cupón"]])}<div class="caja"><h3>¿Qué le regalas para que vuelva?</h3><p class="mute">Le llega en el link de su pedido cuando recibe su primera compra. Es personal y se usa una vez.</p>
      <label>Regalo${sel('data-d="tipo" data-pinta', D.tipo, [["monto", "Descuento en pesos"], ["pct", "Descuento en porcentaje"], ["precio", "Un producto a precio especial"], ["2x1", "2x1 en un producto"], ["envio", "Envío gratis"]])}</label>${campoGana(D)}
      <div class="rgp-dos">${nro("dias", "Vence en (días)", D.dias ?? 7, 1, 365)}${nro("minimo", "Compra mínima ($)", D.minimo || 0, 0, 100000)}</div></div><div class="rgp-oro"><b>Tu cliente verá</b><br><span id="rgpVe"></span></div>`,
    recomienda: () => `${avisoCuentas()}${numeros([[NUM && NUM.recomienda.amigos, "amigos nuevos pidieron"], [NUM && NUM.recomienda.premios, "premios entregados"]])}<div class="caja"><h3>¿Qué gana quien recomienda?</h3><div class="rgp-op" role="radiogroup" aria-label="Qué gana quien recomienda">${[["2x1", "2x1", "En el producto que elijas"], ["monto", "Descuento en pesos", "En su siguiente compra"], ["pct", "Descuento en porcentaje", "En su siguiente compra"], ["envio", "Envío gratis", "En su siguiente compra"], ["monedas", "Monedas", X.fOn("monedas") ? "Para avanzar en su camino" : "Primero enciende Monedas y recompensas"], ["otro", "Otro premio", "Un postre, una taza o lo que quieras"]].map(([k, n, d]) => `<label><input type="radio" name="rgpTipo" data-d="tipo" data-pinta value="${k}"${D.tipo === k ? " checked" : ""}${k === "monedas" && !X.fOn("monedas") ? " disabled" : ""}><span><b>${n}</b><small>${d}</small></span></label>`).join("")}</div>${campoGana(D)}</div>
      <div class="rgp-oro"><b>Tu cliente verá</b><br><span id="rgpVe"></span></div>
      <div class="caja"><h3>Y las reglas</h3><label>Regalo para el amigo${sel('data-d="amigo_tipo" data-pinta', D.amigo_tipo || "monto", [["monto", "Descuento en pesos"], ["pct", "Descuento en porcentaje"], ["envio", "Envío gratis"]])}</label>${D.amigo_tipo === "envio" ? "" : nro("amigo", D.amigo_tipo === "pct" ? "Porcentaje para el amigo" : "Descuento para el amigo ($)", D.amigo ?? 10, 0, D.amigo_tipo === "pct" ? 100 : 100000)}
      <div class="rgp-dos">${nro("tope", "Premios al mes", D.tope ?? 5, 1, 1000)}${nro("dias", "Vence en (días)", D.dias ?? 30, 1, 365)}</div><p class="mute">El premio se entrega solo cuando el amigo recibe su primer pedido. Nadie puede usar su propio código.</p></div>`,
    monedas: () => `${avisoCuentas()}${numeros([[NUM && NUM.monedas.dadas, "monedas dadas"], [NUM && NUM.monedas.usadas, "monedas usadas"], [NUM && NUM.monedas.premios, "premios canjeados"]])}<div class="caja"><h3>Cuánto valen</h3><div class="rgp-dos">${nro("por_peso", "Monedas por cada $1", D.por_peso ?? 1, 0.1, 100, 'step="any"')}${nro("valen", "Monedas que valen $1", D.valen ?? 10, 1, 1000)}</div><div class="rgp-oro" id="rgpVale"></div>${nro("bono", "Monedas extra en su segunda compra", D.bono ?? 0, 0, 100000)}${nro("dias", "Vencen si no compra en (días)", D.dias ?? 90, 7, 3650)}</div>
      <div class="caja"><h3>Premios de tu camino</h3><p class="mute">Tú eliges qué premios hay y cuánto cuestan. El más caro queda al final como premio mayor.</p>
      ${D.premios.map((p, i) => { const q = NUM && NUM.monedas.quedan[p.id], f = p.img || (p.pid && (prod(p.pid) || {}).foto); return `<div class="rgp-item"><div class="rgp-cab"><span class="rgp-mini">${f ? `<img src="${esc(f)}" alt="">` : p.tipo === "envio" ? "🚚" : "🎁"}</span><div><b>${esc(p.nombre || nomProd(p.pid) || "Premio nuevo")}</b><small>${num(p.costo)} monedas${q != null ? ` · quedan ${q}` : ""}</small></div>${sw(`data-d="premios.${i}.on"`, p.on !== false, "Ofrecer " + (p.nombre || nomProd(p.pid) || "premio"))}</div>
        <details${p._ab ? " open" : ""} data-ab="${i}"><summary class="rgp-aj" style="list-style:none;display:flex;align-items:center">Editar</summary><div style="display:grid;gap:10px;padding-top:6px"><label>Premio${sel(`data-d="premios.${i}.tipo" data-pinta`, p.tipo, [["producto", "Un producto de mi menú"], ["envio", "Envío gratis"], ["otro", "Otro (una taza, un postre…)"]])}</label>
        ${p.tipo === "producto" ? `<label>Producto${selProd(`data-d="premios.${i}.pid" data-pinta`, p.pid)}</label>` : p.tipo === "otro" ? `<label>Nombre<input data-d="premios.${i}.nombre" maxlength="60" value="${esc(p.nombre || "")}" placeholder="Taza de la casa"></label>` : ""}
        <div class="rgp-dos">${nro(`premios.${i}.costo`, "Cuesta (monedas)", p.costo, 1, 1000000)}${nro(`premios.${i}.hay`, "Piezas en total", p.hay, 0, 100000, 'placeholder="Sin límite"')}</div><p class="mute" data-vale="${i}"></p>
        <div class="rgp-bts">${p.tipo === "envio" ? "" : fotoBtn(`data-foto="premios.${i}.img"`, f ? "Cambiar foto" : "Subir foto")}<button type="button" class="btn peligro" data-quita="premios.${i}">Quitar</button></div></div></details></div>`; }).join("")}
      ${D.premios.length < 12 ? `<div class="rgp-bts"><button type="button" class="btn sec" data-r="premio">+ Agregar premio</button></div>` : ""}</div>
      <div class="caja"><div class="rgp-f"><div><b>Usarlas como descuento</b><small>En su siguiente pedido</small></div>${sw('data-d="descuento" data-pinta', D.descuento !== false, "Usarlas como descuento")}</div>${D.descuento !== false ? `<div class="rgp-dos">${nro("tope", "Hasta (% de los productos)", D.tope ?? 20, 1, 100)}${nro("minimo", "Desde (monedas)", D.minimo ?? 100, 0, 1000000)}</div>` : ""}
      <div class="rgp-f" style="border-top:1px solid var(--line)"><div><b>Camino animado</b><small>Apagado, los premios salen en lista</small></div>${sw('data-d="camino"', D.camino !== false, "Camino animado")}</div></div>
      ${X.tienda.visitas_para_cortesia ? `<p class="mute">Mientras las monedas estén encendidas ya no se crean cortesías nuevas por visitas. Las que tus clientes ya ganaron siguen valiendo.</p>` : ""}`,
    pantalla: () => `<div class="caja"><h3>Así se verá en su celular</h3><div class="rgp-cab"><img class="rgp-ico" src="${esc(D.icono || "/img/icono-192.png")}" alt="Ícono de tu tienda"><div><b>${esc(X.tienda.nombre)}</b><small>${D.icono ? "Tu ícono" : "Ícono general. Pon el tuyo para que te reconozcan."}</small></div></div>
      <div class="rgp-bts">${(X.tienda.tema || {}).logo ? `<button type="button" class="btn sec" data-r="logo">Usar mi logo</button>` : ""}${fotoBtn('data-foto="icono"', "Subir una imagen")}</div><p class="mute">Se ofrece al terminar un pedido y dentro de sus recompensas. Con la imagen cuadrada se ve mejor.</p></div>`,
    origenes: () => `<div class="caja"><h3>Pedidos por origen</h3><p class="mute">Últimos 30 días. Cuenta desde que enciendes la función.</p><div>${!ORI ? `<p class="mute">Cargando…</p>` : ORI.error ? `<p class="mute">No pudimos cargar los datos. Revisa tu internet.</p>` : !ORI.length ? `<p class="mute">Todavía no hay visitas. Comparte uno de tus links de abajo.</p>` : (m => ORI.map(x => `<div class="rgp-bar"><div><b>${esc(nomOri(x.o))}</b><small><b style="display:inline;color:var(--ink)">${num(x.pedidos)}</b> pedido${x.pedidos == 1 ? "" : "s"} de ${num(x.visitas)} visita${x.visitas == 1 ? "" : "s"}${+x.vendido ? ` · $${num(Math.round(x.vendido))}` : ""}</small></div><i style="--w:${pct(x.pedidos / m * 100)}%"></i></div>`).join(""))(Math.max(1, ...ORI.map(x => +x.pedidos)))}</div></div>
      <div class="caja"><h3>Tus links</h3>${D.length ? `<div>${D.map((x, i) => `<div class="rgp-f" style="flex-wrap:wrap"><div style="flex:1 1 100%"><b>${esc(x.nombre)}</b><small style="overflow-wrap:anywhere">${esc(linkOri(x.id))}</small></div><div class="rgp-bts" style="flex:1 1 100%"><button type="button" class="btn sec" data-copia="${esc(linkOri(x.id))}">Copiar link</button><button type="button" class="btn sec" data-qr="${i}">Bajar QR</button><button type="button" class="btn peligro" data-quita-ori="${i}">Quitar</button></div></div>`).join("")}</div>` : `<p class="mute">Crea uno para cada lugar donde compartes tu menú y verás cuál te trae más pedidos.</p>`}</div>
      <form class="caja" id="rgpOri"><h3>Crear un link o QR</h3><label>¿Dónde lo vas a poner?<input name="n" maxlength="40" required placeholder="Volante de enero" list="rgpIdeas"><datalist id="rgpIdeas"><option>QR de la bolsa</option><option>Facebook</option><option>Instagram</option><option>WhatsApp</option><option>Volante</option></datalist></label><button class="btn" type="submit">Crear</button></form>` };
  const nomOri = o => o === "directo" ? "Link directo" : o === "mesa" ? "QR de la mesa" : o === "pantalla" ? "Desde su pantalla" : ((cfg("origenes") || []).find(x => x.id === o) || {}).nombre || o;
  const linkOri = id => X.urlMenu() + "?o=" + id;

  function textos(){   // lo que cambia mientras escribe, sin volver a pintar
    const v = $("rgpVe"); if (v) v.textContent = V === "recomienda" ? "“Invita y gana " + ganaTxt(D) + "”" : "“Tu regalo para la próxima: " + ganaTxt(D) + "”. Válido " + (D.dias || 7) + " días.";
    const m = $("rgpVale"); if (m) { const g = Math.floor(200 * (+D.por_peso || 0)); m.textContent = `Un pedido de $200 en productos da ${num(g)} monedas, que valen $${num(Math.floor(g / (+D.valen || 10)))}.`; }
    document.querySelectorAll("[data-vale]").forEach(p => { const x = D.premios[p.dataset.vale], g = Math.ceil((+x.costo || 0) / (+D.por_peso || 1)); p.textContent = `Lo alcanza al comprar $${num(g)} en productos.`; });
  }
  const conGuardar = k => !["envio_claro", "origenes"].includes(k);
  function vista(){
    if (!$("rgpCss")) { const s = document.createElement("style"); s.id = "rgpCss"; s.textContent = CSS; document.head.appendChild(s); }
    const cu = $("cuerpo"); cu.onchange = cu.onclick = cu.oninput = null; if (V && API.funEstado(X.tienda, V) !== "on" && ["super", "plan"].includes(API.funEstado(X.tienda, V))) V = null;
    const on = V && X.fOn(V);
    cu.innerHTML = `<div class="rgp">${!V ? `<h2 style="margin:0;font-size:22px">Que tus clientes regresen</h2>${lista()}` : cabeza(V, F[V][0]) + `<div class="caja"><div class="rgp-f"><div><b>${on ? "Encendida" : "Apagada"}</b><small>${F[V][1]}</small></div>${sw(`data-r="prende"`, on, F[V][0])}</div></div>` + VISTAS[V]() + (conGuardar(V) ? `<div class="rgp-pie"><button type="button" class="btn" data-r="guardar">${!on && falta(V) ? "Guardar y encender" : "Guardar"}</button></div>` : "")}</div>`;
    textos(); cu.oninput = cambia; cu.onchange = cambia; cu.onclick = toca; const f = $("rgpOri"); if (f) f.onsubmit = creaOri;
    cu.querySelectorAll("details[data-ab]").forEach(d => d.ontoggle = () => { const x = (D.items || D.premios || [])[d.dataset.ab]; if (x) x._ab = d.open; });
  }
  const repinta = () => { const y = scrollY; vista(); scrollTo(0, y); };
  const pon = (ruta, v) => { const p = ruta.split("."), u = p.pop(), o = p.reduce((a, k) => a[k], D); o[u] = v; sucio = true; };
  async function cambia(e){
    const x = e.target, d = x.dataset;
    if (d.foto !== undefined) { if (e.type === "change" && x.files[0]) await ponFoto(d.foto, x.files[0]); return; }
    if (e.type === "change" && "algo" in d) { if (x.value && !D.ids.includes(x.value)) { D.ids.push(x.value); sucio = true; } return repinta(); }
    if (e.type === "change" && "deProd" in d) { const p = prod(x.value); if (!p) return; if (!p.foto) { x.value = ""; return X.toast("Ese producto no tiene foto", true); } nuevaImg(p.foto, p); return; }
    if (d.r === "prende" && e.type === "change") return prende(x);
    if (!d.d) return;
    const esNum = x.type === "number"; pon(d.d, x.type === "checkbox" ? x.checked : esNum ? (x.value === "" ? null : +x.value) : x.value);
    if (d.d === "tipo" && e.type === "change" && V !== "destacados") { const def = { pct: 10, monto: 15, precio: 15, monedas: 150 }[x.value]; if (def) D.valor = def; }
    textos(); if ("pinta" in d && e.type === "change") repinta();
  }
  async function prende(x){
    const k = V; if (x.checked && falta(k)) { x.checked = false; return X.toast("Revisa estos datos y toca Guardar y encender", true); }
    if (sucio && !deja()) { x.checked = !x.checked; return; }
    await X.guardarPref(k, x.checked);
  }
  const nuevaImg = (img, p) => { D.items.forEach(y => y._ab = false); D.items.push({ id: id8(), img, titulo: p ? p.nombre.es : "", texto: "", boton: "", accion: p ? "producto" : "nada", ref: p ? p.id : "", desde: "", hasta: "", on: true, _ab: true }); sucio = true; repinta(); };
  async function ponFoto(ruta, file){
    if (!/^image\//.test(file.type)) return X.toast("Elige una imagen", true);
    const k = V, u = ruta === "icono" ? await icono(file) : await X.subirAMenu(file); if (!u || V !== k) return;
    if (ruta === "nuevo") return nuevaImg(u); pon(ruta, u); repinta();
  }
  // Ícono de la app: PNG de 512 px. El logo va completo sobre fondo claro; una foto llena el cuadro
  async function icono(file, entero){
    X.toast("Preparando tu ícono…");
    try { const i = new Image(); i.crossOrigin = "anonymous"; i.src = typeof file === "string" ? file : URL.createObjectURL(file); await i.decode();
      const c = document.createElement("canvas"), x = c.getContext("2d"), N = 512; c.width = c.height = N; x.fillStyle = entero ? "#ffffff" : "#fffaf2"; x.fillRect(0, 0, N, N);
      const w = i.naturalWidth || N, h = i.naturalHeight || N, z = entero ? Math.min(N * .8 / w, N * .8 / h) : Math.max(N / w, N / h); x.drawImage(i, (N - w * z) / 2, (N - h * z) / 2, w * z, h * z);
      const b = await new Promise((si, no) => c.toBlob(r => r ? si(r) : no(new Error("imagen")), "image/png")), ruta = `t/${X.tienda.id}/icono-${Date.now().toString(36)}.png`;
      const { error } = await X.sb.storage.from("menu").upload(ruta, b, { contentType: "image/png", cacheControl: "31536000", upsert: false }); if (error) throw error;
      X.toast("Ícono listo ✓"); return X.sb.storage.from("menu").getPublicUrl(ruta).data.publicUrl;
    } catch (e) { X.toast("No se pudo preparar el ícono: " + (e.message || e), true); return null; }
  }
  function revisa(){   // null = todo bien
    const entre = (v, a, b) => v != null && v >= a && v <= b, gana = c => ["2x1", "precio"].includes(c.tipo) && !prod(c.pid) ? "Elige el producto del regalo" : c.tipo === "pct" && !entre(c.valor, 1, 100) ? "El porcentaje va de 1 a 100" : ["monto", "monedas"].includes(c.tipo) && !entre(c.valor, 1, 100000) ? "Escribe la cantidad del premio" : c.tipo === "precio" && !entre(c.valor, 0, 100000) ? "Escribe el precio especial" : c.tipo === "otro" && !String(c.nombre || "").trim() ? "Escribe el nombre del premio" : null;
    if (V === "destacados") { if (!D.items.length) return "Agrega al menos una imagen"; for (const x of D.items) { const n = x.titulo || "una imagen"; if (x.accion === "producto" && !prod(x.ref)) return `Elige el producto de ${n}`; if (x.accion === "cupon" && !String(x.ref || "").trim()) return `Escribe el cupón de ${n}`; if (x.desde && x.hasta && x.hasta < x.desde) return `Revisa las fechas de ${n}`; } }
    if (V === "cupon_segunda") return gana(D) || (entre(D.dias, 1, 365) ? null : "El cupón puede durar de 1 a 365 días");
    if (V === "recomienda") return gana(D) || (D.amigo_tipo !== "envio" && !entre(D.amigo, 0, D.amigo_tipo === "pct" ? 100 : 100000) ? "Revisa el descuento del amigo" : !entre(D.tope, 1, 1000) ? "Escribe cuántos premios al mes" : !entre(D.dias, 1, 365) ? "El premio puede durar de 1 a 365 días" : null);
    if (V === "monedas") { if (!(D.por_peso > 0 && D.por_peso <= 100)) return "Las monedas por cada $1 van de 0.1 a 100"; if (!entre(D.valen, 1, 1000)) return "Las monedas que valen $1 van de 1 a 1,000"; if (!entre(D.dias, 7, 3650)) return "Deja al menos 7 días antes de que venzan"; if (D.descuento !== false && !entre(D.tope, 1, 100)) return "El descuento va de 1% a 100%";
      for (const p of D.premios) { if (p.tipo === "producto" && !prod(p.pid)) return "Elige el producto de cada premio"; if (p.tipo === "otro" && !String(p.nombre || "").trim()) return "Escribe el nombre de cada premio"; if (!(p.costo >= 1)) return "Escribe cuántas monedas cuesta cada premio"; }
      if (D.descuento === false && !D.premios.some(p => p.on !== false)) return "Deja al menos un premio o el descuento encendido"; }
    return null;
  }
  async function graba(k, valor){
    const r = await X.sb.from("tiendas").update({ regresar: { ...(X.tienda.regresar || {}), [DONDE[k]]: valor } }).eq("id", X.tienda.id).select().single();
    if (r.error) { X.toast("No se guardó: " + r.error.message, true); return false; } Object.assign(X.tienda, r.data); return true;
  }
  async function guardar(b){
    const mal = revisa(); if (mal) return X.toast(mal, true);
    const k = V, primera = !X.fOn(k) && falta(k), x = JSON.parse(JSON.stringify(D)); [...(x.items || []), ...(x.premios || [])].forEach(y => delete y._ab);
    if (k === "monedas") x.premios.forEach(p => { p.costo = Math.round(p.costo); if (p.tipo === "producto") p.nombre = nomProd(p.pid); else { delete p.pid; if (p.tipo === "envio") p.nombre = "Envío gratis"; } if (p.hay == null) delete p.hay; });
    b.disabled = true; const bien = await graba(k, x); b.disabled = false; if (!bien) return; sucio = false;
    if (primera) await X.guardarPref(k, true); else { X.toast("Guardado ✓"); D = JSON.parse(JSON.stringify(cfg(k))); repinta(); }
  }
  async function toca(e){
    const b = e.target.closest("[data-abre],[data-r],[data-quita],[data-sube],[data-copia],[data-qr],[data-quita-ori]"); if (!b) return; const d = b.dataset;
    if (d.abre) return abre(d.abre);
    if (d.quita) { const [l, i] = d.quita.split("."); D[l].splice(+i, 1); sucio = true; return repinta(); }
    if (d.sube) { const i = +d.sube; [D.items[i - 1], D.items[i]] = [D.items[i], D.items[i - 1]]; sucio = true; return repinta(); }
    if (d.copia) { try { await navigator.clipboard.writeText(d.copia); X.toast("Link copiado ✓"); } catch (x) { prompt("Copia tu link:", d.copia); } return; }
    if (d.qr) return bajaQR(D[+d.qr]);
    if (d.quitaOri) { const x = D[+d.quitaOri]; if (!confirm(`¿Quitar "${x.nombre}"? El link sigue abriendo tu menú.`)) return; const L = D.filter(y => y !== x); if (await graba("origenes", L)) { D = L; X.toast("Listo ✓"); repinta(); } return; }
    if (d.r === "volver") { if (history.state && history.state.rgp) return history.back(); if (deja()) { V = null; sucio = false; vista(); } return; }
    if (d.r === "guardar") return guardar(b);
    if (d.r === "cuentas") { if (sucio) return X.toast("Primero guarda tus cambios", true); return X.guardarPref("cuentas", true); }
    if (d.r === "envio") { V = null; X.tab = "tienda"; X.pintar(); const el = document.querySelector(".envio-conf"); if (el) { X.abrirPleg(el); el.scrollIntoView({ block: "center" }); } return; }
    if (d.r === "logo") { const u = await icono(X.tienda.tema.logo, true); if (u && V === "pantalla") { pon("icono", u); repinta(); } return; }
    if (d.r === "premio") { D.premios.forEach(p => p._ab = false); D.premios.push({ id: id8(), tipo: "producto", pid: "", nombre: "", costo: 300, on: true, _ab: true }); sucio = true; return repinta(); }
  }
  async function creaOri(e){
    e.preventDefault(); const n = e.target.n.value.trim(); if (!n) return;
    const base = (n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 20).replace(/-+$/, "")) || "link"; let id = base, i = 2;
    while (["directo", "mesa", "pantalla"].includes(id) || D.some(x => x.id === id)) id = base + "-" + i++;
    const L = [...D, { id, nombre: n.slice(0, 40) }], b = e.target.querySelector("button"); if (L.length > 30) return X.toast("Puedes tener hasta 30 links", true);
    b.disabled = true; const bien = await graba("origenes", L); b.disabled = false; if (!bien) return; D = L; X.toast("Link creado ✓"); if (!X.fOn("origenes")) return X.guardarPref("origenes", true); repinta();
  }
  function bajaQR(x){
    const qr = qrcode(0, "M"); qr.addData(linkOri(x.id)); qr.make(); const c = document.createElement("canvas"), g = c.getContext("2d"), n = qr.getModuleCount(), s = Math.ceil(1000 / (n + 8)); c.width = c.height = s * (n + 8);
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.width); g.fillStyle = "#000"; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) g.fillRect((k + 4) * s, (r + 4) * s, s, s);
    const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = `qr-${X.tienda.slug}-${x.id}.png`; a.click();
  }
  async function datos(k){
    const tid = X.tienda.id;
    if (k === "origenes") { const r = await X.sb.rpc("tienda_origenes", { p_tienda: tid, p_dias: 30 }); if (V === k && tid === X.tienda.id) { ORI = r.error ? { error: 1 } : r.data || []; repinta(); } }
    else if (["cupon_segunda", "recomienda", "monedas"].includes(k)) { const r = await X.sb.rpc("tienda_regresar_resumen", { p_tienda: tid, p_dias: 30 }); if (V === k && tid === X.tienda.id && !r.error && r.data) { NUM = r.data; if (!document.activeElement || !document.activeElement.matches(".rgp input,.rgp select")) repinta(); } }
  }

  /* ---------- Caja: monedas, premios y cupones personales del cliente ---------- */
  const textoCod = k => k.descripcion || "Descuento";
  const cajaCodigo = k => `<div class="regalo"><span><b>${esc(textoCod(k))}</b><br><code>${esc(k.codigo)}</code></span><button class="btn chico" type="button" data-usa-cod="${esc(k.id)}" data-desc="${esc(textoCod(k))}">Canjear</button><small>${k.origen === "segunda" ? "🎫 Para su segunda compra" : k.origen === "recomienda" ? "🤝 Por recomendar" : "🪙 Canjeado con monedas"}${k.minimo ? ` · desde $${num(k.minimo)}` : ""}${k.hasta ? " · vence el " + new Date(String(k.hasta).slice(0, 10) + "T12:00:00").toLocaleDateString("es-MX", { day: "numeric", month: "long" }) : ""}</small></div>`;
  function cajaMonedas(c){
    if (!c.monedas) return ""; const P = ((cfg("monedas") || {}).premios || []).filter(p => p.on !== false && p.tipo !== "envio"), q = c.monedas.quedan || {};
    return `<div class="caja"><h2>🪙 ${num(c.monedas.saldo)} monedas</h2><form data-suma-mon="${c.id}" class="caja-busca"><input name="m" type="number" inputmode="decimal" min="1" max="20000" step="any" required placeholder="Compra $" aria-label="Cuánto compró en pesos"><button class="btn sec" type="submit">Sumar monedas</button></form><p class="mute" style="margin:6px 0 0">Para compras en mostrador. Los pedidos del menú las suman solos al entregarse.</p>
      ${P.map(p => `<div class="regalo"><span><b>${esc(p.nombre || "Premio")}</b></span><button class="btn chico" type="button" data-canjea-mon="${esc(p.id)}" data-cli="${c.id}" data-desc="${esc(p.nombre || "Premio")}" data-costo="${p.costo}"${c.monedas.saldo >= p.costo && q[p.id] !== 0 ? "" : ' disabled style="opacity:.45"'}>Canjear</button><small>${num(p.costo)} monedas${q[p.id] === 0 ? " · se agotó" : ""}</small></div>`).join("")}</div>`;
  }
  return { hay, falta, vista, abre, cajaMonedas, cajaCodigo, limpia: () => { V = null; sucio = false; }, deja: () => !V || deja() };
};
