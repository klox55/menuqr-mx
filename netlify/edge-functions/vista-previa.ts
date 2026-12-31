// Vista previa al compartir el link de un menú (WhatsApp, Facebook, Telegram…).
// Esos servicios leen la página sin ejecutar JavaScript, así que aquí ponemos el nombre,
// la descripción y el logo de cada tienda directamente en el HTML. A las personas no les cambia nada.
import type { Context } from "https://edge.netlify.com";

const SB = "https://rikegvkuwhxeomkusxgk.supabase.co";
const KEY = "sb_publishable_MQe_eHXBf783VsozH6rSgA_cAo5RjHs"; // clave pública (la misma de config.js)
const ROBOT = /bot|crawl|spider|slurp|facebookexternalhit|facebookcatalog|meta-externalagent|whatsapp|telegram|slack|discord|linkedin|pinterest|skype|embedly|preview|vkshare|quora|applebot|google-inspectiontool|iframely|snapchat|viber|line\//i;
const PAGINAS = new Set(["unete", "registro", "panel", "admin", "tarjeta", "aviso", "index", "pedido"]);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const texto = (v: unknown) => (typeof v === "string" ? v : v && typeof v === "object" ? String((v as Record<string, unknown>).es || "") : "").trim();

async function supabase(ruta: string, cuerpo?: unknown) {
  const r = await fetch(SB + ruta, {
    method: cuerpo ? "POST" : "GET",
    headers: { apikey: KEY, "Content-Type": "application/json" },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    signal: AbortSignal.timeout(2500),
  });
  if (!r.ok) throw new Error("supabase " + r.status);
  return r.json();
}

export default async (req: Request, context: Context) => {
  if (!ROBOT.test(req.headers.get("user-agent") || "")) return; // personas: la página normal
  const url = new URL(req.url);
  const seg = url.pathname.split("/").filter(Boolean)[0] || "";
  let slug = (url.searchParams.get("t") || "").toLowerCase();
  if (!slug && seg) {
    if (PAGINAS.has(seg) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(seg)) return;
    slug = seg;
  }
  try {
    if (!slug) slug = (await supabase("/rest/v1/rpc/tienda_inicio", {})) || "";
    if (!slug) return;
    // tienda_vista_previa (migración 25) ya quita la zona si el dueño ocultó su dirección
    const t = await supabase("/rest/v1/rpc/tienda_vista_previa", { p_slug: slug });
    if (!t) return;
    const nombre = texto(t.nombre) || "Menú";
    const lema = texto(t.lema), zona = texto(t.zona);
    const desc = [lema, zona && "📍 " + zona, "Mira el menú y pide por WhatsApp."].filter(Boolean).join(" · ");
    // El logo puede ser un enlace completo o una ruta del sitio (img/logo.png); las imágenes incrustadas (data:) no sirven para la vista previa
    const l = String(t.tema?.logo || "").trim();
    const propio = !!l && !/^data:/i.test(l) && (/^https:\/\//i.test(l) || !/^[a-z]+:/i.test(l));
    const logo = propio ? new URL(l, url.origin + "/").href : url.origin + "/img/og-menuqr.jpg";
    // Link de un solo producto (?p=…, migración 41): su foto, su nombre y su precio. Sin la migración o apagado, sale la vista de la tienda
    const pid = url.searchParams.get("p") || "";
    let prod: Record<string, unknown> | null = null;
    if (/^[0-9a-f-]{36}$/i.test(pid)) try { prod = await supabase("/rest/v1/rpc/producto_vista_previa", { p_slug: slug, p_id: pid }); } catch (_e) { /* vista de la tienda */ }
    const pNom = prod ? texto(prod.nombre) : "", pFoto = prod ? String(prod.foto || "").trim() : "";
    const pPre = prod && prod.precio != null ? (prod.desde ? "Desde $" : "$") + Number(prod.precio).toLocaleString("es-MX") : "";
    const conFoto = !!pFoto && !/^data:/i.test(pFoto) && (/^https:\/\//i.test(pFoto) || !/^[a-z]+:/i.test(pFoto));
    const titulo = pNom ? [pNom, pPre].filter(Boolean).join(" · ") : nombre + " · Menú";
    const sobre = pNom ? [texto(prod!.desc), "Pídelo en " + nombre].filter(Boolean).join(" · ") : desc;
    const imagen = pNom && conFoto ? new URL(pFoto, url.origin + "/").href : logo;
    const link = url.origin + (url.pathname === "/" ? "/" + slug : url.pathname) + (pNom ? "?p=" + pid : "");
    const meta = `<title>${esc(titulo)}</title>
<meta name="description" content="${esc(sobre)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(nombre)}">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(sobre)}">
<meta property="og:url" content="${esc(link)}">
<meta property="og:image" content="${esc(imagen)}">
<meta property="og:image:alt" content="${pNom && conFoto ? esc(pNom) : "Logo de " + esc(nombre)}">
<meta property="og:locale" content="es_MX">
<meta name="twitter:card" content="${propio && !(pNom && conFoto) ? "summary" : "summary_large_image"}">`;
    const res = await context.next();
    if (!(res.headers.get("content-type") || "").includes("text/html")) return res;
    let html = await res.text();
    html = html
      .replace(/<title>[^<]*<\/title>\s*/i, "")
      .replace(/<meta (?:name|property)="(?:description|og:[^"]+|twitter:[^"]+)"[^>]*>\s*/gi, "")
      .replace(/<\/head>/i, meta + "\n</head>");
    const h = new Headers(res.headers); h.delete("content-length");
    return new Response(html, { status: res.status, headers: h });
  } catch (_e) {
    return; // si Supabase no responde, se sirve la página normal
  }
};

export const config = {
  path: ["/", "/*"],
  excludedPath: ["/*.html", "/*.js", "/*.css", "/*.png", "/*.jpg", "/*.jpeg", "/*.svg", "/*.ico", "/*.mp4", "/*.webmanifest", "/*.json", "/*.sql", "/*.ts", "/*.md", "/*.txt", "/*.xml", "/vendor/*", "/img/*", "/supabase/*", "/netlify/*"],
};
