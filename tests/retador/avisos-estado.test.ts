/** Avisos de Retador: idempotentes, pero un aviso fallado o cortado se vuelve a hacer. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { debeProcesarseAviso } from '../../supabase/functions/retador-avisos/avisos-estado';

const ahora = Date.parse('2027-01-01T12:00:00Z');
test('nuevo sí; hecho bien no; hecho con error sí', () => {
  assert.equal(debeProcesarseAviso(null, ahora), true);
  assert.equal(debeProcesarseAviso({ procesadoEn: '2027-01-01T11:00:00Z', error: null }, ahora), false);
  assert.equal(debeProcesarseAviso({ procesadoEn: '2027-01-01T11:00:00Z', error: 'HTTP 500' }, ahora), true);
});
test('a medias: en marcha no se duplica; cortado hace más de 2 min se rehace', () => {
  assert.equal(debeProcesarseAviso({ procesadoEn: null, recibidoEn: '2027-01-01T11:59:30' }, ahora), false);
  assert.equal(debeProcesarseAviso({ procesadoEn: null, recibidoEn: '2027-01-01T11:50:00' }, ahora), true);
});
