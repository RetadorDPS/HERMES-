'use client';

/**
 * Buscar en proveedores (datos reales).
 *
 * Se busca como en la web del proveedor: escribes «teléfono», «funda iPhone 15» o «auriculares» y salen los productos
 * de CJ o de AliExpress en ese momento. Nada entra en el catálogo hasta que el usuario lo añade (uno o varios), y cada
 * producto añadido llega con su ficha completa por la misma vía de «Importar por enlace».
 * Control: cada búsqueda nueva gasta 1 del cupo del plan; repetir una búsqueda en 24 horas no gasta; «Ver más» es
 * una búsqueda más y se pide a mano (nunca se gastan búsquedas solas al desplazarse).
 * Buscar por foto (botón de la cámara): la foto se reduce en el navegador y AliExpress devuelve productos parecidos (CJ no
 * ofrece buscar por foto a las aplicaciones). Cuenta como una búsqueda; los resultados no traen precio porque el que da
 * AliExpress con una foto es de oferta: el coste real sale de la ficha al añadirlo.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, CheckCircle2, Loader2, Plus, Search, Sparkles, Star, X } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { cn, formatNumber } from '@/lib/utils';
import { buscarEnSerie, buscarPorFoto, claveResultado, cupoBusqueda, intercalar, PROVEEDORES_EN_SERIE, TANDA_POR_DEFECTO, type CupoBusqueda, type ProveedorBusqueda, type ResultadoBusqueda } from '@/lib/real/buscar';
import { importarPorEnlace } from '@/lib/real/importar';
import { reducirFoto } from '@/lib/real/reducir-foto';
import { esAccesorio, palabrasClave, tieneTodas } from '@/lib/real/filtro-busqueda';
import { Foto } from './foto';
import { FichaProveedor } from './ficha-proveedor';

/** «Los dos» pregunta a AliExpress y después a CJ (en serie, nunca a la vez). */
type Eleccion = ProveedorBusqueda | 'TODOS';
const PROVEEDORES: { id: Eleccion; nombre: string }[] = [
  { id: 'ALIEXPRESS', nombre: 'AliExpress' },
  { id: 'CJ_DROPSHIPPING', nombre: 'CJ Dropshipping' },
  { id: 'TODOS', nombre: 'Los dos' },
];
const NOMBRE_CORTO: Record<ProveedorBusqueda, string> = { ALIEXPRESS: 'AliExpress', CJ_DROPSHIPPING: 'CJ' };
const deEleccion = (e: Eleccion): ProveedorBusqueda[] => (e === 'TODOS' ? PROVEEDORES_EN_SERIE : [e]);
type PorProveedor<T> = Partial<Record<ProveedorBusqueda, T>>;

/** Búsquedas rápidas: lo que más se busca para vender. Se escriben como las escribiría una persona. */
const RAPIDAS = [
  'Teléfonos',
  'Fundas de móvil',
  'Auriculares inalámbricos',
  'Reloj inteligente',
  'Cargador rápido',
  'Altavoz bluetooth',
  'Maquillaje',
  'Cocina',
  'Juguetes',
  'Mascotas',
  'Zapatillas',
  'Herramientas',
];


/** Máximo de productos que se añaden de una vez (cada uno trae su ficha completa del proveedor, en serie). */
/** País de la búsqueda (precio y disponibilidad): la ficha se pide para el mismo país, si no, un producto que no se vende a otro país llega sin variantes */
const PAIS_BUSQUEDA = 'US';
const CLAVE_RECIENTES = 'hermes-busquedas-recientes';
function leerRecientes(): string[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(CLAVE_RECIENTES) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 8) : [];
  } catch {
    return [];
  }
}

type EstadoAnadir = { estado: 'esperando' | 'trabajando' | 'ok' | 'error'; mensaje?: string; itemId?: string };

export function BuscarProveedores({ alAnadir, alVerAnadidos }: { alAnadir?: (itemIds: string[]) => void; alVerAnadidos?: () => void }) {
  const [proveedor, setProveedor] = useState<Eleccion>('ALIEXPRESS');
  const [texto, setTexto] = useState('');
  // `enviado`: lo que de verdad se mandó a cada proveedor (CJ lo recibe traducido al inglés)
  // `foto`: vista previa de la foto con la que se buscó (entonces no hay palabra)
  // `desdeOtro`: se pulsó la cámara estando en CJ o en «Los dos» (se avisa de que la foto solo busca en AliExpress)
  const [buscado, setBuscado] = useState<{ proveedor: Eleccion; palabra: string; enviado: PorProveedor<string>; foto?: string; desdeOtro?: boolean } | null>(null);
  // Resultados de cada proveedor por separado (en «Los dos» se intercalan al enseñarlos)
  const [porProveedor, setPorProveedor] = useState<PorProveedor<ResultadoBusqueda[]>>({});
  const [paginas, setPaginas] = useState<PorProveedor<number>>({});
  const [hayMasDe, setHayMasDe] = useState<PorProveedor<boolean>>({});
  const [totales, setTotales] = useState<PorProveedor<number | null>>({});
  // En «Los dos», si un proveedor falla los resultados del otro se enseñan igual y su error va aparte
  const [fallos, setFallos] = useState<PorProveedor<string>>({});
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cupo, setCupo] = useState<CupoBusqueda | null>(null);
  // Cuántos se pueden elegir a la vez: lo dice el plan (lo más prudente mientras no se sabe)
  const MAX_POR_TANDA = Math.max(0, Math.min(cupo?.tanda ?? TANDA_POR_DEFECTO, cupo && !cupo.ilimitado && cupo.anadir ? Math.min(cupo.anadir.restanteDia, cupo.anadir.restanteVentana) : Infinity));
  const [elegidos, setElegidos] = useState<Set<string>>(new Set());
  const [anadiendo, setAnadiendo] = useState(false);
  const [progreso, setProgreso] = useState<Record<string, EstadoAnadir>>({});
  const [abierta, setAbierta] = useState<string | null>(null);
  const [recientes, setRecientes] = useState<string[]>([]);
  const [contador, setContador] = useState<{ hecho: number; total: number } | null>(null);
  const centinela = useRef<HTMLDivElement | null>(null);
  const entradaFoto = useRef<HTMLInputElement | null>(null);
  const [preparandoFoto, setPreparandoFoto] = useState(false);

  useEffect(() => {
    cupoBusqueda().then(setCupo).catch(() => setCupo(null));
    setRecientes(leerRecientes());
  }, []);

  function recordar(palabra: string) {
    const lista = [palabra, ...leerRecientes().filter((x) => x.toLowerCase() !== palabra.toLowerCase())].slice(0, 8);
    setRecientes(lista);
    try {
      window.localStorage.setItem(CLAVE_RECIENTES, JSON.stringify(lista));
    } catch {
      /* sin almacenamiento: solo en esta visita */
    }
  }

  /** `mas` = cargar la página siguiente de los proveedores que aún tienen más (no gasta cupo). */
  async function buscar(palabra: string, elec: Eleccion = proveedor, mas = false) {
    const limpia = palabra.trim();
    if (limpia.length < 2 || buscando) return;
    const peticiones = mas
      ? deEleccion(elec).filter((p) => hayMasDe[p]).map((p) => ({ proveedor: p, pagina: (paginas[p] ?? 1) + 1 }))
      : deEleccion(elec).map((p) => ({ proveedor: p, pagina: 1 }));
    if (!peticiones.length) return;
    setBuscando(true);
    setError(null);
    if (!mas) {
      setPorProveedor({});
      setPaginas({});
      setHayMasDe({});
      setTotales({});
      setFallos({});
      setElegidos(new Set());
      setProgreso({});
    }
    try {
      // En serie: uno detrás de otro, nunca a la vez (los proveedores cortan si se les llama en paralelo)
      const respuestas = await buscarEnSerie(peticiones, limpia);
      const buenas = respuestas.filter((x) => x.pagina);
      if (!buenas.length) {
        // Nada salió: si es una sola búsqueda o fallan las dos, se enseña el error como siempre
        if (!mas) setBuscado(null);
        // Al bajar no se reintenta solo en bucle: el botón «Ver más resultados» desaparece hasta la próxima búsqueda
        else setHayMasDe((prev) => ({ ...prev, ...Object.fromEntries(peticiones.map((x) => [x.proveedor, false])) }));
        setError(respuestas.map((x) => (respuestas.length > 1 ? `${NOMBRE_CORTO[x.proveedor]}: ${x.error}` : x.error)).join(' · '));
        return;
      }
      if (!mas) recordar(limpia);
      setBuscado((prev) => ({
        proveedor: elec,
        palabra: limpia,
        enviado: { ...(mas ? prev?.enviado : {}), ...Object.fromEntries(buenas.map((x) => [x.proveedor, x.pagina!.buscado])) },
      }));
      setPorProveedor((prev) => {
        const nuevo = { ...prev };
        for (const { proveedor: p, pagina: r } of buenas) {
          const antes = mas ? (prev[p] ?? []) : [];
          const vistos = new Set(antes.map(claveResultado));
          nuevo[p] = [...antes, ...r!.resultados.filter((x) => !vistos.has(claveResultado(x)))];
        }
        return nuevo;
      });
      setPaginas((prev) => ({ ...prev, ...Object.fromEntries(buenas.map((x) => [x.proveedor, x.pagina!.pagina])) }));
      setHayMasDe((prev) => ({ ...prev, ...Object.fromEntries(respuestas.map((x) => [x.proveedor, Boolean(x.pagina?.hayMas)])) }));
      if (!mas) setTotales(Object.fromEntries(buenas.map((x) => [x.proveedor, x.pagina!.total])));
      setFallos((prev) => ({ ...(mas ? prev : {}), ...Object.fromEntries(respuestas.filter((x) => x.error).map((x) => [x.proveedor, x.error!])) }));
      if (buenas.some((x) => x.pagina!.gastado > 0)) cupoBusqueda().then(setCupo).catch(() => undefined);
    } finally {
      setBuscando(false);
    }
  }

  /** Buscar por foto: siempre en AliExpress (CJ no lo ofrece). La foto se reduce en el navegador antes de mandarla. */
  async function buscarConFoto(archivo: File | undefined) {
    if (!archivo || buscando) return;
    setBuscando(true);
    setPreparandoFoto(true);
    setError(null);
    try {
      const foto = await reducirFoto(archivo);
      setPreparandoFoto(false);
      const r = await buscarPorFoto(foto.base64);
      setPorProveedor({ ALIEXPRESS: r.resultados });
      setPaginas({ ALIEXPRESS: 1 });
      setHayMasDe({});
      setTotales({ ALIEXPRESS: r.resultados.length });
      setFallos({});
      setElegidos(new Set());
      setProgreso({});
      setBuscado({ proveedor: 'ALIEXPRESS', palabra: '', enviado: {}, foto: foto.vistaPrevia, desdeOtro: proveedor !== 'ALIEXPRESS' });
      setProveedor('ALIEXPRESS');
      if (r.gastado > 0) cupoBusqueda().then(setCupo).catch(() => undefined);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPreparandoFoto(false);
      setBuscando(false);
      if (entradaFoto.current) entradaFoto.current.value = '';
    }
  }

  // Lo que se enseña: un proveedor tal cual, o los dos intercalados (sin agrupar: no comparten un código común)
  const resultados = useMemo(() => intercalar(deEleccion(buscado?.proveedor ?? proveedor).map((p) => porProveedor[p] ?? [])), [porProveedor, buscado, proveedor]);
  const hayMas = deEleccion(buscado?.proveedor ?? proveedor).some((p) => hayMasDe[p]);
  const marcarEnCatalogo = (r: ResultadoBusqueda, itemId: string) =>
    setPorProveedor((prev) => ({ ...prev, [r.proveedor]: (prev[r.proveedor] ?? []).map((x) => (x.externalId === r.externalId ? { ...x, itemId } : x)) }));

  function alternar(r: ResultadoBusqueda) {
    const k = claveResultado(r);
    if (r.itemId || progreso[k]?.itemId) {
      setAbierta(r.itemId ?? progreso[k]?.itemId ?? null);
      return;
    }
    setElegidos((prev) => {
      const s = new Set(prev);
      if (s.has(k)) s.delete(k);
      else if (s.size < MAX_POR_TANDA) s.add(k);
      return s;
    });
  }

  async function anadirElegidos() {
    const lista = resultados.filter((r) => elegidos.has(claveResultado(r)));
    if (!lista.length || anadiendo) return;
    setAnadiendo(true);
    setProgreso((p) => ({ ...p, ...Object.fromEntries(lista.map((r) => [claveResultado(r), { estado: 'esperando' as const }])) }));
    const nuevos: string[] = [];
    const sinIntentar = new Set(lista.map(claveResultado));
    setContador({ hecho: 0, total: lista.length });
    // De uno en uno: el proveedor corta si se le llama a la vez
    for (const r of lista) {
      const k = claveResultado(r);
      sinIntentar.delete(k);
      setProgreso((p) => ({ ...p, [k]: { estado: 'trabajando' } }));
      try {
        // Con el envío a EE. UU. cotizado al añadir (una llamada más, en serie): sin él Retador no deja publicar el producto
        const hecho = await importarPorEnlace(r.url, PAIS_BUSQUEDA, PAIS_BUSQUEDA);
        nuevos.push(hecho.itemId);
        setProgreso((p) => ({ ...p, [k]: { estado: 'ok', itemId: hecho.itemId } }));
        marcarEnCatalogo(r, hecho.itemId);
      } catch (e) {
        setProgreso((p) => ({ ...p, [k]: { estado: 'error', mensaje: (e as Error).message } }));
        // Si es el límite del día, no tiene sentido seguir: los que faltan se quedan elegidos para otro momento (nunca girando)
        if (/máximo|límite|mañana/i.test((e as Error).message)) break;
      }
      setContador((c) => (c ? { ...c, hecho: c.hecho + 1 } : c));
    }
    setProgreso((p) => {
      const copia = { ...p };
      for (const id of sinIntentar) delete copia[id];
      return copia;
    });
    setElegidos(new Set(sinIntentar));
    setContador(null);
    setAnadiendo(false);
    // Lo que queda del plan para añadir cambió: se vuelve a leer
    cupoBusqueda().then(setCupo).catch(() => undefined);
    if (nuevos.length) alAnadir?.(nuevos);
  }

  // Filtros sobre lo que devolvió el proveedor (no gastan búsquedas)
  const porFoto = Boolean(buscado?.foto);
  const buscaAccesorio = buscado ? esAccesorio(buscado.palabra) : false;
  // Con las palabras que de verdad se mandaron a cada proveedor (CJ las recibe traducidas al inglés)
  const clavesDe = useMemo(() => {
    const m: PorProveedor<string[]> = {};
    for (const p of PROVEEDORES_EN_SERIE) m[p] = buscado ? palabrasClave(buscado.enviado[p] || buscado.palabra) : [];
    return m;
  }, [buscado]);
  const tieneSusPalabras = (r: ResultadoBusqueda) => {
    const claves = clavesDe[r.proveedor] ?? [];
    return claves.length < 2 || tieneTodas(r.titulo, claves);
  };
  // Orden automático, sin ocultar nada: primero lo que tiene todas tus palabras y no es un accesorio (salvo que busques uno)
  const encaja = (r: ResultadoBusqueda) => tieneSusPalabras(r) && (buscaAccesorio || !esAccesorio(r.titulo));
  const visibles = useMemo(() => {
    // Con una foto no hay palabras: se respeta el orden de AliExpress (el más parecido primero)
    if (porFoto) return resultados;
    const puntos = (r: ResultadoBusqueda) => (tieneSusPalabras(r) ? 2 : 0) + (buscaAccesorio || !esAccesorio(r.titulo) ? 1 : 0);
    return resultados.map((r, i) => ({ r, i, p: puntos(r) })).sort((a, b) => b.p - a.p || a.i - b.i).map((x) => x.r);
  }, [resultados, clavesDe, buscaAccesorio, porFoto]); // eslint-disable-line react-hooks/exhaustive-deps
  const ningunoEncaja = !porFoto && resultados.length > 0 && !resultados.some(encaja);

  // Al bajar se cargan más resultados solos (la página 2 en adelante no gasta cupo)
  useEffect(() => {
    const el = centinela.current;
    if (!el || !hayMas || !buscado || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver((e) => {
      if (e.some((x) => x.isIntersecting) && !buscando) void buscar(buscado.palabra, buscado.proveedor, true);
    }, { rootMargin: '500px 0px' });
    obs.observe(el);
    return () => obs.disconnect();
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const errores = useMemo(() => Object.entries(progreso).filter(([, v]) => v.estado === 'error'), [progreso]);
  const anadidos = useMemo(() => Object.values(progreso).filter((v) => v.estado === 'ok').length, [progreso]);
  const nombreProv = (p: Eleccion) => (p === 'TODOS' ? 'AliExpress y CJ' : (PROVEEDORES.find((x) => x.id === p)?.nombre ?? p));
  const todos = buscado?.proveedor === 'TODOS';
  const totalVisible = deEleccion(buscado?.proveedor ?? proveedor).every((p) => typeof totales[p] === 'number')
    ? deEleccion(buscado?.proveedor ?? proveedor).reduce((a, p) => a + (totales[p] ?? 0), 0)
    : null;
  // CJ no informa ventas: informa cuántas tiendas lo han añadido a su catálogo
  const etiquetaPopularidad = (p: ProveedorBusqueda, n: number) => (p === 'ALIEXPRESS' ? `${formatNumber(n)} vendidos` : `añadido por ${formatNumber(n)} ${n === 1 ? 'tienda' : 'tiendas'}`);

  return (
    <div className="space-y-3">
      <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
        <div className="flex gap-1 rounded-lg bg-white/[0.04] p-1" role="radiogroup" aria-label="Proveedor">
          {PROVEEDORES.map((p) => (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={proveedor === p.id}
              onClick={() => {
                setProveedor(p.id);
                // Una búsqueda por foto no se repite en otro proveedor (solo AliExpress busca por foto)
                if (buscado && !buscado.foto && buscado.proveedor !== p.id) void buscar(buscado.palabra, p.id);
              }}
              className={cn('flex-1 whitespace-nowrap rounded-md px-2 py-1.5 text-[12px] font-medium transition', proveedor === p.id ? 'bg-indigo-500/80 text-white' : 'text-muted-foreground hover:text-foreground')}
            >
              {/* En el móvil caben los tres en una línea con el nombre corto */}
              <span className="sm:hidden">{p.id === 'CJ_DROPSHIPPING' ? 'CJ' : p.nombre}</span>
              <span className="hidden sm:inline">{p.nombre}</span>
            </button>
          ))}
        </div>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void buscar(texto);
          }}
        >
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Busca como en el proveedor: teléfono, funda iPhone 15…"
              aria-label="Qué quieres buscar"
              enterKeyHint="search"
              className="h-10 w-full rounded-lg border border-white/10 bg-white/[0.04] pl-8 pr-8 text-[13px] outline-none focus:border-indigo-400/60"
            />
            {texto && (
              <button type="button" aria-label="Borrar" onClick={() => setTexto('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground">
                <X className="size-4" />
              </button>
            )}
          </div>
          <input
            ref={entradaFoto}
            type="file"
            accept="image/*"
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
            onChange={(e) => void buscarConFoto(e.target.files?.[0])}
          />
          <Button
            type="button"
            variant="outline"
            disabled={buscando}
            onClick={() => entradaFoto.current?.click()}
            className="h-10 shrink-0 px-2.5"
            aria-label="Buscar por foto"
            title="Buscar por foto (en AliExpress)"
          >
            {preparandoFoto ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
            <span className="hidden sm:inline">Foto</span>
          </Button>
          <Button type="submit" disabled={buscando || texto.trim().length < 2} className="h-10 shrink-0">
            {buscando ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
            Buscar
          </Button>
        </form>

        {recientes.length > 0 && (
          <div className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5">
            <span className="shrink-0 text-[10.5px] text-muted-foreground">Recientes</span>
            {recientes.map((r) => (
              <button
                key={`r-${r}`}
                type="button"
                disabled={buscando}
                onClick={() => {
                  setTexto(r);
                  void buscar(r);
                }}
                className="shrink-0 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-2.5 py-1 text-[11px] text-indigo-100/90 hover:border-indigo-400/60"
              >
                {r}
              </button>
            ))}
          </div>
        )}

        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
          {RAPIDAS.map((r) => (
            <button
              key={r}
              type="button"
              disabled={buscando}
              onClick={() => {
                setTexto(r);
                void buscar(r);
              }}
              className="shrink-0 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-muted-foreground hover:border-indigo-400/50 hover:text-foreground"
            >
              {r}
            </button>
          ))}
        </div>

        <p className="text-[11px] leading-snug text-muted-foreground">
          {proveedor === 'TODOS' && 'En «Los dos» se pregunta primero a AliExpress y después a CJ, y cada uno cuenta como una búsqueda. '}
          {cupo?.ilimitado
            ? 'Búsquedas y productos sin límite en tu cuenta.'
            : cupo && cupo.restanteMes !== null
              ? `Cada búsqueda nueva gasta 1 de tu plan (te quedan ${cupo.restanteMes} este mes, ${cupo.restanteDia ?? 0} hoy). Bajar para ver más resultados (hasta ${cupo.paginas} páginas) y repetir una búsqueda del mismo día no gastan.`
              : 'Cada búsqueda nueva gasta 1 de tu plan. Bajar para ver más resultados y repetir una búsqueda del mismo día no gastan.'}
          {!cupo?.ilimitado && cupo?.anadir && ` Productos que puedes añadir: ${cupo.anadir.restanteDia} hoy${cupo.anadir.total ? ` (${cupo.anadir.restanteVentana} en total con tu prueba)` : ` (${cupo.anadir.restanteVentana} este mes)`}, hasta ${cupo.tanda} a la vez.`}
        </p>
      </div>

      {error && (
        <Alert variant="danger" title="No se pudo buscar">
          {error}
        </Alert>
      )}

      {buscado?.foto && !buscando && (
        <div className="flex items-start gap-2.5 text-[12px] text-muted-foreground">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={buscado.foto} alt="Tu foto" className="size-14 shrink-0 rounded-lg border border-white/10 object-cover" />
          <p className="min-w-0">
            {resultados.length ? (
              <>
                {resultados.length} {resultados.length === 1 ? 'producto parecido' : 'productos parecidos'} a tu foto en AliExpress, el más parecido primero.
                {buscado.desdeOtro && ' La búsqueda por foto solo está en AliExpress: CJ no la ofrece.'} El coste real de cada uno se ve al añadirlo (el precio que enseña AliExpress con una foto es de oferta). Toca los que quieras (hasta {MAX_POR_TANDA}) y pulsa «Añadir al catálogo».
              </>
            ) : (
              <>AliExpress no encontró productos parecidos a esa foto. Prueba con otra en la que el producto se vea entero, de frente y con buena luz.</>
            )}
          </p>
        </div>
      )}

      {buscado && !buscado.foto && !buscando && (
        <p className="text-[12px] text-muted-foreground">
          {resultados.length ? (
            <>
              {totalVisible !== null ? `${formatNumber(totalVisible)} resultados` : `${resultados.length} resultados`} en {nombreProv(buscado.proveedor)} para «{buscado.palabra}»
              {todos && ` (${PROVEEDORES_EN_SERIE.filter((p) => !fallos[p]).map((p) => `${NOMBRE_CORTO[p]}: ${typeof totales[p] === 'number' ? formatNumber(totales[p]!) : (porProveedor[p]?.length ?? 0)}`).join(', ')})`}
              {buscado.enviado.CJ_DROPSHIPPING && buscado.proveedor !== 'ALIEXPRESS' && buscado.enviado.CJ_DROPSHIPPING.toLowerCase() !== buscado.palabra.toLowerCase() ? ` (CJ busca en inglés: «${buscado.enviado.CJ_DROPSHIPPING}»)` : ''}. Toca los que quieras (hasta {MAX_POR_TANDA}) y pulsa «Añadir al catálogo».
              {todos && ' Cada producto lleva el nombre de su proveedor. Si el mismo producto sale en los dos, aparece dos veces: no se juntan porque no comparten un código común; compara precio y envío en su ficha.'}
            </>
          ) : (
            <>No hay resultados en {nombreProv(buscado.proveedor)} para «{buscado.palabra}». Prueba con otra palabra{todos ? '' : ' o con el otro proveedor'}.</>
          )}
        </p>
      )}

      {buscado && !buscando && Object.keys(fallos).length > 0 && (
        <p className="rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-[11.5px] text-amber-100/90">
          {(Object.entries(fallos) as [ProveedorBusqueda, string][]).map(([p, m]) => `${NOMBRE_CORTO[p]} no respondió: ${m}`).join(' · ')} Te enseñamos lo que llegó del otro.
        </p>
      )}

      {buscado && !buscando && ningunoEncaja && (
        <p className="rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-[11.5px] text-amber-100/90">
          {todos ? 'Ni AliExpress ni CJ tienen' : `${nombreProv(buscado.proveedor)} no tiene`} «{buscado.palabra}» a la venta para dropshipping en estos resultados: lo que devuelve{todos ? 'n' : ''} son productos relacionados (fundas, accesorios u otros modelos). Baja para ver más resultados{todos ? '' : ' o prueba con el otro proveedor'}.
        </p>
      )}

      {visibles.length > 0 && (
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 sm:gap-2 lg:grid-cols-5 xl:grid-cols-6">
          {visibles.map((r) => {
            const k = claveResultado(r);
            const estado = progreso[k];
            const enCatalogo = Boolean(r.itemId);
            const elegido = elegidos.has(k);
            return (
              <button
                key={k}
                type="button"
                onClick={() => alternar(r)}
                className={cn(
                  'group relative flex min-w-0 flex-col overflow-hidden rounded-lg border bg-white/[0.02] text-left transition',
                  elegido ? 'border-indigo-400 ring-1 ring-indigo-400' : 'border-white/[0.07] hover:border-white/20',
                )}
              >
                <div className="relative aspect-square w-full bg-white/[0.03]">
                  <Foto src={r.imagen} alt={r.titulo} className="size-full object-cover" ancho={240} perezosa />
                  {enCatalogo ? (
                    <span className="absolute left-1 top-1 inline-flex items-center gap-0.5 rounded bg-emerald-500/90 px-1 py-px text-[9px] font-semibold text-white">
                      <Check className="size-2.5" /> En catálogo
                    </span>
                  ) : (
                    <span className={cn('absolute left-1 top-1 grid size-4 place-items-center rounded border text-white', elegido ? 'border-indigo-300 bg-indigo-500' : 'border-white/60 bg-black/30')}>
                      {elegido && <Check className="size-3" />}
                    </span>
                  )}
                  {todos && (
                    <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1 py-px text-[9px] font-semibold text-white">{NOMBRE_CORTO[r.proveedor]}</span>
                  )}
                  {estado?.estado === 'trabajando' || estado?.estado === 'esperando' ? (
                    <span className="absolute inset-0 grid place-items-center bg-black/50">
                      <Loader2 className={cn('size-5 text-white', estado.estado === 'trabajando' && 'animate-spin')} />
                    </span>
                  ) : null}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 p-1.5">
                  <p className="line-clamp-2 text-[10.5px] leading-tight text-foreground/90">{r.titulo}</p>
                  <p className="mt-auto text-[11.5px] font-semibold tabular-nums">{r.precioUsd !== null ? `${r.precioUsd.toFixed(2)} USD` : porFoto ? 'Coste al añadirlo' : 'Precio en la ficha'}</p>
                  <p className="flex flex-wrap items-center gap-x-1 text-[9.5px] leading-tight text-muted-foreground">
                    {r.popularidad !== null && r.popularidad > 0 && <span>{etiquetaPopularidad(r.proveedor, r.popularidad)}</span>}
                    {r.valoracion ? (
                      <span className="inline-flex items-center gap-0.5">
                        <Star className="size-2.5 fill-amber-300 text-amber-300" />
                        {r.valoracion.toLocaleString('es-ES')}
                      </span>
                    ) : null}
                  </p>
                  {estado?.estado === 'error' && (
                    <p className="text-[9.5px] leading-tight text-red-300" title={estado.mensaje}>
                      {/máximo|límite|mañana/i.test(estado.mensaje ?? '') ? 'Límite de hoy' : 'El proveedor no lo deja añadir'}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {hayMas && resultados.length > 0 && (
        <div ref={centinela} className="flex justify-center py-2">
          <Button variant="outline" size="sm" disabled={buscando} onClick={() => buscado && void buscar(buscado.palabra, buscado.proveedor, true)}>
            {buscando ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
            {buscando ? 'Cargando más…' : 'Ver más resultados'}
          </Button>
        </div>
      )}

      {anadidos > 0 && !anadiendo && (
        <Alert variant="success" title={`${anadidos} ${anadidos === 1 ? 'producto añadido' : 'productos añadidos'} a tu catálogo`}>
          <p>Ya están en «Mi catálogo» con su ficha completa, marcados como «Recién añadidos».</p>
          {alVerAnadidos && (
            <Button size="sm" className="mt-2" onClick={alVerAnadidos}>
              Verlos en Mi catálogo
            </Button>
          )}
        </Alert>
      )}
      {errores.length > 0 && !anadiendo && (
        <Alert variant="warning" title={`${errores.length} no se ${errores.length === 1 ? 'pudo' : 'pudieron'} añadir`}>
          {/máximo|límite|mañana/i.test(errores[errores.length - 1][1].mensaje ?? '')
            ? errores[errores.length - 1][1].mensaje
            : 'El proveedor no deja revender esos productos ahora mismo (sin variantes disponibles para dropshipping). No se ha gastado nada de tu cupo: elige otros parecidos.'}
        </Alert>
      )}

      {(elegidos.size > 0 || anadiendo) && (
        <div className="sticky bottom-3 z-20 flex items-center justify-between gap-2 rounded-xl border border-indigo-400/40 bg-[#14162a]/95 p-2.5 shadow-lg backdrop-blur">
          <p className="min-w-0 text-[12px]">
            {anadiendo ? `Añadiendo con su ficha completa${contador ? ` (${contador.hecho} de ${contador.total})` : ''}…` : `${elegidos.size} ${elegidos.size === 1 ? 'elegido' : 'elegidos'}${elegidos.size >= MAX_POR_TANDA ? ` (máximo ${MAX_POR_TANDA} cada vez)` : ''}`}
          </p>
          <div className="flex shrink-0 gap-1.5">
            {!anadiendo && (
              <Button variant="outline" size="sm" onClick={() => setElegidos(new Set())}>
                Quitar
              </Button>
            )}
            <Button size="sm" disabled={anadiendo} onClick={() => void anadirElegidos()}>
              {anadiendo ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
              Añadir al catálogo
            </Button>
          </div>
        </div>
      )}

      {!buscado && !buscando && (
        <div className="flex items-start gap-2 rounded-xl border border-dashed border-white/10 p-3 text-[12px] text-muted-foreground">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-indigo-300" />
          <p>
            Escribe lo que quieres vender, toca una búsqueda rápida o pulsa la cámara para buscar con una foto (en AliExpress). Verás los productos del proveedor al momento; los que añadas pasan a tu catálogo con su ficha completa (variantes, stock, peso y opiniones) y desde allí los publicas.
          </p>
        </div>
      )}

      <FichaProveedor itemId={abierta} onClose={() => setAbierta(null)} />
    </div>
  );
}
