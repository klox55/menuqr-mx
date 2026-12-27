// Imprime el ticket de un pedido en la terminal Mercado Pago Point (Point Smart 1 y 2) con la API de impresiones de Point:
// https://www.mercadopago.com.mx/developers/es/docs/mp-point/configure-printings
// La llama el panel con la sesión del usuario:
//  * { accion: "terminales", tienda_id, token? }  → lista las terminales de la cuenta de Mercado Pago (solo el dueño).
//      Con token: prueba un Access Token nuevo antes de guardarlo. Sin token: usa el guardado.
//  * { accion: "imprimir", tienda_id, contenido, referencia } → manda el ticket (texto con etiquetas {b} {w} {center} {br}…).
//  * { accion: "prueba", tienda_id }                → imprime un ticket de prueba (solo el dueño).
//  * { accion: "pdv", tienda_id, terminal?, token?, modo? } → cambia el modo de la terminal (solo el dueño):
//      modo "PDV" (default, integrada: imprime desde el panel) o "STANDALONE" (normal: cobra tecleando el monto).
//      Sin terminal usa la guardada.
//  * { accion: "estado", tienda_id, id }            → ¿la terminal ya tomó la impresión? (created / on_terminal / …)
//  * { accion: "cobrar", tienda_id, monto, pedido_id?, concepto? } → manda un cobro a la terminal (API Orders, type point).
//      Con pedido_id cobra ese pedido; sin él, el monto libre que escribió el dueño o el cajero.
//  * { accion: "cobro_estado", tienda_id, id }      → estado del cobro (created / at_terminal / processed / canceled …).
//      Si quedó pagado y era de un pedido, marca el pedido como pagado con tarjeta.
//  * { accion: "cobro_cancelar", tienda_id, id }    → cancela el cobro si la terminal aún no lo cobra.
// El Access Token vive en public.tienda_point (migración 36) y nunca sale de aquí.
// Publicar con "Verify JWT" apagado (la función revisa la sesión por su cuenta).
import { createClient } from "npm:@supabase/supabase-js@2";

const MP = "https://api.mercadopago.com";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...cors, "Content-Type": "application/json" } });

const URL_SB = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });

// ¿Quién llama y qué puede hacer en esta tienda?
async function rolDe(req: Request, tiendaId: string): Promise<"dueno" | "pedidos" | null> {
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt) return null;
  const { data: u } = await admin.auth.getUser(jwt);
  if (!u?.user) return null;
  // El súper admin entra a todas las tiendas como dueño (igual que es_miembro y puede en la base)
  const { data: sup } = await admin.from("superadmins").select("user_id").eq("user_id", u.user.id).maybeSingle();
  if (sup) return "dueno";
  const { data: m } = await admin.from("miembros").select("rol, permisos").eq("tienda_id", tiendaId).eq("user_id", u.user.id).maybeSingle();
  if (!m) return null;
  if (m.rol === "dueno") return "dueno";
  return Array.isArray(m.permisos) && m.permisos.includes("pedidos") ? "pedidos" : null;
}

async function mp(token: string, ruta: string, init: RequestInit = {}) {
  const r = await fetch(MP + ruta, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers || {}) },
    signal: AbortSignal.timeout(12000),
  });
  const texto = await r.text();
  let datos: any = null;
  try { datos = texto ? JSON.parse(texto) : null; } catch { datos = { message: texto }; }
  return { ok: r.ok, status: r.status, datos };
}

// Mensaje entendible para el dueño a partir del error de Mercado Pago
function errorMP(status: number, d: any) {
  const m = String(d?.message || d?.error || d?.errors?.[0]?.message || "").slice(0, 200);
  if (status === 401) return "Mercado Pago no aceptó el Access Token. Revisa que sea el de producción (empieza con APP_USR-) y que no lo hayas cambiado.";
  if (status === 403) return "Tu cuenta de Mercado Pago no tiene permiso para usar la terminal por API. " + m;
  if (status === 404) return "Mercado Pago no encontró la terminal. Elige otra en la configuración. " + m;
  return "Mercado Pago respondió: " + (m || "error " + status);
}

// La terminal acepta solo texto: se quitan emojis y caracteres raros; se respetan acentos y ñ.
const limpiar = (s: string) => s.normalize("NFC").replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "").replace(/[^\S\n]+/g, " ");
// Mercado Pago pide entre 100 y 4096 caracteres
function ajustar(contenido: string) {
  let c = limpiar(contenido).slice(0, 4096);
  while (c.length < 100) c += "{br}";
  return c.slice(0, 4096);
}
const refValida = (s: string) => s.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64) || crypto.randomUUID().replace(/-/g, "").slice(0, 32);

async function imprimir(token: string, terminal: string, contenido: string, referencia: string) {
  return await mp(token, "/terminals/v1/actions", {
    method: "POST",
    headers: { "X-Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({ type: "print", external_reference: refValida(referencia), config: { point: { terminal_id: terminal, subtype: "custom" } }, content: ajustar(contenido) }),
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return responder({ error: "Solo POST" }, 405);
  let b: any = {};
  try { b = await req.json(); } catch { return responder({ error: "Cuerpo inválido" }, 400); }
  const tiendaId = String(b.tienda_id || "");
  if (!/^[0-9a-f-]{36}$/i.test(tiendaId)) return responder({ error: "Falta la tienda" }, 400);

  const rol = await rolDe(req, tiendaId);
  if (!rol) return responder({ error: "Tu cuenta no tiene permiso de ver pedidos en esta tienda." }, 403);
  // Cobros e impresiones se pueden apagar por separado (súper panel: tiendas.funciones; dueño: preferencias.off)
  const { data: tf } = await admin.from("tiendas").select("funciones, preferencias").eq("id", tiendaId).maybeSingle();
  const apagada = (k: string) => tf?.funciones?.[k] === false || (Array.isArray(tf?.preferencias?.off) && tf.preferencias.off.includes(k));
  const offCobro = apagada("point_cobro"), offImp = apagada("point_imprimir");
  const accion = String(b.accion || "");
  // Un cobro que ya estaba en la terminal se puede seguir consultando o cancelar aunque se apague la función
  if ((accion === "cobrar" && offCobro) || (["imprimir", "prueba", "estado"].includes(accion) && offImp) || (["terminales", "pdv"].includes(accion) && offCobro && offImp))
    return responder({ error: accion === "cobrar" ? "Los cobros en la terminal están apagados para esta tienda." : offCobro && offImp ? "La terminal Mercado Pago Point está apagada para esta tienda." : "Las impresiones en la terminal están apagadas para esta tienda." }, 403);

  const { data: cfg, error: e1 } = await admin.from("tienda_point").select("access_token, terminal_id").eq("tienda_id", tiendaId).maybeSingle();
  if (e1) return responder({ error: /tienda_point/.test(e1.message) ? "Falta correr la migración 36 en Supabase." : e1.message }, 500);

  try {
    if (b.accion === "terminales") {
      if (rol !== "dueno") return responder({ error: "Solo el dueño configura la terminal." }, 403);
      const token = typeof b.token === "string" && b.token.trim() ? b.token.trim() : cfg?.access_token;
      if (!token) return responder({ error: "Primero pega tu Access Token de Mercado Pago." }, 400);
      const r = await mp(token, "/terminals/v1/list?limit=50");
      if (!r.ok) return responder({ error: errorMP(r.status, r.datos) }, 400);
      const ts = (r.datos?.data?.terminals || []).map((t: any) => ({ id: String(t.id), modo: t.operating_mode || "", tienda: t.store_id || "", caja: t.external_pos_id || "" }));
      return responder({ terminales: ts });
    }

    // Cambiar el modo de la terminal. PDV (integrada por API) es el que acepta impresiones;
    // STANDALONE (normal) deja cobrar tecleando el monto en la terminal. Solo el dueño.
    if (b.accion === "pdv") {
      if (rol !== "dueno") return responder({ error: "Solo el dueño configura la terminal." }, 403);
      const token = typeof b.token === "string" && b.token.trim() ? b.token.trim() : cfg?.access_token;
      const term = String(b.terminal || cfg?.terminal_id || "").replace(/[^A-Za-z0-9_-]/g, "");
      const modo = b.modo === "STANDALONE" ? "STANDALONE" : "PDV";
      if (!token || !term) return responder({ error: "Falta el Access Token o la terminal." }, 400);
      const r = await mp(token, "/terminals/v1/setup", { method: "PATCH", body: JSON.stringify({ terminals: [{ id: term, operating_mode: modo }] }) });
      if (!r.ok) return responder({ error: r.status === 403 ? "Mercado Pago no dejó cambiar la terminal: revisa en tu app de Mercado Pago que esté asignada a una sucursal y una caja." : r.status === 412 ? "Esa caja ya tiene otra terminal en modo PDV. Asigna esta terminal a otra caja en tu app de Mercado Pago." : errorMP(r.status, r.datos) }, 400);
      // Lo que Mercado Pago dice que quedó (para que el dueño vea si de verdad cambió)
      const quedo = (r.datos?.terminals || []).find((t: any) => String(t.id) === term)?.operating_mode || "";
      return responder({ ok: true, modo, quedo });
    }

    if (!cfg?.access_token || !cfg?.terminal_id) return responder({ error: "Falta configurar la terminal Point en Configuración → Pedidos y avisos." }, 400);

    if (b.accion === "estado") {
      const id = String(b.id || "").replace(/[^A-Za-z0-9_-]/g, "");
      if (!id) return responder({ error: "Falta la impresión" }, 400);
      const r = await mp(cfg.access_token, "/terminals/v1/actions/" + id);
      if (!r.ok) return responder({ error: errorMP(r.status, r.datos) }, 400);
      return responder({ id, status: r.datos?.status || "" });
    }

    if (b.accion === "prueba") {
      if (rol !== "dueno") return responder({ error: "Solo el dueño puede mandar la prueba." }, 403);
      const { data: t } = await admin.from("tiendas").select("nombre").eq("id", tiendaId).maybeSingle();
      const hora = new Date().toLocaleString("es-MX", { timeZone: "America/Mexico_City", dateStyle: "short", timeStyle: "short" });
      const c = `{center}{w}${t?.nombre || "Mi tienda"}{/w}{/center}{br}{center}{b}PRUEBA DE IMPRESION{/b}{/center}{br}{center}${hora}{/center}{br}--------------------------------{br}`
        + `Si lees esto, tus pedidos ya se pueden imprimir en esta terminal desde tu panel de Menu QR.{br}--------------------------------{br}{br}`;
      const r = await imprimir(cfg.access_token, cfg.terminal_id, c, "prueba-" + Date.now());
      if (!r.ok) return responder({ error: errorMP(r.status, r.datos) }, 400);
      return responder({ id: r.datos?.id, status: r.datos?.status });
    }

    // ---------- Cobros en la terminal (API Orders) ----------
    if (b.accion === "cobrar") {
      let monto = Math.round(Number(b.monto) * 100) / 100;
      const pedidoId = b.pedido_id ? Number(b.pedido_id) : null;
      if (pedidoId) {
        // El monto de un pedido sale de la base, no del navegador
        const { data: ped } = await admin.from("pedidos").select("id, tienda_id, pago_estado, total").eq("id", pedidoId).maybeSingle();
        if (!ped || ped.tienda_id !== tiendaId) return responder({ error: "No encontré ese pedido." }, 404);
        if (ped.pago_estado === "confirmado") return responder({ error: "Ese pedido ya está pagado." }, 400);
        monto = Math.round(Number(ped.total) * 100) / 100;
      }
      if (!isFinite(monto) || monto < 1 || monto > 200000) return responder({ error: "El monto debe ser entre $1 y $200,000." }, 400);
      const ref = pedidoId ? `ped-${pedidoId}-${Date.now().toString(36)}` : `libre-${Date.now().toString(36)}`;
      const concepto = limpiar(String(b.concepto || "")).slice(0, 60);
      const r = await mp(cfg.access_token, "/v1/orders", {
        method: "POST",
        headers: { "X-Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({
          type: "point", external_reference: ref, expiration_time: "PT15M",
          ...(concepto ? { description: concepto } : {}),
          transactions: { payments: [{ amount: monto.toFixed(2) }] },
          config: { point: { terminal_id: cfg.terminal_id, print_on_terminal: "seller_ticket" } },
        }),
      });
      if (!r.ok) return responder({ error: r.status === 409 ? "La terminal ya tiene otro cobro pendiente. Termínalo o cancélalo primero." : errorMP(r.status, r.datos) }, 400);
      return responder({ id: r.datos?.id, status: r.datos?.status });
    }

    if (b.accion === "cobro_estado" || b.accion === "cobro_cancelar") {
      const id = String(b.id || "").replace(/[^A-Za-z0-9_-]/g, "");
      if (!id) return responder({ error: "Falta el cobro" }, 400);
      if (b.accion === "cobro_cancelar") {
        const c = await mp(cfg.access_token, `/v1/orders/${id}/cancel`, { method: "POST", headers: { "X-Idempotency-Key": crypto.randomUUID(), "x-allow-cancelable-status": "at_terminal" } });
        if (!c.ok) return responder({ error: c.status === 409 ? "Ya no se puede cancelar: la terminal lo está cobrando. Cancélalo en la terminal." : errorMP(c.status, c.datos) }, 400);
        return responder({ id, status: c.datos?.status || "canceled" });
      }
      const r = await mp(cfg.access_token, "/v1/orders/" + id);
      if (!r.ok) return responder({ error: errorMP(r.status, r.datos) }, 400);
      const o = r.datos || {}, pago = o.transactions?.payments?.[0] || {};
      let marcado = false;
      // Pedido pagado en la terminal: se marca pagado con tarjeta (solo si el cobro es de esta terminal y de ese pedido)
      const m = /^ped-(\d+)-/.exec(String(o.external_reference || ""));
      if (o.status === "processed" && m && o.config?.point?.terminal_id === cfg.terminal_id) {
        const { data: ped } = await admin.from("pedidos").select("id, tienda_id, estado, pago_estado").eq("id", Number(m[1])).maybeSingle();
        if (ped && ped.tienda_id === tiendaId && ped.pago_estado !== "confirmado") {
          await admin.from("pedidos").update({ pago_estado: "confirmado", pago_metodo: "tarjeta", pago: "💳 Tarjeta (terminal Point)", estado: ped.estado === "nuevo" ? "aceptado" : ped.estado, actualizado: new Date().toISOString() }).eq("id", ped.id);
          marcado = true;
        }
      }
      return responder({ id, status: o.status || "", detalle: o.status_detail || "", monto: pago.amount || o.total_amount || "", metodo: pago.payment_method?.type || "", marcado });
    }

    if (b.accion === "imprimir") {
      const contenido = typeof b.contenido === "string" ? b.contenido : "";
      if (!contenido.trim()) return responder({ error: "El ticket está vacío" }, 400);
      const r = await imprimir(cfg.access_token, cfg.terminal_id, contenido, String(b.referencia || ""));
      if (!r.ok) return responder({ error: errorMP(r.status, r.datos) }, 400);
      return responder({ id: r.datos?.id, status: r.datos?.status });
    }
  } catch (e) {
    return responder({ error: e instanceof DOMException && e.name === "TimeoutError" ? "Mercado Pago tardó demasiado en contestar. Intenta otra vez." : String((e as Error)?.message || e) }, 502);
  }
  return responder({ error: "Acción desconocida" }, 400);
});
