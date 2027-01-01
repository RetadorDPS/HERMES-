// Paquete GENERADO con: node scripts/desplegar/empaquetar.mjs retador-tienda (no editar a mano)
// supabase/functions/retador-tienda/index.ts
import { createClient } from "jsr:@supabase/supabase-js@2";

// supabase/functions/_compartido/entidades.ts
var ENTIDADES = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  aacute: "á",
  eacute: "é",
  iacute: "í",
  oacute: "ó",
  uacute: "ú",
  Aacute: "Á",
  Eacute: "É",
  Iacute: "Í",
  Oacute: "Ó",
  Uacute: "Ú",
  agrave: "à",
  egrave: "è",
  igrave: "ì",
  ograve: "ò",
  ugrave: "ù",
  Agrave: "À",
  Egrave: "È",
  Igrave: "Ì",
  Ograve: "Ò",
  Ugrave: "Ù",
  acirc: "â",
  ecirc: "ê",
  icirc: "î",
  ocirc: "ô",
  ucirc: "û",
  Acirc: "Â",
  Ecirc: "Ê",
  Icirc: "Î",
  Ocirc: "Ô",
  Ucirc: "Û",
  auml: "ä",
  euml: "ë",
  iuml: "ï",
  ouml: "ö",
  uuml: "ü",
  yuml: "ÿ",
  Auml: "Ä",
  Euml: "Ë",
  Iuml: "Ï",
  Ouml: "Ö",
  Uuml: "Ü",
  atilde: "ã",
  otilde: "õ",
  Atilde: "Ã",
  Otilde: "Õ",
  ntilde: "ñ",
  Ntilde: "Ñ",
  ccedil: "ç",
  Ccedil: "Ç",
  aring: "å",
  Aring: "Å",
  aelig: "æ",
  AElig: "Æ",
  oslash: "ø",
  Oslash: "Ø",
  szlig: "ß",
  yacute: "ý",
  Yacute: "Ý",
  iexcl: "¡",
  iquest: "¿",
  ordf: "ª",
  ordm: "º",
  deg: "°",
  plusmn: "±",
  times: "×",
  divide: "÷",
  micro: "µ",
  middot: "·",
  sup1: "¹",
  sup2: "²",
  sup3: "³",
  frac14: "¼",
  frac12: "½",
  frac34: "¾",
  para: "¶",
  sect: "§",
  laquo: "«",
  raquo: "»",
  hellip: "…",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  sbquo: "‚",
  ldquo: "“",
  rdquo: "”",
  bdquo: "„",
  bull: "•",
  prime: "′",
  Prime: "″",
  trade: "™",
  reg: "®",
  copy: "©",
  euro: "€",
  pound: "£",
  yen: "¥",
  cent: "¢",
  dollar: "$",
  larr: "←",
  rarr: "→",
  uarr: "↑",
  darr: "↓",
  harr: "↔",
  check: "✓",
  hearts: "♥",
  star: "☆",
  le: "≤",
  ge: "≥",
  ne: "≠",
  asymp: "≈",
  shy: "",
  zwj: "",
  zwnj: "",
  lrm: "",
  rlm: "",
  ensp: " ",
  emsp: " ",
  thinsp: " "
};
function decodificarEntidades(texto3) {
  return texto3.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (m, e) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1));
      return Number.isFinite(n) && n > 0 && n <= 1114111 ? String.fromCodePoint(n) : m;
    }
    return ENTIDADES[e] ?? m;
  });
}

// supabase/functions/retador-tienda/retador.ts
var URL_RETADOR = "https://qsxtjuhueqdxoduyroli.supabase.co/functions/v1";
var VERSION_CONTRATO = 1;
var PREFIJO_SIMULADO = "dsp_sim_";
var FORMATO_TOKEN = /^dsp_[A-Za-z0-9_-]{16,80}$/;
var ErrorRetador = class extends Error {
  constructor(codigo, mensaje, http = 0, extra = {}) {
    super(mensaje);
    this.codigo = codigo;
    this.http = http;
    this.extra = extra;
  }
  codigo;
  http;
  extra;
};
var tokenConFormato = (t) => FORMATO_TOKEN.test(t);
var esSimulado = (t) => t.startsWith(PREFIJO_SIMULADO);
async function claveDerivada() {
  const base = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!base) throw new Error("Falta el secreto del servidor para cifrar");
  const enc = new TextEncoder();
  const material = await crypto.subtle.importKey("raw", enc.encode(base), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: enc.encode("dropshippilot"), info: enc.encode("token-tienda-v1") },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}
var aB64 = (b) => btoa(String.fromCharCode(...b));
var deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function cifrar(texto3) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await claveDerivada(), new TextEncoder().encode(texto3)));
  return `v1.${aB64(iv)}.${aB64(cifrado)}`;
}
async function descifrar(valor) {
  const [version, iv, datos] = valor.split(".");
  if (version !== "v1" || !iv || !datos) throw new ErrorRetador("token_ilegible", "El token guardado no se puede leer. Vuelve a conectar Retador.");
  try {
    const claro = await crypto.subtle.decrypt({ name: "AES-GCM", iv: deB64(iv) }, await claveDerivada(), deB64(datos));
    return new TextDecoder().decode(claro);
  } catch {
    throw new ErrorRetador("token_ilegible", "El token guardado no se puede leer. Vuelve a conectar Retador.");
  }
}
async function llamarRetador(token, accion, cuerpo = {}) {
  const simulado = esSimulado(token);
  const url = simulado ? `${Deno.env.get("SUPABASE_URL")}/functions/v1/retador-simulado` : `${URL_RETADOR}/dropship-${accion.replaceAll("_", "-")}`;
  const cabeceras = { "Content-Type": "application/json", "x-dropship-token": token };
  if (simulado) {
    cabeceras["Authorization"] = `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`;
    cabeceras["x-accion"] = accion;
  }
  let res;
  try {
    res = await fetch(url, { method: "POST", headers: cabeceras, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(9e4) });
  } catch (e) {
    throw new ErrorRetador("retador_no_responde", `No se pudo contactar con Retador (${e.name === "TimeoutError" ? "tardó demasiado" : "sin conexión"}). Inténtalo de nuevo en un momento.`);
  }
  let json = null;
  try {
    json = await res.json();
  } catch {
  }
  if (!json || typeof json !== "object") {
    throw new ErrorRetador("respuesta_invalida", `Retador respondió algo que no se entiende (HTTP ${res.status}).`, res.status);
  }
  if (json.ok !== true) {
    const { ok: _ok, codigo, error, ...extra } = json;
    throw new ErrorRetador(String(codigo ?? `http_${res.status}`), String(error ?? `Retador rechazó la petición (HTTP ${res.status}).`), res.status, extra);
  }
  if (json.version_contrato !== VERSION_CONTRATO) {
    throw new ErrorRetador("version_contrato", `Retador usa la versión ${json.version_contrato ?? "desconocida"} del contrato y esta app espera la ${VERSION_CONTRATO}. Hay que actualizar uno de los dos lados.`);
  }
  return json;
}
async function capacidadesDeRetador() {
  try {
    const res = await fetch(`${URL_RETADOR}/dropship-capacidades`, { method: "GET", signal: AbortSignal.timeout(15e3) });
    const json = await res.json().catch(() => null);
    const c = json?.capacidades ?? {};
    return { vincularCuenta: json?.ok === true && c.vincular_cuenta === true, vincularUrl: typeof json?.vincular_url === "string" ? json.vincular_url : null };
  } catch {
    return { vincularCuenta: false, vincularUrl: null };
  }
}
async function llamarRetadorApp(nombre, secreto, cuerpo, token) {
  const cabeceras = { "Content-Type": "application/json", "x-dropship-cliente": secreto };
  if (token) cabeceras["x-dropship-token"] = token;
  let res;
  try {
    res = await fetch(`${URL_RETADOR}/dropship-${nombre}`, { method: "POST", headers: cabeceras, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(3e4) });
  } catch (e) {
    throw new ErrorRetador("retador_no_responde", `No se pudo contactar con Retador (${e.name === "TimeoutError" ? "tardó demasiado" : "sin conexión"}). Inténtalo de nuevo en un momento.`);
  }
  const json = await res.json().catch(() => null);
  if (!json || typeof json !== "object") throw new ErrorRetador("respuesta_invalida", `Retador respondió algo que no se entiende (HTTP ${res.status}).`, res.status);
  if (json.ok !== true) {
    const { ok: _ok, codigo, error, ...extra } = json;
    throw new ErrorRetador(String(codigo ?? `http_${res.status}`), String(error ?? `Retador rechazó la petición (HTTP ${res.status}).`), res.status, extra);
  }
  return json;
}
var CODIGOS_TOKEN_MUERTO = /* @__PURE__ */ new Set(["token_invalido", "token_caducado", "token_ilegible", "vendedor_suspendido"]);
function tarifasDeConfig(cfg) {
  const t = cfg?.tarifas ?? {};
  const num2 = (v) => typeof v === "number" && Number.isFinite(v) ? v : null;
  const hub = num2(t.hub_usd_por_libra);
  const com = num2(t.comision_pct_ganancia);
  const pct = num2(t.pasarela_pct);
  const fija = num2(t.pasarela_fija_usd);
  if (hub === null || com === null || pct === null || fija === null) return null;
  const dias = Array.isArray(t.dias_hub_cuba) && t.dias_hub_cuba.length === 2 ? [Number(t.dias_hub_cuba[0]), Number(t.dias_hub_cuba[1])] : [0, 0];
  return {
    hubUsdPorLibra: hub,
    diasHubCuba: dias,
    comisionPctGanancia: com,
    pasarelaPct: pct,
    pasarelaFijaUsd: fija,
    pasarelaACargo: t.pasarela_a_cargo === "comprador" ? "comprador" : t.pasarela_a_cargo === "retador" ? "retador" : "vendedor",
    comisionBase: t.comision_base === "precio_venta_menos_costo_cuba" ? "precio_venta_menos_costo_cuba" : t.comision_base === "precio_venta_menos_costo_producto_menos_pasarela" ? "precio_venta_menos_costo_producto_menos_pasarela" : "precio_venta_menos_costo_producto",
    ...num2(t.ganancia_minima_retador_usd) !== null ? { gananciaMinimaRetadorUsd: num2(t.ganancia_minima_retador_usd) } : {}
  };
}
var ORIGENES_IMAGEN = [/(^|\.)alicdn\.com$/i, /(^|\.)aliexpress-media\.com$/i, /(^|\.)cjdropshipping\.com$/i, /(^|\.)supabase\.co$/i];
function imagenPermitida(url) {
  if (typeof url !== "string") return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && ORIGENES_IMAGEN.some((r) => r.test(u.hostname));
  } catch {
    return false;
  }
}
function htmlATexto(html, max = 5e3) {
  const sinEtiquetas = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<\s*br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n").replace(/<li[^>]*>/gi, "• ").replace(/<[^>]+>/g, " ");
  const texto3 = decodificarEntidades(sinEtiquetas).replace(/[ \t\f\v\u00a0]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return texto3.length <= max ? texto3 : `${texto3.slice(0, max - 1).trimEnd()}…`;
}
function recortar(texto3, max) {
  const t = texto3.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const corte = t.slice(0, max - 1);
  const ultimo = corte.lastIndexOf(" ");
  return `${(ultimo > max * 0.6 ? corte.slice(0, ultimo) : corte).trimEnd()}…`;
}

// supabase/functions/_compartido/retador-costes.ts
var round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
var GRAMOS_POR_LIBRA = 453.592;
var esContratoV13 = (t) => Boolean(t) && typeof t.gananciaMinimaRetadorUsd === "number" && Number.isFinite(t.gananciaMinimaRetadorUsd) && t.gananciaMinimaRetadorUsd >= 0;
var esNumero = (n) => typeof n === "number" && Number.isFinite(n) && n >= 0;
var PESO_DUDOSO_MAX_G = 150;
var PESO_DUDOSO_COSTE_MIN_USD = 100;
function motivoPesoDudoso(pesoGramos, costeUsd) {
  if (!esNumero(pesoGramos) || pesoGramos <= 0 || !esNumero(costeUsd)) return null;
  if (pesoGramos <= PESO_DUDOSO_MAX_G && costeUsd >= PESO_DUDOSO_COSTE_MIN_USD) return `${pesoGramos} g para un producto que cuesta ${costeUsd.toFixed(2)} USD`;
  return null;
}
function datosQueFaltan(e) {
  const falta = [];
  if (!esNumero(e.costeUsd)) falta.push("coste de la variante");
  if (!esNumero(e.envioHubUsd)) falta.push("envío del proveedor al hub de EE. UU.");
  if (!esNumero(e.pesoGramos) || e.pesoGramos <= 0) falta.push("peso real");
  if (!e.tarifas || !esNumero(e.tarifas.hubUsdPorLibra)) falta.push("tarifa hub→Cuba de Retador");
  return falta;
}
function costePuestoEnCuba(e) {
  if (datosQueFaltan(e).length) return null;
  const producto = round2(e.costeUsd);
  const envioHub = round2(e.envioHubUsd);
  const hubCuba = round2(e.pesoGramos / GRAMOS_POR_LIBRA * e.tarifas.hubUsdPorLibra);
  return { producto, envioHub, hubCuba, total: round2(producto + envioHub + hubCuba) };
}
function faltanParaPublicar(e) {
  const dudoso = motivoPesoDudoso(e.pesoGramos, e.costeUsd);
  if (dudoso) return [`un peso creíble del proveedor (informa ${dudoso}); sin él el envío saldría mucho más barato de lo real`];
  if (esContratoV13(e.tarifas)) return esNumero(e.costeUsd) ? [] : ["coste de la variante"];
  return datosQueFaltan(e);
}
function costeParaPublicar(e) {
  if (motivoPesoDudoso(e.pesoGramos, e.costeUsd)) return null;
  const completo = costePuestoEnCuba(e);
  if (completo) return completo;
  if (esContratoV13(e.tarifas) && esNumero(e.costeUsd)) {
    const producto = round2(e.costeUsd);
    return { producto, envioHub: 0, hubCuba: 0, total: producto, sinEnvio: true };
  }
  return null;
}
function costeBase(costeTotal, costeProducto, t) {
  if (t.comisionBase === "precio_venta_menos_costo_cuba" || costeProducto === void 0) return costeTotal;
  return costeProducto;
}
function pasarelaDelVendedor(precio, t) {
  if (t.pasarelaACargo === "comprador" || t.pasarelaACargo === "retador") return 0;
  return round2(precio * (t.pasarelaPct / 100) + t.pasarelaFijaUsd);
}
function liquidacion(precio, costeTotal, t, costeProducto) {
  if (esContratoV13(t)) return liquidacionV13(precio, costeTotal, t, costeProducto);
  const base = costeBase(costeTotal, costeProducto, t);
  const ganancia = round2(precio - base);
  const comision = round2(Math.max(0, ganancia) * (t.comisionPctGanancia / 100));
  const pasarela = round2(precio * (t.pasarelaPct / 100) + t.pasarelaFijaUsd);
  const neto = round2(ganancia - comision - pasarelaDelVendedor(precio, t));
  return { precio: round2(precio), coste: round2(base), ganancia, comision, pasarela, neto, margenNetoPct: precio > 0 ? round2(neto / precio * 100) : 0 };
}
var pasarelaLaPagaElVendedor = (t) => t.pasarelaACargo !== "retador" && t.pasarelaACargo !== "comprador";
function liquidacionV13(precio, costeTotal, t, costeProducto) {
  const producto = costeProducto ?? costeTotal;
  const envio = costeProducto === void 0 ? 0 : Math.max(0, round2(costeTotal - costeProducto));
  const ganancia = round2(precio - producto);
  const pasarela = round2((precio + envio) * (t.pasarelaPct / 100) + t.pasarelaFijaUsd);
  const descuenta = pasarelaLaPagaElVendedor(t);
  const antesDeComision = descuenta && t.comisionBase === "precio_venta_menos_costo_producto_menos_pasarela";
  const base = round2(ganancia - (antesDeComision ? pasarela : 0));
  const comision = round2(Math.max(0, base) * (t.comisionPctGanancia / 100));
  const neto = round2(base - comision - (descuenta && !antesDeComision ? pasarela : 0));
  return { precio: round2(precio), coste: round2(producto), ganancia, comision, pasarela, neto, margenNetoPct: precio > 0 ? round2(neto / precio * 100) : 0 };
}
var techoCentimo = (n) => Math.ceil(Number((n * 100).toFixed(6))) / 100;
function precioMinimoV13(costeTotal, t, costeProducto) {
  const producto = costeProducto ?? costeTotal;
  const g = t.pasarelaPct / 100;
  const minimoRetador = techoCentimo((producto + t.pasarelaFijaUsd + t.gananciaMinimaRetadorUsd) / (1 - g));
  if (!pasarelaLaPagaElVendedor(t)) return minimoRetador;
  const envio = costeProducto === void 0 ? 0 : Math.max(0, costeTotal - costeProducto);
  const sinPerdida = techoCentimo((producto + envio * g + t.pasarelaFijaUsd) / (1 - g));
  return Math.max(minimoRetador, sinPerdida);
}
function precioMinimoSinPerdida(costeTotal, t, costeProducto) {
  if (esContratoV13(t)) return precioMinimoV13(costeTotal, t, costeProducto);
  const base = costeBase(costeTotal, costeProducto, t);
  const k = t.comisionPctGanancia / 100;
  const vendedorPaga = t.pasarelaACargo === "vendedor" || t.pasarelaACargo === void 0;
  const g = vendedorPaga ? t.pasarelaPct / 100 : 0;
  const f = vendedorPaga ? t.pasarelaFijaUsd : 0;
  const denominador = 1 - k - g;
  const sinPerdida = denominador <= 0 ? Number.POSITIVE_INFINITY : Math.ceil((base * (1 - k) + f) / denominador * 100) / 100;
  return Math.max(sinPerdida, Math.ceil(costeTotal * 100) / 100);
}
function precioMinimoContandoEnvio(costeTotal, t, costeProducto) {
  const envio = Math.max(0, round2(costeTotal - costeProducto));
  const suelo = precioMinimoSinPerdida(costeTotal, t, costeProducto);
  if (envio === 0) return suelo;
  const sirve = (precio) => liquidacion(precio, costeTotal, t, costeProducto).neto - envio >= 0;
  let bajo = Math.round(suelo * 100);
  let alto = Math.max(bajo, Math.round((costeTotal + envio + 5) * 100));
  while (!sirve(alto / 100) && alto < 1e8) alto *= 2;
  while (bajo < alto) {
    const medio = Math.floor((bajo + alto) / 2);
    if (sirve(medio / 100)) alto = medio;
    else bajo = medio + 1;
  }
  return Math.max(suelo, bajo / 100);
}
function precioMinimoPorBase(base, costeTotal, t, costeProducto) {
  return base === "producto" ? precioMinimoSinPerdida(costeTotal, t, costeProducto) : precioMinimoContandoEnvio(costeTotal, t, costeProducto);
}
function liquidacionEnvioIncluido(precio, costeProducto, envio, t) {
  const pasarela = pasarelaLaPagaElVendedor(t) ? round2(precio * (t.pasarelaPct / 100) + t.pasarelaFijaUsd) : 0;
  const base = round2(precio - costeProducto - Math.max(0, envio) - pasarela);
  const comision = round2(Math.max(0, base) * (t.comisionPctGanancia / 100));
  return { neto: round2(base - comision), pasarela, comision, envio: round2(Math.max(0, envio)) };
}
function paisesEnvioIncluido(v) {
  if (v === void 0 || v === null) return [];
  if (!Array.isArray(v) || v.length > 20) return null;
  const lista = [...new Set(v.map((x) => String(x ?? "").trim().toUpperCase()))];
  return lista.every((p) => /^[A-Z]{2}$/.test(p)) ? lista : null;
}
function precioConEnvioSumado(precioProducto, costeProducto, envio, t) {
  const objetivo = liquidacion(precioProducto, costeProducto, t, costeProducto).neto;
  const e = Math.max(0, round2(envio));
  const vale = (p) => liquidacionEnvioIncluido(p, costeProducto, e, t).neto >= objetivo;
  let bajo = Math.round((precioProducto + e) * 100);
  let alto = bajo;
  while (!vale(alto / 100) && alto < 1e8) alto = alto + Math.max(1, Math.round(alto * 0.05));
  while (bajo < alto) {
    const medio = Math.floor((bajo + alto) / 2);
    if (vale(medio / 100)) alto = medio;
    else bajo = medio + 1;
  }
  const precio = alto / 100;
  return { precio, neto: liquidacionEnvioIncluido(precio, costeProducto, e, t).neto, netoSinEnvio: objetivo };
}

// supabase/functions/_compartido/retador-stock.ts
function precioDeOpcion(o) {
  if (typeof o?.precio === "number" && Number.isFinite(o.precio)) return o.precio;
  return o?.gratis === true ? 0 : null;
}
function envioAlHub(ficha, origenes = null) {
  let mejor = null;
  const porOrigen = ficha?.envio?.porOrigen ?? {};
  for (const [origen, destinos] of Object.entries(porOrigen)) {
    if (origenes && !origenes.has(origen)) continue;
    const opciones = destinos?.US?.opciones;
    if (!Array.isArray(opciones)) continue;
    for (const o of opciones) {
      const precio = precioDeOpcion(o);
      if (precio === null) continue;
      if (!mejor || precio < mejor.precio) mejor = { precio, origen, dias: typeof o.diasMin === "number" && typeof o.diasMax === "number" ? [o.diasMin, o.diasMax] : null };
    }
  }
  return mejor;
}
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

// supabase/functions/_compartido/retador-pedidos.ts
var ESTADOS = /* @__PURE__ */ new Set(["pendiente", "comprado", "enviado", "entregado", "error", "cancelado"]);
var texto = (v, max = 300) => typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
function parsearRef(ref) {
  if (typeof ref !== "string") return null;
  const m = /^dsp:([0-9a-f-]{36}):([0-9a-f-]{36})$/i.exec(ref.trim());
  return m ? { tiendaId: m[1], productoId: m[2] } : null;
}
function normalizarPedido(crudo) {
  const pedidoId = texto(crudo?.pedido_id, 80);
  if (!pedidoId) return { ok: false, motivo: "el pedido no trae identificador" };
  const numero = texto(crudo?.numero, 60) ?? pedidoId.slice(0, 8);
  if (!Array.isArray(crudo?.lineas) || crudo.lineas.length < 1 || crudo.lineas.length > 50) return { ok: false, motivo: "el pedido no trae líneas válidas" };
  const lineas = [];
  for (const l of crudo.lineas) {
    const sku = texto(l?.sku, 120);
    const cantidad = Number(l?.cantidad);
    const precio = Number(l?.precio_venta_usd);
    if (!sku || !texto(l?.ref) || !Number.isInteger(cantidad) || cantidad < 1 || cantidad > 1e3 || !Number.isFinite(precio) || precio <= 0) {
      return { ok: false, motivo: `una línea no es válida (${sku ?? "sin sku"})` };
    }
    lineas.push({ ref: String(l.ref).trim(), sku, cantidad, precioVentaUsd: Math.round(precio * 100) / 100 });
  }
  const e = crudo?.entrega ?? {};
  const pais = texto(e.pais, 10)?.toUpperCase() ?? null;
  const nombre = texto(e.nombre, 120);
  const direccion1 = texto(e.direccion1, 200);
  const ciudad = texto(e.ciudad, 100);
  if (!pais || !/^[A-Z]{2}$/.test(pais) || !nombre || !direccion1 || !ciudad) return { ok: false, motivo: "faltan datos de entrega (país, nombre, dirección o ciudad)" };
  const tipo = e.tipo === "directa" ? "directa" : e.tipo === "centro_logistico" ? "centro_logistico" : null;
  if (!tipo) return { ok: false, motivo: "el tipo de entrega no es válido" };
  const estadoCompra = ESTADOS.has(crudo?.estado_compra) ? crudo.estado_compra : null;
  if (!estadoCompra) return { ok: false, motivo: "el estado de compra no es válido" };
  const pagadoEn = texto(crudo?.pagado_en, 40);
  if (!pagadoEn || Number.isNaN(Date.parse(pagadoEn))) return { ok: false, motivo: "la fecha de pago no es válida" };
  return {
    ok: true,
    pedido: {
      pedidoId,
      numero,
      pagadoEn,
      moneda: texto(crudo?.moneda, 3)?.toUpperCase() ?? "USD",
      lineas,
      entrega: {
        tipo,
        pais,
        nombre,
        telefono: texto(e.telefono, 40),
        direccion1,
        direccion2: texto(e.direccion2, 200),
        ciudad,
        provincia: texto(e.provincia, 100),
        codigoPostal: texto(e.codigo_postal, 20),
        referencia: texto(e.referencia, 60)
      },
      estadoCompra,
      proveedorPedidoId: texto(crudo?.proveedor_pedido_id, 120)
    }
  };
}
function efectoDeCancelacion(estadoLocal) {
  if (["PENDING", "PAID", "SUPPLIER_ERROR"].includes(estadoLocal)) return { estado: "CANCELED", aviso: null };
  if (["SUPPLIER_PURCHASED", "SHIPPED", "DELIVERED"].includes(estadoLocal)) {
    return { estado: null, aviso: "Retador canceló este pedido DESPUÉS de comprarlo al proveedor: revisa con el proveedor si se puede cancelar o devolver." };
  }
  return { estado: null, aviso: null };
}

// supabase/functions/_compartido/resenas.ts
var MAX_MUESTRA = 20;
var MAX_TEXTO = 500;
var num = (v) => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};
var texto2 = (v, max) => typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
function resenasParaRetador(ficha, proveedor) {
  const r = ficha?.resenas;
  if (!r || typeof r !== "object") return null;
  const media = num(r.media);
  const total = num(r.total);
  const lista = Array.isArray(r.lista) ? r.lista : [];
  const muestra = [];
  for (const o of lista) {
    const t = texto2(o?.texto, MAX_TEXTO);
    const p = num(o?.puntuacion);
    if (!t || t.length < 3 || p === null || p < 1 || p > 5) continue;
    const fecha = texto2(o?.fecha, 40);
    muestra.push({
      puntuacion: Math.round(p),
      texto: t,
      pais: texto2(o?.pais, 2)?.toUpperCase() ?? null,
      fecha: fecha && !Number.isNaN(Date.parse(fecha)) ? new Date(fecha).toISOString() : null,
      autor: texto2(o?.usuario, 30)
    });
  }
  muestra.sort((a, b) => (b.fecha ?? "").localeCompare(a.fecha ?? ""));
  const validaMedia = media !== null && media >= 1 && media <= 5 ? Math.round(media * 10) / 10 : null;
  const validoTotal = total !== null && total >= 0 ? Math.round(total) : null;
  if (validaMedia === null && !(validoTotal && validoTotal > 0) && !muestra.length) return null;
  return { fuente: proveedor, media: validaMedia, total: validoTotal, muestra: muestra.slice(0, MAX_MUESTRA) };
}

// supabase/functions/_compartido/opciones-envio.ts
var VENTAJA_MINIMA_DIAS = 1;
var MAX_OPCIONES = 3;
var redondear = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
function plazo(o) {
  const a = Number(o?.diasMin);
  const b = Number(o?.diasMax);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const min = Math.floor(a);
  const max = Math.ceil(b);
  if (min < 0 || max < 1 || max < min || min > 120 || max > 150) return null;
  return [min, max];
}
var mediaDias = (min, max) => (min + max) / 2;
function codigoDeOpcion(o, proveedor) {
  if (typeof o?.codigo === "string" && o.codigo.trim()) return o.codigo.trim();
  if (proveedor === "cj" && typeof o?.nombre === "string" && o.nombre.trim()) return o.nombre.trim();
  return null;
}
function opcionesQueCompensan(opciones, proveedor = null) {
  const candidatas = [];
  for (const o of Array.isArray(opciones) ? opciones : []) {
    const precio = precioDeOpcion(o);
    const dias = plazo(o);
    if (precio === null || precio < 0 || !dias) continue;
    candidatas.push({
      codigo: codigoDeOpcion(o, proveedor),
      nombre: String(o?.nombre ?? "").trim() || "Envío",
      precio_usd: redondear(precio),
      gratis: precio === 0,
      dias_min: dias[0],
      dias_max: dias[1],
      seguimiento: typeof o?.seguimiento === "boolean" ? o.seguimiento : null,
      origen: typeof o?.origen === "string" ? o.origen : null,
      media: mediaDias(dias[0], dias[1])
    });
  }
  candidatas.sort((a, b) => a.precio_usd - b.precio_usd || a.media - b.media || a.dias_max - b.dias_max);
  const frente = [];
  let mejorMedia = Infinity;
  for (const c of candidatas) {
    if (!frente.length || c.media <= mejorMedia - VENTAJA_MINIMA_DIAS) {
      frente.push(c);
      mejorMedia = Math.min(mejorMedia, c.media);
    }
  }
  if (!frente.length) return [];
  const elegidas = frente.length <= MAX_OPCIONES ? frente : [frente[0], frente[1], frente[frente.length - 1]];
  const n = elegidas.length;
  return elegidas.map(({ media: _m, ...c }, i) => ({
    ...c,
    etiqueta: i === 0 ? "Envío estándar" : i === n - 1 && n >= 3 ? "Envío exprés" : "Envío rápido",
    predeterminada: i === 0,
    mas_rapida: i === n - 1
  }));
}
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
function enviosExactosDeVariante(ficha, variante, origenes = null) {
  const exacto = envioExactoDeVariante(ficha, variante, origenes);
  const porPais = {};
  for (const [pais, cots] of Object.entries(exacto)) {
    const precios = cots.flatMap((c) => c.opciones.map((o) => precioDeOpcion(o))).filter((p) => typeof p === "number" && p >= 0);
    if (precios.length) porPais[pais] = redondear(Math.min(...precios));
  }
  const delProducto = /* @__PURE__ */ new Set();
  for (const [origen, destinos] of Object.entries(ficha?.envio?.porOrigen ?? {})) {
    if (origenes && !origenes.has(origen)) continue;
    for (const [pais, q] of Object.entries(destinos ?? {})) if (Array.isArray(q?.opciones) && q.opciones.length && !q.error) delProducto.add(pais);
  }
  const porCotizar = [...delProducto].filter((p) => porPais[p] === void 0 && p !== "CU").sort();
  return { porPais, porCotizar };
}
function metodosOfrecidos(opciones, proveedor, elegidos) {
  const todas = opcionesValidas(opciones, proveedor);
  if (!todas.length) return [];
  const recomendadas = opcionesQueCompensan(opciones, proveedor);
  const base = elegidos === null ? recomendadas : todas.filter((o, i) => i === 0 || o.codigo !== null && elegidos.includes(o.codigo));
  const lista = base.some((o) => o.codigo === todas[0].codigo && o.precio_usd === todas[0].precio_usd) ? base : [todas[0], ...base];
  const n = lista.length;
  const ordenada = [...lista].sort((a, b) => a.precio_usd - b.precio_usd || mediaDias(a.dias_min, a.dias_max) - mediaDias(b.dias_min, b.dias_max));
  const masRapida = [...ordenada].sort((a, b) => mediaDias(a.dias_min, a.dias_max) - mediaDias(b.dias_min, b.dias_max) || a.precio_usd - b.precio_usd)[0];
  return ordenada.map((o, i) => ({
    ...o,
    etiqueta: i === 0 ? "Envío estándar" : o === masRapida && n >= 3 ? "Envío exprés" : "Envío rápido",
    predeterminada: i === 0,
    mas_rapida: o === masRapida
  }));
}
function opcionesValidas(opciones, proveedor) {
  const salida = [];
  const vistos = /* @__PURE__ */ new Set();
  for (const o of Array.isArray(opciones) ? opciones : []) {
    const precio = precioDeOpcion(o);
    const dias = plazo(o);
    if (precio === null || precio < 0 || !dias) continue;
    const codigo = codigoDeOpcion(o, proveedor);
    const clave = `${codigo ?? o?.nombre}|${precio}|${dias.join("-")}`;
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    salida.push({
      codigo,
      nombre: String(o?.nombre ?? "").trim() || "Envío",
      etiqueta: "Envío estándar",
      precio_usd: redondear(precio),
      gratis: precio === 0,
      dias_min: dias[0],
      dias_max: dias[1],
      seguimiento: typeof o?.seguimiento === "boolean" ? o.seguimiento : null,
      predeterminada: false,
      mas_rapida: false,
      origen: typeof o?.origen === "string" ? o.origen : null
    });
  }
  return salida.sort((a, b) => a.precio_usd - b.precio_usd || mediaDias(a.dias_min, a.dias_max) - mediaDias(b.dias_min, b.dias_max));
}

// supabase/functions/_compartido/retador-envio.ts
var MAX_DESTINOS = 100;
var MAX_DIAS_MIN = 120;
var MAX_DIAS_MAX = 150;
var redondear2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
function diasValidos(o) {
  const a = Number(o?.diasMin);
  const b = Number(o?.diasMax);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const min = Math.floor(a);
  const max = Math.ceil(b);
  if (min < 0 || max < 1 || max < min || min > MAX_DIAS_MIN || max > MAX_DIAS_MAX) return null;
  return [min, max];
}
function envioParaRetador(ficha, origenesConStock, opciones = {}) {
  if (origenesConStock && origenesConStock.size === 0) return null;
  const porOrigen = ficha?.envio?.porOrigen ?? {};
  const mejores = /* @__PURE__ */ new Map();
  const todasPorPais = /* @__PURE__ */ new Map();
  for (const [origen, destinos2] of Object.entries(porOrigen)) {
    if (origenesConStock && !origenesConStock.has(origen)) continue;
    for (const [pais, q] of Object.entries(destinos2 ?? {})) {
      if (!/^[A-Z]{2}$/.test(pais) || pais === "CU") continue;
      if (!q || q.error || !Array.isArray(q.opciones)) continue;
      const cuando = Date.parse(String(q.actualizado ?? ""));
      if (!Number.isFinite(cuando)) continue;
      for (const o of q.opciones) {
        todasPorPais.set(pais, [...todasPorPais.get(pais) ?? [], { ...o, origen: o?.origen ?? origen }]);
        const precio = precioDeOpcion(o);
        if (precio === null || precio < 0) continue;
        const dias = diasValidos(o);
        if (!dias) continue;
        const candidata = { precio: redondear2(precio), gratis: o?.gratis === true, min: dias[0], max: dias[1], cuando };
        const previa = mejores.get(pais);
        if (!previa || candidata.precio < previa.precio || candidata.precio === previa.precio && candidata.max < previa.max) mejores.set(pais, candidata);
      }
    }
  }
  if (!mejores.size) return null;
  const paises = [...mejores.keys()].sort((a, b) => a === "US" ? -1 : b === "US" ? 1 : a.localeCompare(b));
  const destinos = paises.slice(0, MAX_DESTINOS).map((pais) => {
    const m = mejores.get(pais);
    const destino = { pais, dias_min: m.min, dias_max: m.max, precio_usd: m.precio, gratis: m.gratis };
    if (opciones.conOpciones) {
      const lista = metodosOfrecidos(todasPorPais.get(pais) ?? [], opciones.proveedor ?? null, opciones.elegidos ? opciones.elegidos[pais] ?? [] : null);
      if (lista.length) {
        destino.opciones = lista.map((o) => ({
          codigo: o.codigo,
          etiqueta: o.etiqueta,
          precio_usd: o.precio_usd,
          gratis: o.gratis,
          dias_min: o.dias_min,
          dias_max: o.dias_max,
          seguimiento: o.seguimiento,
          predeterminada: o.predeterminada,
          mas_rapida: o.mas_rapida,
          origen: o.origen && /^[A-Z]{2}$/.test(o.origen) ? o.origen : null
        }));
      }
    }
    return destino;
  });
  const masReciente = Math.max(...paises.slice(0, MAX_DESTINOS).map((p) => mejores.get(p).cuando));
  return { cotizado_en: new Date(masReciente).toISOString(), destinos };
}
function huellaEnvio(e) {
  return huellaTexto(JSON.stringify(e.destinos));
}
function huellaTexto(texto3) {
  const fnv = (s) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
  };
  return fnv(texto3) + fnv([...texto3].reverse().join(""));
}

// supabase/functions/_compartido/reglas-precio.ts
var REGLA_POR_DEFECTO = { markupPct: 40, fixedFee: 0, minProfit: 1.5, minPrice: null, maxPrice: null, roundTo: 0.99 };
var r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
var acotar = (n, min, max) => Math.min(Math.max(n, min), max);
function redondeoPsicologico(n, roundTo = 0.99) {
  const base = Math.floor(n);
  const decimales = roundTo - Math.floor(roundTo);
  const candidato = base + roundTo;
  if (candidato < n) return r2(base + 1 + decimales);
  return r2(candidato);
}
var redondearConRegla = (n, regla) => Number(regla.roundTo) > 0 ? redondeoPsicologico(n, Number(regla.roundTo)) : r2(n);
function reglaDeFila(f) {
  if (!f) return { ...REGLA_POR_DEFECTO };
  const num2 = (v, defecto) => v === null || v === void 0 || v === "" || !Number.isFinite(Number(v)) ? defecto : Number(v);
  const opc = (v) => v === null || v === void 0 || v === "" || !Number.isFinite(Number(v)) ? null : Number(v);
  return {
    markupPct: num2(f.markupPct, REGLA_POR_DEFECTO.markupPct),
    fixedFee: num2(f.fixedFee, 0),
    minProfit: num2(f.minProfit, 0),
    minPrice: opc(f.minPrice),
    maxPrice: opc(f.maxPrice),
    roundTo: f.roundTo === null || f.roundTo === void 0 ? 0.99 : num2(f.roundTo, 0.99)
  };
}
function precioPorRegla(coste, regla) {
  const markup = acotar(Number(regla.markupPct) || 0, -90, 2e3);
  const fija = Number(regla.fixedFee ?? 0) || 0;
  const minimoBeneficio = Number(regla.minProfit ?? 0) || 0;
  const roundTo = regla.roundTo === null || regla.roundTo === void 0 ? 0.99 : Number(regla.roundTo);
  const costeRedondeado = r2(coste);
  let precio = coste * (1 + markup / 100) + fija;
  precio = Math.max(precio, costeRedondeado + minimoBeneficio);
  if (regla.minPrice != null) precio = Math.max(precio, Number(regla.minPrice));
  if (regla.maxPrice != null) precio = Math.min(precio, Number(regla.maxPrice));
  precio = roundTo > 0 ? redondeoPsicologico(precio, roundTo) : r2(precio);
  if (regla.minPrice != null) precio = Math.max(precio, r2(Number(regla.minPrice)));
  if (regla.maxPrice != null) precio = Math.min(precio, r2(Number(regla.maxPrice)));
  return r2(precio);
}

// supabase/functions/_compartido/retador-precio-auto.ts
var UMBRAL_CAMBIO_PCT = 2;
var UMBRAL_CAMBIO_USD = 0.5;
var TOPE_CAMBIO_PCT = 25;
var ESPERA_ENTRE_CAMBIOS_MS = 24 * 36e5;
var r22 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
function decidirPrecioAuto(e) {
  const base = e.base ?? "total";
  const minimo = e.tarifas ? precioMinimoPorBase(base, e.coste.total, e.tarifas, e.coste.producto) : null;
  const porRegla = precioPorRegla(base === "producto" ? e.coste.producto : e.coste.total, e.regla);
  const objetivo = minimo === null ? porRegla : Math.max(porRegla, redondearConRegla(minimo, e.regla));
  const dif = objetivo - e.precioActual;
  const cambioPct = e.precioActual > 0 ? r22(dif / e.precioActual * 100) : 100;
  const urgente = minimo !== null && e.precioActual + 4e-3 < minimo;
  if (Math.abs(dif) < 5e-3) return { tipo: "sin_cambio", objetivo, minimo };
  if (e.forzar) return { tipo: "cambiar", nuevo: objetivo, objetivo, minimo, urgente, cambioPct };
  if (!urgente) {
    const umbral = Math.min(UMBRAL_CAMBIO_PCT / 100 * e.precioActual, UMBRAL_CAMBIO_USD);
    if (Math.abs(dif) < umbral) return { tipo: "sin_cambio", objetivo, minimo };
  }
  if (Math.abs(cambioPct) > TOPE_CAMBIO_PCT) return { tipo: "revisar", nuevo: objetivo, objetivo, minimo, urgente, cambioPct };
  if (!urgente && e.ultimoCambioMs !== null && e.ahoraMs - e.ultimoCambioMs < ESPERA_ENTRE_CAMBIOS_MS) return { tipo: "esperar", nuevo: objetivo, objetivo, minimo, cambioPct };
  return { tipo: "cambiar", nuevo: objetivo, objetivo, minimo, urgente, cambioPct };
}

// supabase/functions/_compartido/retador-sync.ts
var SUBIDA_MIN_USD = 0.05;
var SUBIDA_MIN_PCT = 1;
function stockAEnviar(prev, nuevo, remoto) {
  if (nuevo === null) return prev === null ? void 0 : null;
  if (nuevo === prev) return void 0;
  if (nuevo === 0) return remoto.stock === 0 && !remoto.estimado ? void 0 : 0;
  const r = remoto.stock;
  if (r === null || remoto.estimado) return nuevo;
  if (prev === null) return nuevo < r ? nuevo : void 0;
  if (nuevo < prev) return nuevo < r ? nuevo : void 0;
  return r + (nuevo - prev);
}
function preciosPaisDistintos(antes, hoy) {
  const a = Object.keys(antes).sort().join(",");
  const b = Object.keys(hoy).sort().join(",");
  if (a !== b) return true;
  return Object.entries(hoy).some(([pais, precio]) => Math.abs(precio - Number(antes[pais])) >= 5e-3 || !Number.isFinite(Number(antes[pais])));
}
var huellaResenas = (o) => huellaTexto(`${o.media ?? "-"}|${o.total ?? "-"}`);
function planificarSincronizacion(e) {
  const variantes = [];
  const precios = [];
  const revisiones = [];
  const riesgos = [];
  const preciosPais = {};
  const stockProveedorNuevo = {};
  const resumen = [];
  let bajas = 0;
  let subidas = 0;
  let desconocidas = 0;
  let retiradas = 0;
  for (const l of e.locales) {
    const act = e.actuales.get(l.sku);
    const remota = e.remotas.get(l.sku) ?? { stock: null, estimado: true, precio: null };
    const nuevo = act ? act.stock : 0;
    stockProveedorNuevo[l.sku] = nuevo;
    const enviar = stockAEnviar(l.stockProveedorPrevio, nuevo, remota);
    if (enviar !== void 0) {
      variantes.push({ sku: l.sku, stock: enviar });
      if (!act) retiradas += 1;
      else if (enviar === null) desconocidas += 1;
      else if (remota.stock === null || enviar < remota.stock) bajas += 1;
      else subidas += 1;
    }
    const stockFinal = enviar !== void 0 ? enviar : remota.stock;
    const publicado = remota.precio ?? l.precioActual;
    let precio = publicado;
    if (e.auto && act && act.coste && e.tarifas) {
      const d = decidirPrecioAuto({ precioActual: precio, coste: act.coste, tarifas: e.tarifas, regla: e.auto.regla, base: e.base, ultimoCambioMs: e.auto.ultimoCambioMs, ahoraMs: e.auto.ahoraMs });
      const fila = { sku: l.sku, titulo: l.titulo, antes: precio, nuevo: "nuevo" in d ? d.nuevo : precio, objetivoRegla: d.objetivo, costeAhora: act.coste.total, urgente: "urgente" in d ? d.urgente : false, cambioPct: "cambioPct" in d ? d.cambioPct : 0 };
      if (d.tipo === "cambiar") {
        precios.push(fila);
        precio = d.nuevo;
      } else if (d.tipo === "revisar") {
        revisiones.push(fila);
      }
    }
    if (e.preciosPais) {
      const hoy = e.preciosPais.calcular(l.sku, precio);
      const antes = e.preciosPais.previos.get(l.sku) ?? {};
      if (hoy && preciosPaisDistintos(antes, hoy)) preciosPais[l.sku] = hoy;
    }
    if (!act || !act.coste || !e.tarifas || stockFinal === 0) continue;
    const subida = act.coste.total - l.costeAntes;
    const pct = l.costeAntes > 0 ? subida / l.costeAntes * 100 : 100;
    if (subida < SUBIDA_MIN_USD || pct < SUBIDA_MIN_PCT) continue;
    const minimo = precioMinimoPorBase(e.base ?? "total", act.coste.total, e.tarifas, act.coste.producto);
    const liq = liquidacion(precio, act.coste.total, e.tarifas, act.coste.producto);
    if (precio + 4e-3 < minimo || liq.neto < 0) {
      riesgos.push({ sku: l.sku, titulo: l.titulo, precioActual: precio, minimoUsd: minimo, costeAntes: l.costeAntes, costeAhora: act.coste.total, costeProductoAhora: act.coste.producto, pierde: liq.neto < 0 });
    }
  }
  if (bajas) resumen.push(`stock bajado en ${bajas} ${bajas === 1 ? "variante" : "variantes"}`);
  if (subidas) resumen.push(`stock repuesto en ${subidas} ${subidas === 1 ? "variante" : "variantes"}`);
  if (retiradas) resumen.push(`${retiradas} ${retiradas === 1 ? "variante retirada" : "variantes retiradas"} por el proveedor (stock 0)`);
  if (desconocidas) resumen.push(`stock desconocido en ${desconocidas} ${desconocidas === 1 ? "variante" : "variantes"}`);
  if (precios.length) resumen.push(`precio ajustado con tu regla en ${precios.length} ${precios.length === 1 ? "variante" : "variantes"}`);
  const nPais = Object.keys(preciosPais).length;
  if (nPais) resumen.push(`precio con envío gratis recalculado (por país) en ${nPais} ${nPais === 1 ? "variante" : "variantes"}`);
  const plan = {
    variantes,
    ...Object.keys(preciosPais).length ? { preciosPais } : {},
    precios,
    revisiones,
    pausar: riesgos.length > 0 && e.estadoRemoto !== "pausado",
    riesgos,
    stockProveedorNuevo,
    hayCambios: false,
    resumen
  };
  if (riesgos.length) resumen.push(e.estadoRemoto === "pausado" ? "el coste subió y el precio ya no vale (el producto ya estaba pausado)" : "pausado porque el coste subió y el precio ya no vale");
  if (e.admiteEnvio && e.envio) {
    const h = huellaEnvio(e.envio);
    if (h !== e.huellaEnvioPrevia) {
      plan.envio = e.envio;
      plan.huellaEnvio = h;
      resumen.push(`envío a ${e.envio.destinos.length} ${e.envio.destinos.length === 1 ? "país" : "países"}`);
    }
  }
  if (e.admiteResenas && e.resenas) {
    const h = huellaResenas(e.resenas);
    if (h !== e.huellaResenasPrevia) {
      plan.resenas = e.resenas;
      plan.huellaResenas = h;
      resumen.push("opiniones del producto");
    }
  }
  plan.hayCambios = variantes.length > 0 || precios.length > 0 || Boolean(plan.preciosPais) || plan.pausar || Boolean(plan.envio) || Boolean(plan.resenas);
  return plan;
}

// supabase/functions/_compartido/plan-conjunto.ts
var LEGADO = { gratis: "TRIAL", pro: "STARTER", premium: "PRO" };
var OFERTA_2027 = { gratis: "TRIAL", starter: "STARTER", pro: "PRO", premium: "PREMIUM" };
function planDesdeRetador(vendedor) {
  if (!vendedor || vendedor.plan_conjunto !== true) return null;
  const nombre = String(vendedor.plan ?? "").trim().toLowerCase();
  if (vendedor.oferta_version === "2027-01") {
    const plan2 = OFERTA_2027[nombre];
    return plan2 ? { plan: plan2, version: "2027-01" } : null;
  }
  const plan = LEGADO[nombre];
  return plan ? { plan, version: "legado" } : null;
}
function sePuedeAplicar(actual) {
  if (actual.plan === "ENTERPRISE") return false;
  return actual.planOrigen === "RETADOR" || actual.plan === "TRIAL" || actual.plan === "GRATIS";
}
function decidirPlanConjunto(actual, vendedor) {
  if (!vendedor || vendedor.plan_conjunto !== true) return actual.planOrigen === "RETADOR" ? { accion: "volver_a_gratis" } : { accion: "nada", motivo: "sin_cambios" };
  const anunciada = vendedor.oferta_version;
  if (anunciada !== void 0 && anunciada !== null && anunciada !== "2027-01" && anunciada !== "legado") return { accion: "nada", motivo: "version_desconocida" };
  const nuevo = planDesdeRetador(vendedor);
  if (!nuevo) return { accion: "nada", motivo: "nombre_desconocido" };
  if (!sePuedeAplicar(actual)) return { accion: "nada", motivo: "plan_propio" };
  const version = actual.planVersion ?? "legado";
  if (version !== "legado" && nuevo.version === "legado") return { accion: "nada", motivo: "version_anterior" };
  if (actual.planOrigen === "RETADOR" && actual.plan === nuevo.plan && version === nuevo.version) return { accion: "nada", motivo: "sin_cambios" };
  return { accion: "aplicar", ...nuevo };
}

// supabase/functions/retador-tienda/index.ts
var CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
var responder = (cuerpo, estado = 200) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, "Content-Type": "application/json" } });
var servicio = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
var ErrorApp = class extends Error {
  constructor(codigo, mensaje, extra = {}) {
    super(mensaje);
    this.codigo = codigo;
    this.extra = extra;
  }
  codigo;
  extra;
};
var redondear3 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
var ahora = () => (/* @__PURE__ */ new Date()).toISOString();
var PROVEEDOR_RETADOR = { CJ_DROPSHIPPING: "cj", ALIEXPRESS: "aliexpress" };
var ID_PROVEEDOR = { CJ_DROPSHIPPING: "proveedor-cj", ALIEXPRESS: "proveedor-aliexpress" };
async function tiendaPropia(uid, storeId, exigirConectada = true) {
  if (typeof storeId !== "string" || !storeId) throw new ErrorApp("datos_invalidos", "Indica la tienda");
  const { data: tienda } = await servicio.from("Store").select("*").eq("id", storeId).eq("userId", uid).maybeSingle();
  if (!tienda || tienda.platform !== "RETADOR") throw new ErrorApp("tienda_no_encontrada", "No se encontró tu tienda de Retador");
  if (exigirConectada && (tienda.status !== "CONNECTED" || !tienda.accessTokenEnc)) {
    throw new ErrorApp("tienda_desconectada", tienda.lastError || "Tu cuenta no está vinculada con Retador. Vincúlala desde Tiendas.");
  }
  return tienda;
}
var RENOVAR_ANTES_MS = 14 * 864e5;
var MENSAJE_SIN_VINCULO = "Retador ya no tiene esta vinculación (la quitaste allí o caducó). Vincula de nuevo tu cuenta con Retador.";
async function secretoCliente() {
  const r = await servicio.rpc("leer_secreto_retador", { p_nombre: "retador_cliente_secreto" });
  return !r.error && typeof r.data === "string" && r.data.length >= 32 ? r.data : null;
}
async function aplicarPlanConjunto(uid, vendedor, simulada) {
  if (simulada) return;
  const leer = (campos) => servicio.from("User").select(campos).eq("id", uid).maybeSingle();
  let r = await leer("plan,planOrigen,planElegidoEn,planVersion");
  if (r.error) r = await leer("plan,planOrigen,planElegidoEn");
  const u = r.data;
  if (!u) return;
  const d = decidirPlanConjunto(u, vendedor);
  if (d.accion === "nada") {
    if (d.motivo !== "sin_cambios" && d.motivo !== "plan_propio") console.warn("plan_conjunto: se deja como está", d.motivo);
    return;
  }
  const cambio = d.accion === "aplicar" ? { plan: d.plan, planOrigen: "RETADOR", planElegidoEn: u.planElegidoEn ?? ahora(), ...d.version !== "legado" ? { planVersion: d.version } : {} } : { plan: "TRIAL", planOrigen: "PROPIO" };
  const { error } = await servicio.from("User").update(cambio).eq("id", uid);
  if (error) console.error("plan_conjunto: no se pudo cambiar el plan", d.accion, error.code ?? "", (error.message ?? "").slice(0, 120));
}
async function marcarSinVinculo(tienda) {
  await servicio.from("Store").update({ accessTokenEnc: null, status: "DISCONNECTED", lastError: MENSAJE_SIN_VINCULO, updatedAt: ahora() }).eq("id", tienda.id);
  await aplicarPlanConjunto(tienda.userId, null, Boolean(tienda.settings?.simulada));
}
async function renovarSiHaceFalta(tienda, token) {
  if (esSimulado(token)) return { tienda, token };
  const caduca = Date.parse(String(tienda.settings?.token?.caduca_en ?? ""));
  if (!Number.isFinite(caduca) || caduca - Date.now() > RENOVAR_ANTES_MS) return { tienda, token };
  const ultimo = Date.parse(String(tienda.settings?.renovacionIntentadaEn ?? ""));
  if (Number.isFinite(ultimo) && Date.now() - ultimo < 36e5) return { tienda, token };
  const secreto = await secretoCliente();
  if (!secreto) return { tienda, token };
  await servicio.from("Store").update({ settings: { ...tienda.settings ?? {}, renovacionIntentadaEn: ahora() } }).eq("id", tienda.id);
  tienda = { ...tienda, settings: { ...tienda.settings ?? {}, renovacionIntentadaEn: ahora() } };
  try {
    const r = await llamarRetadorApp("renovar", secreto, {}, token);
    if (typeof r.token !== "string" || !tokenConFormato(r.token)) return { tienda, token };
    const ajustes = { ...tienda.settings ?? {}, token: { prefijo: r.prefijo ?? r.token.slice(0, 8), caduca_en: r.caduca_en ?? null }, renovadaEn: ahora() };
    const nueva = await cifrar(r.token);
    const { data } = await servicio.from("Store").update({ accessTokenEnc: nueva, settings: ajustes, updatedAt: ahora() }).eq("id", tienda.id).select("*").single();
    return { tienda: data ?? { ...tienda, settings: ajustes, accessTokenEnc: nueva }, token: r.token };
  } catch (e) {
    const { data: fresca } = await servicio.from("Store").select("*").eq("id", tienda.id).maybeSingle();
    if (fresca?.accessTokenEnc && fresca.accessTokenEnc !== tienda.accessTokenEnc) {
      try {
        return { tienda: fresca, token: await descifrar(fresca.accessTokenEnc) };
      } catch {
      }
    }
    console.error("retador-tienda", "renovar", e?.message);
    return { tienda, token };
  }
}
var CACHE_CONFIG_MS = 5 * 6e4;
var cacheConfig = /* @__PURE__ */ new Map();
async function configDe(tienda, fresca = false) {
  const previa = cacheConfig.get(String(tienda.id));
  if (!fresca && previa && Date.now() - previa.en < CACHE_CONFIG_MS) return previa.cfg;
  const cfg = await conRetador(tienda, "config");
  cacheConfig.set(String(tienda.id), { en: Date.now(), cfg });
  return cfg;
}
async function conRetador(tienda, accion, cuerpo = {}) {
  let token;
  try {
    token = await descifrar(tienda.accessTokenEnc);
  } catch (e) {
    await marcarSinVinculo(tienda);
    throw e;
  }
  ({ tienda, token } = await renovarSiHaceFalta(tienda, token));
  try {
    return await llamarRetador(token, accion, cuerpo);
  } catch (e) {
    if (e instanceof ErrorRetador && CODIGOS_TOKEN_MUERTO.has(e.codigo)) {
      if (e.codigo === "vendedor_suspendido") await marcarTiendaConError(tienda.id, e.message);
      else await marcarSinVinculo(tienda);
    }
    throw e;
  }
}
async function liberarProducto(productId, motivo) {
  const { data: p } = await servicio.from("Product").select("id,supplierProductId,storeProductId,sourceUrl,rawPayload").eq("id", productId).maybeSingle();
  if (!p) return;
  const { count } = await servicio.from("OrderItem").select("id", { count: "exact", head: true }).eq("productId", productId);
  if (!count) {
    await servicio.from("Product").delete().eq("id", productId);
    return;
  }
  await servicio.from("Product").update({
    status: "ARCHIVED",
    supplierProductId: null,
    storeProductId: null,
    sourceUrl: `${String(p.sourceUrl ?? "").split("#archivado-")[0]}#archivado-${productId.slice(0, 8)}`,
    rawPayload: { ...p.rawPayload ?? {}, archivado: { supplierProductId: p.supplierProductId ?? p.rawPayload?.archivado?.supplierProductId ?? null, storeProductId: p.storeProductId ?? p.rawPayload?.archivado?.storeProductId ?? null, en: ahora(), motivo } },
    lastSyncStatus: "FAILED",
    lastSyncError: motivo,
    updatedAt: ahora()
  }).eq("id", productId);
}
async function marcarProductoSiDesaparecio(productId, e) {
  if (e instanceof ErrorRetador && (e.codigo === "ref_no_encontrada" || e.codigo === "producto_eliminado")) await liberarProducto(productId, e.message);
}
async function publicadoVigente(tienda, supplierProductId) {
  const { data: y } = await servicio.from("Product").select("id,storeProductId,status").eq("storeId", tienda.id).eq("supplierProductId", supplierProductId).maybeSingle();
  if (!y) return null;
  if (y.status === "ARCHIVED") {
    await liberarProducto(y.id, "Producto archivado");
    return null;
  }
  if (!y.storeProductId) return y;
  try {
    const r = await conRetador(tienda, "estado", { refs: [`dsp:${tienda.id}:${y.id}`] });
    const f = (r.productos ?? [])[0];
    if (f && (f.existe === false || f.estado === "eliminado")) {
      await liberarProducto(y.id, "Ya no existe en Retador");
      return null;
    }
  } catch {
  }
  return y;
}
async function marcarTiendaConError(id, mensaje) {
  await servicio.from("Store").update({ status: "ERROR", lastError: mensaje, updatedAt: ahora() }).eq("id", id);
}
function vistaTienda(t) {
  return { id: t.id, platform: t.platform, name: t.name, domain: t.domain, status: t.status, lastPingAt: t.lastPingAt, lastError: t.lastError, settings: t.settings, simulada: Boolean(t.settings?.simulada) };
}
async function guardarConfig(tienda, cfg) {
  const ajustes = {
    ...tienda.settings ?? {},
    currency: "USD",
    plan: cfg.vendedor?.plan ?? null,
    productosUsados: cfg.vendedor?.productos_usados ?? null,
    topeProductos: cfg.vendedor?.tope_productos ?? null,
    tarifas: cfg.tarifas ?? null,
    categorias: cfg.categorias ?? [],
    provincias: cfg.provincias ?? [],
    limites: cfg.limites ?? null,
    stockSinDato: cfg.stock_sin_dato ?? null,
    cupoProveedorDiario: cfg.cupo_proveedor_diario ?? null,
    token: cfg.token ?? null,
    capacidades: cfg.capacidades ?? null,
    vendedorId: cfg.vendedor?.id ?? tienda.settings?.vendedorId ?? null,
    planConjunto: cfg.vendedor?.plan_conjunto === true,
    planVence: cfg.vendedor?.plan_vence ?? null,
    configActualizada: ahora()
  };
  await servicio.from("Store").update({ settings: ajustes, status: "CONNECTED", lastError: null, lastPingAt: ahora(), updatedAt: ahora() }).eq("id", tienda.id);
  await aplicarPlanConjunto(tienda.userId, cfg.vendedor, Boolean(ajustes.simulada));
  return ajustes;
}
function pesoParaRetador(cfg, pesoGramos, costeUsd) {
  if (cfg?.capacidades?.peso_variante !== true) return {};
  if (typeof pesoGramos !== "number" || !Number.isFinite(pesoGramos)) return {};
  const g = Math.round(pesoGramos);
  if (g < 1 || g > 2e5 || motivoPesoDudoso(g, costeUsd)) return {};
  return { peso_gramos: g };
}
function maxVariantesDe(cfg) {
  const n = Number(cfg?.limites?.max_variantes);
  return Number.isInteger(n) && n >= 12 && n <= 1e3 ? n : 12;
}
async function leerCatalogo(itemId) {
  if (typeof itemId !== "string" || !itemId) throw new ErrorApp("datos_invalidos", "Indica el producto del catálogo");
  const { data: item } = await servicio.from("CatalogItem").select("id,provider,externalId,title,description,imageUrl,images,sourceUrl").eq("id", itemId).maybeSingle();
  if (!item) throw new ErrorApp("producto_no_encontrado", "Ese producto ya no está en el catálogo");
  const { data: detalle } = await servicio.from("CatalogItemDetail").select("ficha").eq("itemId", String(item.id)).maybeSingle();
  const ficha = detalle?.ficha;
  if (!ficha || !Array.isArray(ficha.variantes) || !ficha.variantes.length) {
    throw new ErrorApp("ficha_incompleta", "Primero hay que completar la ficha de este producto (variantes, peso y envío) desde el catálogo.");
  }
  const proveedor = PROVEEDOR_RETADOR[item.provider];
  if (!proveedor) throw new ErrorApp("proveedor_no_soportado", "Retador solo admite productos de CJ y AliExpress.");
  return { item, ficha, proveedor };
}
function prepararVariantes(ficha, proveedor, tarifas) {
  const hub = envioAlHub(ficha);
  const variantes = ficha.variantes.map((v) => {
    const peso = typeof v.pesoGramos === "number" && v.pesoGramos > 0 ? v.pesoGramos : typeof ficha?.peso?.gramos === "number" && ficha.peso.gramos > 0 ? ficha.peso.gramos : null;
    const existencias = stockPorOrigen(v, proveedor);
    const origenesConStock = new Set([...existencias.origenes].filter(([, n]) => n > 0).map(([o]) => o));
    const exactos = enviosExactosDeVariante(ficha, v, proveedor === "cj" ? origenesConStock : null);
    const hubVariante = typeof exactos.porPais.US === "number" ? { precio: exactos.porPais.US } : null;
    const entrada = { costeUsd: typeof v.precio === "number" ? v.precio : null, envioHubUsd: hubVariante?.precio ?? null, pesoGramos: peso, tarifas };
    const bloqueos = [];
    if (existencias.total === null) bloqueos.push("existencias (el proveedor no informa su stock)");
    else if (existencias.total <= 0) bloqueos.push(proveedor === "cj" ? "existencias (sin stock ni en el almacén de CJ ni en fábrica)" : "existencias (el proveedor no tiene unidades de esta variante)");
    const costeCalculado = costeParaPublicar(entrada);
    const faltan = bloqueos.length ? bloqueos : faltanParaPublicar(entrada);
    const coste = bloqueos.length ? null : costeCalculado;
    return {
      sku: String(v.sku ?? ""),
      vid: v.vid ? String(v.vid) : null,
      nombre: String(v.nombreCompleto ?? v.nombre ?? v.sku ?? ""),
      imagen: typeof v.imagen === "string" ? v.imagen : null,
      costeUsd: entrada.costeUsd,
      pesoGramos: peso,
      stock: existencias.total,
      stockAlmacen: existencias.almacen,
      stockFabrica: existencias.fabrica,
      origenesConStock: [...origenesConStock],
      coste,
      faltan,
      precioMinimoUsd: coste && tarifas ? precioMinimoPorBase("producto", coste.total, tarifas, coste.producto) : null,
      enviosPais: { ...exactos.porPais, ...coste && !coste.sinEnvio ? { CU: redondear3(coste.envioHub + coste.hubCuba) } : {} },
      envioPorCotizar: [.../* @__PURE__ */ new Set([...exactos.porCotizar, ...hubVariante ? [] : ["US"]])].sort(),
      limiteCompra: typeof v.limiteCompra === "number" && v.limiteCompra >= 1 ? Math.floor(v.limiteCompra) : null
    };
  });
  return { variantes, hub };
}
function contenidoPorDefecto(item, ficha) {
  const imagenes = (Array.isArray(ficha.imagenes) ? ficha.imagenes : Array.isArray(item.images) ? item.images : []).filter(imagenPermitida).slice(0, 9);
  const html = typeof ficha.descripcionHtml === "string" ? ficha.descripcionHtml : item.description ?? "";
  return { titulo: recortar(decodificarEntidades(String(ficha.titulo ?? item.title ?? "")), 150), descripcion: htmlATexto(html), imagenes };
}
function validarTitulo(t) {
  const titulo = typeof t === "string" ? t.trim() : "";
  if (!titulo) throw new ErrorApp("datos_invalidos", "El título no puede estar vacío", { campo: "titulo" });
  if (titulo.length > 150) throw new ErrorApp("datos_invalidos", "El título no puede pasar de 150 caracteres", { campo: "titulo" });
  return titulo;
}
function validarDescripcion(d) {
  const descripcion = typeof d === "string" ? d.trim() : "";
  if (descripcion.length > 5e3) throw new ErrorApp("datos_invalidos", "La descripción no puede pasar de 5000 caracteres", { campo: "descripcion" });
  return descripcion;
}
function validarImagenes(i) {
  const imagenes = Array.isArray(i) ? i : [];
  if (!imagenes.length) throw new ErrorApp("datos_invalidos", "Hace falta al menos una foto", { campo: "imagenes" });
  if (imagenes.length > 9) throw new ErrorApp("datos_invalidos", "Como máximo 9 fotos", { campo: "imagenes" });
  if (imagenes.some((u) => !imagenPermitida(u))) throw new ErrorApp("datos_invalidos", "Una foto no es válida: solo se aceptan fotos https de AliExpress o CJ", { campo: "imagenes" });
  return imagenes;
}
function contenidoFinal(entrada, base) {
  const c = entrada && typeof entrada === "object" ? entrada : {};
  return {
    titulo: validarTitulo(c.titulo !== void 0 ? c.titulo : base.titulo),
    descripcion: validarDescripcion(c.descripcion !== void 0 ? c.descripcion : base.descripcion),
    imagenes: validarImagenes(c.imagenes !== void 0 ? c.imagenes : base.imagenes)
  };
}
async function accionFinanzas(uid, cuerpo) {
  const tienda = await tiendaPropia(uid, cuerpo.storeId);
  const peticion = { limite: Math.min(100, Math.max(1, Math.floor(Number(cuerpo.limite) || 50))) };
  if (typeof cuerpo.desde === "string" && cuerpo.desde && !Number.isNaN(Date.parse(cuerpo.desde))) peticion.desde = cuerpo.desde.slice(0, 40);
  let r;
  try {
    r = await conRetador(tienda, "finanzas", peticion);
  } catch (e) {
    if (e instanceof ErrorRetador && (e.codigo === "http_404" || e.codigo === "accion_desconocida")) return { disponible: false };
    throw e;
  }
  const num2 = (x) => typeof x === "number" && Number.isFinite(x) ? x : null;
  return {
    disponible: true,
    quienPagaProveedor: typeof r.quien_paga_proveedor === "string" ? r.quien_paga_proveedor : null,
    diasLiberacion: num2(r.dias_liberacion),
    moneda: typeof r.moneda === "string" ? r.moneda : "USD",
    resumen: r.resumen ? { retenido: num2(r.resumen.retenido), porLiberar: num2(r.resumen.por_liberar), liberadoTotal: num2(r.resumen.liberado_total), saldoDisponible: num2(r.resumen.saldo_disponible) } : null,
    ventas: (Array.isArray(r.ventas) ? r.ventas : []).map((v) => ({
      pedidoId: String(v.pedido_id ?? ""),
      numero: typeof v.numero === "string" ? v.numero : null,
      cobrado: num2(v.cobrado),
      producto: num2(v.producto),
      envio: num2(v.envio),
      envioIncluido: v.envio_incluido === true,
      pasarela: num2(v.pasarela),
      comision: num2(v.comision),
      ganancia: num2(v.ganancia_vendedor),
      estadoDinero: typeof v.estado_dinero === "string" ? v.estado_dinero : null,
      liberaEn: v.libera_en ?? null,
      liberadoEn: v.liberado_en ?? null,
      compraProveedor: v.compra_proveedor ? { quienPaga: v.compra_proveedor.quien_paga ?? null, estado: v.compra_proveedor.estado ?? null, etapa: v.compra_proveedor.etapa ?? null } : null,
      actualizadoEn: v.actualizado_en ?? null
    })),
    siguienteDesde: typeof r.siguiente_desde === "string" ? r.siguiente_desde : null
  };
}
async function guardarTienda(uid, token, extra = {}) {
  const cfg = await llamarRetador(token, "config");
  const { data: previa } = await servicio.from("Store").select("*").eq("userId", uid).eq("platform", "RETADOR").maybeSingle();
  const nombre = esSimulado(token) ? "Retador (simulado)" : "Retador";
  const base = { name: nombre, domain: "retadormarketplace.es", accessTokenEnc: await cifrar(token), status: "CONNECTED", lastPingAt: ahora(), lastError: null, scopes: ["publicar", "actualizar", "retirar", "estado"], updatedAt: ahora() };
  let tienda = previa;
  const ajustesBase = { ...previa?.settings ?? {}, ...extra, simulada: esSimulado(token) };
  if (previa) {
    const { data, error } = await servicio.from("Store").update({ ...base, settings: ajustesBase }).eq("id", previa.id).select("*").single();
    if (error) throw new ErrorApp("error_interno", "No se pudo guardar la vinculación");
    tienda = data;
  } else {
    const { data, error } = await servicio.from("Store").insert({ ...base, userId: uid, platform: "RETADOR", settings: { currency: "USD", ...ajustesBase } }).select("*").single();
    if (error) throw new ErrorApp("error_interno", "No se pudo guardar la vinculación");
    tienda = data;
  }
  const ajustes = await guardarConfig(tienda, cfg);
  return { tienda: vistaTienda({ ...tienda, settings: ajustes, status: "CONNECTED", lastError: null }) };
}
async function accionConectar(uid, cuerpo) {
  const token = typeof cuerpo.token === "string" ? cuerpo.token.trim() : "";
  if (!esSimulado(token) || !tokenConFormato(token)) throw new ErrorApp("usa_vincular", "Para unir tu cuenta con Retador usa el botón «Vincular con Retador».");
  const { data: yo } = await servicio.from("User").select("role").eq("id", uid).maybeSingle();
  if (yo?.role !== "ADMIN") throw new ErrorApp("token_invalido", "Ese acceso no es válido.");
  return await guardarTienda(uid, token);
}
var URL_VINCULAR = "https://retadormarketplace.es/vincular-dropship/";
var URL_RETORNO = "https://retadordps.github.io/HERMES-/vincular/retorno/";
var TTL_STATE_MS = 10 * 6e4;
var TTL_PENDIENTE_MS = 15 * 6e4;
var STATE_VALIDO = /^[A-Za-z0-9._~-]{16,200}$/;
var sha256Hex = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))).map((b) => b.toString(16).padStart(2, "0")).join("");
var aleatorioUrl = (bytes = 32) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(bytes)))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
async function vinculoDisponible() {
  const [cap, secreto] = await Promise.all([capacidadesDeRetador(), secretoCliente()]);
  return cap.vincularCuenta && Boolean(secreto);
}
function errorDeVinculo(e) {
  if (e instanceof ErrorRetador) {
    if (e.codigo === "cliente_invalido") throw new ErrorApp("vinculo_no_configurado", "La vinculación con Retador todavía no está activada. Inténtalo más tarde.");
    if (["codigo_invalido", "codigo_usado", "codigo_caducado"].includes(e.codigo)) throw new ErrorApp("codigo_caducado", "El permiso de Retador caducó o ya se usó. Empieza de nuevo desde «Vincular con Retador».");
    if (e.codigo === "tope_conexiones") throw new ErrorApp("tope_conexiones", "Tienes demasiadas conexiones antiguas en Retador (el máximo es 3). Quita alguna en Retador y vuelve a intentarlo.");
    if (e.codigo === "requisitos") throw new ErrorApp("requisitos", e.message || "Tu cuenta de Retador no cumple los requisitos para vincular.");
  }
  throw e;
}
async function canjearCodigo(codigo) {
  const secreto = await secretoCliente();
  if (!secreto) throw new ErrorApp("vinculo_no_configurado", "La vinculación con Retador todavía no está activada. Inténtalo más tarde.");
  let r;
  try {
    r = await llamarRetadorApp("vincular", secreto, { codigo });
  } catch (e) {
    errorDeVinculo(e);
  }
  if (typeof r?.token !== "string" || !tokenConFormato(r.token) || esSimulado(r.token)) throw new ErrorApp("respuesta_invalida", "Retador respondió algo que no se entiende. Inténtalo de nuevo.");
  return r;
}
var correoIgual = (a, b) => typeof a === "string" && typeof b === "string" && a.trim().toLowerCase() === b.trim().toLowerCase();
async function correoDeUsuario(uid) {
  const { data } = await servicio.from("User").select("email").eq("id", uid).maybeSingle();
  return data?.email ?? null;
}
async function guardarPendiente(uid, tipo, r) {
  await servicio.from("VinculoRetador").delete().eq("userId", uid).not("respuestaEnc", "is", null);
  const { data, error } = await servicio.from("VinculoRetador").insert({
    userId: uid,
    tipo,
    respuestaEnc: await cifrar(JSON.stringify(r)),
    emailRetador: r.vendedor?.email ?? null,
    venceEn: new Date(Date.now() + TTL_PENDIENTE_MS).toISOString(),
    usadoEn: ahora()
  }).select("id").single();
  if (error || !data) throw new ErrorApp("error_interno", "No se pudo preparar la vinculación. Inténtalo de nuevo.");
  return data.id;
}
async function pendienteDe(uid) {
  const { data } = await servicio.from("VinculoRetador").select("id,tipo,emailRetador,venceEn").eq("userId", uid).not("respuestaEnc", "is", null).gt("venceEn", ahora()).order("creadoEn", { ascending: false }).limit(1).maybeSingle();
  if (!data) return null;
  const correo = await correoDeUsuario(uid);
  return { id: data.id, origen: data.tipo === "B" ? "retador" : "dropshippilot", emailRetador: data.emailRetador, emailCoincide: correoIgual(correo, data.emailRetador) };
}
async function accionVinculoInfo(uid) {
  return { disponible: await vinculoDisponible(), pendiente: await pendienteDe(uid) };
}
async function accionVincularIniciar(uid) {
  if (!await vinculoDisponible()) throw new ErrorApp("vinculo_no_disponible", "Vincular con Retador todavía no está disponible. Inténtalo más tarde.");
  await servicio.from("VinculoRetador").delete().eq("userId", uid).is("respuestaEnc", null);
  const state = aleatorioUrl(32);
  const { error } = await servicio.from("VinculoRetador").insert({ userId: uid, tipo: "A", stateHash: await sha256Hex(state), venceEn: new Date(Date.now() + TTL_STATE_MS).toISOString() });
  if (error) throw new ErrorApp("error_interno", "No se pudo empezar la vinculación. Inténtalo de nuevo.");
  return { url: `${URL_VINCULAR}?state=${encodeURIComponent(state)}&retorno=${encodeURIComponent(URL_RETORNO)}` };
}
async function accionVincularCanjear(uid, cuerpo) {
  const codigo = typeof cuerpo.codigo === "string" ? cuerpo.codigo.trim() : "";
  const state = typeof cuerpo.state === "string" ? cuerpo.state : "";
  if (!/^rc_[A-Za-z0-9_-]{8,200}$/.test(codigo) || !STATE_VALIDO.test(state)) throw new ErrorApp("datos_invalidos", "El enlace de vuelta desde Retador no es válido. Empieza de nuevo desde «Vincular con Retador».");
  const { data: fila } = await servicio.from("VinculoRetador").update({ usadoEn: ahora() }).eq("userId", uid).eq("tipo", "A").eq("stateHash", await sha256Hex(state)).is("usadoEn", null).gt("venceEn", ahora()).select("id").maybeSingle();
  if (!fila) throw new ErrorApp("state_invalido", "Esta vinculación caducó o ya se usó. Empieza de nuevo desde «Vincular con Retador».");
  const r = await canjearCodigo(codigo);
  const correo = await correoDeUsuario(uid);
  await servicio.from("VinculoRetador").delete().eq("id", fila.id);
  if (correoIgual(correo, r.vendedor?.email)) return { vinculada: true, emailRetador: r.vendedor?.email ?? null, ...await vincularDefinitivo(uid, r) };
  return { vinculada: false, pendiente: { id: await guardarPendiente(uid, "A", r), origen: "dropshippilot", emailRetador: r.vendedor?.email ?? null, emailCoincide: false } };
}
async function accionVincularEntrada(uid, cuerpo) {
  const codigo = typeof cuerpo.codigo === "string" ? cuerpo.codigo.trim() : "";
  if (!/^rc_[A-Za-z0-9_-]{8,200}$/.test(codigo)) throw new ErrorApp("datos_invalidos", "El enlace de Retador no es válido. Empieza de nuevo desde Retador.");
  try {
    const r = await canjearCodigo(codigo);
    return { pendiente: { id: await guardarPendiente(uid, "B", r), origen: r.iniciado_en === "dropshippilot" ? "dropshippilot" : "retador", emailRetador: r.vendedor?.email ?? null, emailCoincide: correoIgual(await correoDeUsuario(uid), r.vendedor?.email) } };
  } catch (e) {
    const ya = e instanceof ErrorApp && e.codigo === "codigo_caducado" ? await pendienteDe(uid) : null;
    if (ya) return { pendiente: ya };
    throw e;
  }
}
async function vincularDefinitivo(uid, r) {
  const extra = { vinculada: true, vendedorId: r.vendedor?.id ?? null, emailRetador: r.vendedor?.email ?? null, vinculadaEn: ahora(), iniciadoEn: r.iniciado_en ?? "dropshippilot", token: { prefijo: String(r.token).slice(0, 8), caduca_en: r.caduca_en ?? null } };
  return await guardarTienda(uid, r.token, extra);
}
async function accionVincularConfirmar(uid, cuerpo) {
  const id = typeof cuerpo.id === "string" ? cuerpo.id : "";
  const { data: fila } = await servicio.from("VinculoRetador").select("id,respuestaEnc").eq("id", id).eq("userId", uid).not("respuestaEnc", "is", null).gt("venceEn", ahora()).maybeSingle();
  if (!fila) throw new ErrorApp("pendiente_caducada", "La vinculación caducó. Empieza de nuevo desde «Vincular con Retador».");
  const { data: borrada } = await servicio.from("VinculoRetador").delete().eq("id", fila.id).select("id");
  if (!borrada?.length) throw new ErrorApp("pendiente_caducada", "La vinculación ya se confirmó o caducó.");
  const r = JSON.parse(await descifrar(fila.respuestaEnc));
  return { vinculada: true, emailRetador: r.vendedor?.email ?? null, ...await vincularDefinitivo(uid, r) };
}
async function accionVincularCancelar(uid, cuerpo) {
  await servicio.from("VinculoRetador").delete().eq("userId", uid).eq("id", String(cuerpo.id ?? ""));
  return { cancelada: true };
}
async function accionDesconectar(uid, cuerpo) {
  const tienda = await tiendaPropia(uid, cuerpo.storeId, false);
  await servicio.from("Store").update({ accessTokenEnc: null, status: "DISCONNECTED", lastError: null, updatedAt: ahora() }).eq("id", tienda.id);
  await aplicarPlanConjunto(uid, null, Boolean(tienda.settings?.simulada));
  const { count } = await servicio.from("Product").select("id", { count: "exact", head: true }).eq("storeId", tienda.id).not("storeProductId", "is", null);
  return { productosEnRetador: count ?? 0, aviso: count ? "Tus productos siguen publicados en Retador, pero ya no se mantendrán actualizados desde aquí hasta que vuelvas a vincular tu cuenta." : null };
}
async function accionConfig(uid, cuerpo) {
  const tienda = await tiendaPropia(uid, cuerpo.storeId);
  const cfg = await configDe(tienda, true);
  const ajustes = await guardarConfig(tienda, cfg);
  return { tienda: vistaTienda({ ...tienda, settings: ajustes, status: "CONNECTED", lastError: null }) };
}
async function accionPreparar(uid, cuerpo) {
  const tienda = await tiendaPropia(uid, cuerpo.storeId);
  const cfg = await configDe(tienda);
  await guardarConfig(tienda, cfg);
  const tarifas = tarifasDeConfig(cfg);
  const { item, ficha, proveedor } = await leerCatalogo(cuerpo.itemId);
  const { variantes, hub } = prepararVariantes(ficha, proveedor, tarifas);
  const yaPublicado = await publicadoVigente(tienda, item.externalId);
  return {
    tarifas,
    categorias: cfg.categorias ?? [],
    provincias: cfg.provincias ?? [],
    maxVariantes: maxVariantesDe(cfg),
    // Lo que Retador anuncia que admite (envío incluido, finanzas, peso por variante…): la pantalla solo enseña lo que esté en true
    capacidades: cfg.capacidades ?? {},
    vendedor: cfg.vendedor ?? null,
    proveedor,
    envioHub: hub,
    // País para el que se consultó el coste de la ficha: AliExpress en Retador cobra el precio para EE. UU.
    costeReferencia: { pais: typeof ficha?.precio?.pais === "string" ? ficha.precio.pais : null, proveedor },
    contenido: contenidoPorDefecto(item, ficha),
    variantes,
    // v95: métodos de envío reales por país (el vendedor elige cuáles ofrece; sin tocar nada, los que compensan)
    metodosEnvio: metodosDelProducto(ficha, proveedor, variantes),
    yaPublicado: yaPublicado ? { productId: yaPublicado.id, estado: yaPublicado.status } : null
  };
}
async function registrar(uid, storeId, productId, tipo, estado, mensaje, cambios, nivel) {
  await servicio.from("SyncLog").insert({ userId: uid, storeId, productId, type: tipo, status: estado, level: nivel ?? (estado === "SUCCESS" ? "INFO" : "ERROR"), message: mensaje, changes: cambios ?? null });
}
async function fusionarRetador(productId, parche) {
  const { data } = await servicio.from("Product").select("rawPayload").eq("id", productId).maybeSingle();
  const raw = data?.rawPayload ?? {};
  const retador = { ...raw.retador ?? {}, ...parche };
  for (const k of Object.keys(retador)) if (retador[k] === null) delete retador[k];
  await servicio.from("Product").update({ rawPayload: { ...raw, retador }, updatedAt: ahora() }).eq("id", productId);
}
async function reglaDelUsuario(uid) {
  const { data } = await servicio.from("PricingRule").select("*").eq("userId", uid).order("isDefault", { ascending: false }).order("name", { ascending: true }).limit(1).maybeSingle();
  return { regla: reglaDeFila(data), propia: Boolean(data), nombre: data?.name ?? null };
}
async function catalogoDeProducto(p) {
  const provider = p.supplierId === ID_PROVEEDOR.CJ_DROPSHIPPING ? "CJ_DROPSHIPPING" : p.supplierId === ID_PROVEEDOR.ALIEXPRESS ? "ALIEXPRESS" : null;
  if (!provider || !p.supplierProductId) return null;
  const { data: item } = await servicio.from("CatalogItem").select("id").eq("provider", provider).eq("externalId", p.supplierProductId).maybeSingle();
  if (!item) return null;
  try {
    return await leerCatalogo(String(item.id));
  } catch {
    return null;
  }
}
function metodosDelProducto(ficha, proveedor, variantes) {
  const origenes = proveedor === "cj" ? new Set(variantes.flatMap((v) => v.origenesConStock)) : null;
  const porPais = /* @__PURE__ */ new Map();
  for (const [origen, destinos] of Object.entries(ficha?.envio?.porOrigen ?? {})) {
    if (origenes && !origenes.has(origen)) continue;
    for (const [pais, q] of Object.entries(destinos ?? {})) {
      if (!/^[A-Z]{2}$/.test(pais) || pais === "CU" || !Array.isArray(q?.opciones) || q.error) continue;
      porPais.set(pais, [...porPais.get(pais) ?? [], ...q.opciones.map((o) => ({ ...o, origen: o?.origen ?? origen }))]);
    }
  }
  const salida = {};
  for (const [pais, ops] of porPais) {
    const opciones = opcionesValidas(ops, proveedor);
    if (!opciones.length) continue;
    salida[pais] = { opciones, recomendados: opcionesQueCompensan(ops, proveedor).map((o) => o.codigo).filter((c) => Boolean(c)) };
  }
  return salida;
}
function metodosElegidos(entrada, metodos) {
  if (entrada === void 0 || entrada === null) return null;
  if (typeof entrada !== "object" || Array.isArray(entrada)) throw new ErrorApp("datos_invalidos", "Los métodos de envío no son válidos", { campo: "metodosEnvio" });
  const salida = {};
  for (const [pais, codigos] of Object.entries(entrada)) {
    const p = String(pais).toUpperCase();
    if (!metodos[p]) continue;
    const validos = new Set(metodos[p].opciones.map((o) => o.codigo).filter(Boolean));
    salida[p] = [...new Set((Array.isArray(codigos) ? codigos : []).map(String))].filter((c) => validos.has(c));
  }
  return salida;
}
function envioDeVariantes(ficha, proveedor, variantes, conOpciones = false, elegidos = null) {
  if (proveedor === "aliexpress") return envioParaRetador(ficha, null, { conOpciones, proveedor, elegidos });
  return envioParaRetador(ficha, new Set(variantes.flatMap((v) => v.origenesConStock)), { conOpciones, proveedor, elegidos });
}
function envioDeVarianteParaRetador(ficha, proveedor, v, elegidos) {
  const exacto = envioExactoDeVariante(ficha, varianteFicha(ficha, v), proveedor === "cj" ? new Set(v.origenesConStock) : null);
  const salida = {};
  for (const [pais, cots] of Object.entries(exacto)) {
    if (pais === "CU") continue;
    const ofrecidos = metodosOfrecidos(cots.flatMap((c) => c.opciones), proveedor, elegidos ? elegidos[pais] ?? [] : null);
    if (ofrecidos.length) salida[pais] = ofrecidos.map((o) => ({ codigo: o.codigo, precio_usd: o.precio_usd, dias_min: o.dias_min, dias_max: o.dias_max, predeterminada: o.predeterminada }));
  }
  return salida;
}
var varianteFicha = (ficha, v) => (ficha?.variantes ?? []).find((x) => v.vid && String(x?.vid ?? "") === v.vid || String(x?.sku ?? "") === v.sku) ?? null;
function preciosPorPaisDeVariante(v, precioProducto, paises, tarifas) {
  const salida = {};
  for (const pais of paises) {
    const e = v.enviosPais[pais];
    if (typeof e !== "number") throw new ErrorApp("faltan_datos", `Falta el envío exacto de «${v.nombre}» a ${pais}: cotízalo antes de darlo gratis.`, { sku: v.sku, pais, cotizar: true });
    salida[pais] = precioConEnvioSumado(precioProducto, v.coste.producto, e, tarifas).precio;
  }
  return salida;
}
function limiteParaRetador(cfg, v) {
  return cfg?.capacidades?.limite_por_variante === true ? { limite_por_pedido: v.limiteCompra } : {};
}
function exigirPrecioPorPais(cfg) {
  if (cfg?.capacidades?.precio_por_pais !== true) {
    throw new ErrorApp("precio_por_pais_no_disponible", "Retador todavía no admite un precio distinto por país. Hasta entonces el envío gratis no se puede activar: con un solo precio, el comprador de los países sin envío gratis pagaría el envío dos veces. Se activará solo en cuanto Retador lo admita.");
  }
}
async function cotizarEnvioExacto(uid, itemId, vids, paises) {
  try {
    const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/acciones-usuario`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`, "x-usuario": uid },
      body: JSON.stringify({ accion: "cotizar_envio_variantes", itemId, variantes: vids.slice(0, 100), paises }),
      signal: AbortSignal.timeout(13e4)
    });
    const d = await r.json().catch(() => null);
    if (!d?.ok) return { ok: false, error: String(d?.error ?? "el proveedor no respondió"), codigo: d?.codigo };
    return { ok: true };
  } catch {
    return { ok: false, error: "el proveedor tardó demasiado en responder (no se ha gastado nada de tu cupo)" };
  }
}
function preciosPaisDe(previo, hoyPorSku, tarifas) {
  const paises = Array.isArray(previo?.envioIncluido) ? previo.envioIncluido : [];
  if (previo?.envioGratisPorPais !== true || !paises.length || !tarifas) return null;
  const previos = new Map(Object.entries(previo.preciosPais ?? {}).map(([k, v]) => [k, v ?? {}]));
  const calcular = (sku, base) => {
    const v = hoyPorSku.get(sku);
    if (!v?.coste) return null;
    try {
      return preciosPorPaisDeVariante(v, base, paises, tarifas);
    } catch {
      return null;
    }
  };
  return { paises, previos, calcular };
}
var NO_EXISTE_FUNCION = /PGRST202|42883|could not find the function|does not exist/i;
async function reservarPlazaActivo(uid, clave) {
  const nada = async () => {
  };
  const r = await servicio.rpc("reservar_plaza_activo", { p_user: uid, p_clave: clave.slice(0, 120) });
  if (r.error) {
    if (!NO_EXISTE_FUNCION.test(`${r.error.code ?? ""} ${r.error.message ?? ""}`)) throw new ErrorApp("tope_sin_comprobar", "No se pudo comprobar cuántos productos puedes tener activos. No se ha publicado nada; inténtalo en un momento.");
    const c = await servicio.rpc("capacidad_de_usuario", { p_user: uid });
    if (c.error && !NO_EXISTE_FUNCION.test(`${c.error.code ?? ""} ${c.error.message ?? ""}`)) throw new ErrorApp("tope_sin_comprobar", "No se pudo comprobar cuántos productos puedes tener activos. No se ha publicado nada; inténtalo en un momento.");
    if (!c.error && typeof c.data?.activos === "number") throw new ErrorApp("tope_sin_comprobar", "No se pudo comprobar cuántos productos puedes tener activos. No se ha publicado nada; inténtalo en un momento.");
    return nada;
  }
  const d = r.data;
  if (!d?.permitido) {
    if (d?.motivo === "tope") throw new ErrorApp("tope_activos", `Tu plan permite ${d.tope} productos activos con DropshipPilot y ya los tienes${d.enCurso ? " (contando los que se están publicando ahora)" : ""}. Elimina alguno o sube de plan para publicar más.`, { tope: d.tope, activos: d.activos });
    throw new ErrorApp("tope_sin_comprobar", "No se pudo comprobar cuántos productos puedes tener activos. No se ha publicado nada; inténtalo en un momento.");
  }
  if (d.sinTope) return nada;
  return async () => {
    await servicio.rpc("liberar_plaza_activo", { p_user: uid, p_clave: clave.slice(0, 120) });
  };
}
async function accionPublicar(uid, cuerpo) {
  const tienda = await tiendaPropia(uid, cuerpo.storeId);
  const liberarPlaza = await reservarPlazaActivo(uid, `${tienda.id}:${String(cuerpo.itemId ?? "")}`);
  try {
    return await publicarConPlaza(uid, cuerpo, tienda);
  } finally {
    await liberarPlaza().catch(() => void 0);
  }
}
async function publicarConPlaza(uid, cuerpo, tienda) {
  const cfg = await configDe(tienda, true);
  await guardarConfig(tienda, cfg);
  const tarifas = tarifasDeConfig(cfg);
  if (!tarifas) throw new ErrorApp("config_incompleta", "Retador no ha enviado sus tarifas, así que no se puede calcular tu beneficio. Inténtalo más tarde.");
  const leido = await leerCatalogo(cuerpo.itemId);
  const { item, proveedor } = leido;
  let ficha = leido.ficha;
  const cat = String(cuerpo.cat ?? "");
  const categoria = (cfg.categorias ?? []).find((c) => c.cat === cat);
  if (!categoria) throw new ErrorApp("datos_invalidos", "Elige una categoría de Retador", { campo: "cat" });
  const subcat = String(cuerpo.subcat ?? "");
  if (!subcat || !(categoria.subcategorias ?? []).includes(subcat)) throw new ErrorApp("datos_invalidos", "Elige una subcategoría de Retador", { campo: "subcat" });
  const elegidas = Array.isArray(cuerpo.variantes) ? cuerpo.variantes : [];
  const maxVariantes = maxVariantesDe(cfg);
  if (!elegidas.length || elegidas.length > maxVariantes) throw new ErrorApp("datos_invalidos", `Elige entre 1 y ${maxVariantes} variantes`, { campo: "variantes" });
  let { variantes } = prepararVariantes(ficha, proveedor, tarifas);
  const gratisPedido = paisesEnvioIncluido(cuerpo.envioIncluido) ?? [];
  const necesarios = [.../* @__PURE__ */ new Set(["US", ...gratisPedido.map((x) => x === "CU" ? "US" : x)])];
  const elegidasSku = new Set(elegidas.map((e) => String(e?.sku ?? "")));
  const sinExacto = variantes.filter((v) => elegidasSku.has(v.sku) && v.vid && v.stock !== 0 && necesarios.some((x) => typeof v.enviosPais[x] !== "number"));
  if (sinExacto.length) {
    const r = await cotizarEnvioExacto(uid, item.id, sinExacto.map((v) => v.vid), necesarios);
    if (!r.ok) throw new ErrorApp(r.codigo === "cuota" ? "cuota" : "faltan_datos", `Para publicar hace falta el envío exacto de ${sinExacto.length === 1 ? `«${sinExacto[0].nombre}»` : `${sinExacto.length} variantes`} y no se pudo cotizar: ${r.error}`);
    ficha = (await leerCatalogo(cuerpo.itemId)).ficha;
    variantes = prepararVariantes(ficha, proveedor, tarifas).variantes;
    const siguen = variantes.filter((v) => elegidasSku.has(v.sku) && necesarios.some((x) => typeof v.enviosPais[x] !== "number"));
    if (siguen.length) {
      const v = siguen[0];
      const pais = necesarios.find((x) => typeof v.enviosPais[x] !== "number");
      throw new ErrorApp("sin_envio", `El proveedor no envía «${v.nombre}» a ${pais}${siguen.length > 1 ? ` (y ${siguen.length - 1} variante${siguen.length > 2 ? "s" : ""} más)` : ""}. Quita esa variante${pais === "US" ? "" : " o ese país del envío gratis"} y vuelve a publicar.`, { sku: v.sku, pais });
    }
  }
  const porSku = new Map(variantes.map((v) => [v.sku, v]));
  const vistos = /* @__PURE__ */ new Set();
  const lineas = elegidas.map((e) => {
    const v = porSku.get(String(e?.sku ?? ""));
    if (!v) throw new ErrorApp("sku_inexistente", `La variante «${e?.sku}» no existe en este producto`, { sku: e?.sku });
    if (vistos.has(v.sku)) throw new ErrorApp("datos_invalidos", `La variante «${v.sku}» está repetida`, { campo: "variantes" });
    vistos.add(v.sku);
    const precio = Number(e.precioVentaUsd);
    if (!Number.isFinite(precio) || precio <= 0) throw new ErrorApp("datos_invalidos", `Pon un precio válido a «${v.nombre}»`, { sku: v.sku });
    if (!v.coste) throw new ErrorApp("faltan_datos", `«${v.nombre}» no se puede publicar: falta ${v.faltan.join(", ")}.`, { sku: v.sku, faltan: v.faltan });
    const liq = liquidacion(redondear3(precio), v.coste.total, tarifas, v.coste.producto);
    const minimoProducto = precioMinimoPorBase("producto", v.coste.total, tarifas, v.coste.producto);
    if (liq.neto < 0 || precio < minimoProducto) throw new ErrorApp("precio_bajo_minimo", `«${v.nombre}»: ese precio queda por debajo del mínimo. Mínimo: ${minimoProducto.toFixed(2)} USD (mínimo de Retador y sin pérdida tras la pasarela y la comisión).`, { sku: v.sku, minimoUsd: minimoProducto });
    return { v, precio: redondear3(precio), liq, preciosPais: null };
  });
  const envioIncluido = paisesEnvioIncluido(cuerpo.envioIncluido);
  if (envioIncluido === null) throw new ErrorApp("datos_invalidos", "Los países de envío gratis no son válidos (códigos de 2 letras, como mucho 20).", { campo: "envioIncluido" });
  const sumarEnvio = cuerpo.sumarEnvio === true && envioIncluido.length > 0;
  if (envioIncluido.length) {
    if (cfg.capacidades?.envio_incluido !== true) throw new ErrorApp("envio_incluido_no_disponible", "Retador todavía no admite el envío gratis para el comprador.");
    if (sumarEnvio) {
      exigirPrecioPorPais(cfg);
      for (const l of lineas) l.preciosPais = preciosPorPaisDeVariante(l.v, l.precio, envioIncluido, tarifas);
    }
    for (const { v, precio, preciosPais } of lineas) {
      for (const pais of envioIncluido) {
        const envio = v.enviosPais[pais];
        if (typeof envio !== "number") throw new ErrorApp("faltan_datos", `Falta el envío exacto de «${v.nombre}» a ${pais}: cotízalo antes de darlo gratis.`, { sku: v.sku, pais, cotizar: true });
        const l = liquidacionEnvioIncluido(preciosPais?.[pais] ?? precio, v.coste.producto, envio, tarifas);
        if (l.neto < 0) throw new ErrorApp("precio_bajo_minimo", `Con el envío gratis a ${pais} (${envio.toFixed(2)} USD) perderías dinero en «${v.nombre}». Súmalo al precio o quita ese país.`, { sku: v.sku, pais });
      }
    }
  }
  const contenido = contenidoFinal(cuerpo.contenido, contenidoPorDefecto(item, ficha));
  const yaExiste = await publicadoVigente(tienda, item.externalId);
  if (yaExiste) throw new ErrorApp("ya_publicado", yaExiste.status === "PAUSED" ? "Este producto ya está en tu tienda de Retador, pausado. Reactívalo desde «Productos», o elimínalo allí para volver a importarlo." : "Este producto ya está publicado en tu tienda de Retador. Edítalo desde «Productos».", { productId: yaExiste.id });
  const productId = crypto.randomUUID();
  const ref = `dsp:${tienda.id}:${productId}`;
  const minima = lineas.reduce((a, b) => b.precio < a.precio ? b : a);
  const { error: eProd } = await servicio.from("Product").insert({
    id: productId,
    userId: uid,
    storeId: tienda.id,
    supplierId: ID_PROVEEDOR[item.provider],
    supplierProductId: item.externalId,
    sourceUrl: `${ficha.enlace ?? item.sourceUrl ?? ""}#tienda-${tienda.id.slice(0, 8)}`,
    title: contenido.titulo,
    description: contenido.descripcion,
    category: categoria.nombre ?? cat,
    currency: "USD",
    costPrice: minima.v.coste.producto,
    shippingCost: redondear3(minima.v.coste.envioHub + minima.v.coste.hubCuba),
    sellingPrice: minima.precio,
    marginPct: minima.liq.margenNetoPct,
    profitAmount: minima.liq.neto,
    stockTotal: 0,
    status: "DRAFT",
    lastSyncStatus: "RUNNING",
    updatedAt: ahora()
  });
  if (eProd) {
    if (eProd.code === "23505") throw new ErrorApp("ya_publicado", "Este producto ya se está publicando en tu tienda. Espera un momento.");
    throw new ErrorApp("error_interno", "No se pudo preparar la publicación");
  }
  await servicio.from("ProductVariant").insert(lineas.map(({ v, precio }, i) => ({
    productId,
    supplierVariantId: v.vid,
    sku: v.sku,
    title: v.nombre,
    costPrice: v.coste.producto,
    shippingCost: redondear3(v.coste.envioHub + v.coste.hubCuba),
    sellingPrice: precio,
    stock: v.stock ?? 0,
    stockVerificado: v.stock === null ? null : true,
    weightGrams: v.pesoGramos ? Math.round(v.pesoGramos) : null,
    imageUrl: v.imagen,
    position: i,
    storeVariantId: v.sku,
    isActive: true,
    updatedAt: ahora()
  })));
  await servicio.from("ProductImage").insert(contenido.imagenes.map((url, i) => ({ productId, url, position: i, isMain: i === 0 })));
  const deshacer = async () => {
    await servicio.from("ProductImage").delete().eq("productId", productId);
    await servicio.from("ProductVariant").delete().eq("productId", productId);
    await servicio.from("Product").delete().eq("id", productId);
  };
  const conOpciones = cfg.capacidades?.envio_opciones === true;
  const elegidos = metodosElegidos(cuerpo.metodosEnvio, metodosDelProducto(ficha, proveedor, lineas.map(({ v }) => v)));
  const envioPublicar = cfg.capacidades?.envio_resumen === true ? envioDeVariantes(ficha, proveedor, lineas.map(({ v }) => v), conOpciones, elegidos) : null;
  const opinionesPublicar = cfg.capacidades?.resenas_proveedor === true ? resenasParaRetador(ficha, proveedor) : null;
  let remoto;
  try {
    remoto = await conRetador(tienda, "publicar", {
      ref,
      proveedor,
      pid: item.externalId,
      variantes: lineas.map(({ v, precio, preciosPais }) => ({
        sku: v.sku,
        precio_venta_usd: precio,
        stock: v.stock,
        ...pesoParaRetador(cfg, v.pesoGramos, v.costeUsd),
        // v95: envío EXACTO de esta variante por país con los métodos que ofrece el vendedor (solo si Retador lo admite)
        ...conOpciones ? { envio_pais: envioDeVarianteParaRetador(ficha, proveedor, v, elegidos) } : {},
        // v97: precio de cada país con envío gratis (producto + envío exacto de ese país)
        ...preciosPais ? { precio_por_pais: preciosPais } : {},
        // v97: tope REAL de unidades por pedido del proveedor (null = sin tope del proveedor; nunca se supone 1)
        ...limiteParaRetador(cfg, v)
      })),
      cat,
      subcat,
      contenido,
      // Opiniones reales del proveedor (con su origen), solo si Retador dice que las acepta
      ...opinionesPublicar ? { resenas_proveedor: opinionesPublicar } : {},
      ...envioPublicar ? { envio: envioPublicar } : {},
      ...envioIncluido.length ? { envio_incluido: envioIncluido } : {}
    });
  } catch (e) {
    await deshacer();
    const mensaje = e instanceof ErrorRetador ? e.message : e.message;
    await registrar(uid, tienda.id, null, "IMPORT", "FAILED", `No se pudo publicar «${contenido.titulo}» en Retador: ${mensaje}`);
    throw e;
  }
  const confirmadas = new Map((remoto.variantes ?? []).map((x) => [String(x.sku), x]));
  for (const { v, precio } of lineas) {
    const r = confirmadas.get(v.sku);
    await servicio.from("ProductVariant").update({
      sellingPrice: typeof r?.precio_venta_usd === "number" ? r.precio_venta_usd : precio,
      stock: typeof r?.stock === "number" ? r.stock : v.stock ?? 0,
      stockVerificado: r ? r.stock_estimado ? false : v.stock === null ? null : true : v.stock === null ? null : true,
      lastSyncedAt: ahora(),
      updatedAt: ahora()
    }).eq("productId", productId).eq("sku", v.sku);
  }
  const stockTotal = lineas.reduce((s, { v }) => s + (confirmadas.get(v.sku)?.stock ?? v.stock ?? 0), 0);
  await servicio.from("Product").update({
    storeProductId: remoto.producto_id,
    storeHandle: remoto.url ?? null,
    status: remoto.estado === "pausado" ? "PAUSED" : remoto.estado === "agotado" ? "OUT_OF_STOCK" : "ACTIVE",
    stockTotal,
    lastSyncedAt: ahora(),
    lastSyncStatus: "SUCCESS",
    lastSyncError: null,
    rawPayload: {
      retador: {
        ref,
        moderacion: remoto.moderacion ?? null,
        publicadoEn: ahora(),
        origenUltimoCambio: "dropship",
        // El precio es solo el del producto: el comprador paga el envío aparte (decisión del 9/11/2026). Los productos antiguos no llevan esta marca y siguen con la base «total».
        precioBase: "producto",
        ...envioIncluido.length ? { envioIncluido: Array.isArray(remoto.envio_incluido) ? remoto.envio_incluido : envioIncluido } : {},
        // v95: precio del producto sin el envío sumado (para volver a sumarlo o quitarlo) y los métodos que ofrece el vendedor
        // v97: precio de cada país con envío gratis (para mantenerlo al día cuando cambie el envío o el precio del producto)
        ...sumarEnvio ? { envioGratisPorPais: true, preciosPais: Object.fromEntries(lineas.map(({ v, preciosPais }) => [v.sku, preciosPais ?? {}])) } : {},
        ...elegidos ? { metodosEnvio: elegidos } : {},
        // Lo que ya se mandó a Retador, para que la sincronización automática solo mande lo que cambie
        stockProveedor: Object.fromEntries(lineas.map(({ v }) => [v.sku, v.stock])),
        ...envioPublicar && typeof remoto.envio_paises === "number" && remoto.envio_paises > 0 ? { envioHash: huellaEnvio(envioPublicar), envioEnviadoEn: ahora() } : {},
        ...opinionesPublicar ? { resenasHash: huellaResenas(opinionesPublicar) } : {},
        // Precio automático (decisión del vendedor al publicar): los precios publicados son el punto de partida
        ...cuerpo.precioAuto === true ? { autoPrecio: { activo: true, desde: ahora(), ultimoCambio: null, precios: Object.fromEntries(lineas.map(({ v, precio }) => [v.sku, typeof confirmadas.get(v.sku)?.precio_venta_usd === "number" ? confirmadas.get(v.sku).precio_venta_usd : precio])) } } : {}
      }
    },
    updatedAt: ahora()
  }).eq("id", productId);
  await registrar(uid, tienda.id, productId, "IMPORT", "SUCCESS", `Publicado en Retador: «${contenido.titulo}»`, {
    variantes: lineas.length,
    ref,
    envio: envioPublicar ? { paisesEnviados: envioPublicar.destinos.length, paisesConfirmados: remoto.envio_paises ?? null } : null
  });
  return { productId, productoRetador: remoto.producto_id, url: remoto.url ?? null, estado: remoto.estado, moderacion: remoto.moderacion ?? null, variantes: remoto.variantes ?? [], envioPaises: typeof remoto.envio_paises === "number" ? remoto.envio_paises : null };
}
async function productoPropio(uid, productId) {
  if (typeof productId !== "string" || !productId) throw new ErrorApp("datos_invalidos", "Indica el producto");
  const { data: p } = await servicio.from("Product").select("*").eq("id", productId).eq("userId", uid).maybeSingle();
  if (!p || !p.storeId || !p.storeProductId) throw new ErrorApp("producto_no_encontrado", "Ese producto no está publicado en Retador");
  const tienda = await tiendaPropia(uid, p.storeId);
  return { p, tienda, ref: `dsp:${tienda.id}:${p.id}` };
}
async function accionActualizar(uid, cuerpo) {
  const { p, tienda, ref } = await productoPropio(uid, cuerpo.productId);
  const envio = { ref };
  const cambios = [];
  let cfgLeida = null;
  const leerCfg = async () => cfgLeida ??= await configDe(tienda, true);
  let catLeido;
  const leerCat = async () => catLeido === void 0 ? catLeido = await catalogoDeProducto(p) : catLeido;
  let huellaEnvioNueva = null;
  let huellaResenasNueva = null;
  if (cuerpo.estado !== void 0) {
    if (cuerpo.estado !== "activo" && cuerpo.estado !== "pausado") throw new ErrorApp("datos_invalidos", "El estado debe ser «activo» o «pausado»", { campo: "estado" });
    envio.estado = cuerpo.estado;
    cambios.push(`estado → ${cuerpo.estado}`);
  }
  if (Array.isArray(cuerpo.variantes) && cuerpo.variantes.length) {
    const cfg = await leerCfg();
    const tarifas = tarifasDeConfig(cfg);
    const { data: locales } = await servicio.from("ProductVariant").select("sku,costPrice,shippingCost,sellingPrice,stock").eq("productId", p.id);
    const porSku = new Map((locales ?? []).map((v) => [v.sku, v]));
    const cat = tarifas ? await leerCat() : null;
    const vigentes = cat ? new Map(prepararVariantes(cat.ficha, cat.proveedor, tarifas).variantes.map((v) => [v.sku, v])) : /* @__PURE__ */ new Map();
    envio.variantes = cuerpo.variantes.map((e) => {
      const local = porSku.get(String(e?.sku ?? ""));
      if (!local) throw new ErrorApp("sku_no_pertenece", `La variante «${e?.sku}» no es de este producto`, { sku: e?.sku });
      const salida = { sku: local.sku, ...pesoParaRetador(cfg, vigentes.get(local.sku)?.pesoGramos ?? null, vigentes.get(local.sku)?.costeUsd ?? null) };
      if (e.precioVentaUsd !== void 0) {
        const precio = redondear3(Number(e.precioVentaUsd));
        if (!Number.isFinite(precio) || precio <= 0) throw new ErrorApp("datos_invalidos", "Pon un precio válido", { sku: local.sku });
        if (tarifas) {
          const hoy = vigentes.get(local.sku)?.coste;
          const coste = hoy ? hoy.total : Number(local.costPrice) + Number(local.shippingCost);
          const producto = hoy ? hoy.producto : Number(local.costPrice);
          const baseProducto = p.rawPayload?.retador?.precioBase === "producto" ? "producto" : "total";
          const minimo = precioMinimoPorBase(baseProducto, coste, tarifas, producto);
          if (precio < minimo) throw new ErrorApp("precio_bajo_minimo", `Con ${precio.toFixed(2)} USD queda por debajo del mínimo en «${local.sku}». Mínimo: ${minimo.toFixed(2)} USD.`, { sku: local.sku, minimoUsd: minimo });
        }
        salida.precio_venta_usd = precio;
        cambios.push(`${local.sku}: precio ${precio.toFixed(2)}`);
      }
      if (e.stock !== void 0) {
        if (e.stock !== null && (!Number.isInteger(e.stock) || e.stock < 0)) throw new ErrorApp("datos_invalidos", "El stock debe ser un entero de 0 o más (o null si no se sabe)", { sku: local.sku });
        salida.stock = e.stock;
        cambios.push(`${local.sku}: stock ${e.stock ?? "sin dato"}`);
      }
      return salida;
    });
  }
  if (cuerpo.contenido && typeof cuerpo.contenido === "object") {
    const c = cuerpo.contenido;
    const parcial = {};
    if (c.titulo !== void 0) parcial.titulo = validarTitulo(c.titulo);
    if (c.descripcion !== void 0) parcial.descripcion = validarDescripcion(c.descripcion);
    if (c.imagenes !== void 0) parcial.imagenes = validarImagenes(c.imagenes);
    if (Object.keys(parcial).length) {
      envio.contenido = parcial;
      cambios.push("contenido");
    }
  }
  const incluidosPrevios = Array.isArray(p.rawPayload?.retador?.envioIncluido) ? p.rawPayload.retador.envioIncluido : [];
  const pideIncluido = cuerpo.envioIncluido !== void 0;
  const porPaisPrevio = p.rawPayload?.retador?.envioGratisPorPais === true;
  const porPais = pideIncluido ? cuerpo.sumarEnvio === true : porPaisPrevio;
  const cambiaPrecio = Array.isArray(cuerpo.variantes) && cuerpo.variantes.some((x) => x?.precioVentaUsd !== void 0);
  let preciosPaisNuevos = null;
  let incluidoNuevo = null;
  if (pideIncluido || cambiaPrecio && incluidosPrevios.length) {
    const lista = pideIncluido ? paisesEnvioIncluido(cuerpo.envioIncluido) : incluidosPrevios;
    if (lista === null) throw new ErrorApp("datos_invalidos", "Los países de envío gratis no son válidos (códigos de 2 letras, como mucho 20).", { campo: "envioIncluido" });
    if (lista.length) {
      const cfgI = await leerCfg();
      if (cfgI.capacidades?.envio_incluido !== true) throw new ErrorApp("envio_incluido_no_disponible", "Retador todavía no admite el envío gratis para el comprador.");
      if (porPais) exigirPrecioPorPais(cfgI);
      const tarifasI = tarifasDeConfig(cfgI);
      if (!tarifasI) throw new ErrorApp("config_incompleta", "Retador no ha enviado sus tarifas, así que no se puede comprobar el envío gratis. Inténtalo más tarde.");
      const cat = await leerCat();
      if (!cat) throw new ErrorApp("sin_ficha", "Este producto ya no tiene ficha en el catálogo, así que no se puede comprobar el envío de cada país.");
      const vig = new Map(prepararVariantes(cat.ficha, cat.proveedor, tarifasI).variantes.map((v) => [v.sku, v]));
      const { data: locales } = await servicio.from("ProductVariant").select("sku,title,sellingPrice,costPrice,isActive").eq("productId", p.id);
      const nuevosPrecios = new Map((Array.isArray(cuerpo.variantes) ? cuerpo.variantes : []).filter((x) => x?.precioVentaUsd !== void 0).map((x) => [String(x.sku), redondear3(Number(x.precioVentaUsd))]));
      if (porPais) {
        preciosPaisNuevos = {};
        for (const local of (locales ?? []).filter((x) => x.isActive !== false)) {
          const v = vig.get(local.sku);
          if (!v?.coste) throw new ErrorApp("faltan_datos", `«${local.title ?? local.sku}»: falta ${v?.faltan?.join(", ") ?? "su ficha"}.`, { sku: local.sku, cotizar: true });
          preciosPaisNuevos[local.sku] = preciosPorPaisDeVariante(v, nuevosPrecios.get(local.sku) ?? Number(local.sellingPrice), lista, tarifasI);
        }
        const mapa = new Map((envio.variantes ?? []).map((x) => [String(x.sku), x]));
        for (const [sku, porPaisSku] of Object.entries(preciosPaisNuevos)) mapa.set(sku, { ...mapa.get(sku) ?? { sku }, precio_por_pais: porPaisSku });
        envio.variantes = [...mapa.values()];
        cambios.push("precio por país con el envío gratis");
      }
      for (const local of (locales ?? []).filter((x) => x.isActive !== false)) {
        const v = vig.get(local.sku);
        const precio = nuevosPrecios.get(local.sku) ?? Number(local.sellingPrice);
        const costeProducto = v?.coste ? v.coste.producto : Number(local.costPrice);
        for (const pais of lista) {
          const envioPais = v?.enviosPais?.[pais];
          if (typeof envioPais !== "number") throw new ErrorApp("faltan_datos", `Falta el envío exacto de «${local.title ?? local.sku}» a ${pais}: cotízalo antes de darlo gratis.`, { sku: local.sku, pais, cotizar: true });
          const l = liquidacionEnvioIncluido(preciosPaisNuevos?.[local.sku]?.[pais] ?? precio, costeProducto, envioPais, tarifasI);
          if (l.neto < 0) throw new ErrorApp("precio_bajo_minimo", `Con el envío gratis a ${pais} (${envioPais.toFixed(2)} USD) perderías dinero en «${local.title ?? local.sku}». Súmalo al precio o quita ese país.`, { sku: local.sku, pais });
        }
      }
    } else if (pideIncluido && porPaisPrevio) {
      preciosPaisNuevos = {};
    }
    if (pideIncluido) {
      envio.envio_incluido = lista;
      incluidoNuevo = lista;
      cambios.push(lista.length ? `envío gratis: ${lista.join(", ")}` : "sin envío gratis");
    }
  }
  if (cuerpo.resenas === true) {
    const cfgR = await leerCfg();
    if (cfgR.capacidades?.resenas_proveedor !== true) throw new ErrorApp("resenas_no_disponible", "Retador todavía no admite las opiniones del proveedor. Cuando lo active podrás enviarlas desde aquí.");
    const cat = await leerCat();
    const opiniones = cat ? resenasParaRetador(cat.ficha, cat.proveedor) : null;
    if (!opiniones) throw new ErrorApp("sin_resenas", "El proveedor no informa opiniones de este producto.");
    envio.resenas_proveedor = opiniones;
    huellaResenasNueva = huellaResenas(opiniones);
    cambios.push("opiniones del proveedor");
  }
  const pideEnvio = cuerpo.envio === true;
  if (pideEnvio || Array.isArray(cuerpo.variantes) && cuerpo.variantes.length) {
    const cfgE = await leerCfg();
    if (cfgE.capacidades?.envio_resumen !== true) {
      if (pideEnvio) throw new ErrorApp("envio_no_disponible", "Retador todavía no admite el envío por país. Cuando lo active podrás enviarlo desde aquí.");
    } else {
      const cat = await leerCat();
      if (cat) {
        const { data: propias } = await servicio.from("ProductVariant").select("sku").eq("productId", p.id);
        const skus = new Set((propias ?? []).map((v) => v.sku));
        const lista = prepararVariantes(cat.ficha, cat.proveedor, tarifasDeConfig(cfgE)).variantes.filter((v) => skus.has(v.sku));
        const e = envioDeVariantes(cat.ficha, cat.proveedor, lista, cfgE.capacidades?.envio_opciones === true, p.rawPayload?.retador?.metodosEnvio ?? null);
        if (e) {
          const h = huellaEnvio(e);
          if (pideEnvio || h !== p.rawPayload?.retador?.envioHash) {
            envio.envio = e;
            huellaEnvioNueva = h;
            cambios.push("envío por país");
          }
        } else if (pideEnvio) {
          throw new ErrorApp("sin_envio", "Este producto todavía no tiene envíos cotizados desde el almacén que tiene el stock. Cotiza el envío desde la ficha del catálogo.");
        }
      } else if (pideEnvio) {
        throw new ErrorApp("sin_envio", "Este producto ya no tiene ficha en el catálogo, así que no hay envíos que mandar.");
      }
    }
  }
  if (cambios.length === 0) throw new ErrorApp("datos_invalidos", "No hay nada que actualizar");
  let remoto;
  try {
    remoto = await conRetador(tienda, "actualizar", envio);
  } catch (e) {
    await servicio.from("Product").update({ lastSyncStatus: "FAILED", lastSyncError: e.message, updatedAt: ahora() }).eq("id", p.id);
    await marcarProductoSiDesaparecio(p.id, e);
    await registrar(uid, tienda.id, p.id, "PRICE_UPDATE", "FAILED", `No se pudo actualizar en Retador: ${e.message}`);
    throw e;
  }
  await aplicarRemotoALocal(p.id, remoto);
  if (envio.contenido?.titulo) await servicio.from("Product").update({ title: envio.contenido.titulo }).eq("id", p.id);
  if (envio.contenido?.descripcion !== void 0) await servicio.from("Product").update({ description: envio.contenido.descripcion }).eq("id", p.id);
  if (envio.contenido?.imagenes) {
    await servicio.from("ProductImage").delete().eq("productId", p.id);
    await servicio.from("ProductImage").insert(envio.contenido.imagenes.map((url, i) => ({ productId: p.id, url, position: i, isMain: i === 0 })));
  }
  const parche = {};
  if (huellaEnvioNueva && typeof remoto.envio_paises === "number" && remoto.envio_paises > 0) {
    parche.envioHash = huellaEnvioNueva;
    parche.envioEnviadoEn = ahora();
  }
  if (huellaResenasNueva) parche.resenasHash = huellaResenasNueva;
  if (cuerpo.estado === "activo") parche.precioEnRiesgo = null;
  if (incluidoNuevo) parche.envioIncluido = Array.isArray(remoto.envio_incluido) ? remoto.envio_incluido : incluidoNuevo;
  if (preciosPaisNuevos) {
    const hay = Object.keys(preciosPaisNuevos).length > 0;
    parche.preciosPais = hay ? preciosPaisNuevos : null;
    parche.envioGratisPorPais = hay ? true : null;
  }
  const precioAMano = Array.isArray(cuerpo.variantes) && cuerpo.variantes.some((x) => x?.precioVentaUsd !== void 0);
  const autoPrevio = p.rawPayload?.retador?.autoPrecio;
  const autoApagado = precioAMano && autoPrevio?.activo === true;
  if (autoApagado) parche.autoPrecio = { ...autoPrevio, activo: false, apagadoPor: "vendedor", en: ahora() };
  if (Object.keys(parche).length) await fusionarRetador(p.id, parche);
  await registrar(uid, tienda.id, p.id, "PRICE_UPDATE", "SUCCESS", `Actualizado en Retador (${cambios.join("; ")})`, {
    cambios,
    ...envio.envio ? { envio: { paisesEnviados: huellaEnvioNueva ? envio.envio.destinos.length : null, paisesConfirmados: remoto.envio_paises ?? null } } : {}
  });
  return { productId: p.id, estado: remoto.estado, variantes: remoto.variantes ?? [], envioPaises: typeof remoto.envio_paises === "number" ? remoto.envio_paises : null, precioAutomaticoApagado: autoApagado };
}
async function aplicarRemotoALocal(productId, remoto) {
  const estado = remoto.estado === "pausado" ? "PAUSED" : remoto.estado === "agotado" ? "OUT_OF_STOCK" : remoto.estado === "eliminado" ? "ARCHIVED" : "ACTIVE";
  let total = 0;
  for (const r of remoto.variantes ?? []) {
    const cambios = { lastSyncedAt: ahora(), updatedAt: ahora() };
    if (typeof r.precio_venta_usd === "number") cambios.sellingPrice = r.precio_venta_usd;
    if (typeof r.stock === "number") {
      cambios.stock = r.stock;
      cambios.stockVerificado = r.stock_estimado ? false : true;
      total += r.stock;
    }
    await servicio.from("ProductVariant").update(cambios).eq("productId", productId).eq("sku", r.sku);
  }
  await servicio.from("Product").update({
    status: estado,
    stockTotal: total,
    lastSyncedAt: ahora(),
    lastSyncStatus: "SUCCESS",
    lastSyncError: null,
    updatedAt: ahora()
  }).eq("id", productId);
}
async function accionRetirar(uid, cuerpo) {
  const { p, tienda, ref } = await productoPropio(uid, cuerpo.productId);
  let remoto;
  try {
    remoto = await conRetador(tienda, "retirar", { ref });
  } catch (e) {
    await marcarProductoSiDesaparecio(p.id, e);
    throw e;
  }
  await servicio.from("Product").update({ status: "PAUSED", lastSyncedAt: ahora(), lastSyncStatus: "SUCCESS", lastSyncError: null, updatedAt: ahora() }).eq("id", p.id);
  await registrar(uid, tienda.id, p.id, "DELETE", "SUCCESS", "Producto retirado (pausado) en Retador");
  return { productId: p.id, estado: remoto.estado ?? "pausado" };
}
async function accionEliminar(uid, cuerpo) {
  if (typeof cuerpo.productId !== "string" || !cuerpo.productId) throw new ErrorApp("datos_invalidos", "Indica el producto");
  const { data: p } = await servicio.from("Product").select("id,storeId,storeProductId,status").eq("id", cuerpo.productId).eq("userId", uid).maybeSingle();
  if (!p) throw new ErrorApp("producto_no_encontrado", "No se encontró ese producto");
  if (p.status === "ARCHIVED" || !p.storeProductId || !p.storeId) {
    await liberarProducto(p.id, "Quitado de la lista");
    return { productId: p.id, eliminado: true };
  }
  const tienda = await tiendaPropia(uid, p.storeId);
  try {
    await conRetador(tienda, "eliminar", { ref: `dsp:${tienda.id}:${p.id}` });
  } catch (e) {
    if (e instanceof ErrorRetador && (e.codigo === "ref_no_encontrada" || e.codigo === "producto_eliminado")) {
    } else if (e instanceof ErrorRetador && (e.codigo === "http_404" || e.codigo === "accion_desconocida")) {
      throw new ErrorApp("eliminar_no_disponible", "Retador todavía no permite eliminar desde DropshipPilot. Por ahora pausa el producto y elimínalo en tu perfil de Retador: aquí se quitará solo.");
    } else {
      throw e;
    }
  }
  await liberarProducto(p.id, "Eliminado");
  await registrar(uid, tienda.id, null, "DELETE", "SUCCESS", "Producto eliminado de Retador");
  return { productId: p.id, eliminado: true };
}
async function accionEstado(uid, cuerpo) {
  const tienda = await tiendaPropia(uid, cuerpo.storeId);
  const { data: productos } = await servicio.from("Product").select("id,title,status,storeProductId,sellingPrice,updatedAt").eq("storeId", tienda.id).not("storeProductId", "is", null).limit(100);
  if (!productos?.length) return { productos: [], diferencias: [] };
  const remoto = await conRetador(tienda, "estado", { refs: productos.map((p) => `dsp:${tienda.id}:${p.id}`) });
  const diferencias = [];
  for (const r of remoto.productos ?? []) {
    const id = String(r.ref ?? "").split(":")[2];
    if (!id) continue;
    if (!r.existe || r.estado === "eliminado") {
      await liberarProducto(id, "Ya no existe en Retador (lo eliminaste allí)");
      diferencias.push({ productId: id, tipo: "no_existe", mensaje: "Este producto ya no existe en Retador" });
      continue;
    }
    if (r.origen_ultimo_cambio === "vendedor") diferencias.push({ productId: id, tipo: "cambiado_en_retador", mensaje: "Cambiaste este producto a mano en Retador. Revisa precio y stock antes de volver a sincronizarlo." });
    await aplicarRemotoALocal(id, r);
    await fusionarRetador(id, { moderacion: r.moderacion ?? null, vendidos: r.vendidos ?? 0, pedidosPendientes: r.pedidos_pendientes ?? 0, origenUltimoCambio: r.origen_ultimo_cambio ?? null, actualizadoEn: r.actualizado_en ?? null });
  }
  return { productos: remoto.productos ?? [], diferencias };
}
var usdTexto = (n) => `${n.toFixed(2)} USD`;
var estadoRemotoActivo = (fila) => String(fila?.estado ?? "activo") !== "pausado";
async function accionSincronizar(uid, cuerpo) {
  const { data: p } = await servicio.from("Product").select("*").eq("id", String(cuerpo.productId ?? "")).eq("userId", uid).maybeSingle();
  if (!p || !p.storeId || !p.storeProductId || p.status === "ARCHIVED" || p.status === "DRAFT") return { omitido: "no_publicado" };
  const { data: tienda } = await servicio.from("Store").select("*").eq("id", p.storeId).eq("userId", uid).maybeSingle();
  if (!tienda || tienda.platform !== "RETADOR" || tienda.status !== "CONNECTED" || !tienda.accessTokenEnc) return { omitido: "tienda_desconectada" };
  const ref = `dsp:${tienda.id}:${p.id}`;
  const previo = p.rawPayload?.retador ?? {};
  if (cuerpo.retirado === true) {
    if (p.status === "PAUSED") return { omitido: "ya_pausado" };
    try {
      await conRetador(tienda, "retirar", { ref });
    } catch (e) {
      await marcarProductoSiDesaparecio(p.id, e);
      await registrar(uid, tienda.id, p.id, "FULL_REFRESH", "FAILED", `El proveedor ya no devuelve «${p.title}» y no se pudo pausar en Retador: ${e.message}`, { sincronizacion: true, accion: "retirar" });
      throw e;
    }
    await servicio.from("Product").update({ status: "PAUSED", lastSyncedAt: ahora(), lastSyncStatus: "SUCCESS", lastSyncError: null, updatedAt: ahora() }).eq("id", p.id);
    await fusionarRetador(p.id, { pausadoPorProveedor: ahora() });
    await registrar(uid, tienda.id, p.id, "FULL_REFRESH", "SUCCESS", `El proveedor ya no devuelve «${p.title}»: lo hemos pausado en Retador para que no se venda. Si compruebas que sigue disponible, puedes reactivarlo desde «Productos».`, { sincronizacion: true, accion: "retirar" }, "WARN");
    return { productId: p.id, pausado: true };
  }
  const cat = await catalogoDeProducto(p);
  if (!cat) return { omitido: "sin_ficha" };
  const cfg = await configDe(tienda);
  const tarifas = tarifasDeConfig(cfg);
  const admiteEnvio = cfg.capacidades?.envio_resumen === true;
  const admiteResenas = cfg.capacidades?.resenas_proveedor === true;
  const estadoRemoto = await conRetador(tienda, "estado", { refs: [ref] });
  const fila = (estadoRemoto.productos ?? [])[0];
  if (!fila || fila.existe === false || fila.estado === "eliminado") {
    await liberarProducto(p.id, "Ya no existe en Retador");
    return { omitido: "ya_no_existe" };
  }
  const { data: locales } = await servicio.from("ProductVariant").select("sku,title,stock,stockVerificado,sellingPrice,costPrice,shippingCost").eq("productId", p.id).eq("isActive", true);
  const propias = locales ?? [];
  await aplicarRemotoALocal(p.id, fila);
  let auto = previo.autoPrecio?.activo === true ? previo.autoPrecio : null;
  if (auto) {
    const referencia = auto.precios ?? {};
    const movido = (fila.variantes ?? []).find((v) => {
      if (typeof v.precio_venta_usd !== "number") return false;
      const antes = referencia[String(v.sku)] ?? Number(propias.find((l) => l.sku === v.sku)?.sellingPrice);
      return Number.isFinite(antes) && Math.abs(v.precio_venta_usd - antes) > 5e-3;
    });
    if (movido) {
      await fusionarRetador(p.id, { autoPrecio: { ...auto, activo: false, apagadoPor: "vendedor", en: ahora() } });
      await registrar(uid, tienda.id, p.id, "PRICE_UPDATE", "SUCCESS", `Has cambiado a mano el precio de «${p.title}» en Retador: el precio automático de este producto se ha apagado y se respeta tu precio. Puedes volver a activarlo desde «Productos».`, { sincronizacion: true, tipo: "PRECIO_AUTO_APAGADO" }, "WARN");
      auto = null;
    }
  }
  const reglaAuto = auto ? await reglaDelUsuario(uid) : null;
  const { variantes: hoy } = prepararVariantes(cat.ficha, cat.proveedor, tarifas);
  const hoyPorSku = new Map(hoy.map((v) => [v.sku, v]));
  const skusPropios = new Set(propias.map((v) => v.sku));
  const envioHoy = admiteEnvio ? envioDeVariantes(cat.ficha, cat.proveedor, hoy.filter((v) => skusPropios.has(v.sku)), cfg.capacidades?.envio_opciones === true, previo.metodosEnvio ?? null) : null;
  const preciosPaisSync = preciosPaisDe(previo, hoyPorSku, tarifas);
  const plan = planificarSincronizacion({
    locales: propias.map((l) => ({
      sku: l.sku,
      titulo: String(l.title ?? l.sku),
      // Sin registro de lo último que se mandó (productos publicados antes de la sincronización) no se supone nada: la primera vez solo se baja y se anota la referencia
      stockProveedorPrevio: previo.stockProveedor && l.sku in previo.stockProveedor ? previo.stockProveedor[l.sku] : null,
      precioActual: Number(l.sellingPrice),
      costeAntes: Number(l.costPrice) + Number(l.shippingCost)
    })),
    remotas: new Map((fila.variantes ?? []).map((v) => [String(v.sku), { stock: typeof v.stock === "number" ? v.stock : null, estimado: v.stock_estimado === true, precio: typeof v.precio_venta_usd === "number" ? v.precio_venta_usd : null }])),
    actuales: new Map(hoy.map((v) => [v.sku, { stock: v.stock, coste: v.coste ? { total: v.coste.total, producto: v.coste.producto } : null }])),
    tarifas,
    estadoRemoto: String(fila.estado ?? "activo"),
    admiteEnvio,
    envio: envioHoy,
    huellaEnvioPrevia: previo.envioHash ?? null,
    admiteResenas,
    resenas: admiteResenas ? resenasParaRetador(cat.ficha, cat.proveedor) : null,
    huellaResenasPrevia: previo.resenasHash ?? null,
    base: previo.precioBase === "producto" ? "producto" : "total",
    ...auto && reglaAuto ? { auto: { regla: reglaAuto.regla, ultimoCambioMs: auto.ultimoCambio ? Date.parse(auto.ultimoCambio) : null, ahoraMs: Date.now() } } : {},
    // Envío gratis con precio por país (v97): cada país = precio del producto (quizá movido por la regla) + envío EXACTO de hoy
    ...preciosPaisSync ? { preciosPais: { previos: preciosPaisSync.previos, calcular: preciosPaisSync.calcular } } : {}
  });
  const riesgoActual = plan.riesgos.length ? { desde: previo.precioEnRiesgo?.desde ?? ahora(), pausadoSolo: plan.pausar || previo.precioEnRiesgo?.pausadoSolo === true, variantes: plan.riesgos } : null;
  const mismoRiesgo = Boolean(previo.precioEnRiesgo) && JSON.stringify((previo.precioEnRiesgo.variantes ?? []).map((v) => v.sku).sort()) === JSON.stringify(plan.riesgos.map((v) => v.sku).sort());
  const avisarRiesgo = plan.riesgos.length > 0 && (!mismoRiesgo || plan.pausar);
  if (avisarRiesgo) {
    const r = plan.riesgos[0];
    const otras = plan.riesgos.length > 1 ? ` (y ${plan.riesgos.length - 1} variante${plan.riesgos.length > 2 ? "s" : ""} más)` : "";
    await registrar(
      uid,
      tienda.id,
      p.id,
      "PRICE_UPDATE",
      "SUCCESS",
      `El coste de «${r.titulo}»${otras} subió de ${usdTexto(r.costeAntes)} a ${usdTexto(r.costeAhora)} y tu precio (${usdTexto(r.precioActual)}) ya no vale: ${r.pierde ? "perderías dinero" : "queda por debajo del mínimo de Retador"}. El mínimo ahora es ${usdTexto(r.minimoUsd)}. ${plan.pausar ? "Hemos pausado el producto en Retador para que no se venda así. " : ""}Sube el precio en «Productos» y reactívalo.`,
      { sincronizacion: true, tipo: "PRECIO_EN_RIESGO", variantes: plan.riesgos },
      "WARN"
    );
  }
  const yaAvisados = auto?.avisados ?? {};
  const porAvisar = plan.revisiones.filter((r) => Math.abs((yaAvisados[r.sku] ?? 0) - r.nuevo) > 5e-3);
  if (auto && porAvisar.length) {
    const r = porAvisar[0];
    await registrar(
      uid,
      tienda.id,
      p.id,
      "PRICE_UPDATE",
      "SUCCESS",
      `El coste de «${r.titulo}» cambió mucho y tu regla pediría pasar el precio de ${usdTexto(r.antes)} a ${usdTexto(r.nuevo)} (${r.cambioPct > 0 ? "+" : ""}${r.cambioPct.toLocaleString("es-ES")} %). Un cambio tan grande no lo hago solo, por si es un error del proveedor: revisa el producto y ajusta el precio si es correcto.`,
      { sincronizacion: true, tipo: "PRECIO_AUTO_REVISAR", variantes: porAvisar },
      "WARN"
    );
  }
  const avisadosNuevos = auto ? { ...yaAvisados, ...Object.fromEntries(porAvisar.map((r) => [r.sku, r.nuevo])) } : void 0;
  const preciosDe = (vs) => Object.fromEntries((vs ?? []).filter((v) => typeof v.precio_venta_usd === "number").map((v) => [String(v.sku), v.precio_venta_usd]));
  const parcheAuto = (precios, cambio) => auto ? { autoPrecio: { ...auto, precios: { ...auto.precios ?? {}, ...precios }, avisados: avisadosNuevos, ...cambio ? { ultimoCambio: ahora() } : {} } } : {};
  if (!plan.hayCambios) {
    await fusionarRetador(p.id, { stockProveedor: plan.stockProveedorNuevo, ultimaSincronizacion: ahora(), precioEnRiesgo: riesgoActual, ...parcheAuto(preciosDe(fila.variantes), false) });
    return { productId: p.id, sinCambios: true, precioEnRiesgo: plan.riesgos.length > 0 };
  }
  const sinPrecio = /* @__PURE__ */ new Set();
  let sinTodosLosPrecios = false;
  const rechazadosPrevios = auto?.rechazados ?? {};
  for (const pr of plan.precios) if (Math.abs((rechazadosPrevios[pr.sku] ?? -1) - pr.nuevo) < 5e-3) sinPrecio.add(pr.sku);
  let sinEnvioValido = false;
  let pausarPorRechazo = false;
  const preciosEnviados = () => sinTodosLosPrecios ? [] : plan.precios.filter((x) => !sinPrecio.has(x.sku));
  const preciosPaisFinales = () => {
    if (!plan.preciosPais || !preciosPaisSync) return {};
    const salida = {};
    const enviados = new Set(preciosEnviados().map((x) => x.sku));
    for (const [sku, porPaisSku] of Object.entries(plan.preciosPais)) {
      const cambioRechazado = plan.precios.some((x) => x.sku === sku) && !enviados.has(sku);
      if (!cambioRechazado) {
        salida[sku] = porPaisSku;
        continue;
      }
      const antes = plan.precios.find((x) => x.sku === sku).antes;
      const conAntes = preciosPaisSync.calcular(sku, antes);
      if (conAntes && preciosPaisDistintos(preciosPaisSync.previos.get(sku) ?? {}, conAntes)) salida[sku] = conAntes;
    }
    return salida;
  };
  const construirEnvio = () => {
    const e = { ref };
    const lineas = /* @__PURE__ */ new Map();
    for (const v of plan.variantes) lineas.set(v.sku, { sku: v.sku, stock: v.stock });
    for (const pr of preciosEnviados()) lineas.set(pr.sku, { ...lineas.get(pr.sku) ?? { sku: pr.sku }, precio_venta_usd: pr.nuevo });
    for (const [sku, porPaisSku] of Object.entries(preciosPaisFinales())) lineas.set(sku, { ...lineas.get(sku) ?? { sku }, precio_por_pais: porPaisSku });
    if (lineas.size) e.variantes = [...lineas.values()];
    if (plan.pausar || pausarPorRechazo) e.estado = "pausado";
    if (plan.envio && !sinEnvioValido) e.envio = plan.envio;
    if (plan.resenas) e.resenas_proveedor = plan.resenas;
    return e;
  };
  let envio = construirEnvio();
  let rechazoAvisado = false;
  let remoto;
  try {
    for (let intento = 0; ; intento++) {
      envio = construirEnvio();
      if (Object.keys(envio).length <= 1) {
        remoto = fila;
        break;
      }
      try {
        remoto = await conRetador(tienda, "actualizar", envio);
        break;
      } catch (e) {
        if (!(e instanceof ErrorRetador) || intento >= 3) throw e;
        const campoEnvio = e.codigo === "datos_invalidos" && /envio/i.test(String(e.extra?.campo ?? e.message)) && plan.envio && !sinEnvioValido;
        if (campoEnvio) {
          sinEnvioValido = true;
          await registrar(uid, tienda.id, p.id, "FULL_REFRESH", "FAILED", `Retador no aceptó el envío por país de «${p.title}» (${e.message}). Se manda lo demás y se vuelve a intentar el envío en la próxima revisión.`, { sincronizacion: true, tipo: "ENVIO_RECHAZADO", extra: e.extra }, "WARN");
          continue;
        }
        if (e.codigo === "precio_bajo_minimo" && preciosEnviados().length > 0) {
          const culpables = (Array.isArray(e.extra?.variantes) ? e.extra.variantes : []).map((v) => String(v?.sku ?? "")).filter(Boolean);
          const nuevosCulpables = culpables.filter((k) => preciosEnviados().some((x) => x.sku === k));
          if (nuevosCulpables.length) nuevosCulpables.forEach((k) => sinPrecio.add(k));
          else sinTodosLosPrecios = true;
          const rechazadasUrgentes = plan.precios.filter((x) => x.urgente && (sinTodosLosPrecios || sinPrecio.has(x.sku)));
          if (rechazadasUrgentes.length && e.codigo === "precio_bajo_minimo" && estadoRemotoActivo(fila)) {
            pausarPorRechazo = true;
            await registrar(uid, tienda.id, p.id, "PRICE_UPDATE", "SUCCESS", `Retador no aceptó el precio nuevo de «${rechazadasUrgentes[0].titulo}» y el precio actual ya no vale con el coste de hoy. Hemos pausado el producto en Retador para que no se venda perdiendo dinero. Ajusta el precio en «Productos» y reactívalo.`, { sincronizacion: true, tipo: "PRECIO_EN_RIESGO", variantes: rechazadasUrgentes }, "WARN");
          }
          if (!rechazoAvisado) {
            rechazoAvisado = true;
            await registrar(uid, tienda.id, p.id, "PRICE_UPDATE", "FAILED", `Retador no aceptó el precio automático de «${p.title}» (queda por debajo de su mínimo). Se mantiene el precio actual: revísalo en «Productos».`, { sincronizacion: true, tipo: "PRECIO_AUTO_RECHAZADO", extra: e.extra }, "WARN");
          }
          continue;
        }
        throw e;
      }
    }
  } catch (e) {
    await servicio.from("Product").update({ lastSyncStatus: "FAILED", lastSyncError: e.message, updatedAt: ahora() }).eq("id", p.id);
    await marcarProductoSiDesaparecio(p.id, e);
    await registrar(uid, tienda.id, p.id, "FULL_REFRESH", "FAILED", `No se pudo sincronizar «${p.title}» con Retador (${plan.resumen.join("; ")}): ${e.message}`, { sincronizacion: true, enviado: resumenEnvio(envio) });
    throw e;
  }
  const preciosAplicados = remoto === fila ? false : preciosEnviados().length > 0;
  await aplicarRemotoALocal(p.id, remoto);
  const parche = { stockProveedor: plan.stockProveedorNuevo, ultimaSincronizacion: ahora(), precioEnRiesgo: riesgoActual, ...parcheAuto(preciosDe(remoto.variantes), preciosAplicados) };
  const enviadosPais = remoto === fila ? {} : preciosPaisFinales();
  if (Object.keys(enviadosPais).length) parche.preciosPais = { ...previo.preciosPais ?? {}, ...enviadosPais };
  if (auto && parche.autoPrecio) {
    const rechazados = Object.fromEntries(plan.precios.filter((x) => sinTodosLosPrecios || sinPrecio.has(x.sku)).map((x) => [x.sku, x.nuevo]));
    parche.autoPrecio = { ...parche.autoPrecio, rechazados };
  }
  if (plan.huellaEnvio && !sinEnvioValido && typeof remoto.envio_paises === "number" && remoto.envio_paises > 0) {
    parche.envioHash = plan.huellaEnvio;
    parche.envioEnviadoEn = ahora();
  }
  if (plan.huellaResenas) parche.resenasHash = plan.huellaResenas;
  await fusionarRetador(p.id, parche);
  if (preciosAplicados && reglaAuto) {
    const lista = preciosEnviados().map((x) => `«${x.titulo}»: de ${usdTexto(x.antes)} a ${usdTexto(x.nuevo)}`).join("; ");
    await registrar(uid, tienda.id, p.id, "PRICE_UPDATE", "SUCCESS", `Precio ajustado con tu regla (${reglaAuto.regla.markupPct} % de margen) porque cambió el coste del proveedor: ${lista}.`, { sincronizacion: true, tipo: "PRECIO_AUTOMATICO", regla: reglaAuto.regla, precios: preciosEnviados() });
  }
  await registrar(uid, tienda.id, p.id, "FULL_REFRESH", "SUCCESS", `Sincronizado con Retador: ${plan.resumen.join("; ")}.`, {
    sincronizacion: true,
    enviado: resumenEnvio(envio),
    respuesta: { estado: remoto.estado ?? null, variantes: remoto.variantes ?? [], envio_actualizado_en: remoto.envio_actualizado_en ?? null, envio_paises: remoto.envio_paises ?? null }
  }, plan.pausar ? "WARN" : "INFO");
  return { productId: p.id, enviado: true, resumen: plan.resumen, pausado: plan.pausar || pausarPorRechazo, preciosCambiados: preciosAplicados ? preciosEnviados().length : 0, estado: remoto.estado ?? null, envioPaises: typeof remoto.envio_paises === "number" ? remoto.envio_paises : null };
}
async function accionPrecioAuto(uid, cuerpo) {
  const { p, tienda, ref } = await productoPropio(uid, cuerpo.productId);
  const previo = p.rawPayload?.retador ?? {};
  if (cuerpo.activo !== true) {
    await fusionarRetador(p.id, { autoPrecio: { ...previo.autoPrecio ?? {}, activo: false, apagadoPor: "vendedor", en: ahora() } });
    await registrar(uid, tienda.id, p.id, "PRICE_UPDATE", "SUCCESS", `Precio automático apagado en «${p.title}»: el precio ya solo cambia cuando tú lo cambies.`, { tipo: "PRECIO_AUTO_APAGADO" });
    return { productId: p.id, activo: false };
  }
  const cat = await catalogoDeProducto(p);
  if (!cat) throw new ErrorApp("sin_ficha", "Este producto ya no tiene ficha en el catálogo, así que no se puede calcular su precio con la regla.");
  const cfg = await configDe(tienda, true);
  const tarifas = tarifasDeConfig(cfg);
  if (!tarifas) throw new ErrorApp("config_incompleta", "Retador no ha enviado sus tarifas, así que no se puede calcular el precio mínimo. Inténtalo más tarde.");
  const estadoRemoto = await conRetador(tienda, "estado", { refs: [ref] });
  const fila = (estadoRemoto.productos ?? [])[0];
  if (!fila || fila.existe === false || fila.estado === "eliminado") {
    await liberarProducto(p.id, "Ya no existe en Retador");
    throw new ErrorApp("producto_no_encontrado", "Este producto ya no existe en Retador.");
  }
  const { data: locales } = await servicio.from("ProductVariant").select("sku,title,sellingPrice").eq("productId", p.id).eq("isActive", true);
  const { variantes: hoy } = prepararVariantes(cat.ficha, cat.proveedor, tarifas);
  const hoyPorSku = new Map(hoy.map((v) => [v.sku, v]));
  const { regla, propia, nombre } = await reglaDelUsuario(uid);
  const remotoPorSku = new Map((fila.variantes ?? []).filter((v) => typeof v.precio_venta_usd === "number").map((v) => [String(v.sku), v.precio_venta_usd]));
  const porPaisAuto = preciosPaisDe(previo, hoyPorSku, tarifas);
  const preciosPaisAuto = {};
  const lista = [];
  for (const l of locales ?? []) {
    const actual = remotoPorSku.get(l.sku) ?? Number(l.sellingPrice);
    const c = hoyPorSku.get(l.sku)?.coste;
    if (!c) continue;
    const d = decidirPrecioAuto({ precioActual: actual, coste: c, tarifas, regla, base: previo.precioBase === "producto" ? "producto" : "total", ultimoCambioMs: null, ahoraMs: Date.now(), forzar: true });
    const nuevo = d.tipo === "cambiar" ? d.nuevo : actual;
    const porPaisSku = porPaisAuto ? porPaisAuto.calcular(l.sku, nuevo) : null;
    if (porPaisSku && preciosPaisDistintos(porPaisAuto.previos.get(l.sku) ?? {}, porPaisSku)) preciosPaisAuto[l.sku] = porPaisSku;
    lista.push({ sku: l.sku, titulo: String(l.title ?? l.sku), precioActual: actual, precioNuevo: nuevo, minimo: d.minimo, ...porPaisSku ? { preciosPais: porPaisSku } : {} });
  }
  const cambian = lista.filter((x) => Math.abs(x.precioNuevo - x.precioActual) > 5e-3);
  if (cuerpo.confirmar !== true) {
    return { productId: p.id, vistaPrevia: true, regla: { markupPct: regla.markupPct, propia, nombre }, variantes: lista, cambian: cambian.length };
  }
  let remoto = fila;
  if (cambian.length || Object.keys(preciosPaisAuto).length) {
    const mapa = new Map(cambian.map((x) => [x.sku, { sku: x.sku, precio_venta_usd: x.precioNuevo }]));
    for (const [sku, pp] of Object.entries(preciosPaisAuto)) mapa.set(sku, { ...mapa.get(sku) ?? { sku }, precio_por_pais: pp });
    try {
      remoto = await conRetador(tienda, "actualizar", { ref, variantes: [...mapa.values()] });
    } catch (e) {
      await marcarProductoSiDesaparecio(p.id, e);
      throw e;
    }
    await aplicarRemotoALocal(p.id, remoto);
  }
  const precios = Object.fromEntries((remoto.variantes ?? fila.variantes ?? []).filter((v) => typeof v.precio_venta_usd === "number").map((v) => [String(v.sku), v.precio_venta_usd]));
  await fusionarRetador(p.id, { autoPrecio: { activo: true, desde: ahora(), ultimoCambio: cambian.length ? ahora() : null, precios }, precioEnRiesgo: null, ...Object.keys(preciosPaisAuto).length ? { preciosPais: { ...previo.preciosPais ?? {}, ...preciosPaisAuto } } : {} });
  await registrar(
    uid,
    tienda.id,
    p.id,
    "PRICE_UPDATE",
    "SUCCESS",
    cambian.length ? `Precio automático activado en «${p.title}»: ${cambian.map((x) => `«${x.titulo}» pasa de ${usdTexto(x.precioActual)} a ${usdTexto(x.precioNuevo)}`).join("; ")}. A partir de ahora el precio sigue tu regla (${regla.markupPct} % de margen) cuando cambie el coste del proveedor.` : `Precio automático activado en «${p.title}»: los precios ya coinciden con tu regla (${regla.markupPct} % de margen).`,
    { tipo: "PRECIO_AUTO_ACTIVADO", regla, cambios: cambian }
  );
  return { productId: p.id, activo: true, cambiados: cambian.length, variantes: lista };
}
function resumenEnvio(e) {
  const envio = e.envio;
  const op = e.resenas_proveedor;
  return {
    ...e.estado ? { estado: e.estado } : {},
    ...e.variantes ? { variantes: e.variantes } : {},
    ...envio ? { envio: { paises: envio.destinos.length, cotizado_en: envio.cotizado_en } } : {},
    ...op ? { opiniones: { media: op.media ?? null, total: op.total ?? null, textos: Array.isArray(op.muestra) ? op.muestra.length : 0 } } : {}
  };
}
async function accionPedidosSincronizar(uid, cuerpo) {
  const tienda = await tiendaPropia(uid, cuerpo.storeId);
  const desde = typeof tienda.settings?.pedidosDesde === "string" ? tienda.settings.pedidosDesde : void 0;
  let resp;
  try {
    resp = await conRetador(tienda, "pedidos", { ...desde ? { desde } : {}, limite: 50 });
  } catch (e) {
    if (e instanceof ErrorRetador && (e.codigo === "http_404" || e.codigo === "accion_desconocida")) {
      return { disponible: false, nuevos: 0, actualizados: 0, revision: 0, problemas: [], mensaje: "Retador todavía no ofrece los pedidos a DropshipPilot. Cuando lo active, aparecerán aquí solos." };
    }
    throw e;
  }
  const lista = Array.isArray(resp.pedidos) ? resp.pedidos : [];
  let nuevos = 0, actualizados = 0, revision = 0;
  const problemas = [];
  for (const crudo of lista) {
    const n = normalizarPedido(crudo);
    if (!n.ok) {
      revision += 1;
      problemas.push(n.motivo);
      continue;
    }
    const p = n.pedido;
    const { data: existente } = await servicio.from("Order").select("id,status").eq("storeId", tienda.id).eq("storeOrderId", p.pedidoId).maybeSingle();
    if (existente) {
      if (p.estadoCompra === "cancelado") {
        const efecto = efectoDeCancelacion(String(existente.status));
        if (efecto.estado) {
          await servicio.from("Order").update({ status: efecto.estado, updatedAt: ahora() }).eq("id", existente.id);
          actualizados += 1;
        } else if (efecto.aviso) {
          await servicio.from("Order").update({ errorMessage: efecto.aviso, updatedAt: ahora() }).eq("id", existente.id);
          actualizados += 1;
        }
      }
      continue;
    }
    if (p.estadoCompra === "cancelado") continue;
    const productosIds = [...new Set(p.lineas.map((l) => parsearRef(l.ref)).filter((r) => r && r.tiendaId === tienda.id).map((r) => r.productoId))];
    const { data: productos } = productosIds.length ? await servicio.from("Product").select("id,supplierId,title").eq("userId", uid).eq("storeId", tienda.id).in("id", productosIds) : { data: [] };
    const { data: variantes } = productosIds.length ? await servicio.from("ProductVariant").select("id,productId,sku,supplierVariantId,costPrice,title,imageUrl").in("productId", productosIds) : { data: [] };
    const productoPorId = new Map((productos ?? []).map((x) => [x.id, x]));
    const sinReconocer = [];
    const items = p.lineas.map((l) => {
      const ref = parsearRef(l.ref);
      const producto = ref && ref.tiendaId === tienda.id ? productoPorId.get(ref.productoId) : void 0;
      const variante = producto ? (variantes ?? []).find((v) => v.productId === producto.id && v.sku === l.sku) : void 0;
      if (!producto || !variante) sinReconocer.push(l.sku);
      return { linea: l, producto, variante };
    });
    const subtotal = redondear3(p.lineas.reduce((s, l) => s + l.precioVentaUsd * l.cantidad, 0));
    const costeConocido = items.every((i) => i.variante && Number.isFinite(Number(i.variante.costPrice)));
    const costeProveedor = costeConocido ? redondear3(items.reduce((s, i) => s + Number(i.variante.costPrice) * i.linea.cantidad, 0)) : 0;
    const orderId = crypto.randomUUID();
    const { error: eOrden } = await servicio.from("Order").insert({
      id: orderId,
      userId: uid,
      storeId: tienda.id,
      supplierId: items.find((i) => i.producto)?.producto.supplierId ?? null,
      storeOrderId: p.pedidoId,
      storeOrderNumber: p.numero,
      status: "PAID",
      fulfillmentStatus: "UNFULFILLED",
      customerName: p.entrega.nombre,
      customerPhone: p.entrega.telefono,
      shippingName: p.entrega.nombre,
      shippingAddress1: p.entrega.direccion1,
      shippingAddress2: p.entrega.direccion2,
      shippingCity: p.entrega.ciudad,
      shippingProvince: p.entrega.provincia,
      shippingCountry: p.entrega.pais,
      shippingZip: p.entrega.codigoPostal,
      currency: p.moneda,
      subtotal,
      shippingTotal: 0,
      taxTotal: 0,
      total: subtotal,
      supplierCost: costeProveedor,
      profitAmount: 0,
      notes: `Entrega: ${p.entrega.tipo === "centro_logistico" ? "centro logístico" : "directa al comprador"}${p.entrega.referencia ? ` · referencia ${p.entrega.referencia}` : ""}`,
      errorMessage: sinReconocer.length ? `Necesita revisión: ${sinReconocer.join(", ")} no corresponde a ningún producto publicado desde DropshipPilot. No se comprará hasta revisarlo.` : null,
      orderedAt: p.pagadoEn,
      updatedAt: ahora()
    });
    if (eOrden) {
      if (eOrden.code === "23505") continue;
      throw new ErrorApp("error_interno", "No se pudo guardar un pedido");
    }
    await servicio.from("OrderItem").insert(items.map((i) => ({
      orderId,
      productId: i.producto?.id ?? null,
      variantId: i.variante?.id ?? null,
      supplierVariantId: i.variante?.supplierVariantId ?? null,
      title: i.variante?.title ?? i.producto?.title ?? i.linea.sku,
      sku: i.linea.sku,
      quantity: i.linea.cantidad,
      unitPrice: i.linea.precioVentaUsd,
      unitCost: i.variante ? Number(i.variante.costPrice) || 0 : 0,
      totalPrice: redondear3(i.linea.precioVentaUsd * i.linea.cantidad),
      imageUrl: i.variante?.imageUrl ?? null
    })));
    nuevos += 1;
    if (sinReconocer.length) revision += 1;
  }
  if (typeof resp.siguiente_desde === "string" && resp.siguiente_desde) {
    await servicio.from("Store").update({ settings: { ...tienda.settings ?? {}, pedidosDesde: resp.siguiente_desde }, updatedAt: ahora() }).eq("id", tienda.id);
  }
  return { disponible: true, nuevos, actualizados, revision, problemas };
}
async function informarRetador(tienda, orden, estado, extra = {}) {
  return await conRetador(tienda, "pedido_estado", { pedido_id: orden.storeOrderId, estado, ...extra });
}
async function accionPedidoInformar(uid, cuerpo) {
  const { data: orden } = await servicio.from("Order").select("*").eq("id", String(cuerpo.orderId ?? "")).eq("userId", uid).maybeSingle();
  if (!orden) throw new ErrorApp("pedido_no_encontrado", "No se encontró ese pedido");
  const tienda = await tiendaPropia(uid, orden.storeId);
  const estado = cuerpo.estado;
  if (!["comprado", "enviado", "entregado", "error"].includes(estado)) throw new ErrorApp("datos_invalidos", "Estado no válido", { campo: "estado" });
  const extra = {};
  if (typeof cuerpo.proveedor === "string") extra.proveedor = cuerpo.proveedor;
  if (typeof orden.supplierOrderId === "string" && orden.supplierOrderId) extra.proveedor_pedido_id = orden.supplierOrderId;
  if (orden.trackingNumber) extra.seguimiento = { numero: orden.trackingNumber, empresa: orden.trackingCompany ?? null, url: orden.trackingUrl ?? null };
  if (typeof cuerpo.mensaje === "string") extra.mensaje = cuerpo.mensaje.slice(0, 300);
  await informarRetador(tienda, orden, estado, extra);
  return { orderId: orden.id, estado };
}
async function accionSimularPedido(uid, cuerpo) {
  const tienda = await tiendaPropia(uid, cuerpo.storeId);
  if (!tienda.settings?.simulada) throw new ErrorApp("solo_simulador", "Los pedidos de prueba solo existen con el Retador simulado.");
  const { data: yo } = await servicio.from("User").select("role").eq("id", uid).maybeSingle();
  if (yo?.role !== "ADMIN") throw new ErrorApp("solo_admin", "Solo el administrador puede crear pedidos de prueba.");
  const { data: producto } = await servicio.from("Product").select("id").eq("userId", uid).eq("storeId", tienda.id).not("storeProductId", "is", null).order("createdAt", { ascending: false }).limit(1).maybeSingle();
  if (!producto) throw new ErrorApp("sin_productos", "Publica primero un producto en el Retador simulado para poder probar un pedido.");
  const { data: variante } = await servicio.from("ProductVariant").select("sku").eq("productId", producto.id).order("position").limit(1).maybeSingle();
  await conRetador(tienda, "simular_pedido", { ref: `dsp:${tienda.id}:${producto.id}`, sku: variante?.sku, cantidad: Number.isInteger(cuerpo.cantidad) ? cuerpo.cantidad : 1 });
  return { creado: true };
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ ok: false, codigo: "metodo", error: "Usa POST" }, 405);
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const interna = jwt !== "" && jwt === Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  let uid;
  if (interna) uid = req.headers.get("x-usuario") ?? void 0;
  else uid = (await servicio.auth.getUser(jwt)).data?.user?.id;
  if (!uid) return responder({ ok: false, codigo: "sesion", error: "Sesión no válida" }, 401);
  let cuerpo = {};
  try {
    cuerpo = await req.json();
  } catch {
    return responder({ ok: false, codigo: "datos_invalidos", error: "El cuerpo no es JSON" });
  }
  const accion = String(cuerpo?.accion ?? "");
  try {
    const acciones = {
      conectar: accionConectar,
      vinculo_info: accionVinculoInfo,
      vincular_iniciar: accionVincularIniciar,
      vincular_canjear: accionVincularCanjear,
      vincular_entrada: accionVincularEntrada,
      vincular_confirmar: accionVincularConfirmar,
      vincular_cancelar: accionVincularCancelar,
      desconectar: accionDesconectar,
      config: accionConfig,
      preparar: accionPreparar,
      publicar: accionPublicar,
      actualizar: accionActualizar,
      retirar: accionRetirar,
      estado: accionEstado,
      sincronizar: accionSincronizar,
      precio_auto: accionPrecioAuto,
      eliminar: accionEliminar,
      pedidos_sincronizar: accionPedidosSincronizar,
      pedido_informar: accionPedidoInformar,
      simular_pedido: accionSimularPedido,
      finanzas: accionFinanzas
    };
    const f = acciones[accion];
    if (!f) return responder({ ok: false, codigo: "accion_desconocida", error: `Acción desconocida: ${accion}` });
    const resultado = await f(uid, cuerpo);
    return responder({ ok: true, ...resultado });
  } catch (e) {
    if (e instanceof ErrorApp) return responder({ ok: false, codigo: e.codigo, error: e.message, ...e.extra });
    if (e instanceof ErrorRetador) return responder({ ok: false, codigo: e.codigo, error: e.message, ...e.extra, origen: "retador" });
    console.error("retador-tienda", accion, e?.message);
    return responder({ ok: false, codigo: "error_interno", error: "Ocurrió un error inesperado. Inténtalo de nuevo; si sigue igual, avisa a soporte." });
  }
});
