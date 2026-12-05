/**
 * Sugerencia de categoría con la lista REAL de Retador (18 categorías y sus subcategorías nuevas) y títulos REALES del
 * catálogo de DropshipPilot (CJ y AliExpress, con la categoría que trae el proveedor cuando la hay).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sugerirCategoria } from '../../src/lib/retador/sugerir-categoria';
import { LISTA_REAL } from './lista-retador-real';

const casos: Array<[titulo: string, categoriaProveedor: string | null, esperado: string]> = [
  ["Women's Sexy Elegant Evening Party Dresses Round Neck", 'Lady Dresses', 'moda/Ropa de fiesta y boda'],
  ['Bikini & Two-piece Swimsuit & Swimwear', 'Bikini Sets', 'moda/Ropa de baño'],
  ['Diamond Painting Natural Full Square Diamond Embroidery Rhinestone', 'Diamond Painting Cross Stitch', 'arte/Pintura con diamantes'],
  ['Marioneta de dedo y mano de felpa para niños', 'Animales de peluche y felpa', 'juguetes/Peluches'],
  ['THINKCAR THINKDIAG MINI escáner Auto OBD2', null, 'vehiculos/Diagnóstico y herramientas'],
  ['Ventilador de techo LED de 40W con luz E27 y control remoto', null, 'hogar/Climatización'],
  ['Teléfono Celular Android Samsung Galaxy S23 5G Original', null, 'electronica/Teléfonos'],
  ['SERVO S27 MINI Teléfono Inteligente Android Pequeño 3G', 'Teléfonos móviles', 'electronica/Teléfonos'],
  ['Teléfono Inteligente de Juguete Realista para Niños, Dispositivo Educativo', null, 'juguetes/Educativos'],
  ['Funda de teléfono para Xiaomi Redmi Note 15 Pro', null, 'electronica/Fundas y protectores'],
  ['Protector de Pantalla de Privacidad para Samsung A57 A37 A56 5g', null, 'electronica/Fundas y protectores'],
  ['Halloween Shouder Bags Creative 3D Cartoon Pumpkin Ghost Design Cute Bags Women Cell Phone', 'Shoulder Bags', 'eventos/Halloween'],
  ['Funda Protectora Antigolpes con Anillo Magnético y Soporte para Auto para Redmi Note 14 13', null, 'electronica/Fundas y protectores'],
  ['Consola de juegos arcade retro, emulador de Game boy', 'Juegos y accesorios', 'electronica/Gaming'],
  ['8Bitdo SN30 Pro Gamepad Bluetooth para Nintendo Switch 2 controlador de juego inalámbrico', 'Juegos y accesorios', 'electronica/Gaming'],
  ['Electric Blackhead Remover Vacuum Suction Pore Cleaner', 'Facial Care', 'belleza/Aparatos de belleza'],
  ['Multímetro Digital ANENG SZ305 Profesional', null, 'herramientas/Medición'],
  ['Estante organizador de escritorio de doble capa para oficina', 'Accesorios y organizador para escritorio', 'educacion/Organización de escritorio'],
  ['SONOFF Dongle Max Zigbee/Thread PoE Dongle-M', 'Electrónica inteligente', 'hogar/Casa inteligente'],
  ['Dog Nail Grinder Electric Pet Nail Trimmers Rechargeable', 'Pet Nail Polishers', 'mascotas/Higiene y aseo'],
  ['Camouflage pet supplies luminous dog collar', 'Pet Collars', 'mascotas/Paseo'],
  ['Pet Cat Toy Electronic Motion Cat Toy Interactive', 'Pet Chase Toys', 'mascotas/Juguetes'],
  ['Solar Powered Rechargeable Motion Sensor COB LED Work Light', 'Solar Lamps', 'hogar/Iluminación exterior y solar'],
  ['Rechargeable Motion Sensor Magnetic Battery Display LED Work Light', 'Flashlights & Torches', 'hogar/Linternas'],
  ['Reproductor MP3 con Bluetooth y WiFi, reproductor de música con pantalla táctil', 'Audio portátil y vídeo', 'electronica/Audio y vídeo para casa'],
  ['Portátil Ninkear S14 con AMD Ryzen 5 6600H, 16 GB de LPDDR5, SSD de 512 GB', 'Ordenadores portátiles', 'electronica/Laptops'],
  ['Cámaras de aire de TPU para bicicletas de montaña, 26/27,5/29 pulgadas', null, 'deportes/Ciclismo'],
  ['Outdoor Mountaineering Bag Tactical Leisure Bag Army Fan Travel Computer Bag', "Men's Backpacks", 'moda/Mochilas'],
  ['Halloween Couplet Banner Flag Decorative Hanging Cloth', 'Home Office Storage', 'eventos/Halloween'],
  ['Christmas Pendant Decoration Christmas Atmosphere Led Lights', 'Christmas Decoration Supplies', 'eventos/Navidad'],
  ['Smart Automatic Anti Barking Dog Collar Rechargeable Bark Stopper', 'Barking Control Equipments', 'mascotas/Paseo'],
  ['Smart Bluetooth electronic watch', 'Smart Wristbands', 'electronica/Smartwatches'],
  ['Women Watches Luxury Quartz Female Wrist Watches', 'Dress Watches', 'moda/Relojes'],
  ['Pure Color Thick Cotton Bath Towel Set Towel Set Increased Pure Cotton Beach Towel', 'Towels', 'hogar/Baño'],
  ['Spray Oral de Probióticos para un Aliento Fresco, Cuidado Bucal', null, 'belleza/Higiene bucal'],
  ['KP-845 Portable Outdoor Bluetooth Speaker Wireless Handheld Card-Compatible FM Radio RGB Lights Subwoofer In Stock', 'Speakers', 'electronica/Altavoces'],
  ['Amplificador de Bajos Douk Audio de 100W, Transductor Táctil, Mini Amplificador de Subwoofer', 'Equipos de audio y vídeo domésticos', 'electronica/Audio y vídeo para casa'],
  ['QCY HT05 ANC Auricular inalámbrico 40dB Cancelación de ruido Bluetooth 5.2', 'Audio portátil y vídeo', 'electronica/Audífonos'],
  ['Yoga Mat Non-slip Thick Exercise Mat', null, 'salud/Yoga y pilates'],
];

test('sugerencia de categoría con la lista real de Retador y títulos reales del catálogo', () => {
  for (const [titulo, categoria, esperado] of casos) {
    const r = sugerirCategoria(LISTA_REAL, titulo, categoria);
    assert.equal(r ? `${r.cat}/${r.subcat}` : null, esperado, titulo);
  }
});

test('nunca sugiere una subcategoría que Retador no tenga', () => {
  for (const [titulo, categoria] of casos) {
    const r = sugerirCategoria(LISTA_REAL, titulo, categoria);
    assert.ok(r, titulo);
    assert.ok(LISTA_REAL.find((c) => c.cat === r.cat)?.subcategorias.includes(r.subcat), titulo);
  }
});

test('con la lista antigua (sin subcategorías nuevas) se queda en las de siempre', () => {
  const antigua = LISTA_REAL.map((c) => ({ ...c, subcategorias: c.subcategorias.slice(0, 6) }));
  const r = sugerirCategoria(antigua, 'Dog Nail Grinder Electric Pet Nail Trimmers Rechargeable', 'Pet Nail Polishers');
  assert.equal(r ? `${r.cat}/${r.subcat}` : null, 'mascotas/Accesorios');
});
