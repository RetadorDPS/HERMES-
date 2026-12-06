'use client';

/**
 * «¿Cuánto cuesta comprar varias?» (v97): el coste EXACTO de N unidades de una variante, como lo cobraría el proveedor. Producto =
 * N × el precio real de una unidad; envío = la cotización real del proveedor para esas N unidades juntas (nunca N veces el de una);
 * con el tope real por pedido del proveedor y sus existencias. Nada se estima.
 */
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { calcularCantidad, type CosteCantidad } from '@/lib/real/buscar';
import { nombrePais, PAISES_PRINCIPALES } from '@/lib/paises';

const usd = (n: number) => `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`;

export function CosteUnidades({ itemId, variantes }: { itemId: string; variantes: any[] }) {
  const conId = variantes.filter((v) => v?.vid || v?.sku);
  const [vid, setVid] = useState<string>(String(conId[0]?.vid ?? conId[0]?.sku ?? ''));
  const [cantidad, setCantidad] = useState('2');
  const [pais, setPais] = useState('US');
  const [trabajando, setTrabajando] = useState(false);
  const [r, setR] = useState<CosteCantidad | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!conId.length) return null;
  const v = conId.find((x) => String(x.vid ?? x.sku) === vid);
  const n = Math.floor(Number(cantidad));
  const valida = Number.isInteger(n) && n >= 1 && n <= 99;

  const calcular = async () => {
    setTrabajando(true);
    setError(null);
    setR(null);
    try {
      setR(await calcularCantidad(itemId, vid, n, pais));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setTrabajando(false);
    }
  };

  return (
    <section className="space-y-2 rounded-lg border border-white/[0.07] bg-white/[0.02] p-3 text-[12px]">
      <h3 className="text-[13px] font-semibold">¿Cuánto cuesta comprar varias?</h3>
      <p className="text-[11.5px] text-muted-foreground">El coste exacto que cobra el proveedor: el producto por cada unidad y el envío de todas juntas (el proveedor lo cotiza para esa cantidad).</p>
      <div className="flex flex-wrap items-center gap-2">
        <select value={vid} onChange={(e) => { setVid(e.target.value); setR(null); }} className="h-8 max-w-full min-w-0 flex-1 rounded-md border border-white/10 bg-background px-2" aria-label="Variante">
          {conId.map((x) => (
            <option key={String(x.vid ?? x.sku)} value={String(x.vid ?? x.sku)}>
              {String(x.nombre ?? x.sku)}
            </option>
          ))}
        </select>
        <input inputMode="numeric" value={cantidad} onChange={(e) => { setCantidad(e.target.value.replace(/\D/g, '').slice(0, 2)); setR(null); }} className="h-8 w-14 rounded-md border border-white/10 bg-background px-2" aria-label="Unidades" />
        <span>unidades a</span>
        <select value={pais} onChange={(e) => { setPais(e.target.value); setR(null); }} className="h-8 rounded-md border border-white/10 bg-background px-2" aria-label="País">
          {['US', ...PAISES_PRINCIPALES.filter((p) => p !== 'US')].map((p) => (
            <option key={p} value={p}>
              {nombrePais(p)}
            </option>
          ))}
        </select>
        <Button size="sm" disabled={!valida || trabajando} onClick={calcular}>
          {trabajando ? <Loader2 className="animate-spin" /> : null} Calcular
        </Button>
      </div>
      {typeof v?.limiteCompra === 'number' && <p className="text-amber-200/90">El proveedor vende como mucho {v.limiteCompra} de esta variante por pedido.</p>}
      {error && <p className="text-rose-300">{error}</p>}
      {r && (
        <div className="space-y-1 rounded-md border border-white/10 p-2">
          {r.motivo ? (
            <p className="text-amber-200">{r.motivo}</p>
          ) : !r.envio ? (
            <p className="text-muted-foreground">El proveedor no ha contestado el envío de {r.cantidad} unidades. Inténtalo de nuevo en un momento.</p>
          ) : (
            <>
              <p>
                Producto: {r.cantidad} × {usd(r.costeUnidadUsd ?? 0)} = <b>{usd(r.costeProductoUsd ?? 0)}</b>
              </p>
              <ul className="space-y-0.5">
                {r.envio.metodos.map((m, i) => (
                  <li key={i}>
                    {m.etiqueta}: {usd(m.precio_usd)} por las {r.cantidad} ({m.dias_min}-{m.dias_max} días){m.predeterminada ? ' · el más barato' : ''}
                  </li>
                ))}
              </ul>
              {r.totalUsd !== null && (
                <p>
                  Total con el envío más barato: <b>{usd(r.totalUsd)}</b>
                </p>
              )}
              {r.paisPedido === 'CU' && <p className="text-muted-foreground">Es el tramo del proveedor hasta EE. UU.; el tramo a Cuba se calcula por peso.</p>}
            </>
          )}
          {r.precioVolumenAnunciado && (
            <p className="text-[11px] text-muted-foreground">
              AliExpress anuncia {usd(r.precioVolumenAnunciado.precio)} por unidad desde {r.precioVolumenAnunciado.desde} unidades. No se descuenta hasta comprobarlo en una compra real.
            </p>
          )}
          {r.maximo !== null && !r.motivo && <p className="text-[11px] text-muted-foreground">Como mucho {r.maximo} por pedido{r.limiteProveedor !== null ? ' (límite del proveedor)' : ' (existencias)'}.</p>}
        </div>
      )}
    </section>
  );
}
