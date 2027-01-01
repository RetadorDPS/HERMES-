/** Presupuesto de IA futura (apagada) y catálogo autorizado (bloqueado mientras las licencias estén pendientes). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IA_PROPIA_ACTIVA, PRECIOS_REFERENCIA, RESERVA_IA_USD, costeLlamada, puedeUsarIaPropia, reservaMensual } from '../../supabase/functions/_compartido/presupuesto-ia';
import { MATRIZ_HOY, simularPrecarga, usoPermitido } from '../../supabase/functions/_compartido/catalogo-autorizado';

test('IA propia apagada; DropshipPilot solo sin bolsa; conjunto = misma bolsa que Retador (no se duplica)', () => {
  assert.equal(IA_PROPIA_ACTIVA, false);
  assert.deepEqual(Object.values(RESERVA_IA_USD.dropshippilot), [0, 0, 0, 0]);
  assert.deepEqual(RESERVA_IA_USD.ambas, RESERVA_IA_USD.retador);
  assert.equal(puedeUsarIaPropia({ producto: 'retador', nivel: 'premium', gastadoMesUsd: 0, costeEstimadoUsd: 0.01 }).permitido, false);
  // Con el interruptor encendido (solo para la prueba)
  const on = (g: number, c: number, nivel: any = 'pro', producto: any = 'ambas') => puedeUsarIaPropia({ producto, nivel, gastadoMesUsd: g, costeEstimadoUsd: c, activa: true });
  assert.equal(on(0.7, 0.05).permitido, true);
  assert.deepEqual(on(0.79, 0.05), { permitido: false, motivo: 'agotada', alternativa: 'Se ofrece la versión guiada (sin IA) o tu propio asistente por MCP.' });
  assert.equal((on(0, 0.01, 'premium', 'dropshippilot') as any).motivo, 'sin_bolsa');
});

test('cifras de la adenda: coste por llamada, 100 tareas de 3 llamadas y reserva de 1.000 activos', () => {
  const c = (p: keyof typeof PRECIOS_REFERENCIA) => costeLlamada(2000, 500, PRECIOS_REFERENCIA[p]);
  assert.equal(c('economico').toFixed(5), '0.00045');
  assert.equal(c('medio').toFixed(3), '0.009');
  assert.equal(c('alto').toFixed(3), '0.036');
  assert.equal((c('alto') * 300).toFixed(2), '10.80');
  const r = reservaMensual({ activos: 1000, pctPagadores: 0.05, reparto: [60, 30, 10], producto: 'ambas' });
  assert.deepEqual([r.starter, r.pro, r.premium, r.total], [30, 15, 5, 31]);
  assert.equal(reservaMensual({ activos: 1000, pctPagadores: 0.05, reparto: [60, 30, 10], producto: 'ambas', gratisPorUsuario: 0.04 }).reservaGratis, 38, '950 gratuitos × 0,04');
});

test('catálogo: hoy todo PENDIENTE → precarga bloqueada; simulación de ahorro por reutilización', () => {
  assert.equal(usoPermitido(MATRIZ_HOY, 'CJ_DROPSHIPPING', 'precargar').permitido, false);
  assert.equal(usoPermitido(MATRIZ_HOY, 'ALIEXPRESS', 'enviar_a_ia').permitido, false);
  assert.equal(simularPrecarga({ presupuestoPuntos: 500, puntosPorFicha: 60, demandaFichasDia: 40, reutilizacion: 0.6, permitido: false }).bloqueada, true);
  const s = (r: number) => simularPrecarga({ presupuestoPuntos: 500, puntosPorFicha: 60, demandaFichasDia: 40, reutilizacion: r, permitido: true });
  assert.equal(s(0).fichasPrecargables, 8);
  assert.deepEqual([0, 0.3, 0.6, 0.9].map((r) => s(r).ahorroPuntos), [0, 720, 1440, 2160]);
});
