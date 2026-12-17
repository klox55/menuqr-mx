/* "Mis pedidos": una sola lista con los pedidos de este teléfono y los de la cuenta del cliente.
   La usan el menú (index.html) y la página de seguimiento (pedido.html). Necesita api.js. */
window.MisPedidos = (() => {
  const K = "menuqr-pedidos", MAX = 20;
  const leer = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const codigoOk = c => /^[A-Za-z0-9]{16,32}$/.test(c || "");
  const FIN = ["entregado", "cancelado"];

  // Pedidos guardados en este teléfono: [{ c, slug, tienda, total, fecha, id? }]
  const locales = () => leer(K, []).filter(x => x && codigoOk(x.c));
  // Guarda (o actualiza) un pedido en este teléfono, el más nuevo primero
  function guardar(x){
    if (!x || !codigoOk(x.c)) return;
    const L = locales(), viejo = L.find(p => p.c === x.c) || {};
    const nuevo = Object.assign({}, viejo, x, { fecha: viejo.fecha || x.fecha || Date.now() });
    escribir(K, [nuevo, ...L.filter(p => p.c !== x.c)].sort((a, b) => (b.fecha || 0) - (a.fecha || 0)).slice(0, MAX));
  }
  const cuenta = () => { const c = leer("menuqr-cuenta", null); return c && c.token ? c : null; };

  // ¿Sigue en curso? Sin estado conocido: en curso si es de las últimas 24 h
  const enCurso = p => p.estado ? !FIN.includes(p.estado) && Date.now() - p.fecha < 3 * 864e5 : Date.now() - p.fecha < 864e5;

  /* Junta los pedidos de la cuenta y los de este teléfono (sin repetir) y les pone su estado.
     Regresa { lista, deCuenta (true si la cuenta respondió), sesionVencida } */
  async function cargar(token){
    const L = locales(), porCod = new Map();
    L.forEach(x => porCod.set(x.c, { c: x.c, id: x.id || null, slug: x.slug, tienda: x.tienda || "", total: x.total, fecha: x.fecha || 0, estado: null, local: true }));
    let deCuenta = false, sesionVencida = false;
    const cods = L.map(x => x.c).slice(0, 20);
    // Los pedidos de este teléfono que no tienen dueño (hechos sin cuenta, o antes de crear un PIN nuevo) pasan a la cuenta
    if (token && cods.length) await API.rpc("cuenta_vincular", { p_token: token, p_codigos: cods }).catch(() => {});
    const tareas = [];
    if (token) tareas.push(API.rpc("cuenta_pedidos", { p_token: token }).then(r => {
      if (r == null) { sesionVencida = true; return; }
      deCuenta = true;
      r.forEach(p => {
        const a = porCod.get(p.codigo) || { local: false };
        porCod.set(p.codigo, Object.assign(a, { c: p.codigo, id: p.numero ?? p.id, slug: p.slug, tienda: p.tienda, total: p.total, fecha: new Date(p.creado).getTime(), estado: p.estado, cuenta: true }));
      });
    }).catch(() => {}));
    if (cods.length) tareas.push(API.rpc("pedidos_estado", { p_codigos: cods }).then(r => {
      (r || []).forEach(p => {
        const a = porCod.get(p.codigo); if (!a) return;
        Object.assign(a, { id: p.numero ?? p.id, slug: p.slug, tienda: p.tienda, total: p.total, fecha: new Date(p.creado).getTime(), estado: p.estado });
        guardar({ c: p.codigo, id: p.numero ?? p.id, slug: p.slug, tienda: p.tienda, total: p.total, estado: p.estado });   // número y estado para el botón flotante
      });
    }).catch(() => {}));   // sin la migración 23 la lista sale igual, solo sin el estado
    await Promise.all(tareas);
    const lista = [...porCod.values()].sort((a, b) => (enCurso(b) - enCurso(a)) || (b.fecha - a.fecha));
    return { lista, deCuenta, sesionVencida };
  }
  return { locales, guardar, cargar, enCurso, cuenta, codigoOk };
})();
