/**
 * acciones-usuario — Puerta central para que cada USUARIO pida por sí mismo dos acciones que gastan llamadas al proveedor,
 * con límites ESTRICTOS según su plan (tabla `PlanLimite`), contados en el servidor (`consumir_cuota`).
 *
 *   completar_ficha {itemId}                 Descarga la ficha completa del producto (variantes, stock, peso, reseñas).
 *   cotizar_envio  {itemId, paises?}         Cotiza el envío del producto a uno o varios países (hasta 12).
 *   cotizar_envio_variantes {itemId, variantes, paises}  Envío EXACTO de variantes concretas (v95): 1 de COTIZACION_ENVIO por cada
 *                                            variante distinta (las gemelas, mismo peso y medidas, cuentan como una) y país; lo ya exacto no gasta.
 *   calcular_cantidad {itemId, variante, cantidad, pais}  Coste EXACTO de N unidades (v97): producto N × precio real, envío real de esas
 *                                            N unidades juntas (1 de COTIZACION_ENVIO si hay que preguntarlo; lo cotizado en 24 h no gasta),
 *                                            límite real por pedido y existencias. Si la cantidad no se puede, se dice SIN llamar al proveedor.
 *   buscar_proveedor {proveedor, palabra, pagina?, orden?}  Búsqueda en vivo en CJ o AliExpress: cada búsqueda nueva = 1 del cupo BUSQUEDA (solo la
 *                                            primera página; bajar para ver más, hasta la página 15, no gasta); repetida en 24 h no gasta.
 *   buscar_proveedor_foto {imagen}           Productos PARECIDOS a una foto (solo AliExpress: CJ no ofrece buscar por foto a las aplicaciones).
 *                                            Igual que una búsqueda: 1 del cupo BUSQUEDA; la misma foto en 24 h no gasta (se guarda por su huella).
 *   uso                                      Plan del usuario, límites y lo que lleva gastado (para enseñarlo en pantalla).
 *   elegir_plan {plan}                       Paso obligatorio «Elige tu plan» al registrarse (hoy solo el Gratis; Pro y Premium se contratan en Retador).
 *
 * Reglas:
 *  · SIN lógica de proveedor: solo decide a qué función llamar según el proveedor del producto (`cj-catalogo` / `ali-catalogo`,
 *    por la vía interna con la clave de servicio) y la llamada la hace cada una con su propia lógica. Nunca se tocan entre sí.
 *  · Si la ficha o la cotización ya están al día en el catálogo común, NO se llama al proveedor y NO se gasta cupo.
 *  · Se gasta el cupo antes de llamar (todo o nada) y se DEVUELVE si el proveedor falla.
 *  · Las respuestas de búsqueda se comprueban con el contrato común (`_compartido/conector.ts`); lo que no lo cumple solo se anota en el registro.
 *  · Nunca dos consultas a la vez contra el mismo proveedor (turno con caducidad): AliExpress corta con `AppApiCallLimit` si se llama en paralelo.
 *  · El administrador no tiene límite de plan (usa las mismas herramientas para mantener el catálogo). Tampoco las personas marcadas en la tabla privada
 *    `UsuarioSinLimite` (solo el administrador las marca): sin límite de cupo, pero sin ningún otro permiso de administrador.
 */
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { problemasBusqueda } from "../_compartido/conector.ts";
import { envioExactoDeVariante, grupoEnvio, varianteDe } from "../_compartido/opciones-envio.ts";
import { stockPorOrigen } from "../_compartido/retador-stock.ts";
import { calcularCantidad, envioCantidad, MAX_CANTIDAD } from "../_compartido/cantidades.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (cuerpo: unknown, estado = 200) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, "Content-Type": "application/json" } });
const servicio = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const FUNCION_DE_PROVEEDOR: Record<string, string> = { CJ_DROPSHIPPING: "cj-catalogo", ALIEXPRESS: "ali-catalogo" };
const FICHA_VIGENTE_MS = 14 * 24 * 3_600_000; // una ficha de menos de 14 días se considera al día
const COTIZACION_VIGENTE_MS = 7 * 24 * 3_600_000; // una cotización de menos de 7 días se considera al día
const MAX_PAISES = 12;
const TURNO_SEGUNDOS = 120;

const NOMBRE_ACCION: Record<string, string> = { FICHA: "completar fichas", COTIZACION_ENVIO: "cotizar envíos", BUSQUEDA: "buscar en los proveedores", PAGINA: "ver páginas nuevas de resultados", IMPORTACION: "añadir productos" };
const CACHE_BUSQUEDA_MS = 24 * 3_600_000;
const PAGINAS_BUSQUEDA = 15; // tope absoluto de páginas por búsqueda; cada plan tiene el suyo en `PlanCapacidad`. Solo la primera gasta cupo
/** Lo que el plan deja hacer a la vez (tabla `PlanCapacidad`); sin límite = lo máximo de la app. */
const CAPACIDAD_SIN_LIMITE = { productosPorTanda: 20, paginasPorBusqueda: PAGINAS_BUSQUEDA };
/**
 * Capacidad de la cuenta. Planes 2027 (PROPUESTA, `supabase/propuestas/2027`): si existe `capacidad_de_usuario`, manda la versión de la
 * oferta de cada cuenta (legado = lo de hoy; 2027-01 = la oferta nueva, con activos y vigilados). Si la función no existe todavía en la
 * base, se lee `PlanCapacidad` como siempre: este código se puede desplegar antes o después de la migración sin cambiar nada.
 */
async function capacidadDe(plan: string, sinLimite: boolean, uid?: string): Promise<{ productosPorTanda: number; paginasPorBusqueda: number; version?: string; plan?: string; activos?: number | null; vigilados?: number | null }> {
  if (sinLimite) return CAPACIDAD_SIN_LIMITE;
  if (uid) {
    const v = await servicio.rpc("capacidad_de_usuario", { p_user: uid });
    const c: any = v.error ? null : v.data;
    if (c && typeof c.paginasPorBusqueda === "number") {
      return {
        productosPorTanda: Math.min(Number(c.productosPorTanda ?? 5), CAPACIDAD_SIN_LIMITE.productosPorTanda),
        paginasPorBusqueda: Math.min(Number(c.paginasPorBusqueda), PAGINAS_BUSQUEDA),
        version: String(c.version ?? "legado"),
        plan: typeof c.plan === "string" ? c.plan : undefined,
        activos: typeof c.activos === "number" ? c.activos : null,
        vigilados: typeof c.vigilados === "number" ? c.vigilados : null,
      };
    }
  }
  const { data } = await servicio.from("PlanCapacidad").select("productosPorTanda,paginasPorBusqueda").eq("plan", plan).maybeSingle();
  // Sin fila para el plan: lo más prudente (lo del plan de prueba)
  return {
    productosPorTanda: Math.min(Number(data?.productosPorTanda ?? 5), CAPACIDAD_SIN_LIMITE.productosPorTanda),
    paginasPorBusqueda: Math.min(Number(data?.paginasPorBusqueda ?? 3), PAGINAS_BUSQUEDA),
  };
}
/** Gasta (o no) una página nueva de resultados en el servidor. Cae a lo de hoy si la función de la oferta 2027 no está en la base. */
async function consumirPagina(uid: string, pagina: number): Promise<{ error: boolean; datos: any; tipo: string | null }> {
  const r = await servicio.rpc("consumir_pagina", { p_user: uid, p_pagina: pagina });
  if (!r.error) return { error: false, datos: r.data, tipo: (r.data as any)?.tipo ?? null };
  const noExiste = r.error.code === "PGRST202" || r.error.code === "42883"; // solo «la función no existe»; cualquier otro error no deja pasar
  if (!noExiste) return { error: true, datos: null, tipo: null };
  if (pagina !== 1) return { error: false, datos: { permitido: true, sinGasto: true }, tipo: null };
  const c = await servicio.rpc("consumir_cuota", { p_user: uid, p_tipo: "BUSQUEDA", p_cantidad: 1 });
  return { error: Boolean(c.error), datos: c.data, tipo: "BUSQUEDA" };
}
const normalizarBusqueda = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().slice(0, 80);

function mensajeDeCuota(tipo: string, c: any): string {
  const que = NOMBRE_ACCION[tipo] ?? "esta acción";
  if (c?.motivo === "dia") return `Has llegado al límite de hoy para ${que} (${c.usadoDia} de ${c.limiteDia}). Mañana se renueva; si necesitas más, sube de plan.`;
  if (c?.motivo === "ventana") {
    return c.ventana === "TOTAL"
      ? `Has gastado todo lo que incluye tu prueba para ${que} (${c.usadoVentana} de ${c.limiteVentana}). Sube de plan para seguir.`
      : `Has llegado al límite de este mes para ${que} (${c.usadoVentana} de ${c.limiteVentana}). Se renueva el mes que viene; si necesitas más, sube de plan.`;
  }
  return "No se pudo comprobar tu límite. Inténtalo de nuevo en un momento.";
}

/** Países ya cotizados (y vigentes) en la ficha, sea cual sea el almacén de origen. */
function paisesCotizadosVigentes(ficha: any): Set<string> {
  const vistos = new Set<string>();
  const porOrigen = ficha?.envio?.porOrigen ?? {};
  for (const origen of Object.values(porOrigen) as any[]) {
    for (const [pais, q] of Object.entries(origen ?? {}) as [string, any][]) {
      const t = Date.parse(String(q?.actualizado ?? ""));
      if (Number.isFinite(t) && Date.now() - t < COTIZACION_VIGENTE_MS) vistos.add(pais.toUpperCase());
    }
  }
  // Un país que el proveedor ya dijo que no tiene servicio también cuenta como consultado (si no, se cobraría cupo por repetir lo mismo)
  for (const [pais, q] of Object.entries(ficha?.envio?.sinServicio ?? {}) as [string, any][]) {
    const t = Date.parse(String(q?.actualizado ?? ""));
    if (Number.isFinite(t) && Date.now() - t < COTIZACION_VIGENTE_MS) vistos.add(pais.toUpperCase());
  }
  return vistos;
}

/** Mensajes del proveedor que hablan de claves o cuentas: un usuario normal nunca los ve (solo el administrador). */
const MENSAJE_DE_CLAVES = /api.?key|clave|token|unauthori|expired|invalid|secret|appkey|signature|permission|forbidden/i;
const MENSAJE_GENERICO = "El proveedor no está disponible ahora mismo. Inténtalo más tarde.";

/** Lo que se devuelve a la pantalla: SOLO lo necesario. Nunca los diagnósticos internos del proveedor (longitud de claves, secretos vistos…). */
function respuestaPublica(r: any, esAdmin: boolean) {
  const limpio = (t: unknown) => (esAdmin || !MENSAJE_DE_CLAVES.test(String(t ?? "")) ? String(t ?? "") : MENSAJE_GENERICO);
  const salida: Record<string, unknown> = { ok: Boolean(r?.ok) };
  if (typeof r?.mensaje === "string") salida.mensaje = limpio(r.mensaje);
  if (typeof r?.error === "string") salida.error = limpio(r.error);
  if (Array.isArray(r?.avisos)) salida.avisos = r.avisos.slice(0, 5).map(limpio);
  if (Array.isArray(r?.informe)) {
    salida.informe = r.informe.slice(0, 5).map((i: any) => ({ id: i?.id, ok: i?.ok !== false, ...(i?.error ? { error: limpio(i.error) } : {}), ...(Array.isArray(i?.avisos) ? { avisos: i.avisos.slice(0, 3).map(limpio) } : {}) }));
  }
  if (r?.devuelto) salida.devuelto = true;
  return salida;
}

/** Llamada al proveedor marcando quién la origina (registro de llamadas): el asistente de Retador o el vendedor desde la app. */
function llamarProveedorCon(origen: string, provider: string, cuerpo: Record<string, unknown>) {
  return llamarProveedor(provider, { ...cuerpo, origen });
}

async function llamarProveedor(provider: string, cuerpo: Record<string, unknown>) {
  const funcion = FUNCION_DE_PROVEEDOR[provider];
  if (!funcion) return { ok: false, error: "Ese producto no es de un proveedor admitido" };
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/${funcion}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}` },
    body: JSON.stringify({ origen: "usuario", ...cuerpo }),
    signal: AbortSignal.timeout(140_000),
  });
  return await r.json().catch(() => ({ ok: false, error: "El proveedor no respondió con datos válidos" }));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ ok: false, error: "Usa POST" }, 405);

  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  // Vía interna del servidor (pruebas y futuras funciones propias): con la clave de servicio, que solo vive en el servidor, se actúa en nombre del usuario de `x-usuario`
  const interna = jwt !== "" && jwt === Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const uid = interna ? (req.headers.get("x-usuario") ?? undefined) : (await servicio.auth.getUser(jwt)).data?.user?.id;
  // Origen para el registro de llamadas: solo la vía interna puede decir que viene del asistente (cabecera `x-origen` del MCP)
  const origenLlamada = interna && req.headers.get("x-origen") === "asistente" ? "asistente" : "usuario";
  if (!uid) return responder({ ok: false, codigo: "sesion", error: "Sesión no válida" }, 401);
  const cuerpo = await req.json().catch(() => ({}));
  const accion = String(cuerpo?.accion ?? "");

  const { data: yo } = await servicio.from("User").select("role,plan").eq("id", uid).maybeSingle();
  if (!yo) return responder({ ok: false, codigo: "sesion", error: "No se encontró tu cuenta" }, 401);
  const esAdmin = yo.role === "ADMIN";
  // «Sin límite» por persona (tabla privada que solo cambia el administrador): no cuenta cupo de fichas ni de cotizaciones, pero NO tiene ningún otro permiso de administrador
  const { data: marcaSinLimite } = await servicio.from("UsuarioSinLimite").select("userId").eq("userId", uid).maybeSingle();
  const sinLimite = esAdmin || Boolean(marcaSinLimite);

  /* ───────── uso: plan, límites y lo gastado ───────── */
  if (accion === "uso") {
    // Oferta 2027 (propuesta): una cuenta en otra versión que 'legado' lee sus límites de `PlanOferta`; si no, los de hoy
    const cap = await capacidadDe(yo.plan, sinLimite, uid);
    const { data: limites } = cap.version && cap.version !== "legado"
      ? await servicio.from("PlanOferta").select("tipo,ventana,limiteVentana,limiteDia").eq("version", cap.version).eq("plan", cap.plan ?? yo.plan)
      : await servicio.from("PlanLimite").select("tipo,ventana,limiteVentana,limiteDia").eq("plan", yo.plan);
    const ahora = new Date();
    const mes = `M:${ahora.toISOString().slice(0, 7)}`;
    const dia = `D:${ahora.toISOString().slice(0, 10)}`;
    const { data: usos } = await servicio.from("UsoCuota").select("tipo,clave,usado").eq("userId", uid).in("clave", ["T", mes, dia]);
    const detalle: Record<string, unknown> = {};
    for (const l of limites ?? []) {
      const claveVentana = l.ventana === "TOTAL" ? "T" : mes;
      const usadoVentana = (usos ?? []).find((u: any) => u.tipo === l.tipo && u.clave === claveVentana)?.usado ?? 0;
      const usadoDia = (usos ?? []).find((u: any) => u.tipo === l.tipo && u.clave === dia)?.usado ?? 0;
      detalle[l.tipo as string] = { ventana: l.ventana, limiteVentana: l.limiteVentana, usadoVentana, limiteDia: l.limiteDia, usadoDia, restanteVentana: Math.max(0, l.limiteVentana - usadoVentana), restanteDia: Math.max(0, l.limiteDia - usadoDia) };
    }
    // Las apps ya instaladas (v98 o anterior) y el asistente leen BUSQUEDA: en la oferta 2027 ven ahí las páginas que quedan
    if (detalle.PAGINA && !detalle.BUSQUEDA) detalle.BUSQUEDA = detalle.PAGINA;
    return responder({ ok: true, plan: cap.plan ?? yo.plan, version: cap.version ?? "legado", ilimitado: sinLimite, limites: detalle, capacidad: cap });
  }

  /* ───────── consumo_admin (D4 2027): consumo y capacidad de toda la plataforma, SOLO el administrador ─────────
   * Solo recuentos: nada de correos, costes del proveedor, claves ni textos de búsqueda. Las tablas del registro físico
   * (`LlamadaProveedorDia`, `CuentaProveedorEstado`) y la versión de la oferta (`User.planVersion`) son propuestas: si no existen
   * todavía en la base, esa parte llega vacía (null) y el panel lo dice. */
  if (accion === "consumo_admin") {
    if (!esAdmin) return responder({ ok: false, codigo: "permiso", error: "Solo el administrador puede ver el consumo de la plataforma" }, 403);
    const hoy = new Date();
    const hace = (d: number) => new Date(hoy.getTime() - d * 86_400_000).toISOString().slice(0, 10);
    const [prov, reg, cuenta, usuarios, sinLim, usos, publicados, vigilados, avisos] = await Promise.all([
      servicio.from("UsoProveedorDia").select("proveedor,dia,llamadas,rechazos,tope").gte("dia", hace(30)).order("dia"),
      servicio.from("LlamadaProveedorDia").select("proveedor,origen,endpoint,resultado,llamadas,puntos").gte("dia", hace(7)),
      servicio.from("CuentaProveedorEstado").select("proveedor,total_dia,usados_hoy,visto_en").eq("proveedor", "CJ_DROPSHIPPING").maybeSingle(),
      servicio.from("User").select("plan,planVersion").limit(10_000).then((r: any) => (r.error ? servicio.from("User").select("plan").limit(10_000) : r)),
      servicio.from("UsuarioSinLimite").select("userId", { count: "exact", head: true }),
      servicio.from("UsoCuota").select("tipo,usado").eq("clave", `M:${hoy.toISOString().slice(0, 7)}`).limit(50_000),
      servicio.from("Product").select("id", { count: "exact", head: true }).not("storeProductId", "is", null),
      servicio.from("Product").select("id", { count: "exact", head: true }).eq("isMonitored", true).in("status", ["ACTIVE", "OUT_OF_STOCK", "PAUSED"]),
      servicio.from("AvisoRetador").select("tipo,error,procesadoEn").gte("recibidoEn", new Date(hoy.getTime() - 30 * 86_400_000).toISOString()).limit(10_000),
    ]);
    const contar = <T,>(filas: T[], clave: (f: T) => string, suma: (f: T) => number = () => 1) => {
      const m = new Map<string, number>();
      for (const f of filas) m.set(clave(f), (m.get(clave(f)) ?? 0) + suma(f));
      return m;
    };
    const registro = reg.error ? null : (() => {
      const m = new Map<string, { proveedor: string; origen: string; endpoint: string; llamadas: number; puntos: number | null; errores: number }>();
      for (const f of (reg.data ?? []) as any[]) {
        const k = `${f.proveedor}|${f.origen}|${f.endpoint}`;
        const x = m.get(k) ?? { proveedor: f.proveedor, origen: f.origen, endpoint: f.endpoint, llamadas: 0, puntos: f.puntos === null ? null : 0, errores: 0 };
        x.llamadas += Number(f.llamadas ?? 0);
        if (x.puntos !== null) x.puntos += Number(f.puntos ?? 0);
        if (f.resultado !== "ok") x.errores += Number(f.llamadas ?? 0);
        m.set(k, x);
      }
      return [...m.values()].sort((a, b) => b.llamadas - a.llamadas).slice(0, 40);
    })();
    const porPlan = contar((usuarios.data ?? []) as any[], (u) => `${u.plan}|${u.planVersion ?? "legado"}`);
    const porAviso = new Map<string, { tipo: string; total: number; conError: number; sinProcesar: number }>();
    for (const a of (avisos.data ?? []) as any[]) {
      const x = porAviso.get(a.tipo) ?? { tipo: a.tipo, total: 0, conError: 0, sinProcesar: 0 };
      x.total += 1;
      if (a.error) x.conError += 1;
      if (!a.procesadoEn) x.sinProcesar += 1;
      porAviso.set(a.tipo, x);
    }
    const c: any = cuenta.error ? null : cuenta.data;
    return responder({
      ok: true,
      generadoEn: hoy.toISOString(),
      proveedores: prov.data ?? [],
      registro,
      cuentaCj: c ? { usadosHoy: c.usados_hoy, totalDia: c.total_dia, vistoEn: c.visto_en } : null,
      cuentasPorPlan: [...porPlan.entries()].map(([k, cuentas]) => ({ plan: k.split("|")[0], version: k.split("|")[1], cuentas })),
      sinLimite: sinLim.count ?? 0,
      usoMes: [...contar((usos.data ?? []) as any[], (u) => u.tipo, (u) => Number(u.usado ?? 0)).entries()].map(([tipo, usado]) => ({ tipo, usado })),
      productos: { publicados: publicados.count ?? 0, vigilados: vigilados.count ?? 0 },
      avisos: [...porAviso.values()],
    });
  }

  /* ───────── elegir_plan: paso obligatorio al registrarse. Hoy solo se puede elegir el plan Gratis (Prueba); Pro y Premium se contratan en Retador (plan conjunto) ───────── */
  if (accion === "elegir_plan") {
    if (String(cuerpo?.plan ?? "") !== "TRIAL") return responder({ ok: false, codigo: "plan_no_disponible", error: "Ese plan se contrata en Retador y se aplica aquí al vincular tu cuenta. Elige el plan Gratis para entrar ahora." });
    await servicio.from("User").update({ planElegidoEn: new Date().toISOString() }).eq("id", uid).is("planElegidoEn", null);
    return responder({ ok: true, plan: yo.plan });
  }

  /* ───────── buscar_proveedor: búsqueda en vivo en CJ o AliExpress; no guarda nada en el catálogo ───────── */
  if (accion === "buscar_proveedor") {
    const proveedor = String(cuerpo?.proveedor ?? "");
    if (!FUNCION_DE_PROVEEDOR[proveedor]) return responder({ ok: false, codigo: "datos_invalidos", error: "Elige CJ o AliExpress" });
    const palabra = String(cuerpo?.palabra ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (palabra.length < 2) return responder({ ok: false, codigo: "datos_invalidos", error: "Escribe al menos 2 letras para buscar" });
    const paginasMax = (await capacidadDe(yo.plan, sinLimite, uid)).paginasPorBusqueda;
    const pagina = Math.max(1, Math.floor(Number(cuerpo?.pagina ?? 1)) || 1);
    if (pagina > paginasMax) return responder({ ok: false, codigo: "cuota", error: `Tu plan muestra hasta ${paginasMax} páginas por búsqueda. Prueba con otras palabras o sube de plan para ver más resultados.` });
    // Orden común (cada proveedor lo traduce a su manera): relevancia · ventas · precio_mayor · precio_menor
    const orden = ["ventas", "precio_mayor", "precio_menor"].includes(String(cuerpo?.orden)) ? String(cuerpo.orden) : "relevancia";
    const clave = `${normalizarBusqueda(palabra)}|${pagina}${orden === "relevancia" ? "" : `|${orden}`}`;

    // Marca qué resultados ya están en el catálogo común (así el botón dice «Ya en el catálogo» y abre la ficha)
    const marcar = async (r: any) => {
      const lista: any[] = Array.isArray(r?.resultados) ? r.resultados : [];
      const ids = lista.map((x) => String(x.externalId)).filter(Boolean);
      const { data: ya } = ids.length ? await servicio.from("CatalogItem").select("id,externalId").eq("provider", proveedor).in("externalId", ids) : { data: [] };
      const mapa = new Map((ya ?? []).map((x: any) => [String(x.externalId), String(x.id)]));
      return lista.map((x) => ({ ...x, itemId: mapa.get(String(x.externalId)) ?? null }));
    };
    // «Hay más» también cuando el proveedor da menos por página de lo pedido (AliExpress devuelve unos 20) pero su total dice que quedan
    const hayMasDe = (r: any) => {
      const n = Array.isArray(r?.resultados) ? r.resultados.length : 0;
      const total = Number(r?.total);
      if (pagina >= paginasMax) return false;
      return Boolean(r?.hayMas) || (n > 0 && Number.isFinite(total) && total > pagina * n);
    };
    const publica = async (r: any, extra: Record<string, unknown>) =>
      responder({ ok: true, proveedor, buscado: r?.buscado ?? palabra, pagina, orden, ordenAplicado: r?.ordenAplicado !== false, total: r?.total ?? null, hayMas: hayMasDe(r), resultados: await marcar(r), ...extra });

    const { data: guardada } = await servicio.from("BusquedaProveedor").select("respuesta,creadoEn").eq("proveedor", proveedor).eq("clave", clave).maybeSingle();
    if (guardada && Date.now() - Date.parse(String(guardada.creadoEn)) < CACHE_BUSQUEDA_MS) return await publica(guardada.respuesta, { gastado: 0, desdeCache: true });

    const turno = await servicio.rpc("tomar_turno_proveedor", { p_proveedor: proveedor, p_segundos: 60 });
    if (turno.error || turno.data !== true) return responder({ ok: false, codigo: "ocupado", error: "Hay otra consulta a ese proveedor en curso. Espera unos segundos y vuelve a intentarlo (no se ha gastado nada de tu cupo)." });
    let gastado = false;
    let tipoGastado = "BUSQUEDA";
    try {
      // Cada página que NO sale de la memoria pasa por el contador del servidor. Legado (hoy): solo la página 1 gasta 1 BUSQUEDA.
      // Oferta 2027 (propuesta): cada página nueva gasta 1 PAGINA. Si `consumir_pagina` aún no existe en la base, se hace como hoy.
      if (!sinLimite) {
        const c = await consumirPagina(uid, pagina);
        if (c.error) return responder({ ok: false, codigo: "cuota", error: "No se pudo comprobar tu límite. Inténtalo de nuevo en un momento." });
        if (!c.datos?.permitido) {
          if (c.datos?.motivo === "paginas") return responder({ ok: false, codigo: "cuota", error: `Tu plan muestra hasta ${c.datos.paginasPorBusqueda} páginas por búsqueda. Prueba con otras palabras o sube de plan para ver más resultados.`, cuota: c.datos });
          return responder({ ok: false, codigo: "cuota", error: mensajeDeCuota(c.tipo ?? "BUSQUEDA", c.datos), cuota: c.datos });
        }
        if (c.tipo && !c.datos?.sinGasto) { gastado = true; tipoGastado = c.tipo; }
      }
      const r: any = await llamarProveedorCon(origenLlamada, proveedor, { accion: "buscar", palabra, pagina, tamano: 24, orden });
      const llamadasReales = Number(r?.llamadasACj ?? r?.llamadasAAliExpress ?? 0);
      if (llamadasReales > 0) await servicio.rpc("sumar_llamadas_proveedor", { p_proveedor: proveedor, p_llamadas: llamadasReales, p_rechazos: r?.ok ? 0 : 1 });
      if (!r?.ok) {
        if (gastado) await servicio.rpc("devolver_cuota", { p_user: uid, p_tipo: tipoGastado, p_cantidad: 1 });
        gastado = false;
        return responder({ ...respuestaPublica(r, esAdmin), ok: false, codigo: "proveedor", devuelto: true, ...(esAdmin && r?.forma ? { forma: r.forma } : {}) });
      }
      // Contrato común de conectores (`_compartido/conector.ts`): SOLO se anota en el registro si la respuesta no lo cumple; no cambia nada de lo que se responde
      const fueraDeContrato = problemasBusqueda(r);
      if (fueraDeContrato.length) console.warn(`contrato_conector ${proveedor} buscar: ${fueraDeContrato.length} problemas`, fueraDeContrato.slice(0, 5));
      const guardar = { buscado: r.buscado ?? palabra, total: r.total ?? null, hayMas: Boolean(r.hayMas), ordenAplicado: orden === "relevancia" || r.ordenAplicado !== false, resultados: Array.isArray(r.resultados) ? r.resultados : [] };
      await servicio.from("BusquedaProveedor").upsert({ proveedor, clave, respuesta: guardar, creadoEn: new Date().toISOString() }, { onConflict: "proveedor,clave" });
      // Limpieza barata: las búsquedas de hace más de 2 días ya no sirven
      await servicio.from("BusquedaProveedor").delete().lt("creadoEn", new Date(Date.now() - 2 * 86_400_000).toISOString());
      return await publica(guardar, { gastado: gastado ? 1 : 0, desdeCache: false, ...(esAdmin && !guardar.resultados.length && r?.forma ? { forma: r.forma } : {}) });
    } catch (e) {
      if (gastado) await servicio.rpc("devolver_cuota", { p_user: uid, p_tipo: tipoGastado, p_cantidad: 1 });
      console.error("acciones-usuario", accion, (e as Error)?.message);
      return responder({ ok: false, codigo: "error_interno", error: "El proveedor no respondió a tiempo. No se ha gastado nada de tu cupo; inténtalo de nuevo más tarde." });
    } finally {
      await servicio.rpc("soltar_turno_proveedor", { p_proveedor: proveedor });
    }
  }

  /* ───────── buscar_proveedor_foto: productos parecidos a una foto (solo AliExpress); no guarda nada en el catálogo ───────── */
  if (accion === "buscar_proveedor_foto") {
    const proveedor = "ALIEXPRESS";
    const imagen = String(cuerpo?.imagen ?? "").replace(/^data:image\/[a-z+]+;base64,/i, "");
    // La foto llega ya reducida por el navegador (JPEG de hasta 100 KB ≈ 137 000 caracteres en base64)
    if (imagen.length < 1_000 || imagen.length > 140_000 || !/^[A-Za-z0-9+/=]+$/.test(imagen)) {
      return responder({ ok: false, codigo: "datos_invalidos", error: "La foto no se pudo leer o es demasiado grande. Prueba con otra." });
    }
    const huella = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(imagen)))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const clave = `foto:${huella}`;

    // Ya en el catálogo: por su número o por su foto principal (AliExpress puede dar el MISMO producto con otro número, 3256… en vez de 1005…)
    const claveFoto = (url: unknown) => String(url ?? "").match(/\/kf\/([A-Za-z0-9_-]{10,})\./)?.[1] ?? null;
    const marcar = async (r: any) => {
      const lista: any[] = Array.isArray(r?.resultados) ? r.resultados : [];
      const ids = lista.map((x) => String(x.externalId)).filter(Boolean);
      const { data: porId } = ids.length ? await servicio.from("CatalogItem").select("id,externalId").eq("provider", proveedor).in("externalId", ids) : { data: [] };
      const mapaId = new Map((porId ?? []).map((x: any) => [String(x.externalId), String(x.id)]));
      const claves = [...new Set(lista.map((x) => claveFoto(x.imagen)).filter(Boolean))] as string[];
      const candidatas = claves.flatMap((k) => ["jpg", "png", "webp", "jpeg"].map((ext) => `https://ae01.alicdn.com/kf/${k}.${ext}`));
      const { data: porFoto } = candidatas.length ? await servicio.from("CatalogItem").select("id,images").eq("provider", proveedor).overlaps("images", candidatas) : { data: [] };
      // Solo cuenta si coincide la foto PRINCIPAL (una foto secundaria la pueden compartir vendedores distintos)
      const mapaFoto = new Map<string, string>();
      for (const it of porFoto ?? []) {
        const k = claveFoto((it as any).images?.[0]);
        if (k && !mapaFoto.has(k)) mapaFoto.set(k, String((it as any).id));
      }
      return lista.map((x) => ({ ...x, itemId: mapaId.get(String(x.externalId)) ?? mapaFoto.get(claveFoto(x.imagen) ?? "") ?? null }));
    };
    const publica = async (r: any, extra: Record<string, unknown>) =>
      responder({ ok: true, proveedor, buscado: "foto", pagina: 1, orden: "relevancia", ordenAplicado: true, total: r?.total ?? null, hayMas: false, resultados: await marcar(r), ...extra });

    const { data: guardada } = await servicio.from("BusquedaProveedor").select("respuesta,creadoEn").eq("proveedor", proveedor).eq("clave", clave).maybeSingle();
    if (guardada && Date.now() - Date.parse(String(guardada.creadoEn)) < CACHE_BUSQUEDA_MS) return await publica(guardada.respuesta, { gastado: 0, desdeCache: true });

    const turno = await servicio.rpc("tomar_turno_proveedor", { p_proveedor: proveedor, p_segundos: 60 });
    if (turno.error || turno.data !== true) return responder({ ok: false, codigo: "ocupado", error: "Hay otra consulta a AliExpress en curso. Espera unos segundos y vuelve a intentarlo (no se ha gastado nada de tu cupo)." });
    let gastado = false;
    let tipoGastado = "BUSQUEDA";
    try {
      if (!sinLimite) {
        // Una foto cuenta como la primera página de una búsqueda: 1 BUSQUEDA hoy, 1 PAGINA en la oferta 2027
        const c = await consumirPagina(uid, 1);
        if (c.error) return responder({ ok: false, codigo: "cuota", error: "No se pudo comprobar tu límite. Inténtalo de nuevo en un momento." });
        if (!c.datos?.permitido) return responder({ ok: false, codigo: "cuota", error: mensajeDeCuota(c.tipo ?? "BUSQUEDA", c.datos), cuota: c.datos });
        gastado = true;
        tipoGastado = c.tipo ?? "BUSQUEDA";
      }
      const r: any = await llamarProveedorCon(origenLlamada, proveedor, { accion: "buscar_foto", imagen });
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
      await servicio.from("BusquedaProveedor").upsert({ proveedor, clave, respuesta: guardar, creadoEn: new Date().toISOString() }, { onConflict: "proveedor,clave" });
      return await publica(guardar, { gastado: gastado ? 1 : 0, desdeCache: false });
    } catch (e) {
      if (gastado) await servicio.rpc("devolver_cuota", { p_user: uid, p_tipo: tipoGastado, p_cantidad: 1 });
      console.error("acciones-usuario", accion, (e as Error)?.message);
      return responder({ ok: false, codigo: "error_interno", error: "AliExpress no respondió a tiempo. No se ha gastado nada de tu cupo; inténtalo de nuevo más tarde." });
    } finally {
      await servicio.rpc("soltar_turno_proveedor", { p_proveedor: proveedor });
    }
  }

  /* ── Coste EXACTO de N unidades (v97): producto, envío real de esas N unidades juntas, límite y existencias ── */
  if (accion === "calcular_cantidad") {
    const itemIdC = String(cuerpo?.itemId ?? "");
    const { data: itemC } = await servicio.from("CatalogItem").select("id,provider").eq("id", itemIdC).maybeSingle();
    if (!itemC) return responder({ ok: false, codigo: "producto_no_encontrado", error: "Ese producto ya no está en el catálogo" });
    const provC = itemC.provider === "CJ_DROPSHIPPING" ? "cj" : "aliexpress";
    const cantidad = Math.floor(Number(cuerpo?.cantidad));
    if (!Number.isFinite(cantidad) || cantidad < 1 || cantidad > MAX_CANTIDAD) return responder({ ok: false, codigo: "datos_invalidos", error: `Indica una cantidad entre 1 y ${MAX_CANTIDAD}` });
    const paisPedido = String(cuerpo?.pais ?? "US").toUpperCase().slice(0, 2);
    // Cuba pasa por EE. UU.: el tramo del proveedor es el de EE. UU. (el de EE. UU. → Cuba lo pone Retador por peso)
    const paisC = paisPedido === "CU" ? "US" : paisPedido;
    if (!/^[A-Z]{2}$/.test(paisC)) return responder({ ok: false, codigo: "datos_invalidos", error: "Indica el país (código de 2 letras)" });
    const leerFicha = async () => ((await servicio.from("CatalogItemDetail").select("ficha").eq("itemId", itemIdC).maybeSingle()).data?.ficha as any) ?? null;
    let fichaC = await leerFicha();
    if (!Array.isArray(fichaC?.variantes) || !fichaC.variantes.length) return responder({ ok: false, codigo: "ficha_incompleta", error: "Primero hay que completar la ficha de este producto." });
    let calc = calcularCantidad(fichaC, cuerpo?.variante, cantidad, paisC, provC);
    if (!calc.variante.vid) return responder({ ok: false, codigo: "datos_invalidos", error: calc.motivo ?? "Esa variante no está en la ficha." });
    // ¿Hay que preguntar el envío? Solo si la cantidad se puede y no hay cotización de esas N unidades de menos de 24 h
    const fresco = (() => {
      const e = envioCantidad(fichaC, fichaC.variantes.find((x: any) => String(x?.vid) === calc.variante.vid), cantidad, paisC);
      return Boolean(e && e.actualizado && Date.now() - Date.parse(e.actualizado) < 24 * 3_600_000);
    })();
    let gastado = 0;
    if (!calc.motivo && !fresco) {
      const turnoC = await servicio.rpc("tomar_turno_proveedor", { p_proveedor: itemC.provider, p_segundos: TURNO_SEGUNDOS });
      if (turnoC.error || turnoC.data !== true) return responder({ ok: false, codigo: "ocupado", error: "Hay otra consulta al proveedor en curso. Espera unos segundos y vuelve a intentarlo (no se ha gastado nada de tu cupo)." });
      try {
        if (!sinLimite) {
          const c = await servicio.rpc("consumir_cuota", { p_user: uid, p_tipo: "COTIZACION_ENVIO", p_cantidad: 1 });
          if (c.error) return responder({ ok: false, codigo: "cuota", error: "No se pudo comprobar tu límite. Inténtalo de nuevo en un momento." });
          if (!(c.data as any)?.permitido) return responder({ ok: false, codigo: "cuota", error: mensajeDeCuota("COTIZACION_ENVIO", c.data), cuota: c.data });
          gastado = 1;
        }
        const r: any = await llamarProveedorCon(origenLlamada, itemC.provider, { accion: "envio_variantes", id: itemIdC, vids: [calc.variante.vid], paises: [paisC], cantidad });
        const llamadasReales = Number(r?.llamadasACj ?? r?.llamadasAAliExpress ?? 0);
        if (llamadasReales > 0) await servicio.rpc("sumar_llamadas_proveedor", { p_proveedor: itemC.provider, p_llamadas: llamadasReales, p_rechazos: 0 });
        fichaC = await leerFicha();
        calc = calcularCantidad(fichaC, calc.variante.vid, cantidad, paisC, provC);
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

  /* ── Envío EXACTO de variantes concretas (v95): el envío depende del peso y las medidas de cada variante; nunca se estima ── */
  if (accion === "cotizar_envio_variantes") {
    const itemIdV = String(cuerpo?.itemId ?? "");
    const { data: itemV } = await servicio.from("CatalogItem").select("id,provider").eq("id", itemIdV).maybeSingle();
    if (!itemV) return responder({ ok: false, codigo: "producto_no_encontrado", error: "Ese producto ya no está en el catálogo" });
    const { data: detV } = await servicio.from("CatalogItemDetail").select("ficha").eq("itemId", itemIdV).maybeSingle();
    const fichaV: any = detV?.ficha;
    if (!Array.isArray(fichaV?.variantes) || !fichaV.variantes.length) return responder({ ok: false, codigo: "ficha_incompleta", error: "Primero hay que completar la ficha de este producto." });
    const paisesV = [...new Set<string>((Array.isArray(cuerpo?.paises) ? cuerpo.paises : []).map((p: unknown) => String(p).toUpperCase().slice(0, 2)).map((p: string) => (p === "CU" ? "US" : p)))].filter((p) => /^[A-Z]{2}$/.test(p)).slice(0, MAX_PAISES);
    const idsV = [...new Set<string>((Array.isArray(cuerpo?.variantes) ? cuerpo.variantes : []).map((v: unknown) => String(v)))].slice(0, 100);
    if (!paisesV.length || !idsV.length) return responder({ ok: false, codigo: "datos_invalidos", error: "Indica las variantes y al menos un país" });
    const esCj = itemV.provider === "CJ_DROPSHIPPING";
    const frescaV = (c: { actualizado: string | null }) => c.actualizado !== null && Date.now() - Date.parse(c.actualizado) < 24 * 3_600_000;
    // Lo que falta de verdad: una representante por grupo de gemelas y país sin cotización exacta reciente
    const faltan = (ficha: any) => {
      const pares = new Map<string, { vid: string; pais: string }>();
      for (const id of idsV) {
        const v = varianteDe(ficha, id);
        if (!v?.vid) continue;
        const origenes = esCj ? new Set([...stockPorOrigen(v, "cj").origenes].filter(([, n]) => n > 0).map(([o]) => o)) : null;
        if (origenes && !origenes.size) continue; // sin existencias no se cotiza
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
        if (!(c.data as any)?.permitido) return responder({ ok: false, codigo: "cuota", error: mensajeDeCuota("COTIZACION_ENVIO", c.data), cuota: c.data });
        gastadoV = true;
      }
      const respuesta: any = await llamarProveedorCon(origenLlamada, itemV.provider, {
        accion: "envio_variantes", id: itemIdV, vids: [...new Set(pendientes.map((p) => p.vid))], paises: [...new Set(pendientes.map((p) => p.pais))],
      });
      const llamadasReales = Number(respuesta?.llamadasACj ?? respuesta?.llamadasAAliExpress ?? 0);
      if (llamadasReales > 0) await servicio.rpc("sumar_llamadas_proveedor", { p_proveedor: itemV.provider, p_llamadas: llamadasReales, p_rechazos: 0 });
      // Se cobra solo lo que el proveedor llegó a contestar (con métodos o diciendo que no envía); lo demás se devuelve
      const { data: despues } = await servicio.from("CatalogItemDetail").select("ficha").eq("itemId", itemIdV).maybeSingle();
      const contestadas = respuesta?.ok ? pendientes.filter(({ vid, pais }) => Object.values<any>((despues?.ficha as any)?.envio?.porVariante?.[vid] ?? {}).some((m) => m?.[pais])).length : 0;
      const sinCobrar = cantidadV - contestadas;
      if (gastadoV && sinCobrar > 0) await servicio.rpc("devolver_cuota", { p_user: uid, p_tipo: "COTIZACION_ENVIO", p_cantidad: sinCobrar });
      const quedan = faltan((despues?.ficha as any) ?? fichaV).length;
      return responder({
        ...respuestaPublica(respuesta, esAdmin), gastado: gastadoV ? contestadas : 0, ...(sinCobrar > 0 ? { devuelto: true } : {}),
        sinEnvio: Array.isArray(respuesta?.sinEnvio) ? respuesta.sinEnvio.slice(0, 20) : [], quedanPorCotizar: quedan,
      });
    } catch (e) {
      if (gastadoV) await servicio.rpc("devolver_cuota", { p_user: uid, p_tipo: "COTIZACION_ENVIO", p_cantidad: cantidadV });
      console.error("acciones-usuario", accion, (e as Error)?.message);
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

  // Qué hace falta de verdad (si ya está al día no se llama al proveedor ni se gasta cupo)
  let paisesPendientes: string[] = [];
  let cantidad = 1;
  if (accion === "completar_ficha") {
    const fresca = detalleFicha?.fetchedAt && Date.now() - Date.parse(String(detalleFicha.fetchedAt)) < FICHA_VIGENTE_MS && Array.isArray(detalleFicha?.ficha?.variantes) && detalleFicha.ficha.variantes.length > 0;
    if (fresca) return responder({ ok: true, yaAlDia: true, gastado: 0, mensaje: "La ficha ya estaba completa y al día. No se ha gastado nada de tu cupo" });
  } else {
    if (!detalleFicha || !Array.isArray(detalleFicha.ficha?.variantes) || !detalleFicha.ficha.variantes.length) {
      return responder({ ok: false, codigo: "ficha_incompleta", error: "Primero hay que completar la ficha de este producto." });
    }
    const pedidos: string[] = (Array.isArray(cuerpo?.paises) ? cuerpo.paises : []).map((p: unknown) => String(p).toUpperCase().slice(0, 2)).filter((p: string) => /^[A-Z]{2}$/.test(p));
    const unicos = [...new Set(pedidos)];
    if (!unicos.length) return responder({ ok: false, codigo: "datos_invalidos", error: "Indica al menos un país" });
    if (unicos.length > MAX_PAISES) return responder({ ok: false, codigo: "datos_invalidos", error: `Como máximo ${MAX_PAISES} países cada vez` });
    const hechos = paisesCotizadosVigentes(detalleFicha.ficha);
    paisesPendientes = unicos.filter((p) => !hechos.has(p));
    if (!paisesPendientes.length) return responder({ ok: true, yaAlDia: true, gastado: 0, mensaje: "Esos países ya estaban cotizados y al día. No se ha gastado nada de tu cupo" });
    cantidad = paisesPendientes.length;
  }

  // Un turno por proveedor: nunca dos consultas a la vez contra el mismo
  const turno = await servicio.rpc("tomar_turno_proveedor", { p_proveedor: item.provider, p_segundos: TURNO_SEGUNDOS });
  if (turno.error || turno.data !== true) return responder({ ok: false, codigo: "ocupado", error: "Hay otra consulta al proveedor en curso. Espera unos segundos y vuelve a intentarlo (no se ha gastado nada de tu cupo)." });

  let cupoGastado = false;
  try {
    if (!sinLimite) {
      const c = await servicio.rpc("consumir_cuota", { p_user: uid, p_tipo: tipo, p_cantidad: cantidad });
      if (c.error) return responder({ ok: false, codigo: "cuota", error: "No se pudo comprobar tu límite. Inténtalo de nuevo en un momento." });
      if (!(c.data as any)?.permitido) return responder({ ok: false, codigo: "cuota", error: mensajeDeCuota(tipo, c.data), cuota: c.data });
      cupoGastado = true;
    }
    const respuesta: any = accion === "completar_ficha"
      ? await llamarProveedorCon(origenLlamada, item.provider, { accion: "detalle", ids: [itemId] })
      : await llamarProveedorCon(origenLlamada, item.provider, { accion: "envio", ids: [itemId], paises: paisesPendientes });

    // Se cuentan las llamadas reales que hizo el proveedor (para medir el uso diario de cada uno); si falla el contador no pasa nada
    const llamadasReales = Number(respuesta?.llamadasACj ?? respuesta?.llamadasAAliExpress ?? 0);
    if (llamadasReales > 0) await servicio.rpc("sumar_llamadas_proveedor", { p_proveedor: item.provider, p_llamadas: llamadasReales, p_rechazos: 0 });
    const fallos = (Array.isArray(respuesta?.informe) ? respuesta.informe : []).filter((i: any) => i && i.ok === false);
    const fallo = !respuesta?.ok || (accion === "completar_ficha" && fallos.length > 0);
    if (fallo && cupoGastado) {
      await servicio.rpc("devolver_cuota", { p_user: uid, p_tipo: tipo, p_cantidad: cantidad });
      cupoGastado = false;
      respuesta.devuelto = true;
    }
    // Países que el proveedor no pudo consultar (fallo de red o de límite): no se cobran
    if (!fallo && cupoGastado && accion === "cotizar_envio") {
      const sinHacer = new Set(Object.values(respuesta?.resumen ?? {}).flatMap((r: any) => (Array.isArray(r?.pendientes) ? r.pendientes : [])).map((c: unknown) => String(c).toUpperCase().slice(0, 2))).size;
      if (sinHacer > 0) {
        const devolver = Math.min(sinHacer, cantidad);
        await servicio.rpc("devolver_cuota", { p_user: uid, p_tipo: tipo, p_cantidad: devolver });
        return responder({ ...respuestaPublica(respuesta, esAdmin), gastado: cantidad - devolver, devuelto: true });
      }
    }
    return responder({ ...respuestaPublica(respuesta, esAdmin), gastado: cupoGastado ? cantidad : 0 });
  } catch (e) {
    if (cupoGastado) await servicio.rpc("devolver_cuota", { p_user: uid, p_tipo: tipo, p_cantidad: cantidad });
    console.error("acciones-usuario", accion, (e as Error)?.message);
    return responder({ ok: false, codigo: "error_interno", error: "El proveedor no respondió a tiempo. No se ha gastado nada de tu cupo; inténtalo de nuevo más tarde." });
  } finally {
    await servicio.rpc("soltar_turno_proveedor", { p_proveedor: item.provider });
  }
});
