/**
 * Buscador en vivo de CJ y AliExpress (datos reales). La app solo habla con la puerta central `acciones-usuario`
 * (acción `buscar_proveedor`), que comprueba el cupo del plan, reutiliza las búsquedas de las últimas 24 horas y
 * llama a la función del proveedor elegido. Nada se guarda en el catálogo hasta que el usuario pulsa «Añadir».
 */
import { supabase } from '../supabase/cliente';

export type ProveedorBusqueda = 'CJ_DROPSHIPPING' | 'ALIEXPRESS';
/** Orden común: cada proveedor lo traduce a su manera en su propia función */
export type OrdenBusqueda = 'relevancia' | 'ventas' | 'precio_mayor' | 'precio_menor';

export interface ResultadoBusqueda {
  externalId: string;
  titulo: string;
  imagen: string | null;
  precioUsd: number | null;
  /** CJ: tiendas que lo tienen listado · AliExpress: unidades vendidas */
  popularidad: number | null;
  valoracion?: number | null;
  categoria: string | null;
  stock: number | null;
  url: string;
  /** Si ya está en el catálogo común, su identificador (abre la ficha) */
  itemId: string | null;
  /** De qué proveedor viene (en «Los dos» salen mezclados) */
  proveedor: ProveedorBusqueda;
}

export interface PaginaBusqueda {
  proveedor: ProveedorBusqueda;
  buscado: string;
  pagina: number;
  total: number | null;
  hayMas: boolean;
  resultados: ResultadoBusqueda[];
  /** false = el proveedor no admitió el orden pedido y devolvió su orden normal */
  ordenAplicado: boolean;
  gastado: number;
  desdeCache: boolean;
}

export interface CupoBusqueda {
  ilimitado: boolean;
  restanteMes: number | null;
  restanteDia: number | null;
  /** Productos que el plan deja elegir A LA VEZ (para añadir al catálogo y para publicar varios en Retador). */
  tanda: number;
  /** Páginas que muestra cada búsqueda en este plan (bajar para ver más no gasta del plan). */
  paginas: number;
  /** Productos que aún puede añadir al catálogo (null = el servidor no lo informó). `total` = el plan de prueba no se renueva. */
  anadir: { restanteVentana: number; restanteDia: number; total: boolean } | null;
}

/** Lo más prudente mientras no se sabe el plan (lo del plan de prueba). */
export const TANDA_POR_DEFECTO = 5;

async function invocar<T>(cuerpo: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase().functions.invoke('acciones-usuario', { body: cuerpo });
  if (error) {
    const respuesta = (error as { context?: Response }).context;
    if (respuesta && typeof respuesta.json === 'function') {
      const c = await respuesta.json().catch(() => null);
      if (c?.error) throw new Error(String(c.error));
    }
    throw new Error('No se pudo contactar con el servidor. Comprueba tu conexión y vuelve a intentarlo.');
  }
  if (!data?.ok) throw new Error(String(data?.error ?? 'La búsqueda no se pudo completar.'));
  return data as T;
}

export async function buscarEnProveedor(proveedor: ProveedorBusqueda, palabra: string, pagina = 1, orden: OrdenBusqueda = 'relevancia'): Promise<PaginaBusqueda> {
  const d = await invocar<any>({ accion: 'buscar_proveedor', proveedor, palabra, pagina, orden });
  return {
    proveedor,
    buscado: String(d.buscado ?? palabra),
    pagina: Number(d.pagina ?? pagina),
    total: typeof d.total === 'number' ? d.total : null,
    hayMas: Boolean(d.hayMas),
    resultados: (Array.isArray(d.resultados) ? d.resultados : []).map((r: any) => ({
      externalId: String(r.externalId),
      titulo: String(r.titulo ?? ''),
      imagen: r.imagen ?? null,
      precioUsd: typeof r.precioUsd === 'number' ? r.precioUsd : null,
      popularidad: typeof r.popularidad === 'number' ? r.popularidad : null,
      valoracion: typeof r.valoracion === 'number' ? r.valoracion : null,
      categoria: r.categoria ?? null,
      stock: typeof r.stock === 'number' ? r.stock : null,
      url: String(r.url ?? ''),
      itemId: r.itemId ?? null,
      proveedor,
    })),
    ordenAplicado: d.ordenAplicado !== false,
    gastado: Number(d.gastado ?? 0),
    desdeCache: Boolean(d.desdeCache),
  };
}

/**
 * Productos PARECIDOS a una foto. Solo AliExpress: CJ no ofrece a las aplicaciones buscar por foto. Cuenta como una búsqueda
 * del plan; la misma foto en 24 horas no gasta. `base64` es la foto ya reducida (ver `reducir-foto.ts`). Los resultados
 * llegan SIN precio: el que da AliExpress con una foto es de oferta, no el coste real (sale de la ficha al añadirlo).
 */
export async function buscarPorFoto(base64: string): Promise<PaginaBusqueda> {
  const d = await invocar<any>({ accion: 'buscar_proveedor_foto', imagen: base64 });
  const proveedor: ProveedorBusqueda = 'ALIEXPRESS';
  return {
    proveedor,
    buscado: 'foto',
    pagina: 1,
    total: typeof d.total === 'number' ? d.total : null,
    hayMas: false,
    resultados: (Array.isArray(d.resultados) ? d.resultados : []).map((r: any) => ({
      externalId: String(r.externalId),
      titulo: String(r.titulo ?? ''),
      imagen: r.imagen ?? null,
      precioUsd: null,
      popularidad: typeof r.popularidad === 'number' ? r.popularidad : null,
      valoracion: typeof r.valoracion === 'number' ? r.valoracion : null,
      categoria: r.categoria ?? null,
      stock: null,
      url: String(r.url ?? ''),
      itemId: r.itemId ?? null,
      proveedor,
    })),
    ordenAplicado: true,
    gastado: Number(d.gastado ?? 0),
    desdeCache: Boolean(d.desdeCache),
  };
}

/** Lo que le queda al usuario de su cupo de búsquedas (lo cuenta el servidor). */
export async function cupoBusqueda(): Promise<CupoBusqueda> {
  const d = await invocar<any>({ accion: 'uso' });
  const b = d?.limites?.BUSQUEDA;
  const i = d?.limites?.IMPORTACION;
  const cap = d?.capacidad ?? {};
  return {
    ilimitado: Boolean(d?.ilimitado),
    restanteMes: typeof b?.restanteVentana === 'number' ? b.restanteVentana : null,
    restanteDia: typeof b?.restanteDia === 'number' ? b.restanteDia : null,
    tanda: Number.isInteger(cap.productosPorTanda) && cap.productosPorTanda > 0 ? cap.productosPorTanda : TANDA_POR_DEFECTO,
    paginas: Number.isInteger(cap.paginasPorBusqueda) && cap.paginasPorBusqueda > 0 ? cap.paginasPorBusqueda : 3,
    anadir: typeof i?.restanteVentana === 'number' && typeof i?.restanteDia === 'number' ? { restanteVentana: i.restanteVentana, restanteDia: i.restanteDia, total: i.ventana === 'TOTAL' } : null,
  };
}

/**
 * Cotiza el envío de un producto del catálogo a esos países por la puerta central (con el cupo del plan; lo que ya está
 * cotizado y al día no gasta nada). Devuelve el mensaje del servidor.
 */
export async function cotizarEnvio(itemId: string, paises: string[]): Promise<string> {
  const d = await invocar<any>({ accion: 'cotizar_envio', itemId, paises });
  return String(d?.mensaje ?? 'Envío cotizado');
}

/**
 * Completa la ficha de un producto del catálogo por la puerta central (con el cupo del plan; una ficha al día no gasta nada).
 * Si el proveedor rechazó el producto, lanza el motivo real (la puerta devuelve «ok» con el informe de cada producto).
 */
export async function completarFicha(itemId: string): Promise<string> {
  const d = await invocar<any>({ accion: 'completar_ficha', itemId });
  const fallo = (Array.isArray(d?.informe) ? d.informe : []).find((i: any) => i && i.ok === false);
  if (fallo) throw new Error(String(fallo.error ?? 'El proveedor no devolvió la ficha de este producto.'));
  return String(d?.mensaje ?? 'Ficha completada');
}

export interface CupoPreparar {
  ilimitado: boolean;
  fichas: { restanteVentana: number; restanteDia: number } | null;
  cotizaciones: { restanteVentana: number; restanteDia: number } | null;
}

/** Lo que le queda al usuario para completar fichas y cotizar envíos (lo cuenta el servidor). */
export async function cupoPreparar(): Promise<CupoPreparar> {
  const d = await invocar<any>({ accion: 'uso' });
  const leer = (x: any) => (typeof x?.restanteVentana === 'number' && typeof x?.restanteDia === 'number' ? { restanteVentana: x.restanteVentana, restanteDia: x.restanteDia } : null);
  return { ilimitado: Boolean(d?.ilimitado), fichas: leer(d?.limites?.FICHA), cotizaciones: leer(d?.limites?.COTIZACION_ENVIO) };
}

/** Orden en el que «Los dos» pregunta a los proveedores: de uno en uno, nunca a la vez. */
export const PROVEEDORES_EN_SERIE: ProveedorBusqueda[] = ['ALIEXPRESS', 'CJ_DROPSHIPPING'];

/** Clave única de un resultado (el mismo número de producto podría existir en dos proveedores). */
export const claveResultado = (r: Pick<ResultadoBusqueda, 'proveedor' | 'externalId'>) => `${r.proveedor}:${r.externalId}`;

export type ResultadoDeProveedor = { proveedor: ProveedorBusqueda; pagina: PaginaBusqueda | null; error: string | null };

/**
 * Busca en varios proveedores EN SERIE (uno detrás de otro, nunca a la vez), con el mismo cupo y la misma caché que la
 * búsqueda de uno: cada proveedor gasta su propia búsqueda la primera vez y nada si se repite en 24 horas o se baja de
 * página. Si uno falla, los demás siguen y su error se devuelve aparte.
 */
export async function buscarEnSerie(
  peticiones: { proveedor: ProveedorBusqueda; pagina: number }[],
  palabra: string,
  buscarUno: typeof buscarEnProveedor = buscarEnProveedor,
): Promise<ResultadoDeProveedor[]> {
  const salida: ResultadoDeProveedor[] = [];
  for (const { proveedor, pagina } of peticiones) {
    try {
      salida.push({ proveedor, pagina: await buscarUno(proveedor, palabra, pagina), error: null });
    } catch (e) {
      salida.push({ proveedor, pagina: null, error: (e as Error).message });
    }
  }
  return salida;
}

/**
 * Junta los resultados de varios proveedores intercalándolos (1.º de uno, 1.º del otro…), sin repetir. NO agrupa «el
 * mismo producto» de dos proveedores: no comparten un código común y juntarlos por parecido del título podría mezclar
 * productos distintos.
 */
export function intercalar(listas: ResultadoBusqueda[][]): ResultadoBusqueda[] {
  const salida: ResultadoBusqueda[] = [];
  const vistos = new Set<string>();
  const largo = Math.max(0, ...listas.map((l) => l.length));
  for (let i = 0; i < largo; i++) {
    for (const l of listas) {
      const r = l[i];
      if (r && !vistos.has(claveResultado(r))) {
        vistos.add(claveResultado(r));
        salida.push(r);
      }
    }
  }
  return salida;
}

export interface CosteCantidad {
  cantidad: number;
  sePuede: boolean;
  motivo: string | null;
  maximo: number | null;
  limiteProveedor: number | null;
  existencias: number | null;
  costeUnidadUsd: number | null;
  costeProductoUsd: number | null;
  precioVolumenAnunciado: { desde: number; precio: number } | null;
  envio: { pais: string; metodos: { etiqueta: string; precio_usd: number; dias_min: number; dias_max: number; predeterminada: boolean }[] } | null;
  totalUsd: number | null;
  paisPedido: string;
}

/**
 * Coste EXACTO de comprar N unidades de una variante (v97): N × el precio real de una unidad + el envío real de esas N juntas (el
 * proveedor lo cotiza para esa cantidad; nunca N veces el de una), con el límite real por pedido y las existencias. Gasta 1 cotización
 * del plan solo si hay que preguntar el envío (lo cotizado en 24 h no gasta); si la cantidad no se puede, lo dice sin gastar.
 */
export async function calcularCantidad(itemId: string, variante: string, cantidad: number, pais: string): Promise<CosteCantidad> {
  return invocar<CosteCantidad>({ accion: 'calcular_cantidad', itemId, variante, cantidad, pais });
}
