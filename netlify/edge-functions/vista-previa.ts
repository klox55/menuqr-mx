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
    const filas = await supabase(`/rest/v1/tiendas?slug=eq.${encodeURIComponent(slug)}&activa=eq.true&select=nombre,lema,zona,tema,preferencias&limit=1`);
    const t = filas && filas[0];
    if (!t) return;
    const nombre = texto(t.nombre) || "Menú";
    const lema = texto(t.lema), zona = t.preferencias?.ocultar_direccion ? "" : texto(t.zona);   // el dueño puede ocultar su dirección
    const desc = [lema, zona && "📍 " + zona, "Mira el menú y pide por WhatsApp."].filter(Boolean).join(" · ");
    // El logo puede ser un enlace completo o una ruta del sitio (img/logo.png); las imágenes incrustadas (data:) no sirven para la vista previa
    const l = String(t.tema?.logo || "").trim();
    const propio = !!l && !/^data:/i.test(l) && (/^https:\/\//i.test(l) || !/^[a-z]+:/i.test(l));
    const logo = propio ? new URL(l, url.origin + "/").href : url.origin + "/img/og-menuqr.jpg";
    const link = url.origin + (url.pathname === "/" ? "/" + slug : url.pathname);
    const meta = `<title>${esc(nombre)} · Menú</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(nombre)}">
<meta property="og:title" content="${esc(nombre)} · Menú">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(link)}">
<meta property="og:image" content="${esc(logo)}">
<meta property="og:image:alt" content="Logo de ${esc(nombre)}">
<meta property="og:locale" content="es_MX">
<meta name="twitter:card" content="${propio ? "summary" : "summary_large_image"}">`;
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
