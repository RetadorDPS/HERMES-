/**
 * Autoridad de cuota compartida (simulador en memoria = referencia del contrato) y adaptador de DropshipPilot.
 * Nada llama a CJ ni a AliExpress: el «proveedor» es una función de prueba.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AutoridadMemoria, PRESUPUESTO_CJ_PROPUESTO, conCuota, type PeticionReserva } from '../../supabase/functions/_compartido/cuota-compartida';

const CUENTA = 'cj-huella-prueba';
let reloj = Date.parse('2027-01-01T10:00:00Z');
const nueva = () => new AutoridadMemoria([{ cuenta: CUENTA, ...PRESUPUESTO_CJ_PROPUESTO }], () => reloj);
let n = 0;
const pet = (p: Partial<PeticionReserva>): PeticionReserva => ({ clave: `k${n++}`, cuenta: CUENTA, app: 'dropshippilot', prioridad: 'vendedor', inquilino: 'v1', endpoint: '/product/query', puntos: 10, ...p });

test('el presupuesto propuesto suma 50.000 y respeta el reparto 15/5/10/10/5/5 mil', () => {
  const b = PRESUPUESTO_CJ_PROPUESTO.bolsas;
  assert.equal(Object.values(b).reduce((a, x) => a + x, 0), 50_000);
  assert.deepEqual([b.compradores_pedidos, b.urgencias, b.acciones_vendedor, b.vigilancia, b.operacion_retador, b.colchon], [15_000, 5_000, 10_000, 10_000, 5_000, 5_000]);
});

test('idempotencia: la misma clave no gasta dos veces', async () => {
  const a = nueva();
  const r1 = await a.reservar(pet({ clave: 'igual' }));
  const r2 = await a.reservar(pet({ clave: 'igual' }));
  assert.ok(r1.ok && r2.ok);
  assert.equal(r1.ok && r1.reserva, r2.ok && r2.reserva);
  assert.equal(r2.ok && r2.repetida, true);
  assert.equal((await a.estado(CUENTA))!.reservado, 10);
});

test('cancelar libera; caducar SIN confirmar NO libera: queda «incierta» y cuenta como gastada hasta reconciliar', async () => {
  const a = nueva();
  const r = await a.reservar(pet({ puntos: 50 }));
  assert.ok(r.ok);
  await a.cancelar(r.ok ? r.reserva : '');
  assert.equal((await a.estado(CUENTA))!.reservado, 0);
  const r2 = await a.reservar(pet({ puntos: 50, caducaEnMs: 1000 }));
  assert.ok(r2.ok);
  reloj += 2000;
  const e = (await a.estado(CUENTA))!;
  assert.equal(e.reservado, 0);
  assert.equal(e.inciertas, 1);
  assert.equal(e.gastadoReal, 50, 'la incierta cuenta como gastada');
  await a.resolverIncierta(r2.ok ? r2.reserva : '', false, 0);
  assert.equal((await a.estado(CUENTA))!.gastadoReal, 0, 'se supo que no salió: se libera');
  const r3 = await a.reservar(pet({ puntos: 50 }));
  await a.confirmar(r3.ok ? r3.reserva : '', 40);
  assert.equal((await a.estado(CUENTA))!.gastadoReal, 40);
});

test('reparto justo: un vendedor no se come la bolsa de todos', async () => {
  const a = nueva();
  let ok = 0;
  for (let i = 0; i < 120; i++) {
    const r = await a.reservar(pet({ inquilino: 'acaparador', puntos: 10 }));
    if (r.ok) { ok++; await a.confirmar(r.reserva, 10); } else assert.equal(r.motivo, 'inquilino');
  }
  assert.equal(ok, 100, '1.000 puntos al día por vendedor');
  assert.equal((await a.reservar(pet({ inquilino: 'otro' }))).ok, true, 'los demás siguen pudiendo');
});

test('lo de compradores y pedidos nunca se presta; el colchón solo para alta prioridad', async () => {
  const a = nueva();
  // La vigilancia agota su bolsa (10.000) en bloques
  for (let i = 0; i < 10; i++) { const r = await a.reservar(pet({ prioridad: 'vigilancia', inquilino: null, puntos: 1000 })); assert.ok(r.ok); await a.confirmar(r.ok ? r.reserva : '', 1000); }
  const sinMas = await a.reservar(pet({ prioridad: 'vigilancia', inquilino: null, puntos: 10 }));
  assert.equal(sinMas.ok, false, 'la vigilancia no toma del colchón');
  // Pedidos agotan su bolsa y siguen con el colchón
  for (let i = 0; i < 15; i++) { const r = await a.reservar(pet({ prioridad: 'pedido', inquilino: null, puntos: 1000 })); await a.confirmar(r.ok ? r.reserva : '', 1000); }
  const extra = await a.reservar(pet({ prioridad: 'pedido', inquilino: null, puntos: 1000 }));
  assert.equal(extra.ok && extra.bolsa, 'colchon');
});

test('reconciliar: si otra app gastó la cuenta, la baja prioridad se corta antes que los pedidos', async () => {
  const a = nueva();
  // El proveedor dice que hoy la cuenta ya lleva 30.000 gastados por fuera (un panel, otra herramienta)
  await a.reconciliar(CUENTA, 30_000);
  const e = (await a.estado(CUENTA))!;
  assert.equal(e.gastadoReal, 30_000);
  // Quedan 20.000 de verdad; 25.000 son de compradores/urgencias/colchón y no se prestan → la baja prioridad no puede
  assert.equal((await a.reservar(pet({ prioridad: 'vendedor', puntos: 10 }))).ok, false);
  assert.equal((await a.reservar(pet({ prioridad: 'comprador', inquilino: null, puntos: 10 }))).ok, true);
});

test('simulación: 50 sesiones a la vez nunca pasan del total ni de su bolsa', async () => {
  const a = nueva();
  const tareas = Array.from({ length: 50 }, (_, s) => (async () => {
    let hechas = 0;
    for (let i = 0; i < 40; i++) {
      const r = await a.reservar(pet({ inquilino: `v${s}`, puntos: 10 }));
      if (!r.ok) break;
      await Promise.resolve();
      await a.confirmar(r.reserva, 10);
      hechas++;
    }
    return hechas;
  })());
  const hechas = await Promise.all(tareas);
  const e = (await a.estado(CUENTA))!;
  assert.ok(e.porBolsa.acciones_vendedor.confirmado <= 10_000);
  assert.equal(e.porBolsa.acciones_vendedor.confirmado, hechas.reduce((x, y) => x + y, 0) * 10);
  assert.ok(e.gastadoReal <= 50_000);
});

test('adaptador: sin cupo NO llama al proveedor; con cupo confirma lo real y reconcilia', async () => {
  const a = nueva();
  let llamadas = 0;
  const llamar = async () => { llamadas++; return { resultado: 'ok', puntosReales: 10, usadosHoyCuenta: 123 }; };
  const bien = await conCuota(a, { activa: true, peticion: pet({}) }, llamar);
  assert.deepEqual(bien, { ok: true, resultado: 'ok' });
  assert.equal((await a.estado(CUENTA))!.gastadoReal, 123, 'lo que dice CJ manda si es mayor');
  const nada = await conCuota(a, { activa: true, peticion: pet({ puntos: 999_999 }) }, llamar);
  assert.equal(nada.ok, false);
  assert.equal(llamadas, 1);
});

test('adaptador: autoridad caída → activa no llama; sin activar sigue con el freno local', async () => {
  const caida = { reservar: async () => { throw new Error('sin red'); } } as any;
  let llamadas = 0;
  const llamar = async () => { llamadas++; return { resultado: 1 }; };
  assert.equal((await conCuota(caida, { activa: true, peticion: pet({}) }, llamar)).ok, false);
  assert.equal(llamadas, 0);
  assert.equal((await conCuota(caida, { activa: false, peticion: pet({}), sinAutoridad: async () => true }, llamar)).ok, true);
  assert.equal((await conCuota(caida, { activa: false, peticion: pet({}), sinAutoridad: async () => false }, llamar)).ok, false);
  assert.equal(llamadas, 1);
});

/* ═══ Pruebas de la revisión de ChatGPT (P0) ═══ */
const PROVEEDOR = () => { let n = 0; return { llamar: async () => { n++; return { resultado: `respuesta-${n}`, puntosReales: 10 }; }, llamadas: () => n }; };

test('P0-1: activa y sin autoridad (null) → 0 llamadas, aunque el freno local diga que sí', async () => {
  const p = PROVEEDOR();
  const r = await conCuota(null, { activa: true, peticion: pet({}), sinAutoridad: async () => true }, p.llamar);
  assert.equal(r.ok, false);
  assert.equal(p.llamadas(), 0);
  // Autoridad que falla (red) en modo activo: tampoco
  const caida = { reservar: async () => { throw new Error('sin red'); } } as any;
  assert.equal((await conCuota(caida, { activa: true, peticion: pet({}), sinAutoridad: async () => true }, p.llamar)).ok, false);
  assert.equal(p.llamadas(), 0);
});

test('P0-2: la misma clave dos veces seguidas → UNA llamada física, 10 puntos y el mismo resultado', async () => {
  const a = nueva();
  const p = PROVEEDOR();
  const peticion = pet({ clave: 'operacion-1' });
  const r1 = await conCuota(a, { activa: true, peticion }, p.llamar);
  const r2 = await conCuota(a, { activa: true, peticion }, p.llamar);
  assert.equal(p.llamadas(), 1);
  assert.equal((await a.estado(CUENTA))!.gastadoReal, 10);
  assert.deepEqual([r1.ok && r1.resultado, r2.ok && r2.resultado, r2.ok && r2.repetida], ['respuesta-1', 'respuesta-1', true]);
});

test('P0-2: la misma clave a la vez → una llamada; la otra recibe «en curso»', async () => {
  const a = nueva();
  let n = 0;
  const lenta = async () => { n++; await new Promise((r) => setTimeout(r, 20)); return { resultado: 'ok', puntosReales: 10 }; };
  const peticion = pet({ clave: 'a-la-vez' });
  const [x, y] = await Promise.all([conCuota(a, { activa: true, peticion }, lenta), conCuota(a, { activa: true, peticion }, lenta)]);
  assert.equal(n, 1);
  assert.deepEqual([x.ok, y.ok ? 'ok' : (y as any).motivo].sort(), ['en_curso', true].sort() as any);
});

test('una clave reutilizada para OTRA petición se rechaza; una dudosa no se repite hasta reconciliar', async () => {
  const a = nueva();
  const p = PROVEEDOR();
  await conCuota(a, { activa: true, peticion: pet({ clave: 'x', endpoint: '/product/query' }) }, p.llamar);
  const otra = await conCuota(a, { activa: true, peticion: pet({ clave: 'x', endpoint: '/logistic/freightCalculate' }) }, p.llamar);
  assert.equal(!otra.ok && otra.motivo, 'clave_reutilizada');
  // Confirmación que nunca entra: caduca como incierta y no se vuelve a llamar con esa clave
  const sinConfirmar = { ...a, reservar: a.reservar.bind(a), confirmar: async () => { throw new Error('red'); }, reconciliar: a.reconciliar.bind(a), cancelar: a.cancelar.bind(a), estado: a.estado.bind(a), resolverIncierta: a.resolverIncierta.bind(a) };
  const r = await conCuota(sinConfirmar, { activa: true, peticion: pet({ clave: 'dudosa', caducaEnMs: 1000 }) }, p.llamar);
  assert.equal(r.ok && r.confirmacionPendiente, true);
  reloj += 2000;
  const rep = await conCuota(a, { activa: true, peticion: pet({ clave: 'dudosa', caducaEnMs: 1000 }) }, p.llamar);
  assert.equal(!rep.ok && rep.motivo, 'por_reconciliar');
  assert.equal(p.llamadas(), 2, 'la repetición dudosa no llamó');
  assert.equal((await a.estado(CUENTA))!.gastadoReal, 20, 'la dudosa cuenta como gastada');
});

test('cambio de día UTC: lo de ayer no cuenta hoy; fallo de red del proveedor cuenta lo reservado', async () => {
  const a = nueva();
  const r = await a.reservar(pet({ puntos: 500, inquilino: null }));
  await a.confirmar(r.ok ? r.reserva : '', 500);
  reloj += 24 * 3_600_000;
  assert.equal((await a.estado(CUENTA))!.gastadoReal, 0);
  await assert.rejects(conCuota(a, { activa: true, peticion: pet({ clave: 'red' }) }, async () => { throw new Error('timeout'); }));
  assert.equal((await a.estado(CUENTA))!.gastadoReal, 10);
});
