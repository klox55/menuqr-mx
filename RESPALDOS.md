# Respaldos

## Código
- Rama `respaldo-2026-12-12`: copia de `main` del 12 de diciembre de 2026.

## Base de datos y fotos
El plan gratis de Supabase no guarda copias. Por eso GitHub hace una copia cada noche
(`.github/workflows/respaldo-diario.yml`), a las 3:00 a. m. hora del centro de México.

- Se guarda en **Actions > Respaldo diario**, dentro de cada ejecución, como `respaldo-AAAA-MM-DD`.
- Cada copia dura 30 días.
- Incluye: usuarios y permisos (`roles.sql`), estructura (`esquema.sql`), datos (`datos.sql`) y fotos (`fotos/`).
- Está cifrada con la contraseña del secret `RESPALDO_PASSWORD`.

### Abrir una copia
```
gpg -d respaldo-AAAA-MM-DD.tar.gz.gpg > respaldo.tar.gz
tar -xzf respaldo.tar.gz
```

### Restaurar en un proyecto de Supabase
```
psql "$URL_DEL_PROYECTO" -f roles.sql -f esquema.sql -c 'SET session_replication_role = replica' -f datos.sql
```
Las fotos se vuelven a subir al bucket `menu` desde el panel de Supabase (Storage).
