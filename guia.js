/* Guía interactiva: ilumina una parte de la pantalla y explica para qué sirve, paso a paso.
   GUIA.iniciar([{ sel: "#algo", titulo: "…", texto: "…" }], { alTerminar, alSaltarTodo }) */
window.GUIA = (() => {
  let capa = null, foco = null, globo = null, pasos = [], i = 0, ops = {};
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function css(){
    if (document.getElementById("guia-css")) return;
    const s = document.createElement("style"); s.id = "guia-css";
    s.textContent = `
.gx-capa{position:fixed;inset:0;z-index:90}
.gx-foco{position:fixed;z-index:91;border-radius:14px;box-shadow:0 0 0 4px #f2b134,0 0 0 9999px rgba(30,22,15,.62);transition:all .25s ease;pointer-events:none}
.gx-globo{position:fixed;z-index:92;background:#fffaf2;color:#3b2a1e;border-radius:18px;padding:16px 16px 12px;width:min(340px,calc(100vw - 24px));box-shadow:0 18px 40px rgba(0,0,0,.35);font:15px/1.45 Figtree,system-ui,sans-serif;transition:top .25s ease,left .25s ease}
.gx-globo h3{margin:0 0 6px;font:700 17px/1.25 Figtree,system-ui,sans-serif;color:#1f5a57}
.gx-globo p{margin:0;color:#4b3a2c}
.gx-pie{display:flex;align-items:center;gap:8px;margin-top:14px}
.gx-pie .n{font-size:12px;color:#7a6555;margin-right:auto}
.gx-pie button{border:0;border-radius:99px;min-height:40px;padding:6px 14px;font:700 14px Figtree,system-ui,sans-serif;cursor:pointer}
.gx-si{background:#1f5a57;color:#fff}.gx-no{background:#f1e4cf;color:#5a3a26}
.gx-saltar{display:block;margin-top:8px;border:0;background:none;color:#7a6555;font-size:12.5px;text-decoration:underline;padding:4px 0;cursor:pointer}
.gx-puntos{display:flex;gap:4px;margin-top:10px}.gx-puntos i{width:7px;height:7px;border-radius:50%;background:#e4d6c0}.gx-puntos i.on{background:#1f5a57}`;
    document.head.appendChild(s);
  }
  function cerrar(fin){
    [capa, foco, globo].forEach(x => x && x.remove()); capa = foco = globo = null;
    removeEventListener("resize", colocar); removeEventListener("scroll", colocar, true); removeEventListener("keydown", teclas);
    if (fin && ops.alTerminar) ops.alTerminar();
  }
  function teclas(e){ if (e.key === "Escape") cerrar(true); else if (e.key === "ArrowRight") ir(1); else if (e.key === "ArrowLeft") ir(-1); }
  function colocar(){
    if (!globo) return;
    const p = pasos[i], el = p.el, m = 8, vw = innerWidth, vh = innerHeight, g = globo.getBoundingClientRect();
    if (!el) { foco.style.cssText = `top:${vh / 2}px;left:${vw / 2}px;width:0;height:0`; globo.style.top = Math.max(12, (vh - g.height) / 2) + "px"; globo.style.left = Math.max(12, (vw - g.width) / 2) + "px"; return; }
    const r = el.getBoundingClientRect();
    const alto = Math.min(r.height, vh * .55);
    foco.style.cssText = `top:${r.top - m}px;left:${r.left - m}px;width:${r.width + m * 2}px;height:${alto + m * 2}px`;
    let top = r.top + alto + m + 12;
    if (top + g.height > vh - 12) top = r.top - m - 12 - g.height;
    if (top < 12) top = Math.min(vh - g.height - 12, Math.max(12, r.top + 20));
    let left = r.left + r.width / 2 - g.width / 2;
    left = Math.max(12, Math.min(vw - g.width - 12, left));
    globo.style.top = top + "px"; globo.style.left = left + "px";
  }
  function pintar(){
    const p = pasos[i], ult = i === pasos.length - 1;
    globo.innerHTML = `<h3>${esc(p.titulo)}</h3><p>${p.texto}</p>
      ${pasos.length > 1 ? `<div class="gx-puntos">${pasos.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div>` : ""}
      <div class="gx-pie"><span class="n">${i + 1} de ${pasos.length}</span>${i ? `<button type="button" class="gx-no" data-gx="-1">Atrás</button>` : ""}<button type="button" class="gx-si" data-gx="1">${ult ? "¡Listo!" : "Siguiente"}</button></div>
      ${ops.alSaltarTodo && !ult ? `<button type="button" class="gx-saltar" data-gx="todo">No volver a mostrar guías</button>` : ""}`;
    if (p.el) {
      const r = p.el.getBoundingClientRect();
      if (r.top < 90 || r.bottom > innerHeight - 40) p.el.scrollIntoView({ block: r.height > innerHeight * .5 ? "start" : "center" });
    }
    requestAnimationFrame(() => { colocar(); setTimeout(colocar, 260); });
    globo.querySelector(".gx-si").focus({ preventScroll: true });
  }
  function ir(d){ const n = i + d; if (n < 0) return; if (n >= pasos.length) return cerrar(true); i = n; pintar(); }
  function iniciar(lista, opciones = {}){
    cerrar(false); css(); ops = opciones;
    pasos = lista.map(p => ({ ...p, el: p.sel ? document.querySelector(p.sel) : null })).filter(p => !p.sel || (p.el && p.el.getClientRects().length));
    if (!pasos.length) return;
    i = 0;
    capa = document.createElement("div"); capa.className = "gx-capa";
    foco = document.createElement("div"); foco.className = "gx-foco";
    globo = document.createElement("div"); globo.className = "gx-globo"; globo.setAttribute("role", "dialog"); globo.setAttribute("aria-live", "polite");
    capa.onclick = () => ir(1);
    globo.onclick = e => { const b = e.target.closest("[data-gx]"); if (!b) return; if (b.dataset.gx === "todo") { cerrar(false); ops.alSaltarTodo(); } else ir(Number(b.dataset.gx)); };
    document.body.append(capa, foco, globo);
    addEventListener("resize", colocar); addEventListener("scroll", colocar, true); addEventListener("keydown", teclas);
    pintar();
  }
  return { iniciar, cerrar, activa: () => !!globo };
})();
