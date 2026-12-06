'use client';

/**
 * Publicar un producto del catálogo en la tienda de Retador del usuario.
 *
 * El servidor calcula con datos reales el coste puesto en Cuba (producto + envío al hub de EE. UU. + tramo hub→Cuba por
 * peso) y esta pantalla propone el precio con la regla de margen del usuario y enseña lo que le queda de verdad
 * tras la comisión de Retador y la pasarela. Si falta un dato real (peso, envío al hub), la variante no se puede publicar.
 */
import { Foto } from './foto';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, ExternalLink, Loader2, Star, X } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { DEFAULT_RULE } from '@/lib/pricing';
import { reglaPredeterminada } from '@/lib/real/datos';
import { ErrorTiendaRetador, llamarTienda, obtenerTiendaRetador, type CategoriaRetador, type TiendaRetador } from '@/lib/real/retador';
import { esContratoV13, liquidacion, liquidacionEnvioIncluido, precioConEnvioSumado, precioMinimoSinPerdida } from '@/lib/retador/precios';
import { supabase } from '@/lib/supabase/cliente';
import { sugerirCategoria } from '@/lib/retador/sugerir-categoria';
import { descripcionInicial, tituloLimpio, maximoVariantes, MOTIVO_SIN_SKU, MOTIVO_SKU, preciosIniciales, revisarVariantes, type Preparacion, type VarianteServidor } from '@/lib/retador/plan-publicacion';
import { cn } from '@/lib/utils';
import { nombrePais } from '@/lib/paises';
import { BloqueVincular } from './vincular-retador';

const usd = (n: number) => `${n.toFixed(2)} USD`;
export function PublicarEnRetador({ itemId, titulo, categoriaProveedor, onClose }: { itemId: string; titulo: string; categoriaProveedor?: string | null; onClose: () => void }) {
  const [tienda, setTienda] = useState<TiendaRetador | null | undefined>(undefined);
  const [prep, setPrep] = useState<Preparacion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [hecho, setHecho] = useState<{ url: string | null; moderacion: string | null; estado: string | null } | null>(null);

  const [elegidas, setElegidas] = useState<Record<string, boolean>>({});
  const [precios, setPrecios] = useState<Record<string, string>>({});
  const [cat, setCat] = useState('');
  const [subcat, setSubcat] = useState('');
  const [tituloEdit, setTituloEdit] = useState('');
  const [descripcion, setDescripcion] = useState('');
  // El proveedor (sobre todo AliExpress) a veces no trae texto de descripción, solo imágenes: se parte del título y se avisa
  const [descripcionDelTitulo, setDescripcionDelTitulo] = useState(false);
  const [fotos, setFotos] = useState<string[]>([]);
  // Por defecto el precio sigue la regla del vendedor cuando cambie el coste del proveedor (se puede quitar)
  const [precioAuto, setPrecioAuto] = useState(true);
  // Envío gratis = sumar el envío EXACTO al precio en los países marcados (el comprador ve «Envío gratis»; tu ganancia no cambia)
  const [paisesIncluido, setPaisesIncluido] = useState<string[]>([]);
  // Métodos de envío que ofreces por país (códigos). Sin tocar nada: los que compensan; el más barato va siempre
  const [metodos, setMetodos] = useState<Record<string, string[]>>({});
  const [recarga, setRecarga] = useState(0);
  const [cotizando, setCotizando] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const t = await obtenerTiendaRetador();
        if (!vivo) return;
        setTienda(t);
        if (!t || t.status !== 'CONNECTED') return;
        const [p, regla] = await Promise.all([llamarTienda<Preparacion>({ accion: 'preparar', storeId: t.id, itemId }), reglaPredeterminada().catch(() => null)]);
        if (!vivo) return;
        // Variantes que Retador va a rechazar (código) o con peso de relleno: no se dejan elegir. Mismas reglas que «publicar varios».
        p.variantes = revisarVariantes(p.variantes);
        setPrep(p);
        const { precios: iniciales, elegidas: marcadas } = preciosIniciales(p, regla ?? DEFAULT_RULE);
        setPrecios((x) => (recarga > 0 ? { ...iniciales, ...x } : iniciales));
        setElegidas((x) => (recarga > 0 ? { ...marcadas, ...x } : marcadas));
        const porDefecto = Object.fromEntries(Object.entries(p.metodosEnvio ?? {}).map(([pais, m]) => [pais, m.recomendados]));
        setMetodos((x) => (recarga > 0 ? { ...porDefecto, ...x } : porDefecto));
        if (recarga > 0) {
          // Tras cotizar el envío exacto se vuelven a leer los datos sin perder lo que ya habías elegido
          setCargando(false);
          return;
        }
        setTituloEdit(tituloLimpio(p.contenido.titulo));
        // Retador exige una descripción de texto de 1 a 5000 caracteres: si el proveedor no trae ninguna, se parte del título (dato real) y se avisa
        const desc = descripcionInicial(p.contenido);
        setDescripcion(desc.texto);
        setDescripcionDelTitulo(desc.delTitulo);
        setFotos(p.contenido.imagenes);
        // Sin categoría por defecto: la elige la persona (antes salía la primera de la lista y se podía publicar una depiladora como «Muebles»)
        setCat('');
        setSubcat('');
      } catch (e) {
        if (vivo) setError((e as Error).message);
      } finally {
        if (vivo) setCargando(false);
      }
    })();
    return () => {
      vivo = false;
    };
  }, [itemId, recarga]);

  const categoria = prep?.categorias.find((c) => c.cat === cat);
  // Sugerencia (nunca se aplica sola): la categoría más cercana de Retador según la del proveedor y el título
  const sugerencia = useMemo(() => (prep ? sugerirCategoria(prep.categorias, tituloEdit || titulo, categoriaProveedor) : null), [prep, tituloEdit, titulo, categoriaProveedor]);
  const marcadas = prep?.variantes.filter((v) => elegidas[v.sku]) ?? [];
  const [precioComun, setPrecioComun] = useState('');
  const colorDe = (nombre: string) => (nombre.includes(' · ') ? nombre.split(' · ')[0] : '');
  /** Variantes juntas por color (o la primera opción), en el orden en que aparecen. */
  const ordenadas = useMemo(() => {
    if (!prep) return [];
    const orden: string[] = [];
    for (const v of prep.variantes) if (!orden.includes(colorDe(v.nombre))) orden.push(colorDe(v.nombre));
    return [...prep.variantes].sort((a, b) => orden.indexOf(colorDe(a.nombre)) - orden.indexOf(colorDe(b.nombre)));
  }, [prep]);
  const agrupado = Boolean(prep) && new Set(prep!.variantes.map((v) => colorDe(v.nombre))).size >= 2 && prep!.variantes.every((v) => colorDe(v.nombre) !== '');
  const maxVariantes = prep ? maximoVariantes(prep) : 12;

  /** Cuentas por variante con lo que escribe el usuario. */
  const cuentas = useMemo(() => {
    const m = new Map<string, { precio: number; neto: number; margen: number; minimo: number; costeProducto: number; pasarela: number; comision: number; envio: number; totalComprador: number } | null>();
    if (!prep?.tarifas) return m;
    for (const v of prep.variantes) {
      const precio = Number(precios[v.sku]);
      if (!v.coste || !Number.isFinite(precio) || precio <= 0) {
        m.set(v.sku, null);
        continue;
      }
      const l = liquidacion(precio, v.coste.total, prep.tarifas, v.coste.producto);
      // Envío estimado = coste puesto en destino − costo del producto (0 si no se pudo estimar). Lo paga el comprador aparte.
      const envio = v.coste.sinEnvio ? 0 : Math.max(0, Math.round((v.coste.total - v.coste.producto) * 100) / 100);
      m.set(v.sku, {
        precio,
        neto: l.neto,
        margen: l.margenNetoPct,
        minimo: precioMinimoSinPerdida(v.coste.total, prep.tarifas, v.coste.producto),
        costeProducto: v.coste.producto,
        pasarela: l.pasarela,
        comision: l.comision,
        envio,
        // Lo que verá pagar el comprador en Retador: el precio y, aparte, el envío
        totalComprador: Math.round((precio + envio) * 100) / 100,
      });
    }
    return m;
  }, [prep, precios]);

  // Envío gratis con PRECIO POR PAÍS (v97): solo si Retador admite un precio distinto por país. Con un solo precio, el comprador de los
  // países sin envío gratis pagaría el envío dos veces: entonces no se ofrece.
  const admiteEnvioIncluido = prep?.capacidades?.envio_incluido === true && prep?.capacidades?.precio_por_pais === true;
  const faltaPrecioPorPais = prep?.capacidades?.envio_incluido === true && prep?.capacidades?.precio_por_pais !== true;
  /** Países con envío cotizado en las variantes elegidas (Cuba primero). */
  const paisesConEnvio = useMemo(() => {
    const todos = new Set<string>();
    for (const v of marcadas) for (const k of Object.keys(v.enviosPais ?? {})) todos.add(k);
    return [...todos].sort((a, b) => (a === 'CU' ? -1 : b === 'CU' ? 1 : nombrePais(a).localeCompare(nombrePais(b), 'es')));
  }, [marcadas]);
  /**
   * Envío gratis con PRECIO POR PAÍS: en cada país marcado, precio = producto + envío EXACTO de esta variante a ESE país (+ la pasarela
   * de lo sumado). Cada país con su precio; al vendedor le queda lo mismo en todos. Misma cuenta que el servidor.
   */
  const conEnvioSumado = (v: VarianteServidor) => {
    const precio = Number(precios[v.sku]);
    if (!prep?.tarifas || !v.coste || !paisesIncluido.length || !Number.isFinite(precio) || precio <= 0) return null;
    const falta = paisesIncluido.find((pais) => typeof v.enviosPais?.[pais] !== 'number');
    if (falta) return { falta };
    const porPais = paisesIncluido.map((pais) => {
      const envio = v.enviosPais![pais];
      const r = precioConEnvioSumado(precio, v.coste!.producto, envio, prep.tarifas!);
      return { pais, envio, precio: r.precio, neto: liquidacionEnvioIncluido(r.precio, v.coste!.producto, envio, prep.tarifas!).neto };
    });
    return { porPais };
  };
  /** Variantes que necesitan su envío EXACTO (a EE. UU. para poder publicarse, o a los países con envío gratis). */
  const porCotizar = useMemo(() => {
    if (!prep) return [] as { vid: string; paises: string[] }[];
    const salida: { vid: string; paises: string[] }[] = [];
    const necesarios = [...new Set(['US', ...paisesIncluido.map((p) => (p === 'CU' ? 'US' : p))])];
    for (const v of prep.variantes) {
      if (!v.vid || v.stock === 0 || !elegidas[v.sku]) continue;
      const paises = necesarios.filter((p) => typeof v.enviosPais?.[p] !== 'number' || (p === 'US' && paisesIncluido.includes('CU') && typeof v.enviosPais?.CU !== 'number'));
      if (paises.length) salida.push({ vid: v.vid, paises });
    }
    return salida;
  }, [prep, elegidas, paisesIncluido]);

  async function cotizarExacto() {
    if (!porCotizar.length) return;
    setCotizando('Cotizando el envío exacto de cada variante con el proveedor…');
    setError(null);
    try {
      const { data, error: e } = await supabase().functions.invoke('acciones-usuario', {
        body: { accion: 'cotizar_envio_variantes', itemId, variantes: porCotizar.map((x) => x.vid), paises: [...new Set(porCotizar.flatMap((x) => x.paises))] },
      });
      if (e || !data?.ok) {
        let msg = data?.error as string | undefined;
        const ctx = (e as { context?: Response } | null)?.context;
        if (!msg && ctx && typeof ctx.json === 'function') msg = (await ctx.json().catch(() => null))?.error;
        throw new Error(msg ?? 'No se pudo cotizar el envío. Inténtalo de nuevo en un momento.');
      }
      setCotizando(null);
      setRecarga((n) => n + 1);
    } catch (err) {
      setCotizando(null);
      setError((err as Error).message);
    }
  }

  const perdidas = marcadas.filter((v) => {
    const c = cuentas.get(v.sku);
    return !c || c.neto < 0 || c.precio < c.minimo;
  });
  const sinPrecio = marcadas.filter((v) => !cuentas.get(v.sku));

  const problemas: string[] = [];
  if (!marcadas.length) problemas.push('Elige al menos una variante.');
  if (marcadas.length > maxVariantes) problemas.push(`Has elegido ${marcadas.length} variantes y Retador admite ${maxVariantes} como máximo: quita ${marcadas.length - maxVariantes}.`);
  if (sinPrecio.length) problemas.push('Pon un precio válido a todas las variantes elegidas.');
  if (perdidas.length) problemas.push('Hay variantes por debajo del precio mínimo o con las que perderías dinero. Sube el precio al mínimo que se indica.');
  if (!cat || !subcat) problemas.push('Elige categoría y subcategoría.');
  if (!tituloEdit.trim()) problemas.push('Escribe el título.');
  if (tituloEdit.length > 150) problemas.push('El título pasa de 150 caracteres.');
  if (!descripcion.trim()) problemas.push('Escribe una descripción (Retador exige al menos un carácter).');
  if (descripcion.trim().length > 5000) problemas.push('La descripción pasa de 5000 caracteres.');
  if (!fotos.length) problemas.push('Deja al menos una foto.');

  /** Marca o quita un grupo de variantes sin pasar del máximo que admite Retador. */
  function alternarVarias(skus: string[], marcar: boolean) {
    setElegidas((actual) => {
      const nuevo = { ...actual };
      let total = Object.values(nuevo).filter(Boolean).length;
      for (const sku of skus) {
        if (marcar) {
          if (!nuevo[sku] && total < maxVariantes) {
            nuevo[sku] = true;
            total++;
          }
        } else if (nuevo[sku]) {
          delete nuevo[sku];
          total--;
        }
      }
      return nuevo;
    });
  }
  function elegirTodas() {
    setElegidas({});
    alternarVarias((prep?.variantes ?? []).filter((v) => v.coste).map((v) => v.sku), true);
  }
  function aplicarPrecioComun() {
    const n = Number(precioComun);
    if (!Number.isFinite(n) || n <= 0) return;
    setPrecios((x) => ({ ...x, ...Object.fromEntries(marcadas.map((v) => [v.sku, n.toFixed(2)])) }));
  }

  async function publicar() {
    if (!tienda || problemas.length) return;
    setEnviando(true);
    setError(null);
    try {
      const r = await llamarTienda<{ url: string | null; moderacion: string | null; estado: string | null }>({
        accion: 'publicar',
        storeId: tienda.id,
        itemId,
        cat,
        subcat,
        precioAuto,
        ...(admiteEnvioIncluido && paisesIncluido.length ? { envioIncluido: paisesIncluido, sumarEnvio: true } : {}),
        metodosEnvio: metodos,
        variantes: marcadas.map((v) => ({ sku: v.sku, precioVentaUsd: Number(precios[v.sku]) })),
        contenido: { titulo: tituloEdit.trim(), descripcion: descripcion.trim(), imagenes: fotos },
      });
      setHecho({ url: r.url, moderacion: r.moderacion, estado: r.estado ?? null });
    } catch (e) {
      const err = e as ErrorTiendaRetador;
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Publicar en Retador">
      <div className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-white/10 bg-[#0e1220] shadow-2xl sm:rounded-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-white/[0.07] px-4 py-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold">Publicar en Retador</h2>
            <p className="truncate text-[12px] text-muted-foreground">{titulo}</p>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="rounded-md p-1 text-muted-foreground hover:bg-white/10 hover:text-foreground">
            <X className="size-4" />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3">
          {cargando && (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Calculando costes reales con Retador…
            </div>
          )}

          {!cargando && tienda !== undefined && (!tienda || tienda.status !== 'CONNECTED') && (
            <Alert variant="warning" title="Vincula tu cuenta con Retador">
              Para publicar en Retador, primero vincula tu cuenta. Después podrás pulsar «Publicar en Retador».
              <div className="mt-3">
                <BloqueVincular />
              </div>
            </Alert>
          )}

          {error && !prep && <Alert variant="danger">{error}</Alert>}

          {prep && !hecho && !prep.yaPublicado && prep.variantes.length > 0 && prep.variantes.every((v) => v.faltan.includes(MOTIVO_SKU) || v.faltan.includes(MOTIVO_SIN_SKU)) && (
            <Alert variant="warning" title="Este producto todavía no se puede publicar en Retador">
              {prep.variantes.every((v) => v.faltan.includes(MOTIVO_SIN_SKU))
                ? 'El proveedor no informa ningún código ni identificador de sus variantes, y Retador exige uno por variante, así que este producto no se puede publicar.'
                : 'Los códigos de sus variantes llevan comillas, signos de mayor o menor, o pasan de 100 caracteres, y Retador no los acepta.'}
            </Alert>
          )}

          {hecho && hecho.estado === 'agotado' && (
            <Alert variant="warning" title="Publicado, pero AGOTADO: los compradores no lo ven">
              Retador lo dejó agotado porque no tiene existencias. Aparece en tu panel de productos, pero no en el mercado ni en tu tienda. Cuando quieras venderlo, ponle existencias desde «Productos en Retador» (Precio y stock).
            </Alert>
          )}

          {hecho && (
            <Alert variant="success" title="Publicado en Retador">
              Tu producto ya está en tu tienda de Retador{hecho.moderacion === 'pending' ? ' (pendiente de revisión)' : ''}.{' '}
              {hecho.url && (
                <a href={hecho.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">
                  Verlo en Retador <ExternalLink className="size-3" />
                </a>
              )}
            </Alert>
          )}

          {prep?.yaPublicado && !hecho && (
            <Alert variant="info" title="Ya lo tienes publicado">
              Este producto ya está en tu tienda de Retador. Para cambiar precio o stock usa «Productos».
            </Alert>
          )}

          {prep && !hecho && !prep.yaPublicado && (
            <>
              {!prep.tarifas && (
                <Alert variant="danger" title="Retador no ha enviado sus tarifas">
                  Sin ellas no se puede calcular tu beneficio. Pulsa «Actualizar datos» en Tiendas conectadas o inténtalo más tarde.
                </Alert>
              )}

              {/* Variantes y precios */}
              <section className="space-y-2">
                <h3 className="text-[13px] font-semibold">Variantes y precio de venta (en dólares)</h3>
                <div className="space-y-2 rounded-lg border border-white/10 bg-white/[0.03] p-2.5 text-[12px]">
                  <p className="font-medium">¿Cómo se cobra el envío?</p>
                  <label className="flex items-start gap-2">
                    <input type="radio" checked readOnly className="mt-0.5" />
                    <span>
                      <b>Lo paga el comprador, aparte del precio.</b> Tu precio es solo el del producto: en Retador tu comprador ve «producto + envío = total a pagar» y Retador gestiona el envío. Por eso lo que te queda no resta el envío: no sale de tu dinero.
                    </span>
                  </label>
                  {admiteEnvioIncluido ? (
                    <div className="space-y-1.5 border-t border-white/[0.07] pt-2">
                      <p>
                        <b>Envío gratis para el comprador</b> (opcional, por país). En cada país que marques, el precio es el del producto <b>más el envío exacto a ese país</b>, y tu
                        comprador ve «Envío gratis». <b>Cada país tiene su precio</b>: nadie paga el envío de otro país. En los demás países se paga el producto y el envío aparte. Tu ganancia no cambia.
                      </p>
                      {paisesConEnvio.length === 0 ? (
                        <p className="text-muted-foreground">Las variantes elegidas todavía no tienen envío cotizado. Cotízalo en la ficha para poder darlo gratis.</p>
                      ) : (
                        <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                          {paisesConEnvio.map((pais) => (
                            <label key={pais} className="inline-flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={paisesIncluido.includes(pais)}
                                onChange={(e) => setPaisesIncluido((x) => (e.target.checked ? [...x, pais].slice(0, 20) : x.filter((p) => p !== pais)))}
                              />
                              {nombrePais(pais)}
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <label className="flex items-start gap-2 opacity-60">
                      <input type="radio" disabled className="mt-0.5" />
                      <span>
                        <b>Envío gratis para el comprador</b>:{' '}
                        {faltaPrecioPorPais
                          ? 'todavía no se puede. Retador aún no admite un precio distinto por país y, con un solo precio, los compradores de los países sin envío gratis pagarían el envío dos veces. Se activará solo en cuanto Retador lo admita.'
                          : 'Retador no lo tiene activado ahora mismo para tu cuenta. Pulsa «Actualizar datos» en Tiendas y vuelve a abrir esta pantalla.'}
                      </span>
                    </label>
                  )}
                </div>
                {/* Envío EXACTO por variante: nunca se estima con el de otra variante */}
                {porCotizar.length > 0 && (
                  <div className="space-y-1.5 rounded-lg border border-white/10 bg-white/[0.03] p-2.5 text-[12px]">
                    <p>
                      {porCotizar.length === 1 ? '1 variante elegida necesita' : `${porCotizar.length} variantes elegidas necesitan`} su envío exacto (pesan o miden distinto de la que ya se cotizó).
                      <b> Se cotiza solo al publicar</b>, con tus cotizaciones de envío del plan (las del mismo peso y medidas cuentan como una).
                    </p>
                    {paisesIncluido.length > 0 && (
                      <Button size="sm" variant="outline" onClick={cotizarExacto} disabled={cotizando !== null || enviando}>
                        {cotizando ? <Loader2 className="size-4 animate-spin" /> : null} Ver ya el precio exacto con el envío gratis
                      </Button>
                    )}
                    {cotizando && <p className="text-muted-foreground">{cotizando}</p>}
                  </div>
                )}

                {/* Métodos de envío que se ofrecen al comprador */}
                {prep.metodosEnvio && Object.keys(prep.metodosEnvio).length > 0 && (
                  <details className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5 text-[12px]" open={paisesIncluido.length > 0}>
                    <summary className="cursor-pointer font-medium">
                      Métodos de envío que ofreces <span className="font-normal text-muted-foreground">(ya vienen elegidos; no tienes que tocar nada)</span>
                    </summary>
                    <p className="mt-1.5 text-muted-foreground">
                      Tu comprador ve de entrada el más barato y puede elegir uno más rápido pagando la diferencia. Marcamos los que compensan (llegan de media al menos un día antes).
                      Los precios son los del proveedor para la variante cotizada; en cada variante se usa su envío exacto.
                    </p>
                    <div className="mt-2 space-y-2">
                      {Object.entries(prep.metodosEnvio)
                        .sort(([a], [b]) => (a === 'US' ? -1 : b === 'US' ? 1 : paisesIncluido.includes(a) && !paisesIncluido.includes(b) ? -1 : paisesIncluido.includes(b) && !paisesIncluido.includes(a) ? 1 : nombrePais(a).localeCompare(nombrePais(b), 'es')))
                        .map(([pais, m]) => (
                          <div key={pais}>
                            <p className="font-medium">{nombrePais(pais)}</p>
                            <ul className="mt-1 space-y-1">
                              {m.opciones.map((o, i) => {
                                const fijo = i === 0;
                                const marcado = fijo || (o.codigo !== null && (metodos[pais] ?? []).includes(o.codigo));
                                return (
                                  <li key={`${o.codigo ?? o.nombre}-${i}`}>
                                    <label className={cn('flex flex-wrap items-center gap-x-2 gap-y-0.5', !fijo && !o.codigo && 'opacity-60')}>
                                      <input
                                        type="checkbox"
                                        checked={marcado}
                                        disabled={fijo || !o.codigo}
                                        onChange={(e) => setMetodos((x) => ({ ...x, [pais]: e.target.checked ? [...new Set([...(x[pais] ?? []), o.codigo!])] : (x[pais] ?? []).filter((c) => c !== o.codigo) }))}
                                      />
                                      <span className="font-medium">{o.nombre}</span>
                                      <span className="tabular-nums">{o.gratis ? 'Gratis' : usd(o.precio_usd)} · {o.dias_min === o.dias_max ? `${o.dias_min} días` : `${o.dias_min}-${o.dias_max} días`}</span>
                                      {fijo && <Badge variant="success">el más barato: siempre se ofrece</Badge>}
                                      {!fijo && o.codigo && m.recomendados.includes(o.codigo) && <Badge variant="info">recomendado</Badge>}
                                      {!fijo && !o.codigo && <span className="text-muted-foreground">(vuelve a cotizar el envío para poder ofrecerlo)</span>}
                                    </label>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        ))}
                    </div>
                  </details>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className={cn(marcadas.length > maxVariantes ? 'font-medium text-rose-300' : 'text-muted-foreground')}>
                    Elegidas: <b>{marcadas.length}</b> de {prep.variantes.length}
                    {prep.variantes.length > maxVariantes ? ` · Retador admite ${maxVariantes} por producto` : ''}
                  </span>
                  <span className="flex gap-1">
                    <button type="button" className="rounded-md px-2 py-1 text-indigo-300 hover:bg-white/10" onClick={elegirTodas}>
                      Elegir todas
                    </button>
                    <button type="button" className="rounded-md px-2 py-1 text-indigo-300 hover:bg-white/10" onClick={() => setElegidas({})} disabled={!marcadas.length}>
                      Quitar todas
                    </button>
                  </span>
                </div>
                {marcadas.length > 1 && (
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span className="text-muted-foreground">Mismo precio para las {marcadas.length} elegidas:</span>
                    <Input inputMode="decimal" className="h-8 w-24" value={precioComun} onChange={(e) => setPrecioComun(e.target.value.replace(',', '.'))} aria-label="Precio para todas las elegidas" />
                    USD
                    <Button size="sm" variant="outline" onClick={aplicarPrecioComun} disabled={!(Number(precioComun) > 0)}>
                      Aplicar
                    </Button>
                  </div>
                )}
                <div className="space-y-2">
                  {ordenadas.map((v, idx) => {
                    const c = cuentas.get(v.sku);
                    const activa = Boolean(elegidas[v.sku]);
                    const llenas = !activa && marcadas.length >= maxVariantes;
                    const color = colorDe(v.nombre);
                    const nuevoGrupo = agrupado && (idx === 0 || colorDe(ordenadas[idx - 1].nombre) !== color);
                    const delGrupo = nuevoGrupo ? ordenadas.filter((x) => colorDe(x.nombre) === color && x.coste) : [];
                    const elegidasDelGrupo = delGrupo.filter((x) => elegidas[x.sku]).length;
                    return (
                      <Fragment key={v.sku}>
                        {nuevoGrupo && (
                          <div className="flex items-center gap-2 pt-1 text-[12px] font-semibold">
                            {delGrupo[0]?.imagen && <Foto src={delGrupo[0].imagen} ancho={240} className="size-8 shrink-0 rounded object-cover" />}
                            <label className="flex flex-1 items-center gap-2">
                              <input
                                type="checkbox"
                                checked={delGrupo.length > 0 && elegidasDelGrupo === delGrupo.length}
                                disabled={delGrupo.length === 0}
                                onChange={(e) => alternarVarias(delGrupo.map((x) => x.sku), e.target.checked)}
                              />
                              {color}
                              <span className="font-normal text-muted-foreground">
                                ({elegidasDelGrupo} de {delGrupo.length})
                              </span>
                            </label>
                          </div>
                        )}
                        <div className={cn('rounded-lg border p-2.5 text-[12px]', activa ? 'border-indigo-400/40 bg-indigo-500/[0.06]' : 'border-white/10 bg-white/[0.02]', !v.coste && 'opacity-70', agrupado && 'ml-3')}>
                          <label className="flex items-start gap-2">
                            <input type="checkbox" className="mt-0.5" checked={activa} disabled={!v.coste || llenas} onChange={(e) => setElegidas((x) => ({ ...x, [v.sku]: e.target.checked }))} />
                            {v.imagen && <Foto src={v.imagen} ancho={240} className="size-9 shrink-0 rounded object-cover" />}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-medium">{agrupado ? v.nombre.split(' · ').slice(1).join(' · ') : v.nombre}</span>
                              {v.coste ? (
                                <span className="block text-muted-foreground">
                                  {v.coste.sinEnvio ? (
                                    <>
                                      Producto <b className="text-foreground">{usd(v.coste.producto)}</b> · envío exacto: se cotiza al publicar
                                    </>
                                  ) : (
                                    <>
                                      Producto <b className="text-foreground">{usd(v.coste.producto)}</b> · envío de esta variante a EE. UU. {usd(v.coste.envioHub)} (lo paga el comprador)
                                    </>
                                  )}
                                </span>
                              ) : (
                                <span className="flex items-start gap-1 text-amber-300">
                                  <AlertCircle className="mt-0.5 size-3.5 shrink-0" /> No se puede publicar: falta {v.faltan.join(', ')}.
                                </span>
                              )}
                              <span className="block text-muted-foreground">
                                Stock:{' '}
                                {v.stock === null ? <span className="text-amber-300">sin dato del proveedor</span> : v.stock === 0 ? <span className="text-amber-300">sin stock (ni en almacén ni en fábrica)</span> : v.stockAlmacen !== null && v.stockAlmacen !== undefined && v.stockFabrica !== null && v.stockFabrica !== undefined ? `${v.stock.toLocaleString('es-ES')} (${v.stockAlmacen.toLocaleString('es-ES')} en almacén + ${v.stockFabrica.toLocaleString('es-ES')} en fábrica)` : `${v.stock.toLocaleString('es-ES')} verificados`}
                                {typeof v.limiteCompra === 'number' && <span className="text-amber-200/90"> · el proveedor vende como mucho {v.limiteCompra} por pedido</span>}
                              </span>
                            </span>
                          </label>
                          {activa && v.coste && (
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 pl-6">
                              <label className="flex items-center gap-1.5">
                                {paisesIncluido.length ? 'Precio del producto' : 'Precio'}
                                <Input
                                  inputMode="decimal"
                                  className="h-8 w-24"
                                  value={precios[v.sku] ?? ''}
                                  onChange={(e) => setPrecios((x) => ({ ...x, [v.sku]: e.target.value.replace(',', '.') }))}
                                  aria-label={`Precio de ${v.nombre}`}
                                />
                                USD
                              </label>
                              {c ? (
                                <span className={cn('font-medium', c.neto < 0 || c.precio < c.minimo ? 'text-rose-300' : 'text-emerald-300')}>
                                  Te quedan {usd(c.neto)} netos ({c.margen.toFixed(0)} %)
                                  {c.precio < c.minimo && ` · precio mínimo: ${usd(c.minimo)}`}
                                </span>
                              ) : (
                                <span className="text-amber-300">Pon un precio</span>
                              )}
                            </div>
                          )}
                          {activa && v.coste && c && (
                            <div className="mt-2 space-y-1.5 pl-6">
                              {c.envio > 0 && (
                                <p className="text-muted-foreground">
                                  Sin envío gratis, tu comprador paga el producto y aparte el envío del método que elija (el más barato viene marcado).
                                </p>
                              )}
                              {admiteEnvioIncluido && paisesIncluido.length > 0 && (() => {
                                const sum = conEnvioSumado(v);
                                if (!sum) return null;
                                if ('falta' in sum) return (
                                  <p className="text-muted-foreground">El precio con el envío gratis a {nombrePais(sum.falta as string)} se calcula al publicar, con el envío exacto de esta variante.</p>
                                );
                                return (
                                  <div className="space-y-0.5 rounded-md border border-emerald-400/25 bg-emerald-400/[0.06] p-2 text-emerald-200">
                                    <p>Precio con «Envío gratis» en cada país (producto {usd(c.precio)} + envío exacto a ese país):</p>
                                    <ul className="space-y-0.5">
                                      {sum.porPais.map((x) => (
                                        <li key={x.pais}>
                                          {nombrePais(x.pais)}: <b className="text-foreground">{usd(x.precio)}</b>{' '}
                                          <span className="text-emerald-200/80">
                                            (envío {usd(x.envio)}
                                            {x.precio - c.precio - x.envio > 0.004 ? ` + ${usd(Math.round((x.precio - c.precio - x.envio) * 100) / 100)} de pasarela` : ''}) · te quedan {usd(x.neto)}
                                          </span>
                                        </li>
                                      ))}
                                    </ul>
                                    <p className="text-emerald-200/80">En los demás países: {usd(c.precio)} + el envío que pague el comprador.</p>
                                  </div>
                                );
                              })()}
                              <details className="text-muted-foreground">
                                <summary className="cursor-pointer text-indigo-300">Ver la cuenta completa</summary>
                                <ul className="mt-1 space-y-0.5">
                                  <li>Precio de venta: <b className="text-foreground">{usd(c.precio)}</b></li>
                                  <li>− Costo del producto en el proveedor: {usd(c.costeProducto)}</li>
                                  <li>− Pasarela de pago: {usd(c.pasarela)}</li>
                                  <li>− Comisión de Retador: {usd(c.comision)}</li>
                                  <li>= Te quedan: <b className="text-foreground">{usd(c.neto)}</b></li>
                                </ul>
                                {c.envio > 0 && (
                                  <p className="mt-1.5 text-[11px]">
                                    El envío ({usd(c.envio)} estimado con el proveedor) lo paga tu comprador y lo gestiona Retador: no sale de tu dinero. La pasarela ya incluye lo que se cobra por el envío.
                                  </p>
                                )}
                              </details>
                            </div>
                          )}
                        </div>
                      </Fragment>
                    );
                  })}
                </div>
                {prep.tarifas && (
                  <p className="text-[11px] text-muted-foreground">
                    {esContratoV13(prep.tarifas) && prep.tarifas.pasarelaACargo !== 'retador' && prep.tarifas.pasarelaACargo !== 'comprador' ? (
                      <>
                        Neto = (precio − costo del producto − pasarela) − comisión de Retador ({prep.tarifas.comisionPctGanancia} % de esa ganancia). La pasarela ({prep.tarifas.pasarelaPct} % + {usd(prep.tarifas.pasarelaFijaUsd)}) se calcula sobre el total
                        que paga el comprador (producto + envío) y la pagas tú. El envío lo paga el comprador aparte: aquí se estima con la cotización del proveedor; el real lo cotiza Retador al comprar. El precio mínimo es el mismo del Importador de Retador y no incluye el envío.
                      </>
                    ) : (
                      <>
                        Neto = (precio − costo del producto) − comisión de Retador ({prep.tarifas.comisionPctGanancia} % de esa ganancia)
                        {prep.tarifas.pasarelaACargo === 'retador' ? '. La pasarela de pago la asume Retador.' : prep.tarifas.pasarelaACargo === 'comprador' ? '. La pasarela la paga el comprador.' : ` − pasarela (${prep.tarifas.pasarelaPct} % + ${usd(prep.tarifas.pasarelaFijaUsd)}).`}{' '}
                        {esContratoV13(prep.tarifas) ? 'El precio mínimo es el mismo del Importador de Retador y no incluye el envío.' : 'El precio mínimo que acepta Retador es el coste estimado.'}
                      </>
                    )}{' '}
                    Estimación con las tarifas que informa Retador.
                  </p>
                )}
                {prep.costeReferencia?.proveedor === 'aliexpress' && prep.costeReferencia.pais !== 'US' && (
                  <Alert variant="warning" title="Coste de AliExpress para otro país">
                    El coste de tu ficha es el de {prep.costeReferencia.pais ? prep.costeReferencia.pais : 'un país no registrado'}; Retador usa el precio para EE. UU. Si difiere, Retador te dirá el mínimo real al publicar.
                  </Alert>
                )}
              </section>

              {/* Dónde se publica */}
              {sugerencia && !(cat === sugerencia.cat && subcat === sugerencia.subcat) && (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-indigo-400/25 bg-indigo-400/[0.06] p-2.5 text-[12px]">
                  <span className="min-w-0 flex-1">
                    Categoría sugerida: <b>{sugerencia.nombreCat} › {sugerencia.subcat}</b>
                    {sugerencia.porDefecto ? (
                      <span className="text-muted-foreground"> (no encontramos una más parecida)</span>
                    ) : categoriaProveedor ? (
                      <span className="text-muted-foreground"> (según «{categoriaProveedor}»)</span>
                    ) : null}
                    . Revísala antes de usarla.
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setCat(sugerencia.cat);
                      setSubcat(sugerencia.subcat);
                    }}
                  >
                    Usar esta
                  </Button>
                </div>
              )}
              <section className="grid gap-2 sm:grid-cols-3">
                <label className="space-y-1 text-[12px]">
                  <span className="text-muted-foreground">Categoría en Retador</span>
                  <select
                    className="h-9 w-full rounded-lg border border-white/10 bg-white/[0.03] px-2 text-sm"
                    value={cat}
                    onChange={(e) => {
                      setCat(e.target.value);
                      setSubcat('');
                    }}
                  >
                    <option value="">Elige una categoría…</option>
                    {prep.categorias.map((c) => (
                      <option key={c.cat} value={c.cat}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-[12px]">
                  <span className="text-muted-foreground">Subcategoría</span>
                  <select className="h-9 w-full rounded-lg border border-white/10 bg-white/[0.03] px-2 text-sm" value={subcat} onChange={(e) => setSubcat(e.target.value)} disabled={!categoria}>
                    <option value="">Elige una subcategoría…</option>
                    {(categoria?.subcategorias ?? []).map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
              </section>

              {/* Contenido */}
              <section className="space-y-2">
                <h3 className="text-[13px] font-semibold">Lo que verán los compradores</h3>
                <label className="block space-y-1 text-[12px]">
                  <span className="flex justify-between text-muted-foreground">
                    Título <span className={tituloEdit.length > 150 ? 'text-rose-300' : ''}>{tituloEdit.length}/150</span>
                  </span>
                  <Input value={tituloEdit} onChange={(e) => setTituloEdit(e.target.value)} />
                </label>
                <label className="block space-y-1 text-[12px]">
                  <span className="flex justify-between text-muted-foreground">
                    Descripción (texto, sin formato) <span className={descripcion.length > 5000 ? 'text-rose-300' : ''}>{descripcion.length}/5000</span>
                  </span>
                  <Textarea rows={6} value={descripcion} onChange={(e) => { setDescripcion(e.target.value); setDescripcionDelTitulo(false); }} />
                  {descripcionDelTitulo && <span className="block text-[11px] text-amber-300">El proveedor no trae descripción de texto (solo imágenes): hemos puesto el título. Escríbela mejor si quieres.</span>}
                </label>
                <p className="text-[11px] text-muted-foreground">El título y la descripción vienen del proveedor tal cual (normalmente en inglés). Tradúcelos aquí si quieres.</p>
                <div className="space-y-1">
                  <span className="text-[12px] text-muted-foreground">Fotos (la primera es la portada, máximo 9)</span>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                    {fotos.map((url, i) => (
                      <div key={url} className="group relative aspect-square overflow-hidden rounded-lg border border-white/10">
                        <Foto src={url} ancho={240} className="size-full object-cover" />
                        {i === 0 && <Badge className="absolute left-1 top-1 gap-1 bg-black/70 px-1 py-0 text-[10px]"><Star className="size-2.5" /> Portada</Badge>}
                        <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/60 p-0.5">
                          {i > 0 ? (
                            <button type="button" title="Poner de portada" aria-label="Poner de portada" className="size-6 rounded text-[13px] hover:bg-white/15" onClick={() => setFotos((f) => [url, ...f.filter((x) => x !== url)])}>
                              ★
                            </button>
                          ) : (
                            <span />
                          )}
                          <button type="button" title="Quitar foto" aria-label="Quitar foto" className="size-6 rounded text-[13px] text-rose-300 hover:bg-white/15" onClick={() => setFotos((f) => f.filter((x) => x !== url))}>
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </>
          )}
        </div>

        <footer className="space-y-1.5 border-t border-white/[0.07] px-4 py-3">
          {error && prep && <Alert variant="danger" title="No se pudo publicar">{error}</Alert>}
          {problemas.length > 0 && prep && !hecho && !prep.yaPublicado && <p className="text-[11px] text-amber-300">{problemas[0]}</p>}
          {prep && !hecho && !prep.yaPublicado && (
            <label className="flex items-start gap-2 text-[12px]">
              <input type="checkbox" className="mt-0.5 size-3.5 accent-indigo-500" checked={precioAuto} onChange={(e) => setPrecioAuto(e.target.checked)} />
              <span>
                <strong>Precio automático:</strong> cuando cambie el coste del proveedor, mi precio sube o baja solo con mi regla de precios (con frenos para que no baile; lo puedes apagar cuando quieras).
                {paisesIncluido.length > 0 && <span className="block text-muted-foreground">Con el envío gratis: la regla mueve el precio del producto y el de cada país se recalcula con su envío exacto; si cambia el envío, se ajusta al céntimo.</span>}
              </span>
            </label>
          )}
          {hecho ? (
            <Button className="w-full" variant="gradient" onClick={onClose}>
              <CheckCircle2 /> Listo
            </Button>
          ) : (
            <Button className="w-full" variant="gradient" disabled={enviando || !prep || problemas.length > 0 || Boolean(prep?.yaPublicado)} onClick={() => void publicar()}>
              {enviando ? <Loader2 className="animate-spin" /> : null} {porCotizar.length ? 'Cotizar el envío exacto y publicar' : 'Publicar en Retador'}
            </Button>
          )}
        </footer>
      </div>
    </div>
  );
}
