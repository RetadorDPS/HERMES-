'use client';

/**
 * Pantalla de planes 2027 (vista previa). Una sola pantalla para Retador, DropshipPilot y Ambas, con mensual / anual.
 * Los datos salen de `src/lib/planes/catalogo-2027.ts` (una sola fuente). ESTADO: PROPUESTA, no se puede contratar: los botones
 * de pago están bloqueados y se dice por qué. «Empezar gratis» sigue usando el plan que rige hoy (el servidor decide).
 */
import { useState } from 'react';
import { Check, ChevronDown, Layers, Loader2, Moon, Rocket, ShieldCheck, Sparkles, Store, Sun, Wrench } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  CAPACIDAD_DP,
  INCLUIDO_EN_TODOS,
  NIVELES,
  NOMBRE_NIVEL,
  VIGENTE_HOY,
  ahorroConjunto,
  filasComparacion,
  nivelDePlanServidor,
  precio,
  puntosClave,
  type Ciclo,
  type Nivel,
  type Producto,
} from '@/lib/planes/catalogo-2027';

const usd = (n: number) => n.toLocaleString('es-ES', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });

const LEMA: Record<Nivel, string> = {
  gratis: 'Para empezar sin pagar y vender tus primeros productos',
  starter: 'Para vender de verdad cada semana',
  pro: 'Para crecer con más productos y más países',
  premium: 'Para operar a lo grande con todo en automático',
};

const INTRO: Record<Producto, string> = {
  ambas: 'Tu tienda de Retador y las herramientas de DropshipPilot en una sola cuenta, un solo plan y un solo pago. Más barato que por separado.',
  dropshippilot: 'Solo las herramientas de DropshipPilot: buscar, añadir, calcular lo que ganas y vender con el coste y el envío exactos.',
  retador: 'Solo tu tienda en Retador: plantillas, publicaciones, cobro seguro y venta. Se contrata en Retador.',
};

interface Props {
  /** «previa»: pantalla de revisión (sin sesión). «elegir»: paso al registrarse. «facturacion»: pantalla del plan. */
  modo: 'previa' | 'elegir' | 'facturacion';
  /** Plan que tiene hoy la cuenta en el servidor (TRIAL, STARTER, PRO, ENTERPRISE…). */
  planServidor?: string | null;
  alEmpezarGratis?: () => void;
  ocupado?: boolean;
  temaInicial?: 'oscuro' | 'claro';
  /** Solo vista previa: avisa del tema elegido para que la página entera lo siga. */
  alCambiarTema?: (t: 'oscuro' | 'claro') => void;
  productoInicial?: Producto;
}

export function Planes2027({ modo, planServidor, alEmpezarGratis, ocupado, temaInicial = 'oscuro', productoInicial = 'ambas', alCambiarTema }: Props) {
  const [producto, setProducto] = useState<Producto>(productoInicial);
  const [ciclo, setCiclo] = useState<Ciclo>('mensual');
  const [tema, setTema] = useState<'oscuro' | 'claro'>(temaInicial);
  const nivelActual = nivelDePlanServidor(planServidor);

  return (
    <div className="planes27 space-y-5 rounded-3xl bg-[hsl(var(--p-fondo))] p-3 text-[hsl(var(--p-texto))] sm:p-5" data-tema={tema}>
      {/* Aviso: propuesta, no vigente */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-[hsl(var(--p-violeta)/0.35)] bg-[hsl(var(--p-violeta)/0.08)] p-3 text-[12.5px] leading-snug">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-[hsl(var(--p-violeta))]" />
        <div>
          <p className="font-semibold">Vista previa de los planes 2027</p>
          <p className="text-[hsl(var(--p-suave))]">
            Son los precios de lanzamiento propuestos. Todavía no se pueden contratar y hoy no se cobra nada. Antes de contratar verás el total con
            impuestos y el periodo exacto.
          </p>
        </div>
      </div>

      {/* Selectores */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div role="tablist" aria-label="Qué quieres contratar" className="grid grid-cols-3 gap-1 rounded-2xl border border-[hsl(var(--p-borde))] bg-[hsl(var(--p-tarjeta))] p-1 text-[12.5px] sm:inline-grid sm:text-[13px]">
          {(
            [
              ['ambas', 'Las dos', Layers],
              ['dropshippilot', 'DropshipPilot', Wrench],
              ['retador', 'Retador', Store],
            ] as const
          ).map(([id, texto, Icono]) => (
            <button
              key={id}
              role="tab"
              aria-selected={producto === id}
              onClick={() => setProducto(id)}
              className={cn(
                'flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-1.5 py-2 font-medium transition-colors sm:px-3',
                producto === id ? 'bg-gradient-to-r from-[hsl(var(--p-menta))] to-[hsl(var(--p-azul))] text-white shadow-sm' : 'text-[hsl(var(--p-suave))] hover:text-[hsl(var(--p-texto))]',
              )}
            >
              <Icono className="hidden size-3.5 shrink-0 sm:block" /> {texto}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2">
          <div role="group" aria-label="Forma de pago" className="inline-flex shrink-0 rounded-2xl border border-[hsl(var(--p-borde))] bg-[hsl(var(--p-tarjeta))] p-1 text-[13px]">
            {(['mensual', 'anual'] as const).map((c) => (
              <button
                key={c}
                aria-pressed={ciclo === c}
                onClick={() => setCiclo(c)}
                className={cn('whitespace-nowrap rounded-xl px-2.5 py-1.5 font-medium transition-colors sm:px-3', ciclo === c ? 'bg-[hsl(var(--p-texto)/0.1)]' : 'text-[hsl(var(--p-suave))] hover:text-[hsl(var(--p-texto))]')}
              >
                {c === 'mensual' ? 'Mensual' : 'Anual'}
                {c === 'anual' && <span className="ml-1.5 whitespace-nowrap rounded-full bg-[hsl(var(--p-menta)/0.18)] px-1.5 py-0.5 text-[10px] font-semibold text-[hsl(var(--p-menta-texto))]">2 meses gratis</span>}
              </button>
            ))}
          </div>
          {modo === 'previa' && (
            <button
              onClick={() => setTema((t) => { const n = t === 'oscuro' ? 'claro' : 'oscuro'; alCambiarTema?.(n); return n; })}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl border border-[hsl(var(--p-borde))] bg-[hsl(var(--p-tarjeta))] px-3 py-2 text-[12.5px] text-[hsl(var(--p-suave))]"
              aria-label="Cambiar tema claro u oscuro"
            >
              {tema === 'oscuro' ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />} <span className="hidden sm:inline">{tema === 'oscuro' ? 'Claro' : 'Oscuro'}</span>
            </button>
          )}
        </div>
      </div>

      <p className="text-[13px] text-[hsl(var(--p-suave))]">{INTRO[producto]}</p>

      {/* Tarjetas */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {NIVELES.map((n) => (
          <Tarjeta key={`${producto}-${n}`} nivel={n} producto={producto} ciclo={ciclo} modo={modo} esActual={nivelActual === n} alEmpezarGratis={alEmpezarGratis} ocupado={ocupado} />
        ))}
      </div>
      {nivelActual === 'a_medida' && (
        <p className="rounded-xl border border-[hsl(var(--p-borde))] p-3 text-[12.5px] text-[hsl(var(--p-suave))]">Tienes un plan a medida: se mantiene igual con sus condiciones. No pasa a otro plan sin tu acuerdo.</p>
      )}

      {/* Igual en todos los planes */}
      <div className="rounded-2xl border border-[hsl(var(--p-menta)/0.35)] bg-[hsl(var(--p-menta)/0.07)] p-3.5">
        <p className="flex items-center gap-2 text-[13px] font-semibold">
          <ShieldCheck className="size-4 text-[hsl(var(--p-menta-texto))]" /> En todos los planes, también en Gratis
        </p>
        <ul className="mt-2 grid gap-1.5 text-[12.5px] text-[hsl(var(--p-suave))] sm:grid-cols-2">
          {[...(producto !== 'retador' ? INCLUIDO_EN_TODOS.dropshippilot : []), ...(producto !== 'dropshippilot' ? INCLUIDO_EN_TODOS.retador : [])].map((t) => (
            <li key={t} className="flex items-start gap-2">
              <Check className="mt-0.5 size-3.5 shrink-0 text-[hsl(var(--p-menta-texto))]" /> {t}
            </li>
          ))}
        </ul>
      </div>

      {/* Comparación completa */}
      <details className="group rounded-2xl border border-[hsl(var(--p-borde))] bg-[hsl(var(--p-tarjeta))]">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-3.5 text-[13px] font-semibold">
          Comparar todo lo que incluye cada plan
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
        </summary>
        <div className="overflow-x-auto px-3.5 pb-3.5">
          <table className="w-full min-w-[520px] text-left text-[12.5px]">
            <thead>
              <tr className="text-[hsl(var(--p-suave))]">
                <th className="py-1.5 pr-2 font-medium">Incluye</th>
                {NIVELES.map((n) => (
                  <th key={n} className="px-2 py-1.5 text-right font-semibold text-[hsl(var(--p-texto))]">
                    {NOMBRE_NIVEL[n]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-[hsl(var(--p-borde))]">
                <td className="py-1.5 pr-2">Precio {ciclo === 'mensual' ? 'al mes' : 'al año'}</td>
                {NIVELES.map((n) => (
                  <td key={n} className="px-2 py-1.5 text-right font-semibold tabular-nums">
                    {usd(precio(producto, n, ciclo).importe)} USD
                  </td>
                ))}
              </tr>
              {filasComparacion(producto).map((f) => (
                <tr key={f.titulo} className="border-t border-[hsl(var(--p-borde))]">
                  <td className="py-1.5 pr-2">{f.titulo}</td>
                  {NIVELES.map((n) => (
                    <td key={n} className="px-2 py-1.5 text-right tabular-nums">
                      {f.valores[n]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      {/* Letra pequeña, sin trucos */}
      <div className="space-y-1.5 text-[11.5px] leading-snug text-[hsl(var(--p-suave))]">
        <p>
          Precios en USD, sin permanencia. El plan anual se paga de una vez y equivale a 10 mensualidades por 12 meses de servicio. Los impuestos que
          correspondan se enseñan antes de contratar.
        </p>
        {producto !== 'retador' && (
          <p>
            Cada página nueva de resultados cuenta una vez; lo que ya está en la memoria no gasta. La vigilancia revisa antes lo que se vende y lo que tiene
            pocas existencias; lo que no se vende se revisa con menos frecuencia, y todo se comprueba siempre al vender. Son máximos por cuenta: si la
            capacidad del proveedor se llena, lo nuevo espera antes de cobrarte, nunca después.
          </p>
        )}
        {producto === 'ambas' && <p>Los productos publicados en Retador y los activos de DropshipPilot se cuentan por separado. El plan conjunto se paga una sola vez, en Retador.</p>}
        <details>
          <summary className="cursor-pointer">Qué rige hoy</summary>
          <p className="mt-1">DropshipPilot: {VIGENTE_HOY.dropshippilot}.</p>
          <p>Conjuntos: {VIGENTE_HOY.ambas}.</p>
        </details>
      </div>
    </div>
  );
}

function Tarjeta({ nivel, producto, ciclo, modo, esActual, alEmpezarGratis, ocupado }: { nivel: Nivel; producto: Producto; ciclo: Ciclo; modo: Props['modo']; esActual: boolean; alEmpezarGratis?: () => void; ocupado?: boolean }) {
  const p = precio(producto, nivel, ciclo);
  // En el móvil cada tarjeta enseña lo esencial (3 puntos) y el resto con «Ver más»; en pantallas anchas, todo
  const [abierta, setAbierta] = useState(false);
  const puntos = [...puntosClave(producto, nivel), ...(producto !== 'retador' && CAPACIDAD_DP[nivel].tanda > 1 ? [`Hasta ${CAPACIDAD_DP[nivel].tanda} productos de una vez`] : [])];
  const ocultos = Math.max(0, puntos.length - 3);
  const gratis = p.importe === 0;
  const destacado = nivel === 'pro';
  const ahorro = producto === 'ambas' && !gratis ? ahorroConjunto(nivel, ciclo) : null;
  const Icono = gratis ? Sparkles : nivel === 'premium' ? Rocket : destacado ? Layers : Store;

  return (
    <div
      className={cn(
        'relative flex flex-col rounded-2xl border p-4 transition-transform hover:-translate-y-0.5',
        destacado ? 'border-[hsl(var(--p-azul)/0.55)] bg-gradient-to-b from-[hsl(var(--p-azul)/0.12)] to-[hsl(var(--p-tarjeta))] shadow-lg shadow-[hsl(var(--p-azul)/0.12)]' : 'border-[hsl(var(--p-borde))] bg-[hsl(var(--p-tarjeta))]',
      )}
    >
      {destacado && (
        <span className="absolute -top-2.5 left-4 rounded-full bg-gradient-to-r from-[hsl(var(--p-azul))] to-[hsl(var(--p-violeta))] px-2.5 py-0.5 text-[10.5px] font-semibold text-white">El más equilibrado</span>
      )}
      <div className="flex items-center gap-2">
        <span className={cn('grid size-8 place-items-center rounded-xl', destacado ? 'bg-[hsl(var(--p-azul)/0.2)] text-[hsl(var(--p-azul-texto))]' : 'bg-[hsl(var(--p-texto)/0.06)] text-[hsl(var(--p-menta-texto))]')}>
          <Icono className="size-4" />
        </span>
        <h3 className="text-[15px] font-semibold">{NOMBRE_NIVEL[nivel]}</h3>
        {esActual && <span className="ml-auto rounded-full bg-[hsl(var(--p-menta)/0.18)] px-2 py-0.5 text-[11px] font-semibold text-[hsl(var(--p-menta-texto))]">Tu plan</span>}
      </div>
      <p className="mt-1.5 min-h-[2.4rem] text-[12.5px] leading-snug text-[hsl(var(--p-suave))]">{LEMA[nivel]}</p>

      <div className="mt-2 min-h-[4.6rem]">
        <p className="text-[28px] font-bold leading-none tracking-tight tabular-nums">
          {usd(p.importe)} <span className="text-[13px] font-medium text-[hsl(var(--p-suave))]">USD {gratis ? 'para siempre' : p.periodo}</span>
        </p>
        {gratis ? (
          <p className="mt-1.5 text-[12px] text-[hsl(var(--p-suave))]">Sin tarjeta y sin fecha de caducidad</p>
        ) : ciclo === 'anual' ? (
          <p className="mt-1.5 text-[12px] text-[hsl(var(--p-menta-texto))]">
            Equivale a {usd(p.equivalenteMes)} USD al mes · ahorras {usd(p.ahorroAnual)} USD al año
          </p>
        ) : (
          <p className="mt-1.5 text-[12px] text-[hsl(var(--p-suave))]">Cancela cuando quieras</p>
        )}
        {ahorro && ahorro.importe > 0 && (
          <p className="mt-1 inline-block rounded-full bg-[hsl(var(--p-violeta)/0.14)] px-2 py-0.5 text-[11px] font-semibold text-[hsl(var(--p-violeta-texto))]">
            {usd(ahorro.importe)} USD menos que por separado ({usd(ahorro.pct)} %)
          </p>
        )}
      </div>

      <ul className="mt-3 flex-1 space-y-1.5 border-t border-[hsl(var(--p-borde))] pt-3 text-[12.5px]">
        {puntos.map((t, i) => (
          <li key={t} className={cn('items-start gap-2', i >= 3 && !abierta ? 'hidden sm:flex' : 'flex')}>
            <Check className="mt-0.5 size-3.5 shrink-0 text-[hsl(var(--p-menta-texto))]" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      {ocultos > 0 && (
        <button type="button" onClick={() => setAbierta((a) => !a)} className="mt-1.5 self-start text-[12px] font-medium text-[hsl(var(--p-azul-texto))] underline-offset-2 hover:underline sm:hidden" aria-expanded={abierta}>
          {abierta ? 'Ver menos' : `Ver ${ocultos} más`}
        </button>
      )}

      <div className="mt-4">
        {gratis ? (
          modo === 'elegir' ? (
            <button
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[hsl(var(--p-menta))] to-[hsl(var(--p-azul))] px-3 py-2.5 text-[13px] font-semibold text-white disabled:opacity-60"
              disabled={ocupado}
              onClick={alEmpezarGratis}
            >
              {ocupado && <Loader2 className="size-4 animate-spin" />} Empezar gratis
            </button>
          ) : (
            <button className="w-full rounded-xl border border-[hsl(var(--p-borde))] px-3 py-2.5 text-[13px] font-medium text-[hsl(var(--p-suave))]" disabled>
              {esActual ? 'Es tu plan actual' : modo === 'previa' ? 'Empezar gratis (vista previa)' : 'Incluido'}
            </button>
          )
        ) : (
          <>
            <button className="w-full cursor-not-allowed rounded-xl border border-[hsl(var(--p-borde))] px-3 py-2.5 text-[13px] font-medium text-[hsl(var(--p-suave))]" disabled aria-disabled>
              {esActual ? 'Es tu plan actual' : 'Disponible pronto'}
            </button>
            <p className="mt-1.5 text-center text-[11px] text-[hsl(var(--p-suave))]">
              {producto === 'dropshippilot' ? 'La contratación se abrirá cuando esté comprobada. Hoy no se cobra nada.' : 'Se contratará en Retador, con un solo pago.'}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
