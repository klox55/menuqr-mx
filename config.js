/* Configuración de la plataforma. Copia estos dos valores de:
   Supabase → Project Settings → API (o "Connect") → Project URL y anon/publishable key.
   La clave "anon" es pública por diseño: los permisos reales los pone la base de datos (RLS).
   NUNCA pongas aquí la clave service_role. */
window.PLATAFORMA = {
  supabaseUrl: "https://rikegvkuwhxeomkusxgk.supabase.co",
  supabaseKey: "sb_publishable_MQe_eHXBf783VsozH6rSgA_cAo5RjHs",
  // Respaldo por si la base no responde la tienda de inicio (normalmente vacío).
  tiendaPorDefecto: ""   // ya no hace falta: la tienda de inicio se elige en el súper panel
};
