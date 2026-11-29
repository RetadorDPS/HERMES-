'use client';

/**
 * «Asistente de IA»: claves personales para conectar Claude (u otro asistente compatible con MCP) a DropshipPilot.
 * La clave se enseña UNA sola vez al crearla (la base solo guarda su huella) y se puede anular cuando se quiera.
 * Con ella el asistente busca, añade al catálogo, completa fichas, cotiza envíos y publica en Retador como su dueño,
 * gastando su cupo del plan y con las mismas comprobaciones que la app (función `mcp`).
 */
import { useCallback, useEffect, useState } from 'react';
import { Bot, Check, Copy, Loader2, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { supabase } from '@/lib/supabase/cliente';
import { SUPABASE_URL } from '@/lib/supabase/config';
import { formatRelative } from '@/lib/utils';

interface Clave {
  id: string;
  nombre: string;
  prefijo: string;
  creadaEn: string;
  ultimoUso: string | null;
  anuladaEn: string | null;
}

const direccionMcp = (clave: string) => `${SUPABASE_URL}/functions/v1/mcp/${clave}`;

function Copiar({ texto, etiqueta }: { texto: string; etiqueta: string }) {
  const [hecho, setHecho] = useState(false);
  return (
    <Button
      size="sm"
      variant="outline"
      className="shrink-0"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto);
          setHecho(true);
          setTimeout(() => setHecho(false), 2000);
        } catch {
          /* sin permiso para el portapapeles: se puede copiar a mano */
        }
      }}
    >
      {hecho ? <Check className="size-4" /> : <Copy className="size-4" />}
      {hecho ? 'Copiado' : etiqueta}
    </Button>
  );
}

export function AsistenteIA() {
  const [claves, setClaves] = useState<Clave[] | null>(null);
  const [nombre, setNombre] = useState('');
  const [nueva, setNueva] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const { data, error: e } = await supabase().from('ClaveAsistente').select('id,nombre,prefijo,creadaEn,ultimoUso,anuladaEn').order('creadaEn', { ascending: false });
    if (e) setError('No se pudieron leer tus claves. Recarga la página.');
    else setClaves((data ?? []) as Clave[]);
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const crear = async () => {
    setTrabajando(true);
    setError(null);
    const { data, error: e } = await supabase().rpc('asistente_crear_clave', { p_nombre: nombre.trim() || 'Mi asistente' });
    setTrabajando(false);
    if (e) {
      setError(/5 claves/.test(e.message) ? 'Ya tienes 5 claves activas: anula alguna antes de crear otra.' : 'No se pudo crear la clave. Inténtalo de nuevo.');
      return;
    }
    setNueva(String((data as any)?.clave ?? ''));
    setNombre('');
    void cargar();
  };

  const anular = async (id: string) => {
    if (!window.confirm('¿Anular esta clave? El asistente que la use dejará de funcionar al momento.')) return;
    const { error: e } = await supabase().rpc('asistente_anular_clave', { p_id: id });
    if (e) setError('No se pudo anular la clave. Inténtalo de nuevo.');
    void cargar();
  };

  const activas = (claves ?? []).filter((c) => !c.anuladaEn);

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bot className="size-4 text-indigo-300" /> Asistente de IA
        </CardTitle>
        <CardDescription>
          Conecta Claude a tu cuenta y pídele en el chat que busque productos, los añada a tu catálogo y los publique en tu tienda de Retador. Gasta tu cupo del
          plan igual que la app, y antes de publicar te enseña la propuesta y te pide permiso.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-[12.5px]">
        {error && <Alert variant="danger">{error}</Alert>}

        {nueva && (
          <Alert variant="success" title="Tu dirección para el asistente (cópiala ahora: no se volverá a enseñar)">
            <div className="mt-2 space-y-2">
              <p className="rounded-md bg-black/30 p-2 font-mono text-[11px] leading-relaxed">{direccionMcp(nueva)}</p>
              <div className="flex flex-wrap gap-2">
                <Copiar texto={direccionMcp(nueva)} etiqueta="Copiar dirección" />
                <Button size="sm" variant="ghost" onClick={() => setNueva(null)}>
                  Ya la he guardado
                </Button>
              </div>
              <p className="text-[11.5px]">Quien tenga esta dirección puede usar tu cuenta: no la compartas. Si se te escapa, anúlala abajo y crea otra.</p>
            </div>
          </Alert>
        )}

        <div className="space-y-1.5 rounded-lg border border-white/[0.07] bg-white/[0.02] p-3">
          <p className="font-medium">Cómo conectarlo</p>
          <ol className="list-decimal space-y-1 pl-5 text-[12px] text-muted-foreground">
            <li>Crea una clave aquí y copia la dirección.</li>
            <li>
              En Claude (web, ordenador o móvil): <span className="text-foreground">Configuración → Conectores → Añadir conector personalizado</span>, ponle de nombre
              «DropshipPilot» y pega la dirección.
            </li>
            <li>En un chat nuevo, pídele por ejemplo: «Busca auriculares inalámbricos en AliExpress y publica en mi tienda de Retador los 3 más vendidos».</li>
          </ol>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre (por ejemplo: Claude del móvil)" maxLength={60} className="h-9 min-w-0 flex-1" aria-label="Nombre de la clave" />
          <Button size="sm" variant="gradient" disabled={trabajando || activas.length >= 5} onClick={crear}>
            {trabajando && <Loader2 className="size-4 animate-spin" />}
            Crear clave
          </Button>
        </div>

        {claves === null ? (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Cargando tus claves…
          </p>
        ) : claves.length === 0 ? (
          <p className="text-muted-foreground">Todavía no tienes ninguna clave.</p>
        ) : (
          <ul className="space-y-1.5">
            {claves.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2">
                <span className="min-w-0">
                  <span className="font-medium">{c.nombre}</span>
                  <span className="text-muted-foreground"> · {c.prefijo}…</span>
                  <span className="block text-[11px] text-muted-foreground">
                    {c.anuladaEn ? `Anulada ${formatRelative(c.anuladaEn)}` : c.ultimoUso ? `Usada ${formatRelative(c.ultimoUso)}` : `Creada ${formatRelative(c.creadaEn)}, sin usar todavía`}
                  </span>
                </span>
                {!c.anuladaEn && (
                  <Button size="sm" variant="outline" onClick={() => void anular(c.id)}>
                    <Trash2 className="size-4" /> Anular
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
