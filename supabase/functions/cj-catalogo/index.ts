/**
 * cj-catalogo — Catálogo de CJ Dropshipping (API v2) hacia las tablas CatalogItem, CatalogCategory y CatalogItemDetail.
 *
 * Misma lógica que el cliente original (src/lib/supplier-apis/cj.ts y syncCatalog de src/lib/catalog/index.ts):
 *   · token con la clave de CJ (se reutiliza; guardado en PlatformCredential.settings, tabla sin permisos para los clientes),
 *   · product/listV2 para el listado, product/getCategory para las categorías,
 *   · product/query, variantes, inventario por almacén, logistic/freightCalculate y reseñas para la ficha completa.
 *
 * Acciones (solo administrador):
 *   probar      → comprueba la clave y obtiene el token
 *   categorias  → baja las categorías con nombre y las aplica a los artículos
 *   descargar   → baja páginas de productos (en serie, con pausa)
 *   detalle     → completa la ficha de varios artículos (detalle, variantes, stock, envío por país, reseñas)
 *   buscar      → búsqueda en vivo por palabra (UNA llamada); NO guarda nada en el catálogo. La pide `acciones-usuario` con límite por plan.
 *
 * Límite de CJ: 1 petición por segundo. TODAS las llamadas pasan por `cj()`, que espera entre una y otra.
 * Las claves viven como secretos de la función (CJ_API_KEY): nunca se devuelven ni se guardan en tablas legibles.
 */
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { compararVariantes, vigilarVariantes } from "./cambios.ts";
import { guardarListado } from "./catalogo-guardar.ts";
import { envioExactoDeVariante, varianteDe } from "./opciones-envio.ts";
import { stockPorOrigen } from "./retador-stock.ts";
import { guardarAlTerminar, RegistroLlamadas } from "./registro-llamadas.ts";

const BASE = "https://developers.cjdropshipping.com/api2.0/v1";
const PROVEEDOR = "CJ_DROPSHIPPING";
const PAUSA_MS = 1_300; // CJ admite 1 petición por segundo
/** Destinos que se cotizan por defecto (el usuario puede pedir cualquier otro código de país). */
const DESTINOS_DEFECTO = ["ES", "US", "MX", "GB", "DE", "FR", "IT", "CA", "AU", "BR", "CO", "CL"];
const MAX_COTIZACIONES = 30; // por llamada de la función (unos 40 s con la pausa)
const MAX_ORIGENES = 6;
const FRESCURA_ENVIO_MS = 24 * 3_600_000; // una cotización de menos de 24 h no se repite
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const responder = (cuerpo: unknown, estado = 200) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, "Content-Type": "application/json" } });

const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ahoraIso = () => new Date().toISOString();

function secretosVistos() {
  return Object.keys(Deno.env.toObject()).filter((n) => /^(CJ|ALI)/i.test(n)).sort();
}

/* ───────────── Utilidades de normalización (defensivas: la API de CJ no es uniforme) ───────────── */

function primerNumero(v: unknown): number {
  const m = String(v ?? "").match(/\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : 0;
}
function numeroONulo(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
/** Acepta una lista, un texto JSON con lista o un texto separado por ; , | */
function listaDeTextos(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  if (typeof v !== "string" || !v.trim()) return [];
  const t = v.trim();
  if (t.startsWith("[")) {
    try {
      const a = JSON.parse(t);
      if (Array.isArray(a)) return a.map((x) => String(x).trim()).filter(Boolean);
    } catch { /* se sigue con el separador */ }
  }
  return t.split(/[;,|]/).map((x) => x.trim()).filter(Boolean);
}
function sinRepetidos(a: string[]) {
  return [...new Set(a)];
}
function rangoDias(texto: unknown): { min: number | null; max: number | null } {
  const m = String(texto ?? "").match(/(\d+)\s*[-–~]\s*(\d+)/);
  if (m) return { min: Number(m[1]), max: Number(m[2]) };
  const u = String(texto ?? "").match(/(\d+)/);
  return u ? { min: Number(u[1]), max: Number(u[1]) } : { min: null, max: null };
}
function extraerLista(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.list)) return data.list;
  if (Array.isArray(data?.content)) {
    return data.content.flatMap((c: any) => (Array.isArray(c?.productList) ? c.productList : c?.pid || c?.id ? [c] : []));
  }
  return [];
}

function normalizarListado(item: any, pais: string | null, nombresCategoria: Map<string, string>) {
  const id = String(item.id ?? item.pid ?? item.productId ?? "");
  const imagenes = sinRepetidos(listaDeTextos(item.bigImage ?? item.productImage));
  const pedidos = numeroONulo(item.listedNum ?? item.ordersCount);
  const categoriaId = item.categoryId ? String(item.categoryId) : null;
  return {
    provider: PROVEEDOR,
    externalId: id,
    title: String(item.nameEn ?? item.productNameEn ?? item.productName ?? "Producto CJ").slice(0, 250),
    description: String(item.description ?? item.remark ?? "").slice(0, 5000),
    categoryId: categoriaId,
    categoryName: (categoriaId && nombresCategoria.get(categoriaId)) || item.threeCategoryName || item.twoCategoryName || item.oneCategoryName || item.categoryName || null,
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
    updatedAt: ahoraIso(),
  };
}

/* ───────────── Búsqueda: CJ solo entiende inglés, así que se traducen las palabras más comunes del español ───────────── */
const DICCIONARIO_CJ: Record<string, string> = {
  telefono: "phone", telefonos: "phone", movil: "phone", moviles: "phone", celular: "phone", celulares: "phone", smartphone: "smartphone",
  funda: "case", fundas: "case", protector: "protector", cargador: "charger", cargadores: "charger", cable: "cable", cables: "cable",
  auricular: "earphone", auriculares: "earphones", cascos: "headphones", altavoz: "speaker", altavoces: "speaker", bocina: "speaker", bocinas: "speaker",
  reloj: "watch", relojes: "watch", inteligente: "smart", tableta: "tablet", portatil: "laptop", ordenador: "computer", computadora: "computer",
  teclado: "keyboard", raton: "mouse", camara: "camera", camaras: "camera", luz: "light", luces: "lights", lampara: "lamp", lamparas: "lamp",
  bateria: "battery", baterias: "battery", soporte: "holder", coche: "car", carro: "car", auto: "car", bicicleta: "bike", moto: "motorcycle",
  zapato: "shoes", zapatos: "shoes", zapatilla: "sneakers", zapatillas: "sneakers", tenis: "sneakers", sandalias: "sandals", botas: "boots",
  camiseta: "t-shirt", camisetas: "t-shirt", camisa: "shirt", pantalon: "pants", pantalones: "pants", vestido: "dress", vestidos: "dress",
  chaqueta: "jacket", abrigo: "coat", sudadera: "hoodie", gorra: "cap", sombrero: "hat", bolso: "bag", bolsos: "bag", mochila: "backpack", cartera: "wallet",
  gafas: "glasses", lentes: "glasses", joya: "jewelry", joyas: "jewelry", collar: "necklace", anillo: "ring", anillos: "ring", pulsera: "bracelet", pendientes: "earrings", aretes: "earrings",
  maquillaje: "makeup", belleza: "beauty", pelo: "hair", cabello: "hair", unas: "nail", crema: "cream", perfume: "perfume", depiladora: "epilator", afeitadora: "shaver", masajeador: "massager",
  cocina: "kitchen", hogar: "home", casa: "home", bano: "bathroom", dormitorio: "bedroom", mueble: "furniture", muebles: "furniture", cortina: "curtain", alfombra: "rug",
  juguete: "toy", juguetes: "toys", bebe: "baby", bebes: "baby", nino: "kids", ninos: "kids", nina: "girls", ninas: "girls", mujer: "women", mujeres: "women", hombre: "men", hombres: "men",
  mascota: "pet", mascotas: "pet", perro: "dog", perros: "dog", gato: "cat", gatos: "cat", deporte: "sports", deportes: "sports", gimnasio: "gym", yoga: "yoga",
  herramienta: "tool", herramientas: "tools", jardin: "garden", fiesta: "party", regalo: "gift", regalos: "gift", ventilador: "fan", inalambrico: "wireless", inalambricos: "wireless",
};
const PALABRAS_VACIAS = new Set(["de", "del", "la", "el", "los", "las", "para", "con", "y", "en", "un", "una"]);
/** Devuelve el texto que se manda a CJ: cada palabra conocida se traduce; las demás (marcas, modelos, inglés) se dejan igual. */
function traducirParaCj(texto: string): string {
  const palabras = texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ñ/g, "n")
    .split(/\s+/)
    .filter(Boolean);
  const salida = palabras.filter((w) => !PALABRAS_VACIAS.has(w)).map((w) => DICCIONARIO_CJ[w] ?? w);
  return sinRepetidos(salida).join(" ").slice(0, 80);
}

/** Aplana el árbol de categorías de CJ (3 niveles). Devuelve solo las hojas con identificador. */
function aplanarCategorias(nodos: any[], ruta: string[] = []): { id: string; nombre: string; ruta: string }[] {
  const CLAVES_HIJOS = ["categoryFirstList", "categorySecondList", "categoryThirdList", "children", "categoryList", "childCategoryList", "subCategories", "list"];
  const salida: { id: string; nombre: string; ruta: string }[] = [];
  for (const n of Array.isArray(nodos) ? nodos : []) {
    const nombre = String(n.categoryName ?? n.categoryThirdName ?? n.categorySecondName ?? n.categoryFirstName ?? n.name ?? n.categoryNameEn ?? "").trim();
    const id = String(n.categoryId ?? n.id ?? n.categoryCode ?? "").trim();
    const hijos = CLAVES_HIJOS.flatMap((k) => (Array.isArray(n?.[k]) ? n[k] : []));
    const nuevaRuta = nombre ? [...ruta, nombre] : ruta;
    if (id && nombre && !hijos.length) salida.push({ id, nombre, ruta: ruta.join(" › ") });
    if (hijos.length) salida.push(...aplanarCategorias(hijos, nuevaRuta));
  }
  return salida;
}
const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 60);

/** Almacenes, existencias por variante y países de origen a partir de la respuesta de inventario de CJ (null si CJ no la dio). */
function inventarioDeCj(datos: any) {
  const lista: any[] = datos ? (Array.isArray(datos) ? datos : Array.isArray(datos?.inventories) ? datos.inventories : extraerLista(datos)) : [];
  const almacenes = lista.map((w: any) => ({
    vid: w.vid ?? null,
    almacen: w.areaEn ?? w.warehouseName ?? w.storageName ?? null,
    pais: w.countryCode ?? null,
    total: numeroONulo(w.totalInventoryNum ?? w.totalInventory ?? w.totalNum),
    cj: numeroONulo(w.cjInventoryNum ?? w.cjInventory),
    fabrica: numeroONulo(w.factoryInventoryNum ?? w.factoryInventory),
  }));
  // Existencias de cada variante por país de almacén
  const invVariantes: any[] = datos && Array.isArray(datos?.variantInventories) ? datos.variantInventories : [];
  // Países con stock (almacenes de origen), de mayor a menor existencias
  const porPaisStock = new Map<string, number>();
  for (const a of almacenes) if (a.pais) porPaisStock.set(String(a.pais).toUpperCase(), (porPaisStock.get(String(a.pais).toUpperCase()) ?? 0) + (a.total ?? 0));
  const origenes = [...porPaisStock.entries()].map(([pais, total]) => ({ pais, total })).sort((x, y) => y.total - x.total);
  return { almacenes, invVariantes, origenes };
}

/** Variantes en el formato común de la ficha, con su precio y sus existencias por país. */
function variantesDeCj(variantesCrudas: any[], invVariantes: any[]) {
  const stockDeVariante = (vid: string | null) =>
    vid
      ? (invVariantes.find((x: any) => String(x.vid) === vid)?.inventory ?? []).map((w: any) => ({ pais: w.countryCode ?? null, total: numeroONulo(w.totalInventory), cj: numeroONulo(w.cjInventory), fabrica: numeroONulo(w.factoryInventory) }))
      : [];
  return variantesCrudas.map((v: any) => {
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
      stock: stockDeVariante(vid),
    };
  });
}


async function atender(req: Request, registro: RegistroLlamadas): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ ok: false, error: "Usa POST" }, 405);

  const servicio = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // ── Solo administradores, salvo la vía interna ──
  // La función central `importar-enlace` (que ya comprobó la sesión, el límite diario y que no haya otra importación en curso)
  // llama aquí con la clave de servicio, que solo vive en el servidor, y SOLO puede pedir `importar`, `envio`, `detalle` (completar ficha, pedida por `acciones-usuario` con límite por plan) y `refrescar` (el monitor de precio y existencias).
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const cuerpo = await req.json().catch(() => ({}));
  let accion: string = cuerpo?.accion ?? "probar";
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
    formaClave: { longitud: apiKey.length, tieneEspaciosOSaltos: /\s/.test(claveCruda.trim()), contieneArrobaApi: apiKey.includes("@api@"), sobrabanEspaciosAlBorde: claveCruda !== claveCruda.trim() },
  };
  if (!apiKey) return responder({ ok: false, error: "Falta el secreto CJ_API_KEY en las funciones de Supabase", ...diagnostico });

  // ── Fila del proveedor (estado, cuota y token) ──
  const { data: fila0 } = await servicio.from("PlatformCredential").select("*").eq("provider", PROVEEDOR).maybeSingle();
  let fila: any = fila0;
  if (!fila) {
    const { data: nueva, error } = await servicio
      .from("PlatformCredential")
      .insert({ provider: PROVEEDOR, label: "CJ Dropshipping (secretos de Supabase)", credentialsEnc: "ENTORNO", settings: {} })
      .select("*")
      .single();
    if (error) return responder({ ok: false, error: `No se pudo crear la fila del proveedor: ${error.message}` });
    fila = nueva;
  }
  let ajustes: any = fila.settings ?? {};
  let llamadas = 0;
  // La última llamada a CJ también se recuerda entre una pulsación y la siguiente (CJ limita por segundo y por IP)
  let ultimaLlamada = Number(ajustes.ultimaLlamada) || 0;
  const guardarAjustes = async (extra: Record<string, unknown>) => {
    ajustes = { ...ajustes, ...extra };
    await servicio.from("PlatformCredential").update({ settings: ajustes, updatedAt: ahoraIso() }).eq("provider", PROVEEDOR);
  };

  const marcarError = async (mensaje: string) => {
    await servicio.from("PlatformCredential").update({ status: "ERROR", lastError: mensaje.slice(0, 500), lastTestAt: ahoraIso(), updatedAt: ahoraIso() }).eq("provider", PROVEEDOR);
    await guardarAjustes({ ultimaLlamada });
  };

  /** ÚNICA puerta hacia CJ: respeta 1 petición por segundo. */
  async function http(url: string, init: RequestInit = {}) {
    const espera = ultimaLlamada + PAUSA_MS - Date.now();
    if (espera > 0) await pausa(espera);
    const control = new AbortController();
    const t = setTimeout(() => control.abort(), 25_000);
    try {
      const inicioLlamada = Date.now();
      let res: Response;
      try {
        res = await fetch(url, { ...init, signal: control.signal });
      } catch (e) {
        // Sin respuesta (red o tiempo agotado): la llamada pudo llegar a CJ, así que también se anota
        registro.anotar({ endpoint: url, ok: false, ms: Date.now() - inicioLlamada });
        throw e;
      }
      const json: any = await res.json().catch(() => ({}));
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

  // ── Token (180 días en CJ; se reutiliza) ──
  let token: string;
  let tokenReutilizado = false;
  if (ajustes.accessToken && ajustes.accessTokenExpira && new Date(ajustes.accessTokenExpira).getTime() > Date.now() + 86_400_000) {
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

  /** Llamada a un endpoint de CJ con el token. Devuelve { ok, datos, mensaje }. */
  async function cj(ruta: string, opc: { metodo?: "GET" | "POST"; consulta?: Record<string, string | number | undefined>; cuerpo?: unknown } = {}, intento = 1): Promise<{ ok: boolean; datos: any; mensaje: string; codigo: any }> {
    const url = new URL(`${BASE}${ruta}`);
    for (const [k, v] of Object.entries(opc.consulta ?? {})) if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
    const { res, json } = await http(url.toString(), {
      method: opc.metodo ?? "GET",
      headers: { "CJ-Access-Token": token, "Content-Type": "application/json" },
      body: opc.cuerpo ? JSON.stringify(opc.cuerpo) : undefined,
    });
    if (json?.result === false || !res.ok) {
      const mensaje = String(json?.message ?? `HTTP ${res.status}`);
      // CJ limita las peticiones por segundo y por IP: se espera de verdad y se reintenta (máximo 3 veces)
      if ((res.status === 429 || /too many requests/i.test(mensaje)) && intento < 3) {
        await pausa(2_500 * intento);
        return await cj(ruta, opc, intento + 1);
      }
      return { ok: false, datos: null, mensaje, codigo: json?.code ?? null };
    }
    return { ok: true, datos: json?.data ?? json, mensaje: "", codigo: null };
  }

  const nombresDeCategorias = async () => {
    const mapa = new Map<string, string>();
    const { data } = await servicio.from("CatalogCategory").select("externalId,name").eq("provider", PROVEEDOR).limit(5000);
    for (const c of data ?? []) mapa.set(String(c.externalId), String(c.name));
    return mapa;
  };

  const cerrarOk = async (extra: Record<string, unknown>) => {
    await servicio.from("PlatformCredential").update({ status: "CONNECTED", lastError: null, lastTestAt: ahoraIso(), usedThisMonth: (fila.usedThisMonth ?? 0) + llamadas, updatedAt: ahoraIso() }).eq("provider", PROVEEDOR);
    await guardarAjustes({ ultimaLlamada });
    return responder({ ok: true, tokenReutilizado, llamadasACj: llamadas, ...extra, ...diagnostico });
  };

  if (fila.monthlyQuota && fila.usedThisMonth >= fila.monthlyQuota) {
    return responder({ ok: false, error: `Cuota mensual agotada (${fila.usedThisMonth}/${fila.monthlyQuota})`, ...diagnostico });
  }

  /* ───────────────────────────── probar ───────────────────────────── */
  if (accion === "probar") {
    return await cerrarOk({ mensaje: "Clave de CJ válida: se obtuvo el token" });
  }

  /* ───────────────────────────── categorías ───────────────────────────── */
  if (accion === "categorias") {
    const r = await cj("/product/getCategory");
    if (!r.ok) {
      await marcarError(`CJ respondió con error: ${r.mensaje}`);
      return responder({ ok: false, error: `CJ respondió con error: ${r.mensaje}`, ...diagnostico });
    }
    const d: any = r.datos;
    const raices = d?.categoryFirstList ?? d?.categoryList ?? d?.categories ?? d?.list ?? d ?? [];
    const hojas = aplanarCategorias(Array.isArray(raices) ? raices : []);
    if (!hojas.length) return responder({ ok: false, error: "CJ devolvió las categorías en un formato que no se pudo leer", formaDatos: Object.keys(d ?? {}), ...diagnostico });
    const filas = hojas.map((h, i) => ({ provider: PROVEEDOR, externalId: h.id, name: h.nombre, slug: slug(h.nombre), parentName: h.ruta || null, sortOrder: i, updatedAt: ahoraIso() }));
    for (let i = 0; i < filas.length; i += 300) {
      const { error } = await servicio.from("CatalogCategory").upsert(filas.slice(i, i + 300), { onConflict: "provider,externalId" });
      if (error) return responder({ ok: false, error: `No se pudieron guardar las categorías: ${error.message}`, ...diagnostico });
    }
    // Aplica el nombre a los artículos ya descargados
    const { data: items } = await servicio.from("CatalogItem").select("id,categoryId").eq("provider", PROVEEDOR).not("categoryId", "is", null).limit(5000);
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

  /* ───────────────────────────── descargar ───────────────────────────── */
  if (accion === "descargar") {
    const tamano = Math.max(1, Math.min(Number(cuerpo?.tamano ?? 50), 100));
    const paginas = Math.max(1, Math.min(Number(cuerpo?.paginas ?? 1), 5));
    const desde = Math.max(1, Number(cuerpo?.paginaInicial ?? 1));
    const pais: string | null = cuerpo?.pais ? String(cuerpo.pais).toUpperCase().slice(0, 2) : null; // sin país = catálogo global
    // La palabra se puede escribir en español: CJ solo entiende inglés y se traducen las palabras comunes (igual que el buscador)
    const palabra: string | undefined = cuerpo?.palabra ? traducirParaCj(String(cuerpo.palabra).trim().slice(0, 80)) || undefined : undefined;
    const categoryId: string | undefined = cuerpo?.categoryId ? String(cuerpo.categoryId) : undefined;
    // Orden de CJ: 0 mejor coincidencia · 1 más listados (populares) · 2 precio · 3 fecha · 4 inventario. Por defecto los más populares.
    const orden = Number.isFinite(Number(cuerpo?.orden)) && cuerpo?.orden !== undefined ? Number(cuerpo.orden) : 1;
    const nombres = await nombresDeCategorias();

    let recibidos = 0;
    let guardados = 0;
    let nuevos = 0;
    let actualizados = 0;
    let hayMas = true;
    let totalRegistros: number | null = null;
    let primeraForma: string[] = [];
    const avisos: string[] = [];
    for (let p = desde; p < desde + paginas; p += 1) {
      const r = await cj("/product/listV2", {
        consulta: { page: p, size: tamano, countryCode: pais ?? undefined, orderBy: palabra ? 0 : orden, sort: "desc", keyWord: palabra, categoryId },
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
      const d: any = r.datos;
      if (p === desde) {
        primeraForma = Object.keys(d ?? {});
        totalRegistros = numeroONulo(d?.totalRecords ?? d?.total);
      }
      const lista = extraerLista(d);
      recibidos += lista.length;
      const filas = lista.map((i) => normalizarListado(i, pais, nombres)).filter((f) => f.externalId);
      if (filas.length) {
        // Lo que ya tiene ficha solo se actualiza en lo ligero (no se le pisan descripción, fotos, stock ni coste): regla común del catálogo
        const g = await guardarListado(servicio, PROVEEDOR, filas);
        if (g.error) {
          await marcarError(`No se pudo guardar el catálogo: ${g.error}`);
          return responder({ ok: false, error: `No se pudo guardar el catálogo: ${g.error}`, ...diagnostico });
        }
        guardados += filas.length;
        nuevos += g.nuevos;
        actualizados += g.actualizados;
        // Descargar por almacén: CJ solo devuelve productos con existencias en ese país, así que se anota el almacén en cada uno
        if (pais) await servicio.rpc("catalogo_anadir_almacen", { p_provider: PROVEEDOR, p_ids: filas.map((f: any) => f.externalId), p_almacen: pais });
      }
      if (lista.length < tamano) {
        hayMas = false; // última página
        break;
      }
    }
    return await cerrarOk({
      mensaje: `${recibidos} recibidos de CJ · ${nuevos} nuevos · ${actualizados} ya estaban`,
      recibidos, guardados, nuevos, actualizados, hayMas, palabraEnviada: palabra ?? null, totalEnCj: totalRegistros, avisos, forma: { claves: primeraForma },
    });
  }

  /* ───────────────────────────── buscar (en vivo, una llamada, sin guardar) ───────────────────────────── */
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
    const resultados = listaCj
      .map((i) => normalizarListado(i, null, nombres))
      .filter((f) => f.externalId)
      .map((f) => ({
        externalId: f.externalId,
        titulo: f.title,
        imagen: f.imageUrl,
        precioUsd: f.costPrice > 0 ? f.costPrice : null,
        popularidad: f.ordersCount,
        categoria: f.categoryName,
        stock: f.stock > 0 ? f.stock : null,
        url: f.sourceUrl,
      }));
    const total = numeroONulo((r.datos as any)?.totalRecords ?? (r.datos as any)?.total);
    return await cerrarOk({ mensaje: `${resultados.length} resultados`, buscado: palabra, pagina, total, hayMas: listaCj.length >= tamano, resultados });
  }

  /* ───────────────────────────── refrescar (monitor: precio y existencias actuales; solo vía interna) ───────────────────────────── */
  // Dos llamadas a CJ por producto (variantes + inventario). Compara con la ficha guardada, la actualiza y devuelve los cambios que importan.
  if (accion === "refrescar") {
    const ids: string[] = (Array.isArray(cuerpo?.ids) ? cuerpo.ids : []).map(String).slice(0, 3);
    if (!ids.length) return responder({ ok: false, error: "Indica al menos un artículo", ...diagnostico });
    const { data: items } = await servicio.from("CatalogItem").select("id,externalId,title").eq("provider", PROVEEDOR).in("id", ids);
    const informe: any[] = [];
    for (const item of items ?? []) {
      const pid = String(item.externalId);
      const { data: previa } = await servicio.from("CatalogItemDetail").select("ficha").eq("itemId", item.id).maybeSingle();
      const ficha: any = previa?.ficha;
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
      const variantesCrudas: any[] = Array.isArray(rv.datos) ? rv.datos : extraerLista(rv.datos);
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
      const precios = nuevas.map((v) => v.precio).filter((p): p is number => p !== null);

      ficha.variantes = nuevas;
      ficha.origenes = origenes;
      ficha.almacenes = almacenes.filter((a) => !a.vid);
      if (precios.length) ficha.precio = { ...(ficha.precio ?? {}), moneda: "USD", min: Math.min(...precios), max: Math.max(...precios) };
      ficha.fuentes = { ...(ficha.fuentes ?? {}), variantes: true, inventario: true };
      ficha.actualizado = ahoraIso();
      const { error: eDet } = await servicio.from("CatalogItemDetail").update({ ficha, fetchedAt: ahoraIso() }).eq("itemId", item.id);
      if (eDet) {
        informe.push({ id: item.id, ok: false, error: `No se pudo guardar la ficha: ${eDet.message}` });
        continue;
      }
      for (const o of origenes) if ((o.total ?? 0) > 0 && o.pais) await servicio.rpc("catalogo_anadir_almacen", { p_provider: PROVEEDOR, p_ids: [pid], p_almacen: String(o.pais).toUpperCase() });
      const tarjeta: Record<string, unknown> = { updatedAt: ahoraIso(), lastSyncedAt: ahoraIso() };
      if (precios.length) tarjeta.costPrice = Math.min(...precios);
      if (origenes.length) tarjeta.stock = origenes.reduce((a, o) => a + (o.total ?? 0), 0);
      await servicio.from("CatalogItem").update(tarjeta).eq("id", item.id);
      informe.push({ id: item.id, ok: true, titulo: ficha.titulo ?? item.title, variantes: nuevas.length, cambios });
    }
    return await cerrarOk({ mensaje: `${informe.filter((i) => i.ok).length} de ${informe.length} productos revisados`, informe });
  }

  /* ───────────────────────────── importar (un producto por su identificador; solo vía interna) ───────────────────────────── */
  // Si el producto no está en el catálogo común, lo crea con lo que dice CJ y sigue con la ficha completa (acción «detalle»).
  // Si ya estaba, solo completa su ficha. Un producto que CJ no devuelve no deja nada a medias.
  let consultaPrevia: { pid: string; datos: any } | null = null;
  let filaNuevaId: string | null = null;
  let actualizarTarjeta = false;
  if (accion === "importar") {
    const pid = String(cuerpo?.pid ?? "").trim();
    if (!/^[0-9A-Za-z][0-9A-Za-z-]{6,62}$/.test(pid)) return responder({ ok: false, error: "El identificador del producto de CJ no es válido", ...diagnostico });
    const q = await cj("/product/query", { consulta: { pid } });
    const prod: any = q.ok ? q.datos ?? {} : {};
    if (!q.ok || !(prod.productNameEn ?? prod.nameEn ?? prod.productName)) {
      return await cerrarFallo(q.ok ? "CJ no devolvió datos de ese producto: puede estar retirado o el enlace no es de un producto." : `CJ no pudo darme ese producto: ${q.mensaje}`);
    }
    consultaPrevia = { pid, datos: prod };
    const { data: existente } = await servicio.from("CatalogItem").select("id").eq("provider", PROVEEDOR).eq("externalId", pid).maybeSingle();
    let idItem: string | undefined = existente?.id;
    if (!idItem) {
      const nuevo = normalizarListado({ ...prod, id: String(prod.pid ?? pid), nameEn: prod.productNameEn ?? prod.nameEn ?? prod.productName, bigImage: prod.productImage ?? prod.bigImage }, null, await nombresDeCategorias());
      nuevo.externalId = pid;
      nuevo.categoryName = String(prod.categoryName ?? "").split(/[>/]/).map((x: string) => x.trim()).filter(Boolean).pop() ?? nuevo.categoryName; // CJ separa la ruta con « > »
      const { data: creado, error: eNuevo } = await servicio.from("CatalogItem").insert(nuevo).select("id").single();
      if (eNuevo || !creado) return await cerrarFallo(`No se pudo guardar el producto en el catálogo: ${eNuevo?.message ?? "sin respuesta"}`);
      idItem = creado.id as string;
      filaNuevaId = idItem;
    }
    cuerpo.ids = [idItem];
    actualizarTarjeta = true;
    accion = "detalle"; // sigue con la ficha completa
  }

  /** Respuesta de error de «importar»: anota el fallo del proveedor y no deja ninguna fila a medias. */
  async function cerrarFallo(mensaje: string) {
    await servicio.from("PlatformCredential").update({ usedThisMonth: (fila.usedThisMonth ?? 0) + llamadas, updatedAt: ahoraIso() }).eq("provider", PROVEEDOR);
    await guardarAjustes({ ultimaLlamada });
    return responder({ ok: false, error: mensaje, llamadasACj: llamadas, ...diagnostico });
  }

  /* ───────────────────────────── detalle (ficha completa) ───────────────────────────── */
  if (accion === "detalle") {
    const ids: string[] = (Array.isArray(cuerpo?.ids) ? cuerpo.ids : []).map(String).slice(0, 3);
    if (!ids.length) return responder({ ok: false, error: "Indica al menos un artículo", ...diagnostico });

    const { data: items } = await servicio.from("CatalogItem").select("id,externalId,title,images,description").eq("provider", PROVEEDOR).in("id", ids);
    const informe: any[] = [];

    for (const item of items ?? []) {
      const pid = String(item.externalId);
      const avisos: string[] = [];
      const crudo: Record<string, unknown> = {};

      // 1) Detalle del producto (si «importar» ya lo pidió, no se repite la llamada)
      const q = consultaPrevia && consultaPrevia.pid === pid ? { ok: true, datos: consultaPrevia.datos, mensaje: "", codigo: null } : await cj("/product/query", { consulta: { pid } });
      if (!q.ok) {
        informe.push({ id: item.id, ok: false, error: `Detalle: ${q.mensaje}` });
        continue;
      }
      const prod: any = q.datos ?? {};
      crudo.producto = prod;

      // 2) Variantes (la ruta actual y, si falla, la antigua del cliente original)
      let rv = await cj("/product/variant/query", { consulta: { pid } });
      if (!rv.ok) rv = await cj("/product/variant/queryByPid", { consulta: { pid } });
      const variantesCrudas: any[] = rv.ok ? (Array.isArray(rv.datos) ? rv.datos : extraerLista(rv.datos)) : [];
      if (!rv.ok) avisos.push(`Variantes: ${rv.mensaje}`);
      crudo.variantes = rv.ok ? rv.datos : { error: rv.mensaje };

      // 3) Inventario por almacén
      const ri = await cj("/product/stock/getInventoryByPid", { consulta: { pid } });
      if (!ri.ok) avisos.push(`Inventario: ${ri.mensaje}`);
      crudo.inventario = ri.ok ? ri.datos : { error: ri.mensaje };

      // (El envío mundial se cotiza aparte con la acción «envio»: es una matriz origen × destino.)
      const { data: previa } = await servicio.from("CatalogItemDetail").select("ficha,raw").eq("itemId", item.id).maybeSingle();
      const envioPrevio = (previa?.ficha as any)?.envio ?? { porOrigen: {} };

      // 5) Reseñas
      const rr = await cj("/product/productComments", { consulta: { pid, pageNum: 1, pageSize: 20 } });
      if (!rr.ok) avisos.push(`Reseñas: ${rr.mensaje}`);
      crudo.resenas = rr.ok ? rr.datos : { error: rr.mensaje };
      const listaResenas: any[] = rr.ok ? extraerLista(rr.datos) : [];
      const resenas = listaResenas.map((c: any) => ({
        usuario: c.commentUser ?? c.userName ?? null,
        pais: c.countryCode ?? null,
        puntuacion: numeroONulo(c.score),
        fecha: c.commentDate ?? null,
        texto: String(c.comment ?? c.content ?? ""),
        fotos: listaDeTextos(c.commentUrls),
      }));
      const puntuadas = resenas.filter((r) => r.puntuacion !== null);
      const media = puntuadas.length ? Math.round((puntuadas.reduce((a, r) => a + (r.puntuacion as number), 0) / puntuadas.length) * 100) / 100 : null;
      const totalResenas = numeroONulo((rr.ok ? (rr.datos as any)?.total : null)) ?? resenas.length;

      // ── Inventario y variantes normalizados ──
      const { almacenes, invVariantes, origenes } = inventarioDeCj(ri.ok ? ri.datos : null);
      const imagenes = sinRepetidos([...listaDeTextos(prod.productImageSet), ...listaDeTextos(prod.productImage), ...listaDeTextos(prod.bigImage)]);
      const variantes = variantesDeCj(variantesCrudas, invVariantes);
      const precios = variantes.map((v) => v.precio).filter((p): p is number => p !== null);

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
        caracteristicasEnvio: listaDeTextos(prod.productProEnSet ?? prod.productProEn ?? prod.productPro), // p. ej. HAVE_LIQUID, HAVE_BATTERY
        opcionesProducto: listaDeTextos(prod.productKeyEn ?? prod.productKey), // p. ej. Color, Talla
        precioSugeridoCj: prod.suggestSellPrice ?? null,
        proveedorCj: prod.supplierName ?? null,
        videos: listaDeTextos(prod.productVideo),
        unidad: prod.productUnit ?? null,
        tipo: prod.productType ?? null, // p. ej. SUPPLIER_SHIPPED_PRODUCT
        precio: { moneda: "USD", min: precios.length ? Math.min(...precios) : numeroONulo(prod.sellPrice), max: precios.length ? Math.max(...precios) : numeroONulo(prod.sellPrice) },
        variantes,
        almacenes: almacenes.filter((a) => !a.vid),
        origenes,
        envio: envioPrevio,
        resenas: { total: totalResenas, media, lista: resenas },
        enlace: `https://cjdropshipping.com/product/-p-${pid}.html`,
        fuentes: { detalle: true, variantes: rv.ok, inventario: ri.ok, resenas: rr.ok },
        avisos,
        actualizado: ahoraIso(),
      };

      const { error: eDet } = await servicio.from("CatalogItemDetail").upsert({ itemId: item.id, ficha, raw: { ...((previa?.raw as any) ?? {}), ...crudo }, fetchedAt: ahoraIso() }, { onConflict: "itemId" });
      if (eDet) {
        if (filaNuevaId && filaNuevaId === item.id) await servicio.from("CatalogItem").delete().eq("id", item.id);
        informe.push({ id: item.id, ok: false, error: `No se pudo guardar la ficha: ${eDet.message}` });
        continue;
      }

      // Los almacenes con existencias de la ficha pasan también al catálogo (es lo que usa el filtro «Almacén de salida»)
      for (const o of origenes) if ((o.total ?? 0) > 0 && o.pais) await servicio.rpc("catalogo_anadir_almacen", { p_provider: PROVEEDOR, p_ids: [String(item.externalId)], p_almacen: String(o.pais).toUpperCase() });

      // Lo más importante sube también a la tarjeta del catálogo
      const cambios: Record<string, unknown> = { updatedAt: ahoraIso() };
      if (imagenes.length) { cambios.images = imagenes.slice(0, 12); cambios.imageUrl = imagenes[0]; }
      if (ficha.descripcionHtml) cambios.description = ficha.descripcionHtml.slice(0, 5000);
      if (media !== null) cambios.rating = media;
      // Producto importado por enlace: la tarjeta toma el título y el coste de la variante más barata de la ficha (igual que el resto de fichas)
      if (actualizarTarjeta) {
        if (ficha.titulo) cambios.title = ficha.titulo.slice(0, 250);
        if (precios.length) cambios.costPrice = Math.min(...precios);
        const stockTotalCj = origenes.reduce((a, o) => a + (o.total ?? 0), 0);
        if (origenes.length) cambios.stock = stockTotalCj;
      }
      await servicio.from("CatalogItem").update(cambios).eq("id", item.id);

      informe.push({
        id: item.id, ok: true, titulo: ficha.titulo,
        imagenes: imagenes.length, variantes: variantes.length, almacenes: almacenes.length,
        origenes: origenes.map((o) => `${o.pais}:${o.total}`),
        resenas: resenas.length, avisos,
      });
    }
    return await cerrarOk({ mensaje: `${informe.filter((i) => i.ok).length} de ${informe.length} fichas completadas`, informe });
  }

  /* ───────────────────────────── envío mundial (origen × destino) ───────────────────────────── */
  /* ───────────────────────── envío EXACTO de variantes concretas (v95) ─────────────────────────
   * CJ calcula el envío con el peso y las medidas de la variante (`vid`) y desde el almacén que la tiene. Se cotiza con ESA
   * variante desde los almacenes donde ELLA tiene existencias y se guarda en `ficha.envio.porVariante[vid][almacén][país]`, sin
   * tocar la cotización del producto. Una gemela (mismo peso y medidas) ya cotizada vale y no se repite. Nunca se estima.
   */
  if (accion === "envio_variantes") {
    const id = String(cuerpo?.id ?? "");
    const pedidas: string[] = [...new Set<string>((Array.isArray(cuerpo?.vids) ? cuerpo.vids : []).map((v: unknown) => String(v)))].slice(0, 40);
    const paises: string[] = [...new Set<string>((Array.isArray(cuerpo?.paises) ? cuerpo.paises : []).map((p: unknown) => String(p).toUpperCase().slice(0, 2)))].filter((p) => /^[A-Z]{2}$/.test(p) && p !== "CU").slice(0, 12);
    if (!id || !pedidas.length || !paises.length) return responder({ ok: false, error: "Indica el artículo, las variantes y los países", ...diagnostico });
    // v97: cantidad de unidades (1 = la cotización de siempre). Con más de 1 se guarda aparte, en `envio.porCantidad[vid][N]`, y es la
    // cotización EXACTA del proveedor para esas N unidades juntas (el envío de varias no es N veces el de una).
    const cantidad = Math.max(1, Math.min(Math.floor(Number(cuerpo?.cantidad ?? 1)) || 1, 99));
    const { data: det } = await servicio.from("CatalogItemDetail").select("ficha,raw").eq("itemId", id).maybeSingle();
    if (!det || !Array.isArray((det.ficha as any)?.variantes)) return responder({ ok: false, error: "Primero hay que completar la ficha de este artículo", ...diagnostico });
    const ficha: any = det.ficha;
    ficha.envio = { ...(ficha.envio ?? {}), porOrigen: { ...(ficha.envio?.porOrigen ?? {}) }, porVariante: { ...(ficha.envio?.porVariante ?? {}) }, porCantidad: { ...(ficha.envio?.porCantidad ?? {}) } };
    /** Dónde se guarda la cotización de esta variante (la de 1 unidad o la de N). */
    const almacenDe = (vid: string): Record<string, any> => {
      if (cantidad === 1) return (ficha.envio.porVariante[vid] = { ...(ficha.envio.porVariante[vid] ?? {}) });
      const porN = (ficha.envio.porCantidad[vid] = { ...(ficha.envio.porCantidad[vid] ?? {}) });
      return (porN[String(cantidad)] = { ...(porN[String(cantidad)] ?? {}) });
    };
    const frescaN = (vid: string, origen: string | null, pais: string) =>
      Object.entries<any>(ficha.envio.porCantidad?.[vid]?.[String(cantidad)] ?? {}).some(([o, m]) => (origen === null || o === origen) && m?.[pais] && Date.now() - Date.parse(m[pais].actualizado) < 24 * 3_600_000);
    const crudo: Record<string, any> = { ...(((det.raw as any)?.envioVariantes) ?? {}) };
    const fresca = (c: { actualizado: string | null }) => c.actualizado !== null && Date.now() - Date.parse(c.actualizado) < FRESCURA_ENVIO_MS;
    const avisos: string[] = [];
    const sinEnvio: string[] = [];
    let hechas = 0;
    for (const idVar of pedidas) {
      const v = varianteDe(ficha, idVar);
      if (!v?.vid) { avisos.push(`La variante ${idVar} no está en la ficha`); continue; }
      const origenes = [...stockPorOrigen(v, "cj").origenes].filter(([o, n]) => n > 0 && /^[A-Z]{2}$/.test(o)).map(([o]) => o).slice(0, MAX_ORIGENES);
      if (!origenes.length) { avisos.push(`«${v.nombre ?? v.vid}» no tiene existencias en ningún almacén: no se cotiza`); continue; }
      for (const pais of paises) {
        const yaExactas = envioExactoDeVariante(ficha, v, new Set(origenes))[pais] ?? [];
        for (const origen of origenes) {
          if (cantidad === 1 ? yaExactas.some((c) => c.origen === origen && fresca(c)) : frescaN(String(v.vid), origen, pais)) continue;
          if (hechas >= MAX_COTIZACIONES) { if (!avisos.some((a) => a.startsWith("Se alcanzó"))) avisos.push(`Se alcanzó el máximo de ${MAX_COTIZACIONES} cotizaciones por vez: vuelve a pedirlo para seguir`); break; }
          const rf = await cj("/logistic/freightCalculate", { metodo: "POST", cuerpo: { startCountryCode: origen, endCountryCode: pais, products: [{ quantity: cantidad, vid: String(v.vid) }] } });
          hechas += 1;
          crudo[`${v.vid}:${origen}:${pais}:${cantidad}`] = rf.ok ? rf.datos : { error: rf.mensaje };
          const opciones = rf.ok
            ? (Array.isArray(rf.datos) ? rf.datos : [rf.datos]).filter(Boolean).map((o: any) => {
                const dias = rangoDias(o.logisticAging ?? o.aging ?? o.arrivalTime);
                const nombre = String(o.logisticName ?? o.name ?? "Envío CJ");
                // En CJ el pedido se crea con el nombre del método (logisticName): ese es su código
                return { nombre, codigo: o.logisticName ? String(o.logisticName) : null, precio: numeroONulo(o.logisticPrice ?? o.price ?? o.postage), diasMin: dias.min, diasMax: dias.max, textoDias: o.logisticAging ?? o.aging ?? o.arrivalTime ?? null };
              })
            : [];
          const porVid = almacenDe(String(v.vid));
          porVid[origen] = { ...(porVid[origen] ?? {}), [pais]: { actualizado: ahoraIso(), opciones, ...(rf.ok ? {} : { error: rf.mensaje }) } };
          if (!opciones.length) sinEnvio.push(`${v.nombre ?? v.vid} desde ${origen} → ${pais}`);
        }
      }
    }
    const { error: eEnv } = await servicio.from("CatalogItemDetail").update({ ficha, raw: { ...((det.raw as any) ?? {}), envioVariantes: crudo } }).eq("itemId", id);
    if (eEnv) return responder({ ok: false, error: `No se pudo guardar el envío: ${eEnv.message}`, ...diagnostico });
    return await cerrarOk({ mensaje: `${hechas} cotizaciones exactas nuevas`, cotizadas: hechas, sinEnvio, avisos });
  }

  if (accion === "envio") {
    const id = String((Array.isArray(cuerpo?.ids) ? cuerpo.ids[0] : cuerpo?.id) ?? "");
    if (!id) return responder({ ok: false, error: "Indica el artículo", ...diagnostico });
    const destinos: string[] = (Array.isArray(cuerpo?.paises) && cuerpo.paises.length ? cuerpo.paises : DESTINOS_DEFECTO).map((p: string) => String(p).toUpperCase().slice(0, 2));
    const { data: det } = await servicio.from("CatalogItemDetail").select("ficha,raw").eq("itemId", id).maybeSingle();
    if (!det) return responder({ ok: false, error: "Primero hay que completar la ficha de este artículo", ...diagnostico });
    const ficha: any = det.ficha ?? {};
    const variantes: any[] = (ficha.variantes ?? []).filter((v: any) => v?.vid);
    if (!variantes.length) return responder({ ok: false, error: "El artículo no tiene variantes con identificador para cotizar", ...diagnostico });
    const vid = String(cuerpo?.vid ?? [...variantes].sort((a, b) => (a.precio ?? 1e9) - (b.precio ?? 1e9))[0].vid);

    // Almacenes de origen: los pedidos explícitamente, o los que tienen stock, o China por defecto
    const pedidos: string[] = Array.isArray(cuerpo?.origenes) ? cuerpo.origenes.map((p: string) => String(p).toUpperCase().slice(0, 2)) : [];
    const conStock: string[] = (ficha.origenes ?? []).filter((o: any) => (o.total ?? 0) > 0).map((o: any) => String(o.pais));
    const origenes = (pedidos.length ? pedidos : conStock.length ? conStock : ["CN"]).slice(0, MAX_ORIGENES);
    const forzar = cuerpo?.forzar === true;

    const envio: any = { origen: ficha.envio?.origen ?? null, porOrigen: { ...(ficha.envio?.porOrigen ?? {}) } };
    const crudoEnvio: Record<string, any> = { ...(((det.raw as any)?.envio) ?? {}) };
    const avisos: string[] = [];
    let hechas = 0;
    for (const origen of origenes) {
      envio.porOrigen[origen] = { ...(envio.porOrigen[origen] ?? {}) };
      crudoEnvio[origen] = { ...(crudoEnvio[origen] ?? {}) };
      for (const destino of destinos) {
        const previa = envio.porOrigen[origen][destino];
        if (!forzar && previa && Date.now() - new Date(previa.actualizado).getTime() < FRESCURA_ENVIO_MS && !(previa.error && /too many/i.test(previa.error))) continue; // ya cotizado hace poco
        if (hechas >= MAX_COTIZACIONES) { if (!avisos.length) avisos.push(`Se alcanzó el máximo de ${MAX_COTIZACIONES} cotizaciones por vez: vuelve a pulsar para seguir con lo que falta`); break; }
        const rf = await cj("/logistic/freightCalculate", { metodo: "POST", cuerpo: { startCountryCode: origen, endCountryCode: destino, products: [{ quantity: 1, vid }] } });
        hechas += 1;
        if (!rf.ok) {
          envio.porOrigen[origen][destino] = { variante: vid, actualizado: ahoraIso(), opciones: [], error: rf.mensaje };
          crudoEnvio[origen][destino] = { error: rf.mensaje };
          continue;
        }
        crudoEnvio[origen][destino] = rf.datos;
        const opciones = (Array.isArray(rf.datos) ? rf.datos : [rf.datos]).filter(Boolean).map((o: any) => {
          const dias = rangoDias(o.logisticAging ?? o.aging ?? o.arrivalTime);
          return { nombre: String(o.logisticName ?? o.name ?? "Envío CJ"), precio: numeroONulo(o.logisticPrice ?? o.price ?? o.postage), diasMin: dias.min, diasMax: dias.max, textoDias: o.logisticAging ?? o.aging ?? o.arrivalTime ?? null };
        });
        envio.porOrigen[origen][destino] = { variante: vid, actualizado: ahoraIso(), opciones };
      }
    }
    ficha.envio = envio;
    const { error: eEnv } = await servicio.from("CatalogItemDetail").update({ ficha, raw: { ...((det.raw as any) ?? {}), envio: crudoEnvio }, fetchedAt: ahoraIso() }).eq("itemId", id);
    if (eEnv) return responder({ ok: false, error: `No se pudo guardar el envío: ${eEnv.message}`, ...diagnostico });
    const resumen = Object.fromEntries(
      origenes.map((o) => {
        const con: string[] = [];
        const sin: string[] = [];
        const faltan: string[] = [];
        for (const d of destinos) {
          const x = envio.porOrigen[o]?.[d];
          if (!x) faltan.push(d);
          else if (x.error || !x.opciones.length) sin.push(d);
          else {
            const precios = x.opciones.map((p: any) => p.precio).filter((p: any) => p !== null);
            const dMin = Math.min(...x.opciones.map((p: any) => p.diasMin ?? 999));
            const dMax = Math.max(...x.opciones.map((p: any) => p.diasMax ?? 0));
            con.push(`${d} (${x.opciones.length} ${x.opciones.length === 1 ? "método" : "métodos"}, desde ${precios.length ? Math.min(...precios).toFixed(2) : "?"} USD, ${dMin === 999 ? "?" : dMin}-${dMax || "?"} días)`);
          }
        }
        return [o, { conServicio: con, sinServicio: sin, pendientes: faltan }];
      }),
    );
    return await cerrarOk({ mensaje: `${hechas} cotizaciones nuevas (almacenes ${origenes.join(", ")} → ${destinos.length} destinos)`, resumen, avisos });
  }

  return responder({ ok: false, error: `Acción desconocida: ${accion}`, ...diagnostico });
}

/** Entrada: atiende la petición y, al terminar (pase lo que pase), guarda el resumen de llamadas reales al proveedor. */
Deno.serve(async (req) => {
  const registro = new RegistroLlamadas("CJ_DROPSHIPPING");
  try {
    return await atender(req, registro);
  } finally {
    await guardarAlTerminar(registro, () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } }) as any);
  }
});
