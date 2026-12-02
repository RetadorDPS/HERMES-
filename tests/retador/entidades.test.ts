// Pruebas de la limpieza de entidades HTML de los textos de los proveedores (CJ escribe «monta&ntilde;a»).
// Ejecutar: npx tsx tests/retador/entidades.test.ts
import assert from 'node:assert/strict';
import { decodificarEntidades } from '../../supabase/functions/_compartido/entidades';
import { descripcionInicial, tituloLimpio } from '../../src/lib/retador/plan-publicacion';

assert.equal(decodificarEntidades('Bicicleta de monta&ntilde;a'), 'Bicicleta de montaña');
assert.equal(decodificarEntidades('A&Ntilde;O &iquest;Qu&eacute;? 5&deg;C &hellip;'), 'AÑO ¿Qué? 5°C …');
assert.equal(decodificarEntidades('Caf&#233; &#xE9;'), 'Café é');
// Una entidad desconocida se deja tal cual (nunca se inventa un carácter)
assert.equal(decodificarEntidades('&desconocida;'), '&desconocida;');
// «&lt;b&gt;» escrito como texto queda como texto (la función del servidor quita las etiquetas ANTES de traducir)
assert.equal(decodificarEntidades('&lt;b&gt; garant&iacute;a&nbsp;de 1&nbsp;a&ntilde;o'), '<b> garantía de 1 año');
assert.equal(tituloLimpio('Mochila de monta&ntilde;a'), 'Mochila de montaña');
assert.deepEqual(descripcionInicial({ titulo: 'T&iacute;tulo', descripcion: 'Descripci&oacute;n', imagenes: [] }), { texto: 'Descripción', delTitulo: false });
assert.deepEqual(descripcionInicial({ titulo: 'T&iacute;tulo', descripcion: '', imagenes: [] }), { texto: 'Título', delTitulo: true });
console.log('entidades: correcto');
