/* Lo que hace que un cliente regrese (migración 45): Destacados, ¿Algo más?, Envío claro, Mis recompensas
   (camino de monedas, premios, Recomienda y gana) y La tienda en su pantalla.
   El menú lo descarga solo si la tienda prendió alguna de estas funciones. */
window.REGRESAR = (() => {
  const TR = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  const IC = { x: '<path d="M6 6l12 12M18 6L6 18"/>', truck: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>', gift: '<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-5 0-5-4-2.5-4S12 7 12 7s0-4 2.5-4S17 7 12 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9.5h4.5a2 2 0 010 4H9.5"/>', play: '<path d="M4 12a8 8 0 108-8 8 8 0 00-6 2.7M5.5 3v4h4"/>', share: '<path d="M12 15V4M8 8l4-4 4 4M5 12v8h14v-8"/>', right: '<path d="M9 5l7 7-7 7"/>' };
  const ic = (n, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" ${TR}>${IC[n]}</svg>`;
  const VASO = '<svg width="46" height="52" viewBox="0 0 46 52" aria-hidden="true"><rect x="6" y="6" width="34" height="7" rx="3" fill="var(--top)"/><path d="M8 13h30l-4 34a4 4 0 01-4 3H16a4 4 0 01-4-3z" fill="#fffaf2" stroke="#5a3a26" stroke-width="2"/><path d="M10 24h26l-1.2 10H11.2z" fill="#b98a5e"/><circle cx="18" cy="28" r="2" fill="#2b2118"/><circle cx="28" cy="28" r="2" fill="#2b2118"/><path d="M20 31c1.5 2 4.5 2 6 0" fill="none" stroke="#2b2118" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const BOLSA = '<svg width="46" height="52" viewBox="0 0 46 52" aria-hidden="true"><path d="M15 17v-5a8 8 0 0116 0v5" fill="none" stroke="#5a3a26" stroke-width="3"/><path d="M6 15h34l3 32a4 4 0 01-4 4H7a4 4 0 01-4-4z" fill="var(--top)"/><circle cx="18" cy="29" r="2.2" fill="#fff"/><circle cx="28" cy="29" r="2.2" fill="#fff"/><path d="M19 35c2 2.5 6 2.5 8 0" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>';
  const D = "M50 410 C180 420 330 410 318 325 C306 250 60 285 52 195 C46 110 300 150 300 50";
  // Estaciones del camino: avance, punto y dónde va su letrero
  const EST = [{ f: .28, x: 304, y: 372, lx: 146, ly: 350, al: "right", w: 122 }, { f: .5, x: 182, y: 265, lx: 108, ly: 186, al: "center", w: 148 }, { f: .72, x: 76, y: 156, lx: 12, ly: 82, al: "left", w: 128 }, { f: 1, x: 296, y: 58, lx: 124, ly: 32, al: "right", w: 128, r: 38 }];
  const CUALES = { 1: [3], 2: [1, 3], 3: [0, 2, 3], 4: [0, 1, 2, 3] };
  const CSS = `
.rg-ico{display:inline-grid;place-items:center;flex:none}
.rg-top{display:inline-flex;align-items:center;gap:5px;background:#f3dfae;color:#4b2f1e;border-color:#e3c988;min-height:36px}
.hero-top{flex-wrap:wrap}.hero-top>*{flex:none}.hero-top :is(.cta-top,.rg-hoy){white-space:nowrap}.hero-top .rg-izq{margin-right:auto;display:flex;gap:10px;align-items:center}
.rg-hoy{display:inline-flex;align-items:center;gap:6px;border:0;background:none;color:inherit;font:inherit;font-weight:800;font-size:14px;cursor:pointer;padding:0;min-height:44px}
.rg-hoy span{flex:none;box-sizing:border-box;width:44px;height:44px;border-radius:50%;border:3px solid var(--top);padding:2px;background:var(--papel);display:block}.rg-hoy.visto span{border-color:var(--line)}
.rg-hoy img{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}
.rg-envio{background:color-mix(in srgb,var(--top) 13%,#fff);color:#2b2118;padding:11px 0;margin-top:12px;font-size:15px;line-height:1.35}
.rg-envio .wrap{display:flex;gap:12px;align-items:center}.rg-envio svg{color:#1f5a57;color:color-mix(in srgb,var(--top) 80%,#000)}
.rg-mas{background:#f3dfae;color:#2b2118;border-radius:18px;padding:14px;display:grid;gap:10px;margin:12px 0}
.rg-mas>b{font-size:17px;color:#4b2f1e}.rg-mas ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(138px,1fr));gap:10px}
.rg-mas li{background:#fffaf2;border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:8px}
.rg-mas li div{display:flex;gap:9px;align-items:center;font-size:14.5px;line-height:1.25}.rg-mas li img{width:42px;height:42px;border-radius:10px;object-fit:cover;flex:none}
.rg-mas button{margin-top:auto;border:1.5px solid var(--top);border-radius:99px;min-height:42px;font:inherit;font-weight:700;background:#fffaf2;color:var(--top);cursor:pointer}
.rg-dest{position:fixed;inset:0;z-index:72;background:#14100c;display:flex;justify-content:center}
.rg-dest .rg-marco{position:relative;width:100%;max-width:480px;height:100%;display:flex;flex-direction:column;overflow:hidden;background:#2b2118}
.rg-dest .rg-foto{position:absolute;inset:0 0 120px;width:100%;height:calc(100% - 120px);object-fit:cover;animation:rgFoto .35s ease-out}
.rg-dest .rg-lado{position:absolute;top:84px;bottom:260px;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent}.rg-dest .rg-lado.a{left:0;width:33%}.rg-dest .rg-lado.s{right:0;width:67%}
.rg-dest .rg-arr{position:relative;padding:max(14px,env(safe-area-inset-top)) 14px 0;display:grid;gap:10px;pointer-events:none}.rg-dest .rg-arr>*{pointer-events:auto}
.rg-bars{display:flex;gap:6px}.rg-bars i{flex:1;height:5px;border-radius:9px;background:rgba(255,250,242,.55);box-shadow:0 0 3px rgba(0,0,0,.25)}.rg-bars i.si{background:#fffaf2}
.rg-fila{display:flex;justify-content:space-between;align-items:center}.rg-fila span{background:#fffaf2;color:#2b2118;border-radius:99px;padding:8px 14px;font-weight:700;font-size:14px}
.rg-x{width:44px;height:44px;border:0;border-radius:50%;background:var(--papel,#fffaf2);color:var(--ink,#2b2118);display:grid;place-items:center;cursor:pointer;flex:none}
.rg-baja{position:relative;margin:auto 12px max(12px,env(safe-area-inset-bottom));background:#fffaf2;color:#2b2118;border-radius:24px;padding:20px;display:grid;gap:11px}
.rg-baja h2{font-size:28px;line-height:1.12;margin:0;overflow-wrap:anywhere}.rg-baja p{margin:0;color:#6d5d50}
.rg-txt{border:0;background:none;color:var(--top);font:inherit;font-weight:700;min-height:44px;cursor:pointer}
.rg-hoja{max-height:94vh;overflow:auto;overscroll-behavior:contain;width:min(100%,480px);align-content:start}
.rg-hoja .btn{width:100%}.rg-hoja header{display:flex;justify-content:space-between;align-items:center;gap:10px}.rg-hoja h3{font-size:24px}
.ubi-hoja.rg-hoja p{color:var(--mute)}
.rg-saldo{background:var(--top);color:#fff;border-radius:18px;padding:13px 16px;display:flex;align-items:center;gap:12px}.rg-saldo .rg-ico{color:#f3dfae;animation:rgGira 1s ease-out}
.rg-saldo div{flex:1;line-height:1.2;font-size:15px}.rg-saldo b{font-size:26px;display:block}.rg-saldo .btn{width:auto;min-height:44px;background:#fffaf2;color:var(--top);padding:0 18px;border-radius:99px}
.rg-tabs{display:flex;background:var(--soft);border-radius:99px;padding:3px}.rg-tabs button{flex:1;min-height:44px;border:0;border-radius:99px;background:none;font:inherit;font-weight:700;font-size:15px;color:var(--cafe);cursor:pointer}.rg-tabs button[aria-selected=true]{background:var(--top);color:#fff}
.rg-cam{position:relative;height:462px;border-radius:22px;overflow:hidden;background:#e4ecd3;color:#2b2118}
.rg-esc{position:absolute;left:50%;top:0;width:358px;height:462px;margin-left:-179px}
.rg-esc>svg{position:absolute;inset:0}.rg-linea{stroke-dashoffset:calc(100 - var(--f));animation:rgAvanza 2.4s ease-in-out}
.rg-yo{position:absolute;left:0;top:0;offset-path:path("${D}");offset-rotate:0deg;offset-anchor:50% 88%;offset-distance:calc(var(--f)*1%);animation:rgCamina 2.4s ease-in-out;z-index:2;pointer-events:none}.rg-yo>div{animation:rgSalta .4s ease-in-out 6}
.rg-est{position:absolute;box-sizing:border-box;border-radius:50%;border:4px solid #cdb793;background:#fffaf2;display:grid;place-items:center;overflow:hidden;padding:0;color:#1f5a57;cursor:pointer}.rg-est.ya{border-color:var(--top)}.rg-est.sig{animation:rgLate 1.2s ease-in-out 2.4s 3}
.rg-est img{width:100%;height:100%;object-fit:cover}.rg-est b{font-size:24px}
.rg-let{position:absolute;font-size:14.5px;line-height:1.2;pointer-events:none}.rg-let b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.rg-let span{font-size:13.5px;color:#5c4c40}
.rg-caja{border:1px solid var(--line);background:#fff;color:#2b2118;border-radius:16px;padding:12px 14px}.rg-falta{display:flex;gap:12px;align-items:center;font-size:14.5px}.rg-falta div{flex:1}.rg-falta b{font-size:16.5px;display:block}
.rg-falta button{width:48px;height:48px;border:1.5px solid var(--top);border-radius:50%;background:none;color:var(--top);display:grid;place-items:center;cursor:pointer;flex:none}
.rg-pre{list-style:none;margin:0;padding:0;display:grid;gap:8px}.rg-pre li{display:grid;grid-template-columns:48px minmax(0,1fr) auto;gap:12px;align-items:center;border:1px solid var(--line);background:#fff;color:#2b2118;border-radius:14px;padding:10px 12px}
.rg-pre .rg-mini{width:48px;height:48px;border-radius:12px;background:var(--soft);display:grid;place-items:center;overflow:hidden;font-size:22px;color:var(--top)}.rg-pre .rg-mini img{width:100%;height:100%;object-fit:cover}
.rg-pre b{display:block;line-height:1.25}.rg-pre small{color:#6d5d50;font-size:13.5px}.rg-pre .btn{width:auto;min-height:44px;padding:0 14px;font-size:15px;border-radius:99px}.rg-pre .btn[disabled]{cursor:default}
.rg-cod{font-size:19px;letter-spacing:.06em;font-weight:800;color:var(--top)}
.rg-barra{height:7px;border-radius:9px;background:var(--line);overflow:hidden;margin-top:5px}.rg-barra i{display:block;height:100%;background:var(--top);border-radius:9px}
.rg-inv{background:#e9c0b4;color:#2b2118;border-radius:22px;overflow:hidden;display:flex;min-height:150px}.rg-inv div{flex:1;padding:18px;align-self:center}.rg-inv h4{margin:0;font:600 26px/1.12 var(--f-tit,Lora),serif;overflow-wrap:anywhere}.ubi-hoja .rg-inv p{margin:8px 0 0;color:#2b2118;font-size:15px}.rg-inv img{width:40%;object-fit:cover}
.rg-micod{display:grid;gap:10px;text-align:center}.rg-micod strong{font-size:clamp(26px,8.5vw,34px);letter-spacing:.06em;line-height:1;border:2px dashed var(--top);border-radius:14px;padding:16px 8px}
.rg-pasos{display:grid;gap:11px;margin:0;padding:0;list-style:none;counter-reset:p}.rg-pasos li{display:flex;gap:12px;align-items:center;counter-increment:p}.rg-pasos li::before{content:counter(p);width:32px;height:32px;flex:none;border-radius:50%;background:#f3dfae;color:#4b2f1e;font-weight:700;display:grid;place-items:center}
.rg-caja.rg-pasos{padding:12px 14px}
.rg-pie{display:flex;justify-content:space-between;gap:10px;background:var(--soft);border-radius:14px;padding:12px 16px;font-size:14.5px}
.rg-gana{position:fixed;inset:0;z-index:76;background:#f3dfae;color:#2b2118;overflow:auto;display:grid}
.rg-gana>div{position:relative;width:min(100%,440px);margin:0 auto;padding:12px 18px max(20px,env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:center;gap:13px;text-align:center;overflow:hidden}
.rg-gana .rg-x{align-self:flex-end;background:none;color:#2b2118;z-index:2}.rg-gana h2{font-size:30px;margin:0;line-height:1.15}.rg-gana p{margin:0;color:#4b2f1e}
.rg-gran{width:min(78vw,290px);height:min(42vh,320px);border-radius:28px;border:8px solid #fffaf2;background:#fffaf2;display:grid;place-items:center;overflow:hidden;animation:rgCrece .7s ease-out;color:var(--top);font-size:110px}.rg-gran img{width:100%;height:100%;object-fit:cover}
.rg-gana .rg-acc{width:100%;margin-top:auto;display:grid;gap:10px}.rg-gana .btn{width:100%;border-radius:99px}.rg-gana .btn.sec{background:#fffaf2;color:var(--top);border:1.5px solid var(--top)}
.rg-conf{position:absolute;animation:rgCae 1.5s ease-out both}
.rg-card{display:flex;gap:12px;align-items:center;width:100%;text-align:left;border:1px solid var(--line);background:#fff;color:#2b2118;border-radius:16px;padding:12px 14px;font:inherit;cursor:pointer;line-height:1.3}.rg-card img{width:46px;height:46px;border-radius:12px;object-fit:contain;background:var(--papel)}.rg-card div{flex:1}.rg-card small{color:#6d5d50;font-size:14px}.rg-card .rg-ico{color:var(--top)}
.rg-pant{background:#bcd3dd;border-radius:18px;height:150px;display:grid;place-items:center;overflow:hidden}.rg-pant div{display:grid;justify-items:center;gap:5px;color:#2b2118;font-weight:700;font-size:14px;animation:rgApp 1s cubic-bezier(.3,1.5,.6,1)}.rg-pant img{width:72px;height:72px;border-radius:18px;object-fit:contain;background:#fffaf2;box-shadow:0 6px 16px rgba(0,0,0,.18)}
@keyframes rgFoto{from{opacity:.3;transform:scale(1.04)}}@keyframes rgAvanza{from{stroke-dashoffset:100}}@keyframes rgCamina{from{offset-distance:0%}}@keyframes rgSalta{50%{transform:translateY(-7px)}}@keyframes rgLate{50%{transform:scale(1.14)}}@keyframes rgGira{from{transform:rotateY(360deg)}}
@keyframes rgCrece{from{transform:scale(.5) rotate(-8deg)}}@keyframes rgCae{from{transform:translateY(-320px) rotate(0);opacity:0}}@keyframes rgApp{from{transform:translateY(-120px) scale(1.4);opacity:0}}
@media (prefers-reduced-motion:reduce){.rg-dest *,.rg-hoja *,.rg-gana *{animation:none!important}}
@media (max-width:389px){.rg-cam{height:calc(462px * .88)}.rg-esc{transform:scale(.88);transform-origin:50% 0}}`;

  const TXT = {
    es: { hoy: "Hoy", hoyEn: n => `Hoy en ${n}`, verMenu: "Ver el menú", ant: "Anterior", sig: "Siguiente", cerrar: "Cerrar", mas: "¿Algo más?", agregar: "Agregar",
      envioDesde: p => `Envío desde ${p}`, envio: p => `Envío ${p}`, gratisM: m => `Gratis desde ${m}`, gratisP: n => `Gratis si llevas ${n} o más productos`, recoge: "Recoger en la tienda no cuesta", envioMarca: "El costo exacto sale al marcar tu dirección",
      tit: "Mis recompensas", monedas: n => `${n} moneda${n === "1" ? "" : "s"}`, valen: v => `Valen ${v} de descuento`, usar: "Usar", camino: "Camino", lista: "Premios", mios: "Mis premios", invita: "Invita",
      tuyo: "¡Ya es tuyo!", faltan: (n, p) => `Te falta${n === "1" ? "" : "n"} ${n} para ${p}`, todo: "¡Ya te alcanza para todos los premios!", ganas: n => n === 1 ? "Ganas 1 moneda por cada $1 en productos" : `Ganas ${n} monedas por cada $1 en productos`, otra: "Ver mi avance otra vez",
      canjear: "Canjear", agotado: "Se agotó", vence: f => `Si no compras, tus monedas vencen el ${f}`, entra: "Entra con tu celular", entraTxt: "Guarda tus monedas, tus premios y tu código para invitar amigos.", entrar: "Entrar", crear: "Crear mi cuenta", carga: "Cargando…", error: "No pudimos cargar tus recompensas. Revisa tu internet.", reintentar: "Intentar otra vez",
      sinPremios: "Aquí aparecen los premios y cupones que vayas ganando.", muestra: "Muéstralo en la tienda o úsalo en tu pedido", hasta: f => `Vence el ${f}`, enPedido: "Usar en mi pedido", guardado: "Listo. Se aplica en tu siguiente pedido.",
      ganaste: p => `¡Ya te alcanza para ${p}!`, tienes: n => `Tienes ${n} monedas. Tú decides qué hacer.`, canjearPor: n => `Canjear por ${n} monedas`, seguir: "Seguir juntando", quedan: n => `Si canjeas, te quedan ${n} monedas y sigues tu camino desde ahí.`, listo: "Tu premio está guardado", listoTxt: n => `Te quedan ${n} monedas.`, pedir: "Ir al menú",
      errs: { premio_agotado: "Ese premio se acaba de terminar.", faltan_monedas: "Ya no te alcanzan las monedas para este premio.", apagado: "Este programa está en pausa por ahora.", premio_no_existe: "Ese premio ya no está disponible.", sesion_vencida: "Tu sesión terminó. Vuelve a entrar." },
      invitaGana: p => `Invita y gana ${p}`, invitaSub: "Cada vez que un amigo nuevo reciba su primer pedido", tuCodigo: "Tu código", wa: "Mandar por WhatsApp", copiar: "Copiar código", copiado: "¡Copiado!",
      p1: d => d ? `Tu amigo pide con tu código y tiene ${d}` : "Tu amigo pide con tu código", p2: "Recibe su primer pedido", p3: (p, d) => `Tú ganas: ${p}${d ? `, válido ${d} días` : ""}`, mes: n => `${n} premio${n === 1 ? "" : "s"} este mes`, mas5: n => n ? `Puedes ganar ${n} más` : "Llegaste al tope del mes", camino1: n => `${n} amigo${n === 1 ? "" : "s"} en camino`,
      msjWa: (n, d, c, u) => `Pide en ${n} con mi código ${c}${d ? ` y te dan ${d} en tu primer pedido` : ""}: ${u}`,
      pant: n => `Ten ${n} a un toque`, pantSub: "Guárdalo en tu pantalla", pantTxt: "Entra directo a su menú y a tus recompensas. No tienes que descargar nada de una tienda de apps.", pa: "Agregar a mi pantalla", pa1: "Toca Agregar a mi pantalla", pa2: "Confirma con Instalar", pm1: "Abre el menú ⋮ de tu navegador", pm2: "Toca Agregar a pantalla principal", pi0: "Abre este menú en Safari", pi1: "Toca Compartir en tu navegador", pi2: "Elige Agregar a inicio", pi3: "Toca Agregar", ahoraNo: "Ahora no", yaPant: "¡Listo! Ya quedó en tu pantalla." },
    en: { hoy: "Today", hoyEn: n => `Today at ${n}`, verMenu: "See the menu", ant: "Previous", sig: "Next", cerrar: "Close", mas: "Anything else?", agregar: "Add",
      envioDesde: p => `Delivery from ${p}`, envio: p => `Delivery ${p}`, gratisM: m => `Free from ${m}`, gratisP: n => `Free with ${n} or more items`, recoge: "Pick up is free", envioMarca: "You'll see the exact cost when you set your address",
      tit: "My rewards", monedas: n => `${n} coin${n === "1" ? "" : "s"}`, valen: v => `Worth ${v} off`, usar: "Use", camino: "Path", lista: "Prizes", mios: "My prizes", invita: "Invite",
      tuyo: "It's yours!", faltan: (n, p) => `${n} to go for ${p}`, todo: "You can get every prize!", ganas: n => `You earn ${n} coin${n === 1 ? "" : "s"} for every $1 in products`, otra: "Replay my progress",
      canjear: "Redeem", agotado: "Sold out", vence: f => `If you don't order, your coins expire on ${f}`, entra: "Sign in with your phone", entraTxt: "Keep your coins, your prizes and your code to invite friends.", entrar: "Sign in", crear: "Create account", carga: "Loading…", error: "We couldn't load your rewards. Check your connection.", reintentar: "Try again",
      sinPremios: "The prizes and coupons you earn show up here.", muestra: "Show it at the store or use it in your order", hasta: f => `Expires ${f}`, enPedido: "Use in my order", guardado: "Done. It applies to your next order.",
      ganaste: p => `You can get ${p}!`, tienes: n => `You have ${n} coins. It's up to you.`, canjearPor: n => `Redeem for ${n} coins`, seguir: "Keep collecting", quedan: n => `If you redeem, you keep ${n} coins and go on from there.`, listo: "Your prize is saved", listoTxt: n => `You have ${n} coins left.`, pedir: "Go to the menu",
      errs: { premio_agotado: "That prize just ran out.", faltan_monedas: "You don't have enough coins for this prize.", apagado: "This program is paused for now.", premio_no_existe: "That prize is no longer available.", sesion_vencida: "Your session ended. Sign in again." },
      invitaGana: p => `Invite and get ${p}`, invitaSub: "Every time a new friend receives their first order", tuCodigo: "Your code", wa: "Send on WhatsApp", copiar: "Copy code", copiado: "Copied!",
      p1: d => d ? `Your friend orders with your code and gets ${d}` : "Your friend orders with your code", p2: "They receive their first order", p3: (p, d) => `You get: ${p}${d ? `, valid ${d} days` : ""}`, mes: n => `${n} prize${n === 1 ? "" : "s"} this month`, mas5: n => n ? `You can earn ${n} more` : "You reached this month's limit", camino1: n => `${n} friend${n === 1 ? "" : "s"} on the way`,
      msjWa: (n, d, c, u) => `Order at ${n} with my code ${c}${d ? ` and get ${d} on your first order` : ""}: ${u}`,
      pant: n => `Keep ${n} one tap away`, pantSub: "Save it to your home screen", pantTxt: "Go straight to the menu and your rewards. Nothing to download from an app store.", pa: "Add to my home screen", pa1: "Tap Add to my home screen", pa2: "Confirm with Install", pm1: "Open your browser's ⋮ menu", pm2: "Tap Add to home screen", pi0: "Open this menu in Safari", pi1: "Tap Share in your browser", pi2: "Choose Add to Home Screen", pi3: "Tap Add", ahoraNo: "Not now", yaPant: "Done! It's on your home screen." } };

  let C, esc, RG, REC = null, fallo = false, pest = "camino", INST = null, vio = false;
  const T = () => TXT[C.lang()] || TXT.es, on = k => C.on(k), num = n => Number(n || 0).toLocaleString("es-MX"), fecha = f => new Date(String(f).slice(0, 10) + "T12:00:00").toLocaleDateString(C.lang() === "en" ? "en-US" : "es-MX", { day: "numeric", month: "long" });
  const leer = (k, d) => { try { const x = JSON.parse(localStorage.getItem("rg-" + C.slug + "-" + k)); return x == null ? d : x; } catch (e) { return d; } }, poner = (k, v) => { try { localStorage.setItem("rg-" + C.slug + "-" + k, JSON.stringify(v)); } catch (e) {} };
  const img = u => /^https:\/\//i.test(u || "") || /^img\//.test(u || "") ? u : "";
  const MON = () => RG.monedas || {}, valen = () => Math.max(1, +MON().valen || 10), recompensas = () => on("monedas") || on("recomienda") || on("cupon_segunda");
  const fotoDe = p => img(p.img) || (p.pid && C.productos[p.pid] && C.productos[p.pid].foto) || "";
  const premios = () => (Array.isArray(MON().premios) ? MON().premios : []).filter(p => p && p.on !== false && +p.costo > 0 && p.id).sort((a, b) => a.costo - b.costo);
  const nomP = p => { const q = p.pid && C.productos[p.pid]; return p.nombre || (q ? q.nombre.es : "Premio"); };
  const dibujoP = (p, n) => { const f = fotoDe(p); return f ? `<img src="${esc(f)}" alt="" loading="lazy">` : p.tipo === "envio" ? ic("truck", n || 26) : ic("gift", n || 26); };
  const quedan = p => { const q = REC && REC.monedas && REC.monedas.quedan ? REC.monedas.quedan[p.id] : null; return q == null ? null : +q; };
  const saldo = () => REC && REC.monedas ? +REC.monedas.saldo || 0 : 0;

  /* ---------- Lo que se ve en el menú ---------- */
  const destHoy = () => { if (!on("destacados")) return []; const h = C.hoy();
    return ((RG.destacados || {}).items || []).filter(x => x && x.on !== false && img(x.img) && (!x.desde || x.desde <= h) && (!x.hasta || x.hasta >= h) && accionVale(x)).slice(0, 5); };
  const accionVale = x => x.accion !== "producto" || C.hay(x.ref);
  function cabecera(){
    const t = T(), top = document.querySelector(".hero-top"); if (!top) return;
    let c = document.getElementById("rgIzq"); if (!c) { c = document.createElement("div"); c.id = "rgIzq"; c.className = "rg-izq"; top.prepend(c); }
    const d = destHoy();
    c.innerHTML = (d.length ? `<button type="button" class="rg-hoy${leer("dest", "") === C.hoy() ? " visto" : ""}" data-rg="hoy"><span><img src="${esc(img(d[0].img))}" alt=""></span>${t.hoy}</button>` : "")
      + (recompensas() && C.cuentas ? `<button type="button" class="cta-top rg-top" data-rg="abre">${ic(on("monedas") ? "coin" : "gift", 18)}${REC && REC.monedas ? t.monedas(num(saldo())) : t.tit}</button>` : "");
  }
  function envioClaro(){
    const e = C.envio(), ya = document.getElementById("rgEnvio"); if (ya) ya.remove();
    if (!on("envio_claro") || !e) return;
    const t = T(), L = [e.gratisMonto ? t.gratisM(C.dinero(e.gratisMonto)) : e.gratisPiezas ? t.gratisP(e.gratisPiezas) : e.dist ? t.envioMarca : "", e.recoger ? t.recoge : ""].filter(Boolean), d = document.createElement("div");
    d.id = "rgEnvio"; d.className = "rg-envio"; d.innerHTML = `<div class="wrap"><span class="rg-ico">${ic("truck", 26)}</span><div><b>${e.dist ? t.envioDesde(C.dinero(e.costo)) : t.envio(C.dinero(e.costo))}</b>${L.length ? "<br>" + esc(L.join(". ")) : ""}</div></div>`;
    document.querySelector("header.hero").after(d); const g = document.getElementById("envioGratisMeta"); if (g) g.hidden = true;
  }
  function algoMas(){
    const el = document.getElementById("algoMas"); if (!el) return;
    const L = on("algo_mas") ? C.sugeridos((RG.algo || {}).ids || []) : [];
    el.hidden = !L.length; if (!L.length) { el.innerHTML = ""; return; }
    el.innerHTML = `<div class="rg-mas"><b>${T().mas}</b><ul>${L.map(p => `<li><div>${p.foto ? `<img src="${esc(p.foto)}" alt="">` : ""}<span><b>${esc(C.nombre(p))}</b><br>${esc(C.precio(p))}</span></div><button type="button" data-rg-add="${esc(p.id)}" aria-label="${T().agregar}: ${esc(C.nombre(p))}">${T().agregar}</button></li>`).join("")}</ul></div>`;
  }

  /* ---------- Destacados ---------- */
  function destacados(){
    const L = destHoy(); if (!L.length || document.querySelector(".rg-dest")) return;
    poner("dest", C.hoy()); let i = 0; const antes = document.activeElement, d = document.createElement("div"); d.className = "rg-dest"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", T().hoyEn(C.tienda));
    const cerrar = () => { d.remove(); removeEventListener("keydown", tecla); document.body.style.overflow = ""; cabecera(); if (antes && antes.focus) antes.focus(); };
    const ir = n => { if (n >= L.length) return cerrar(); i = Math.max(0, n); pinta(); };
    const tecla = e => { if (e.key === "Escape") cerrar(); else if (e.key === "ArrowRight") ir(i + 1); else if (e.key === "ArrowLeft") ir(i - 1); };
    const pinta = () => { const x = L[i], t = T(), bot = x.accion && x.accion !== "nada" ? x.boton || ({ producto: t.agregar, invita: t.invita, recompensas: t.tit, cupon: t.usar })[x.accion] : "";
      d.innerHTML = `<div class="rg-marco"><img class="rg-foto" src="${esc(img(x.img))}" alt=""><button type="button" class="rg-lado a" data-d="a" aria-label="${t.ant}"></button><button type="button" class="rg-lado s" data-d="s" aria-label="${t.sig}"></button>
        <div class="rg-arr">${L.length > 1 ? `<div class="rg-bars" aria-hidden="true">${L.map((_, k) => `<i${k <= i ? ' class="si"' : ""}></i>`).join("")}</div>` : ""}<div class="rg-fila"><span>${esc(t.hoyEn(C.tienda))}</span><button type="button" class="rg-x" data-d="x" aria-label="${t.cerrar}">${ic("x")}</button></div></div>
        <div class="rg-baja">${x.titulo ? `<h2>${esc(x.titulo)}</h2>` : ""}${x.texto ? `<p>${esc(x.texto)}</p>` : ""}${bot ? `<button type="button" class="btn pri" data-d="va">${esc(bot)}</button>` : ""}<button type="button" class="rg-txt" data-d="x">${t.verMenu}</button></div></div>`;
      const s = new Image(); if (L[i + 1]) s.src = img(L[i + 1].img); };
    d.onclick = e => { const b = e.target.closest("[data-d]"); if (!b) return; const k = b.dataset.d, x = L[i];
      if (k === "a") return ir(i - 1); if (k === "s") return ir(i + 1); cerrar(); if (k !== "va") return;
      if (x.accion === "producto") C.agregar(x.ref); else if (x.accion === "invita") abrir("invita"); else if (x.accion === "recompensas") abrir("camino"); else if (x.accion === "cupon") C.cupon(x.ref); };
    pinta(); document.body.appendChild(d); document.body.style.overflow = "hidden"; addEventListener("keydown", tecla); d.querySelector(".rg-x").focus();
  }

  /* ---------- Mis recompensas ---------- */
  function cargar(){
    const tok = C.token(); if (!tok || !recompensas()) { REC = null; cabecera(); return Promise.resolve(null); }
    return C.rpc("mis_recompensas", { p_token: tok, p_slug: C.slug }).then(r => { REC = r || null; fallo = false; cabecera(); C.cambio(REC); pinta(); return REC; }).catch(() => { fallo = true; pinta(); return null; });
  }
  let velo = null;
  function abrir(p){
    if (!recompensas() || !C.cuentas) return;
    pest = p === "invita" && on("recomienda") ? "invita" : p === "premios" ? "premios" : on("monedas") ? "camino" : on("recomienda") ? "invita" : "premios";
    if (!velo) { velo = document.createElement("div"); velo.className = "ubi-velo rg-velo"; velo.setAttribute("role", "dialog"); velo.setAttribute("aria-modal", "true"); velo.setAttribute("aria-labelledby", "rgTit"); velo.innerHTML = '<div class="ubi-hoja rg-hoja"></div>'; document.body.appendChild(velo); velo.addEventListener("click", clic); }
    vio = false; velo.classList.add("ver"); document.body.style.overflow = "hidden"; pinta(true); cargar();
    setTimeout(() => velo.querySelector(".rg-x")?.focus(), 60);
  }
  function cerrar(){ if (!velo) return; velo.classList.remove("ver"); if (!document.querySelector(".hoja.ver,.ubi-velo.ver")) document.body.style.overflow = ""; }
  function avance(L){   // de 0 a 100 sobre el dibujo
    const m = saldo(); let c0 = 0, f0 = 0;
    for (const x of L) { if (m < x.p.costo) return (f0 + (x.e.f - f0) * (m - c0) / (x.p.costo - c0)) * 100; c0 = x.p.costo; f0 = x.e.f; }
    return 100;
  }
  function camino(){
    const t = T(), P = premios(), m = saldo(), n = Math.min(4, P.length); if (!n) return "";
    const el = P.length <= 4 ? P : [P[0], P[Math.round((P.length - 1) / 3)], P[Math.round((P.length - 1) * 2 / 3)], P[P.length - 1]], L = el.map((p, i) => ({ p, e: EST[CUALES[n][i]] }));
    const f = Math.max(1, avance(L)).toFixed(2), sig = L.find(x => m < x.p.costo);
    return `<div class="rg-cam"><div class="rg-esc" style="--f:${f}"><svg width="358" height="462" viewBox="0 0 358 462" aria-hidden="true"><path d="M0 330 Q90 290 180 330 T358 320 V462 H0z" fill="#d5e3bd"/><path d="${D}" fill="none" stroke="#fffaf2" stroke-width="26" stroke-linecap="round"/><path d="${D}" fill="none" stroke="#d9c9ae" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round"/><path class="rg-linea" d="${D}" pathLength="100" fill="none" stroke="var(--top)" stroke-width="12" stroke-linecap="round" stroke-dasharray="100 100"/></svg>
      ${L.map(({ p, e }) => { const r = e.r || 28, ya = m >= p.costo && quedan(p) !== 0; return `<button type="button" class="rg-est${ya ? " ya" : ""}${sig && sig.p === p ? " sig" : ""}" data-rg-premio="${esc(p.id)}" aria-label="${esc(nomP(p))}" style="left:${e.x - r}px;top:${e.y - r}px;width:${2 * r}px;height:${2 * r}px">${dibujoP(p)}</button><div class="rg-let" style="left:${e.lx}px;top:${e.ly}px;width:${e.w}px;text-align:${e.al}"><b>${esc(nomP(p))}</b><span>${quedan(p) === 0 ? t.agotado : ya ? t.tuyo : t.monedas(num(p.costo))}</span></div>`; }).join("")}
      <div class="rg-yo"><div>${C.comida ? VASO : BOLSA}</div></div></div></div>`;
  }
  function pinta(primera){
    if (!velo || !velo.classList.contains("ver")) return;
    const t = T(), H = velo.firstElementChild, y = H.scrollTop, cab = `<header><h3 id="rgTit">${t.tit}</h3><button type="button" class="rg-x" data-rg="cierra" aria-label="${t.cerrar}">${ic("x")}</button></header>`;
    if (!C.token()) { H.innerHTML = cab + (on("monedas") && MON().camino !== false ? camino() : "") + `<div class="rg-caja"><b>${t.entra}</b><p style="margin:4px 0 0">${t.entraTxt}</p></div><button type="button" class="btn pri" data-rg="entrar">${t.entrar}</button><button type="button" class="btn sec" data-rg="crear">${t.crear}</button>`; return; }
    if (!REC) { H.innerHTML = cab + `<p role="status">${fallo ? t.error : t.carga}</p>` + (fallo ? `<button type="button" class="btn sec" data-rg="otra-vez">${t.reintentar}</button>` : ""); return; }
    const M = on("monedas") && REC.monedas, tabs = [M && ["camino", MON().camino !== false && premios().length ? t.camino : t.lista], ["premios", t.mios], REC.recomienda && ["invita", t.invita]].filter(Boolean);
    if (!tabs.some(x => x[0] === pest)) pest = tabs[0][0];
    const val = Math.floor(saldo() / valen()), desc = M && MON().descuento !== false;
    const arriba = M ? `<div class="rg-saldo"><span class="rg-ico">${ic("coin", 44)}</span><div><b>${t.monedas(num(saldo()))}</b>${desc && val > 0 ? t.valen(C.dinero(val)) : ""}</div>${desc && saldo() >= (+MON().minimo || 100) ? `<button type="button" class="btn" data-rg="usar">${t.usar}</button>` : ""}</div>` : "";
    const cuerpo = pest === "camino" ? vistaCamino(t) : pest === "premios" ? vistaMios(t) : vistaInvita(t);
    H.innerHTML = cab + arriba + (tabs.length > 1 ? `<div class="rg-tabs" role="tablist">${tabs.map(([k, n]) => `<button type="button" role="tab" aria-selected="${k === pest}" data-rg-tab="${k}">${n}</button>`).join("")}</div>` : "") + `<div style="display:grid;gap:12px">${cuerpo}</div>` + tarjetaPantalla();
    H.scrollTop = primera ? 0 : y;
    if (M && !vio) { vio = true; const P = premios().filter(p => saldo() >= p.costo && quedan(p) !== 0), mejor = P[P.length - 1], ya = leer("meta", 0); if (mejor && mejor.costo > ya) { poner("meta", mejor.costo); setTimeout(() => { if (velo.classList.contains("ver")) gana(mejor); }, MON().camino !== false ? 2600 : 300); } else if (!mejor && ya) poner("meta", 0); }
  }
  function vistaCamino(t){
    const P = premios(), m = saldo(), sig = P.find(p => m < p.costo && quedan(p) !== 0), dib = MON().camino !== false && P.length;
    return (dib ? camino() : "") + `<div class="rg-caja rg-falta"><div>${P.length ? `<b>${sig ? esc(t.faltan(num(sig.costo - m), nomP(sig))) : t.todo}</b>` : ""}${t.ganas(+MON().por_peso || 1)}${m && REC.monedas.vence ? `<br>${esc(t.vence(fecha(REC.monedas.vence)))}` : ""}</div>${dib ? `<button type="button" data-rg="repite" aria-label="${t.otra}">${ic("play")}</button>` : ""}</div>`
      + `<ul class="rg-pre">${P.map(p => { const q = quedan(p), a = m >= p.costo; return `<li><span class="rg-mini">${dibujoP(p)}</span><div><b>${esc(nomP(p))}</b><small>${q === 0 ? t.agotado : t.monedas(num(p.costo))}</small>${a || q === 0 ? "" : `<div class="rg-barra"><i style="width:${Math.round(m / p.costo * 100)}%"></i></div>`}</div>${a && q !== 0 ? `<button type="button" class="btn pri" data-rg-premio="${esc(p.id)}">${t.canjear}</button>` : ""}</li>`; }).join("")}</ul>`;
  }
  const mios = () => REC ? [...(REC.regalos || []).map(x => ({ k: "regalo", codigo: x.codigo, n: x.descripcion, h: x.vence, x })), ...(REC.codigos || []).map(x => ({ k: "codigo", codigo: x.codigo, n: C.textoCodigo(x), h: x.hasta, x }))] : [];
  const vistaMios = t => { const L = mios(); return L.length ? `<p>${t.muestra}</p><ul class="rg-pre">${L.map(u => `<li><span class="rg-mini">${ic("gift", 26)}</span><div><b>${esc(u.n)}</b><span class="rg-cod">${esc(u.codigo)}</span><br><small>${u.h ? esc(t.hasta(fecha(u.h))) : ""}</small></div><button type="button" class="btn pri" data-rg-usa="${esc(u.k + ":" + u.codigo)}" aria-label="${t.enPedido}: ${esc(u.n)}">${t.usar}</button></li>`).join("")}</ul>` : `<div class="rg-caja">${t.sinPremios}</div>`; };
  const bonito = c => c.length > 4 ? c.slice(0, -4) + "-" + c.slice(-4) : c;
  const paraAmigo = () => { const r = RG.recomienda || {}, v = r.amigo == null ? 10 : +r.amigo, en = C.lang() === "en"; return r.amigo_tipo === "envio" ? (en ? "free delivery" : "envío gratis") : !(v > 0) ? "" : r.amigo_tipo === "pct" ? `${v}%${en ? " off" : " de descuento"}` : C.dinero(v) + (en ? " off" : " de descuento"); };
  const linkAmigo = () => location.origin + "/" + C.slug + "?cupon=" + REC.recomienda.codigo;
  function vistaInvita(t){
    const r = REC.recomienda, cfg = RG.recomienda || {}, q = cfg.pid && ["2x1", "precio"].includes(cfg.tipo || "2x1") ? C.productos[cfg.pid] : null, f = img(cfg.img) || (q && q.foto) || "";
    return `<div class="rg-inv"><div><h4>${esc(t.invitaGana(r.premio))}</h4><p>${t.invitaSub}</p></div>${f ? `<img src="${esc(f)}" alt="">` : ""}</div>
      <div class="rg-caja rg-micod"><span>${t.tuCodigo}</span><strong>${esc(bonito(r.codigo || ""))}</strong><button type="button" class="btn pri" data-rg="wa">${ic("share", 20)}${t.wa}</button><button type="button" class="btn sec" data-rg="copia">${t.copiar}</button></div>
      <ol class="rg-caja rg-pasos"><li>${esc(t.p1(paraAmigo()))}</li><li>${t.p2}</li><li>${esc(t.p3(r.premio, cfg.tipo === "monedas" ? 0 : +cfg.dias || 30))}</li></ol>
      <div class="rg-pie"><b>${t.mes(r.mes || 0)}</b><span>${r.en_camino ? t.camino1(r.en_camino) + " · " : ""}${t.mas5(Math.max(0, r.tope - (r.mes || 0)))}</span></div>`;
  }
  // Pantalla de "ya te alcanza" y confirmación del canje
  function gana(p){
    const t = T(), m = saldo(), d = document.createElement("div"), P = premios(), mayor = P.find(x => x.costo > m); let yendo = false;
    const conf = Array.from({ length: 26 }, (_, i) => `<span class="rg-conf" aria-hidden="true" style="left:${(i * 67) % 96}%;top:${(i * 53) % 250 + 14}px;width:${8 + i % 3 * 3}px;height:${i % 2 ? 12 : 8}px;border-radius:${i % 2 ? 3 : 9}px;background:${["#b98a5e", "#1f5a57", "#e3a94d", "#d98873"][i % 4]};rotate:${i * 37}deg;animation-delay:${i % 5 * .1}s"></span>`).join("");
    d.className = "rg-gana"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", t.ganaste(nomP(p)));
    d.innerHTML = `<div>${conf}<button type="button" class="rg-x" data-g="x" aria-label="${t.cerrar}">${ic("x")}</button><div class="rg-gran">${dibujoP(p, 110)}</div><h2>${esc(t.ganaste(nomP(p)))}</h2><p>${t.tienes(num(m))}</p><div class="rg-acc"><p role="alert" id="rgErr"></p><button type="button" class="btn pri" data-g="si">${t.canjearPor(num(p.costo))}</button><button type="button" class="btn sec" data-g="x">${t.seguir}${mayor ? (C.lang() === "en" ? " for " : " para ") + esc(nomP(mayor)) : ""}</button><p style="font-size:14.5px">${t.quedan(num(m - p.costo))}</p></div></div>`;
    d.onclick = async e => { const b = e.target.closest("[data-g]"); if (!b) return;
      if (b.dataset.g === "x") return d.remove();
      if (b.dataset.g === "menu") { d.remove(); return cerrar(); }
      if (yendo) return; yendo = true; b.disabled = true; let r = null; try { r = await C.rpc("recompensa_canjear", { p_token: C.token(), p_slug: C.slug, p_premio: p.id }); } catch (x) {}
      yendo = false; b.disabled = false; if (!r || r.error) { d.querySelector("#rgErr").textContent = r ? t.errs[r.error] || t.error : t.error; return; }
      poner("meta", 0); d.querySelector("h2").textContent = t.listo; d.querySelector("h2 + p").textContent = nomP(p) + ". " + t.muestra + "."; d.querySelector(".rg-acc").innerHTML = `<div class="rg-caja"><span class="rg-cod" style="font-size:28px">${esc(r.codigo)}</span><br>${t.hasta(fecha(r.vence))}. ${t.listoTxt(num(r.saldo))}</div><button type="button" class="btn pri" data-g="menu">${t.pedir}</button>`;
      poner("meta", Math.max(0, ...premios().filter(x => x.costo <= r.saldo).map(x => +x.costo))); pest = "premios"; C.ganado(r); cargar(); };
    d.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); d.remove(); } });
    document.body.appendChild(d); d.querySelector("[data-g=si]").focus({ preventScroll: true });
  }
  function usa(v){ const k = v.split(":")[0], cod = v.slice(k.length + 1), u = mios().find(x => x.k === k && x.codigo === cod); if (!u) return; cerrar(); C.elegir(k, u.x); }
  async function clic(e){
    if (e.target === velo) return cerrar();
    const p = e.target.closest("[data-rg-premio]"), tb = e.target.closest("[data-rg-tab]"), us = e.target.closest("[data-rg-usa]"), b = e.target.closest("[data-rg]"), t = T();
    if (tb) { pest = tb.dataset.rgTab; pinta(true); return velo.querySelector(`[data-rg-tab="${pest}"]`).focus(); }
    if (us) return usa(us.dataset.rgUsa);
    if (p) { const x = premios().find(y => y.id === p.dataset.rgPremio); if (x && C.token() && REC && saldo() >= x.costo && quedan(x) !== 0) gana(x); return; }
    if (!b) return; const k = b.dataset.rg;
    if (k === "cierra") cerrar(); else if (k === "entrar" || k === "crear") { cerrar(); C.entrar(k); } else if (k === "otra-vez") cargar(); else if (k === "usar") { cerrar(); C.elegir("monedas"); }
    else if (k === "repite") { const c = velo.querySelector(".rg-cam"); c.replaceWith(c.cloneNode(true)); }
    else if (k === "wa") open("https://wa.me/?text=" + encodeURIComponent(t.msjWa(C.tienda, paraAmigo(), bonito(REC.recomienda.codigo), linkAmigo())), "_blank", "noopener");
    else if (k === "copia") { try { await navigator.clipboard.writeText(bonito(REC.recomienda.codigo)); b.textContent = t.copiado; } catch (x) {} }
  }

  /* ---------- La tienda en su pantalla ---------- */
  const enPantalla = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const pantallaVa = () => on("pantalla") && !C.vista && !enPantalla() && leer("pant", "") !== "ya" && (/iPhone|iPad|Android/i.test(navigator.userAgent) || !!INST);
  const icono = () => img((RG.pantalla || {}).icono) || "/img/icono-192.png";
  const tarjetaPantalla = () => pantallaVa() ? `<button type="button" class="rg-card" data-rg-pant><img src="${esc(icono())}" alt=""><div><b>${esc(T().pant(C.tienda))}</b><br><small>${T().pantSub}</small></div><span class="rg-ico">${ic("right")}</span></button>` : "";
  function instalable(){
    if (!on("pantalla") || C.vista) return;
    addEventListener("beforeinstallprompt", e => { e.preventDefault(); INST = e; }); addEventListener("appinstalled", () => { poner("pant", "ya"); INST = null; });
    const u = new URLSearchParams({ t: C.slug, n: C.tienda, i: icono(), c: getComputedStyle(document.documentElement).getPropertyValue("--top").trim() }), l = document.createElement("link");
    l.rel = "manifest"; l.href = "/app-tienda?" + u; document.head.appendChild(l);
    const a = document.querySelector('link[rel="apple-touch-icon"]'); if (a) a.href = icono();
    const m = document.createElement("meta"); m.name = "apple-mobile-web-app-title"; m.content = C.tienda; document.head.appendChild(m);
  }
  function pantalla(){
    if (enPantalla()) return; const t = T(), ios = /iPhone|iPad/i.test(navigator.userAgent), saf = ios && !/CriOS|FxiOS|FBAN|FBAV|Instagram/i.test(navigator.userAgent), v = document.createElement("div"); v.className = "ubi-velo ver"; v.style.zIndex = 90; v.setAttribute("role", "dialog"); v.setAttribute("aria-modal", "true"); v.setAttribute("aria-label", t.pant(C.tienda));
    const P = ios ? [...(saf ? [] : [t.pi0]), t.pi1, t.pi2, t.pi3] : INST ? [t.pa1, t.pa2] : [t.pm1, t.pm2];
    v.innerHTML = `<div class="ubi-hoja rg-hoja"><div class="rg-pant"><div><img src="${esc(icono())}" alt="">${esc(C.tienda)}</div></div><h3>${esc(t.pant(C.tienda))}</h3><p>${t.pantTxt}</p><ol class="rg-pasos">${P.map(x => `<li>${x}</li>`).join("")}</ol>${INST && !ios ? `<button type="button" class="btn pri" data-p="si">${ic("plus", 20)}${t.pa}</button>` : ""}<button type="button" class="btn sec" data-p="no">${t.ahoraNo}</button></div>`;
    v.onclick = async e => { const b = e.target.closest("[data-p]"); if (e.target !== v && !b) return; if (b && b.dataset.p === "si" && INST) { INST.prompt(); const r = await INST.userChoice.catch(() => null); if (r && r.outcome === "accepted") { poner("pant", "ya"); C.aviso(t.yaPant); } INST = null; } v.remove(); pinta(); };
    document.body.appendChild(v); v.querySelector(".btn").focus();
  }

  function iniciar(ctx){
    C = ctx; esc = API.esc; RG = C.cfg || {};
    const s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s);
    document.addEventListener("click", e => { const a = e.target.closest("[data-rg-add]"), h = e.target.closest("[data-rg]"); if (a) return C.agregar(a.dataset.rgAdd); if (e.target.closest("[data-rg-pant]")) return pantalla();
      if (h && h.dataset.rg === "hoy") destacados(); else if (h && h.dataset.rg === "abre") abrir(h.dataset.rgIr); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !document.querySelector(".rg-gana,.rg-dest")) cerrar(); });
    instalable(); textos(); cargar();
    if (C.vista) return;
    const q = new URLSearchParams(location.search);
    if (q.has("recompensas")) return abrir(q.get("recompensas")); if (q.has("pantalla") && on("pantalla")) return pantalla();
    const cu = (RG.destacados || {}).cuando || "dia";
    if (!q.has("p") && !q.has("cupon") && C.abierta() && cu !== "toca" && (cu === "siempre" || leer("dest", "") !== C.hoy())) destacados();
  }
  const textos = () => { cabecera(); envioClaro(); algoMas(); };
  return { iniciar, textos, algoMas, cargar, abrir, saldo, rec: () => REC, tarjetaPantalla, pantallaVa };
})();
