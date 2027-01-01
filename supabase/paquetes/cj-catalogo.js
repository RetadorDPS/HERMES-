// Paquete GENERADO con: node scripts/desplegar/empaquetar.mjs cj-catalogo (no editar a mano)
// supabase/functions/cj-catalogo/index.ts
import { createClient } from "jsr:@supabase/supabase-js@2";

// supabase/functions/_compartido/cambios.ts
var UMBRAL_STOCK_BAJO = 5;
var MIN_CAMBIO_PRECIO = 5e-3;
var clave = (v) => v.vid ?? v.sku ?? v.nombre;
var redondear = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
function stockTotal(lista) {
  const conDato = (lista ?? []).filter((x) => typeof x?.total === "number" && Number.isFinite(x.total));
  return conDato.length ? conDato.reduce((a, x) => a + x.total, 0) : null;
}
function compararVariantes(antes, despues) {
  const cambios = [];
  const mapaAntes = new Map(antes.map((v) => [clave(v), v]));
  const mapaDespues = new Map(despues.map((v) => [clave(v), v]));
  for (const [k, ahora] of mapaDespues) {
    const previa = mapaAntes.get(k);
    const base = { vid: ahora.vid, nombre: ahora.nombre, sku: ahora.sku ?? null };
    if (!previa) {
      cambios.push({ ...base, tipo: "VARIANTE_NUEVA", antes: null, despues: ahora.precio, pct: null });
      continue;
    }
    if (previa.precio !== null && ahora.precio !== null && Math.abs(ahora.precio - previa.precio) >= MIN_CAMBIO_PRECIO) {
      cambios.push({ ...base, tipo: ahora.precio > previa.precio ? "PRECIO_SUBE" : "PRECIO_BAJA", antes: previa.precio, despues: ahora.precio, pct: previa.precio > 0 ? redondear((ahora.precio - previa.precio) / previa.precio * 100, 1) : null });
    }
    if (previa.stock !== null && ahora.stock !== null) {
      if (previa.stock > 0 && ahora.stock === 0) cambios.push({ ...base, tipo: "AGOTADO", antes: previa.stock, despues: 0, pct: null });
      else if (previa.stock === 0 && ahora.stock > 0) cambios.push({ ...base, tipo: "DISPONIBLE", antes: 0, despues: ahora.stock, pct: null });
      else if (previa.stock > UMBRAL_STOCK_BAJO && ahora.stock > 0 && ahora.stock <= UMBRAL_STOCK_BAJO) cambios.push({ ...base, tipo: "STOCK_BAJO", antes: previa.stock, despues: ahora.stock, pct: null });
    }
  }
  for (const [k, previa] of mapaAntes) {
    if (!mapaDespues.has(k)) cambios.push({ tipo: "VARIANTE_RETIRADA", vid: previa.vid, nombre: previa.nombre, sku: previa.sku ?? null, antes: previa.precio, despues: null, pct: null });
  }
  return cambios;
}
function vigilarVariantes(variantes) {
  return (Array.isArray(variantes) ? variantes : []).map((v) => ({
    vid: v?.vid ? String(v.vid) : null,
    nombre: String(v?.nombre ?? ""),
    sku: v?.sku ?? null,
    precio: typeof v?.precio === "number" && Number.isFinite(v.precio) ? v.precio : null,
    stock: stockTotal(v?.stock)
  }));
}

// supabase/functions/_compartido/catalogo-guardar.ts
async function guardarListado(servicio, proveedor, filas) {
  const unicas = /* @__PURE__ */ new Map();
  for (const f of filas) if (f?.externalId) unicas.set(String(f.externalId), f);
  if (!unicas.size) return { nuevos: 0, actualizados: 0, conFicha: 0 };
  const externos = [...unicas.keys()];
  const { data: ya, error: eYa } = await servicio.from("CatalogItem").select("id,externalId").eq("provider", proveedor).in("externalId", externos);
  if (eYa) return { nuevos: 0, actualizados: 0, conFicha: 0, error: eYa.message };
  const idPorExterno = new Map((ya ?? []).map((x) => [String(x.externalId), String(x.id)]));
  const existentes = [...idPorExterno.values()];
  const { data: fichas } = existentes.length ? await servicio.from("CatalogItemDetail").select("itemId").in("itemId", existentes) : { data: [] };
  const conFicha = new Set((fichas ?? []).map((f) => String(f.itemId)));
  const completas = [];
  const ligeras = [];
  for (const [externo, fila] of unicas) {
    const id = idPorExterno.get(externo);
    if (id && conFicha.has(id)) ligeras.push({ id, fila });
    else completas.push(fila);
  }
  if (completas.length) {
    const { error } = await servicio.from("CatalogItem").upsert(completas, { onConflict: "provider,externalId" });
    if (error) return { nuevos: 0, actualizados: 0, conFicha: 0, error: error.message };
  }
  const ahora = (/* @__PURE__ */ new Date()).toISOString();
  for (const { id, fila } of ligeras) {
    const cambios = { lastSyncedAt: ahora, updatedAt: ahora };
    if (typeof fila.ordersCount === "number") cambios.ordersCount = fila.ordersCount;
    if (typeof fila.rating === "number") cambios.rating = fila.rating;
    await servicio.from("CatalogItem").update(cambios).eq("id", id);
  }
  const nuevos = externos.filter((e) => !idPorExterno.has(e)).length;
  return { nuevos, actualizados: unicas.size - nuevos, conFicha: ligeras.length };
}

// supabase/functions/_compartido/retador-stock.ts
var entero = (n) => typeof n === "number" && Number.isFinite(n);
function stockPorOrigen(variante, proveedor) {
  const filas = Array.isArray(variante?.stock) ? variante.stock : [];
  const origenes = /* @__PURE__ */ new Map();
  if (proveedor === "aliexpress") {
    const totales = filas.map((f) => f?.total).filter(entero);
    return { total: totales.length ? Math.max(0, ...totales) : null, origenes, almacen: null, fabrica: null };
  }
  let total = null, almacen = null, fabrica = null;
  for (const f of filas) {
    const partes = [f?.cj, f?.fabrica].filter(entero);
    const unidades = partes.length ? partes.reduce((a, b) => a + b, 0) : entero(f?.total) ? f.total : null;
    if (unidades === null) continue;
    total = (total ?? 0) + unidades;
    if (entero(f?.cj)) almacen = (almacen ?? 0) + f.cj;
    if (entero(f?.fabrica)) fabrica = (fabrica ?? 0) + f.fabrica;
    const origen = typeof f?.pais === "string" && f.pais ? f.pais : "?";
    origenes.set(origen, (origenes.get(origen) ?? 0) + unidades);
  }
  return { total, origenes, almacen, fabrica };
}

// supabase/functions/_compartido/opciones-envio.ts
function grupoEnvio(v) {
  const n = (x) => typeof x === "number" && Number.isFinite(x) && x > 0 ? String(Math.round(x * 100) / 100) : null;
  const peso = n(v?.pesoGramos);
  if (!peso) return null;
  return [peso, n(v?.largoMm) ?? "-", n(v?.anchoMm) ?? "-", n(v?.altoMm) ?? "-"].join("|");
}
function varianteDe(ficha, id) {
  if (id === null || id === void 0 || id === "") return null;
  const lista = Array.isArray(ficha?.variantes) ? ficha.variantes : [];
  return lista.find((x) => String(x?.vid ?? "") === String(id)) ?? lista.find((x) => String(x?.sku ?? "") === String(id)) ?? null;
}
function cotizacionValePara(ficha, idCotizada, variante) {
  if (!variante) return false;
  if (idCotizada !== null && idCotizada !== void 0 && (String(idCotizada) === String(variante.vid ?? "") || String(idCotizada) === String(variante.sku ?? ""))) return true;
  const g = grupoEnvio(variante);
  const otra = varianteDe(ficha, idCotizada);
  return g !== null && otra !== null && grupoEnvio(otra) === g;
}
function envioExactoDeVariante(ficha, variante, origenes = null) {
  const salida = {};
  const anadir = (pais, c) => {
    if (!/^[A-Z]{2}$/.test(pais)) return;
    const lista = salida[pais] = salida[pais] ?? [];
    if (!lista.some((x) => x.origen === c.origen)) lista.push(c);
  };
  const porVariante = ficha?.envio?.porVariante ?? {};
  for (const [vid, porOrigen] of Object.entries(porVariante)) {
    if (!cotizacionValePara(ficha, vid, variante)) continue;
    for (const [origen, destinos] of Object.entries(porOrigen ?? {})) {
      if (origenes && !origenes.has(origen)) continue;
      for (const [pais, q] of Object.entries(destinos ?? {})) {
        if (!q || q.error || !Array.isArray(q.opciones) || !q.opciones.length) continue;
        anadir(pais, { origen, actualizado: q.actualizado ?? null, opciones: q.opciones.map((o) => ({ ...o, origen: o?.origen ?? origen })), cotizadaCon: vid });
      }
    }
  }
  for (const [origen, destinos] of Object.entries(ficha?.envio?.porOrigen ?? {})) {
    if (origenes && !origenes.has(origen)) continue;
    for (const [pais, q] of Object.entries(destinos ?? {})) {
      if (!q || q.error || !Array.isArray(q.opciones) || !q.opciones.length) continue;
      if (!cotizacionValePara(ficha, q.variante, variante)) continue;
      anadir(pais, { origen, actualizado: q.actualizado ?? null, opciones: q.opciones.map((o) => ({ ...o, origen: o?.origen ?? origen })), cotizadaCon: q.variante ?? null });
    }
  }
  return salida;
}

// supabase/functions/_compartido/registro-llamadas.ts
var PUNTOS_CJ = {
  "/product/listV2": 50,
  "/product/list": 50,
  "/product/query": 10,
  "/product/variant/query": 10,
  "/product/variant/queryByVid": 10,
  "/product/stock/getInventoryByPid": 10,
  "/product/stock/queryByVid": 10,
  "/logistic/freightCalculate": 10,
  "/product/productComments": 10,
  "/product/getCategory": 0,
  "/authentication/getAccessToken": 0,
  "/setting/get": 0
};
function limpiarEndpoint(url) {
  const sinQuery = url.split("?")[0].split("#")[0];
  const ruta = sinQuery.replace(/^https?:\/\/[^/]+/, "").replace(/^\/api2\.0\/v1/, "");
  return ruta.startsWith("aliexpress.") ? ruta : ruta.replace(/\/+$/, "") || "/";
}
var ORIGENES = ["usuario", "vigilante", "asistente", "administracion", "importar", "retador", "otro"];
function origenValido(o) {
  return ORIGENES.includes(String(o)) ? String(o) : "otro";
}
var ORIGEN_POR_ACCION = { refrescar: "vigilante", importar: "importar", buscar: "usuario", buscar_foto: "usuario" };
function origenDe(accion, declarado) {
  const d = origenValido(declarado);
  return d !== "otro" ? d : ORIGEN_POR_ACCION[accion] ?? "otro";
}
async function guardarAlTerminar(registro, crearCliente) {
  if (registro.vacio) return;
  const trabajo = registro.volcar(crearCliente()).then((ok) => {
    if (!ok) console.warn("registro_llamadas: no se pudo guardar", registro.proveedor, registro.total);
  });
  const entorno = globalThis.EdgeRuntime;
  if (entorno?.waitUntil) entorno.waitUntil(trabajo);
  else await trabajo;
}
var RegistroLlamadas = class {
  constructor(proveedor, accion = "desconocida", origen = "otro", ahora = () => /* @__PURE__ */ new Date()) {
    this.proveedor = proveedor;
    this.accion = accion;
    this.origen = origen;
    this.ahora = ahora;
  }
  proveedor;
  accion;
  origen;
  ahora;
  anotaciones = [];
  cuenta = null;
  fijarContexto(accion, origen) {
    this.accion = String(accion || "desconocida").slice(0, 40);
    this.origen = origenDe(this.accion, origen);
  }
  anotar(a) {
    this.anotaciones.push({ endpoint: limpiarEndpoint(a.endpoint).slice(0, 80), ok: a.ok, limite: a.limite === true, ms: Math.max(0, Math.round(a.ms)) });
  }
  /** `pointsInfo` de CJ: lo usado hoy por la cuenta (dato de CJ, no nuestro). Se guarda el último. */
  puntosDeCuenta(info) {
    const i = info;
    const total = Number(i?.total);
    const usados = Number(i?.usedToday);
    if (Number.isFinite(total) && total > 0 && Number.isFinite(usados) && usados >= 0) this.cuenta = { total, usadosHoy: usados, vistoEn: this.ahora().toISOString() };
  }
  get vacio() {
    return !this.anotaciones.length && !this.cuenta;
  }
  get total() {
    return this.anotaciones.length;
  }
  /** Filas agregadas, listas para volcar. */
  filas() {
    const dia = this.ahora().toISOString().slice(0, 10);
    const mapa = /* @__PURE__ */ new Map();
    for (const a of this.anotaciones) {
      const resultado = a.limite ? "limite" : a.ok ? "ok" : "error";
      const k = `${a.endpoint}|${resultado}`;
      const puntos = this.proveedor === "CJ_DROPSHIPPING" ? PUNTOS_CJ[a.endpoint] ?? 10 : null;
      const f = mapa.get(k) ?? { dia, proveedor: this.proveedor, endpoint: a.endpoint, accion: this.accion, origen: this.origen, resultado, llamadas: 0, puntos: puntos === null ? null : 0, ms_total: 0, ms_max: 0 };
      f.llamadas += 1;
      if (f.puntos !== null && puntos !== null) f.puntos += puntos;
      f.ms_total += a.ms;
      f.ms_max = Math.max(f.ms_max, a.ms);
      mapa.set(k, f);
    }
    return [...mapa.values()];
  }
  /** Vuelca a la base con un cliente de Supabase (o cualquier objeto con `rpc`). Nunca lanza. */
  async volcar(cliente) {
    if (this.vacio) return true;
    try {
      const r = await cliente.rpc("registrar_llamadas_proveedor", { p_filas: this.filas(), p_cuenta: this.cuenta ? { proveedor: this.proveedor, ...this.cuenta } : null });
      return !r.error;
    } catch {
      return false;
    }
  }
};

// supabase/functions/cj-catalogo/index.ts
var BASE = "https://developers.cjdropshipping.com/api2.0/v1";
var PROVEEDOR = "CJ_DROPSHIPPING";
var PAUSA_MS = 1300;
var DESTINOS_DEFECTO = ["ES", "US", "MX", "GB", "DE", "FR", "IT", "CA", "AU", "BR", "CO", "CL"];
var MAX_COTIZACIONES = 30;
var MAX_ORIGENES = 6;
var FRESCURA_ENVIO_MS = 24 * 36e5;
var CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
var responder = (cuerpo, estado = 200) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, "Content-Type": "application/json" } });
var pausa = (ms) => new Promise((r) => setTimeout(r, ms));
var ahoraIso = () => (/* @__PURE__ */ new Date()).toISOString();
function secretosVistos() {
  return Object.keys(Deno.env.toObject()).filter((n) => /^(CJ|ALI)/i.test(n)).sort();
}
function primerNumero(v) {
  const m = String(v ?? "").match(/\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : 0;
}
function numeroONulo(v) {
  if (v === null || v === void 0 || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function listaDeTextos(v) {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  if (typeof v !== "string" || !v.trim()) return [];
  const t = v.trim();
  if (t.startsWith("[")) {
    try {
      const a = JSON.parse(t);
      if (Array.isArray(a)) return a.map((x) => String(x).trim()).filter(Boolean);
    } catch {
    }
  }
  return t.split(/[;,|]/).map((x) => x.trim()).filter(Boolean);
}
function sinRepetidos(a) {
  return [...new Set(a)];
}
function rangoDias(texto) {
  const m = String(texto ?? "").match(/(\d+)\s*[-–~]\s*(\d+)/);
  if (m) return { min: Number(m[1]), max: Number(m[2]) };
  const u = String(texto ?? "").match(/(\d+)/);
  return u ? { min: Number(u[1]), max: Number(u[1]) } : { min: null, max: null };
}
function extraerLista(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.list)) return data.list;
  if (Array.isArray(data?.content)) {
    return data.content.flatMap((c) => Array.isArray(c?.productList) ? c.productList : c?.pid || c?.id ? [c] : []);
  }
  return [];
}
function normalizarListado(item, pais, nombresCategoria) {
  const id = String(item.id ?? item.pid ?? item.productId ?? "");
  const imagenes = sinRepetidos(listaDeTextos(item.bigImage ?? item.productImage));
  const pedidos = numeroONulo(item.listedNum ?? item.ordersCount);
  const categoriaId = item.categoryId ? String(item.categoryId) : null;
  return {
    provider: PROVEEDOR,
    externalId: id,
    title: String(item.nameEn ?? item.productNameEn ?? item.productName ?? "Producto CJ").slice(0, 250),
    description: String(item.description ?? item.remark ?? "").slice(0, 5e3),
    categoryId: categoriaId,
    categoryName: categoriaId && nombresCategoria.get(categoriaId) || item.threeCategoryName || item.twoCategoryName || item.oneCategoryName || item.categoryName || null,
    imageUrl: imagenes[0] ?? null,
    images: imagenes.slice(0, 8),
    currency: "USD",
    costPrice: primerNumero(item.sellPrice ?? item.nowPrice ?? item.variantSellPrice ?? item.price),
    stock: Number(item.warehouseInventoryNum ?? item.totalVerifiedInventory ?? item.variantStock ?? item.stock ?? 0) || 0,
    ordersCount: pedidos,
    shipFrom: pais,
    // «Envío gratis» ya NO se toma de `addMarkStatus` (marcaba como gratis productos que cotizan 5 USD): lo deduce la base de datos
    // de las cotizaciones guardadas. «Top ventas» se calcula al consultar, por proveedor. Aquí no se afirma ninguna de las dos cosas.
    rawPayload: item,
    sourceUrl: `https://cjdropshipping.com/product/-p-${id}.html`,
    source: "api",
    lastSyncedAt: ahoraIso(),
    updatedAt: ahoraIso()
  };
}
var DICCIONARIO_CJ = {
  telefono: "phone",
  telefonos: "phone",
  movil: "phone",
  moviles: "phone",
  celular: "phone",
  celulares: "phone",
  smartphone: "smartphone",
  funda: "case",
  fundas: "case",
  protector: "protector",
  cargador: "charger",
  cargadores: "charger",
  cable: "cable",
  cables: "cable",
  auricular: "earphone",
  auriculares: "earphones",
  cascos: "headphones",
  altavoz: "speaker",
  altavoces: "speaker",
  bocina: "speaker",
  bocinas: "speaker",
  reloj: "watch",
  relojes: "watch",
  inteligente: "smart",
  tableta: "tablet",
  portatil: "laptop",
  ordenador: "computer",
  computadora: "computer",
  teclado: "keyboard",
  raton: "mouse",
  camara: "camera",
  camaras: "camera",
  luz: "light",
  luces: "lights",
  lampara: "lamp",
  lamparas: "lamp",
  bateria: "battery",
  baterias: "battery",
  soporte: "holder",
  coche: "car",
  carro: "car",
  auto: "car",
  bicicleta: "bike",
  moto: "motorcycle",
  zapato: "shoes",
  zapatos: "shoes",
  zapatilla: "sneakers",
  zapatillas: "sneakers",
  tenis: "sneakers",
  sandalias: "sandals",
  botas: "boots",
  camiseta: "t-shirt",
  camisetas: "t-shirt",
  camisa: "shirt",
  pantalon: "pants",
  pantalones: "pants",
  vestido: "dress",
  vestidos: "dress",
  chaqueta: "jacket",
  abrigo: "coat",
  sudadera: "hoodie",
  gorra: "cap",
  sombrero: "hat",
  bolso: "bag",
  bolsos: "bag",
  mochila: "backpack",
  cartera: "wallet",
  gafas: "glasses",
  lentes: "glasses",
  joya: "jewelry",
  joyas: "jewelry",
  collar: "necklace",
  anillo: "ring",
  anillos: "ring",
  pulsera: "bracelet",
  pendientes: "earrings",
  aretes: "earrings",
  maquillaje: "makeup",
  belleza: "beauty",
  pelo: "hair",
  cabello: "hair",
  unas: "nail",
  crema: "cream",
  perfume: "perfume",
  depiladora: "epilator",
  afeitadora: "shaver",
  masajeador: "massager",
  cocina: "kitchen",
  hogar: "home",
  casa: "home",
  bano: "bathroom",
  dormitorio: "bedroom",
  mueble: "furniture",
  muebles: "furniture",
  cortina: "curtain",
  alfombra: "rug",
  juguete: "toy",
  juguetes: "toys",
  bebe: "baby",
  bebes: "baby",
  nino: "kids",
  ninos: "kids",
  nina: "girls",
  ninas: "girls",
  mujer: "women",
  mujeres: "women",
  hombre: "men",
  hombres: "men",
  mascota: "pet",
  mascotas: "pet",
  perro: "dog",
  perros: "dog",
  gato: "cat",
  gatos: "cat",
  deporte: "sports",
  deportes: "sports",
  gimnasio: "gym",
  yoga: "yoga",
  herramienta: "tool",
  herramientas: "tools",
  jardin: "garden",
  fiesta: "party",
  regalo: "gift",
  regalos: "gift",
  ventilador: "fan",
  inalambrico: "wireless",
  inalambricos: "wireless"
};
var PALABRAS_VACIAS = /* @__PURE__ */ new Set(["de", "del", "la", "el", "los", "las", "para", "con", "y", "en", "un", "una"]);
function traducirParaCj(texto) {
  const palabras = texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ñ/g, "n").split(/\s+/).filter(Boolean);
  const salida = palabras.filter((w) => !PALABRAS_VACIAS.has(w)).map((w) => DICCIONARIO_CJ[w] ?? w);
  return sinRepetidos(salida).join(" ").slice(0, 80);
}
function aplanarCategorias(nodos, ruta = []) {
  const CLAVES_HIJOS = ["categoryFirstList", "categorySecondList", "categoryThirdList", "children", "categoryList", "childCategoryList", "subCategories", "list"];
  const salida = [];
  for (const n of Array.isArray(nodos) ? nodos : []) {
    const nombre = String(n.categoryName ?? n.categoryThirdName ?? n.categorySecondName ?? n.categoryFirstName ?? n.name ?? n.categoryNameEn ?? "").trim();
    const id = String(n.categoryId ?? n.id ?? n.categoryCode ?? "").trim();
    const hijos = CLAVES_HIJOS.flatMap((k) => Array.isArray(n?.[k]) ? n[k] : []);
    const nuevaRuta = nombre ? [...ruta, nombre] : ruta;
    if (id && nombre && !hijos.length) salida.push({ id, nombre, ruta: ruta.join(" › ") });
    if (hijos.length) salida.push(...aplanarCategorias(hijos, nuevaRuta));
  }
  return salida;
}
var slug = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 60);
function inventarioDeCj(datos) {
  const lista = datos ? Array.isArray(datos) ? datos : Array.isArray(datos?.inventories) ? datos.inventories : extraerLista(datos) : [];
  const almacenes = lista.map((w) => ({
    vid: w.vid ?? null,
    almacen: w.areaEn ?? w.warehouseName ?? w.storageName ?? null,
    pais: w.countryCode ?? null,
    total: numeroONulo(w.totalInventoryNum ?? w.totalInventory ?? w.totalNum),
    cj: numeroONulo(w.cjInventoryNum ?? w.cjInventory),
    fabrica: numeroONulo(w.factoryInventoryNum ?? w.factoryInventory)
  }));
  const invVariantes = datos && Array.isArray(datos?.variantInventories) ? datos.variantInventories : [];
  const porPaisStock = /* @__PURE__ */ new Map();
  for (const a of almacenes) if (a.pais) porPaisStock.set(String(a.pais).toUpperCase(), (porPaisStock.get(String(a.pais).toUpperCase()) ?? 0) + (a.total ?? 0));
  const origenes = [...porPaisStock.entries()].map(([pais, total]) => ({ pais, total })).sort((x, y) => y.total - x.total);
  return { almacenes, invVariantes, origenes };
}
function variantesDeCj(variantesCrudas, invVariantes) {
  const stockDeVariante = (vid) => vid ? (invVariantes.find((x) => String(x.vid) === vid)?.inventory ?? []).map((w) => ({ pais: w.countryCode ?? null, total: numeroONulo(w.totalInventory), cj: numeroONulo(w.cjInventory), fabrica: numeroONulo(w.factoryInventory) })) : [];
  return variantesCrudas.map((v) => {
    const vid = v.vid ? String(v.vid) : null;
    return {
      vid,
      nombre: String(v.variantKey ?? v.variantNameEn ?? v.variantName ?? "Variante"),
      nombreCompleto: String(v.variantNameEn ?? v.variantName ?? ""),
      sku: v.variantSku ?? null,
      clave: v.variantKey ?? null,
      precio: numeroONulo(v.variantSellPrice),
      pesoGramos: numeroONulo(v.variantWeight),
      largoMm: numeroONulo(v.variantLength),
      anchoMm: numeroONulo(v.variantWidth),
      altoMm: numeroONulo(v.variantHeight),
      volumen: numeroONulo(v.variantVolume),
      imagen: v.variantImage ?? null,
      propiedad: v.variantProperty ?? null,
      estandar: v.variantStandard ?? null,
      stock: stockDeVariante(vid)
    };
  });
}
async function atender(req, registro) {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ ok: false, error: "Usa POST" }, 405);
  const servicio = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const cuerpo = await req.json().catch(() => ({}));
  let accion = cuerpo?.accion ?? "probar";
  const interna = jwt !== "" && jwt === Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  registro.fijarContexto(accion, interna ? cuerpo?.origen : "administracion");
  if (interna) {
    if (accion !== "importar" && accion !== "envio" && accion !== "refrescar" && accion !== "detalle" && accion !== "buscar" && accion !== "envio_variantes") return responder({ ok: false, error: "Esta acción no está permitida por la vía interna" }, 403);
  } else {
    const { data: auth } = await servicio.auth.getUser(jwt);
    const uid = auth?.user?.id;
    if (!uid) return responder({ ok: false, error: "Sesión no válida" }, 401);
    const { data: yo } = await servicio.from("User").select("role").eq("id", uid).maybeSingle();
    if (yo?.role !== "ADMIN") return responder({ ok: false, error: "Solo el administrador puede usar el catálogo de proveedores" }, 403);
    if (accion === "importar" || accion === "refrescar") return responder({ ok: false, error: "Esta acción solo se pide desde las funciones internas (importar-enlace y monitor-proveedor)" }, 403);
  }
  const claveCruda = Deno.env.get("CJ_API_KEY") ?? "";
  const apiKey = claveCruda.trim().replace(/^["']|["']$/g, "");
  const diagnostico = {
    secretoCjApiKey: Boolean(apiKey),
    secretosVistos: secretosVistos(),
    formaClave: { longitud: apiKey.length, tieneEspaciosOSaltos: /\s/.test(claveCruda.trim()), contieneArrobaApi: apiKey.includes("@api@"), sobrabanEspaciosAlBorde: claveCruda !== claveCruda.trim() }
  };
  if (!apiKey) return responder({ ok: false, error: "Falta el secreto CJ_API_KEY en las funciones de Supabase", ...diagnostico });
  const { data: fila0 } = await servicio.from("PlatformCredential").select("*").eq("provider", PROVEEDOR).maybeSingle();
  let fila = fila0;
  if (!fila) {
    const { data: nueva, error } = await servicio.from("PlatformCredential").insert({ provider: PROVEEDOR, label: "CJ Dropshipping (secretos de Supabase)", credentialsEnc: "ENTORNO", settings: {} }).select("*").single();
    if (error) return responder({ ok: false, error: `No se pudo crear la fila del proveedor: ${error.message}` });
    fila = nueva;
  }
  let ajustes = fila.settings ?? {};
  let llamadas = 0;
  let ultimaLlamada = Number(ajustes.ultimaLlamada) || 0;
  const guardarAjustes = async (extra) => {
    ajustes = { ...ajustes, ...extra };
    await servicio.from("PlatformCredential").update({ settings: ajustes, updatedAt: ahoraIso() }).eq("provider", PROVEEDOR);
  };
  const marcarError = async (mensaje) => {
    await servicio.from("PlatformCredential").update({ status: "ERROR", lastError: mensaje.slice(0, 500), lastTestAt: ahoraIso(), updatedAt: ahoraIso() }).eq("provider", PROVEEDOR);
    await guardarAjustes({ ultimaLlamada });
  };
  async function http(url, init = {}) {
    const espera = ultimaLlamada + PAUSA_MS - Date.now();
    if (espera > 0) await pausa(espera);
    const control = new AbortController();
    const t = setTimeout(() => control.abort(), 25e3);
    try {
      const inicioLlamada = Date.now();
      let res;
      try {
        res = await fetch(url, { ...init, signal: control.signal });
      } catch (e) {
        registro.anotar({ endpoint: url, ok: false, ms: Date.now() - inicioLlamada });
        throw e;
      }
      const json = await res.json().catch(() => ({}));
      const limite = res.status === 429 || /too many|limit/i.test(String(json?.message ?? ""));
      registro.anotar({ endpoint: url, ok: res.ok && json?.result !== false, limite, ms: Date.now() - inicioLlamada });
      registro.puntosDeCuenta(json?.pointsInfo);
      return { res, json };
    } finally {
      ultimaLlamada = Date.now();
      llamadas += 1;
      clearTimeout(t);
    }
  }
  let token;
  let tokenReutilizado = false;
  if (ajustes.accessToken && ajustes.accessTokenExpira && new Date(ajustes.accessTokenExpira).getTime() > Date.now() + 864e5) {
    token = String(ajustes.accessToken);
    tokenReutilizado = true;
  } else {
    const { res, json } = await http(`${BASE}/authentication/getAccessToken`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ apiKey }) });
    if (!json?.result || !json?.data?.accessToken) {
      const mensaje = `CJ rechazó la clave: ${String(json?.message ?? `HTTP ${res.status}`)}`;
      await marcarError(mensaje);
      return responder({ ok: false, error: mensaje, codigoCj: json?.code ?? null, ...diagnostico });
    }
    token = String(json.data.accessToken);
    await guardarAjustes({ accessToken: token, accessTokenExpira: json.data.accessTokenExpiryDate ?? null, refreshToken: json.data.refreshToken ?? null });
  }
  async function cj(ruta, opc = {}, intento = 1) {
    const url = new URL(`${BASE}${ruta}`);
    for (const [k, v] of Object.entries(opc.consulta ?? {})) if (v !== void 0 && v !== "") url.searchParams.set(k, String(v));
    const { res, json } = await http(url.toString(), {
      method: opc.metodo ?? "GET",
      headers: { "CJ-Access-Token": token, "Content-Type": "application/json" },
      body: opc.cuerpo ? JSON.stringify(opc.cuerpo) : void 0
    });
    if (json?.result === false || !res.ok) {
      const mensaje = String(json?.message ?? `HTTP ${res.status}`);
      if ((res.status === 429 || /too many requests/i.test(mensaje)) && intento < 3) {
        await pausa(2500 * intento);
        return await cj(ruta, opc, intento + 1);
      }
      return { ok: false, datos: null, mensaje, codigo: json?.code ?? null };
    }
    return { ok: true, datos: json?.data ?? json, mensaje: "", codigo: null };
  }
  const nombresDeCategorias = async () => {
    const mapa = /* @__PURE__ */ new Map();
    const { data } = await servicio.from("CatalogCategory").select("externalId,name").eq("provider", PROVEEDOR).limit(5e3);
    for (const c of data ?? []) mapa.set(String(c.externalId), String(c.name));
    return mapa;
  };
  const cerrarOk = async (extra) => {
    await servicio.from("PlatformCredential").update({ status: "CONNECTED", lastError: null, lastTestAt: ahoraIso(), usedThisMonth: (fila.usedThisMonth ?? 0) + llamadas, updatedAt: ahoraIso() }).eq("provider", PROVEEDOR);
    await guardarAjustes({ ultimaLlamada });
    return responder({ ok: true, tokenReutilizado, llamadasACj: llamadas, ...extra, ...diagnostico });
  };
  if (fila.monthlyQuota && fila.usedThisMonth >= fila.monthlyQuota) {
    return responder({ ok: false, error: `Cuota mensual agotada (${fila.usedThisMonth}/${fila.monthlyQuota})`, ...diagnostico });
  }
  if (accion === "probar") {
    return await cerrarOk({ mensaje: "Clave de CJ válida: se obtuvo el token" });
  }
  if (accion === "categorias") {
    const r = await cj("/product/getCategory");
    if (!r.ok) {
      await marcarError(`CJ respondió con error: ${r.mensaje}`);
      return responder({ ok: false, error: `CJ respondió con error: ${r.mensaje}`, ...diagnostico });
    }
    const d = r.datos;
    const raices = d?.categoryFirstList ?? d?.categoryList ?? d?.categories ?? d?.list ?? d ?? [];
    const hojas = aplanarCategorias(Array.isArray(raices) ? raices : []);
    if (!hojas.length) return responder({ ok: false, error: "CJ devolvió las categorías en un formato que no se pudo leer", formaDatos: Object.keys(d ?? {}), ...diagnostico });
    const filas = hojas.map((h, i) => ({ provider: PROVEEDOR, externalId: h.id, name: h.nombre, slug: slug(h.nombre), parentName: h.ruta || null, sortOrder: i, updatedAt: ahoraIso() }));
    for (let i = 0; i < filas.length; i += 300) {
      const { error } = await servicio.from("CatalogCategory").upsert(filas.slice(i, i + 300), { onConflict: "provider,externalId" });
      if (error) return responder({ ok: false, error: `No se pudieron guardar las categorías: ${error.message}`, ...diagnostico });
    }
    const { data: items } = await servicio.from("CatalogItem").select("id,categoryId").eq("provider", PROVEEDOR).not("categoryId", "is", null).limit(5e3);
    const mapa = new Map(hojas.map((h) => [h.id, h.nombre]));
    let actualizados = 0;
    for (const it of items ?? []) {
      const nombre = mapa.get(String(it.categoryId));
      if (nombre) {
        await servicio.from("CatalogItem").update({ categoryName: nombre }).eq("id", it.id);
        actualizados += 1;
      }
    }
    return await cerrarOk({ mensaje: `${filas.length} categorías guardadas · ${actualizados} productos con su categoría`, categorias: filas.length, productosActualizados: actualizados });
  }
  if (accion === "descargar") {
    const tamano = Math.max(1, Math.min(Number(cuerpo?.tamano ?? 50), 100));
    const paginas = Math.max(1, Math.min(Number(cuerpo?.paginas ?? 1), 5));
    const desde = Math.max(1, Number(cuerpo?.paginaInicial ?? 1));
    const pais = cuerpo?.pais ? String(cuerpo.pais).toUpperCase().slice(0, 2) : null;
    const palabra = cuerpo?.palabra ? traducirParaCj(String(cuerpo.palabra).trim().slice(0, 80)) || void 0 : void 0;
    const categoryId = cuerpo?.categoryId ? String(cuerpo.categoryId) : void 0;
    const orden = Number.isFinite(Number(cuerpo?.orden)) && cuerpo?.orden !== void 0 ? Number(cuerpo.orden) : 1;
    const nombres = await nombresDeCategorias();
    let recibidos = 0;
    let guardados = 0;
    let nuevos = 0;
    let actualizados = 0;
    let hayMas = true;
    let totalRegistros = null;
    let primeraForma = [];
    const avisos = [];
    for (let p = desde; p < desde + paginas; p += 1) {
      const r = await cj("/product/listV2", {
        consulta: { page: p, size: tamano, countryCode: pais ?? void 0, orderBy: palabra ? 0 : orden, sort: "desc", keyWord: palabra, categoryId }
      });
      if (!r.ok) {
        const mensaje = `CJ respondió con error en la página ${p}: ${r.mensaje}`;
        if (p === desde) {
          await marcarError(mensaje);
          return responder({ ok: false, error: mensaje, codigoCj: r.codigo, ...diagnostico });
        }
        avisos.push(mensaje);
        break;
      }
      const d = r.datos;
      if (p === desde) {
        primeraForma = Object.keys(d ?? {});
        totalRegistros = numeroONulo(d?.totalRecords ?? d?.total);
      }
      const lista = extraerLista(d);
      recibidos += lista.length;
      const filas = lista.map((i) => normalizarListado(i, pais, nombres)).filter((f) => f.externalId);
      if (filas.length) {
        const g = await guardarListado(servicio, PROVEEDOR, filas);
        if (g.error) {
          await marcarError(`No se pudo guardar el catálogo: ${g.error}`);
          return responder({ ok: false, error: `No se pudo guardar el catálogo: ${g.error}`, ...diagnostico });
        }
        guardados += filas.length;
        nuevos += g.nuevos;
        actualizados += g.actualizados;
        if (pais) await servicio.rpc("catalogo_anadir_almacen", { p_provider: PROVEEDOR, p_ids: filas.map((f) => f.externalId), p_almacen: pais });
      }
      if (lista.length < tamano) {
        hayMas = false;
        break;
      }
    }
    return await cerrarOk({
      mensaje: `${recibidos} recibidos de CJ · ${nuevos} nuevos · ${actualizados} ya estaban`,
      recibidos,
      guardados,
      nuevos,
      actualizados,
      hayMas,
      palabraEnviada: palabra ?? null,
      totalEnCj: totalRegistros,
      avisos,
      forma: { claves: primeraForma }
    });
  }
  if (accion === "buscar") {
    const original = String(cuerpo?.palabra ?? "").trim().slice(0, 80);
    if (original.length < 2) return responder({ ok: false, error: "Escribe al menos 2 letras para buscar", ...diagnostico });
    const palabra = traducirParaCj(original);
    const pagina = Math.max(1, Math.min(Number(cuerpo?.pagina ?? 1) || 1, 50));
    const tamano = Math.max(10, Math.min(Number(cuerpo?.tamano ?? 24) || 24, 40));
    const r = await cj("/product/listV2", { consulta: { page: pagina, size: tamano, orderBy: 0, sort: "desc", keyWord: palabra } });
    if (!r.ok) {
      await marcarError(`CJ respondió con error al buscar: ${r.mensaje}`);
      return responder({ ok: false, error: `CJ no pudo hacer la búsqueda: ${r.mensaje}`, llamadasACj: llamadas, ...diagnostico });
    }
    const nombres = await nombresDeCategorias();
    const listaCj = extraerLista(r.datos);
    const resultados = listaCj.map((i) => normalizarListado(i, null, nombres)).filter((f) => f.externalId).map((f) => ({
      externalId: f.externalId,
      titulo: f.title,
      imagen: f.imageUrl,
      precioUsd: f.costPrice > 0 ? f.costPrice : null,
      popularidad: f.ordersCount,
      categoria: f.categoryName,
      stock: f.stock > 0 ? f.stock : null,
      url: f.sourceUrl
    }));
    const total = numeroONulo(r.datos?.totalRecords ?? r.datos?.total);
    return await cerrarOk({ mensaje: `${resultados.length} resultados`, buscado: palabra, pagina, total, hayMas: listaCj.length >= tamano, resultados });
  }
  if (accion === "refrescar") {
    const ids = (Array.isArray(cuerpo?.ids) ? cuerpo.ids : []).map(String).slice(0, 3);
    if (!ids.length) return responder({ ok: false, error: "Indica al menos un artículo", ...diagnostico });
    const { data: items } = await servicio.from("CatalogItem").select("id,externalId,title").eq("provider", PROVEEDOR).in("id", ids);
    const informe = [];
    for (const item of items ?? []) {
      const pid = String(item.externalId);
      const { data: previa } = await servicio.from("CatalogItemDetail").select("ficha").eq("itemId", item.id).maybeSingle();
      const ficha = previa?.ficha;
      if (!Array.isArray(ficha?.variantes) || !ficha.variantes.length) {
        informe.push({ id: item.id, ok: false, error: "Todavía no tiene la ficha completa" });
        continue;
      }
      let rv = await cj("/product/variant/query", { consulta: { pid } });
      if (!rv.ok) rv = await cj("/product/variant/queryByPid", { consulta: { pid } });
      if (!rv.ok) {
        informe.push({ id: item.id, ok: false, error: `Variantes: ${rv.mensaje}` });
        continue;
      }
      const variantesCrudas = Array.isArray(rv.datos) ? rv.datos : extraerLista(rv.datos);
      if (!variantesCrudas.length) {
        informe.push({ id: item.id, ok: false, posibleRetirada: true, error: "CJ no devolvió ninguna variante: puede que el producto ya no exista" });
        continue;
      }
      const ri = await cj("/product/stock/getInventoryByPid", { consulta: { pid } });
      if (!ri.ok) {
        informe.push({ id: item.id, ok: false, error: `Inventario: ${ri.mensaje}` });
        continue;
      }
      const { almacenes, invVariantes, origenes } = inventarioDeCj(ri.datos);
      const nuevas = variantesDeCj(variantesCrudas, invVariantes);
      const cambios = compararVariantes(vigilarVariantes(ficha.variantes), vigilarVariantes(nuevas));
      const precios = nuevas.map((v) => v.precio).filter((p) => p !== null);
      ficha.variantes = nuevas;
      ficha.origenes = origenes;
      ficha.almacenes = almacenes.filter((a) => !a.vid);
      if (precios.length) ficha.precio = { ...ficha.precio ?? {}, moneda: "USD", min: Math.min(...precios), max: Math.max(...precios) };
      ficha.fuentes = { ...ficha.fuentes ?? {}, variantes: true, inventario: true };
      ficha.actualizado = ahoraIso();
      const { error: eDet } = await servicio.from("CatalogItemDetail").update({ ficha, fetchedAt: ahoraIso() }).eq("itemId", item.id);
      if (eDet) {
        informe.push({ id: item.id, ok: false, error: `No se pudo guardar la ficha: ${eDet.message}` });
        continue;
      }
      for (const o of origenes) if ((o.total ?? 0) > 0 && o.pais) await servicio.rpc("catalogo_anadir_almacen", { p_provider: PROVEEDOR, p_ids: [pid], p_almacen: String(o.pais).toUpperCase() });
      const tarjeta = { updatedAt: ahoraIso(), lastSyncedAt: ahoraIso() };
      if (precios.length) tarjeta.costPrice = Math.min(...precios);
      if (origenes.length) tarjeta.stock = origenes.reduce((a, o) => a + (o.total ?? 0), 0);
      await servicio.from("CatalogItem").update(tarjeta).eq("id", item.id);
      informe.push({ id: item.id, ok: true, titulo: ficha.titulo ?? item.title, variantes: nuevas.length, cambios });
    }
    return await cerrarOk({ mensaje: `${informe.filter((i) => i.ok).length} de ${informe.length} productos revisados`, informe });
  }
  let consultaPrevia = null;
  let filaNuevaId = null;
  let actualizarTarjeta = false;
  if (accion === "importar") {
    const pid = String(cuerpo?.pid ?? "").trim();
    if (!/^[0-9A-Za-z][0-9A-Za-z-]{6,62}$/.test(pid)) return responder({ ok: false, error: "El identificador del producto de CJ no es válido", ...diagnostico });
    const q = await cj("/product/query", { consulta: { pid } });
    const prod = q.ok ? q.datos ?? {} : {};
    if (!q.ok || !(prod.productNameEn ?? prod.nameEn ?? prod.productName)) {
      return await cerrarFallo(q.ok ? "CJ no devolvió datos de ese producto: puede estar retirado o el enlace no es de un producto." : `CJ no pudo darme ese producto: ${q.mensaje}`);
    }
    consultaPrevia = { pid, datos: prod };
    const { data: existente } = await servicio.from("CatalogItem").select("id").eq("provider", PROVEEDOR).eq("externalId", pid).maybeSingle();
    let idItem = existente?.id;
    if (!idItem) {
      const nuevo = normalizarListado({ ...prod, id: String(prod.pid ?? pid), nameEn: prod.productNameEn ?? prod.nameEn ?? prod.productName, bigImage: prod.productImage ?? prod.bigImage }, null, await nombresDeCategorias());
      nuevo.externalId = pid;
      nuevo.categoryName = String(prod.categoryName ?? "").split(/[>/]/).map((x) => x.trim()).filter(Boolean).pop() ?? nuevo.categoryName;
      const { data: creado, error: eNuevo } = await servicio.from("CatalogItem").insert(nuevo).select("id").single();
      if (eNuevo || !creado) return await cerrarFallo(`No se pudo guardar el producto en el catálogo: ${eNuevo?.message ?? "sin respuesta"}`);
      idItem = creado.id;
      filaNuevaId = idItem;
    }
    cuerpo.ids = [idItem];
    actualizarTarjeta = true;
    accion = "detalle";
  }
  async function cerrarFallo(mensaje) {
    await servicio.from("PlatformCredential").update({ usedThisMonth: (fila.usedThisMonth ?? 0) + llamadas, updatedAt: ahoraIso() }).eq("provider", PROVEEDOR);
    await guardarAjustes({ ultimaLlamada });
    return responder({ ok: false, error: mensaje, llamadasACj: llamadas, ...diagnostico });
  }
  if (accion === "detalle") {
    const ids = (Array.isArray(cuerpo?.ids) ? cuerpo.ids : []).map(String).slice(0, 3);
    if (!ids.length) return responder({ ok: false, error: "Indica al menos un artículo", ...diagnostico });
    const { data: items } = await servicio.from("CatalogItem").select("id,externalId,title,images,description").eq("provider", PROVEEDOR).in("id", ids);
    const informe = [];
    for (const item of items ?? []) {
      const pid = String(item.externalId);
      const avisos = [];
      const crudo = {};
      const q = consultaPrevia && consultaPrevia.pid === pid ? { ok: true, datos: consultaPrevia.datos, mensaje: "", codigo: null } : await cj("/product/query", { consulta: { pid } });
      if (!q.ok) {
        informe.push({ id: item.id, ok: false, error: `Detalle: ${q.mensaje}` });
        continue;
      }
      const prod = q.datos ?? {};
      crudo.producto = prod;
      let rv = await cj("/product/variant/query", { consulta: { pid } });
      if (!rv.ok) rv = await cj("/product/variant/queryByPid", { consulta: { pid } });
      const variantesCrudas = rv.ok ? Array.isArray(rv.datos) ? rv.datos : extraerLista(rv.datos) : [];
      if (!rv.ok) avisos.push(`Variantes: ${rv.mensaje}`);
      crudo.variantes = rv.ok ? rv.datos : { error: rv.mensaje };
      const ri = await cj("/product/stock/getInventoryByPid", { consulta: { pid } });
      if (!ri.ok) avisos.push(`Inventario: ${ri.mensaje}`);
      crudo.inventario = ri.ok ? ri.datos : { error: ri.mensaje };
      const { data: previa } = await servicio.from("CatalogItemDetail").select("ficha,raw").eq("itemId", item.id).maybeSingle();
      const envioPrevio = previa?.ficha?.envio ?? { porOrigen: {} };
      const rr = await cj("/product/productComments", { consulta: { pid, pageNum: 1, pageSize: 20 } });
      if (!rr.ok) avisos.push(`Reseñas: ${rr.mensaje}`);
      crudo.resenas = rr.ok ? rr.datos : { error: rr.mensaje };
      const listaResenas = rr.ok ? extraerLista(rr.datos) : [];
      const resenas = listaResenas.map((c) => ({
        usuario: c.commentUser ?? c.userName ?? null,
        pais: c.countryCode ?? null,
        puntuacion: numeroONulo(c.score),
        fecha: c.commentDate ?? null,
        texto: String(c.comment ?? c.content ?? ""),
        fotos: listaDeTextos(c.commentUrls)
      }));
      const puntuadas = resenas.filter((r) => r.puntuacion !== null);
      const media = puntuadas.length ? Math.round(puntuadas.reduce((a, r) => a + r.puntuacion, 0) / puntuadas.length * 100) / 100 : null;
      const totalResenas = numeroONulo(rr.ok ? rr.datos?.total : null) ?? resenas.length;
      const { almacenes, invVariantes, origenes } = inventarioDeCj(ri.ok ? ri.datos : null);
      const imagenes = sinRepetidos([...listaDeTextos(prod.productImageSet), ...listaDeTextos(prod.productImage), ...listaDeTextos(prod.bigImage)]);
      const variantes = variantesDeCj(variantesCrudas, invVariantes);
      const precios = variantes.map((v) => v.precio).filter((p) => p !== null);
      const ficha = {
        proveedor: PROVEEDOR,
        pid,
        sku: prod.productSku ?? prod.sku ?? null,
        titulo: String(prod.productNameEn ?? prod.nameEn ?? item.title),
        categoria: { id: prod.categoryId ?? null, ruta: String(prod.categoryName ?? "").split("/").map((x) => x.trim()).filter(Boolean) },
        imagenes,
        descripcionHtml: String(prod.description ?? item.description ?? ""),
        peso: { gramos: numeroONulo(prod.productWeight), conEmbalaje: prod.packingWeight ?? null },
        materiales: listaDeTextos(prod.materialNameEnSet ?? prod.materialNameEn ?? prod.materialName),
        embalaje: listaDeTextos(prod.packingNameEnSet ?? prod.packingNameEn ?? prod.packingName),
        caracteristicasEnvio: listaDeTextos(prod.productProEnSet ?? prod.productProEn ?? prod.productPro),
        // p. ej. HAVE_LIQUID, HAVE_BATTERY
        opcionesProducto: listaDeTextos(prod.productKeyEn ?? prod.productKey),
        // p. ej. Color, Talla
        precioSugeridoCj: prod.suggestSellPrice ?? null,
        proveedorCj: prod.supplierName ?? null,
        videos: listaDeTextos(prod.productVideo),
        unidad: prod.productUnit ?? null,
        tipo: prod.productType ?? null,
        // p. ej. SUPPLIER_SHIPPED_PRODUCT
        precio: { moneda: "USD", min: precios.length ? Math.min(...precios) : numeroONulo(prod.sellPrice), max: precios.length ? Math.max(...precios) : numeroONulo(prod.sellPrice) },
        variantes,
        almacenes: almacenes.filter((a) => !a.vid),
        origenes,
        envio: envioPrevio,
        resenas: { total: totalResenas, media, lista: resenas },
        enlace: `https://cjdropshipping.com/product/-p-${pid}.html`,
        fuentes: { detalle: true, variantes: rv.ok, inventario: ri.ok, resenas: rr.ok },
        avisos,
        actualizado: ahoraIso()
      };
      const { error: eDet } = await servicio.from("CatalogItemDetail").upsert({ itemId: item.id, ficha, raw: { ...previa?.raw ?? {}, ...crudo }, fetchedAt: ahoraIso() }, { onConflict: "itemId" });
      if (eDet) {
        if (filaNuevaId && filaNuevaId === item.id) await servicio.from("CatalogItem").delete().eq("id", item.id);
        informe.push({ id: item.id, ok: false, error: `No se pudo guardar la ficha: ${eDet.message}` });
        continue;
      }
      for (const o of origenes) if ((o.total ?? 0) > 0 && o.pais) await servicio.rpc("catalogo_anadir_almacen", { p_provider: PROVEEDOR, p_ids: [String(item.externalId)], p_almacen: String(o.pais).toUpperCase() });
      const cambios = { updatedAt: ahoraIso() };
      if (imagenes.length) {
        cambios.images = imagenes.slice(0, 12);
        cambios.imageUrl = imagenes[0];
      }
      if (ficha.descripcionHtml) cambios.description = ficha.descripcionHtml.slice(0, 5e3);
      if (media !== null) cambios.rating = media;
      if (actualizarTarjeta) {
        if (ficha.titulo) cambios.title = ficha.titulo.slice(0, 250);
        if (precios.length) cambios.costPrice = Math.min(...precios);
        const stockTotalCj = origenes.reduce((a, o) => a + (o.total ?? 0), 0);
        if (origenes.length) cambios.stock = stockTotalCj;
      }
      await servicio.from("CatalogItem").update(cambios).eq("id", item.id);
      informe.push({
        id: item.id,
        ok: true,
        titulo: ficha.titulo,
        imagenes: imagenes.length,
        variantes: variantes.length,
        almacenes: almacenes.length,
        origenes: origenes.map((o) => `${o.pais}:${o.total}`),
        resenas: resenas.length,
        avisos
      });
    }
    return await cerrarOk({ mensaje: `${informe.filter((i) => i.ok).length} de ${informe.length} fichas completadas`, informe });
  }
  if (accion === "envio_variantes") {
    const id = String(cuerpo?.id ?? "");
    const pedidas = [...new Set((Array.isArray(cuerpo?.vids) ? cuerpo.vids : []).map((v) => String(v)))].slice(0, 40);
    const paises = [...new Set((Array.isArray(cuerpo?.paises) ? cuerpo.paises : []).map((p) => String(p).toUpperCase().slice(0, 2)))].filter((p) => /^[A-Z]{2}$/.test(p) && p !== "CU").slice(0, 12);
    if (!id || !pedidas.length || !paises.length) return responder({ ok: false, error: "Indica el artículo, las variantes y los países", ...diagnostico });
    const cantidad = Math.max(1, Math.min(Math.floor(Number(cuerpo?.cantidad ?? 1)) || 1, 99));
    const { data: det } = await servicio.from("CatalogItemDetail").select("ficha,raw").eq("itemId", id).maybeSingle();
    if (!det || !Array.isArray(det.ficha?.variantes)) return responder({ ok: false, error: "Primero hay que completar la ficha de este artículo", ...diagnostico });
    const ficha = det.ficha;
    ficha.envio = { ...ficha.envio ?? {}, porOrigen: { ...ficha.envio?.porOrigen ?? {} }, porVariante: { ...ficha.envio?.porVariante ?? {} }, porCantidad: { ...ficha.envio?.porCantidad ?? {} } };
    const almacenDe = (vid) => {
      if (cantidad === 1) return ficha.envio.porVariante[vid] = { ...ficha.envio.porVariante[vid] ?? {} };
      const porN = ficha.envio.porCantidad[vid] = { ...ficha.envio.porCantidad[vid] ?? {} };
      return porN[String(cantidad)] = { ...porN[String(cantidad)] ?? {} };
    };
    const frescaN = (vid, origen, pais) => Object.entries(ficha.envio.porCantidad?.[vid]?.[String(cantidad)] ?? {}).some(([o, m]) => (origen === null || o === origen) && m?.[pais] && Date.now() - Date.parse(m[pais].actualizado) < 24 * 36e5);
    const crudo = { ...det.raw?.envioVariantes ?? {} };
    const fresca = (c) => c.actualizado !== null && Date.now() - Date.parse(c.actualizado) < FRESCURA_ENVIO_MS;
    const avisos = [];
    const sinEnvio = [];
    let hechas = 0;
    for (const idVar of pedidas) {
      const v = varianteDe(ficha, idVar);
      if (!v?.vid) {
        avisos.push(`La variante ${idVar} no está en la ficha`);
        continue;
      }
      const origenes = [...stockPorOrigen(v, "cj").origenes].filter(([o, n]) => n > 0 && /^[A-Z]{2}$/.test(o)).map(([o]) => o).slice(0, MAX_ORIGENES);
      if (!origenes.length) {
        avisos.push(`«${v.nombre ?? v.vid}» no tiene existencias en ningún almacén: no se cotiza`);
        continue;
      }
      for (const pais of paises) {
        const yaExactas = envioExactoDeVariante(ficha, v, new Set(origenes))[pais] ?? [];
        for (const origen of origenes) {
          if (cantidad === 1 ? yaExactas.some((c) => c.origen === origen && fresca(c)) : frescaN(String(v.vid), origen, pais)) continue;
          if (hechas >= MAX_COTIZACIONES) {
            if (!avisos.some((a) => a.startsWith("Se alcanzó"))) avisos.push(`Se alcanzó el máximo de ${MAX_COTIZACIONES} cotizaciones por vez: vuelve a pedirlo para seguir`);
            break;
          }
          const rf = await cj("/logistic/freightCalculate", { metodo: "POST", cuerpo: { startCountryCode: origen, endCountryCode: pais, products: [{ quantity: cantidad, vid: String(v.vid) }] } });
          hechas += 1;
          crudo[`${v.vid}:${origen}:${pais}:${cantidad}`] = rf.ok ? rf.datos : { error: rf.mensaje };
          const opciones = rf.ok ? (Array.isArray(rf.datos) ? rf.datos : [rf.datos]).filter(Boolean).map((o) => {
            const dias = rangoDias(o.logisticAging ?? o.aging ?? o.arrivalTime);
            const nombre = String(o.logisticName ?? o.name ?? "Envío CJ");
            return { nombre, codigo: o.logisticName ? String(o.logisticName) : null, precio: numeroONulo(o.logisticPrice ?? o.price ?? o.postage), diasMin: dias.min, diasMax: dias.max, textoDias: o.logisticAging ?? o.aging ?? o.arrivalTime ?? null };
          }) : [];
          const porVid = almacenDe(String(v.vid));
          porVid[origen] = { ...porVid[origen] ?? {}, [pais]: { actualizado: ahoraIso(), opciones, ...rf.ok ? {} : { error: rf.mensaje } } };
          if (!opciones.length) sinEnvio.push(`${v.nombre ?? v.vid} desde ${origen} → ${pais}`);
        }
      }
    }
    const { error: eEnv } = await servicio.from("CatalogItemDetail").update({ ficha, raw: { ...det.raw ?? {}, envioVariantes: crudo } }).eq("itemId", id);
    if (eEnv) return responder({ ok: false, error: `No se pudo guardar el envío: ${eEnv.message}`, ...diagnostico });
    return await cerrarOk({ mensaje: `${hechas} cotizaciones exactas nuevas`, cotizadas: hechas, sinEnvio, avisos });
  }
  if (accion === "envio") {
    const id = String((Array.isArray(cuerpo?.ids) ? cuerpo.ids[0] : cuerpo?.id) ?? "");
    if (!id) return responder({ ok: false, error: "Indica el artículo", ...diagnostico });
    const destinos = (Array.isArray(cuerpo?.paises) && cuerpo.paises.length ? cuerpo.paises : DESTINOS_DEFECTO).map((p) => String(p).toUpperCase().slice(0, 2));
    const { data: det } = await servicio.from("CatalogItemDetail").select("ficha,raw").eq("itemId", id).maybeSingle();
    if (!det) return responder({ ok: false, error: "Primero hay que completar la ficha de este artículo", ...diagnostico });
    const ficha = det.ficha ?? {};
    const variantes = (ficha.variantes ?? []).filter((v) => v?.vid);
    if (!variantes.length) return responder({ ok: false, error: "El artículo no tiene variantes con identificador para cotizar", ...diagnostico });
    const vid = String(cuerpo?.vid ?? [...variantes].sort((a, b) => (a.precio ?? 1e9) - (b.precio ?? 1e9))[0].vid);
    const pedidos = Array.isArray(cuerpo?.origenes) ? cuerpo.origenes.map((p) => String(p).toUpperCase().slice(0, 2)) : [];
    const conStock = (ficha.origenes ?? []).filter((o) => (o.total ?? 0) > 0).map((o) => String(o.pais));
    const origenes = (pedidos.length ? pedidos : conStock.length ? conStock : ["CN"]).slice(0, MAX_ORIGENES);
    const forzar = cuerpo?.forzar === true;
    const envio = { origen: ficha.envio?.origen ?? null, porOrigen: { ...ficha.envio?.porOrigen ?? {} } };
    const crudoEnvio = { ...det.raw?.envio ?? {} };
    const avisos = [];
    let hechas = 0;
    for (const origen of origenes) {
      envio.porOrigen[origen] = { ...envio.porOrigen[origen] ?? {} };
      crudoEnvio[origen] = { ...crudoEnvio[origen] ?? {} };
      for (const destino of destinos) {
        const previa = envio.porOrigen[origen][destino];
        if (!forzar && previa && Date.now() - new Date(previa.actualizado).getTime() < FRESCURA_ENVIO_MS && !(previa.error && /too many/i.test(previa.error))) continue;
        if (hechas >= MAX_COTIZACIONES) {
          if (!avisos.length) avisos.push(`Se alcanzó el máximo de ${MAX_COTIZACIONES} cotizaciones por vez: vuelve a pulsar para seguir con lo que falta`);
          break;
        }
        const rf = await cj("/logistic/freightCalculate", { metodo: "POST", cuerpo: { startCountryCode: origen, endCountryCode: destino, products: [{ quantity: 1, vid }] } });
        hechas += 1;
        if (!rf.ok) {
          envio.porOrigen[origen][destino] = { variante: vid, actualizado: ahoraIso(), opciones: [], error: rf.mensaje };
          crudoEnvio[origen][destino] = { error: rf.mensaje };
          continue;
        }
        crudoEnvio[origen][destino] = rf.datos;
        const opciones = (Array.isArray(rf.datos) ? rf.datos : [rf.datos]).filter(Boolean).map((o) => {
          const dias = rangoDias(o.logisticAging ?? o.aging ?? o.arrivalTime);
          return { nombre: String(o.logisticName ?? o.name ?? "Envío CJ"), precio: numeroONulo(o.logisticPrice ?? o.price ?? o.postage), diasMin: dias.min, diasMax: dias.max, textoDias: o.logisticAging ?? o.aging ?? o.arrivalTime ?? null };
        });
        envio.porOrigen[origen][destino] = { variante: vid, actualizado: ahoraIso(), opciones };
      }
    }
    ficha.envio = envio;
    const { error: eEnv } = await servicio.from("CatalogItemDetail").update({ ficha, raw: { ...det.raw ?? {}, envio: crudoEnvio }, fetchedAt: ahoraIso() }).eq("itemId", id);
    if (eEnv) return responder({ ok: false, error: `No se pudo guardar el envío: ${eEnv.message}`, ...diagnostico });
    const resumen = Object.fromEntries(
      origenes.map((o) => {
        const con = [];
        const sin = [];
        const faltan = [];
        for (const d of destinos) {
          const x = envio.porOrigen[o]?.[d];
          if (!x) faltan.push(d);
          else if (x.error || !x.opciones.length) sin.push(d);
          else {
            const precios = x.opciones.map((p) => p.precio).filter((p) => p !== null);
            const dMin = Math.min(...x.opciones.map((p) => p.diasMin ?? 999));
            const dMax = Math.max(...x.opciones.map((p) => p.diasMax ?? 0));
            con.push(`${d} (${x.opciones.length} ${x.opciones.length === 1 ? "método" : "métodos"}, desde ${precios.length ? Math.min(...precios).toFixed(2) : "?"} USD, ${dMin === 999 ? "?" : dMin}-${dMax || "?"} días)`);
          }
        }
        return [o, { conServicio: con, sinServicio: sin, pendientes: faltan }];
      })
    );
    return await cerrarOk({ mensaje: `${hechas} cotizaciones nuevas (almacenes ${origenes.join(", ")} → ${destinos.length} destinos)`, resumen, avisos });
  }
  return responder({ ok: false, error: `Acción desconocida: ${accion}`, ...diagnostico });
}
Deno.serve(async (req) => {
  const registro = new RegistroLlamadas("CJ_DROPSHIPPING");
  try {
    return await atender(req, registro);
  } finally {
    await guardarAlTerminar(registro, () => createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } }));
  }
});
