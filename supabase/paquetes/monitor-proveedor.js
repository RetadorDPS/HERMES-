// Paquete GENERADO con: node scripts/desplegar/empaquetar.mjs monitor-proveedor (no editar a mano)
// supabase/functions/monitor-proveedor/index.ts
import { createClient } from "jsr:@supabase/supabase-js@2";

// supabase/functions/monitor-proveedor/cola.ts
var INTERVALO_MS = { urgente: 36e5, normal: 6 * 36e5, ocioso: 60 * 36e5 };
var OCIOSO_LEGADO_MS = 24 * 36e5;
var intervaloDe = (nivel, algunoLegado) => nivel === "ocioso" && algunoLegado ? OCIOSO_LEGADO_MS : INTERVALO_MS[nivel];
function ventanaLectura(total, maximo, vuelta) {
  if (total <= maximo) return total > 0 ? [[0, total - 1]] : [];
  const inicio = vuelta * maximo % total;
  const fin = inicio + maximo - 1;
  return fin < total ? [[inicio, fin]] : [[inicio, total - 1], [0, fin - total]];
}
function topeDeCuenta(cuenta, capacidades) {
  const version = cuenta.planVersion ?? "legado";
  if (cuenta.sinLimite || version === "legado") return null;
  const plan = cuenta.plan === "TRIAL" ? "GRATIS" : cuenta.plan;
  const c = capacidades.find((x) => x.version === version && x.plan === plan);
  return c ? c.vigilados : 0;
}
var ORDEN_NIVEL = { urgente: 0, normal: 1, ocioso: 2 };
var TAMANO_PAGINA = 1e3;
async function leerPorPaginas(pagina, maximo = 5e4) {
  const filas = [];
  for (let desde = 0; desde < maximo; desde += TAMANO_PAGINA) {
    const { data, error } = await pagina(desde, desde + TAMANO_PAGINA - 1);
    if (error) throw new Error("No se pudo leer la lista completa");
    const lote = data ?? [];
    filas.push(...lote);
    if (lote.length < TAMANO_PAGINA) return { filas, cortado: false };
  }
  return { filas, cortado: true };
}
function trozos(lista, tamano = 300) {
  const r = [];
  for (let i = 0; i < lista.length; i += tamano) r.push(lista.slice(i, i + tamano));
  return r;
}
function aplicarTopeVigilados(productos, topeDe, nivelDe) {
  const porCuenta = /* @__PURE__ */ new Map();
  for (const p of productos) porCuenta.set(p.userId, [...porCuenta.get(p.userId) ?? [], p]);
  const dentro = /* @__PURE__ */ new Set();
  const fueraPorCuenta = {};
  for (const [cuenta, lista] of porCuenta) {
    const tope = topeDe(cuenta);
    if (tope === null) {
      for (const p of lista) dentro.add(p);
      continue;
    }
    const ordenados = [...lista].sort((a, b) => ORDEN_NIVEL[nivelDe(a)] - ORDEN_NIVEL[nivelDe(b)] || String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")));
    let usados = 0;
    for (const p of ordenados) {
      if (nivelDe(p) === "urgente" || usados < tope) {
        dentro.add(p);
        if (nivelDe(p) !== "urgente") usados++;
      } else fueraPorCuenta[cuenta] = (fueraPorCuenta[cuenta] ?? 0) + 1;
    }
  }
  return { dentro: productos.filter((p) => dentro.has(p)), fueraPorCuenta };
}

// supabase/functions/_compartido/cambios.ts
var usd = (n) => n === null ? "—" : `${n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} US$`;
function describirCambio(c) {
  const v = c.nombre ? `«${c.nombre}»` : "una variante";
  switch (c.tipo) {
    case "PRECIO_SUBE":
      return `El coste de ${v} subió de ${usd(c.antes)} a ${usd(c.despues)}${c.pct !== null ? ` (+${c.pct.toLocaleString("es-ES")} %)` : ""}. Revisa tu precio de venta.`;
    case "PRECIO_BAJA":
      return `El coste de ${v} bajó de ${usd(c.antes)} a ${usd(c.despues)}${c.pct !== null ? ` (${c.pct.toLocaleString("es-ES")} %)` : ""}.`;
    case "AGOTADO":
      return `${v} se ha agotado en el proveedor.`;
    case "DISPONIBLE":
      return `${v} vuelve a tener existencias en el proveedor (${c.despues}).`;
    case "STOCK_BAJO":
      return `${v} tiene pocas existencias en el proveedor (quedan ${c.despues}).`;
    case "VARIANTE_NUEVA":
      return `El proveedor ha añadido ${v}${c.despues !== null ? ` (${usd(c.despues)})` : ""}.`;
    case "VARIANTE_RETIRADA":
      return `El proveedor ha retirado ${v}.`;
  }
}
var MIN_CAMBIO_PRECIO_ABS = 0.05;
var MIN_CAMBIO_PRECIO_PCT = 1;
function esCambioRelevante(c) {
  if (c.tipo === "PRECIO_SUBE" || c.tipo === "PRECIO_BAJA") {
    const abs = Math.abs((c.despues ?? 0) - (c.antes ?? 0));
    return abs >= MIN_CAMBIO_PRECIO_ABS && Math.abs(c.pct ?? 100) >= MIN_CAMBIO_PRECIO_PCT;
  }
  return true;
}
var esCambioDeRiesgo = (c) => c.tipo === "PRECIO_SUBE" || c.tipo === "AGOTADO" || c.tipo === "STOCK_BAJO" || c.tipo === "VARIANTE_RETIRADA";

// supabase/functions/monitor-proveedor/index.ts
var FUNCION = { CJ_DROPSHIPPING: "cj-catalogo", ALIEXPRESS: "ali-catalogo" };
var REINTENTAR_FALLO_MS = 36e5;
var AVISO_RETIRADA_CADA_MS = 24 * 36e5;
var STOCK_BAJO = 5;
var NUEVO_DIAS_MS = 7 * 24 * 36e5;
var FICHA_COMPLETA_CADA_MS = 14 * 24 * 36e5;
var ENVIO_VIEJO_MS = 5 * 24 * 36e5;
var MAX_FICHAS_POR_VUELTA = 2;
var MAX_PAISES_ENVIO = 2;
var MAX_ENVIOS_POR_VUELTA = 3;
var REPOSO_LIMITE_MS = 20 * 6e4;
var TOPE_PROVISIONAL = { CJ_DROPSHIPPING: 3e3, ALIEXPRESS: 6e3 };
var PRESUPUESTO_PROVEEDOR_MS = 95e3;
var PRESUPUESTO_SINCRONIZAR_MS = 13e4;
var PAUSA_ENTRE_SINCRONIZACIONES_MS = 400;
var CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-monitor-secreto",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
var responder = (cuerpo, estado = 200) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, "Content-Type": "application/json" } });
var iso = (ms = 0) => new Date(Date.now() + ms).toISOString();
var aMs = (v) => v ? (/* @__PURE__ */ new Date(String(v) + (String(v).endsWith("Z") || /[+-]\d\d:?\d\d$/.test(String(v)) ? "" : "Z"))).getTime() : 0;
var LIMITE_DEL_PROVEEDOR = /call.?limit|too many|frequency|rate.?limit/i;
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ ok: false, error: "Usa POST" }, 405);
  const urlSupabase = Deno.env.get("SUPABASE_URL");
  const claveServicio = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const servicio = createClient(urlSupabase, claveServicio, { auth: { persistSession: false } });
  let origen = "";
  const secreto = req.headers.get("x-monitor-secreto");
  if (secreto) {
    const { data } = await servicio.rpc("monitor_secreto_valido", { p_secreto: secreto });
    if (data !== true) return responder({ ok: false, error: "Clave del barrido no válida" }, 401);
    origen = "barrido programado";
  } else {
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: auth } = await servicio.auth.getUser(jwt);
    const uid = auth?.user?.id;
    if (!uid) return responder({ ok: false, error: "Sesión no válida" }, 401);
    const { data: yo } = await servicio.from("User").select("role").eq("id", uid).maybeSingle();
    if (yo?.role !== "ADMIN") return responder({ ok: false, error: "Solo el administrador puede lanzar una revisión a mano" }, 403);
    origen = "administrador";
  }
  const inicio = Date.now();
  const cuerpo = await req.json().catch(() => ({}));
  const maximo = Math.max(1, Math.min(Number(cuerpo?.maximo ?? 6) || 6, 15));
  const { data: libre } = await servicio.rpc("monitor_adquirir", { p_segundos: 170 });
  if (libre !== true) return responder({ ok: true, ocupado: true, mensaje: "Ya hay una revisión en marcha; no se lanza otra." });
  try {
    const { data: proveedores } = await servicio.from("Supplier").select("id,type");
    const tipoDe = new Map((proveedores ?? []).map((p) => [String(p.id), String(p.type)]));
    const MAX_LECTURA = 2e4;
    const filtroProductos = (q) => q.eq("isMonitored", true).in("status", ["ACTIVE", "OUT_OF_STOCK", "PAUSED"]).not("supplierProductId", "is", null);
    const { count: totalProductos } = await filtroProductos(servicio.from("Product").select("id", { count: "exact", head: true }));
    const productos = [];
    for (const [desde, hasta] of ventanaLectura(totalProductos ?? 0, MAX_LECTURA, Math.floor(Date.now() / 6e5))) {
      const { filas } = await leerPorPaginas(
        (d, h) => filtroProductos(servicio.from("Product").select("id,userId,storeId,supplierId,supplierProductId,storeProductId,status,stockTotal,createdAt,rawPayload")).order("id").range(desde + d, Math.min(hasta, desde + h)),
        hasta - desde + 1
      );
      productos.push(...filas);
    }
    const vigiladosTodos = (productos ?? []).filter((p) => tipoDe.has(String(p.supplierId)));
    if (!vigiladosTodos.length) return responder({ ok: true, origen, vigilados: 0, revisados: 0, mensaje: "No hay productos publicados que vigilar." });
    const idsProductos = vigiladosTodos.map((p) => p.id);
    const lineas = [];
    for (const t of trozos(idsProductos)) {
      const { filas } = await leerPorPaginas((desde, hasta) => servicio.from("OrderItem").select("productId,orderId").in("productId", t).order("id").range(desde, hasta));
      lineas.push(...filas);
    }
    const idsPedidos = [...new Set(lineas.map((l) => l.orderId))];
    const pedidos = [];
    for (const t of trozos(idsPedidos)) {
      const { data } = await servicio.from("Order").select("id,status,orderedAt").in("id", t);
      pedidos.push(...data ?? []);
    }
    const estadoPedido = new Map((pedidos ?? []).map((o) => [o.id, { status: String(o.status), en: aMs(o.orderedAt) }]));
    const abiertos = /* @__PURE__ */ new Set();
    const conVentas = /* @__PURE__ */ new Set();
    for (const l of lineas ?? []) {
      const o = estadoPedido.get(l.orderId);
      if (!o) continue;
      if (["PAID", "SUPPLIER_ERROR"].includes(o.status)) abiertos.add(l.productId);
      if (Date.now() - o.en < 30 * 24 * 36e5 && !["CANCELED", "REFUNDED"].includes(o.status)) conVentas.add(l.productId);
    }
    const nivelDeProducto = (p) => {
      if (abiertos.has(p.id) || typeof p.stockTotal === "number" && p.stockTotal <= STOCK_BAJO && p.status === "ACTIVE") return "urgente";
      if (conVentas.has(p.id) || Date.now() - aMs(p.createdAt) < NUEVO_DIAS_MS) return "normal";
      return "ocioso";
    };
    const cuentasIds = [...new Set(vigiladosTodos.map((p) => String(p.userId)))];
    const cuentas = /* @__PURE__ */ new Map();
    let hayVersion = true;
    for (const t of trozos(cuentasIds)) {
      let r = await servicio.from("User").select("id,plan,planVersion").in("id", t);
      if (r.error) {
        hayVersion = false;
        r = await servicio.from("User").select("id,plan").in("id", t);
      }
      for (const u of r.data ?? []) cuentas.set(String(u.id), { plan: String(u.plan), planVersion: hayVersion ? u.planVersion ?? "legado" : "legado", sinLimite: false });
      const { data: libres } = await servicio.from("UsuarioSinLimite").select("userId").in("userId", t);
      for (const l of libres ?? []) {
        const c = cuentas.get(String(l.userId));
        if (c) c.sinLimite = true;
      }
    }
    const { data: ofertaCap, error: sinOferta } = await servicio.from("PlanOfertaCapacidad").select("version,plan,vigilados");
    const capacidades = sinOferta ? [] : ofertaCap ?? [];
    const topeDe = (u) => {
      const c = cuentas.get(u);
      return c ? topeDeCuenta(c, capacidades) : null;
    };
    const esLegado = (u) => (cuentas.get(u)?.planVersion ?? "legado") === "legado";
    const { dentro: vigilados, fueraPorCuenta } = aplicarTopeVigilados(vigiladosTodos, topeDe, nivelDeProducto);
    const fueraDelPlan = Object.values(fueraPorCuenta).reduce((a, b) => a + b, 0);
    const grupos = /* @__PURE__ */ new Map();
    for (const p of vigilados) {
      const provider = tipoDe.get(String(p.supplierId));
      const k = `${provider}|${p.supplierProductId}`;
      if (!grupos.has(k)) grupos.set(k, { provider, externalId: String(p.supplierProductId), productos: [] });
      grupos.get(k).productos.push(p);
    }
    const externalIds = [...new Set([...grupos.values()].map((g) => g.externalId))];
    const items = [];
    for (const t of trozos(externalIds)) {
      const { data } = await servicio.from("CatalogItem").select("id,provider,externalId,refreshDueAt,lastSyncedAt,rawPayload").in("externalId", t).in("provider", Object.keys(FUNCION));
      items.push(...data ?? []);
    }
    const itemDe = new Map((items ?? []).map((i) => [`${i.provider}|${i.externalId}`, i]));
    const ahora = Date.now();
    const completos = [...grupos.entries()].map(([k, g]) => ({ ...g, item: itemDe.get(k), nivel: g.productos.map(nivelDeProducto).sort((a, b) => ORDEN_NIVEL[a] - ORDEN_NIVEL[b])[0] })).filter((g) => g.item);
    const sinCatalogo = grupos.size - completos.length;
    const tocaRevisar = (g) => {
      const vence = aMs(g.item.refreshDueAt);
      if (!vence || vence <= ahora) return true;
      return g.nivel === "urgente" && vence - ahora > INTERVALO_MS.urgente && ahora - aMs(g.item.lastSyncedAt) > INTERVALO_MS.urgente;
    };
    const pendientes = completos.filter(tocaRevisar).sort((a, b) => ORDEN_NIVEL[a.nivel] - ORDEN_NIVEL[b.nivel] || aMs(a.item.refreshDueAt) - aMs(b.item.refreshDueAt)).slice(0, maximo);
    const resumen = { revisados: 0, conCambios: 0, cambios: 0, fallos: 0, llamadas: 0, avisosEnviados: 0, sincronizados: 0, sincPausados: 0, sincSinCambios: 0, sincFallos: 0, fichasRenovadas: 0, enviosRenovados: 0, proveedoresOcupados: [], proveedoresEnReposo: [], omitidosPorPresupuesto: 0 };
    const sumarSync = (r) => {
      resumen.sincronizados += r.enviados;
      resumen.sincPausados += r.pausados;
      resumen.sincSinCambios += r.sinCambios;
      resumen.sincFallos += r.fallos;
    };
    const detalle = [];
    const llamarProveedor = async (provider, cuerpoLlamada) => {
      let json = {};
      try {
        const res = await fetch(`${urlSupabase}/functions/v1/${FUNCION[provider]}`, {
          method: "POST",
          headers: { Authorization: `Bearer ${claveServicio}`, "Content-Type": "application/json" },
          body: JSON.stringify({ origen: "vigilante", ...cuerpoLlamada }),
          signal: AbortSignal.timeout(12e4)
        });
        json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.ok) json = { ...json, ok: false, error: json?.error ?? `HTTP ${res.status}`, informe: json?.informe ?? [] };
      } catch (e) {
        json = { ok: false, error: e.message, informe: [] };
      }
      const n = Number(json?.llamadasACj ?? json?.llamadasAAliExpress ?? 0);
      resumen.llamadas += n;
      const textos = [json?.error, ...(json?.informe ?? []).map((x) => x?.error)].filter(Boolean).join(" | ");
      const limite = LIMITE_DEL_PROVEEDOR.test(textos);
      await servicio.rpc("sumar_llamadas_proveedor", { p_proveedor: provider, p_llamadas: n, p_rechazos: limite ? 1 : 0 });
      if (limite) {
        await servicio.from("TurnoProveedor").update({ hasta: iso(REPOSO_LIMITE_MS) }).eq("proveedor", provider);
        resumen.proveedoresEnReposo.push(provider);
      }
      json.__limite = limite;
      return json;
    };
    const presupuesto = async (provider) => {
      const { data } = await servicio.from("UsoProveedorDia").select("llamadas").eq("proveedor", provider).eq("dia", (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)).maybeSingle();
      const { data: ultimoTope } = await servicio.from("UsoProveedorDia").select("tope").eq("proveedor", provider).not("tope", "is", null).order("dia", { ascending: false }).limit(1).maybeSingle();
      const tope = typeof ultimoTope?.tope === "number" ? ultimoTope.tope : TOPE_PROVISIONAL[provider];
      const usadas = Number(data?.llamadas ?? 0);
      return { usadas, tope, holgado: usadas < tope, urgenteCabe: usadas < tope * 1.1 };
    };
    const conEnvioGratis = (g) => g.productos.some((p) => p.rawPayload?.retador?.envioGratisPorPais === true);
    const hechosEstaVuelta = /* @__PURE__ */ new Set();
    for (const provider of Object.keys(FUNCION)) {
      const delProveedor = pendientes.filter((g) => g.provider === provider);
      const haceFaltaMantenimiento = completos.some((g) => {
        const m = (g.item.rawPayload ?? {}).monitor ?? {};
        return g.provider === provider && (g.nivel !== "ocioso" || conEnvioGratis(g)) && (ahora - aMs(m.fichaCompletaEn) > FICHA_COMPLETA_CADA_MS || ahora - aMs(m.envioRevisadoEn) > ENVIO_VIEJO_MS);
      });
      if (!delProveedor.length && !haceFaltaMantenimiento) continue;
      const { data: turno } = await servicio.rpc("tomar_turno_proveedor", { p_proveedor: provider, p_segundos: 160 });
      if (turno !== true) {
        resumen.proveedoresOcupados.push(provider);
        continue;
      }
      try {
        for (let i = 0; i < delProveedor.length; i += 3) {
          if (Date.now() - inicio > PRESUPUESTO_PROVEEDOR_MS) break;
          const pres = await presupuesto(provider);
          const lote = delProveedor.slice(i, i + 3).filter((g) => g.nivel === "urgente" ? pres.urgenteCabe : pres.holgado);
          resumen.omitidosPorPresupuesto += delProveedor.slice(i, i + 3).length - lote.length;
          if (!lote.length) continue;
          const json = await llamarProveedor(provider, { accion: "refrescar", ids: lote.map((g) => g.item.id) });
          for (const g of lote) {
            const inf = (json.informe ?? []).find((x) => x.id === g.item.id);
            if (!inf?.ok) {
              resumen.fallos += 1;
              detalle.push({ provider, externalId: g.externalId, nivel: g.nivel, ok: false, error: inf?.error ?? json?.error ?? "Sin respuesta" });
              await servicio.from("CatalogItem").update({ refreshDueAt: iso(inf?.posibleRetirada ? 12 * 36e5 : REINTENTAR_FALLO_MS) }).eq("id", g.item.id);
              if (inf?.posibleRetirada) {
                resumen.avisosEnviados += await avisarRetirada(servicio, g.productos, String(inf.error));
                sumarSync(await sincronizarConRetador(urlSupabase, claveServicio, g.productos, { retirado: true }, inicio));
              }
              continue;
            }
            resumen.revisados += 1;
            hechosEstaVuelta.add(g.item.id);
            const cambios = (inf.cambios ?? []).filter(esCambioRelevante);
            if (cambios.length) resumen.conCambios += 1;
            resumen.cambios += cambios.length;
            resumen.avisosEnviados += await anotarCambios(servicio, g.productos, cambios);
            await servicio.from("CatalogItem").update({ refreshDueAt: iso(intervaloDe(g.nivel, g.productos.some((p) => esLegado(String(p.userId))))) }).eq("id", g.item.id);
            await servicio.from("Product").update({ lastSyncedAt: iso(), lastSyncStatus: "SUCCESS", lastSyncError: null }).in("id", g.productos.map((p) => p.id));
            sumarSync(await sincronizarConRetador(urlSupabase, claveServicio, g.productos, {}, inicio));
            detalle.push({ provider, externalId: g.externalId, nivel: g.nivel, ok: true, cambios: cambios.map((c) => `${c.tipo}:${c.nombre}`) });
          }
          if (json.__limite) break;
        }
        if (!resumen.proveedoresEnReposo.includes(provider) && Date.now() - inicio < PRESUPUESTO_PROVEEDOR_MS) {
          const marca = (g) => (g.item.rawPayload ?? {}).monitor ?? {};
          const delMismo = completos.filter((g) => g.provider === provider && (g.nivel !== "ocioso" || conEnvioGratis(g))).sort((a, b) => ORDEN_NIVEL[a.nivel] - ORDEN_NIVEL[b.nivel]);
          const fichas = delMismo.filter((g) => ahora - aMs(marca(g).fichaCompletaEn) > FICHA_COMPLETA_CADA_MS).slice(0, MAX_FICHAS_POR_VUELTA);
          for (const g of fichas) {
            if (Date.now() - inicio > PRESUPUESTO_PROVEEDOR_MS || !(await presupuesto(provider)).holgado) break;
            const json = await llamarProveedor(provider, { accion: "detalle", ids: [g.item.id] });
            const ok = json?.ok && (json.informe ?? []).some((x) => x.id === g.item.id && x.ok);
            if (ok) {
              resumen.fichasRenovadas += 1;
              await servicio.from("CatalogItem").update({ rawPayload: { ...g.item.rawPayload ?? {}, monitor: { ...marca(g), fichaCompletaEn: iso() } } }).eq("id", g.item.id);
              sumarSync(await sincronizarConRetador(urlSupabase, claveServicio, g.productos, {}, inicio));
            }
            if (json.__limite) break;
          }
          const candidatos = delMismo.filter((g) => ahora - aMs(marca(g).envioRevisadoEn) > ENVIO_VIEJO_MS && !fichas.includes(g)).slice(0, MAX_ENVIOS_POR_VUELTA);
          for (const g of candidatos) {
            if (Date.now() - inicio > PRESUPUESTO_PROVEEDOR_MS || !(await presupuesto(provider)).holgado) break;
            const { data: det } = await servicio.from("CatalogItemDetail").select("ficha").eq("itemId", g.item.id).maybeSingle();
            const viejos = [];
            for (const porPais of Object.values(det?.ficha?.envio?.porOrigen ?? {})) {
              for (const [pais, q] of Object.entries(porPais ?? {})) {
                const en = aMs(q?.actualizado);
                if (/^[A-Z]{2}$/.test(pais) && pais !== "CU" && en && ahora - en > ENVIO_VIEJO_MS) viejos.push({ pais, en });
              }
            }
            const paises = [...new Map(viejos.sort((a, b) => a.pais === "US" ? -1 : b.pais === "US" ? 1 : a.en - b.en).map((v) => [v.pais, v])).keys()].slice(0, MAX_PAISES_ENVIO);
            let sincronizar = false;
            if (paises.length) {
              const json = await llamarProveedor(provider, { accion: "envio", ids: [g.item.id], paises, forzar: true });
              if (json?.ok) {
                resumen.enviosRenovados += paises.length;
                sincronizar = true;
              }
              if (json.__limite) break;
            }
            const conGratis = g.productos.filter((p) => p.rawPayload?.retador?.envioGratisPorPais === true && Array.isArray(p.rawPayload?.retador?.envioIncluido) && p.rawPayload.retador.envioIncluido.length);
            if (conGratis.length && Date.now() - inicio < PRESUPUESTO_PROVEEDOR_MS && (await presupuesto(provider)).holgado) {
              const paisesGratis = [.../* @__PURE__ */ new Set(["US", ...conGratis.flatMap((p) => p.rawPayload.retador.envioIncluido.map((x) => x === "CU" ? "US" : x))])].slice(0, 12);
              const { data: vs } = await servicio.from("ProductVariant").select("supplierVariantId").in("productId", conGratis.map((p) => p.id)).eq("isActive", true);
              const vids = [...new Set((vs ?? []).map((v) => v.supplierVariantId).filter(Boolean).map(String))].slice(0, 40);
              if (vids.length) {
                const json = await llamarProveedor(provider, { accion: "envio_variantes", id: g.item.id, vids, paises: paisesGratis });
                if (json?.ok && Number(json.cotizadas ?? 0) > 0) {
                  resumen.enviosRenovados += Number(json.cotizadas);
                  sincronizar = true;
                }
                if (json.__limite) break;
              }
            }
            if (sincronizar) sumarSync(await sincronizarConRetador(urlSupabase, claveServicio, g.productos, {}, inicio));
            const aunQuedan = viejos.length > paises.length;
            await servicio.from("CatalogItem").update({ rawPayload: { ...g.item.rawPayload ?? {}, monitor: { ...marca(g), envioRevisadoEn: aunQuedan ? iso(-ENVIO_VIEJO_MS + 36e5) : iso() } } }).eq("id", g.item.id);
          }
        }
      } finally {
        if (!resumen.proveedoresEnReposo.includes(provider)) await servicio.rpc("soltar_turno_proveedor", { p_proveedor: provider });
      }
    }
    const trabajo = resumen.revisados + resumen.fichasRenovadas + resumen.enviosRenovados;
    return responder({
      ok: true,
      origen,
      vigilados: grupos.size,
      pendientesAntes: pendientes.length,
      sinCatalogo,
      fueraDelPlan,
      ...resumen,
      detalle,
      niveles: { urgente: completos.filter((g) => g.nivel === "urgente").length, normal: completos.filter((g) => g.nivel === "normal").length, ocioso: completos.filter((g) => g.nivel === "ocioso").length },
      mensaje: trabajo || pendientes.length ? `${resumen.revisados} revisados · ${resumen.cambios} cambios · ${resumen.fallos} fallos` + (resumen.fichasRenovadas ? ` · ${resumen.fichasRenovadas} fichas renovadas` : "") + (resumen.enviosRenovados ? ` · ${resumen.enviosRenovados} envíos renovados` : "") + (resumen.sincronizados || resumen.sincFallos ? ` · ${resumen.sincronizados} actualizados en Retador` + (resumen.sincPausados ? ` (${resumen.sincPausados} pausados por coste)` : "") + (resumen.sincFallos ? ` · ${resumen.sincFallos} sin poder sincronizar` : "") : "") : "Todo está al día: ningún producto toca revisarse todavía."
    });
  } catch (e) {
    return responder({ ok: false, error: `Error inesperado: ${e.message}` }, 500);
  } finally {
    await servicio.rpc("monitor_liberar");
  }
});
async function anotarCambios(servicio, productos, cambios) {
  if (!cambios.length || !productos.length) return 0;
  const { data: variantes } = await servicio.from("ProductVariant").select("id,productId,supplierVariantId,sku").in("productId", productos.map((p) => p.id));
  const filas = [];
  for (const p of productos) {
    for (const c of cambios) {
      const v = (variantes ?? []).find((x) => x.productId === p.id && (c.vid && x.supplierVariantId === c.vid || c.sku && x.sku === c.sku));
      filas.push({
        userId: p.userId,
        storeId: p.storeId,
        supplierId: p.supplierId,
        productId: p.id,
        variantId: v?.id ?? null,
        type: c.tipo === "PRECIO_SUBE" || c.tipo === "PRECIO_BAJA" ? "PRICE_UPDATE" : c.tipo === "VARIANTE_NUEVA" || c.tipo === "VARIANTE_RETIRADA" ? "FULL_REFRESH" : "STOCK_UPDATE",
        status: "SUCCESS",
        level: esCambioDeRiesgo(c) ? "WARN" : "INFO",
        message: describirCambio(c),
        changes: { tipo: c.tipo, vid: c.vid, sku: c.sku, nombre: c.nombre, desde: c.antes, hasta: c.despues, pct: c.pct, field: c.tipo.startsWith("PRECIO") ? "costPrice" : "stock" }
      });
    }
  }
  const { error } = await servicio.from("SyncLog").insert(filas);
  return error ? 0 : filas.length;
}
async function avisarRetirada(servicio, productos, motivo) {
  let creados = 0;
  for (const p of productos) {
    const { count } = await servicio.from("SyncLog").select("id", { count: "exact", head: true }).eq("productId", p.id).eq("level", "WARN").eq("type", "FULL_REFRESH").contains("changes", { tipo: "RETIRADO" }).gte("createdAt", iso(-AVISO_RETIRADA_CADA_MS).slice(0, 19));
    if ((count ?? 0) > 0) continue;
    const { error } = await servicio.from("SyncLog").insert({
      userId: p.userId,
      storeId: p.storeId,
      supplierId: p.supplierId,
      productId: p.id,
      type: "FULL_REFRESH",
      status: "FAILED",
      level: "WARN",
      message: `El proveedor ya no devuelve este producto (${motivo}). Comprueba si sigue disponible antes de vender más unidades.`,
      changes: { tipo: "RETIRADO" }
    });
    if (!error) creados += 1;
  }
  return creados;
}
async function sincronizarConRetador(urlSupabase, claveServicio, productos, opciones, inicio) {
  const r = { enviados: 0, pausados: 0, sinCambios: 0, fallos: 0 };
  for (const p of productos) {
    if (!p.storeProductId) continue;
    if (Date.now() - inicio > PRESUPUESTO_SINCRONIZAR_MS) break;
    try {
      const res = await fetch(`${urlSupabase}/functions/v1/retador-tienda`, {
        method: "POST",
        headers: { Authorization: `Bearer ${claveServicio}`, "x-usuario": String(p.userId), "Content-Type": "application/json" },
        body: JSON.stringify({ accion: "sincronizar", productId: p.id, ...opciones.retirado ? { retirado: true } : {} }),
        signal: AbortSignal.timeout(45e3)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.ok !== true) r.fallos += 1;
      else if (json.pausado) {
        r.pausados += 1;
        r.enviados += 1;
      } else if (json.enviado) r.enviados += 1;
      else r.sinCambios += 1;
    } catch {
      r.fallos += 1;
    }
    await new Promise((fin) => setTimeout(fin, PAUSA_ENTRE_SINCRONIZACIONES_MS));
  }
  return r;
}
