/** Consumo del vendedor y del administrador: cuentas con datos reales de forma, sin inventar cuotas. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filasConsumo, resumenProveedores } from '../../src/lib/consumo/resumen';

test('vendedor: porcentaje, periodo y estado; orden fijo; tipos desconocidos fuera', () => {
  const f = filasConsumo({
    FICHA: { ventana: 'TOTAL', limiteVentana: 5, usadoVentana: 4, limiteDia: 2, usadoDia: 0 },
    BUSQUEDA: { ventana: 'MES', limiteVentana: 60, usadoVentana: 6, limiteDia: 15, usadoDia: 15 },
    RARO: { ventana: 'MES', limiteVentana: 1, usadoVentana: 0, limiteDia: 1, usadoDia: 0 } as any,
  });
  assert.deepEqual(f.map((x) => x.tipo), ['BUSQUEDA', 'FICHA']);
  assert.equal(f[0].estado, 'agotado', 'el tope de hoy cuenta');
  assert.equal(f[1].pct, 80);
  assert.equal(f[1].estado, 'casi');
  assert.equal(f[1].periodo, 'en total');
});

test('administrador: hoy, media de 7 días, pico y puntos mínimos de CJ sobre 50.000', () => {
  const filas = [
    { proveedor: 'CJ_DROPSHIPPING', dia: '2026-12-30', llamadas: 100, rechazos: 0, tope: null },
    { proveedor: 'CJ_DROPSHIPPING', dia: '2027-01-01', llamadas: 40, rechazos: 0, tope: null },
    { proveedor: 'ALIEXPRESS', dia: '2026-12-24', llamadas: 2286, rechazos: 0, tope: null },
    { proveedor: 'ALIEXPRESS', dia: '2027-01-01', llamadas: 1200, rechazos: 0, tope: null },
  ];
  const [cj, ali] = resumenProveedores(filas, '2027-01-01');
  assert.equal(cj.hoy, 40);
  assert.equal(cj.media7, 20);
  assert.equal(cj.puntosMinimosHoy, 400);
  assert.equal(cj.pctCuotaMinimo, 0.8);
  assert.equal(cj.estado, 'bien');
  assert.deepEqual(ali.pico30, { llamadas: 2286, dia: '2026-12-24' });
  assert.equal(ali.puntosMinimosHoy, null, 'AliExpress no usa puntos');
  assert.equal(ali.cuota?.puntosDia, null, 'su cuota no se inventa');
  assert.equal(ali.estado, 'sin_verificar', 'sin cuota publicada no se dice «con margen»');
});
