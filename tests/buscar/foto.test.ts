/**
 * Buscar por foto: la reducción en el navegador nunca agranda una foto y deja el lado mayor en el tope; y los resultados
 * reales de AliExpress (prueba del 05/12/2026, normalizados como hace `ali-catalogo`) cumplen el contrato común aunque
 * lleguen SIN precio (el de la búsqueda por foto es de oferta) y con el número de producto en el formato 3256….
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_BYTES_FOTO, PASOS_REDUCCION, medidasReducidas } from '../../src/lib/real/reducir-foto';
import { problemasBusqueda } from '../../supabase/functions/_compartido/conector';

test('medidas: el lado mayor queda en el tope y una foto pequeña no se agranda', () => {
  assert.deepEqual(medidasReducidas(4032, 3024, 800), { ancho: 800, alto: 600 });
  assert.deepEqual(medidasReducidas(3024, 4032, 800), { ancho: 600, alto: 800 });
  assert.deepEqual(medidasReducidas(300, 200, 800), { ancho: 300, alto: 200 });
  assert.deepEqual(medidasReducidas(0, 0, 800), { ancho: 1, alto: 1 });
});

test('pasos de reducción: de mejor a peor y por debajo del límite de AliExpress', () => {
  assert.ok(MAX_BYTES_FOTO < 100 * 1024);
  for (let i = 1; i < PASOS_REDUCCION.length; i++) {
    const a = PASOS_REDUCCION[i - 1];
    const b = PASOS_REDUCCION[i];
    assert.ok(b.lado < a.lado || (b.lado === a.lado && b.calidad < a.calidad), `paso ${i}`);
  }
});

test('resultados reales de la búsqueda por foto cumplen el contrato (sin precio)', () => {
  const resultados = [
    {
      externalId: '3256808720520789',
      titulo: 'Bolsa de silicona para golosinas para perros, riñonera portátil para entrenamiento de perros',
      imagen: 'https://ae-pic-a1.aliexpress-media.com/kf/S223d13bf878e45a0b31fb3017145a0c5u.jpg',
      precioUsd: null,
      popularidad: 68,
      valoracion: 4.9,
      categoria: 'Artículos para mascotas',
      stock: null,
      url: 'https://www.aliexpress.com/item/3256808720520789.html',
    },
    {
      externalId: '3256809383648732',
      titulo: 'Bolsa de silicona para golosinas de perro, bolsa de cintura portátil para entrenamiento canino',
      imagen: 'https://ae-pic-a1.aliexpress-media.com/kf/S5b82a106e8bb4a2580c3ed403390c61aj.jpg',
      precioUsd: null,
      popularidad: 24,
      valoracion: 4.5,
      categoria: 'Artículos para mascotas',
      stock: null,
      url: 'https://www.aliexpress.com/item/3256809383648732.html',
    },
  ];
  assert.deepEqual(problemasBusqueda({ ok: true, resultados }), []);
});
