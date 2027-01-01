/* Giros: con qué arranca cada tipo de negocio. Lo usan el registro y "Crear tienda" del súper panel.
   Cada giro trae colores, mascota, horario, entregas, categorías y productos de ejemplo. */
window.GIROS_DATOS = (() => {
  // Giro del negocio: prende lo que le sirve (colores, mascota, horario, entregas, opciones y menú de ejemplo).
  // Llega de la página Únete por giro (/unete/hotdogs → ?giro=hotdogs) o se elige en el paso 1.
  const GIROS = {
    hotdogs: { nombre: "🌭 Hotdogs y hamburguesas", tema: "Burgers", mascota: "hamburguesa", abre: "19:00", cierra: "01:00", dias: [0, 1, 2, 3, 4, 5, 6], entregas: ["recoger", "domicilio"],
      opc: ["🌶️ Salsas", "🍟 Hazlo combo", "➕ Extras"], cats: ["Dogos", "Hamburguesas", "Acompañamientos", "Bebidas"],
      ejemplo: [["Hotdog sencillo", 35, "Dogos", "pan*, salchicha*, cebolla, jitomate, chiles, mostaza, catsup"], ["Hotdog jumbo con tocino", 50, "Dogos", "pan*, salchicha jumbo*, tocino, cebolla, jitomate, chiles"],
        ["Hamburguesa sencilla", 65, "Hamburguesas", "pan*, carne*, queso, lechuga, jitomate, cebolla, pepinillos"], ["Hamburguesa doble", 95, "Hamburguesas", "pan*, doble carne*, queso, tocino, lechuga, jitomate, cebolla"],
        ["Papas a la francesa", 40, "Acompañamientos", ""], ["Refresco", 25, "Bebidas", ""]] },
    tacos: { nombre: "🌮 Tacos", tema: "Taquería", mascota: "taco", abre: "19:00", cierra: "01:00", dias: [0, 1, 2, 3, 4, 5, 6], entregas: ["recoger", "domicilio", "mesa"],
      opc: ["🌶️ Salsa", "➕ Extras"], cats: ["Tacos", "Especialidades", "Bebidas"],
      ejemplo: [["Taco de pastor", 18, "Tacos", "tortilla*, pastor*, piña, cebolla, cilantro"], ["Taco de asada", 22, "Tacos", "tortilla*, asada*, cebolla, cilantro"],
        ["Gringa", 55, "Especialidades", "tortilla de harina*, pastor*, queso*, piña"], ["Agua fresca", 25, "Bebidas", ""]] },
    pizza: { nombre: "🍕 Pizza", tema: "Pizzería", mascota: "pizza", abre: "13:00", cierra: "23:00", dias: [0, 1, 2, 3, 4, 5, 6], entregas: ["domicilio", "recoger"],
      opc: ["📏 Tamaño", "➕ Extras"], cats: ["Pizzas", "Complementos", "Bebidas"],
      ejemplo: [["Pizza pepperoni", 160, "Pizzas", "masa*, salsa de tomate, queso*, pepperoni*"], ["Pizza hawaiana", 170, "Pizzas", "masa*, salsa de tomate, queso*, jamón*, piña"],
        ["Papas gajo", 60, "Complementos", ""], ["Refresco 2 L", 45, "Bebidas", ""]] },
    cafe: { nombre: "☕ Cafetería", tema: "AO Café", mascota: "cafe", abre: "08:00", cierra: "21:00", dias: [1, 2, 3, 4, 5, 6], entregas: ["recoger", "domicilio"],
      opc: ["📏 Tamaño", "🥛 Tipo de leche", "🍯 Sabor"], cats: ["Cafés", "Pan y postres"],
      ejemplo: [["Americano", 40, "Cafés", ""], ["Capuchino", 55, "Cafés", ""], ["Latte", 58, "Cafés", ""], ["Pan de elote", 35, "Pan y postres", ""]] },
    postres: { nombre: "🍰 Postres y panadería", tema: "Repostería", mascota: "generico", abre: "10:00", cierra: "20:00", dias: [1, 2, 3, 4, 5, 6], entregas: ["recoger", "domicilio"],
      opc: ["🍯 Sabor", "📏 Tamaño"], cats: ["Pasteles", "Galletas y pan"],
      ejemplo: [["Pastel de tres leches", 280, "Pasteles", "", "", [["Chico", 280], ["Grande", 480]]], ["Rebanada de pastel", 55, "Pasteles", ""], ["Galletas de mantequilla", 60, "Galletas y pan", "", "Bolsa con 10"]] },
    comida: { nombre: "🍲 Comida preparada", tema: "Mexicano", mascota: "generico", abre: "09:00", cierra: "18:00", dias: [1, 2, 3, 4, 5, 6], entregas: ["recoger", "domicilio"],
      opc: ["🌶️ Salsas", "➕ Extras"], cats: ["Platillos", "Bebidas"], ejemplo: [["Comida corrida", 85, "Platillos", "", "Sopa, guisado, arroz y frijoles"], ["Enchiladas", 95, "Platillos", "tortilla*, salsa*, queso, crema, cebolla"], ["Agua fresca", 25, "Bebidas", "", "", [["Medio litro", 25], ["1 litro", 40]]]] },
    flores: { nombre: "💐 Flores y arreglos", tema: "Fresco", mascota: "generico", abre: "09:00", cierra: "20:00", dias: [1, 2, 3, 4, 5, 6], entregas: ["recoger", "domicilio"],
      opc: [], cats: ["Ramos", "Arreglos"], ejemplo: [["Ramo de rosas", 350, "Ramos", "", "Con papel y listón", [["12 rosas", 350], ["24 rosas", 620]]], ["Arreglo en base", 580, "Arreglos", "", "Flores de temporada"], ["Tarjeta con dedicatoria", 30, "Arreglos", ""]] },
    ropa: { nombre: "👕 Ropa y accesorios", tema: "Minimal", mascota: "generico", abre: "10:00", cierra: "20:00", dias: [1, 2, 3, 4, 5, 6], entregas: ["recoger", "domicilio"],
      opc: [], cats: ["Ropa", "Accesorios"], ejemplo: [["Playera básica", 180, "Ropa", "", "Algodón"], ["Vestido casual", 420, "Ropa", ""], ["Bolsa de mano", 350, "Accesorios", ""]] },
    regalos: { nombre: "🎁 Regalos y detalles", tema: "Lavanda", mascota: "generico", abre: "10:00", cierra: "20:00", dias: [1, 2, 3, 4, 5, 6], entregas: ["recoger", "domicilio"],
      opc: [], cats: ["Regalos", "Globos"], ejemplo: [["Caja sorpresa", 390, "Regalos", "", "Dulces, taza y globo"], ["Taza personalizada", 150, "Regalos", "", "Con el nombre o la foto que elijas"], ["Globo con helio", 60, "Globos", ""]] },
    productos: { nombre: "📦 Otros productos", tema: "AO Café", mascota: "generico", abre: "10:00", cierra: "20:00", dias: [1, 2, 3, 4, 5, 6], entregas: ["recoger", "domicilio"], opc: [], cats: ["Productos"],
      ejemplo: [["Producto de ejemplo", 100, "Productos", "", "Qué es y para qué sirve"], ["Producto en dos tamaños", 80, "Productos", "", "", [["Chico", 80], ["Grande", 140]]]] },
    otro: { nombre: "🍽️ Otro", tema: "AO Café", entregas: ["recoger", "domicilio"], opc: [], cats: [], ejemplo: [] }
  };
  // Lo que escribe con sus palabras → el giro que más se parece (colores, ejemplos y horario de arranque)
  const FRASES = [["cafe", "☕ Café"], ["tacos", "🌮 Tacos"], ["hotdogs", "🌭 Hamburguesas y hotdogs"], ["pizza", "🍕 Pizza"], ["comida", "🍲 Comida corrida"], ["postres", "🍰 Pasteles y postres"], ["flores", "💐 Flores y arreglos"], ["ropa", "👕 Ropa y accesorios"], ["regalos", "🎁 Regalos y detalles"]];
  const giroDeTexto = s => { const t = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), f = [["hotdogs", /hot ?dog|dogo|hamburgues/], ["tacos", /taco|birria|carnitas|taqueria/], ["pizza", /pizza/], ["flores", /flor|ramo|rosas|plantas/], ["postres", /pastel|postre|panad|pan dulce|galleta|reposter|cupcake|gelatina/],
    ["cafe", /cafe|latte|espresso/], ["ropa", /ropa|vestido|playera|zapato|tenis|bolsas|accesorio|joyeria|blusa/], ["regalos", /regalo|globo|detalle|peluche|sorpresa/], ["comida", /comida|cocina|antojito|sushi|marisco|torta|pollo|alitas|desayuno|bebida|jugo|restaurant|cenaduria/]].find(x => x[1].test(t)); return f ? f[0] : "productos"; };
  // Cómo vende según el giro, para marcarlo solo
  const comoDeGiro = g => ["flores", "ropa", "regalos", "productos"].includes(g) ? "productos" : "comida";
  // Lo que cambia en la tienda según el giro y cómo vende
  const hora = h => { const [a, m] = h.split(":").map(Number); return (a % 12 || 12) + (m ? ":" + String(m).padStart(2, "0") : "") + (a < 12 ? " am" : " pm"); };
  const horarioDe = (giro, h) => { const G = GIROS[giro]; return G && G.abre ? { ...(h || {}), abre: G.abre, cierra: G.cierra, dias: G.dias, texto: { es: (G.dias.length === 7 ? "Todos los días" : "Lun a Sáb") + ` · ${hora(G.abre)} a ${hora(G.cierra)}` } } : h; };
  // Con "En mi local, con mesas" se puede pedir desde la mesa; si no lo marcó, no
  const entregasDe = (giro, como) => { const e = ((GIROS[giro] || {}).entregas || ["recoger", "domicilio"]).filter(x => x !== "mesa"); return como.includes("local") ? [...e, "mesa"] : e; };
  return { GIROS, FRASES, giroDeTexto, comoDeGiro, horarioDe, entregasDe };
})();
