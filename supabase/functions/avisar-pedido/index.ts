// Avisos de pedidos (notificaciones push) aunque el panel esté cerrado.
// La llama:
//  * la base de datos (migración 22) cuando llega un pedido, un mensaje del cliente o un comprobante de pago
//    y (migración 32) cuando la tienda cambia el estado de un pedido → aviso al CLIENTE que lo activó en su seguimiento;
//    → trae el encabezado x-aviso-secreto, que solo conocen la base y esta función;
//  * el panel, con la sesión del usuario: { tipo: "clave" } para la llave pública y { tipo: "prueba", tienda_id } para un aviso de prueba.
// Las llaves de los avisos (VAPID) se crean solas la primera vez y se guardan en public.push_config (nadie las ve desde el sitio).
// Publicar con "Verify JWT" apagado (la función revisa la sesión o el secreto por su cuenta).
import { createClient } from "npm:@supabase/supabase-js@2";
import * as webpush from "jsr:@negrel/webpush@0.5.0";

const SITIO = "https://menuqr-mx.netlify.app";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...cors, "Content-Type": "application/json" } });

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type Config = { secreto: string; vapid: webpush.ExportedVapidKeys | null; clave_publica: string | null };
let servidor: webpush.ApplicationServer | null = null;
let clavePublica = "";

async function config(): Promise<Config> {
  const { data, error } = await admin.from("push_config").select("secreto, vapid, clave_publica").eq("id", true).maybeSingle();
  if (error || !data) throw new Error("Falta correr la migración 22 en Supabase");
  return data as Config;
}

// Llaves de los avisos: se crean una sola vez y se reutilizan siempre.
async function llaves(c: Config) {
  if (servidor) return;
  let exportadas = c.vapid;
  if (!exportadas) {
    const nuevas = await webpush.generateVapidKeys({ extractable: true });
    const exp = await webpush.exportVapidKeys(nuevas);
    const pub = await webpush.exportApplicationServerKey(nuevas);
    // Solo se guarda si nadie más las creó al mismo tiempo
    await admin.from("push_config").update({ vapid: exp, clave_publica: pub, actualizado: new Date().toISOString() }).eq("id", true).is("vapid", null);
    exportadas = (await config()).vapid!;
  }
  const keys = await webpush.importVapidKeys(exportadas, { extractable: false });
  clavePublica = await webpush.exportApplicationServerKey(keys);
  servidor = await webpush.ApplicationServer.new({ contactInformation: SITIO, vapidKeys: keys });
}

function iguales(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const dinero = (n: unknown) => n == null ? "" : "$" + Number(n).toLocaleString("es-MX", { maximumFractionDigits: 2 });
const MODO: Record<string, string> = { domicilio: "🛵 A domicilio", recoger: "🛍️ Para recoger", mesa: "🍽️ Mesa" };

type Aviso = { titulo: string; texto: string; url: string; tag: string; tipo: string };

async function armarAviso(tipo: string, tiendaId: string, pedidoId: number | null): Promise<Aviso | null> {
  const { data: t } = await admin.from("tiendas").select("nombre").eq("id", tiendaId).maybeSingle();
  if (!t) return null;
  const url = `/panel.html?tienda=${tiendaId}` + (pedidoId ? `&ped=${pedidoId}` : "&tab=pedidos");
  if (tipo === "prueba") {
    return { tipo, titulo: "🔔 ¡Listo! Así te avisaremos", texto: `Cuando llegue un pedido a ${t.nombre} verás un aviso como este, aunque el panel esté cerrado.`, url, tag: "prueba-" + tiendaId };
  }
  const { data: p } = await admin.from("pedidos")
    .select("id, tienda_id, modo, mesa, total, cliente_nombre, piezas, creado")
    .eq("id", pedidoId).maybeSingle();
  if (!p || p.tienda_id !== tiendaId) return null;
  const quien = p.cliente_nombre || "Un cliente";
  if (tipo === "pedido") {
    // Evita avisos repetidos de pedidos viejos
    if (Date.now() - new Date(p.creado).getTime() > 15 * 60 * 1000) return null;
    const modo = p.modo === "mesa" && p.mesa ? `🍽️ Mesa ${p.mesa}` : MODO[p.modo] || "";
    return { tipo, titulo: `🛒 Pedido nuevo · ${t.nombre}`, texto: [quien, modo, dinero(p.total)].filter(Boolean).join(" · "), url, tag: `pedido-${p.id}` };
  }
  if (tipo === "mensaje") {
    const { data: m } = await admin.from("pedido_mensajes").select("texto").eq("pedido_id", p.id).eq("de", "cliente")
      .order("creado", { ascending: false }).limit(1).maybeSingle();
    const txt = String(m?.texto || "").slice(0, 140);
    return { tipo, titulo: `💬 ${quien} te escribió · pedido ${p.id}`, texto: txt || "Ábrelo en tu panel → Pedidos", url, tag: `mensaje-${p.id}` };
  }
  if (tipo === "pago") {
    return { tipo, titulo: `💳 Comprobante de pago · pedido ${p.id}`, texto: `${quien} mandó su comprobante${p.total != null ? " de " + dinero(p.total) : ""}. Revísalo en Pedidos.`, url, tag: `pago-${p.id}` };
  }
  return null;
}

// ---------- Aviso al cliente: su pedido cambió de estado ----------
const ESTADOS: Record<string, [string, string, string]> = {
  aceptado: ["👍", "Pedido aceptado", "¡Ya lo tienen! En breve empiezan a prepararlo."],
  preparando: ["👩‍🍳", "En preparación", "Están preparando tu pedido."],
  listo: ["✅", "¡Tu pedido está listo!", "Ya puedes pasar por él."],
  en_camino: ["🛵", "Tu pedido va en camino", "Prepárate para recibirlo."],
  en_puerta: ["🚪", "Estamos en tu puerta", "Sal a recibir tu pedido."],
  entregado: ["🎉", "Pedido entregado", "¡Que lo disfrutes!"],
  cancelado: ["✖️", "Pedido cancelado", "Si tienes dudas, escríbele a la tienda."],
};
async function avisoCliente(tiendaId: string, pedidoId: number): Promise<Aviso | null> {
  const [{ data: p }, { data: t }] = await Promise.all([
    admin.from("pedidos").select("id, tienda_id, estado, modo, codigo").eq("id", pedidoId).maybeSingle(),
    admin.from("tiendas").select("nombre, pedido_config").eq("id", tiendaId).maybeSingle(),
  ]);
  if (!p || !t || p.tienda_id !== tiendaId || !p.codigo) return null;
  const cfg = (t.pedido_config || {}) as Record<string, any>;
  const propio = cfg.estados?.[p.estado] || {};
  const extra = String(p.estado).startsWith("x_") ? (Array.isArray(cfg.extras) ? cfg.extras.find((x: any) => x.id === p.estado) : null) : null;
  const base = ESTADOS[p.estado] || (extra ? [extra.emoji || "📌", extra.nombre || "Tu pedido avanzó", "Tu pedido va avanzando."] : ["📌", "Tu pedido avanzó", "Toca para ver cómo va."]);
  const nombre = String(propio.nombre || "").trim() || (p.estado === "listo" && p.modo === "domicilio" ? "Tu pedido está listo" : p.estado === "entregado" && p.modo === "mesa" ? "Servido" : base[1]);
  const texto = String(propio.texto || "").trim() || (p.estado === "listo" && p.modo === "mesa" ? "En un momento te lo llevan." : base[2]);
  return { tipo: "estado", titulo: `${base[0]} ${nombre} · pedido #${p.id}`, texto: `${t.nombre}: ${texto}`.slice(0, 180), url: `/pedido?c=${p.codigo}`, tag: `cliente-${p.id}` };
}
async function enviarCliente(pedidoId: number, aviso: Aviso) {
  const { data: subs } = await admin.from("push_clientes").select("id, endpoint, p256dh, auth").eq("pedido_id", pedidoId);
  const cuerpo = JSON.stringify(aviso), borrar: number[] = [];
  let enviados = 0;
  await Promise.all((subs || []).map(async (s) => {
    try {
      await servidor!.subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } })
        .pushTextMessage(cuerpo, { urgency: webpush.Urgency.High, ttl: 60 * 60 * 3 });
      enviados++;
    } catch (e) {
      const st = e instanceof webpush.PushMessageError ? e.response.status : 0;
      if (st === 404 || st === 410) borrar.push(s.id); else console.error("aviso cliente fallido", st, String(e));
    }
  }));
  if (borrar.length) await admin.from("push_clientes").delete().in("id", borrar);
  return { enviados, quitados: borrar.length };
}

type Sus = { id: number; user_id: string; endpoint: string; p256dh: string; auth: string };

// ¿Esta persona todavía puede ver los pedidos de la tienda?
async function conPermiso(tiendaId: string, subs: Sus[]) {
  const ids = [...new Set(subs.map((s) => s.user_id))];
  if (!ids.length) return [];
  const [{ data: m }, { data: sup }] = await Promise.all([
    admin.from("miembros").select("user_id, rol, permisos").eq("tienda_id", tiendaId).in("user_id", ids),
    admin.from("superadmins").select("user_id").in("user_id", ids),
  ]);
  const ok = new Set<string>((sup || []).map((x) => x.user_id));
  for (const x of m || []) if (x.rol === "dueno" || (Array.isArray(x.permisos) && x.permisos.includes("pedidos"))) ok.add(x.user_id);
  return subs.filter((s) => ok.has(s.user_id));
}

async function enviar(subs: Sus[], aviso: Aviso) {
  const cuerpo = JSON.stringify(aviso);
  let enviados = 0;
  const borrar: number[] = [], bien: number[] = [];
  await Promise.all(subs.map(async (s) => {
    try {
      await servidor!.subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } })
        .pushTextMessage(cuerpo, { urgency: webpush.Urgency.High, ttl: 60 * 60 * 6 });
      enviados++; bien.push(s.id);
    } catch (e) {
      // 404/410: el dispositivo ya no acepta avisos (se desinstaló, se quitó el permiso, etc.)
      const st = e instanceof webpush.PushMessageError ? e.response.status : 0;
      if (st === 404 || st === 410) borrar.push(s.id);
      else console.error("aviso fallido", st, String(e));
    }
  }));
  if (borrar.length) await admin.from("push_suscripciones").delete().in("id", borrar);
  if (bien.length) await admin.from("push_suscripciones").update({ ultimo_ok: new Date().toISOString() }).in("id", bien);
  return { enviados, quitados: borrar.length };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return responder({ error: "Método no permitido" }, 405);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return responder({ error: "Datos no válidos" }, 400); }

  let c: Config;
  try { c = await config(); await llaves(c); } catch (e) { return responder({ error: String((e as Error).message || e) }, 500); }

  const tipo = String(b.tipo || "");
  if (tipo === "clave") return responder({ clave: clavePublica });

  const tiendaId = String(b.tienda_id || "");
  if (!/^[0-9a-f-]{36}$/i.test(tiendaId)) return responder({ error: "Falta la tienda" }, 400);

  // Desde la base de datos
  const secreto = req.headers.get("x-aviso-secreto");
  if (secreto) {
    if (!iguales(secreto, c.secreto)) return responder({ error: "No autorizado" }, 401);
    if (tipo === "estado") {
      const aviso = await avisoCliente(tiendaId, Number(b.pedido_id) || 0);
      return responder(aviso ? await enviarCliente(Number(b.pedido_id), aviso) : { enviados: 0 });
    }
    if (!["pedido", "mensaje", "pago"].includes(tipo)) return responder({ error: "Tipo no válido" }, 400);
    const aviso = await armarAviso(tipo, tiendaId, Number(b.pedido_id) || null);
    if (!aviso) return responder({ enviados: 0 });
    const { data: subs } = await admin.from("push_suscripciones").select("id, user_id, endpoint, p256dh, auth").eq("tienda_id", tiendaId);
    return responder(await enviar(await conPermiso(tiendaId, subs || []), aviso));
  }

  // Aviso de prueba desde el panel: solo a los dispositivos de quien lo pide
  if (tipo !== "prueba") return responder({ error: "No autorizado" }, 401);
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: quien } = token ? await admin.auth.getUser(token) : { data: null };
  if (!quien?.user) return responder({ error: "Vuelve a iniciar sesión" }, 401);
  const { data: subs } = await admin.from("push_suscripciones").select("id, user_id, endpoint, p256dh, auth")
    .eq("tienda_id", tiendaId).eq("user_id", quien.user.id);
  const mios = await conPermiso(tiendaId, subs || []);
  if (!mios.length) return responder({ error: "Este dispositivo no tiene avisos activos", enviados: 0 }, 400);
  const aviso = await armarAviso("prueba", tiendaId, null);
  if (!aviso) return responder({ error: "La tienda no existe" }, 400);
  return responder(await enviar(mios, aviso));
});
