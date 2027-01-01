/** Registro de llamadas físicas a proveedores: solo contadores, sin consultas ni claves; agrega por dirección y resultado. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RegistroLlamadas, limpiarEndpoint } from '../../supabase/functions/_compartido/registro-llamadas';

const fijo = () => new Date('2027-01-01T12:00:00Z');

test('la dirección se guarda sin dominio, sin versión y sin consulta (nunca viaja un dato de búsqueda)', () => {
  assert.equal(limpiarEndpoint('https://developers.cjdropshipping.com/api2.0/v1/product/listV2?keyWord=zapatillas%20rojas&page=2'), '/product/listV2');
  assert.equal(limpiarEndpoint('aliexpress.ds.product.get'), 'aliexpress.ds.product.get');
});

test('CJ: agrega por dirección y resultado, con los puntos de su tabla', () => {
  const r = new RegistroLlamadas('CJ_DROPSHIPPING', 'x', 'otro', fijo);
  r.fijarContexto('refrescar', 'vigilante');
  r.anotar({ endpoint: 'https://developers.cjdropshipping.com/api2.0/v1/product/variant/query?pid=1', ok: true, ms: 300 });
  r.anotar({ endpoint: 'https://developers.cjdropshipping.com/api2.0/v1/product/stock/getInventoryByPid?pid=1', ok: true, ms: 500 });
  r.anotar({ endpoint: 'https://developers.cjdropshipping.com/api2.0/v1/product/listV2?keyWord=a', ok: true, ms: 800 });
  r.anotar({ endpoint: 'https://developers.cjdropshipping.com/api2.0/v1/product/listV2?keyWord=b', ok: false, limite: true, ms: 100 });
  const filas = r.filas();
  const v = filas.find((f) => f.endpoint === '/product/variant/query')!;
  assert.deepEqual({ dia: v.dia, accion: v.accion, origen: v.origen, llamadas: v.llamadas, puntos: v.puntos }, { dia: '2027-01-01', accion: 'refrescar', origen: 'vigilante', llamadas: 1, puntos: 10 });
  assert.equal(filas.find((f) => f.endpoint === '/product/listV2' && f.resultado === 'ok')!.puntos, 50);
  assert.equal(filas.find((f) => f.resultado === 'limite')!.llamadas, 1);
  assert.equal(r.total, 4);
});

test('AliExpress: sin puntos (no usa puntos); origen desconocido se guarda como «otro»', () => {
  const r = new RegistroLlamadas('ALIEXPRESS', 'x', 'otro', fijo);
  r.fijarContexto('buscar', 'alguien-raro');
  r.anotar({ endpoint: 'aliexpress.ds.text.search', ok: true, ms: 900 });
  r.anotar({ endpoint: 'aliexpress.ds.text.search', ok: true, ms: 1100 });
  const [f] = r.filas();
  assert.deepEqual({ llamadas: f.llamadas, puntos: f.puntos, origen: f.origen, ms_total: f.ms_total, ms_max: f.ms_max }, { llamadas: 2, puntos: null, origen: 'otro', ms_total: 2000, ms_max: 1100 });
});

test('volcar nunca rompe la petición aunque la base no tenga la tabla', async () => {
  const r = new RegistroLlamadas('CJ_DROPSHIPPING', 'a', 'usuario', fijo);
  r.anotar({ endpoint: '/product/query', ok: true, ms: 1 });
  r.puntosDeCuenta({ total: 50000, usedToday: 20 });
  let recibido: any = null;
  assert.equal(await r.volcar({ rpc: async (_f, a) => { recibido = a; return { error: null }; } }), true);
  assert.equal(recibido.p_cuenta.usadosHoy, 20);
  assert.equal(await r.volcar({ rpc: async () => { throw new Error('no existe'); } }), false);
  assert.equal(await r.volcar({ rpc: async () => ({ error: { message: 'relation does not exist' } }) }), false);
});
