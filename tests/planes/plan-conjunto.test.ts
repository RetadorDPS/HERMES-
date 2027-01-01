/** Plan conjunto con Retador: el contrato de hoy no cambia y la oferta 2027 solo se usa si Retador la anuncia. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planDesdeRetador, sePuedeAplicar } from '../../supabase/functions/_compartido/plan-conjunto';

test('contrato de hoy (1.6): Gratis → Prueba, Pro → Starter, Premium → Pro', () => {
  assert.deepEqual(planDesdeRetador({ plan: 'gratis', plan_conjunto: true }), { plan: 'TRIAL', version: 'legado' });
  assert.deepEqual(planDesdeRetador({ plan: 'Pro', plan_conjunto: true }), { plan: 'STARTER', version: 'legado' });
  assert.deepEqual(planDesdeRetador({ plan: 'premium', plan_conjunto: true }), { plan: 'PRO', version: 'legado' });
  assert.equal(planDesdeRetador({ plan: 'starter', plan_conjunto: true }), null, 'Starter no existe en el contrato de hoy: no se adivina');
});

test('oferta 2027 (solo si Retador la anuncia): mismo nombre en las dos apps', () => {
  const o = (plan: string) => planDesdeRetador({ plan, plan_conjunto: true, oferta_version: '2027-01' });
  assert.deepEqual(o('gratis'), { plan: 'TRIAL', version: '2027-01' });
  assert.deepEqual(o('starter'), { plan: 'STARTER', version: '2027-01' });
  assert.deepEqual(o('pro'), { plan: 'PRO', version: '2027-01' });
  assert.deepEqual(o('premium'), { plan: 'PREMIUM', version: '2027-01' });
  assert.equal(o('oro'), null);
});

test('sin plan conjunto no se toca nada; A medida nunca se cambia', () => {
  assert.equal(planDesdeRetador({ plan: 'pro', plan_conjunto: false }), null);
  assert.equal(planDesdeRetador(null), null);
  assert.equal(sePuedeAplicar({ plan: 'ENTERPRISE', planOrigen: 'RETADOR' }), false);
  assert.equal(sePuedeAplicar({ plan: 'PRO', planOrigen: 'PROPIO' }), false, 'un plan propio más alto no se baja');
  assert.equal(sePuedeAplicar({ plan: 'TRIAL', planOrigen: 'PROPIO' }), true);
});
