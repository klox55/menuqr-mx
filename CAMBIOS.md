# Registro de cambios

La versión se ve en el panel (al pie y en la ventana de Ayuda/Contacto) y se guarda con cada reporte del buzón.
Para una entrega nueva: sube `VERSION` en `api.js`, actualiza `NOVEDADES` y agrega aquí la sección.

Formato: **mayor.menor.parche** — mayor = cambio grande de la plataforma, menor = funciones nuevas, parche = correcciones.

## 2.6.0 — Que tus clientes regresen
Necesita la migración 45 (antes de publicar). Sin ella todo funciona como antes y las funciones nuevas no aparecen. Las ocho nacen apagadas, también en tiendas nuevas. Se encienden en Clientes → Que regresen, en Funciones y en el súper panel (Funciones para regresar).
- **Destacados** (`destacados`): hasta 5 imágenes al abrir el menú, con fechas y botón.
- **¿Algo más?** (`algo_mas`): hasta 2 sugerencias en el pedido, elegidas por la tienda o automáticas.
- **Envío claro** (`envio_claro`): costo de envío y desde cuánto es gratis, arriba del menú.
- **Cupón de segunda compra** (`cupon_segunda`): personal, en el link del pedido al recibir la primera compra.
- **Recomienda y gana** (`recomienda`): un código por cliente. La tienda elige el premio: 2x1, descuento, envío gratis, monedas u otro. Se entrega cuando el amigo recibe su primer pedido, con tope al mes.
- **Monedas y recompensas** (`monedas`): se ganan al entregarse el pedido o en caja, y se cambian por premios o descuento. Camino animado opcional. Encendidas, ya no se crean cortesías nuevas por visitas; las ganadas se respetan. Cancelar un pedido regresa lo usado.
- **La tienda en su pantalla** (`pantalla`): el cliente la guarda como app con el ícono de la tienda (`netlify/edge-functions/app-tienda.ts`).
- **De dónde llegan** (`origenes`): links y QR por lugar (`?o=`), con visitas y pedidos de cada uno.
- Recomienda y gana y Monedas usan Cuentas de clientes. Los ajustes viven en `tiendas.regresar`; el menú usa `regresar.js` y el panel `regresar-panel.js`.

## 2.5.0 — Tiendas a la medida
Usa la migración 44, que solo sirve para poder apagar desde el súper panel los tres switches nuevos de "Tiendas nuevas". Sin ella todo funciona y quedan encendidos. Nada cambia en las tiendas que ya existen hasta que su dueño acepta el panel nuevo.
- **Funciones según cómo vendes** (`kits`): comida, productos, por encargo o en mi local con mesas. Se pueden sumar. La tienda nace solo con lo que le sirve (`API.KITS`, `API.prefsNacer`). Si al revisar agrega domicilio o mesas, su función se enciende con ellas.
- **Estilo al crear la tienda** (`estilo_alta`): antes de publicar sube su logo y elige entre tres estilos con sus propios productos. Con logo, el primero toma sus colores. Se puede dejar para después.
- **Crear tienda** en el súper panel hace las mismas preguntas. Los giros viven en `giros.js`.
- **Funciones por grupos** (`fun_grupos`): lo que usas, recomendadas para ti y todas las demás, con buscador. **Cambiar cómo vendo** enseña qué se enciende y qué se apaga; lo que ya usan los productos no se apaga.
- **Mis atajos** (`atajos`): hasta 6 botones en Inicio, con "Abrir o cerrar".
- **Apariencia en un solo lugar** (`apariencia`): Diseño, Mi sitio, Mascota y Efectos con la tienda a la vista. Cada uno muestra lo básico y el resto en Más ajustes.
- **Menú ordenado en computadora** (`lateral`): desde 701 px de ancho, también al pedir "sitio de escritorio" en el celular, las áreas van a la izquierda y solo se abren las secciones de la que usas. Abajo quedan Ver mi tienda, Ayuda y Más (Contacto, Cobrar, Instalar, Súper admin y Salir). Inicio usa dos columnas en pantallas anchas. En celular no cambia nada.
- **Guía automática** (`guia_auto`): apagada en tiendas nuevas; la guía se abre con Ayuda.
- **Invitación al panel nuevo** (`invita_panel`): un solo aviso reemplaza a los de panel en 5 áreas y catálogo fácil. Se ve antes de aceptar sin guardar nada, y se regresa con un toque. En el súper panel, quién ya cambió e invitar a una o a todas.
- Corregido: el punto amarillo de ☰ se quita al abrir Contacto. Dos funciones se llamaban igual (`pintarAvisos`) y la de los avisos push anulaba a la que quita el punto; ahora es `pintarPuntos`. Además, lo leído se guarda con la cuenta, así que no vuelve a salir como nuevo en otro equipo, y la respuesta nueva sale primero en Contacto.
- Corregido: el aviso "Así queda tu panel" ya no se encima al encabezado al bajar.
- Corregido: al prender una función en Mi tienda, la sección ya no se cierra.

## 2.4.0 — Catálogo fácil
No necesita migración. Switch **🧺 Catálogo fácil** (`catalogo_facil`) en Funciones (dueño), en Catálogo → Más y en el súper panel. Nace prendido en tiendas nuevas; las que ya existen ven un aviso para probarlo. Al apagarlo vuelve la pantalla anterior, sin perder nada.
- **Solo secciones y productos**: las categorías se llaman secciones, se abren y se cierran, y cada producto muestra precio y su switch "Hay". Al tocarlo se abre en su propia pantalla, solo con lo que usa; lo demás está en "Agregar algo más".
- **Agregar producto** pide nombre, precio y sección (que se puede crear ahí mismo). Nada se guarda hasta tocar Guardar.
- **Tres pestañas**: Productos, Promociones (con cupones) y Más (portada, sabores y extras, temporadas y costos).
- **La portada se arma sola** (`API.puertasDe`, panel y menú): cada sección tiene su puerta. Las puertas guardadas conservan dibujo, foto y frases; las que juntan varias categorías siguen igual y una vacía se une con la sección del mismo nombre. El orden es el de las secciones.
- En los ajustes de cada sección: nombre, dibujo, fechas, por encargo y lugar.
- Tiendas nuevas: 3 pasos al principio (productos, secciones y ver como cliente) que desaparecen al terminar.
- **En la pantalla anterior también**: Portada y Temporadas quedan plegadas; la portada se apaga de una vez con su switch (el mismo de Funciones) sin borrar las puertas; avisa "No se ve" si una puerta está vacía; y el tope sube de 8 a 20 puertas.

## 2.3.0 — El cliente pide cambios
Necesita la migración 43 (antes de publicar). Sin ella, el cliente no ve los botones y lo demás funciona igual. Cada función tiene su switch en Funciones, en Configuración de pedidos y en el súper panel.
- **Pedir la cancelación** (`pide_cancelar`): desde el link del pedido, con motivo. La tienda acepta o contesta que no se puede. Se configura hasta qué paso se puede pedir y si se cancela solo cuando aún no se acepta.
- **Devolución**: si se cancela un pedido pagado (o con comprobante), queda "Falta devolver $X" en Pedidos hasta que se marca. El cliente lo ve en su link. La plataforma no mueve dinero.
- **Pedir otra forma de pago** (`pide_pago`): entre las que acepta la tienda, si todavía no paga. Con transferencia o link se vuelve a pedir el comprobante; en efectivo a domicilio puede decir con cuánto paga. Puede hacerse solo.
- Avisos en Inicio, en la lista de Pedidos y en Cocina. El cliente puede quitar su solicitud. Máximo 3 de cada tipo por pedido.
- Al cancelar regresan las existencias y el cupón, como antes. Un pedido cancelado ya no pide comprobante.
- Las dos nacen apagadas en las tiendas que ya existen, que las ven en "Nuevo para tu tienda".

## 2.2.0 — Que regresen
Usa la migración 42. Sin ella, el resumen y los clientes que regresan no salen; lo demás funciona igual. Cada función tiene su switch en Funciones (dueño) y en el súper panel; al apagarla no se borra nada.
- **La mascota comenta en cada sección** (`mascota_secc`): al entrar a una puerta de la portada dice la frase que escribió la tienda, una vez por sección en cada visita. Solo si la mascota está prendida.
- **Resumen de la semana** (`resumen`): visitas, pedidos, cancelados, lo más visto y un consejo. Si hay pocos datos, lo dice.
- **Clientes que regresan** (`regresan`): quién compró 2 veces o más en 6 meses, con un botón para mandarle un gracias o un cupón por WhatsApp. Solo a quien aceptó promociones.
- `resumen` y `regresan` nacen apagadas en las tiendas que ya existen, que las ven en la tarjeta "Nuevo para tu tienda".
- La mascota ya saluda bien de 5 a 12 de la mañana: decía solo "mañana".

## 2.1.1 — 31 de diciembre de 2026
- Panel en 5 áreas en celular: la barra de abajo ya no tapa "Tienes cambios sin guardar" (Mi sitio, Mascota), ni los botones Guardar de Diseño.

## 2.1.0 — Vender mejor
Necesita la migración 41 (antes de publicar). Sin ella, el sitio sigue como en 2.0.0. Cada función tiene su switch en Funciones (dueño) y en el súper panel; al apagarla no se borra nada.
- **Cómo se vende**, dentro de cada producto: tallas y colores (`variantes`), cuántos quedan (`quedan`), varias fotos (`fotos`), cantidad a la medida (`cantidad`), producto a cotizar (`cotizar`) y anticipo (`anticipo`).
- **Cuántos quedan**: baja con cada pedido y dice "Vendido" al llegar a 0; si se cancela, regresa. Los pedidos de prueba no cuentan.
- **Producto a cotizar**: el cliente escribe qué necesita, la tienda pone el precio en el pedido y el cliente lo acepta en su link.
- **Anticipo en encargos**: el cliente sube el comprobante del anticipo, la tienda lo confirma y el pedido dice cuánto falta (también en comanda, ticket Point, repartidor y cobro con terminal). Lo que falta se cobra como monto libre; el pedido no se marca solo.
- **Es para regalo** (`regalo`): quién recibe, su celular y dedicatoria. Ticket de regalo sin precios; el repartidor ve a quién se entrega.
- **Se acabó por hoy** (`por_hoy`) y **Duplicar** (`duplicar`) en cada producto.
- **Portada por secciones** (`secciones`): puertas de entrada ("En grano", "Bebidas"…) con dibujo o foto.
- **Temporadas** (`temporadas`): categorías que salen solo en sus fechas, con fecha límite y tope de pedidos por día.
- **Volver a pedir** (`repetir`): revisa precios y existencias antes de agregar. **Link de un producto** (`link_producto`), con su foto, nombre y precio al compartirlo.
- `link_producto`, `regalo` y `repetir` nacen apagadas en las tiendas que ya existen, que ven una tarjeta "Nuevo para tu tienda" para prenderlas.
- **Página de venta que se prueba** (súper panel → Tiendas nuevas): en Únete, quien visita arma un pedido de comida, florería o ropa y ve cómo le llega al negocio.

## 2.0.0 — Empezar fácil
Necesita las migraciones 38, 39 y 40 (en ese orden). Las tiendas que ya existen no cambian solas: lo nuevo se les ofrece y ellas lo prenden.
- **Tamaños con su precio** (`presentaciones`): un producto con varios tamaños y el precio completo de cada uno. En el menú sale "desde $80" y botones con el precio. Apagado, cada tamaño sale como un producto aparte; no se borra nada.
- **Juntar repetidos** (`juntar`): el lector de fotos y el panel detectan el mismo producto con distinto tamaño y preguntan si se junta. Los originales quedan ocultos y se pueden volver a separar.
- **Estilo rápido y fondos** (`estilo_rapido`): tres estilos con los colores de la lista del negocio, fondo con textura, dibujos o foto, y encabezado con color.
- **Registro de 3 pasos** (súper panel → Tiendas nuevas): negocio, productos y revisar. Giros generales (comida, postres, flores, ropa, regalos y más) con ejemplos que dicen "Ejemplo" y no se publican hasta cambiarlos. Apagado, vuelve el registro de 9 pantallas.
- **Panel en 5 áreas** (`panel5`): Inicio, Pedidos, Catálogo, Clientes y Mi negocio, con barra abajo en celular. Inicio muestra un solo siguiente paso (los pedidos pendientes van primero) y la lista **Para completar** (`por_completar`). Nace prendido en tiendas nuevas y apagado en las demás, que ven un aviso para probarlo.
- **Pedido de prueba** (`prueba`): pasa por Pedidos, Cocina y seguimiento, siempre dice PRUEBA y se puede repetir. No usa número de pedido ni cuenta en ventas, corte, clientes, cupones, encuestas ni periodo gratis; no sale a repartidor ni a la terminal Point.
- **El juego espera al primer pedido** (`juego_espera`): en tiendas nuevas la mascota saluda, pero su juego sale después del primer pedido real.
- **Avance de cada tienda** en el súper panel: publicó, compartió, primer pedido y si sigue activa a las 4 semanas.
- Negocios que no son de comida: "catálogo" en vez de "menú" y "Preparación" en vez de "Cocina".
- Correcciones: cumpleaños sin fecha dice "Sin fecha" (antes "null undefined"); al crear una pregunta se elige si es obligatoria; el costo de envío ya no nace en $25, cada negocio escribe el suyo.

## 1.12.1 — diciembre 2026
- Publicar y QR en celular: el botón "Compartir imagen y mensaje" ya no se sale de la tarjeta ni ensancha la página. Si los botones no caben juntos, se acomodan uno debajo del otro.
- Estadísticas ya no se sale de lado en celulares muy angostos (320 px).

## 1.12.0 — diciembre 2026
- **Mi tienda agrupada**: arriba dice si la tienda está abierta o cerrada (Automático, Abierta, Cerrada) y abajo hay 5 grupos: Tu negocio, Cómo vendes, Lo que ven tus clientes, Códigos QR, y Equipo y cuenta. Cada renglón muestra lo que ya está puesto y se abre en su propia pantalla; se regresa con la flecha o con el botón atrás del celular. Formas de entrega usa switches. La guía y el buscador llevan a la pantalla correcta. Switch: **🗂️ Pantalla agrupada en Mi tienda** (`tienda_grupos`); al apagarlo regresa la lista anterior.
- **💵 Pago con y cambio** (`pago_cambio`): en efectivo a domicilio, el menú revisa que "¿Con cuánto pagas?" alcance para el total y muestra el cambio. El pedido llega como "Efectivo (pago con $500 · cambio $294)" y el ticket de la Point imprime "Pago con" y "Cambio". Va en el texto del pago; no necesita migración.
- Switches para la terminal Point en Funciones (dueño) y en el súper panel: **💳 Cobros en la terminal Point** y **🖨️ Tickets en la terminal Point**, por separado. Al apagar uno desaparecen sus botones del panel y la función `imprimir-point` rechaza esas acciones.
- Seguimiento del pedido: los pasos van parejos en una sola fila en celular; si los nombres no caben, baja un poco la letra y solo al final se reparten en más filas.

## 1.11.0 — diciembre 2026
- **Efectos de tienda** (Configuración → Efectos de tienda): 12 efectos de temporada que salen solos en sus fechas (luces, nieve, fuegos artificiales, corazones, jacarandas, globos, flores, lluvia, papel picado, hojas, fantasmas y cempasúchil) y 6 divertidos (antojos según lo que vende la tienda, burbujas, vapor de café, luciérnagas, confeti al agregar y estrellitas al tocar). Empieza apagado: cada tienda lo prende.
- Los efectos son interactivos: la nieve se junta sobre "Ver mi pedido" (o en el piso) y se mueve con el dedo, los globos, burbujas, corazones y fantasmas se truenan, los fuegos artificiales se lanzan al tocar, las hojas y flores se barren y las luciérnagas siguen al dedo. Mover la nieve del botón no abre el pedido; un toque normal sí.
- El cliente los quita o regresa con un botón arriba del menú; se recuerda en su teléfono hasta que cambie el efecto. Con una hoja abierta (producto o pedido) se pausan. Si su teléfono pide menos movimiento, empiezan quitados.
- El dueño elige automático por fecha o uno fijo, qué sale fuera de temporada, la cantidad, si se puede jugar y qué efectos permite, con una vista de prueba. Se guarda en `tiendas.preferencias.efectos`; no necesita migración.
- Súper panel: "🎉 Efectos de tienda" en las funciones de cada tienda y en "todas las tiendas", más tres partes: de temporada (`efx_temporada`), divertidos (`efx_divertidos`) y jugar (`efx_jugar`).
- `efectos.js` solo se descarga en el menú si la tienda tiene los efectos prendidos.

## 1.10.0 — diciembre 2026
- **Cobrar en la terminal Point** desde el panel (API Orders de Mercado Pago, la terminal debe estar en modo PDV): botón 💳 Cobrar en cada pedido y después de Tomar pedido, que manda el total a la terminal, espera el pago y, cuando se aprueba, marca el pedido como pagado con tarjeta. También 💳 Cobrar (arriba en computadora, en el menú ☰ en celular y en la caja de la terminal) para cobrar un monto libre con concepto opcional. Se puede cancelar el cobro mientras la terminal no lo cobre. El monto de un pedido lo toma la función de la base, no del navegador. Cambia la función `imprimir-point`.
- Al cambiar el modo de la terminal, el panel muestra el modo que confirmó Mercado Pago.
- Ticket de la Point más completo: precio de cada producto con su importe, subtotal, cupón y descuento, colonia y referencia en negritas, "PAGADO" o "POR COBRAR" con el método de pago, QR del seguimiento del pedido y pie con "¡Gracias por tu compra!" y el link del menú. Solo cambia el panel.
- Terminal Point: nuevo bloque **Modo de la terminal** en Configuración → Pedidos y avisos con dos botones, 🖨️ Modo PDV (imprime desde el panel) y 💳 Modo normal (cobrar tecleando el monto). En la lista de terminales, las que están en PDV muestran "Regresar a modo normal". Cambia la función `imprimir-point` (hay que volver a publicarla).
- Terminal Point: la cuenta de súper admin ya puede configurar e imprimir (antes salía "Tu cuenta no tiene permiso de ver pedidos en esta tienda").
- Nuevo estilo de menú **Vitrina** (Diseño → Estilo): fondo oscuro, un producto grande por grupo con su foto y los demás en tarjetas de dos en dos con nombre, precio y foto abajo. El producto grande es el que tiene la etiqueta "estrella" (o "favorito"); si no hay, el primero con foto. En computadora van 4 por renglón y el grande ocupa 2×2.
- Colores de Vitrina (aparecen en Diseño al elegir el estilo): fondo de la página, fondo de las tarjetas, texto de las tarjetas y color del botón y ofertas, con 4 combinaciones listas (Noche, Carbón cálido, Azul marino y Claro). El nombre de la tienda, los títulos y los botones de grupo se ponen claros u oscuros solos según el fondo. Se guarda en el tema (`vt_fondo`, `vt_tarjeta`, `vt_texto`, `vt_precio`); no necesita migración.
- Ticket en la terminal **Mercado Pago Point** (Point Smart 1 y 2): en Configuración → Pedidos y avisos el dueño pega su Access Token de Mercado Pago, elige su terminal y manda una prueba. Después sale un botón 🖨️ Point en cada pedido, en Cocina y en Tomar pedido que imprime el ticket con número, tipo de entrega, cliente, productos con sus opciones (cada pieza del paquete aparte), nota y total. Usa la API de impresiones de Point; el token queda guardado en la base y nunca llega al navegador. Requiere la migración 36 y publicar la función `imprimir-point` (con "Verify JWT" apagado). La terminal debe estar en modo PDV: si no lo está, el panel muestra "Poner esta terminal en modo PDV" junto a ella.
- El panel se puede instalar como app (Chrome y Edge en celular y computadora): el service worker se registra al abrir el panel y atiende la página del panel (sin internet muestra un aviso en lugar de la pantalla del dinosaurio). Botón 📲 Instalar como app en el menú ☰ (celular) y arriba (computadora); en iPhone explica cómo agregarlo a inicio. Ícono adaptable (maskable) para Android.
- Todas las instrucciones nuevas las dice la mascota flotando con su globito (como en la guía del primer pedido), no en un cuadro.
- Al terminar el pedido, la ventana de "¡Pedido realizado!" presenta a la mascota de la tienda y explica para qué sirve: guía paso a paso en el link del pedido, avisa cuando está listo y, si está prendido, juego y cupones en el menú.
- Paquetes en el primer pedido: al contestar lo obligatorio de una pieza, se abren los extras opcionales y sale un aviso "👇 Hay más opciones abajo · Desliza para verlas" (o "Puedes agregar extras" si ya se ven). Solo para quien no ha pedido antes en ese teléfono.
- Paquetes con piezas repetidas (2 Latte Frío…): en cada pieza la mascota explica que cada una puede ir diferente y que se escoge entre todas las opciones ("¡Cada Latte Frío puede ir diferente! Este es el 1 de 2…", "Ahora tu Latte Frío 2: puedes elegir otro sabor…"). Si eligió "todos iguales", avisa que lo que elija va para todos. Sin mascota sale una manita 👋.
- Diseño en celular: la barra de Guardar cambios / Descartar es más delgada, con botones más chicos y sin el espacio vacío de abajo.
- Arreglo: en Mi tienda, la sección "Mi equipo" no se abría al tocarla (se quedaba sin flechita), así que no se podía dar de alta al cajero.

## 1.9.0 — diciembre 2026
Pensado para puestos de hotdogs, hamburguesas y comida rápida de noche, pero sirve a cualquier tienda.
- Ayuda del primer pedido con la mascota: ya no es un cuadro abajo. La mascota vuela junto al botón que hay que tocar (Agregar, Ver mi pedido) y explica con un globito; en el pedido habla desde dentro de la hoja. Sin mascota, sale una manita 👋 que hace lo mismo.
- Nuevo estilo de menú **Historias** (Diseño → Estilo): una página por grupo que se desliza a la derecha, con barritas de avance arriba. Portada "Nuestro menú" con el producto estrella; en cada grupo título grande y solo nombres con precios chiquitos (si el producto tiene Caliente/Frío sale "c.50 f.53" con su leyenda). La foto del grupo se acomoda sola: abajo de la lista, arriba o de fondo. Al tocar un nombre baja su detalle con foto, qué lleva, cómo se prepara y el botón para pedir. Producto estrella = etiqueta "estrella" (o "favorito").
- Nuevo estilo de menú **Historias hacia abajo** (Diseño → Estilo): las mismas páginas de Historias, pero una debajo de otra; se baja con el dedo y cada grupo trae su foto de fondo o arriba. El botón del grupo se marca solo al bajar.
- Historias en celular: cambiar de página es más fácil. Un deslizón corto de lado pasa a la siguiente o a la anterior, aunque empiece sobre la lista, y ya no pelea con bajar la página.
- "Menú también en inglés" apagado (tiendas.preferencias.solo_es): el menú sale solo en español y se esconde el botón ES/EN.
- Nuevo estilo de menú **Por grupos** (Diseño → Estilo): títulos grandes por grupo, solo nombres con su precio y una foto por grupo. Al tocar un nombre se abre su ficha con foto, descripción, "¿Qué lleva?", "¿Cómo se prepara?" (nuevo campo opcional en Más detalles, un paso por renglón) y lo que se puede elegir. La foto del grupo es opcional (si no hay, usa la del primer producto con foto). Necesita la migración 31 para "Cómo se prepara" y la foto del grupo; sin ella el estilo funciona igual.
- Cupón en Tomar pedido: al capturar un pedido en el panel se puede elegir un cupón activo de la tienda (o escribir el código). Se ve Subtotal, Cupón −$ y Total; la base revisa fechas, compra mínima y límite, y guarda el descuento en el pedido. Requiere la migración 33.
- Historias y Por grupos más ordenados: precios legibles con su $ en Historias, en computadora las páginas se ven como tarjetas centradas (la de al lado atenuada), y en Por grupos un grupo sin foto usa todo el ancho en dos columnas. La vista previa del celular en Diseño ya no deja una franja blanca.
- Panel reacomodado, pedidos primero: al entrar siempre se abre la lista de Pedidos. El menú del panel ahora tiene 3 grupos: **Pedidos** (Pedidos, Tomar pedido, Cocina, Caja · regalos), **Ventas** (Corte de ventas, Buscar pedidos, Clientes, Opiniones, Estadísticas) y **Configuración** (todo lo que se ajusta de vez en cuando, con una página "Ver todo" en tarjetas). La lista de pedidos queda hasta arriba y el aviso de notificaciones pasa abajo.
- Paquetes claros en el pedido, Cocina y la comanda: cada pieza (Latte Frío 1, Latte Frío 2…) va en su propio bloque con número y color, con su sabor y leche debajo. En la comanda impresa va con ▸ y una raya a la izquierda.
- Botón "Cancelado" en rojo dentro del pedido; antes de guardar pregunta "¿Seguro que quieres CANCELAR el pedido?".
- En el pedido: etiqueta "Con cuenta" o "Sin cuenta", "Primer pedido" o "3º pedido" (por cuenta o por celular) y "Recibe avisos" si el cliente prendió notificaciones.
- Avisos al cliente: en su link de seguimiento se le invita a "Activar avisos" y le llega una notificación cada vez que cambias el estado de su pedido, aunque cierre la página (en iPhone, si agrega la página a inicio).
- La primera vez que un cliente abre su seguimiento, la mascota de la tienda lo guía con globitos: los pasos, activar avisos, el pago y el chat. Se puede saltar.
- Cocina: los pedidos van primero; "Cómo vamos hoy" queda abajo, cerrado, con un resumen.
- Requiere la migración 32 en Supabase y volver a publicar la función avisar-pedido.
- Chat del pedido: la liga de seguimiento (y cualquier liga) se puede tocar.
- El botón "Cancelado" queda alineado con los demás estados.
- Tomar pedido: los paquetes con sabores piden los de cada pieza (Latte 1, Latte 2…), con colores en la comanda; el botón "Agregar" es grande, va fijo abajo y muestra el precio.
- Tomar pedido pide celular (opcional) en cualquier tipo de pedido.
- Visitas por número de celular: al entregar un pedido con celular se suma la visita aunque el cliente no tenga cuenta (también los de Tomar pedido). Si después se registra con ese número, se queda con sus visitas y recibe su regalo de bienvenida.
- Caja → Regalos: buscar clientes por nombre (si hay varios, sale la lista para elegir).
- Opciones: ordenar las preguntas de cada producto (Sabor, luego Leche, luego Extras) y las opciones dentro de cada grupo, con flechas.
- Cocina: el botón grande siempre le avisa al cliente. En Pedidos y avisos se elige cómo: mensaje en su link, por WhatsApp o solo el aviso automático.
- Registro: "Mismo horario todos los días" u "Horario distinto por día".
- Casilla "Mostrar el menú también en inglés" en el registro y en Mi tienda. Apagada: todo en español, sin botón ES/EN y sin campos en inglés.
- Requiere la migración 34 en Supabase (visitas por celular y búsqueda por nombre).
- Cada tienda tiene su propio número de pedido (#1, #2, #3…). Los pedidos de antes se numeraron por fecha. Se ve en el panel, Cocina, la comanda, el seguimiento del cliente, el repartidor, la pantalla de pedidos listos, Mis pedidos, los mensajes y las notificaciones. Buscar "#12" encuentra el pedido 12 de tu tienda. Los links de seguimiento no cambian.
- Requiere la migración 35 en Supabase y volver a publicar la función avisar-pedido.
- Mi tienda más corta: cada sección (Datos del negocio, Formas de pago, Ubicación…) se abre tocando su título, una a la vez.
- Opciones más cortas: cada grupo (Sabor, Tipo de leche…) es una tarjeta que se abre y cierra con su resumen; solo uno abierto a la vez; cada opción en un renglón (nombre, precio, Hay y ⋯ para lo demás); los productos se eligen con "Elegir productos", con buscador, por categoría y "Marcar todos"; buscador de grupos cuando hay más de 4.
- Tomar pedido en el panel (Pedidos → ➕ Tomar pedido): el mesero o la caja arma el pedido de quien no usa celular o no tiene internet (para llevar, mesa o domicilio, con opciones y "Sin…"). Entra ya aceptado a Cocina, comanda y corte de ventas, sin mandar aviso push.
- Vista de Cocina (Pedidos → 🔥 Cocina): pendientes con letra grande, el más viejo primero, minutos de espera en color, "Sin cebolla" en rojo y un botón grande para pasar al siguiente paso. Pantalla completa y se actualiza sola.
- Comanda para imprimir (58 mm o impresora normal) desde Cocina, desde cada pedido y al tomar un pedido.
- ¿Qué lleva? En Menú y precios → Más detalles se escribe qué lleva cada producto: lo que se puede quitar y lo que lleva siempre. El cliente toca "Sin cebolla" y sale en el pedido. El menú muestra "Lleva: …" si el producto no tiene descripción.
- Ingrediente agotado (Cocina → Cómo vamos hoy): "se acabó el tocino" esconde los productos que lo llevan siempre, los extras con ese nombre y avisa "Hoy va sin tocino" en los demás. Al día siguiente regresa solo.
- "Hoy vamos lentos": tiempo de espera que ve el cliente antes de pedir (se quita solo en 3 horas) y pausa de envíos a domicilio por 30 min, 1 o 2 horas sin cerrar el menú.
- "Tu orden está lista": en su link de seguimiento el cliente toca "Avísame cuando esté listo" y le suena, vibra y le sale un aviso cuando el pedido pasa a Listo o En camino (con la página abierta, aunque esté en otra pestaña).
- Pantalla de "Pedidos listos" para una tablet o tele del local (`/listos?t=tu-tienda`): número y primer nombre de quien pasa a recoger o está en mesa. Se prende en Pedidos → Configuración.
- Horario distinto por día en Mi tienda (ej. viernes y sábado hasta las 2 am). El horario que pasa de medianoche ya funcionaba y ahora también por día.
- Elegir el giro al crear la tienda (hotdogs y hamburguesas, tacos, pizza, cafetería, postres u otro): pone colores, mascota, horario, formas de entrega, las opciones más usadas primero y un menú de ejemplo con lo que lleva cada producto.
- Únete por giro: `/unete/hotdogs`, `/unete/tacos`, `/unete/pizza` y `/unete/cafe` cambian textos, ejemplo del celular y ventajas; el registro llega con el giro ya elegido y las visitas se cuentan como `giro-hotdogs` en el súper panel.
- Primeros pasos del panel: a las tiendas de hotdogs, tacos o pizza les sugiere escribir qué lleva cada producto.
- Pedidos programados: el cliente marca "Es para otro día u otra hora" y elige fecha y hora (hasta 14 días). En el panel sale "📅 Para vie 18 de dic, 6:30 p.m." en el pedido, la comanda y Cocina; los que son para más de una hora quedan en "Programados para más tarde" y suben solos. Al tomar un pedido en el panel también se puede programar.
- Propina opcional (Mi tienda → Formas de pago): el cliente elige 10 %, 15 %, 20 % o sin propina. Se suma al total y se ve aparte en el pedido, la comanda, el mensaje de WhatsApp y el seguimiento.
- Link para el repartidor: en un pedido a domicilio, "🛵 Mandar al repartidor" abre WhatsApp con la dirección, cuánto cobrar y un link. En ese link el repartidor ve el mapa, llama al cliente y marca "Ya voy en camino" y "Entregado" sin cuenta; el cliente lo ve en su seguimiento.
- Menú más ligero: la mascota y los datos curiosos solo se descargan si la tienda los tiene prendidos.
- Periodo gratis por pedidos (súper panel → Cobranza): "todo incluido hasta 50 pedidos o 90 días, lo que pase primero" para las tiendas nuevas. Está APAGADO hasta que el súper admin lo prenda, y los 50 y 90 se pueden cambiar. Las tiendas que ya existían siguen con su fecha. En el panel, cerca del límite sale "Llevas 42 de tus 50 pedidos gratis · ~$X en ventas" (se puede ocultar por el día) y una barra de avance en Tu plan. Solo se nota con la campaña de venta prendida.
- ¿En qué paso del registro se van? (súper panel → Visitas a Únete): cuántas personas llegan a cada paso, desde abrir "Crear mi tienda" hasta "¡Tu menú ya está en línea!", y en qué paso se pierden más.
- Direcciones reservadas: `pedido`, `listos`, `nosotros` y `entrega` ya no se pueden usar como dirección de una tienda.
- Requiere las migraciones 27, 28 y 29 en Supabase (después de publicar), en ese orden.

## 1.8.0 — diciembre 2026
- Paquetes personalizables paso a paso: una pieza por pantalla con barra de avance, botones Atrás/Siguiente y resumen "Revisa tu paquete" con "Cambiar" en cada pieza.
- Si el paquete trae piezas repetidas (ej. 2 lattes) se pregunta "¿Todos iguales o cada uno diferente?". Con "Todos iguales" se elige una sola vez.
- Botón "Igual que el anterior" en cada pieza. Los extras opcionales ya no detienen: quedan en "No, gracias" y se pueden abrir.
- En el carrito, el paquete se resume por pieza y junta las iguales ("Latte Frío ×2: Vainilla · Entera"). El mensaje a la tienda no cambia.
- Ayuda para el primer pedido: a quien entra por primera vez (sin cuenta, sin datos ni pedidos en ese teléfono) se le ofrece una guía de 3 pasos que lo acompaña mientras pide, con la mascota de la tienda. No tapa el menú y se quita con la ✕.
- "¿Cómo hago mi pedido?" en el pie del menú y en las preguntas de la mascota, para iniciar la guía cuando quieran.
- Estadísticas de la mascota: nueva fila "🧭 Guía del primer pedido" (vistos, tocados y ventas).
- Opción "🙈 Ocultar mi dirección a los clientes" en Mi tienda → Datos del negocio: quita zona, dirección, mapa y "Cómo llegar" del menú, de Mi sitio y de la vista previa al compartir el link. El envío por distancia se sigue calculando; al pasar a recoger se avisa que la ubicación llega por WhatsApp.
- Con la dirección oculta, Supabase ya no manda la zona, la dirección ni el pin al menú; el envío por distancia lo calcula Supabase (`envio_km`). Sin sesión ya no se pueden leer esas columnas directo de la tabla.
- La guía del primer pedido no se ofrece a quien ya pidió, tiene cuenta o tiene un pedido en curso.
- Requiere la migración 25 en Supabase (después de publicar).

## 1.7.0 — diciembre 2026
- Avisos de pedidos con el panel cerrado (notificaciones push): llegan al celular o a la computadora con cada pedido directo, mensaje del cliente o comprobante de pago. Se activan en Pedidos (tarjeta "Avisos con el panel cerrado") o en Pedidos → Configuración, con botón de aviso de prueba.
- Al tocar el aviso se abre el panel en ese pedido (y en la tienda correcta si tienes varias).
- Mi panel se puede instalar como app. En iPhone es obligatorio para los avisos: Safari → Compartir → Agregar a pantalla de inicio (iOS 16.4 o más nuevo).
- Cada persona del equipo con permiso de pedidos lo activa en sus dispositivos; si le quitan el permiso deja de recibir avisos.
- Requiere la migración 22 y publicar la función `avisar-pedido` en Supabase (con "Verify JWT" apagado).

## 1.6.0 — diciembre 2026
- Mi sitio: 5 estructuras que cambian el acomodo de la página (Clásica, Revista, Capítulos con índice y barra de avance, Mosaico tipo bento y Menú lateral). Se combinan con cualquiera de los 5 diseños de colores.
- Mi sitio: los cambios ya no se guardan solos. Barra con "Guardar cambios" y "Descartar", y aviso al salir sin guardar.
- Mi sitio: sección "Código HTML" para casos especiales. Se muestra en una caja aislada (sandbox) sin acceso a la cuenta ni al resto de la página. El súper admin la puede apagar por tienda o en todas.
- Premio de la mascota configurable: % de descuento, un producto gratis o 2x1 en un producto. El carrito avisa si falta agregar el producto.
- Opiniones: el dueño puede ocultar una encuesta (deja de contar en el promedio) o borrarla, y borrar reseñas de productos.
- Requiere la migración 21 en Supabase.

## 1.5.0 — diciembre 2026
- Mascota: el cliente la puede arrastrar (nunca tapa "Ver mi pedido") y esconder con la ✕ (regresa a los 5 minutos). Sin el resaltado azul al tocarla en el celular.
- Juego "¡Atrápame!": tocar a la mascota 5 veces en 15 segundos mientras salta cada vez más rápido. Se puede salir cuando quieras.
- Cupón sorpresa (secreto, uno por cliente): se descubre al ganar el juego o al jugar varias veces con la mascota. Se descuenta en el pedido y se valida en Caja. Pista sutil opcional.
- Cada parte de la mascota se prende o apaga por tienda (dueño) y desde el súper panel (por tienda o en todas).
- Mi sitio (antes "Nuestra historia"): nombre configurable, 5 diseños (Moderno, Elegante, Rústico, Divertido, Minimalista), 15 secciones, sitio de ejemplo por giro, sugerencias por sección, animaciones y vista previa de celular y computadora.
- Pedidos → pestaña Configuración (cómo recibes pedidos y mensajes). Permisos nuevos de caja: ver o cambiar la configuración y ver el corte de ventas.
- Mensaje de un toque "¿Ya pudiste hacer tu pago? Súbenos tu comprobante" en el chat de cada pedido.
- Historial: filtros por persona del equipo, tipo y fechas; incluye cambios de estado y pagos de pedidos.
- SQL 20.

## 1.4.0 — diciembre 2026
- Mascota de la tienda (tacita, hamburguesa, pizza, taco, estrellita o dibujo propio): saluda según la hora y por nombre, cuenta visitas de lealtad, recomienda lo más pedido o lo que elija el dueño, avisa promociones y cierre. Se queda arriba de "Ver mi pedido".
- Jugueteo al dejarla presionada, con sonido opcional que el cliente puede apagar.
- "Nuestra historia": ventana al tocar la mascota y página completa por bloques (texto, foto, galería, línea del tiempo, equipo, video, frase, ubicación).
- "¿De qué está hecho?": capas animadas para café, hamburguesa, pizza (con mitades) y tacos; también desde la ficha del producto.
- Panel → Mi tienda → Mascota e historia, con vista previa. Paso opcional en el registro. El súper panel prende o apaga una función en todas las tiendas.
- Pedidos: buscador de pedidos anteriores, corte de ventas por día o periodo y exportar a Excel, PDF o WhatsApp.
- SQL 19.

## 1.3.0 — diciembre 2026
- Planes Gratis y Pago con 2 meses de prueba; cobranza en el súper panel.
- Comprobantes de pago por transferencia o link en la página de seguimiento.
- Calculadora de costos: insumos, recetas, margen, precio sugerido, descuentos activos y aplicar descuento en % o precio.
- Estados del pedido y mensajes de un toque propios, ordenables con ▲▼.
- Historial de estados con hora y quién hizo cada cambio.
- Cuentas de caja con permisos (Mi tienda → Mi equipo).
- Clientes con cuenta: inscripción automática al programa de lealtad, visitas por pedido entregado y "Mis pedidos".
- Promociones, paquetes y 2x1 en el encabezado del menú.
- Cada tienda elige sus funciones (al registrarse y en Mi tienda).
- Panel con barra lateral en computadora; arreglos en celular (mapa, casillas, "Mi pedido", súper panel).
- "Ver mi tienda" en el menú ☰; página de invitación renovada.

## 1.2.0
- Administrador de pedidos con link de seguimiento y chat con el cliente.
- Encuestas de satisfacción y calificación de productos.
- Pedido directo sin WhatsApp y pasos del seguimiento configurables.
- El súper panel prende o apaga funciones por tienda.

## 1.1.0
- Cuentas de clientes con celular + PIN y datos recordados.
- Buzón de contacto, cartel QR y QR por mesa, buscador del panel, ubicación en el mapa y envío por distancia.
- Caja para validar regalos y sumar visitas; cortesía y cumpleaños.

## 1.0.0
- Menú digital con QR, pedidos por WhatsApp, promociones y paquetes, registro de clientes y regalos.
