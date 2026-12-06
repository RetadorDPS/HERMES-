/**
 * Cuentas de Retador compartidas entre la app (src/lib/retador/precios.ts) y las funciones del servidor.
 * Archivo SIN dependencias: se importa tal cual desde Next y desde Deno.
 *
 * Todo en USD (moneda de los productos de proveedor en Retador). Las tarifas NUNCA se copian a mano:
 * llegan de `dropship-config` de Retador. Si falta un dato real (peso, envío al hub, tarifa), no se
 * calcula y se dice qué falta; jamás se rellena con un valor supuesto.
 */
const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export const GRAMOS_POR_LIBRA = 453.592;

export interface TarifasRetador {
  hubUsdPorLibra: number;
  diasHubCuba: [number, number];
  comisionPctGanancia: number;
  pasarelaPct: number;
  pasarelaFijaUsd: number;
  /** Quién paga la pasarela de pago. «retador»: sale de lo que retiene Retador y al vendedor no se le descuenta nada. Si no lo dice se asume al vendedor (lo más prudente). */
  pasarelaACargo?: 'vendedor' | 'comprador' | 'retador';
  /**
   * Sobre qué se calcula la comisión de Retador: «precio_venta_menos_costo_producto» (valor real de Retador: precio de venta menos el costo
   * del producto del proveedor, sin envío) o «precio_venta_menos_costo_cuba» (menos el coste puesto en Cuba). Si no lo dice se usa el producto,
   * que da la comisión más alta y por tanto el neto más prudente.
   */
  comisionBase?: 'precio_venta_menos_costo_producto' | 'precio_venta_menos_costo_cuba' | 'precio_venta_menos_costo_producto_menos_pasarela';
  /**
   * Ganancia mínima por unidad que exige Retador (USD). Si viene, rige el contrato v1.3: el precio mínimo es el del Importador de Retador
   * (costo del producto + pasarela fija + esta ganancia, entre 1 − pasarela %), el envío va aparte y la pasarela se calcula sobre el total cobrado.
   * Si no viene, rigen las cuentas de la versión 1 del contrato (coste puesto en Cuba).
   */
  gananciaMinimaRetadorUsd?: number;
}

/** ¿Las tarifas de Retador siguen el contrato v1.3? (solo si Retador informa su ganancia mínima). */
export const esContratoV13 = (t: TarifasRetador | null | undefined): boolean =>
  Boolean(t) && typeof t!.gananciaMinimaRetadorUsd === 'number' && Number.isFinite(t!.gananciaMinimaRetadorUsd) && t!.gananciaMinimaRetadorUsd >= 0;

export interface EntradaCoste {
  /** Coste de la variante que cobra el proveedor (USD). */
  costeUsd: number | null | undefined;
  /** Envío real proveedor → hub de EE. UU. (USD), de una cotización del proveedor. */
  envioHubUsd: number | null | undefined;
  /** Peso real de la variante en gramos. */
  pesoGramos: number | null | undefined;
  tarifas: TarifasRetador | null | undefined;
}

export interface CostePuestoEnCuba {
  producto: number;
  envioHub: number;
  hubCuba: number;
  total: number;
  /** Verdadero si el envío NO se pudo estimar (falta la cotización al hub o el peso): envioHub y hubCuba van a 0 solo como «sin dato»; Retador cotiza el envío real al comprar. */
  sinEnvio?: boolean;
}

const esNumero = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;

/**
 * Peso que no es creíble para lo que cuesta el producto: los proveedores a veces dejan un peso de relleno (CJ pone 100 g a un sofá de 525 USD).
 * Con un peso así el envío por peso sale ridículamente barato y el vendedor o Retador pierden dinero. No se inventa un peso: se marca como NO FIABLE
 * y quien publica debe confirmarlo. Umbral prudente: hasta 150 g y a partir de 100 USD de costo (un producto de ese precio no pesa tan poco).
 * Devuelve el motivo en español, o null si el peso es creíble o no hay dato.
 */
export const PESO_DUDOSO_MAX_G = 150;
export const PESO_DUDOSO_COSTE_MIN_USD = 100;
export function motivoPesoDudoso(pesoGramos: number | null | undefined, costeUsd: number | null | undefined): string | null {
  if (!esNumero(pesoGramos) || pesoGramos <= 0 || !esNumero(costeUsd)) return null;
  if (pesoGramos <= PESO_DUDOSO_MAX_G && costeUsd >= PESO_DUDOSO_COSTE_MIN_USD) return `${pesoGramos} g para un producto que cuesta ${costeUsd.toFixed(2)} USD`;
  return null;
}

/** Qué datos reales faltan para calcular el coste puesto en Cuba (lista vacía = se puede calcular). */
export function datosQueFaltan(e: EntradaCoste): string[] {
  const falta: string[] = [];
  if (!esNumero(e.costeUsd)) falta.push('coste de la variante');
  if (!esNumero(e.envioHubUsd)) falta.push('envío del proveedor al hub de EE. UU.');
  if (!esNumero(e.pesoGramos) || e.pesoGramos <= 0) falta.push('peso real');
  if (!e.tarifas || !esNumero(e.tarifas.hubUsdPorLibra)) falta.push('tarifa hub→Cuba de Retador');
  return falta;
}

/** Producto + tramo al hub + tramo hub→Cuba (peso real × tarifa por libra). Null si falta algún dato real. */
export function costePuestoEnCuba(e: EntradaCoste): CostePuestoEnCuba | null {
  if (datosQueFaltan(e).length) return null;
  const producto = round2(e.costeUsd as number);
  const envioHub = round2(e.envioHubUsd as number);
  const hubCuba = round2(((e.pesoGramos as number) / GRAMOS_POR_LIBRA) * (e.tarifas as TarifasRetador).hubUsdPorLibra);
  return { producto, envioHub, hubCuba, total: round2(producto + envioHub + hubCuba) };
}

/**
 * Qué falta para PUBLICAR una variante. Con el contrato v1.3 el envío va aparte (lo cotiza Retador al comprar) y el precio mínimo no lo incluye,
 * así que publicar solo exige el coste de la variante; peso y envío al hub solo sirven para estimar el neto. Con la versión 1 del contrato siguen siendo obligatorios.
 */
export function faltanParaPublicar(e: EntradaCoste): string[] {
  const dudoso = motivoPesoDudoso(e.pesoGramos, e.costeUsd);
  if (dudoso) return [`un peso creíble del proveedor (informa ${dudoso}); sin él el envío saldría mucho más barato de lo real`];
  if (esContratoV13(e.tarifas)) return esNumero(e.costeUsd) ? [] : ['coste de la variante'];
  return datosQueFaltan(e);
}

/** Coste con el que se publica: el completo si hay datos para estimarlo; con el contrato v1.3, solo el del producto marcado «sinEnvio». */
export function costeParaPublicar(e: EntradaCoste): CostePuestoEnCuba | null {
  if (motivoPesoDudoso(e.pesoGramos, e.costeUsd)) return null; // peso no fiable: no se calcula ningún envío ni se publica
  const completo = costePuestoEnCuba(e);
  if (completo) return completo;
  if (esContratoV13(e.tarifas) && esNumero(e.costeUsd)) {
    const producto = round2(e.costeUsd);
    return { producto, envioHub: 0, hubCuba: 0, total: producto, sinEnvio: true };
  }
  return null;
}

export interface Liquidacion {
  precio: number;
  coste: number;
  ganancia: number;
  comision: number;
  pasarela: number;
  /** Beneficio que realmente queda al vendedor. */
  neto: number;
  /** Beneficio neto sobre el precio de venta (%). */
  margenNetoPct: number;
}

/** Coste que se descuenta al calcular la ganancia: el del producto (valor real de Retador) o el puesto en Cuba si Retador así lo declara. */
function costeBase(costeTotal: number, costeProducto: number | undefined, t: TarifasRetador): number {
  if (t.comisionBase === 'precio_venta_menos_costo_cuba' || costeProducto === undefined) return costeTotal;
  return costeProducto;
}

/** Cuánto de la pasarela de pago sale del bolsillo del vendedor (0 si la paga el comprador o Retador). */
function pasarelaDelVendedor(precio: number, t: TarifasRetador): number {
  if (t.pasarelaACargo === 'comprador' || t.pasarelaACargo === 'retador') return 0;
  return round2(precio * (t.pasarelaPct / 100) + t.pasarelaFijaUsd);
}

/**
 * Lo que queda al vendedor por unidad: (precio − costo base) − comisión de Retador − pasarela si la paga él.
 * Con el reparto real de Retador es (precio − costo del producto) × (1 − comisión %); el envío lo paga el comprador aparte.
 */
export function liquidacion(precio: number, costeTotal: number, t: TarifasRetador, costeProducto?: number): Liquidacion {
  if (esContratoV13(t)) return liquidacionV13(precio, costeTotal, t, costeProducto);
  const base = costeBase(costeTotal, costeProducto, t);
  const ganancia = round2(precio - base);
  const comision = round2(Math.max(0, ganancia) * (t.comisionPctGanancia / 100));
  const pasarela = round2(precio * (t.pasarelaPct / 100) + t.pasarelaFijaUsd);
  const neto = round2(ganancia - comision - pasarelaDelVendedor(precio, t));
  return { precio: round2(precio), coste: round2(base), ganancia, comision, pasarela, neto, margenNetoPct: precio > 0 ? round2((neto / precio) * 100) : 0 };
}

/** Quién paga la pasarela según Retador. Si no lo dice, se asume al vendedor (lo más prudente). */
const pasarelaLaPagaElVendedor = (t: TarifasRetador): boolean => t.pasarelaACargo !== 'retador' && t.pasarelaACargo !== 'comprador';

/**
 * Contrato v1.3. Por unidad:
 *   envío cobrado = lo que paga el comprador aparte (aquí, el estimado: coste puesto en Cuba − costo del producto)
 *   pasarela      = round((precio + envío) × pasarela % + pasarela fija, 2)      ← sobre el TOTAL cobrado
 *   base          = (precio − costo del producto) − pasarela                     ← si la pasarela es del vendedor
 *   comisión      = round(max(0, base) × comisión %, 2)
 *   neto          = base − comisión
 * Con la pasarela a cargo de Retador o del comprador no se descuenta nada: neto = (precio − costo del producto) × (1 − comisión %).
 * El neto puede salir negativo (Retador lo recortaría a 0): aquí se deja visible para no publicar nunca con pérdida.
 */
function liquidacionV13(precio: number, costeTotal: number, t: TarifasRetador, costeProducto?: number): Liquidacion {
  const producto = costeProducto ?? costeTotal;
  const envio = costeProducto === undefined ? 0 : Math.max(0, round2(costeTotal - costeProducto));
  const ganancia = round2(precio - producto);
  const pasarela = round2((precio + envio) * (t.pasarelaPct / 100) + t.pasarelaFijaUsd);
  const descuenta = pasarelaLaPagaElVendedor(t);
  const antesDeComision = descuenta && t.comisionBase === 'precio_venta_menos_costo_producto_menos_pasarela';
  const base = round2(ganancia - (antesDeComision ? pasarela : 0));
  const comision = round2(Math.max(0, base) * (t.comisionPctGanancia / 100));
  const neto = round2(base - comision - (descuenta && !antesDeComision ? pasarela : 0));
  return { precio: round2(precio), coste: round2(producto), ganancia, comision, pasarela, neto, margenNetoPct: precio > 0 ? round2((neto / precio) * 100) : 0 };
}

/** Redondea hacia arriba al céntimo sin que un error de coma flotante suba un céntimo de más. */
const techoCentimo = (n: number): number => Math.ceil(Number((n * 100).toFixed(6))) / 100;

/**
 * Precio mínimo del contrato v1.3: el MISMO que el Importador de Retador, `ceil((costo + pasarela fija + ganancia mínima) / (1 − pasarela %) × 100) / 100`.
 * El envío no entra. Además se exige que, con el envío estimado, el vendedor no pierda con la pasarela sobre el total cobrado (nunca se publica con pérdida).
 */
function precioMinimoV13(costeTotal: number, t: TarifasRetador, costeProducto?: number): number {
  const producto = costeProducto ?? costeTotal;
  const g = t.pasarelaPct / 100;
  const minimoRetador = techoCentimo((producto + t.pasarelaFijaUsd + (t.gananciaMinimaRetadorUsd as number)) / (1 - g));
  if (!pasarelaLaPagaElVendedor(t)) return minimoRetador;
  const envio = costeProducto === undefined ? 0 : Math.max(0, costeTotal - costeProducto);
  const sinPerdida = techoCentimo((producto + envio * g + t.pasarelaFijaUsd) / (1 - g));
  return Math.max(minimoRetador, sinPerdida);
}

/**
 * Precio mínimo: el mayor entre lo que exige Retador (el coste puesto en Cuba) y el precio con el que el vendedor deja de perder dinero.
 */
export function precioMinimoSinPerdida(costeTotal: number, t: TarifasRetador, costeProducto?: number): number {
  if (esContratoV13(t)) return precioMinimoV13(costeTotal, t, costeProducto);
  const base = costeBase(costeTotal, costeProducto, t);
  const k = t.comisionPctGanancia / 100;
  const vendedorPaga = t.pasarelaACargo === 'vendedor' || t.pasarelaACargo === undefined;
  const g = vendedorPaga ? t.pasarelaPct / 100 : 0;
  const f = vendedorPaga ? t.pasarelaFijaUsd : 0;
  const denominador = 1 - k - g;
  const sinPerdida = denominador <= 0 ? Number.POSITIVE_INFINITY : Math.ceil(((base * (1 - k) + f) / denominador) * 100) / 100;
  return Math.max(sinPerdida, Math.ceil(costeTotal * 100) / 100);
}

/**
 * Lo que queda al vendedor CONTANDO el envío: el neto de Retador menos el envío estimado (proveedor → hub → destino).
 * Retador calcula su neto SIN el envío porque se lo cobra al comprador aparte; mientras Retador no confirme que ese dinero le llega
 * íntegro al vendedor, esta es la cifra prudente (la que sigue siendo verdad aunque el envío saliera de su bolsillo).
 * Sin envío estimado (0) coincide con el neto de Retador.
 */
export function netoContandoEnvio(netoRetador: number, envioEstimado: number): number {
  return round2(netoRetador - Math.max(0, envioEstimado));
}

/**
 * Precio mínimo con el que el vendedor NO pierde dinero contando el envío (neto contando el envío ≥ 0). Se busca el menor precio al
 * céntimo con el que `liquidacion` menos el envío no es negativo (el neto crece con el precio, así que vale una búsqueda binaria).
 * Nunca baja del mínimo de Retador.
 */
export function precioMinimoContandoEnvio(costeTotal: number, t: TarifasRetador, costeProducto: number): number {
  const envio = Math.max(0, round2(costeTotal - costeProducto));
  const suelo = precioMinimoSinPerdida(costeTotal, t, costeProducto);
  if (envio === 0) return suelo;
  const sirve = (precio: number) => liquidacion(precio, costeTotal, t, costeProducto).neto - envio >= 0;
  let bajo = Math.round(suelo * 100);
  let alto = Math.max(bajo, Math.round((costeTotal + envio + 5) * 100));
  while (!sirve(alto / 100) && alto < 100_000_000) alto *= 2; // por si la comisión es muy alta
  while (bajo < alto) {
    const medio = Math.floor((bajo + alto) / 2);
    if (sirve(medio / 100)) alto = medio;
    else bajo = medio + 1;
  }
  return Math.max(suelo, bajo / 100);
}

/**
 * Cómo se fijó el precio de un producto publicado:
 *  - 'producto' (productos nuevos, decisión del 9/11/2026): el precio es SOLO el del producto. El comprador paga además el envío en Retador
 *    y Retador lo gestiona: no sale del bolsillo del vendedor. Rige el mínimo de Retador y la regla de margen se aplica al costo del producto.
 *  - 'total' (los publicados antes): el precio ya cubría el envío estimado. Rige el mínimo prudente contando el envío.
 */
export type BasePrecio = 'producto' | 'total';

/** Precio mínimo según cómo se fijó el precio del producto. */
export function precioMinimoPorBase(base: BasePrecio, costeTotal: number, t: TarifasRetador, costeProducto: number): number {
  return base === 'producto' ? precioMinimoSinPerdida(costeTotal, t, costeProducto) : precioMinimoContandoEnvio(costeTotal, t, costeProducto);
}

/**
 * Contrato 1.8 de Retador, «envío incluido» en un país: el comprador de ese país NO paga envío aparte y Retador paga el envío con lo cobrado.
 * Ganancia del vendedor = (precio − costo del producto − envío real − pasarela) × (1 − comisión), con la pasarela sobre lo cobrado (solo el precio)
 * si la paga el vendedor. Se deja visible un neto negativo para no activarlo nunca con pérdida.
 */
export function liquidacionEnvioIncluido(precio: number, costeProducto: number, envio: number, t: TarifasRetador): { neto: number; pasarela: number; comision: number; envio: number } {
  const pasarela = pasarelaLaPagaElVendedor(t) ? round2(precio * (t.pasarelaPct / 100) + t.pasarelaFijaUsd) : 0;
  const base = round2(precio - costeProducto - Math.max(0, envio) - pasarela);
  const comision = round2(Math.max(0, base) * (t.comisionPctGanancia / 100));
  return { neto: round2(base - comision), pasarela, comision, envio: round2(Math.max(0, envio)) };
}

/** Países admitidos en `envio_incluido` (2 letras en mayúscula, sin repetir, como mucho 20). Devuelve null si la lista no es válida. */
export function paisesEnvioIncluido(v: unknown): string[] | null {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > 20) return null;
  const lista = [...new Set(v.map((x) => String(x ?? '').trim().toUpperCase()))];
  return lista.every((p) => /^[A-Z]{2}$/.test(p)) ? lista : null;
}

/** Precio mínimo para no perder con el envío incluido a un país: (costo + envío + pasarela fija) ÷ (1 − pasarela %), y nunca bajo el mínimo de Retador. */
export function precioMinimoEnvioIncluido(costeProducto: number, envio: number, t: TarifasRetador, minimoRetador = 0): number {
  const g = pasarelaLaPagaElVendedor(t) ? t.pasarelaPct / 100 : 0;
  const f = pasarelaLaPagaElVendedor(t) ? t.pasarelaFijaUsd : 0;
  const sinPerdida = g >= 1 ? Number.POSITIVE_INFINITY : techoCentimo((costeProducto + Math.max(0, envio) + f) / (1 - g));
  return Math.max(minimoRetador, sinPerdida);
}

/**
 * ENVÍO GRATIS = SUMAR EL ENVÍO AL PRECIO (decisión de Daniel, 06/12/2026). El vendedor no regala nada de su ganancia: el envío
 * EXACTO de esa variante a ese país se suma al precio del producto y el comprador lo ve como «Envío gratis». Devuelve el precio
 * publicado más bajo (al céntimo) con el que al vendedor le queda EXACTAMENTE lo mismo o más que vendiendo a `precioProducto`
 * con el envío aparte (si la pasarela la paga el vendedor, también se compensa la pasarela sobre lo sumado).
 */
export function precioConEnvioSumado(precioProducto: number, costeProducto: number, envio: number, t: TarifasRetador): { precio: number; neto: number; netoSinEnvio: number } {
  const objetivo = liquidacion(precioProducto, costeProducto, t, costeProducto).neto;
  const e = Math.max(0, round2(envio));
  const vale = (p: number) => liquidacionEnvioIncluido(p, costeProducto, e, t).neto >= objetivo;
  let bajo = Math.round((precioProducto + e) * 100);
  let alto = bajo;
  while (!vale(alto / 100) && alto < 100_000_000) alto = alto + Math.max(1, Math.round(alto * 0.05));
  while (bajo < alto) {
    const medio = Math.floor((bajo + alto) / 2);
    if (vale(medio / 100)) alto = medio;
    else bajo = medio + 1;
  }
  const precio = alto / 100;
  return { precio, neto: liquidacionEnvioIncluido(precio, costeProducto, e, t).neto, netoSinEnvio: objetivo };
}
