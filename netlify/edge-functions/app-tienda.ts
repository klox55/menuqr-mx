// "La tienda en su pantalla": el archivo que le dice al celular cómo guardar el menú de una tienda como si fuera una app.
// El menú lo pide con los datos de su tienda: /app-tienda?t=slug&n=nombre&i=icono&c=color
export default (req: Request) => {
  const q = new URL(req.url), p = q.searchParams;
  const slug = (p.get("t") || "").toLowerCase();
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return new Response("{}", { status: 404, headers: { "Content-Type": "application/json" } });
  const nombre = (p.get("n") || "Menú").slice(0, 60), color = /^#[0-9a-f]{3,8}$/i.test(p.get("c") || "") ? p.get("c")! : "#1f5a57";
  let icono = "";
  try { const u = new URL(p.get("i") || "", q.origin); if (u.protocol === "https:" && (u.hostname.endsWith(".supabase.co") || u.origin === q.origin)) icono = u.href; } catch (_e) { /* se usa el de Menú QR */ }
  const propio = /\/storage\/v1\/object\/public\/menu\//.test(icono);   // lo hace el panel: cuadrado de 512
  const icons = propio
    ? [{ src: icono, sizes: "512x512", type: "image/png", purpose: "any" }]
    : [{ src: "/img/icono-192.png", sizes: "192x192", type: "image/png" }, { src: "/img/icono-512.png", sizes: "512x512", type: "image/png" }];
  return new Response(JSON.stringify({
    id: "/" + slug, name: nombre, short_name: nombre.length > 14 ? nombre.slice(0, 13).trim() + "…" : nombre, lang: "es-MX",
    start_url: "/" + slug + "?o=pantalla", scope: "/" + slug, display: "standalone", theme_color: color, background_color: "#f7f1e6", icons,
  }), { headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
};

export const config = { path: "/app-tienda" };
