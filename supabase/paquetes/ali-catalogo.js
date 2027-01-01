// Paquete GENERADO con: node scripts/desplegar/empaquetar.mjs ali-catalogo (no editar a mano)
// supabase/functions/ali-catalogo/index.ts
import { createClient } from "jsr:@supabase/supabase-js@2";

// supabase/functions/_compartido/cambios.ts
var UMBRAL_STOCK_BAJO = 5;
var MIN_CAMBIO_PRECIO = 5e-3;
var clave = (v) => v.vid ?? v.sku ?? v.nombre;
var redondear = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
function stockTotal(lista2) {
  const conDato = (lista2 ?? []).filter((x) => typeof x?.total === "number" && Number.isFinite(x.total));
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

// supabase/functions/_compartido/opciones-envio.ts
function grupoEnvio(v) {
  const n = (x) => typeof x === "number" && Number.isFinite(x) && x > 0 ? String(Math.round(x * 100) / 100) : null;
  const peso = n(v?.pesoGramos);
  if (!peso) return null;
  return [peso, n(v?.largoMm) ?? "-", n(v?.anchoMm) ?? "-", n(v?.altoMm) ?? "-"].join("|");
}
function varianteDe(ficha, id) {
  if (id === null || id === void 0 || id === "") return null;
  const lista2 = Array.isArray(ficha?.variantes) ? ficha.variantes : [];
  return lista2.find((x) => String(x?.vid ?? "") === String(id)) ?? lista2.find((x) => String(x?.sku ?? "") === String(id)) ?? null;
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
    const lista2 = salida[pais] = salida[pais] ?? [];
    if (!lista2.some((x) => x.origen === c.origen)) lista2.push(c);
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

// supabase/functions/ali-catalogo/index.ts
var GATEWAY = "https://api-sg.aliexpress.com/sync";
var PROVEEDOR = "ALIEXPRESS";
var PAUSA_MS = 1500;
var MONEDA = "USD";
var DESTINOS_DEFECTO = ["ES", "US", "MX", "GB", "DE", "FR", "IT", "CA", "AU", "BR", "CO", "CL"];
var MAX_COTIZACIONES = 12;
var MAX_FOTO_BYTES = 100 * 1024;
var CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
var responder = (cuerpo, estado = 200) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, "Content-Type": "application/json" } });
var pausa = (ms) => new Promise((r) => setTimeout(r, ms));
var ahoraIso = () => (/* @__PURE__ */ new Date()).toISOString();
var secretosVistos = () => Object.keys(Deno.env.toObject()).filter((n) => /^(CJ|ALI)/i.test(n)).sort();
function numeroONulo(v) {
  if (v === null || v === void 0 || v === "") return null;
  const n = Number(String(v).replace(/[^\d.\-]/g, ""));
  return Number.isFinite(n) ? n : null;
}
function opcionesEnvioAli(datos) {
  const nodo = datos?.aliexpress_ds_freight_query_response?.result ?? datos?.aliexpress_ds_freight_query_response ?? {};
  return lista(nodo.delivery_options?.delivery_option_d_t_o ?? nodo.delivery_options).map((o) => {
    const gratisProveedor = o.free_shipping === true || o.free_shipping === "true";
    const precio = gratisProveedor ? 0 : numeroONulo(o.shipping_fee ?? o.freight_amount?.amount ?? o.shipping_fee_cent);
    return {
      nombre: String(o.company ?? o.service_name ?? o.code ?? "Envío AliExpress"),
      // Código del método (p. ej. CAINIAO_STANDARD): con él se crea el pedido en ese método. Nunca se enseña al comprador.
      codigo: o.code ? String(o.code) : o.service_name ? String(o.service_name) : null,
      seguimiento: o.tracking === true || o.tracking === "true" ? true : o.tracking === false || o.tracking === "false" ? false : null,
      precio,
      diasMin: numeroONulo(o.min_delivery_days ?? o.delivery_time_min),
      diasMax: numeroONulo(o.max_delivery_days ?? o.delivery_time_max ?? o.delivery_date_desc),
      textoDias: o.delivery_date_desc ?? null,
      origen: o.ship_from_country ? String(o.ship_from_country).toUpperCase() : null,
      gratis: gratisProveedor || precio === 0,
      gratisDesde: o.free_shipping_threshold ?? null
      // p. ej. «US $10.00»: envío gratis si el pedido llega a esa cantidad
    };
  });
}
function lista(v) {
  if (Array.isArray(v)) return v;
  if (typeof v === "string") return v.split(";").map((x) => x.trim()).filter(Boolean);
  if (v && typeof v === "object") {
    const primera = Object.values(v).find((x) => Array.isArray(x));
    if (primera) return primera;
    return [v];
  }
  return [];
}
function primerArray(v, nivel = 0) {
  if (Array.isArray(v)) return v;
  if (v && typeof v === "object" && nivel < 3) {
    for (const x of Object.values(v)) {
      const r = primerArray(x, nivel + 1);
      if (r) return r;
    }
  }
  return null;
}
function sinRepetidos(a) {
  return [...new Set(a.filter(Boolean))];
}
var slugTexto = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 60);
async function firmar(params, secreto) {
  const base = Object.keys(params).sort().map((k) => `${k}${params[k]}`).join("");
  const clave2 = await crypto.subtle.importKey("raw", new TextEncoder().encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const firma = await crypto.subtle.sign("HMAC", clave2, new TextEncoder().encode(base));
  return [...new Uint8Array(firma)].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}
function variantesDeAli(skus, paquete) {
  const peso = numeroONulo(paquete?.gross_weight);
  const cm = (v) => numeroONulo(v) !== null ? numeroONulo(v) * 10 : null;
  return skus.map((s, i) => {
    const propiedades = lista(s.ae_sku_property_dtos?.ae_sku_property_d_t_o ?? s.ae_sku_property_dtos);
    const nombre = propiedades.map((p) => p.property_value_definition_name ?? p.sku_property_value).filter(Boolean).join(" · ") || String(s.sku_attr ?? `Variante ${i + 1}`);
    const imagenSku = propiedades.map((p) => p.sku_image).find(Boolean) ?? null;
    const stock = numeroONulo(s.sku_available_stock ?? s.sku_available_quantity);
    const limite = numeroONulo(s.buy_amount_limit_set_by_promotion);
    const limiteCompra = limite !== null && limite >= 1 && String(s.limit_strategy ?? "") === "create_order_fail" ? Math.floor(limite) : null;
    const tramos = lista(s.wholesale_price_tiers?.wholesale_price ?? s.wholesale_price_tiers).map((t) => ({ desde: numeroONulo(t?.min_quantity), precio: numeroONulo(t?.wholesale_price) })).filter((t) => t.desde !== null && t.desde >= 2 && t.precio !== null && t.precio > 0).sort((a, b) => a.desde - b.desde);
    return {
      vid: s.sku_id ? String(s.sku_id) : null,
      nombre,
      nombreCompleto: nombre,
      // Código de la variante: el que da AliExpress; muchos productos de una sola variante lo traen VACÍO y Retador exige uno,
      // así que entonces se usa el identificador real de la variante en AliExpress («AE-» + sku_id). No se inventa nada.
      sku: String(s.sku_code ?? "").trim() || String(s.id ?? "").trim() || (s.sku_id ? `AE-${s.sku_id}` : null),
      clave: s.sku_attr ?? null,
      precio: numeroONulo(s.offer_sale_price ?? s.sku_price),
      pesoGramos: peso !== null ? Math.round(peso * 1e3) : null,
      largoMm: cm(paquete?.package_length),
      anchoMm: cm(paquete?.package_width),
      altoMm: cm(paquete?.package_height),
      imagen: imagenSku,
      stock: stock !== null ? [{ pais: null, total: stock, cj: null, fabrica: null }] : [],
      limiteCompra,
      ...tramos.length ? { preciosVolumen: tramos } : {}
    };
  });
}
var ORDEN_BUSQUEDA_ALI = { ventas: "orders,desc", precio_mayor: "min_price,desc", precio_menor: "min_price,asc" };
var CATEGORIA_MOVILES = "5090301";
var PALABRAS_ACCESORIO = /\b(fundas?|carcasas?|protector(es)?|templado|mica|case|cover|holster|soporte|holder|cables?|cargador(es)?|charger|correas?|strap|pegatinas?|repuestos?|placa|flex|bater[ií]as?|battery|lentes?|auriculares|cascos|earbuds?|buds|reloj|watch|band|pulsera|tablet|pad|tv|altavoz|speaker)\b/i;
var PALABRAS_MOVIL = /\b(tel[eé]fonos?|m[oó]vil(es)?|celular(es)?|smartphones?)\b/i;
var MARCAS_MOVIL = /\b(iphone|samsung|galaxy|xiaomi|redmi|poco|huawei|honor|oppo|vivo|realme|oneplus|motorola|moto|nokia|pixel|tecno|infinix|zte|nothing|oukitel|doogee|ulefone|blackview|umidigi|cubot|meizu|nubia|asus|sony|xperia|lg)\b/i;
var SOLO_PALABRAS_MOVIL = /^\s*((tel[eé]fonos?|m[oó]vil(es)?|celular(es)?|smartphones?|inteligentes?|android|5g|4g|baratos?|nuevos?|buenos?|de|para|y)\s*)+$/i;
var MINIMO_EN_CATEGORIA = 8;
function buscaUnMovil(texto) {
  if (PALABRAS_ACCESORIO.test(texto)) return false;
  if (PALABRAS_MOVIL.test(texto)) return true;
  return MARCAS_MOVIL.test(texto) && /\b[a-z]*\d+[a-z0-9]*\b/i.test(texto);
}
var MENSAJES = {
  "15": "App Key o App Secret incorrectos",
  "16": "Firma inválida: revisa el App Secret",
  "17": "La petición expiró o el formato de la hora no es el esperado",
  "19": "Access Token caducado: hay que renovar la autorización",
  "21": "Límite de llamadas alcanzado para esta app",
  "1001": "Falta un parámetro obligatorio"
};
async function atender(req, registro) {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ ok: false, error: "Usa POST" }, 405);
  const servicio = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const cuerpo = await req.json().catch(() => ({}));
  let accion = cuerpo?.accion ?? "probar";
  const interna = jwt !== "" && jwt === Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  registro.fijarContexto(String(cuerpo?.accion ?? "probar"), interna ? cuerpo?.origen : "administracion");
  let uid = "";
  if (interna) {
    if (accion !== "importar" && accion !== "envio" && accion !== "refrescar" && accion !== "detalle" && accion !== "buscar" && accion !== "buscar_foto" && accion !== "envio_variantes") return responder({ ok: false, error: "Esta acción no está permitida por la vía interna" }, 403);
  } else {
    const { data: auth } = await servicio.auth.getUser(jwt);
    uid = auth?.user?.id ?? "";
    if (!uid) return responder({ ok: false, error: "Sesión no válida" }, 401);
    const { data: yo } = await servicio.from("User").select("role").eq("id", uid).maybeSingle();
    if (yo?.role !== "ADMIN") return responder({ ok: false, error: "Solo el administrador puede usar el catálogo de proveedores" }, 403);
    if (accion === "importar" || accion === "refrescar") return responder({ ok: false, error: "Esta acción solo se pide desde las funciones internas (importar-enlace y monitor-proveedor)" }, 403);
  }
  const appKey = (Deno.env.get("ALIEXPRESS_APP_KEY") ?? Deno.env.get("ALI_APP_KEY") ?? "").trim();
  const appSecret = (Deno.env.get("ALIEXPRESS_APP_SECRET") ?? Deno.env.get("ALI_APP_SECRET") ?? "").trim();
  const diagnostico = {
    secretoAppKey: Boolean(appKey),
    secretoAppSecret: Boolean(appSecret),
    secretosVistos: secretosVistos(),
    longitudes: { appKey: appKey.length, appSecret: appSecret.length }
  };
  if (!appKey || !appSecret) return responder({ ok: false, error: "Faltan los secretos ALIEXPRESS_APP_KEY y ALIEXPRESS_APP_SECRET en las funciones de Supabase", ...diagnostico });
  const { data: fila0 } = await servicio.from("PlatformCredential").select("*").eq("provider", PROVEEDOR).maybeSingle();
  let fila = fila0;
  if (!fila) {
    const { data: nueva, error } = await servicio.from("PlatformCredential").insert({ provider: PROVEEDOR, label: "AliExpress (secretos de Supabase)", credentialsEnc: "ENTORNO", settings: {} }).select("*").single();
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
  const cerrarOk = async (extra) => {
    await servicio.from("PlatformCredential").update({ status: "CONNECTED", lastError: null, lastTestAt: ahoraIso(), usedThisMonth: (fila.usedThisMonth ?? 0) + llamadas, updatedAt: ahoraIso() }).eq("provider", PROVEEDOR);
    await guardarAjustes({ ultimaLlamada });
    return responder({ ok: true, llamadasAAliExpress: llamadas, ...extra, ...diagnostico });
  };
  async function ali(metodo, negocio = {}, intento = 1, archivo) {
    const espera = ultimaLlamada + PAUSA_MS - Date.now();
    if (espera > 0) await pausa(espera);
    if (/^aliexpress\.ds\.(product|freight|text|category|image)/.test(metodo) && !negocio.access_token) {
      const tk = await tokenVigente();
      if (tk) negocio = { ...negocio, access_token: tk };
    }
    const formatos = ajustes.formatoHora === "texto" ? ["texto", "ms"] : ["ms", "texto"];
    let ultimoError = null;
    for (const formato of formatos) {
      const params = {
        method: metodo,
        app_key: appKey,
        timestamp: formato === "ms" ? String(Date.now()) : (/* @__PURE__ */ new Date()).toISOString().replace("T", " ").slice(0, 19),
        format: "json",
        v: "2.0",
        sign_method: "sha256",
        ...Object.fromEntries(Object.entries(negocio).filter(([, v]) => v !== void 0 && v !== null && v !== "").map(([k, v]) => [k, String(v)]))
      };
      params.sign = await firmar(params, appSecret);
      const control = new AbortController();
      const t = setTimeout(() => control.abort(), 25e3);
      let json = {};
      let estado = 0;
      const inicioLlamada = Date.now();
      try {
        let res;
        if (archivo) {
          const fd = new FormData();
          for (const [k, v] of Object.entries(params)) fd.append(k, v);
          fd.append(archivo.campo, new Blob([archivo.bytes], { type: archivo.tipo }), "foto.jpg");
          res = await fetch(GATEWAY, { method: "POST", body: fd, signal: control.signal });
        } else {
          res = await fetch(GATEWAY, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" }, body: new URLSearchParams(params).toString(), signal: control.signal });
        }
        estado = res.status;
        const texto = await res.text();
        try {
          json = JSON.parse(texto);
        } catch {
          json = { texto_no_json: texto.slice(0, 300) };
        }
      } catch (e) {
        json = { error_response: { code: "RED", msg: `No se pudo conectar con AliExpress (${e.message})` } };
      } finally {
        clearTimeout(t);
        ultimaLlamada = Date.now();
        llamadas += 1;
      }
      const err = json?.error_response ?? (json?.code && json?.message ? { code: json.code, msg: json.message } : null);
      registro.anotar({ endpoint: metodo, ok: !err && !json?.texto_no_json, limite: /call.?limit|frequency|too many/i.test(`${err?.code ?? ""} ${err?.msg ?? err?.message ?? ""}`), ms: Date.now() - inicioLlamada });
      if (!err && !json?.texto_no_json) {
        if (ajustes.formatoHora !== formato) await guardarAjustes({ formatoHora: formato });
        return { ok: true, datos: json, mensaje: "", codigo: null };
      }
      const codigo = String(err?.code ?? estado);
      const mensaje = `${err?.msg ?? err?.message ?? json?.texto_no_json ?? "Error de AliExpress"}${MENSAJES[codigo] ? ` — ${MENSAJES[codigo]}` : ""}`;
      ultimoError = { mensaje, codigo, crudo: err ?? json };
      if (/call.?limit|frequency|too many/i.test(`${codigo} ${mensaje}`) && intento < 3) {
        await pausa(3e3 * intento);
        return await ali(metodo, negocio, intento + 1, archivo);
      }
      if (!/timestamp|expire|time|sign|17|16/i.test(`${codigo} ${mensaje}`)) break;
    }
    return { ok: false, datos: null, mensaje: ultimoError?.mensaje ?? "Error desconocido", codigo: ultimoError?.codigo ?? null, crudo: ultimoError?.crudo };
  }
  const fallo = async (mensaje, extra = {}) => {
    await marcarError(mensaje);
    return responder({ ok: false, error: mensaje, ...extra, ...diagnostico });
  };
  async function restToken(ruta, extra) {
    const params = { app_key: appKey, timestamp: String(Date.now()), sign_method: "sha256", ...extra };
    const base = ruta + Object.keys(params).sort().map((k) => `${k}${params[k]}`).join("");
    const clave2 = await crypto.subtle.importKey("raw", new TextEncoder().encode(appSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    params.sign = [...new Uint8Array(await crypto.subtle.sign("HMAC", clave2, new TextEncoder().encode(base)))].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    try {
      const res = await fetch(`https://api-sg.aliexpress.com/rest${ruta}`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" }, body: new URLSearchParams(params).toString() });
      const json = await res.json().catch(() => ({}));
      llamadas += 1;
      ultimaLlamada = Date.now();
      registro.anotar({ endpoint: `/rest${ruta}`, ok: Boolean(json?.access_token), ms: 0 });
      if (json?.access_token) return { ok: true, datos: json, mensaje: "" };
      return { ok: false, datos: json, mensaje: String(json?.message ?? json?.msg ?? json?.error_response?.msg ?? "AliExpress no devolvió el token").slice(0, 300) };
    } catch (e) {
      registro.anotar({ endpoint: `/rest${ruta}`, ok: false, ms: 0 });
      return { ok: false, datos: null, mensaje: `No se pudo conectar con AliExpress (${e.message})` };
    }
  }
  const guardarToken = async (d) => {
    const expiraEn = Number(d.expire_time) > 1e12 ? Number(d.expire_time) : Date.now() + (Number(d.expires_in) || 0) * 1e3;
    await guardarAjustes({ aliToken: { accessToken: d.access_token, refreshToken: d.refresh_token ?? ajustes.aliToken?.refreshToken ?? null, expiraEn, cuenta: d.user_nick ?? d.account ?? ajustes.aliToken?.cuenta ?? null, guardadoEn: ahoraIso() } });
  };
  async function tokenVigente() {
    const t = ajustes.aliToken;
    if (!t?.accessToken) return null;
    if (!t.expiraEn || t.expiraEn - Date.now() > 3e5 || !t.refreshToken) return t.accessToken;
    const r = await restToken("/auth/token/refresh", { refresh_token: t.refreshToken });
    if (r.ok) {
      await guardarToken(r.datos);
      return r.datos.access_token;
    }
    return t.accessToken;
  }
  if (accion === "autorizar") {
    const urlRetorno = "https://retadormarketplace.es/aliexpress/callback";
    const carga = `${uid}.${Date.now() + 15 * 6e4}`;
    const clave2 = await crypto.subtle.importKey("raw", new TextEncoder().encode(appSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const firma = [...new Uint8Array(await crypto.subtle.sign("HMAC", clave2, new TextEncoder().encode(carga)))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const state = "dropshippilot." + btoa(`${carga}.${firma}`).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const urlAutorizacion = `https://api-sg.aliexpress.com/oauth/authorize?response_type=code&force_auth=true&client_id=${encodeURIComponent(appKey)}&redirect_uri=${encodeURIComponent(urlRetorno)}&state=${state}`;
    const t = ajustes.aliToken;
    return responder({ ok: true, mensaje: t?.accessToken ? `Ya hay una cuenta autorizada${t.cuenta ? ` (${t.cuenta})` : ""}; puedes volver a autorizar si quieres cambiarla` : "Falta autorizar la cuenta de AliExpress", urlRetorno, urlAutorizacion, autorizada: Boolean(t?.accessToken), ...diagnostico });
  }
  if (accion === "probar") {
    const r = await ali("aliexpress.ds.recommend.feed.get", { feed_name: "DS bestseller", target_currency: MONEDA, target_language: "ES", country: "ES", page_size: 1, page_no: 1 });
    if (!r.ok) return await fallo(`AliExpress rechazó la prueba: ${r.mensaje}`, { codigoAli: r.codigo, detalleError: r.crudo });
    return await cerrarOk({ mensaje: "App Key y App Secret válidos: AliExpress respondió", formaRespuesta: Object.keys(r.datos ?? {}), autorizada: Boolean(ajustes.aliToken?.accessToken), avisos: ajustes.aliToken?.accessToken ? [`Cuenta autorizada${ajustes.aliToken.cuenta ? `: ${ajustes.aliToken.cuenta}` : ""}`] : ["Cuenta de AliExpress sin autorizar (hace falta para fichas y envío)"] });
  }
  if (accion === "feeds") {
    const r = await ali("aliexpress.ds.feedname.get", {});
    if (!r.ok) return await fallo(`AliExpress no devolvió los feeds: ${r.mensaje}`, { codigoAli: r.codigo, detalleError: r.crudo });
    const nodo = r.datos?.aliexpress_ds_feedname_get_response?.resp_result?.result ?? r.datos?.aliexpress_ds_feedname_get_response ?? r.datos;
    const feeds = lista(nodo?.promos?.promo ?? nodo?.promos).map((p) => ({ nombre: p.promo_name ?? p.name ?? null, productos: numeroONulo(p.product_num), descripcion: p.promo_desc ?? null }));
    return await cerrarOk({ mensaje: `${feeds.length} feeds disponibles`, feeds, formaRespuesta: Object.keys(nodo ?? {}) });
  }
  if (accion === "categorias") {
    let r = await ali("aliexpress.ds.category.get", { language: "es" });
    if (!r.ok) r = await ali("aliexpress.ds.category.get", {});
    if (!r.ok) return await fallo(`AliExpress no devolvió sus categorías: ${r.mensaje}`, { codigoAli: r.codigo, detalleError: r.crudo });
    const raiz = r.datos?.aliexpress_ds_category_get_response ?? r.datos ?? {};
    const nodo = raiz?.resp_result?.result ?? raiz?.result ?? raiz;
    const crudas = primerArray(nodo?.categories) ?? primerArray(nodo) ?? [];
    const leidas = crudas.map((c) => ({
      id: String(c.category_id ?? c.categoryId ?? c.id ?? ""),
      nombre: String(c.category_name ?? c.categoryName ?? c.name ?? "").trim(),
      padre: c.parent_category_id ?? c.parentCategoryId ?? c.parent_id ?? null
    })).filter((c) => c.id && c.nombre);
    if (!leidas.length) return responder({ ok: false, error: "AliExpress devolvió las categorías en un formato que no se pudo leer", forma: Object.keys(nodo ?? {}), ...diagnostico });
    const nombres = new Map(leidas.map((c) => [c.id, c.nombre]));
    const filas = leidas.map((c, i) => ({ provider: PROVEEDOR, externalId: c.id, name: c.nombre.slice(0, 120), slug: slugTexto(c.nombre), parentName: c.padre && nombres.get(String(c.padre)) ? nombres.get(String(c.padre)) : null, sortOrder: i, updatedAt: ahoraIso() }));
    for (let i = 0; i < filas.length; i += 300) {
      const { error } = await servicio.from("CatalogCategory").upsert(filas.slice(i, i + 300), { onConflict: "provider,externalId" });
      if (error) return await fallo(`No se pudieron guardar las categorías: ${error.message}`);
    }
    return await cerrarOk({ mensaje: `${filas.length} categorías de AliExpress guardadas`, categorias: filas.length });
  }
  if (accion === "descargar" && cuerpo?.modo === "busqueda") {
    const palabra = String(cuerpo?.palabra ?? "").trim().slice(0, 80);
    const categoryId = cuerpo?.categoryId ? String(cuerpo.categoryId).slice(0, 30) : void 0;
    const nombreCategoria = cuerpo?.categoryName ? String(cuerpo.categoryName).slice(0, 120) : null;
    if (!palabra && !categoryId) return responder({ ok: false, error: "Escribe una palabra o elige una categoría de AliExpress", ...diagnostico });
    const pagina = Math.max(1, Math.min(Math.floor(Number(cuerpo?.paginaInicial ?? 1)) || 1, 500));
    const tamano = Math.max(10, Math.min(Math.floor(Number(cuerpo?.tamano ?? 50)) || 50, 50));
    const sortBy = ORDEN_BUSQUEDA_ALI[String(cuerpo?.orden ?? "")];
    const movil = !categoryId && palabra && buscaUnMovil(palabra);
    const categoriaBusqueda = categoryId ?? (movil ? CATEGORIA_MOVILES : void 0);
    const nombreGuardado = nombreCategoria ?? (movil ? "Teléfonos móviles" : null);
    const pedir = (conOrden, clave3) => ali("aliexpress.ds.text.search", { keyWord: clave3, local: "es_ES", countryCode: "US", currency: MONEDA, pageSize: tamano, pageIndex: pagina, ...conOrden && sortBy ? { sortBy } : {}, ...categoriaBusqueda ? { categoryId: categoriaBusqueda } : {} });
    let clave2 = (movil && SOLO_PALABRAS_MOVIL.test(palabra) ? "smartphone" : palabra) || void 0;
    let r = await pedir(true, clave2);
    const avisos = movil ? ["Búsqueda de teléfonos: se buscó dentro de la categoría «Teléfonos móviles» para no traer fundas"] : [];
    const sinProductosPorError = (x) => {
      const rz = x?.datos?.aliexpress_ds_text_search_response ?? {};
      const cod = String(rz?.code ?? "00");
      return x?.ok && cod !== "00" && cod !== "0" && !primerArray((rz?.data ?? {})?.products);
    };
    if ((!r.ok || sinProductosPorError(r)) && !palabra && nombreCategoria) {
      clave2 = nombreCategoria;
      avisos.push("AliExpress pide una palabra para buscar: se usó el nombre de la categoría");
      r = await pedir(true, clave2);
    }
    if (!r.ok && sortBy) {
      avisos.push("AliExpress no aceptó ese orden: se usó el suyo");
      r = await pedir(false, clave2);
    }
    if (!r.ok) return await fallo(`AliExpress no pudo hacer la búsqueda: ${r.mensaje}`, { codigoAli: r.codigo });
    if (sinProductosPorError(r)) {
      const cod = String(r.datos?.aliexpress_ds_text_search_response?.code ?? "");
      return responder({ ok: false, error: `AliExpress no devolvió productos para esa búsqueda (respuesta «${cod}»). Prueba con otra palabra o categoría.`, llamadasAAliExpress: llamadas, ...diagnostico });
    }
    const raiz = r.datos?.aliexpress_ds_text_search_response ?? r.datos ?? {};
    const datos = raiz?.data ?? raiz?.result ?? raiz;
    const items = primerArray(datos?.products) ?? [];
    const total = numeroONulo(datos?.totalCount ?? datos?.total_count);
    const filas = items.map((i) => {
      const id = String(i.itemId ?? i.item_id ?? i.product_id ?? "");
      const foto = String(i.itemMainPic ?? i.item_main_pic ?? i.product_main_image_url ?? "");
      const imagen = foto ? foto.startsWith("//") ? `https:${foto}` : foto : null;
      const valoracion = numeroONulo(i.evaluateRate ?? i.evaluate_rate);
      return {
        provider: PROVEEDOR,
        externalId: id,
        title: String(i.title ?? i.product_title ?? "Producto AliExpress").slice(0, 250),
        description: "",
        categoryId: categoriaBusqueda ?? null,
        categoryName: nombreGuardado,
        imageUrl: imagen,
        images: imagen ? [imagen] : [],
        currency: MONEDA,
        costPrice: numeroONulo(i.targetSalePrice ?? i.salePrice ?? i.sale_price ?? i.targetOriginalPrice) ?? 0,
        stock: null,
        // la búsqueda no informa del stock: se consulta en la ficha
        rating: valoracion !== null ? Math.round(valoracion / 20 * 100) / 100 : null,
        ordersCount: numeroONulo(i.orders ?? i.lastest_volume),
        shipFrom: null,
        rawPayload: i,
        sourceUrl: `https://www.aliexpress.com/item/${id}.html`,
        source: "api",
        lastSyncedAt: ahoraIso(),
        updatedAt: ahoraIso()
      };
    }).filter((f) => f.externalId);
    const g = await guardarListado(servicio, PROVEEDOR, filas);
    if (g.error) return await fallo(`No se pudo guardar el catálogo: ${g.error}`);
    const hayMas = items.length > 0 && (total === null ? items.length >= 20 : pagina * items.length < total);
    return await cerrarOk({
      mensaje: `${items.length} recibidos de AliExpress · ${g.nuevos} nuevos · ${g.actualizados} ya estaban`,
      recibidos: items.length,
      guardados: filas.length,
      nuevos: g.nuevos,
      actualizados: g.actualizados,
      total,
      pagina,
      hayMas,
      avisos
    });
  }
  if (accion === "descargar") {
    let feed = String(cuerpo?.feed ?? ajustes.feedPorDefecto ?? "").slice(0, 120);
    if (!feed) {
      const rf = await ali("aliexpress.ds.feedname.get", {});
      if (!rf.ok) return await fallo(`AliExpress no devolvió los feeds: ${rf.mensaje}`, { codigoAli: rf.codigo, detalleError: rf.crudo });
      const nodoF = rf.datos?.aliexpress_ds_feedname_get_response?.resp_result?.result ?? rf.datos?.aliexpress_ds_feedname_get_response ?? rf.datos;
      const feedsDisp = lista(nodoF?.promos?.promo ?? nodoF?.promos).map((p) => ({ nombre: String(p.promo_name ?? p.name ?? ""), productos: numeroONulo(p.product_num) ?? 0 })).filter((f) => f.nombre);
      const masVendidos = feedsDisp.filter((f) => /bestseller/i.test(f.nombre));
      const elegido = [...masVendidos.length ? masVendidos : feedsDisp].sort((a, b) => b.productos - a.productos)[0];
      if (!elegido) return await fallo("AliExpress no devolvió ningún feed utilizable");
      feed = elegido.nombre;
      await guardarAjustes({ feedPorDefecto: feed });
    }
    const tamano = Math.max(1, Math.min(Number(cuerpo?.tamano ?? 50), 50));
    const paginas = Math.max(1, Math.min(Number(cuerpo?.paginas ?? 1), 3));
    const desde = Math.max(1, Number(cuerpo?.paginaInicial ?? 1));
    const pais = String(cuerpo?.pais ?? "ES").toUpperCase().slice(0, 2);
    let recibidos = 0;
    let guardados = 0;
    let nuevos = 0;
    let actualizados = 0;
    let hayMas = true;
    const avisos = [];
    let forma = [];
    for (let p = desde; p < desde + paginas; p += 1) {
      const pedir = (extra) => ali("aliexpress.ds.recommend.feed.get", { feed_name: feed, country: pais, target_currency: MONEDA, target_language: "ES", page_no: p, page_size: tamano, ...extra });
      let r = await pedir({ sort: cuerpo?.orden ?? "volumeDesc", category_id: cuerpo?.categoryId });
      if (!r.ok) {
        if (p === desde) return await fallo(`AliExpress respondió con error: ${r.mensaje}`, { codigoAli: r.codigo, detalleError: r.crudo });
        avisos.push(`Página ${p}: ${r.mensaje}`);
        break;
      }
      const sacarNodo = (datos) => datos?.aliexpress_ds_recommend_feed_get_response?.resp_result?.result ?? datos?.aliexpress_ds_recommend_feed_get_response?.result ?? datos?.aliexpress_ds_recommend_feed_get_response ?? {};
      const sacarItems = (n) => primerArray(n?.products) ?? primerArray(n?.product_list) ?? primerArray(n?.ae_item_list) ?? [];
      let nodo = sacarNodo(r.datos);
      let items = sacarItems(nodo);
      if (!items.length && p === desde) {
        avisos.push(`Primer intento vacío (recibidos=${nodo?.current_record_count ?? "?"}, total=${nodo?.total_record_count ?? "?"}); se repite sin orden`);
        await pausa(1500);
        r = await pedir({});
        if (r.ok) {
          nodo = sacarNodo(r.datos);
          items = sacarItems(nodo);
        }
      }
      if (p === desde) forma = [...Object.keys(nodo), `contadores→recibidos=${nodo?.current_record_count ?? "?"} total=${nodo?.total_record_count ?? "?"} terminado=${nodo?.is_finished ?? "?"}`, `products→${JSON.stringify(nodo?.products ?? null).slice(0, 300)}`, `producto→${Object.keys(items[0] ?? {}).slice(0, 40).join("|") || "sin productos"}`];
      recibidos += items.length;
      const filas = items.map((i) => {
        const id = String(i.product_id ?? i.productId ?? i.item_id ?? "");
        const principal = String(i.product_main_image_url ?? i.productImage ?? "");
        const imagenes = sinRepetidos([principal, ...lista(i.product_small_image_urls ?? i.image_urls).map(String)]);
        const valoracion = numeroONulo(i.evaluate_rate);
        const pedidos = numeroONulo(i.lastest_volume);
        return {
          provider: PROVEEDOR,
          externalId: id,
          title: String(i.product_title ?? i.title ?? "Producto AliExpress").slice(0, 250),
          description: "",
          categoryId: i.second_level_category_id ? String(i.second_level_category_id) : i.first_level_category_id ? String(i.first_level_category_id) : null,
          categoryName: i.second_level_category_name ?? i.first_level_category_name ?? null,
          imageUrl: imagenes[0] ?? null,
          images: imagenes.slice(0, 8),
          currency: MONEDA,
          costPrice: numeroONulo(i.target_sale_price ?? i.sale_price ?? i.target_original_price) ?? 0,
          stock: null,
          // el feed no informa del stock: se consulta en la ficha
          rating: valoracion !== null ? Math.round(valoracion / 20 * 100) / 100 : null,
          ordersCount: pedidos,
          shipFrom: null,
          rawPayload: i,
          sourceUrl: String(i.product_detail_url ?? `https://www.aliexpress.com/item/${id}.html`),
          source: "api",
          lastSyncedAt: ahoraIso(),
          updatedAt: ahoraIso()
        };
      }).filter((f) => f.externalId);
      if (filas.length) {
        const g = await guardarListado(servicio, PROVEEDOR, filas);
        if (g.error) return await fallo(`No se pudo guardar el catálogo: ${g.error}`);
        guardados += filas.length;
        nuevos += g.nuevos;
        actualizados += g.actualizados;
      }
      const terminado = String(nodo?.is_finished ?? "").toLowerCase() === "true";
      const totalListado = numeroONulo(nodo?.total_record_count);
      if (!items.length || terminado || totalListado !== null && p * tamano >= totalListado) {
        hayMas = false;
        break;
      }
    }
    const { data: conCat } = await servicio.from("CatalogItem").select("categoryId,categoryName").eq("provider", PROVEEDOR).not("categoryId", "is", null).limit(5e3);
    const unicas = /* @__PURE__ */ new Map();
    for (const c of conCat ?? []) if (c.categoryName) unicas.set(String(c.categoryId), String(c.categoryName));
    if (unicas.size) {
      await servicio.from("CatalogCategory").upsert(
        [...unicas.entries()].map(([id, nombre], i) => ({ provider: PROVEEDOR, externalId: id, name: nombre, slug: slugTexto(nombre), sortOrder: i, updatedAt: ahoraIso() })),
        { onConflict: "provider,externalId" }
      );
    }
    return await cerrarOk({ mensaje: `${recibidos} recibidos de AliExpress · ${nuevos} nuevos · ${actualizados} ya estaban`, recibidos, guardados, nuevos, actualizados, hayMas, avisos, forma: { claves: forma }, feed });
  }
  if (accion === "buscar") {
    const palabra = String(cuerpo?.palabra ?? "").trim().slice(0, 80);
    if (palabra.length < 2) return responder({ ok: false, error: "Escribe al menos 2 letras para buscar", ...diagnostico });
    const pagina = Math.max(1, Math.min(Number(cuerpo?.pagina ?? 1) || 1, 50));
    const tamano = Math.max(10, Math.min(Number(cuerpo?.tamano ?? 24) || 24, 40));
    const ORDEN_ALI = { ventas: "orders,desc", precio_mayor: "min_price,desc", precio_menor: "min_price,asc" };
    const sortBy = ORDEN_ALI[String(cuerpo?.orden ?? "")];
    const categoria = buscaUnMovil(palabra) ? CATEGORIA_MOVILES : void 0;
    const palabraEnCategoria = categoria && SOLO_PALABRAS_MOVIL.test(palabra) ? "smartphone" : palabra;
    const pedirBusqueda = (conOrden, conCategoria) => ali("aliexpress.ds.text.search", { keyWord: conCategoria && categoria ? palabraEnCategoria : palabra, local: "es_ES", countryCode: "US", currency: MONEDA, pageSize: tamano, pageIndex: pagina, ...conOrden && sortBy ? { sortBy } : {}, ...conCategoria && categoria ? { categoryId: categoria } : {} });
    const itemsDe = (x) => primerArray((x?.datos?.aliexpress_ds_text_search_response ?? x?.datos ?? {})?.data?.products) ?? [];
    let r = await pedirBusqueda(true, true);
    let ordenAplicado = Boolean(sortBy);
    let categoriaAplicada = Boolean(categoria);
    let deCategoria = [];
    if (sortBy && !r.ok || categoria && (!r.ok || itemsDe(r).length < MINIMO_EN_CATEGORIA)) {
      if (categoria && r.ok) deCategoria = itemsDe(r);
      const quitarOrden = Boolean(sortBy) && !r.ok;
      r = await pedirBusqueda(!quitarOrden, false);
      if (quitarOrden) ordenAplicado = false;
      categoriaAplicada = deCategoria.length > 0;
    }
    if (!r.ok) {
      await marcarError(`AliExpress respondió con error al buscar: ${r.mensaje}`);
      return responder({ ok: false, error: `AliExpress no pudo hacer la búsqueda: ${r.mensaje}`, codigoAli: r.codigo, llamadasAAliExpress: llamadas, ...diagnostico });
    }
    const raiz = r.datos?.aliexpress_ds_text_search_response ?? r.datos ?? {};
    const datos = raiz?.data ?? raiz?.result ?? raiz;
    const codigoNegocio = String(raiz?.code ?? "00");
    if (codigoNegocio !== "00" && codigoNegocio !== "0" && !primerArray(datos?.products)) {
      return responder({ ok: false, error: `AliExpress no pudo hacer la búsqueda: ${String(raiz?.msg ?? codigoNegocio)}`, forma: Object.keys(raiz ?? {}), llamadasAAliExpress: llamadas, ...diagnostico });
    }
    const normales = primerArray(datos?.products) ?? [];
    const idDe = (i) => String(i.itemId ?? i.item_id ?? i.product_id ?? "");
    const vistos = new Set(deCategoria.map(idDe));
    const items = [...deCategoria, ...normales.filter((i) => !vistos.has(idDe(i)))];
    const resultados = items.map((i) => {
      const id = String(i.itemId ?? i.item_id ?? i.product_id ?? "");
      const imagen = String(i.itemMainPic ?? i.item_main_pic ?? i.product_main_image_url ?? "");
      const valoracion = numeroONulo(i.evaluateRate ?? i.evaluate_rate);
      return {
        externalId: id,
        titulo: String(i.title ?? i.product_title ?? "Producto AliExpress").slice(0, 250),
        imagen: imagen ? imagen.startsWith("//") ? `https:${imagen}` : imagen : null,
        precioUsd: numeroONulo(i.targetSalePrice ?? i.salePrice ?? i.sale_price ?? i.targetOriginalPrice) ?? null,
        popularidad: numeroONulo(i.orders ?? i.lastest_volume),
        valoracion: valoracion !== null ? Math.round(valoracion / 20 * 10) / 10 : null,
        categoria: null,
        stock: null,
        url: `https://www.aliexpress.com/item/${id}.html`
      };
    }).filter((x) => x.externalId);
    const total = numeroONulo(datos?.totalCount ?? datos?.total_count);
    return await cerrarOk({
      mensaje: `${resultados.length} resultados`,
      buscado: palabra,
      pagina,
      total,
      // AliExpress entrega como mucho 20 por página aunque se le pidan más
      hayMas: normales.length >= Math.min(tamano, 20) || items.length >= Math.min(tamano, 20),
      resultados,
      ordenAplicado,
      categoria: categoriaAplicada ? "moviles" : null,
      forma: resultados.length ? void 0 : { raiz: Object.keys(raiz ?? {}), datos: Object.keys(datos ?? {}) }
    });
  }
  if (accion === "buscar_foto") {
    let bytes;
    try {
      const b64 = String(cuerpo?.imagen ?? "").replace(/^data:image\/[a-z+]+;base64,/i, "");
      bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    } catch {
      return responder({ ok: false, error: "La foto no se pudo leer. Prueba con otra.", ...diagnostico });
    }
    if (bytes.length < 1e3) return responder({ ok: false, error: "La foto no se pudo leer. Prueba con otra.", ...diagnostico });
    if (bytes.length > MAX_FOTO_BYTES) return responder({ ok: false, error: "La foto es demasiado grande. Prueba con otra o recórtala.", ...diagnostico });
    const texto4 = (i) => String.fromCharCode(bytes[i], bytes[i + 1], bytes[i + 2], bytes[i + 3]);
    const tipo = bytes[0] === 255 && bytes[1] === 216 ? "image/jpeg" : bytes[0] === 137 && bytes[1] === 80 ? "image/png" : texto4(0) === "RIFF" && texto4(8) === "WEBP" ? "image/webp" : null;
    if (!tipo) return responder({ ok: false, error: "La foto tiene que ser JPG, PNG o WebP.", ...diagnostico });
    const r = await ali("aliexpress.ds.image.search", { shpt_to: "US", target_currency: MONEDA, target_language: "ES", product_cnt: 20 }, 1, { campo: "image_file_bytes", bytes, tipo });
    if (!r.ok) {
      await marcarError(`AliExpress respondió con error al buscar por foto: ${r.mensaje}`);
      return responder({ ok: false, error: `AliExpress no pudo buscar con esa foto: ${r.mensaje}`, codigoAli: r.codigo, llamadasAAliExpress: llamadas, ...diagnostico });
    }
    const datos = r.datos?.aliexpress_ds_image_search_response?.data ?? {};
    const items = primerArray(datos?.products) ?? [];
    const vistos = /* @__PURE__ */ new Set();
    const resultados = items.map((i) => {
      const id = String(i.product_id ?? "");
      const imagen = String(i.product_main_image_url ?? "");
      const valoracion = numeroONulo(i.evaluate_rate);
      return {
        externalId: id,
        titulo: String(i.product_title ?? "Producto AliExpress").slice(0, 250),
        imagen: imagen ? imagen.startsWith("//") ? `https:${imagen}` : imagen : null,
        // El precio de esta búsqueda es de oferta, no el coste real: el coste sale de la ficha al añadirlo
        precioUsd: null,
        popularidad: numeroONulo(i.lastest_volume),
        valoracion: valoracion !== null ? Math.round(valoracion / 20 * 10) / 10 : null,
        categoria: i.second_level_category_name ? String(i.second_level_category_name) : null,
        stock: null,
        url: `https://www.aliexpress.com/item/${id}.html`
      };
    }).filter((x) => x.externalId && !vistos.has(x.externalId) && vistos.add(x.externalId));
    return await cerrarOk({ mensaje: `${resultados.length} resultados`, buscado: "foto", pagina: 1, total: numeroONulo(datos?.total_record_count), hayMas: false, resultados, forma: resultados.length ? void 0 : { datos: Object.keys(datos ?? {}) } });
  }
  if (accion === "sondear") {
    const rf = await ali("aliexpress.ds.feedname.get", {});
    if (!rf.ok) return await fallo(`AliExpress no devolvió los feeds: ${rf.mensaje}`, { codigoAli: rf.codigo, detalleError: rf.crudo });
    const nodoF = rf.datos?.aliexpress_ds_feedname_get_response?.resp_result?.result ?? rf.datos?.aliexpress_ds_feedname_get_response ?? rf.datos;
    const feeds = lista(nodoF?.promos?.promo ?? nodoF?.promos).map((p) => ({ nombre: String(p.promo_name ?? p.name ?? ""), productos: numeroONulo(p.product_num) ?? 0 })).filter((f) => f.nombre);
    const mayor = [...feeds].sort((a, b) => b.productos - a.productos)[0];
    const lineas = [`Feeds: ${feeds.length}. Mayor: ${mayor ? `${mayor.nombre} (${mayor.productos})` : "ninguno"}. «DS bestseller» declara ${feeds.find((f) => f.nombre === "DS bestseller")?.productos ?? "no figura"}`];
    const pruebas = [
      { etiqueta: "DS bestseller sin país", feed: "DS bestseller", extra: { target_currency: MONEDA, target_language: "EN" } },
      { etiqueta: `${mayor?.nombre ?? "feed mayor"} · ES`, feed: mayor?.nombre ?? "DS bestseller", extra: { country: "ES", target_currency: MONEDA, target_language: "ES" } },
      { etiqueta: `${mayor?.nombre ?? "feed mayor"} · sin país`, feed: mayor?.nombre ?? "DS bestseller", extra: { target_currency: MONEDA, target_language: "EN" } },
      { etiqueta: "DS bestseller · US", feed: "DS bestseller", extra: { country: "US", target_currency: MONEDA, target_language: "EN" } }
    ];
    for (const t of pruebas) {
      const r = await ali("aliexpress.ds.recommend.feed.get", { feed_name: t.feed, page_no: 1, page_size: 3, ...t.extra });
      if (!r.ok) {
        lineas.push(`${t.etiqueta}: error ${r.codigo ?? ""} ${r.mensaje}`.slice(0, 220));
        continue;
      }
      const n = r.datos?.aliexpress_ds_recommend_feed_get_response?.resp_result?.result ?? r.datos?.aliexpress_ds_recommend_feed_get_response?.result ?? r.datos?.aliexpress_ds_recommend_feed_get_response ?? {};
      const it = primerArray(n?.products) ?? [];
      lineas.push(`${t.etiqueta}: total=${n?.total_record_count ?? "?"} recibidos=${it.length}${it[0] ? ` campos=${Object.keys(it[0]).slice(0, 8).join("|")}` : ""}`);
      if (it.length) break;
    }
    return await cerrarOk({ mensaje: "Sondeo del feed de AliExpress", avisos: lineas });
  }
  if (accion === "refrescar") {
    const ids = (Array.isArray(cuerpo?.ids) ? cuerpo.ids : []).map(String).slice(0, 3);
    if (!ids.length) return responder({ ok: false, error: "Indica al menos un artículo", ...diagnostico });
    if (!ajustes.aliToken?.accessToken) return responder({ ok: false, error: "La cuenta de AliExpress todavía no está autorizada, así que no se pueden revisar los productos.", ...diagnostico });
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
      const paisPrecio = String(ficha.precio?.pais ?? "ES").toUpperCase().slice(0, 2);
      const r = await ali("aliexpress.ds.product.get", { product_id: pid, target_currency: MONEDA, target_language: "ES", country: paisPrecio, ship_to_country: paisPrecio });
      if (!r.ok) {
        informe.push({ id: item.id, ok: false, error: `Detalle: ${r.mensaje}`, codigoAli: r.codigo });
        continue;
      }
      const nodo = r.datos?.aliexpress_ds_product_get_response?.result ?? r.datos?.aliexpress_ds_product_get_response ?? {};
      const skus = lista(nodo.ae_item_sku_info_dtos?.ae_item_sku_info_d_t_o ?? nodo.ae_item_sku_info_dtos);
      const nuevas = variantesDeAli(skus, nodo.package_info_dto ?? {});
      if (!nuevas.length) {
        informe.push({ id: item.id, ok: false, posibleRetirada: true, error: "AliExpress no devolvió variantes: puede que el producto ya no esté disponible" });
        continue;
      }
      const cambios = compararVariantes(vigilarVariantes(ficha.variantes), vigilarVariantes(nuevas));
      const precios = nuevas.map((v) => v.precio).filter((p) => p !== null);
      const stockTotalAli = nuevas.reduce((a, v) => a + (v.stock[0]?.total ?? 0), 0);
      ficha.variantes = nuevas;
      if (precios.length) ficha.precio = { ...ficha.precio ?? {}, moneda: MONEDA, min: Math.min(...precios), max: Math.max(...precios), pais: paisPrecio, consultado: ahoraIso() };
      ficha.fuentes = { ...ficha.fuentes ?? {}, variantes: true, inventario: stockTotalAli > 0 };
      ficha.actualizado = ahoraIso();
      const { error: eDet } = await servicio.from("CatalogItemDetail").update({ ficha, fetchedAt: ahoraIso() }).eq("itemId", item.id);
      if (eDet) {
        informe.push({ id: item.id, ok: false, error: `No se pudo guardar la ficha: ${eDet.message}` });
        continue;
      }
      const tarjeta = { updatedAt: ahoraIso(), lastSyncedAt: ahoraIso() };
      if (precios.length) tarjeta.costPrice = Math.min(...precios);
      if (stockTotalAli > 0) tarjeta.stock = stockTotalAli;
      await servicio.from("CatalogItem").update(tarjeta).eq("id", item.id);
      informe.push({ id: item.id, ok: true, titulo: ficha.titulo ?? item.title, variantes: nuevas.length, cambios });
    }
    return await cerrarOk({ mensaje: `${informe.filter((i) => i.ok).length} de ${informe.length} productos revisados`, informe });
  }
  let filaNuevaId = null;
  let actualizarTarjeta = false;
  if (accion === "importar") {
    const pid = String(cuerpo?.pid ?? "").trim();
    if (!/^\d{8,20}$/.test(pid)) return responder({ ok: false, error: "El identificador del producto de AliExpress no es válido", ...diagnostico });
    if (!ajustes.aliToken?.accessToken) return responder({ ok: false, error: "La cuenta de AliExpress todavía no está autorizada, así que no se pueden leer fichas. El administrador debe pulsar «Autorizar» en Administración.", ...diagnostico });
    const { data: existente } = await servicio.from("CatalogItem").select("id").eq("provider", PROVEEDOR).eq("externalId", pid).maybeSingle();
    let idItem = existente?.id;
    if (!idItem) {
      const { data: creado, error: eNuevo } = await servicio.from("CatalogItem").insert({ provider: PROVEEDOR, externalId: pid, title: "Producto AliExpress", description: "", currency: MONEDA, costPrice: 0, images: [], tags: [], rawPayload: {}, sourceUrl: `https://www.aliexpress.com/item/${pid}.html`, source: "api", lastSyncedAt: ahoraIso(), updatedAt: ahoraIso() }).select("id").single();
      if (eNuevo || !creado) return responder({ ok: false, error: `No se pudo guardar el producto en el catálogo: ${eNuevo?.message ?? "sin respuesta"}`, ...diagnostico });
      idItem = creado.id;
      filaNuevaId = idItem;
    }
    cuerpo.ids = [idItem];
    actualizarTarjeta = true;
    accion = "detalle";
  }
  if (accion === "detalle") {
    const ids = (Array.isArray(cuerpo?.ids) ? cuerpo.ids : []).map(String).slice(0, 2);
    const paisPedido = String(cuerpo?.pais ?? "US").toUpperCase().slice(0, 2);
    if (!ids.length) return responder({ ok: false, error: "Indica al menos un artículo", ...diagnostico });
    const { data: items } = await servicio.from("CatalogItem").select("id,externalId,title,description").eq("provider", PROVEEDOR).in("id", ids);
    const informe = [];
    const skusDe = (x) => {
      const n = x?.datos?.aliexpress_ds_product_get_response?.result ?? x?.datos?.aliexpress_ds_product_get_response ?? {};
      return lista(n.ae_item_sku_info_dtos?.ae_item_sku_info_d_t_o ?? n.ae_item_sku_info_dtos);
    };
    for (const item of items ?? []) {
      const pid = String(item.externalId);
      let pais = paisPedido;
      let r = await ali("aliexpress.ds.product.get", { product_id: pid, target_currency: MONEDA, target_language: "ES", country: pais, ship_to_country: pais });
      if (r.ok && !skusDe(r).length) {
        const otro = pais === "US" ? "ES" : "US";
        const r2 = await ali("aliexpress.ds.product.get", { product_id: pid, target_currency: MONEDA, target_language: "ES", country: otro, ship_to_country: otro });
        if (r2.ok && skusDe(r2).length) {
          r = r2;
          pais = otro;
        }
      }
      if (!r.ok) {
        if (filaNuevaId && filaNuevaId === item.id) await servicio.from("CatalogItem").delete().eq("id", item.id);
        informe.push({ id: item.id, ok: false, error: `Detalle: ${r.mensaje}`, codigoAli: r.codigo });
        continue;
      }
      const nodo = r.datos?.aliexpress_ds_product_get_response?.result ?? r.datos?.aliexpress_ds_product_get_response ?? {};
      const base = nodo.ae_item_base_info_dto ?? {};
      const media = nodo.ae_multimedia_info_dto ?? {};
      const skus = lista(nodo.ae_item_sku_info_dtos?.ae_item_sku_info_d_t_o ?? nodo.ae_item_sku_info_dtos);
      const paquete = nodo.package_info_dto ?? {};
      const tienda = nodo.ae_store_info ?? {};
      const props = lista(nodo.ae_item_properties?.ae_item_property ?? nodo.ae_item_properties);
      const imagenes = sinRepetidos(lista(media.image_urls).map(String));
      const peso = numeroONulo(paquete.gross_weight);
      const variantes = variantesDeAli(skus, paquete);
      if (!variantes.length) {
        if (filaNuevaId && filaNuevaId === item.id) await servicio.from("CatalogItem").delete().eq("id", item.id);
        informe.push({ id: item.id, ok: false, error: "AliExpress no tiene ahora este producto a la venta para dropshipping (no devolvió ninguna variante ni para EE. UU. ni para España). Puede estar agotado o retirado." });
        continue;
      }
      const precios = variantes.map((v) => v.precio).filter((p) => p !== null);
      const stockTotal2 = variantes.reduce((a, v) => a + (v.stock[0]?.total ?? 0), 0);
      const valoracion = numeroONulo(base.avg_evaluation_rating);
      const totalResenas = numeroONulo(base.evaluation_count);
      const { data: previa } = await servicio.from("CatalogItemDetail").select("ficha,raw").eq("itemId", item.id).maybeSingle();
      const ficha = {
        proveedor: PROVEEDOR,
        pid,
        sku: null,
        titulo: String(base.subject ?? item.title),
        categoria: { id: base.category_id ?? null, ruta: [] },
        imagenes,
        descripcionHtml: String(base.detail ?? nodo.detail ?? ""),
        peso: { gramos: peso !== null ? Math.round(peso * 1e3) : null, conEmbalaje: null },
        materiales: [],
        embalaje: [],
        caracteristicasEnvio: [],
        opcionesProducto: [],
        propiedades: props.map((p) => ({ nombre: p.attr_name ?? null, valor: p.attr_value ?? null })).filter((p) => p.nombre),
        precioSugeridoCj: null,
        proveedorCj: null,
        tienda: { nombre: tienda.store_name ?? null, id: tienda.store_id ?? null, valoraciones: { envio: tienda.shipping_speed_rating ?? null, comunicacion: tienda.communication_rating ?? null, descripcion: tienda.item_as_described_rating ?? null } },
        videos: [],
        unidad: null,
        tipo: base.product_status_type ?? null,
        // Precio según la API de AliExpress para el país indicado (el que se usa al pedir por API); no es el precio personalizado de la app (bienvenida, monedas, cupones)
        precio: { moneda: MONEDA, min: precios.length ? Math.min(...precios) : null, max: precios.length ? Math.max(...precios) : null, pais, consultado: ahoraIso() },
        variantes,
        almacenes: [],
        origenes: previa?.ficha?.origenes ?? [],
        envio: previa?.ficha?.envio ?? { porOrigen: {} },
        resenas: { total: totalResenas, media: valoracion, lista: [] },
        enlace: `https://www.aliexpress.com/item/${pid}.html`,
        fuentes: { detalle: true, variantes: variantes.length > 0, inventario: stockTotal2 > 0, resenas: totalResenas !== null },
        avisos: [],
        actualizado: ahoraIso()
      };
      const { error: eDet } = await servicio.from("CatalogItemDetail").upsert({ itemId: item.id, ficha, raw: { ...previa?.raw ?? {}, producto: nodo }, fetchedAt: ahoraIso() }, { onConflict: "itemId" });
      if (eDet) {
        if (filaNuevaId && filaNuevaId === item.id) await servicio.from("CatalogItem").delete().eq("id", item.id);
        informe.push({ id: item.id, ok: false, error: `No se pudo guardar la ficha: ${eDet.message}` });
        continue;
      }
      const cambios = { updatedAt: ahoraIso() };
      if (imagenes.length) {
        cambios.images = imagenes.slice(0, 12);
        cambios.imageUrl = imagenes[0];
      }
      if (ficha.descripcionHtml) cambios.description = ficha.descripcionHtml.slice(0, 5e3);
      if (stockTotal2 > 0) cambios.stock = stockTotal2;
      if (valoracion !== null) cambios.rating = valoracion;
      if (precios.length) cambios.costPrice = Math.min(...precios);
      if (actualizarTarjeta) {
        if (ficha.titulo) cambios.title = ficha.titulo.slice(0, 250);
        if (base.category_id) cambios.categoryId = String(base.category_id);
      }
      await servicio.from("CatalogItem").update(cambios).eq("id", item.id);
      informe.push({ id: item.id, ok: true, titulo: ficha.titulo, imagenes: imagenes.length, variantes: variantes.length, almacenes: 0, origenes: [], resenas: 0, avisos: ficha.avisos, formaProducto: Object.keys(nodo) });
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
    const { data: item } = await servicio.from("CatalogItem").select("externalId").eq("id", id).maybeSingle();
    if (!det || !item || !Array.isArray(det.ficha?.variantes)) return responder({ ok: false, error: "Primero hay que completar la ficha de este artículo", ...diagnostico });
    const ficha = det.ficha;
    ficha.envio = { ...ficha.envio ?? {}, porOrigen: { ...ficha.envio?.porOrigen ?? {} }, porVariante: { ...ficha.envio?.porVariante ?? {} }, porCantidad: { ...ficha.envio?.porCantidad ?? {} } };
    const almacenDe = (vid) => {
      if (cantidad === 1) return ficha.envio.porVariante[vid] = { ...ficha.envio.porVariante[vid] ?? {} };
      const porN = ficha.envio.porCantidad[vid] = { ...ficha.envio.porCantidad[vid] ?? {} };
      return porN[String(cantidad)] = { ...porN[String(cantidad)] ?? {} };
    };
    const frescaN = (vid, origen, pais) => Object.entries(ficha.envio.porCantidad?.[vid]?.[String(cantidad)] ?? {}).some(([o, m]) => (origen === null || o === origen) && m?.[pais] && Date.now() - Date.parse(m[pais].actualizado) < 24 * 36e5);
    const crudo = { ...det.raw?.envioVariantes ?? {} };
    const fresca = (c) => c.actualizado !== null && Date.now() - Date.parse(c.actualizado) < 24 * 36e5;
    const avisos = [];
    const sinEnvio = [];
    let hechas = 0;
    let transitorios = 0;
    for (const idVar of pedidas) {
      const v = varianteDe(ficha, idVar);
      if (!v?.vid) {
        avisos.push(`La variante ${idVar} no está en la ficha`);
        continue;
      }
      for (const pais of paises) {
        if (cantidad === 1 ? (envioExactoDeVariante(ficha, v)[pais] ?? []).some(fresca) : frescaN(String(v.vid), null, pais)) continue;
        if (hechas >= MAX_COTIZACIONES) {
          avisos.push(`Se alcanzó el máximo de ${MAX_COTIZACIONES} cotizaciones por vez: vuelve a pedirlo para seguir`);
          break;
        }
        const r = await ali("aliexpress.ds.freight.query", {
          queryDeliveryReq: JSON.stringify({ productId: String(item.externalId), quantity: String(cantidad), shipToCountry: pais, selectedSkuId: String(v.vid), language: "es_ES", currency: MONEDA, locale: "es_ES" })
        });
        hechas += 1;
        if (!r.ok && /^RED$|call.?limit|frequency|too many|timeout|abort|expire/i.test(`${r.codigo ?? ""} ${r.mensaje}`)) {
          transitorios += 1;
          continue;
        }
        const opciones = r.ok ? opcionesEnvioAli(r.datos) : [];
        crudo[`${v.vid}:${pais}:${cantidad}`] = r.ok ? r.datos : { error: r.mensaje };
        const porVid = almacenDe(String(v.vid));
        for (const o of Object.keys(porVid)) if (porVid[o]?.[pais]) porVid[o] = { ...porVid[o], [pais]: void 0 };
        if (!opciones.length) {
          sinEnvio.push(`${v.nombre ?? v.vid} → ${pais}`);
          porVid.XX = { ...porVid.XX ?? {}, [pais]: { actualizado: ahoraIso(), opciones: [], error: r.ok ? "AliExpress no ofrece envío de esta variante a ese país" : r.mensaje } };
          continue;
        }
        const grupos = /* @__PURE__ */ new Map();
        for (const o of opciones) grupos.set(o.origen ?? "XX", [...grupos.get(o.origen ?? "XX") ?? [], o]);
        for (const [origen, ops] of grupos) porVid[origen] = { ...porVid[origen] ?? {}, [pais]: { actualizado: ahoraIso(), opciones: ops } };
      }
    }
    if (hechas > 0 && transitorios === hechas) return responder({ ok: false, error: "AliExpress no respondió a tiempo. Inténtalo de nuevo en unos minutos.", llamadasAAliExpress: hechas });
    const limpio = JSON.parse(JSON.stringify(ficha));
    const { error: eEnv } = await servicio.from("CatalogItemDetail").update({ ficha: limpio, raw: { ...det.raw ?? {}, envioVariantes: crudo } }).eq("itemId", id);
    if (eEnv) return await fallo(`No se pudo guardar el envío: ${eEnv.message}`);
    return await cerrarOk({ mensaje: `${hechas} cotizaciones exactas nuevas`, cotizadas: hechas - transitorios, sinEnvio, avisos });
  }
  if (accion === "envio") {
    const id = String((Array.isArray(cuerpo?.ids) ? cuerpo.ids[0] : cuerpo?.id) ?? "");
    if (!id) return responder({ ok: false, error: "Indica el artículo", ...diagnostico });
    const destinos = (Array.isArray(cuerpo?.paises) && cuerpo.paises.length ? cuerpo.paises : DESTINOS_DEFECTO).map((p) => String(p).toUpperCase().slice(0, 2));
    const { data: det } = await servicio.from("CatalogItemDetail").select("ficha,raw").eq("itemId", id).maybeSingle();
    const { data: item } = await servicio.from("CatalogItem").select("externalId").eq("id", id).maybeSingle();
    if (!det || !item) return responder({ ok: false, error: "Primero hay que completar la ficha de este artículo", ...diagnostico });
    const ficha = det.ficha ?? {};
    const conVid = (ficha.variantes ?? []).filter((v) => v?.vid);
    const existencias = (v) => Array.isArray(v?.stock) ? v.stock.reduce((a, x) => a + (typeof x?.total === "number" ? x.total : 0), 0) : 0;
    const porPrecio = (a, b) => (a.precio ?? 1e9) - (b.precio ?? 1e9);
    const sku = [...conVid.filter((v) => existencias(v) > 0)].sort(porPrecio)[0] ?? [...conVid].sort(porPrecio)[0];
    const sinExistencias = conVid.length > 0 && conVid.every((v) => existencias(v) <= 0);
    const envio = { origen: ficha.envio?.origen ?? null, porOrigen: { ...ficha.envio?.porOrigen ?? {} }, sinServicio: { ...ficha.envio?.sinServicio ?? {} } };
    const crudoEnvio = { ...det.raw?.envio ?? {} };
    const avisos = [];
    let hechas = 0;
    let transitorios = 0;
    const almacenesVistos = /* @__PURE__ */ new Set();
    const hayCotizacionReciente = (d) => Object.values(envio.porOrigen).some((m) => m?.[d] && Date.now() - new Date(m[d].actualizado).getTime() < 24 * 36e5 && !m[d].error) || envio.sinServicio[d] && Date.now() - new Date(envio.sinServicio[d].actualizado).getTime() < 24 * 36e5;
    for (const destino of destinos) {
      if (!cuerpo?.forzar && hayCotizacionReciente(destino)) continue;
      if (hechas >= MAX_COTIZACIONES) {
        avisos.push(`Se alcanzó el máximo de ${MAX_COTIZACIONES} cotizaciones por vez: vuelve a pulsar para seguir`);
        break;
      }
      const r = await ali("aliexpress.ds.freight.query", {
        queryDeliveryReq: JSON.stringify({ productId: String(item.externalId), quantity: "1", shipToCountry: destino, selectedSkuId: sku?.vid ?? "", language: "es_ES", currency: MONEDA, locale: "es_ES" })
      });
      hechas += 1;
      if (!r.ok && /^RED$|call.?limit|frequency|too many|timeout|abort|expire/i.test(`${r.codigo ?? ""} ${r.mensaje}`)) {
        transitorios += 1;
        avisos.push(`${destino}: AliExpress no respondió a tiempo; inténtalo de nuevo más tarde`);
        continue;
      }
      if (!r.ok) {
        envio.sinServicio[destino] = { variante: sku?.vid ?? null, actualizado: ahoraIso(), error: r.mensaje };
        crudoEnvio[destino] = { error: r.mensaje, detalle: r.crudo };
        continue;
      }
      crudoEnvio[destino] = r.datos;
      const opciones = opcionesEnvioAli(r.datos);
      if (!opciones.length) {
        envio.sinServicio[destino] = { variante: sku?.vid ?? null, actualizado: ahoraIso(), error: sinExistencias ? "AliExpress no tiene existencias de este producto ahora mismo y no ofrece envío" : "AliExpress no devolvió ningún método de envío para este país" };
        for (const o of Object.keys(envio.porOrigen)) delete envio.porOrigen[o][destino];
        continue;
      }
      delete envio.sinServicio[destino];
      const grupos = /* @__PURE__ */ new Map();
      for (const o of opciones) {
        const origen = o.origen ?? "XX";
        if (o.origen) almacenesVistos.add(o.origen);
        grupos.set(origen, [...grupos.get(origen) ?? [], o]);
      }
      for (const [origen, ops] of grupos) {
        envio.porOrigen[origen] = envio.porOrigen[origen] ?? {};
        envio.porOrigen[origen][destino] = { variante: sku?.vid ?? null, actualizado: ahoraIso(), opciones: ops };
      }
      for (const origen of Object.keys(envio.porOrigen)) if (!grupos.has(origen)) delete envio.porOrigen[origen][destino];
    }
    if (hechas > 0 && transitorios === hechas) return responder({ ok: false, error: "AliExpress no respondió a tiempo. Inténtalo de nuevo en unos minutos.", avisos });
    for (const origen of Object.keys(envio.porOrigen)) if (!Object.keys(envio.porOrigen[origen]).length) delete envio.porOrigen[origen];
    ficha.envio = envio;
    const conocidos = /* @__PURE__ */ new Set([...Object.keys(envio.porOrigen).filter((o) => o !== "XX")]);
    ficha.origenes = [...conocidos].map((pais) => ({ pais, total: null }));
    const { error: eEnv } = await servicio.from("CatalogItemDetail").update({ ficha, raw: { ...det.raw ?? {}, envio: crudoEnvio }, fetchedAt: ahoraIso() }).eq("itemId", id);
    if (eEnv) return await fallo(`No se pudo guardar el envío: ${eEnv.message}`);
    for (const a of conocidos) await servicio.rpc("catalogo_anadir_almacen", { p_provider: PROVEEDOR, p_ids: [String(item.externalId)], p_almacen: a });
    const cotizados = Object.keys(envio.porOrigen).flatMap((o) => Object.keys(envio.porOrigen[o]));
    const destinosConOpciones = [...new Set(cotizados)];
    if (destinosConOpciones.length) {
      const todosGratis = destinosConOpciones.every((d) => Object.values(envio.porOrigen).some((m) => (m?.[d]?.opciones ?? []).some((o) => o.gratis)));
      await servicio.from("CatalogItem").update({ freeShipping: todosGratis, updatedAt: ahoraIso() }).eq("id", id);
    }
    const textoDestino = (d) => {
      const ops = Object.values(envio.porOrigen).flatMap((m) => m?.[d]?.opciones ?? []);
      const precios = ops.map((o) => o.precio).filter((x) => x !== null);
      const dMin = Math.min(...ops.map((o) => o.diasMin ?? 999));
      const dMax = Math.max(...ops.map((o) => o.diasMax ?? 0));
      const desde = [...new Set(ops.map((o) => o.origen).filter(Boolean))].join("/");
      return `${d} (${ops.length} ${ops.length === 1 ? "método" : "métodos"}, desde ${precios.length ? Math.min(...precios).toFixed(2) : "?"} USD, ${dMin === 999 ? "?" : dMin}-${dMax || "?"} días${desde ? `, sale de ${desde}` : ""})`;
    };
    const resumen = {
      "Según AliExpress": {
        conServicio: destinos.filter((d) => destinosConOpciones.includes(d)).map(textoDestino),
        sinServicio: destinos.filter((d) => envio.sinServicio[d]),
        pendientes: destinos.filter((d) => !destinosConOpciones.includes(d) && !envio.sinServicio[d])
      }
    };
    return await cerrarOk({ mensaje: `${hechas} ${hechas === 1 ? "cotización nueva" : "cotizaciones nuevas"}`, resumen, avisos });
  }
  return responder({ ok: false, error: `Acción desconocida: ${accion}`, ...diagnostico });
}
Deno.serve(async (req) => {
  const registro = new RegistroLlamadas("ALIEXPRESS");
  try {
    return await atender(req, registro);
  } finally {
    await guardarAlTerminar(registro, () => createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } }));
  }
});
