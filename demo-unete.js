/* Página Únete: la tienda que se prueba (2.1.0).
   Quien visita arma un pedido de ejemplo ahí mismo y ve cómo le llegaría al negocio. No manda ni guarda nada.
   Se prende y se apaga en el súper panel → Tiendas nuevas → "Página de venta que se prueba". */
(async () => {
  const caja = document.getElementById("pruebalo"), C = window.PLATAFORMA; if (!caja || !C) return;
  let on = false;
  try {
    const r = await fetch(C.supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/plataforma_registro", { method: "POST", headers: { apikey: C.supabaseKey, "Content-Type": "application/json" }, body: "{}" });
    on = r.ok && (await r.json()).demo !== false;
  } catch (e) {}
  if (!on) return;   // apagado o sin conexión: la página de siempre

  // [emoji, nombre, precio, pregunta, opciones [texto, precio completo]]
  const T = {
    comida: { tab: "🌮 Comida", giro: "tacos", nombre: "Tacos Don Beto", sub: "Abierto · Pide por WhatsApp", c: "#8f3a1d", f: "#fbeadb", cliente: "Laura", pasos: ["Preparando", "En camino", "Entregado"],
      p: [["🌮", "Orden de tacos", 75, "¿Cómo los quieres?", [["Con todo", 75], ["Sin cebolla", 75], ["Con queso", 95]]], ["🥤", "Agua fresca", 30, "¿De qué sabor?", [["Jamaica", 30], ["Horchata", 30]]], ["🧀", "Quesadilla", 45]] },
    flores: { tab: "💐 Florería", giro: "flores", nombre: "Flores Jazmín", sub: "Entregas hoy mismo", c: "#8a2f56", f: "#fbe7ee", cliente: "Marco", pasos: ["Preparando", "En camino", "Entregado"],
      p: [["🌹", "Ramo de rosas", 350, "¿De qué tamaño?", [["12 rosas", 350], ["24 rosas", 620]]], ["🌻", "Girasoles", 280, "¿Es para regalo?", [["Con dedicatoria", 280], ["Sin dedicatoria", 280]]], ["🍫", "Chocolates", 120]] },
    ropa: { tab: "👗 Ropa", giro: "ropa", nombre: "Boutique Luna", sub: "Envíos y entregas en tienda", c: "#2f4a7a", f: "#e6ecf7", cliente: "Sofía", pasos: ["Empacando", "En camino", "Entregado"],
      p: [["👗", "Vestido de verano", 420, "¿Qué talla?", [["Chica", 420], ["Mediana", 420], ["Grande", 420]]], ["👕", "Playera", 180, "¿Qué color?", [["Negra", 180], ["Blanca", 180], ["Verde", 180]]], ["👜", "Bolsa tejida", 250]] }
  };
  const $$ = n => "$" + n.toLocaleString("es-MX"), GQ = new URLSearchParams(location.search).get("giro");
  let k = GQ === "flores" || GQ === "ropa" ? GQ : "comida", L = [], abierto = -1, fase = 0, paso = 0;   // fase: 0 arma el pedido, 1 así le llega al negocio, 2 seguimiento
  const st = document.createElement("style");
  st.textContent = `#pruebalo{background:var(--bg);border-block:1px solid var(--line)}
.dm-tabs{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:0 0 22px}.dm-tabs button{border:1px solid var(--line);background:#fff;color:var(--ink);border-radius:99px;min-height:46px;padding:10px 18px;font:inherit;font-weight:700;cursor:pointer}.dm-tabs button[aria-pressed=true]{background:var(--vio);border-color:var(--vio);color:#fff}
.dm{max-width:400px;margin:0 auto;border-radius:26px;overflow:hidden;background:var(--f);border:1px solid var(--line);box-shadow:0 20px 50px rgba(43,33,24,.14);display:flex;flex-direction:column;min-height:520px;text-align:left}
.dm-cab{background:var(--c);color:#fff;padding:20px 18px 16px}.dm-cab b{font:700 24px/1.2 Lora,serif;display:block}.dm-cab small{opacity:.9;font-size:15px}
.dm-l{display:grid;gap:10px;padding:14px;align-content:start;flex:1}.dm-p{background:#fff;border-radius:16px;padding:10px;display:grid;grid-template-columns:58px 1fr auto;gap:4px 12px;align-items:center}
.dm-f{width:58px;height:58px;border-radius:12px;display:grid;place-items:center;font-size:32px;background:var(--f)}.dm-p b{display:block;line-height:1.25}.dm-p small{color:var(--mute);font-size:15px}
.dm-mas{border:0;background:var(--c);color:#fff;border-radius:99px;min-height:44px;padding:8px 16px;font:inherit;font-weight:700;cursor:pointer}
.dm-op{grid-column:1/-1;padding:8px 2px 4px}.dm-op p{margin:0 0 8px;font-weight:700}.dm-op div{display:flex;flex-wrap:wrap;gap:8px}.dm-op button{border:1px solid var(--c);background:#fff;color:var(--c);border-radius:99px;min-height:44px;padding:8px 14px;font:inherit;font-weight:700;cursor:pointer}
.dm-pie{padding:0 14px 14px}.dm-ir{width:100%;border:0;border-radius:99px;min-height:52px;font:inherit;font-weight:800;color:#fff;background:#0f7a43;cursor:pointer}.dm-ir:disabled{background:#d9d2c6;color:#5f5448;cursor:default}
.dm-n{padding:18px 18px 4px}.dm-n h3{font-size:23px;margin-bottom:4px}.dm-n p{margin:0;color:var(--mute)}
.dm-bur{background:#dcf8c6;color:#17310f;border-radius:16px 16px 4px 16px;padding:12px 14px;line-height:1.5;overflow-wrap:anywhere}.dm-ped{background:#fff;border-radius:16px;padding:14px;display:grid;gap:8px}.dm-ped header{display:flex;justify-content:space-between;gap:8px;font-weight:800}.dm-ped i{font-style:normal;background:#fdecc8;color:#7a4a00;border-radius:99px;padding:2px 10px;font-size:14px;white-space:nowrap}
.dm-et{font-size:15px;color:var(--mute);margin:6px 2px 0;font-weight:700}
.dm-pasos{list-style:none;margin:0;padding:0;display:grid;gap:10px}.dm-pasos li{display:flex;gap:10px;align-items:center;font-weight:700;color:var(--mute)}.dm-pasos li::before{content:"";width:26px;height:26px;border-radius:50%;border:2px solid var(--line);display:grid;place-items:center;font-size:15px;flex:none}.dm-pasos li.si{color:var(--ink)}.dm-pasos li.si::before{content:"✓";background:var(--c);border-color:var(--c);color:#fff}
.dm-otra{display:block;margin:10px auto 0;background:none;border:0;font:inherit;font-weight:700;text-decoration:underline;color:var(--ink);min-height:44px;cursor:pointer}.dm-nota{text-align:center;color:var(--mute);margin:14px 0 0;font-size:15px}`;
  document.head.appendChild(st);
  caja.innerHTML = `<div class="wrap"><h2>Pruébalo aquí mismo</h2><p class="intro">Haz un pedido como si fueras el cliente y mira cómo le llega al negocio.</p><div class="dm-tabs" role="group" aria-label="Elige un negocio de ejemplo"></div><div class="dm" aria-live="polite"></div><p class="dm-nota">Son negocios de ejemplo. No se manda ni se guarda nada.</p></div>`;
  const tabs = caja.querySelector(".dm-tabs"), D = caja.querySelector(".dm");
  const total = () => L.reduce((s, x) => s + x.c * x.pre, 0), lineas = () => L.map(x => `${x.c} × ${x.n}${x.o ? ` (${x.o})` : ""} · ${$$(x.c * x.pre)}`);
  const agrega = (n, pre, o = "") => { const x = L.find(y => y.n === n && y.o === o); x ? x.c++ : L.push({ n, o, pre, c: 1 }); abierto = -1; };
  function pinta(){
    const t = T[k]; D.style.setProperty("--c", t.c); D.style.setProperty("--f", t.f);
    tabs.innerHTML = Object.entries(T).map(([i, x]) => `<button type="button" data-dm-t="${i}" aria-pressed="${i === k}">${x.tab}</button>`).join("");
    if (fase === 0) {
      const n = L.reduce((s, x) => s + x.c, 0);
      D.innerHTML = `<div class="dm-cab"><b>${t.nombre}</b><small>${t.sub}</small></div><div class="dm-l">${t.p.map(([e, nom, pre, preg, ops], i) => { const c = L.filter(x => x.n === nom).reduce((s, x) => s + x.c, 0), varia = ops && ops.some(o => o[1] !== pre);
        return `<div class="dm-p"><span class="dm-f" aria-hidden="true">${e}</span><span><b>${nom}</b><small>${varia ? "desde " : ""}${$$(pre)}</small></span><button type="button" class="dm-mas" data-dm-p="${i}" aria-label="Agregar ${nom}">${c ? c + " · " : ""}+</button>
          ${abierto === i ? `<div class="dm-op"><p>${preg}</p><div>${ops.map(([o, v], j) => `<button type="button" data-dm-o="${j}">${o}${varia ? " " + $$(v) : ""}</button>`).join("")}</div></div>` : ""}</div>`; }).join("")}</div>
        <div class="dm-pie"><button type="button" class="dm-ir" data-dm-f="1"${n ? "" : " disabled"}>${n ? `Hacer pedido · ${$$(total())}` : "Toca + para agregar"}</button></div>`;
    } else if (fase === 1) {
      D.innerHTML = `<div class="dm-n"><h3>Ahora eres el negocio</h3><p>Así te llega el pedido, ya armado y con el total.</p></div><div class="dm-l">
        <p class="dm-et">En tu WhatsApp</p><div class="dm-bur"><b>¡Hola, ${t.nombre}! Quiero pedir:</b><br>${lineas().join("<br>")}<br><b>Total: ${$$(total())}</b><br>A nombre de: ${t.cliente}</div>
        <p class="dm-et">Y en tu panel</p><div class="dm-ped"><header><span>#1 · ${t.cliente}</span><i>Nuevo</i></header><span>${L.reduce((s, x) => s + x.c, 0)} producto${L.reduce((s, x) => s + x.c, 0) === 1 ? "" : "s"} · <b>${$$(total())}</b></span></div></div>
        <div class="dm-pie"><button type="button" class="dm-ir" data-dm-f="2">Aceptar pedido</button></div>`;
    } else {
      const fin = paso >= t.pasos.length;
      D.innerHTML = `<div class="dm-n"><h3>${fin ? "¡Vendiste " + $$(total()) + "!" : t.cliente + " ve cómo va"}</h3><p>${fin ? "Sin comisión: todo es para tu negocio." : "Tú tocas un botón y tu cliente lo ve al momento en su celular."}</p></div>
        <div class="dm-l"><div class="dm-ped"><ul class="dm-pasos"><li class="si">Aceptado</li>${t.pasos.map((x, i) => `<li class="${i < paso ? "si" : ""}">${x}</li>`).join("")}</ul></div></div>
        <div class="dm-pie">${fin ? `<a class="btn" style="width:100%" href="registro.html?giro=${GQ || t.giro}">Crear mi tienda gratis →</a><button type="button" class="dm-otra" data-dm-f="0">Probar otra vez</button>` : `<button type="button" class="dm-ir" data-dm-s>Marcar: ${t.pasos[paso]}</button>`}</div>`;
    }
  }
  caja.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset, t = T[k];
    if (d.dmT) { k = d.dmT; L = []; fase = paso = 0; abierto = -1; }
    else if (d.dmP) { const x = t.p[d.dmP]; if (x[4]) abierto = abierto === +d.dmP ? -1 : +d.dmP; else agrega(x[1], x[2]); }
    else if (d.dmO) { const x = t.p[abierto], o = x[4][d.dmO]; agrega(x[1], o[1], o[0]); }
    else if (d.dmF) { fase = +d.dmF; paso = 0; if (!fase) L = []; }
    else if ("dmS" in d) paso++;
    else return;
    pinta(); if (d.dmF && D.getBoundingClientRect().top < 0) D.scrollIntoView({ block: "start", behavior: "smooth" });
  });
  pinta(); caja.hidden = false;
  const v = document.querySelector('.hero a[href="#video"]'); if (v) { v.href = "#pruebalo"; v.textContent = "Pruébalo aquí"; }
})();
