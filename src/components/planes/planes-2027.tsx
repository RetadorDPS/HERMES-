'use client';

/**
 * Pantalla de planes 2027. Una sola pantalla para Retador, DropshipPilot y las dos juntas, con mensual / anual.
 * Los datos salen de `src/lib/planes/catalogo-2027.ts` (una sola fuente). ESTADO: PROPUESTA, no se puede contratar.
 *
 * Regla de Daniel (01/01/2027): TODO lo que incluye cada plan se lee con solo desplazarse. Nada de «Ver más», desplegables ni datos
 * escondidos detrás de un toque; la comisión va siempre al lado de lo que conserva el vendedor.
 */
import { useState } from 'react';
import { Check, Layers, Loader2, Moon, Rocket, Sparkles, Store, Sun, Wrench } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  CAPACIDAD_RETADOR,
  INCLUIDO_EN_TODOS,
  LEMA,
  NIVELES,
  NOMBRE_NIVEL,
  VIGENTE_HOY,
  ahorroConjunto,
  beneficios,
  conservaDe,
  conservaPct,
  nivelDePlanServidor,
  precio,
  type Ciclo,
  type Nivel,
  type Producto,
} from '@/lib/planes/catalogo-2027';

const usd = (n: number) => n.toLocaleString('es-ES', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
const MARGEN_EJEMPLO = 20;

const INTRO: Record<Producto, string> = {
  ambas: 'Tu tienda en Retador y las herramientas de DropshipPilot con un solo plan y un solo pago.',
  dropshippilot: 'Las herramientas para encontrar productos, calcular tus costes y mantener el catálogo al día.',
  retador: 'Tu tienda y tus ventas en Retador. Se contrata en Retador.',
};

interface Props {
  /** «previa»: página de la propuesta (sin sesión). «elegir»: paso al registrarse. «facturacion»: pantalla del plan. */
  modo: 'previa' | 'elegir' | 'facturacion';
  /** Plan que tiene hoy la cuenta en el servidor (TRIAL, STARTER, PRO, ENTERPRISE…). */
  planServidor?: string | null;
  alEmpezarGratis?: () => void;
  ocupado?: boolean;
  temaInicial?: 'oscuro' | 'claro';
  /** Solo en la propuesta: avisa del tema elegido para que la página entera lo siga. */
  alCambiarTema?: (t: 'oscuro' | 'claro') => void;
  productoInicial?: Producto;
}

export function Planes2027({ modo, planServidor, alEmpezarGratis, ocupado, temaInicial = 'oscuro', productoInicial = 'ambas', alCambiarTema }: Props) {
  const [producto, setProducto] = useState<Producto>(productoInicial);
  const [ciclo, setCiclo] = useState<Ciclo>('mensual');
  const [tema, setTema] = useState<'oscuro' | 'claro'>(temaInicial);
  const nivelActual = nivelDePlanServidor(planServidor);
  const comunes = [...(producto !== 'dropshippilot' ? INCLUIDO_EN_TODOS.retador : []), ...(producto !== 'retador' ? INCLUIDO_EN_TODOS.dropshippilot : [])];

  const cambiarTema = () => {
    const nuevo = tema === 'oscuro' ? 'claro' : 'oscuro';
    setTema(nuevo);
    alCambiarTema?.(nuevo);
  };

  return (
    <div className={cn('planes27 space-y-4 bg-[hsl(var(--p-fondo))] text-[hsl(var(--p-texto))]', modo !== 'previa' && 'rounded-3xl p-3 sm:p-5')} data-tema={tema}>
      <p className="rounded-xl border border-[hsl(var(--p-violeta)/0.35)] bg-[hsl(var(--p-violeta)/0.08)] px-3 py-2 text-[13px] leading-snug">
        <strong className="font-semibold">Propuesta de planes 2027.</strong> Todavía no se pueden contratar: hoy no se cobra nada y tu plan actual no cambia.
      </p>

      {/* Selectores */}
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div role="group" aria-label="Qué quieres ver" className="grid grid-cols-3 gap-1 rounded-2xl border border-[hsl(var(--p-borde))] bg-[hsl(var(--p-tarjeta))] p-1 text-[13px]">
          {(
            [
              ['ambas', 'Las dos', Layers],
              ['dropshippilot', 'DropshipPilot', Wrench],
              ['retador', 'Retador', Store],
            ] as const
          ).map(([id, texto, Icono]) => (
            <button
              key={id}
              type="button"
              aria-pressed={producto === id}
              onClick={() => setProducto(id)}
              className={cn(
                'flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-1.5 font-medium transition-colors sm:px-4',
                producto === id ? 'bg-[hsl(var(--p-azul-fuerte))] text-white' : 'text-[hsl(var(--p-suave))] hover:text-[hsl(var(--p-texto))]',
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
                type="button"
                aria-pressed={ciclo === c}
                onClick={() => setCiclo(c)}
                className={cn('min-h-9 whitespace-nowrap rounded-xl px-3 font-medium transition-colors', ciclo === c ? 'bg-[hsl(var(--p-texto)/0.12)]' : 'text-[hsl(var(--p-suave))] hover:text-[hsl(var(--p-texto))]')}
              >
                {c === 'mensual' ? 'Mensual' : 'Anual'}
                {c === 'anual' && <span className="ml-1.5 text-[11.5px] font-semibold text-[hsl(var(--p-menta-texto))]">2 meses gratis</span>}
              </button>
            ))}
          </div>
          {modo === 'previa' && (
            <button
              type="button"
              onClick={cambiarTema}
              className="grid size-11 shrink-0 place-items-center rounded-2xl border border-[hsl(var(--p-borde))] bg-[hsl(var(--p-tarjeta))] text-[hsl(var(--p-suave))]"
              aria-label={tema === 'oscuro' ? 'Ver en claro' : 'Ver en oscuro'}
            >
              {tema === 'oscuro' ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
          )}
        </div>
      </div>

      <p className="text-[14px] text-[hsl(var(--p-suave))]">{INTRO[producto]}</p>

      {/* Tarjetas: todo el contenido de cada plan, siempre a la vista */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {NIVELES.map((n) => (
          <Tarjeta key={`${producto}-${n}`} nivel={n} producto={producto} ciclo={ciclo} modo={modo} esActual={nivelActual === n} alEmpezarGratis={alEmpezarGratis} ocupado={ocupado} />
        ))}
      </div>
      {nivelActual === 'a_medida' && (
        <p className="rounded-xl border border-[hsl(var(--p-borde))] p-3 text-[13px] text-[hsl(var(--p-suave))]">Tienes un plan a medida: se mantiene igual con sus condiciones. No pasa a otro plan sin tu acuerdo.</p>
      )}

      {/* Igual en los cuatro planes */}
      <section className="rounded-2xl border border-[hsl(var(--p-menta)/0.35)] bg-[hsl(var(--p-menta)/0.07)] p-4">
        <h2 className="text-[15px] font-semibold">Los cuatro planes incluyen esto, también Gratis</h2>
        <ul className="mt-2 grid gap-x-6 gap-y-1.5 text-[13.5px] sm:grid-cols-2">
          {comunes.map((c) => (
            <li key={c.texto} className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-[hsl(var(--p-menta-texto))]" />
              <span>
                {c.texto} {!c.hoy && <strong className="font-semibold text-[hsl(var(--p-violeta-texto))]">· Llega con esta oferta</strong>}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Condiciones, siempre visibles */}
      <section className="space-y-1.5 text-[13px] leading-snug text-[hsl(var(--p-suave))]">
        <h2 className="text-[14px] font-semibold text-[hsl(var(--p-texto))]">Cómo funciona</h2>
        {producto !== 'dropshippilot' && (
          <p>
            <strong className="font-semibold text-[hsl(var(--p-texto))]">Comisión.</strong> Se aplica a las ventas de productos importados, solo sobre el margen que fija tu contrato con Retador. No
            es un porcentaje del precio de venta ni tu beneficio final: pasarela, envío, impuestos y otros costes van aparte. Es la misma pagando al mes o al año. Las ventas de hoy se
            siguen liquidando con las condiciones actuales.
          </p>
        )}
        {producto !== 'retador' && (
          <p>
            <strong className="font-semibold text-[hsl(var(--p-texto))]">Cantidades.</strong> Son el máximo por cuenta. Repetir una búsqueda reciente no gasta. Si un proveedor llega a su capacidad del
            día, lo nuevo espera.
          </p>
        )}
        {producto === 'ambas' && (
          <p>
            <strong className="font-semibold text-[hsl(var(--p-texto))]">Dos cuentas distintas.</strong> Los productos publicados en Retador y los activos con DropshipPilot se cuentan por separado.
          </p>
        )}
        <p>
          <strong className="font-semibold text-[hsl(var(--p-texto))]">Pago.</strong> Precios en USD. El plan anual son 10 mensualidades por 12 meses, en un solo pago. Los impuestos que correspondan se
          enseñarán antes de contratar.
        </p>
        <p>
          <strong className="font-semibold text-[hsl(var(--p-texto))]">Planes de hoy.</strong> DropshipPilot: {VIGENTE_HOY.dropshippilot}. Con Retador: {VIGENTE_HOY.ambas}.
        </p>
      </section>
    </div>
  );
}

function Tarjeta({ nivel, producto, ciclo, modo, esActual, alEmpezarGratis, ocupado }: { nivel: Nivel; producto: Producto; ciclo: Ciclo; modo: Props['modo']; esActual: boolean; alEmpezarGratis?: () => void; ocupado?: boolean }) {
  const p = precio(producto, nivel, ciclo);
  const gratis = p.importe === 0;
  const destacado = nivel === 'pro';
  const ahorro = producto === 'ambas' && !gratis ? ahorroConjunto(nivel, ciclo) : null;
  const Icono = gratis ? Sparkles : nivel === 'premium' ? Rocket : destacado ? Layers : Store;

  return (
    <article
      aria-label={`Plan ${NOMBRE_NIVEL[nivel]}`}
      className={cn(
        'flex min-w-0 flex-col rounded-2xl border p-4',
        destacado ? 'border-[hsl(var(--p-azul)/0.6)] bg-[hsl(var(--p-azul)/0.08)]' : 'border-[hsl(var(--p-borde))] bg-[hsl(var(--p-tarjeta))]',
      )}
    >
      <div className="flex items-center gap-2">
        <Icono className={cn('size-5 shrink-0', destacado ? 'text-[hsl(var(--p-azul-texto))]' : 'text-[hsl(var(--p-menta-texto))]')} />
        <h3 className="text-[17px] font-semibold">{NOMBRE_NIVEL[nivel]}</h3>
        {esActual && <span className="ml-auto rounded-full bg-[hsl(var(--p-menta)/0.18)] px-2 py-0.5 text-[12px] font-semibold text-[hsl(var(--p-menta-texto))]">Tu plan</span>}
      </div>
      <p className="mt-1 text-[14px] leading-snug xl:min-h-[2.5rem]">{LEMA[producto][nivel]}</p>

      <div className={cn('mt-2', producto === 'ambas' ? 'xl:min-h-[5.4rem]' : 'xl:min-h-[4rem]')}>
        <p className="text-[30px] font-bold leading-none tracking-tight tabular-nums">
          {usd(p.importe)} <span className="text-[14px] font-medium tracking-normal text-[hsl(var(--p-suave))]">USD {gratis ? 'para siempre' : p.periodo}</span>
        </p>
        {!gratis && ciclo === 'anual' && (
          <p className="mt-1 text-[13px] text-[hsl(var(--p-menta-texto))]">
            Sale a {usd(p.equivalenteMes)} USD al mes. Ahorras {usd(p.ahorroAnual)} USD al año.
          </p>
        )}
        {ahorro && ahorro.importe > 0 && <p className="mt-1 text-[13px] text-[hsl(var(--p-violeta-texto))]">{usd(ahorro.importe)} USD menos que por separado</p>}
      </div>

      {producto !== 'dropshippilot' && (
        <div className="mt-3 rounded-xl border border-[hsl(var(--p-menta)/0.4)] bg-[hsl(var(--p-menta)/0.1)] p-3">
          <p className="text-[14px] leading-snug">
            Conserva el <strong className="text-[22px] font-bold leading-none text-[hsl(var(--p-menta-texto))]">{conservaPct(nivel)}&nbsp;%</strong> de tu margen de importados sujeto a comisión
          </p>
          <p className="mt-1.5 text-[12.5px] leading-snug text-[hsl(var(--p-suave))]">
            Comisión de Retador: {CAPACIDAD_RETADOR[nivel].comisionPct}&nbsp;% sobre la base aplicable. Otros costes e impuestos, aparte. Ejemplo: de {MARGEN_EJEMPLO} USD de margen,{' '}
            {usd(conservaDe(MARGEN_EJEMPLO, nivel))} USD para ti.
          </p>
        </div>
      )}

      <div className="mt-3 space-y-2.5">
        {beneficios(producto, nivel).map((g) => (
          <div key={g.tema}>
            <h4 className="text-[13px] font-semibold text-[hsl(var(--p-azul-texto))]">{g.tema}</h4>
            <ul className="mt-0.5 space-y-0.5">
              {g.puntos.map((b) => (
                <li key={b.texto} className="grid grid-cols-[2.6rem_1fr] items-baseline gap-2 text-[13.5px] leading-snug">
                  <span className="text-right text-[16px] font-bold tabular-nums">{b.cifra}</span>
                  <span>{b.texto}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* En la propuesta no hay botones: no se puede contratar nada y ya se dice arriba */}
      {modo !== 'previa' && (
        <div className="mt-auto pt-4">
          {gratis && modo === 'elegir' ? (
            <button
              type="button"
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[hsl(var(--p-azul-fuerte))] px-3 text-[14px] font-semibold text-white disabled:opacity-60"
              disabled={ocupado}
              onClick={alEmpezarGratis}
            >
              {ocupado && <Loader2 className="size-4 animate-spin" />} Empezar gratis
            </button>
          ) : (
            <p className="text-center text-[13px] text-[hsl(var(--p-suave))]">{esActual ? 'Es tu plan actual' : gratis ? 'Incluido' : 'Todavía no se puede contratar'}</p>
          )}
        </div>
      )}
    </article>
  );
}
