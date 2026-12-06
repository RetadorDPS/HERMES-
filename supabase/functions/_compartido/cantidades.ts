/**
 * Coste EXACTO de comprar N unidades de una variante (v97, decisión de Daniel: «vale tanto y punto»). Archivo SIN dependencias
 * de red ni de base de datos: recibe la ficha ya guardada (se prueba en Node y corre en Deno).
 *
 *  · Producto: N × el precio de UNA unidad que cobra la API del proveedor. AliExpress anuncia a veces precios por volumen
 *    (`preciosVolumen`); se enseñan, pero NO se descuentan del coste hasta comprobarlos en una compra real: el coste que se usa
 *    es siempre el más alto de los dos, así nunca se promete un margen que no existe.
 *  · Envío: la cotización REAL del proveedor para esas N unidades juntas (no N veces la de una). Si no existe, «por cotizar».
 *  · Límite: el tope real de unidades por pedido que informa AliExpress (`limiteCompra`; si se pide más, AliExpress rechaza el
 *    pedido) y las existencias reales. Sin dato de límite, no hay tope del proveedor (nunca se supone 1).
 */
import { opcionesQueCompensan, cotizacionValePara, envioExactoDeVariante, varianteDe } from "./opciones-envio.ts";
import { stockPorOrigen } from "./retador-stock.ts";

export const MAX_CANTIDAD = 99;
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export interface CalculoCantidad {
  cantidad: number;
  variante: { vid: string | null; sku: string | null; nombre: string };
  /** Tope de unidades por pedido: el menor entre el límite del proveedor y sus existencias (null = sin tope conocido). */
  maximo: number | null;
  limiteProveedor: number | null;
  existencias: number | null;
  sePuede: boolean;
  motivo: string | null;
  costeUnidadUsd: number | null;
  costeProductoUsd: number | null;
  /** Precio por volumen que anuncia AliExpress para esta cantidad (informativo, no se descuenta). */
  precioVolumenAnunciado: { desde: number; precio: number } | null;
  /** Métodos de envío REALES para esas N unidades (los que compensan; el primero, el más barato). null = por cotizar. */
  envio: { pais: string; metodos: ReturnType<typeof opcionesQueCompensan>; cotizadoEn: string | null } | null;
  totalUsd: number | null;
}

/** Existencias reales de una variante (CJ: almacén + fábrica; AliExpress: las de la variante). null = no se sabe. */
export function existenciasDe(v: any, proveedor: "cj" | "aliexpress"): number | null {
  return stockPorOrigen(v, proveedor).total;
}

/** Cotizaciones guardadas para N unidades de esta variante (o de una gemela: mismo peso y medidas) a ese país. */
export function envioCantidad(ficha: any, variante: any, cantidad: number, pais: string): { opciones: any[]; actualizado: string | null } | null {
  if (cantidad === 1) {
    const exacto = envioExactoDeVariante(ficha, variante)[pais] ?? [];
    if (!exacto.length) return null;
    return { opciones: exacto.flatMap((c) => c.opciones), actualizado: exacto.map((c) => c.actualizado).filter(Boolean).sort().pop() ?? null };
  }
  for (const [vid, porN] of Object.entries<any>(ficha?.envio?.porCantidad ?? {})) {
    if (!cotizacionValePara(ficha, vid, variante)) continue;
    const porOrigen = porN?.[String(cantidad)] ?? {};
    const opciones: any[] = [];
    let actualizado: string | null = null;
    for (const [origen, destinos] of Object.entries<any>(porOrigen)) {
      const q = destinos?.[pais];
      if (!q || q.error || !Array.isArray(q.opciones)) continue;
      opciones.push(...q.opciones.map((o: any) => ({ ...o, origen: o?.origen ?? origen })));
      if (!actualizado || String(q.actualizado) > actualizado) actualizado = q.actualizado ?? null;
    }
    if (opciones.length) return { opciones, actualizado };
  }
  return null;
}

export function calcularCantidad(ficha: any, idVariante: unknown, cantidadPedida: number, pais: string, proveedor: "cj" | "aliexpress"): CalculoCantidad {
  const v = varianteDe(ficha, idVariante);
  const cantidad = Math.max(1, Math.min(Math.floor(Number(cantidadPedida)) || 1, MAX_CANTIDAD));
  const base: CalculoCantidad = {
    cantidad, variante: { vid: v?.vid ?? null, sku: v?.sku ?? null, nombre: String(v?.nombreCompleto ?? v?.nombre ?? "") },
    maximo: null, limiteProveedor: null, existencias: null, sePuede: false, motivo: null,
    costeUnidadUsd: null, costeProductoUsd: null, precioVolumenAnunciado: null, envio: null, totalUsd: null,
  };
  if (!v) return { ...base, motivo: "Esa variante no está en la ficha." };
  const limite = typeof v.limiteCompra === "number" && v.limiteCompra >= 1 ? v.limiteCompra : null;
  const existencias = existenciasDe(v, proveedor);
  const topes = [limite, existencias].filter((x): x is number => typeof x === "number");
  const maximo = topes.length ? Math.min(...topes) : null;
  const precio = typeof v.precio === "number" && v.precio > 0 ? v.precio : null;
  const tramo = Array.isArray(v.preciosVolumen) ? [...v.preciosVolumen].filter((t: any) => cantidad >= t.desde).sort((a: any, b: any) => b.desde - a.desde)[0] ?? null : null;
  const envio = envioCantidad(ficha, v, cantidad, pais);
  const metodos = envio ? opcionesQueCompensan(envio.opciones, proveedor) : [];
  const costeProducto = precio !== null ? r2(precio * cantidad) : null;
  let motivo: string | null = null;
  if (precio === null) motivo = "El proveedor no informa el precio de esta variante.";
  else if (existencias === 0) motivo = "El proveedor no tiene existencias de esta variante.";
  else if (limite !== null && cantidad > limite) motivo = `El proveedor solo permite ${limite} ${limite === 1 ? "unidad" : "unidades"} de esta variante por pedido (si se piden más, rechaza el pedido).`;
  else if (existencias !== null && cantidad > existencias) motivo = `El proveedor solo tiene ${existencias} ${existencias === 1 ? "unidad" : "unidades"} de esta variante.`;
  else if (!envio) motivo = null; // se puede, pero falta cotizar el envío exacto de esas unidades
  else if (!metodos.length) motivo = "El proveedor no envía esa cantidad a ese país.";
  const sePuede = motivo === null && Boolean(envio) && metodos.length > 0;
  return {
    ...base,
    maximo, limiteProveedor: limite, existencias,
    sePuede, motivo,
    costeUnidadUsd: precio, costeProductoUsd: costeProducto,
    precioVolumenAnunciado: tramo ? { desde: tramo.desde, precio: tramo.precio } : null,
    envio: envio ? { pais, metodos, cotizadoEn: envio.actualizado } : null,
    totalUsd: costeProducto !== null && metodos.length ? r2(costeProducto + metodos[0].precio_usd) : null,
  };
}
