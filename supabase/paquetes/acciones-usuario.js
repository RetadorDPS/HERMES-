// Paquete GENERADO con: node scripts/desplegar/empaquetar.mjs acciones-usuario (no editar a mano)
// supabase/functions/acciones-usuario/index.ts
import { createClient } from "jsr:@supabase/supabase-js@2";

// supabase/functions/_compartido/conector.ts
var esTexto = (x) => typeof x === "string" && x.trim().length > 0;
var esPositivoONulo = (x) => x === null || typeof x === "number" && Number.isFinite(x) && x >= 0;
var esHttps = (x) => typeof x === "string" && /^https:\/\//i.test(x);
function problemasResultado(r) {
  const p = [];
  const x = r;
  if (!x || typeof x !== "object") return ["no es un objeto"];
  if (!esTexto(x.externalId)) p.push("externalId vacío");
  if (!esTexto(x.titulo)) p.push("titulo vacío");
  if (!(x.imagen === null || esHttps(x.imagen))) p.push("imagen no es https ni null");
  if (!(x.precioUsd === null || typeof x.precioUsd === "number" && x.precioUsd > 0)) p.push("precioUsd debe ser > 0 o null");
  if (!esPositivoONulo(x.popularidad)) p.push("popularidad debe ser ≥ 0 o null");
  if (x.valoracion !== void 0 && !(x.valoracion === null || typeof x.valoracion === "number" && x.valoracion >= 0 && x.valoracion <= 5)) p.push("valoracion fuera de 0 a 5");
  if (!(x.categoria === null || typeof x.categoria === "string")) p.push("categoria debe ser texto o null");
  if (!esPositivoONulo(x.stock)) p.push("stock debe ser ≥ 0 o null");
  if (!esHttps(x.url)) p.push("url no es https");
  return p;
}
function problemasBusqueda(r) {
  const x = r;
  if (!x || typeof x !== "object") return ["no es un objeto"];
  if (typeof x.ok !== "boolean") return ["falta ok"];
  if (!x.ok) return esTexto(x.error) ? [] : ["ok:false sin error para personas"];
  if (!Array.isArray(x.resultados)) return ["resultados no es una lista"];
  const p = [];
  x.resultados.forEach((res, i) => problemasResultado(res).forEach((m) => p.push(`resultado ${i}: ${m}`)));
  const ids = x.resultados.map((r3) => String(r3?.externalId));
  if (new Set(ids).size !== ids.length) p.push("externalId repetido en la misma página");
  return p;
}

// supabase/functions/_compartido/retador-stock.ts
function precioDeOpcion(o) {
  if (typeof o?.precio === "number" && Number.isFinite(o.precio)) return o.precio;
  return o?.gratis === true ? 0 : null;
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

// supabase/functions/_compartido/cantidades.ts
var MAX_CANTIDAD = 99;
var r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
function existenciasDe(v, proveedor) {
  return stockPorOrigen(v, proveedor).total;
}
function envioCantidad(ficha, variante, cantidad, pais) {
  if (cantidad === 1) {
    const exacto = envioExactoDeVariante(ficha, variante)[pais] ?? [];
    if (!exacto.length) return null;
    return { opciones: exacto.flatMap((c) => c.opciones), actualizado: exacto.map((c) => c.actualizado).filter(Boolean).sort().pop() ?? null };
  }
  for (const [vid, porN] of Object.entries(ficha?.envio?.porCantidad ?? {})) {
    if (!cotizacionValePara(ficha, vid, variante)) continue;
    const porOrigen = porN?.[String(cantidad)] ?? {};
    const opciones = [];
    let actualizado = null;
    for (const [origen, destinos] of Object.entries(porOrigen)) {
      const q = destinos?.[pais];
      if (!q || q.error || !Array.isArray(q.opciones)) continue;
      opciones.push(...q.opciones.map((o) => ({ ...o, origen: o?.origen ?? origen })));
      if (!actualizado || String(q.actualizado) > actualizado) actualizado = q.actualizado ?? null;
    }
    if (opciones.length) return { opciones, actualizado };
  }
  return null;
}
function calcularCantidad(ficha, idVariante, cantidadPedida, pais, proveedor) {
  const v = varianteDe(ficha, idVariante);
  const cantidad = Math.max(1, Math.min(Math.floor(Number(cantidadPedida)) || 1, MAX_CANTIDAD));
  const base = {
    cantidad,
    variante: { vid: v?.vid ?? null, sku: v?.sku ?? null, nombre: String(v?.nombreCompleto ?? v?.nombre ?? "") },
    maximo: null,
    limiteProveedor: null,
    existencias: null,
    sePuede: false,
    motivo: null,
    costeUnidadUsd: null,
    costeProductoUsd: null,
    precioVolumenAnunciado: null,
    envio: null,
    totalUsd: null
  };
  if (!v) return { ...base, motivo: "Esa variante no está en la ficha." };
  const limite = typeof v.limiteCompra === "number" && v.limiteCompra >= 1 ? v.limiteCompra : null;
  const existencias = existenciasDe(v, proveedor);
  const topes = [limite, existencias].filter((x) => typeof x === "number");
  const maximo = topes.length ? Math.min(...topes) : null;
  const precio = typeof v.precio === "number" && v.precio > 0 ? v.precio : null;
  const tramo = Array.isArray(v.preciosVolumen) ? [...v.preciosVolumen].filter((t) => cantidad >= t.desde).sort((a, b) => b.desde - a.desde)[0] ?? null : null;
  const envio = envioCantidad(ficha, v, cantidad, pais);
  const metodos = envio ? opcionesQueCompensan(envio.opciones, proveedor) : [];
  const costeProducto = precio !== null ? r2(precio * cantidad) : null;
  let motivo = null;
  if (precio === null) motivo = "El proveedor no informa el precio de esta variante.";
  else if (existencias === 0) motivo = "El proveedor no tiene existencias de esta variante.";
  else if (limite !== null && cantidad > limite) motivo = `El proveedor solo permite ${limite} ${limite === 1 ? "unidad" : "unidades"} de esta variante por pedido (si se piden más, rechaza el pedido).`;
  else if (existencias !== null && cantidad > existencias) motivo = `El proveedor solo tiene ${existencias} ${existencias === 1 ? "unidad" : "unidades"} de esta variante.`;
  else if (!envio) motivo = null;
  else if (!metodos.length) motivo = "El proveedor no envía esa cantidad a ese país.";
  const sePuede = motivo === null && Boolean(envio) && metodos.length > 0;
  return {
    ...base,
    maximo,
    limiteProveedor: limite,
    existencias,
    sePuede,
    motivo,
    costeUnidadUsd: precio,
    costeProductoUsd: costeProducto,
    precioVolumenAnunciado: tramo ? { desde: tramo.desde, precio: tramo.precio } : null,
    envio: envio ? { pais, metodos, cotizadoEn: envio.actualizado } : null,
    totalUsd: costeProducto !== null && metodos.length ? r2(costeProducto + metodos[0].precio_usd) : null
  };
}

// supabase/functions/acciones-usuario/index.ts
var CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
var responder = (cuerpo, estado = 200) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, "Content-Type": "application/json" } });
var servicio = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
var FUNCION_DE_PROVEEDOR = { CJ_DROPSHIPPING: "cj-catalogo", ALIEXPRESS: "ali-catalogo" };
var FICHA_VIGENTE_MS = 14 * 24 * 36e5;
var COTIZACION_VIGENTE_MS = 7 * 24 * 36e5;
var MAX_PAISES = 12;
var TURNO_SEGUNDOS = 120;
var NOMBRE_ACCION = { FICHA: "completar fichas", COTIZACION_ENVIO: "cotizar envíos", BUSQUEDA: "buscar en los proveedores", PAGINA: "ver páginas nuevas de resultados", IMPORTACION: "añadir productos" };
var CACHE_BUSQUEDA_MS = 24 * 36e5;
var PAGINAS_BUSQUEDA = 15;
var CAPACIDAD_SIN_LIMITE = { productosPorTanda: 20, paginasPorBusqueda: PAGINAS_BUSQUEDA };
async function capacidadDe(plan, sinLimite, uid) {
  if (sinLimite) return CAPACIDAD_SIN_LIMITE;
  if (uid) {
    const v = await servicio.rpc("capacidad_de_usuario", { p_user: uid });
    const c = v.error ? null : v.data;
    if (c && typeof c.paginasPorBusqueda === "number") {
      return {
        productosPorTanda: Math.min(Number(c.productosPorTanda ?? 5), CAPACIDAD_SIN_LIMITE.productosPorTanda),
        paginasPorBusqueda: Math.min(Number(c.paginasPorBusqueda), PAGINAS_BUSQUEDA),
        version: String(c.version ?? "legado"),
        plan: typeof c.plan === "string" ? c.plan : void 0,
        activos: typeof c.activos === "number" ? c.activos : null,
        vigilados: typeof c.vigilados === "number" ? c.vigilados : null
      };
    }
  }
  const { data } = await servicio.from("PlanCapacidad").select("productosPorTanda,paginasPorBusqueda").eq("plan", plan).maybeSingle();
  return {
    productosPorTanda: Math.min(Number(data?.productosPorTanda ?? 5), CAPACIDAD_SIN_LIMITE.productosPorTanda),
    paginasPorBusqueda: Math.min(Number(data?.paginasPorBusqueda ?? 3), PAGINAS_BUSQUEDA)
  };
}
async function consumirPagina(uid, pagina) {
  const r = await servicio.rpc("consumir_pagina", { p_user: uid, p_pagina: pagina });
  if (!r.error) return { error: false, datos: r.data, tipo: r.data?.tipo ?? null };
  const noExiste = r.error.code === "PGRST202" || r.error.code === "42883";
  if (!noExiste) return { error: true, datos: null, tipo: null };
  if (pagina !== 1) return { error: false, datos: { permitido: true, sinGasto: true }, tipo: null };
  const c = await servicio.rpc("consumir_cuota", { p_user: uid, p_tipo: "BUSQUEDA", p_cantidad: 1 });
  return { error: Boolean(c.error), datos: c.data, tipo: "BUSQUEDA" };
}
var normalizarBusqueda = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().slice(0, 80);
function mensajeDeCuota(tipo, c) {
  const que = NOMBRE_ACCION[tipo] ?? "esta acción";
  if (c?.motivo === "dia") return `Has llegado al límite de hoy para ${que} (${c.usadoDia} de ${c.limiteDia}). Mañana se renueva; si necesitas más, sube de plan.`;
  if (c?.motivo === "ventana") {
    return c.ventana === "TOTAL" ? `Has gastado todo lo que incluye tu prueba para ${que} (${c.usadoVentana} de ${c.limiteVentana}). Sube de plan para seguir.` : `Has llegado al límite de este mes para ${que} (${c.usadoVentana} de ${c.limiteVentana}). Se renueva el mes que viene; si necesitas más, sube de plan.`;
  }
  return "No se pudo comprobar tu límite. Inténtalo de nuevo en un momento.";
}
function paisesCotizadosVigentes(ficha) {
  const vistos = /* @__PURE__ */ new Set();
  const porOrigen = ficha?.envio?.porOrigen ?? {};
  for (const origen of Object.values(porOrigen)) {
    for (const [pais, q] of Object.entries(origen ?? {})) {
      const t = Date.parse(String(q?.actualizado ?? ""));
      if (Number.isFinite(t) && Date.now() - t < COTIZACION_VIGENTE_MS) vistos.add(pais.toUpperCase());
    }
  }
  for (const [pais, q] of Object.entries(ficha?.envio?.sinServicio ?? {})) {
    const t = Date.parse(String(q?.actualizado ?? ""));
    if (Number.isFinite(t) && Date.now() - t < COTIZACION_VIGENTE_MS) vistos.add(pais.toUpperCase());
  }
  return vistos;
}
var MENSAJE_DE_CLAVES = /api.?key|clave|token|unauthori|expired|invalid|secret|appkey|signature|permission|forbidden/i;
var MENSAJE_GENERICO = "El proveedor no está disponible ahora mismo. Inténtalo más tarde.";
function respuestaPublica(r, esAdmin) {
  const limpio = (t) => esAdmin || !MENSAJE_DE_CLAVES.test(String(t ?? "")) ? String(t ?? "") : MENSAJE_GENERICO;
  const salida = { ok: Boolean(r?.ok) };
  if (typeof r?.mensaje === "string") salida.mensaje = limpio(r.mensaje);
  if (typeof r?.error === "string") salida.error = limpio(r.error);
  if (Array.isArray(r?.avisos)) salida.avisos = r.avisos.slice(0, 5).map(limpio);
  if (Array.isArray(r?.informe)) {
    salida.informe = r.informe.slice(0, 5).map((i) => ({ id: i?.id, ok: i?.ok !== false, ...i?.error ? { error: limpio(i.error) } : {}, ...Array.isArray(i?.avisos) ? { avisos: i.avisos.slice(0, 3).map(limpio) } : {} }));
  }
  if (r?.devuelto) salida.devuelto = true;
  return salida;
}
function llamarProveedorCon(origen, provider, cuerpo) {
  return llamarProveedor(provider, { ...cuerpo, origen });
}
async function llamarProveedor(provider, cuerpo) {
  const funcion = FUNCION_DE_PROVEEDOR[provider];
  if (!funcion) return { ok: false, error: "Ese producto no es de un proveedor admitido" };
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/${funcion}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}` },
    body: JSON.stringify({ origen: "usuario", ...cuerpo }),
    signal: AbortSignal.timeout(14e4)
  });
  return await r.json().catch(() => ({ ok: false, error: "El proveedor no respondió con datos válidos" }));
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ ok: false, error: "Usa POST" }, 405);
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const interna = jwt !== "" && jwt === Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const uid = interna ? req.headers.get("x-usuario") ?? void 0 : (await servicio.auth.getUser(jwt)).data?.user?.id;
  const origenLlamada = interna && req.headers.get("x-origen") === "asistente" ? "asistente" : "usuario";
  if (!uid) return responder({ ok: false, codigo: "sesion", error: "Sesión no válida" }, 401);
  const cuerpo = await req.json().catch(() => ({}));
  const accion = String(cuerpo?.accion ?? "");
  const { data: yo } = await servicio.from("User").select("role,plan").eq("id", uid).maybeSingle();
  if (!yo) return responder({ ok: false, codigo: "sesion", error: "No se encontró tu cuenta" }, 401);
  const esAdmin = yo.role === "ADMIN";
  const { data: marcaSinLimite } = await servicio.from("UsuarioSinLimite").select("userId").eq("userId", uid).maybeSingle();
  const sinLimite = esAdmin || Boolean(marcaSinLimite);
  if (accion === "uso") {
    const cap = await capacidadDe(yo.plan, sinLimite, uid);
    const { data: limites } = cap.version && cap.version !== "legado" ? await servicio.from("PlanOferta").select("tipo,ventana,limiteVentana,limiteDia").eq("version", cap.version).eq("plan", cap.plan ?? yo.plan) : await servicio.from("PlanLimite").select("tipo,ventana,limiteVentana,limiteDia").eq("plan", yo.plan);
    const ahora = /* @__PURE__ */ new Date();
    const mes = `M:${ahora.toISOString().slice(0, 7)}`;
    const dia = `D:${ahora.toISOString().slice(0, 10)}`;
    const { data: usos } = await servicio.from("UsoCuota").select("tipo,clave,usado").eq("userId", uid).in("clave", ["T", mes, dia]);
    const detalle = {};
    for (const l of limites ?? []) {
      const claveVentana = l.ventana === "TOTAL" ? "T" : mes;
      const usadoVentana = (usos ?? []).find((u) => u.tipo === l.tipo && u.clave === claveVentana)?.usado ?? 0;
      const usadoDia = (usos ?? []).find((u) => u.tipo === l.tipo && u.clave === dia)?.usado ?? 0;
      detalle[l.tipo] = { ventana: l.ventana, limiteVentana: l.limiteVentana, usadoVentana, limiteDia: l.limiteDia, usadoDia, restanteVentana: Math.max(0, l.limiteVentana - usadoVentana), restanteDia: Math.max(0, l.limiteDia - usadoDia) };
    }
    if (detalle.PAGINA && !detalle.BUSQUEDA) detalle.BUSQUEDA = detalle.PAGINA;
    return responder({ ok: true, plan: cap.plan ?? yo.plan, version: cap.version ?? "legado", ilimitado: sinLimite, limites: detalle, capacidad: cap });
  }
  if (accion === "consumo_admin") {
    if (!esAdmin) return responder({ ok: false, codigo: "permiso", error: "Solo el administrador puede ver el consumo de la plataforma" }, 403);
    const hoy = /* @__PURE__ */ new Date();
    const hace = (d) => new Date(hoy.getTime() - d * 864e5).toISOString().slice(0, 10);
    const [prov, reg, cuenta, usuarios, sinLim, usos, publicados, vigilados, avisos] = await Promise.all([
      servicio.from("UsoProveedorDia").select("proveedor,dia,llamadas,rechazos,tope").gte("dia", hace(30)).order("dia"),
      servicio.from("LlamadaProveedorDia").select("proveedor,origen,endpoint,resultado,llamadas,puntos").gte("dia", hace(7)),
      servicio.from("CuentaProveedorEstado").select("proveedor,total_dia,usados_hoy,visto_en").eq("proveedor", "CJ_DROPSHIPPING").maybeSingle(),
      servicio.from("User").select("plan,planVersion").limit(1e4).then((r) => r.error ? servicio.from("User").select("plan").limit(1e4) : r),
      servicio.from("UsuarioSinLimite").select("userId", { count: "exact", head: true }),
      servicio.from("UsoCuota").select("tipo,usado").eq("clave", `M:${hoy.toISOString().slice(0, 7)}`).limit(5e4),
      servicio.from("Product").select("id", { count: "exact", head: true }).not("storeProductId", "is", null),
      servicio.from("Product").select("id", { count: "exact", head: true }).eq("isMonitored", true).in("status", ["ACTIVE", "OUT_OF_STOCK", "PAUSED"]),
      servicio.from("AvisoRetador").select("tipo,error,procesadoEn").gte("recibidoEn", new Date(hoy.getTime() - 30 * 864e5).toISOString()).limit(1e4)
    ]);
    const contar = (filas, clave, suma = () => 1) => {
      const m = /* @__PURE__ */ new Map();
      for (const f of filas) m.set(clave(f), (m.get(clave(f)) ?? 0) + suma(f));
      return m;
    };
    const registro = reg.error ? null : (() => {
      const m = /* @__PURE__ */ new Map();
      for (const f of reg.data ?? []) {
        const k = `${f.proveedor}|${f.origen}|${f.endpoint}`;
        const x = m.get(k) ?? { proveedor: f.proveedor, origen: f.origen, endpoint: f.endpoint, llamadas: 0, puntos: f.puntos === null ? null : 0, errores: 0 };
        x.llamadas += Number(f.llamadas ?? 0);
        if (x.puntos !== null) x.puntos += Number(f.puntos ?? 0);
        if (f.resultado !== "ok") x.errores += Number(f.llamadas ?? 0);
        m.set(k, x);
      }
      return [...m.values()].sort((a, b) => b.llamadas - a.llamadas).slice(0, 40);
    })();
    const porPlan = contar(usuarios.data ?? [], (u) => `${u.plan}|${u.planVersion ?? "legado"}`);
    const porAviso = /* @__PURE__ */ new Map();
    for (const a of avisos.data ?? []) {
      const x = porAviso.get(a.tipo) ?? { tipo: a.tipo, total: 0, conError: 0, sinProcesar: 0 };
      x.total += 1;
      if (a.error) x.conError += 1;
      if (!a.procesadoEn) x.sinProcesar += 1;
      porAviso.set(a.tipo, x);
    }
    const c = cuenta.error ? null : cuenta.data;
    return responder({
      ok: true,
      generadoEn: hoy.toISOString(),
      proveedores: prov.data ?? [],
      registro,
      cuentaCj: c ? { usadosHoy: c.usados_hoy, totalDia: c.total_dia, vistoEn: c.visto_en } : null,
      cuentasPorPlan: [...porPlan.entries()].map(([k, cuentas]) => ({ plan: k.split("|")[0], version: k.split("|")[1], cuentas })),
      sinLimite: sinLim.count ?? 0,
      usoMes: [...contar(usos.data ?? [], (u) => u.tipo, (u) => Number(u.usado ?? 0)).entries()].map(([tipo2, usado]) => ({ tipo: tipo2, usado })),
      productos: { publicados: publicados.count ?? 0, vigilados: vigilados.count ?? 0 },
      avisos: [...porAviso.values()]
    });
  }
  if (accion === "elegir_plan") {
    if (String(cuerpo?.plan ?? "") !== "TRIAL") return responder({ ok: false, codigo: "plan_no_disponible", error: "Ese plan se contrata en Retador y se aplica aquí al vincular tu cuenta. Elige el plan Gratis para entrar ahora." });
    await servicio.from("User").update({ planElegidoEn: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", uid).is("planElegidoEn", null);
    return responder({ ok: true, plan: yo.plan });
  }
  if (accion === "buscar_proveedor") {
    const proveedor = String(cuerpo?.proveedor ?? "");
    if (!FUNCION_DE_PROVEEDOR[proveedor]) return responder({ ok: false, codigo: "datos_invalidos", error: "Elige CJ o AliExpress" });
    const palabra = String(cuerpo?.palabra ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (palabra.length < 2) return responder({ ok: false, codigo: "datos_invalidos", error: "Escribe al menos 2 letras para buscar" });
    const paginasMax = (await capacidadDe(yo.plan, sinLimite, uid)).paginasPorBusqueda;
    const pagina = Math.max(1, Math.floor(Number(cuerpo?.pagina ?? 1)) || 1);
    if (pagina > paginasMax) return responder({ ok: false, codigo: "cuota", error: `Tu plan muestra hasta ${paginasMax} páginas por búsqueda. Prueba con otras palabras o sube de plan para ver más resultados.` });
    const orden = ["ventas", "precio_mayor", "precio_menor"].includes(String(cuerpo?.orden)) ? String(cuerpo.orden) : "relevancia";
    const clave = `${normalizarBusqueda(palabra)}|${pagina}${orden === "relevancia" ? "" : `|${orden}`}`;
    const marcar = async (r) => {
      const lista = Array.isArray(r?.resultados) ? r.resultados : [];
      const ids = lista.map((x) => String(x.externalId)).filter(Boolean);
      const { data: ya } = ids.length ? await servicio.from("CatalogItem").select("id,externalId").eq("provider", proveedor).in("externalId", ids) : { data: [] };
      const mapa = new Map((ya ?? []).map((x) => [String(x.externalId), String(x.id)]));
      return lista.map((x) => ({ ...x, itemId: mapa.get(String(x.externalId)) ?? null }));
    };
    const hayMasDe = (r) => {
      const n = Array.isArray(r?.resultados) ? r.resultados.length : 0;
      const total = Number(r?.total);
      if (pagina >= paginasMax) return false;
      return Boolean(r?.hayMas) || n > 0 && Number.isFinite(total) && total > pagina * n;
    };
    const publica = async (r, extra) => responder({ ok: true, proveedor, buscado: r?.buscado ?? palabra, pagina, orden, ordenAplicado: r?.ordenAplicado !== false, total: r?.total ?? null, hayMas: hayMasDe(r), resultados: await marcar(r), ...extra });
    const { data: guardada } = await servicio.from("BusquedaProveedor").select("respuesta,creadoEn").eq("proveedor", proveedor).eq("clave", clave).maybeSingle();
    if (guardada && Date.now() - Date.parse(String(guardada.creadoEn)) < CACHE_BUSQUEDA_MS) return await publica(guardada.respuesta, { gastado: 0, desdeCache: true });
    const turno2 = await servicio.rpc("tomar_turno_proveedor", { p_proveedor: proveedor, p_segundos: 60 });
    if (turno2.error || turno2.data !== true) return responder({ ok: false, codigo: "ocupado", error: "Hay otra consulta a ese proveedor en curso. Espera unos segundos y vuelve a intentarlo (no se ha gastado nada de tu cupo)." });
    let gastado = false;
    let tipoGastado = "BUSQUEDA";
    try {
      if (!sinLimite) {
        const c = await consumirPagina(uid, pagina);
        if (c.error) return responder({ ok: false, codigo: "cuota", error: "No se pudo comprobar tu límite. Inténtalo de nuevo en un momento." });
        if (!c.datos?.permitido) {
          if (c.datos?.motivo === "paginas") return responder({ ok: false, codigo: "cuota", error: `Tu plan muestra hasta ${c.datos.paginasPorBusqueda} páginas por búsqueda. Prueba con otras palabras o sube de plan para ver más resultados.`, cuota: c.datos });
          return responder({ ok: false, codigo: "cuota", error: mensajeDeCuota(c.tipo ?? "BUSQUEDA", c.datos), cuota: c.datos });
        }
        if (c.tipo && !c.datos?.sinGasto) {
          gastado = true;
          tipoGastado = c.tipo;
        }
      }
      const r = await llamarProveedorCon(origenLlamada, proveedor, { accion: "buscar", palabra, pagina, tamano: 24, orden });
      const llamadasReales = Number(r?.llamadasACj ?? r?.llamadasAAliExpress ?? 0);
      if (llamadasReales > 0) await servicio.rpc("sumar_llamadas_proveedor", { p_proveedor: proveedor, p_llamadas: llamadasReales, p_rechazos: r?.ok ? 0 : 1 });
      if (!r?.ok) {
        if (gastado) await servicio.rpc("devolver_cuota", { p_user: uid, p_tipo: tipoGastado, p_cantidad: 1 });
        gastado = false;
        return responder({ ...respuestaPublica(r, esAdmin), ok: false, codigo: "proveedor", devuelto: true, ...esAdmin && r?.forma ? { forma: r.forma } : {} });
      }
      const fueraDeContrato = problemasBusqueda(r);
      if (fueraDeContrato.length) console.warn(`contrato_conector ${proveedor} buscar: ${fueraDeContrato.length} problemas`, fueraDeContrato.slice(0, 5));
      const guardar = { buscado: r.buscado ?? palabra, total: r.total ?? null, hayMas: Boolean(r.hayMas), ordenAplicado: orden === "relevancia" || r.ordenAplicado !== false, resultados: Array.isArray(r.resultados) ? r.resultados : [] };
      await servicio.from("BusquedaProveedor").upsert({ proveedor, clave, respuesta: guardar, creadoEn: (/* @__PURE__ */ new Date()).toISOString() }, { onConflict: "proveedor,clave" });
      await servicio.from("BusquedaProveedor").delete().lt("creadoEn", new Date(Date.now() - 2 * 864e5).toISOString());
      return await publica(guardar, { gastado: gastado ? 1 : 0, desdeCache: false, ...esAdmin && !guardar.resultados.length && r?.forma ? { forma: r.forma } : {} });
    } catch (e) {
      if (gastado) await servicio.rpc("devolver_cuota", { p_user: uid, p_tipo: tipoGastado, p_cantidad: 1 });
      console.error("acciones-usuario", accion, e?.message);
      return responder({ ok: false, codigo: "error_interno", error: "El proveedor no respondió a tiempo. No se ha gastado nada de tu cupo; inténtalo de nuevo más tarde." });
    } finally {
      await servicio.rpc("soltar_turno_proveedor", { p_proveedor: proveedor });
    }
  }
  if (accion === "buscar_proveedor_foto") {
    const proveedor = "ALIEXPRESS";
    const imagen = String(cuerpo?.imagen ?? "").replace(/^data:image\/[a-z+]+;base64,/i, "");
    if (imagen.length < 1e3 || imagen.length > 14e4 || !/^[A-Za-z0-9+/=]+$/.test(imagen)) {
      return responder({ ok: false, codigo: "datos_invalidos", error: "La foto no se pudo leer o es demasiado grande. Prueba con otra." });
    }
    const huella = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(imagen)))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const clave = `foto:${huella}`;
    const claveFoto = (url) => String(url ?? "").match(/\/kf\/([A-Za-z0-9_-]{10,})\./)?.[1] ?? null;
    const marcar = async (r) => {
      const lista = Array.isArray(r?.resultados) ? r.resultados : [];
      const ids = lista.map((x) => String(x.externalId)).filter(Boolean);
      const { data: porId } = ids.length ? await servicio.from("CatalogItem").select("id,externalId").eq("provider", proveedor).in("externalId", ids) : { data: [] };
      const mapaId = new Map((porId ?? []).map((x) => [String(x.externalId), String(x.id)]));
      const claves = [...new Set(lista.map((x) => claveFoto(x.imagen)).filter(Boolean))];
      const candidatas = claves.flatMap((k) => ["jpg", "png", "webp", "jpeg"].map((ext) => `https://ae01.alicdn.com/kf/${k}.${ext}`));
      const { data: porFoto } = candidatas.length ? await servicio.from("CatalogItem").select("id,images").eq("provider", proveedor).overlaps("images", candidatas) : { data: [] };
      const mapaFoto = /* @__PURE__ */ new Map();
      for (const it of porFoto ?? []) {
        const k = claveFoto(it.images?.[0]);
        if (k && !mapaFoto.has(k)) mapaFoto.set(k, String(it.id));
      }
      return lista.map((x) => ({ ...x, itemId: mapaId.get(String(x.externalId)) ?? mapaFoto.get(claveFoto(x.imagen) ?? "") ?? null }));
    };
    const publica = async (r, extra) => responder({ ok: true, proveedor, buscado: "foto", pagina: 1, orden: "relevancia", ordenAplicado: true, total: r?.total ?? null, hayMas: false, resultados: await marcar(r), ...extra });
    const { data: guardada } = await servicio.from("BusquedaProveedor").select("respuesta,creadoEn").eq("proveedor", proveedor).eq("clave", clave).maybeSingle();
    if (guardada && Date.now() - Date.parse(String(guardada.creadoEn)) < CACHE_BUSQUEDA_MS) return await publica(guardada.respuesta, { gastado: 0, desdeCache: true });
    const turno2 = await servicio.rpc("tomar_turno_proveedor", { p_proveedor: proveedor, p_segundos: 60 });
    if (turno2.error || turno2.data !== true) return responder({ ok: false, codigo: "ocupado", error: "Hay otra consulta a AliExpress en curso. Espera unos segundos y vuelve a intentarlo (no se ha gastado nada de tu cupo)." });
    let gastado = false;
    let tipoGastado = "BUSQUEDA";
    try {
      if (!sinLimite) {
        const c = await consumirPagina(uid, 1);
        if (c.error) return responder({ ok: false, codigo: "cuota", error: "No se pudo comprobar tu límite. Inténtalo de nuevo en un momento." });
        if (!c.datos?.permitido) return responder({ ok: false, codigo: "cuota", error: mensajeDeCuota(c.tipo ?? "BUSQUEDA", c.datos), cuota: c.datos });
        gastado = true;
        tipoGastado = c.tipo ?? "BUSQUEDA";
      }
      const r = await llamarProveedorCon(origenLlamada, proveedor, { accion: "buscar_foto", imagen });
      const llamadasReales = Number(r?.llamadasAAliExpress ?? 0);
      if (llamadasReales > 0) await servicio.rpc("sumar_llamadas_proveedor", { p_proveedor: proveedor, p_llamadas: llamadasReales, p_rechazos: r?.ok ? 0 : 1 });
      if (!r?.ok) {
        if (gastado) await servicio.rpc("devolver_cuota", { p_user: uid, p_tipo: tipoGastado, p_cantidad: 1 });
        gastado = false;
        return responder({ ...respuestaPublica(r, esAdmin), ok: false, codigo: "proveedor", devuelto: true });
      }
      const fueraDeContrato = problemasBusqueda(r);
      if (fueraDeContrato.length) console.warn(`contrato_conector ${proveedor} buscar_foto: ${fueraDeContrato.length} problemas`, fueraDeContrato.slice(0, 5));
      const guardar = { buscado: "foto", total: r.total ?? null, hayMas: false, ordenAplicado: true, resultados: Array.isArray(r.resultados) ? r.resultados : [] };
      await servicio.from("BusquedaProveedor").upsert({ proveedor, clave, respuesta: guardar, creadoEn: (/* @__PURE__ */ new Date()).toISOString() }, { onConflict: "proveedor,clave" });
      return await publica(guardar, { gastado: gastado ? 1 : 0, desdeCache: false });
    } catch (e) {
      if (gastado) await servicio.rpc("devolver_cuota", { p_user: uid, p_tipo: tipoGastado, p_cantidad: 1 });
      console.error("acciones-usuario", accion, e?.message);
      return responder({ ok: false, codigo: "error_interno", error: "AliExpress no respondió a tiempo. No se ha gastado nada de tu cupo; inténtalo de nuevo más tarde." });
    } finally {
      await servicio.rpc("soltar_turno_proveedor", { p_proveedor: proveedor });
    }
  }
  if (accion === "calcular_cantidad") {
    const itemIdC = String(cuerpo?.itemId ?? "");
    const { data: itemC } = await servicio.from("CatalogItem").select("id,provider").eq("id", itemIdC).maybeSingle();
    if (!itemC) return responder({ ok: false, codigo: "producto_no_encontrado", error: "Ese producto ya no está en el catálogo" });
    const provC = itemC.provider === "CJ_DROPSHIPPING" ? "cj" : "aliexpress";
    const cantidad2 = Math.floor(Number(cuerpo?.cantidad));
    if (!Number.isFinite(cantidad2) || cantidad2 < 1 || cantidad2 > MAX_CANTIDAD) return responder({ ok: false, codigo: "datos_invalidos", error: `Indica una cantidad entre 1 y ${MAX_CANTIDAD}` });
    const paisPedido = String(cuerpo?.pais ?? "US").toUpperCase().slice(0, 2);
    const paisC = paisPedido === "CU" ? "US" : paisPedido;
    if (!/^[A-Z]{2}$/.test(paisC)) return responder({ ok: false, codigo: "datos_invalidos", error: "Indica el país (código de 2 letras)" });
    const leerFicha = async () => (await servicio.from("CatalogItemDetail").select("ficha").eq("itemId", itemIdC).maybeSingle()).data?.ficha ?? null;
    let fichaC = await leerFicha();
    if (!Array.isArray(fichaC?.variantes) || !fichaC.variantes.length) return responder({ ok: false, codigo: "ficha_incompleta", error: "Primero hay que completar la ficha de este producto." });
    let calc = calcularCantidad(fichaC, cuerpo?.variante, cantidad2, paisC, provC);
    if (!calc.variante.vid) return responder({ ok: false, codigo: "datos_invalidos", error: calc.motivo ?? "Esa variante no está en la ficha." });
    const fresco = (() => {
      const e = envioCantidad(fichaC, fichaC.variantes.find((x) => String(x?.vid) === calc.variante.vid), cantidad2, paisC);
      return Boolean(e && e.actualizado && Date.now() - Date.parse(e.actualizado) < 24 * 36e5);
    })();
    let gastado = 0;
    if (!calc.motivo && !fresco) {
      const turnoC = await servicio.rpc("tomar_turno_proveedor", { p_proveedor: itemC.provider, p_segundos: TURNO_SEGUNDOS });
      if (turnoC.error || turnoC.data !== true) return responder({ ok: false, codigo: "ocupado", error: "Hay otra consulta al proveedor en curso. Espera unos segundos y vuelve a intentarlo (no se ha gastado nada de tu cupo)." });
      try {
        if (!sinLimite) {
          const c = await servicio.rpc("consumir_cuota", { p_user: uid, p_tipo: "COTIZACION_ENVIO", p_cantidad: 1 });
          if (c.error) return responder({ ok: false, codigo: "cuota", error: "No se pudo comprobar tu límite. Inténtalo de nuevo en un momento." });
          if (!c.data?.permitido) return responder({ ok: false, codigo: "cuota", error: mensajeDeCuota("COTIZACION_ENVIO", c.data), cuota: c.data });
          gastado = 1;
        }
        const r = await llamarProveedorCon(origenLlamada, itemC.provider, { accion: "envio_variantes", id: itemIdC, vids: [calc.variante.vid], paises: [paisC], cantidad: cantidad2 });
        const llamadasReales = Number(r?.llamadasACj ?? r?.llamadasAAliExpress ?? 0);
        if (llamadasReales > 0) await servicio.rpc("sumar_llamadas_proveedor", { p_proveedor: itemC.provider, p_llamadas: llamadasReales, p_rechazos: 0 });
        fichaC = await leerFicha();
        calc = calcularCantidad(fichaC, calc.variante.vid, cantidad2, paisC, provC);
        if ((!r?.ok || !calc.envio) && gastado) {
          await servicio.rpc("devolver_cuota", { p_user: uid, p_tipo: "COTIZACION_ENVIO", p_cantidad: 1 });
          gastado = 0;
          if (!r?.ok) return responder({ ...respuestaPublica(r, esAdmin), ok: false, gastado: 0, devuelto: true });
        }
      } finally {
        await servicio.rpc("soltar_turno_proveedor", { p_proveedor: itemC.provider });
      }
    }
    return responder({ ok: true, gastado, paisPedido, ...calc });
  }
  if (accion === "cotizar_envio_variantes") {
    const itemIdV = String(cuerpo?.itemId ?? "");
    const { data: itemV } = await servicio.from("CatalogItem").select("id,provider").eq("id", itemIdV).maybeSingle();
    if (!itemV) return responder({ ok: false, codigo: "producto_no_encontrado", error: "Ese producto ya no está en el catálogo" });
    const { data: detV } = await servicio.from("CatalogItemDetail").select("ficha").eq("itemId", itemIdV).maybeSingle();
    const fichaV = detV?.ficha;
    if (!Array.isArray(fichaV?.variantes) || !fichaV.variantes.length) return responder({ ok: false, codigo: "ficha_incompleta", error: "Primero hay que completar la ficha de este producto." });
    const paisesV = [...new Set((Array.isArray(cuerpo?.paises) ? cuerpo.paises : []).map((p) => String(p).toUpperCase().slice(0, 2)).map((p) => p === "CU" ? "US" : p))].filter((p) => /^[A-Z]{2}$/.test(p)).slice(0, MAX_PAISES);
    const idsV = [...new Set((Array.isArray(cuerpo?.variantes) ? cuerpo.variantes : []).map((v) => String(v)))].slice(0, 100);
    if (!paisesV.length || !idsV.length) return responder({ ok: false, codigo: "datos_invalidos", error: "Indica las variantes y al menos un país" });
    const esCj = itemV.provider === "CJ_DROPSHIPPING";
    const frescaV = (c) => c.actualizado !== null && Date.now() - Date.parse(c.actualizado) < 24 * 36e5;
    const faltan = (ficha) => {
      const pares = /* @__PURE__ */ new Map();
      for (const id of idsV) {
        const v = varianteDe(ficha, id);
        if (!v?.vid) continue;
        const origenes = esCj ? new Set([...stockPorOrigen(v, "cj").origenes].filter(([, n]) => n > 0).map(([o]) => o)) : null;
        if (origenes && !origenes.size) continue;
        const exacto = envioExactoDeVariante(ficha, v, origenes);
        for (const pais of paisesV) {
          if ((exacto[pais] ?? []).some(frescaV)) continue;
          const clave = `${grupoEnvio(v) ?? `vid:${v.vid}`}|${pais}`;
          if (!pares.has(clave)) pares.set(clave, { vid: String(v.vid), pais });
        }
      }
      return [...pares.values()];
    };
    const pendientes = faltan(fichaV);
    if (!pendientes.length) return responder({ ok: true, yaAlDia: true, gastado: 0, mensaje: "El envío exacto de esas variantes ya estaba cotizado. No se ha gastado nada de tu cupo" });
    const cantidadV = pendientes.length;
    const turnoV = await servicio.rpc("tomar_turno_proveedor", { p_proveedor: itemV.provider, p_segundos: TURNO_SEGUNDOS });
    if (turnoV.error || turnoV.data !== true) return responder({ ok: false, codigo: "ocupado", error: "Hay otra consulta al proveedor en curso. Espera unos segundos y vuelve a intentarlo (no se ha gastado nada de tu cupo)." });
    let gastadoV = false;
    try {
      if (!sinLimite) {
        const c = await servicio.rpc("consumir_cuota", { p_user: uid, p_tipo: "COTIZACION_ENVIO", p_cantidad: cantidadV });
        if (c.error) return responder({ ok: false, codigo: "cuota", error: "No se pudo comprobar tu límite. Inténtalo de nuevo en un momento." });
        if (!c.data?.permitido) return responder({ ok: false, codigo: "cuota", error: mensajeDeCuota("COTIZACION_ENVIO", c.data), cuota: c.data });
        gastadoV = true;
      }
      const respuesta = await llamarProveedorCon(origenLlamada, itemV.provider, {
        accion: "envio_variantes",
        id: itemIdV,
        vids: [...new Set(pendientes.map((p) => p.vid))],
        paises: [...new Set(pendientes.map((p) => p.pais))]
      });
      const llamadasReales = Number(respuesta?.llamadasACj ?? respuesta?.llamadasAAliExpress ?? 0);
      if (llamadasReales > 0) await servicio.rpc("sumar_llamadas_proveedor", { p_proveedor: itemV.provider, p_llamadas: llamadasReales, p_rechazos: 0 });
      const { data: despues } = await servicio.from("CatalogItemDetail").select("ficha").eq("itemId", itemIdV).maybeSingle();
      const contestadas = respuesta?.ok ? pendientes.filter(({ vid, pais }) => Object.values(despues?.ficha?.envio?.porVariante?.[vid] ?? {}).some((m) => m?.[pais])).length : 0;
      const sinCobrar = cantidadV - contestadas;
      if (gastadoV && sinCobrar > 0) await servicio.rpc("devolver_cuota", { p_user: uid, p_tipo: "COTIZACION_ENVIO", p_cantidad: sinCobrar });
      const quedan = faltan(despues?.ficha ?? fichaV).length;
      return responder({
        ...respuestaPublica(respuesta, esAdmin),
        gastado: gastadoV ? contestadas : 0,
        ...sinCobrar > 0 ? { devuelto: true } : {},
        sinEnvio: Array.isArray(respuesta?.sinEnvio) ? respuesta.sinEnvio.slice(0, 20) : [],
        quedanPorCotizar: quedan
      });
    } catch (e) {
      if (gastadoV) await servicio.rpc("devolver_cuota", { p_user: uid, p_tipo: "COTIZACION_ENVIO", p_cantidad: cantidadV });
      console.error("acciones-usuario", accion, e?.message);
      return responder({ ok: false, codigo: "error_interno", error: "El proveedor no respondió a tiempo. No se ha gastado nada de tu cupo; inténtalo de nuevo más tarde." });
    } finally {
      await servicio.rpc("soltar_turno_proveedor", { p_proveedor: itemV.provider });
    }
  }
  if (accion !== "completar_ficha" && accion !== "cotizar_envio") return responder({ ok: false, codigo: "accion_desconocida", error: `Acción desconocida: ${accion}` });
  const itemId = String(cuerpo?.itemId ?? "");
  if (!itemId) return responder({ ok: false, codigo: "datos_invalidos", error: "Indica el producto" });
  const { data: item } = await servicio.from("CatalogItem").select("id,provider").eq("id", itemId).maybeSingle();
  if (!item) return responder({ ok: false, codigo: "producto_no_encontrado", error: "Ese producto ya no está en el catálogo" });
  const { data: detalleFicha } = await servicio.from("CatalogItemDetail").select("ficha,fetchedAt").eq("itemId", itemId).maybeSingle();
  const tipo = accion === "completar_ficha" ? "FICHA" : "COTIZACION_ENVIO";
  let paisesPendientes = [];
  let cantidad = 1;
  if (accion === "completar_ficha") {
    const fresca = detalleFicha?.fetchedAt && Date.now() - Date.parse(String(detalleFicha.fetchedAt)) < FICHA_VIGENTE_MS && Array.isArray(detalleFicha?.ficha?.variantes) && detalleFicha.ficha.variantes.length > 0;
    if (fresca) return responder({ ok: true, yaAlDia: true, gastado: 0, mensaje: "La ficha ya estaba completa y al día. No se ha gastado nada de tu cupo" });
  } else {
    if (!detalleFicha || !Array.isArray(detalleFicha.ficha?.variantes) || !detalleFicha.ficha.variantes.length) {
      return responder({ ok: false, codigo: "ficha_incompleta", error: "Primero hay que completar la ficha de este producto." });
    }
    const pedidos = (Array.isArray(cuerpo?.paises) ? cuerpo.paises : []).map((p) => String(p).toUpperCase().slice(0, 2)).filter((p) => /^[A-Z]{2}$/.test(p));
    const unicos = [...new Set(pedidos)];
    if (!unicos.length) return responder({ ok: false, codigo: "datos_invalidos", error: "Indica al menos un país" });
    if (unicos.length > MAX_PAISES) return responder({ ok: false, codigo: "datos_invalidos", error: `Como máximo ${MAX_PAISES} países cada vez` });
    const hechos = paisesCotizadosVigentes(detalleFicha.ficha);
    paisesPendientes = unicos.filter((p) => !hechos.has(p));
    if (!paisesPendientes.length) return responder({ ok: true, yaAlDia: true, gastado: 0, mensaje: "Esos países ya estaban cotizados y al día. No se ha gastado nada de tu cupo" });
    cantidad = paisesPendientes.length;
  }
  const turno = await servicio.rpc("tomar_turno_proveedor", { p_proveedor: item.provider, p_segundos: TURNO_SEGUNDOS });
  if (turno.error || turno.data !== true) return responder({ ok: false, codigo: "ocupado", error: "Hay otra consulta al proveedor en curso. Espera unos segundos y vuelve a intentarlo (no se ha gastado nada de tu cupo)." });
  let cupoGastado = false;
  try {
    if (!sinLimite) {
      const c = await servicio.rpc("consumir_cuota", { p_user: uid, p_tipo: tipo, p_cantidad: cantidad });
      if (c.error) return responder({ ok: false, codigo: "cuota", error: "No se pudo comprobar tu límite. Inténtalo de nuevo en un momento." });
      if (!c.data?.permitido) return responder({ ok: false, codigo: "cuota", error: mensajeDeCuota(tipo, c.data), cuota: c.data });
      cupoGastado = true;
    }
    const respuesta = accion === "completar_ficha" ? await llamarProveedorCon(origenLlamada, item.provider, { accion: "detalle", ids: [itemId] }) : await llamarProveedorCon(origenLlamada, item.provider, { accion: "envio", ids: [itemId], paises: paisesPendientes });
    const llamadasReales = Number(respuesta?.llamadasACj ?? respuesta?.llamadasAAliExpress ?? 0);
    if (llamadasReales > 0) await servicio.rpc("sumar_llamadas_proveedor", { p_proveedor: item.provider, p_llamadas: llamadasReales, p_rechazos: 0 });
    const fallos = (Array.isArray(respuesta?.informe) ? respuesta.informe : []).filter((i) => i && i.ok === false);
    const fallo = !respuesta?.ok || accion === "completar_ficha" && fallos.length > 0;
    if (fallo && cupoGastado) {
      await servicio.rpc("devolver_cuota", { p_user: uid, p_tipo: tipo, p_cantidad: cantidad });
      cupoGastado = false;
      respuesta.devuelto = true;
    }
    if (!fallo && cupoGastado && accion === "cotizar_envio") {
      const sinHacer = new Set(Object.values(respuesta?.resumen ?? {}).flatMap((r) => Array.isArray(r?.pendientes) ? r.pendientes : []).map((c) => String(c).toUpperCase().slice(0, 2))).size;
      if (sinHacer > 0) {
        const devolver = Math.min(sinHacer, cantidad);
        await servicio.rpc("devolver_cuota", { p_user: uid, p_tipo: tipo, p_cantidad: devolver });
        return responder({ ...respuestaPublica(respuesta, esAdmin), gastado: cantidad - devolver, devuelto: true });
      }
    }
    return responder({ ...respuestaPublica(respuesta, esAdmin), gastado: cupoGastado ? cantidad : 0 });
  } catch (e) {
    if (cupoGastado) await servicio.rpc("devolver_cuota", { p_user: uid, p_tipo: tipo, p_cantidad: cantidad });
    console.error("acciones-usuario", accion, e?.message);
    return responder({ ok: false, codigo: "error_interno", error: "El proveedor no respondió a tiempo. No se ha gastado nada de tu cupo; inténtalo de nuevo más tarde." });
  } finally {
    await servicio.rpc("soltar_turno_proveedor", { p_proveedor: item.provider });
  }
});
