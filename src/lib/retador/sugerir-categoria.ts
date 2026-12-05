/**
 * Sugerencia de categoría de Retador para un producto del proveedor.
 *
 * Retador tiene su propia lista cerrada de categorías y subcategorías (la que informa `dropship-config`); los proveedores (CJ y
 * AliExpress) usan otras, casi siempre en inglés. Aquí se compara el título y la categoría del proveedor con palabras clave y se
 * propone la categoría de Retador más cercana. NUNCA se inventa una categoría: la sugerencia solo vale si la categoría y la
 * subcategoría existen en la lista que Retador acaba de enviar. La persona siempre confirma con un clic; no se aplica sola.
 */
import type { CategoriaRetador } from '@/lib/real/retador';

export interface SugerenciaCategoria {
  cat: string;
  nombreCat: string;
  subcat: string;
  /** true si nada encajaba y se propone «Otros / Varios» (solo si Retador tiene esa categoría). */
  porDefecto?: boolean;
}

/**
 * Cada regla: palabras (en minúsculas, sin tildes) y el destino en Retador. Van de lo más concreto a lo más general.
 * `excluir`: si alguna de estas palabras está en el TÍTULO, la regla no cuenta (un «teléfono de juguete» no es un teléfono).
 */
const REGLAS: Array<{ palabras: string[]; cat: string; subcat: string; excluir?: string[] }> = [
  // Subcategorías nuevas de Retador (01/12/2026). Van primero porque en un empate gana la primera regla; si Retador no tiene la
  // subcategoría, la regla se ignora sola. Lo demás se afina en AFINADOS (de lo general a lo concreto).
  { palabras: ['wall clock', 'reloj de pared'], cat: 'hogar', subcat: 'Relojes de pared' },
  // Teléfonos (el aparato): las fundas, protectores, soportes, cables y juguetes van a su sitio
  { palabras: ['telefonos moviles', 'mobile phones', 'cell phones', 'smartphones', 'smartphone', 'telefono celular', 'telefono inteligente', 'telefono movil', 'mobile phone', 'cell phone', 'celular android', 'snapdragon', 'dual sim', 'amoled'], cat: 'electronica', subcat: 'Teléfonos', excluir: ['watch', 'reloj', 'band ', 'juguete', 'toy', 'bag', 'bolso', 'bolsa', 'funda', 'case', 'cover', 'protector', 'holder', 'soporte', 'cable', 'charger', 'cargador', 'lens', 'stand', 'strap', 'repuesto', 'replacement', 'lcd', 'screen'] },
  { palabras: ['blackhead', 'espinilla', 'puntos negros', 'pore cleaner', 'limpiador de poros', 'facial cleansing brush', 'cepillo limpiador facial', 'face massager', 'masajeador facial', 'microcurrent', 'ipl', 'led mask', 'mascara led'], cat: 'belleza', subcat: 'Aparatos de belleza' },
  { palabras: ['multimeter', 'multimetro', 'tape measure', 'cinta metrica', 'caliper', 'calibre digital', 'laser level', 'nivel laser', 'distance meter', 'medidor laser'], cat: 'herramientas', subcat: 'Medición' },
  { palabras: ['desk organizer', 'desk organiser', 'organizador de escritorio', 'organizador para escritorio', 'pen holder', 'portalapices'], cat: 'educacion', subcat: 'Organización de escritorio' },
  { palabras: ['speaker', 'altavoz', 'altavoces', 'parlante', 'bocina'], cat: 'electronica', subcat: 'Altavoces', excluir: ['earphone', 'earbud', 'headphone', 'auricular', 'audifono', 'phone case', 'funda'] },
  { palabras: ['mp3 player', 'reproductor mp3', 'reproductor de musica', 'amplifier', 'amplificador', 'subwoofer', 'dac', 'equipos de audio y video domesticos', 'home audio'], cat: 'electronica', subcat: 'Audio y vídeo para casa' },
  { palabras: ['bath towel', 'toalla de bano', 'towels', 'toallas', 'shower curtain', 'cortina de ducha', 'bath mat', 'alfombrilla de bano'], cat: 'hogar', subcat: 'Baño' },
  { palabras: ['projector screen', 'pantalla de proyeccion'], cat: 'electronica', subcat: 'Proyectores' },
  { palabras: ['ordenadores portatiles', 'ordenador portatil', 'computadora portatil'], cat: 'electronica', subcat: 'Laptops' },
  { palabras: ['gamepad', 'controlador de juego', 'mando de juego', 'game controller'], cat: 'electronica', subcat: 'Gaming' },
  { palabras: ['umbrella', 'paraguas'], cat: 'moda', subcat: 'Accesorios' },
  { palabras: ['first aid', 'primeros auxilios'], cat: 'salud', subcat: 'Equipos médicos' },
  { palabras: ['door stop', 'tope de puerta', 'door lock', 'cerradura', 'pestillo', 'latch', 'door hinge', 'bisagra'], cat: 'herramientas', subcat: 'Ferretería' },
  { palabras: ['cement', 'cemento', 'concrete', 'hormigon', 'ladrillo', 'brick machine'], cat: 'herramientas', subcat: 'Construcción' },
  { palabras: ['oil painting', 'pintura al oleo', 'palette knife', 'espatula de pintura', 'acrylic paint', 'pintura acrilica', 'easel', 'caballete'], cat: 'arte', subcat: 'Material de dibujo' },
  { palabras: ['scrapbook', 'adhesivos de papeleria', 'washi tape', 'cinta washi'], cat: 'educacion', subcat: 'Papelería' },
  { palabras: ['baby carrier', 'portabebe', 'mochila portabebe'], cat: 'bebes', subcat: 'Portabebés' },
  { palabras: ['yoga mat', 'esterilla de yoga', 'esterilla yoga', 'pilates', 'yoga block', 'yoga wheel'], cat: 'salud', subcat: 'Yoga y pilates' },
  { palabras: ['rug', 'carpet', 'alfombra', 'doormat', 'felpudo'], cat: 'hogar', subcat: 'Alfombras' },
  { palabras: ['candle', 'vela aromatica', 'velas', 'aroma diffuser', 'difusor de aroma', 'incense', 'incienso', 'essential oil diffuser'], cat: 'hogar', subcat: 'Velas y aromas' },
  { palabras: ['flashlight', 'linterna', 'torch', 'headlamp', 'frontal led'], cat: 'hogar', subcat: 'Linternas' },
  { palabras: ['mop', 'fregona', 'cleaning brush', 'cepillo de limpieza', 'broom', 'escoba', 'cleaning cloth', 'bayeta'], cat: 'hogar', subcat: 'Limpieza del hogar' },
  { palabras: ['laundry', 'lavanderia', 'drying rack', 'tendedero', 'ironing', 'plancha de ropa', 'cesto de ropa'], cat: 'hogar', subcat: 'Lavandería' },
  { palabras: ['smart home', 'smart plug', 'enchufe inteligente', 'tuya', 'zigbee', 'ir blaster', 'control remoto infrarrojo', 'electronica inteligente', 'smart electronics', 'alexa', 'smart switch'], cat: 'hogar', subcat: 'Casa inteligente' },
  { palabras: ['projector', 'proyector'], cat: 'electronica', subcat: 'Proyectores' },
  { palabras: ['usb flash', 'pendrive', 'memoria usb', 'sd card', 'micro sd', 'tarjeta de memoria', 'ssd', 'hard drive', 'disco duro'], cat: 'electronica', subcat: 'Almacenamiento y memorias', excluir: ['portatil', 'laptop', 'ordenador', 'computadora', 'tablet', 'telefono', 'smartphone', 'camera', 'camara'] },
  { palabras: ['router', 'wifi extender', 'repetidor wifi', 'wifi repeater', 'network switch', 'antena wifi', 'mesh wifi'], cat: 'electronica', subcat: 'Redes y wifi' },
  { palabras: ['3d printer', 'impresora 3d', 'pla filament', 'filamento pla'], cat: 'electronica', subcat: 'Impresión 3D' },
  { palabras: ['arduino', 'raspberry', 'resistor', 'sensor module', 'pcb', 'modulo de sensor', 'microcontroller'], cat: 'electronica', subcat: 'Componentes electrónicos' },
  { palabras: ['tv box', 'android tv', 'home theater', 'cine en casa', 'soundbar', 'barra de sonido'], cat: 'electronica', subcat: 'Audio y vídeo para casa' },
  { palabras: ['toothbrush', 'cepillo de dientes', 'dental floss', 'hilo dental', 'water flosser', 'irrigador', 'teeth whitening', 'blanqueamiento dental', 'mal aliento', 'bad breath', 'aliento fresco', 'refresca el aliento', 'mouthwash', 'enjuague bucal', 'cuidado bucal', 'spray bucal'], cat: 'belleza', subcat: 'Higiene bucal' },
  { palabras: ['eyelash', 'pestanas', 'eyebrow', 'cejas', 'lash'], cat: 'belleza', subcat: 'Pestañas y cejas' },
  { palabras: ['sunscreen', 'protector solar', 'spf', 'bloqueador solar'], cat: 'belleza', subcat: 'Protección solar' },
  { palabras: ['diaper', 'panal', 'changing pad', 'cambiador'], cat: 'bebes', subcat: 'Pañales y cambio' },
  { palabras: ['crib', 'cuna', 'high chair', 'trona', 'baby bed', 'cama de bebe'], cat: 'bebes', subcat: 'Mobiliario de bebé' },
  { palabras: ['socks', 'calcetin'], cat: 'moda', subcat: 'Calcetines' },
  { palabras: ['swimsuit', 'swimwear', 'bikini', 'banador', 'traje de bano'], cat: 'moda', subcat: 'Ropa de baño' },
  { palabras: ['cosplay', 'costume', 'disfraz'], cat: 'moda', subcat: 'Disfraces y cosplay' },
  { palabras: ['swimming goggles', 'gafas de natacion', 'snorkel', 'swim cap', 'gorro de natacion', 'toalla de playa', 'swimming goggle', 'natacion'], cat: 'deportes', subcat: 'Natación y playa' },
  { palabras: ['basketball', 'baloncesto'], cat: 'deportes', subcat: 'Baloncesto' },
  { palabras: ['tennis racket', 'raqueta', 'padel', 'pelota de tenis', 'badminton'], cat: 'deportes', subcat: 'Tenis y pádel' },
  { palabras: ['skateboard', 'patineta', 'roller skate', 'patines', 'longboard'], cat: 'deportes', subcat: 'Patinaje y skate' },
  { palabras: ['boxing', 'boxeo', 'punching bag', 'saco de boxeo', 'mma', 'karate', 'taekwondo', 'artes marciales'], cat: 'deportes', subcat: 'Boxeo y artes marciales' },
  { palabras: ['plumbing', 'fontaneria', 'faucet', 'grifo', 'tuberia', 'pipe wrench'], cat: 'herramientas', subcat: 'Fontanería' },
  { palabras: ['electrical tape', 'cinta aislante', 'wire connector', 'conector electrico', 'wall socket', 'enchufe de pared', 'interruptor de pared', 'cable electrico'], cat: 'herramientas', subcat: 'Material eléctrico' },
  { palabras: ['garden tool', 'pruning', 'tijeras de podar', 'garden hose', 'manguera', 'rastrillo'], cat: 'herramientas', subcat: 'Herramientas de jardín' },
  { palabras: ['safety glasses', 'gafas de seguridad', 'work gloves', 'guantes de trabajo', 'safety helmet', 'casco de seguridad', 'ear protection', 'protector auditivo'], cat: 'herramientas', subcat: 'Seguridad laboral' },
  { palabras: ['sandpaper', 'lija', 'cutting disc', 'disco de corte', 'grinding wheel', 'disco abrasivo'], cat: 'herramientas', subcat: 'Abrasivos y corte' },
  // Depilación y afeitado va primero: un «para mujer» o «para hombre» en el título no debe convertirla en ropa (solo si Retador tiene esa subcategoría)
  { palabras: ['depilad', 'epilat', 'afeitad', 'shaver', 'razor', 'trimmer'], cat: 'belleza', subcat: 'Depilación y afeitado' },
  // Moda
  { palabras: ['zapat', 'sneaker', 'shoe', 'footwear', 'calzado', 'boot', 'bota', 'sandal', 'slipper', 'chancla', 'loafer', 'heels', 'tacon', 'tenis', 'zapatilla', 'insole', 'plantilla'], cat: 'moda', subcat: 'Zapatos' },
  { palabras: ['handbag', 'bolso', 'purse', 'backpack', 'mochila', 'wallet', 'cartera', 'tote', 'clutch', 'crossbody', 'luggage', 'maleta'], cat: 'moda', subcat: 'Bolsos' },
  { palabras: ['watch', 'reloj'], cat: 'moda', subcat: 'Relojes', excluir: ['smart', 'inteligente', 'bluetooth'] },
  { palabras: ['jewel', 'joya', 'joyeria', 'necklace', 'collar', 'bracelet', 'pulsera', 'earring', 'pendiente', 'ring ', 'anillo', 'pendant', 'silver', 'plata'], cat: 'moda', subcat: 'Joyas', excluir: ['funda', 'phone', 'case ', 'telefono', 'dog', 'perro', 'pet ', 'mascota', ' cat ', 'car ', 'coche'] },
  { palabras: ['perfume', 'fragrance', 'cologne', 'colonia'], cat: 'moda', subcat: 'Perfumes', excluir: ['car ', 'coche', 'air freshener', 'ambientador'] },
  { palabras: ['cap ', 'caps', 'hat', 'sombrero', 'gorra', 'beanie', 'gorro', 'headband', 'diadema'], cat: 'moda', subcat: 'Gorras' },
  { palabras: ['bra ', 'lingerie', 'lenceria', 'underwear', 'ropa interior', 'panties', 'bragas', 'pijama', 'pajama', 'pyjama', 'sleepwear'], cat: 'moda', subcat: 'Lencería' },
  { palabras: ['kids clothing', 'boys', 'girls', 'ninos', 'ninas', "children's", 'toddler'], cat: 'moda', subcat: 'Niños', excluir: ['juguete', 'toy', 'peluche', 'plush', 'felpa', 'tablet', 'bike', 'bicycle', 'bicicleta'] },
  { palabras: ['leggings', 'yoga', 'sportswear', 'activewear', 'ropa deportiva', 'tracksuit', 'chandal', 'gym wear'], cat: 'moda', subcat: 'Deportiva' },
  { palabras: ['dress', 'vestido', 'blouse', 'blusa', 'skirt', 'falda', "women's", 'womens', 'lady', 'ladies', 'mujer', 'female', 'jacket women', 'cardigan', 'sweater women'], cat: 'moda', subcat: 'Mujer' },
  { palabras: ["men's", 'mens', 'hombre', 'male', 'camisa', 'shirt', 'hoodie', 'sudadera', 'jacket', 'chaqueta', 'jeans', 'pantalon', 'trousers', 'coat', 'abrigo', 'down jacket'], cat: 'moda', subcat: 'Hombre' },
  { palabras: ['scarf', 'bufanda', 'belt', 'cinturon', 'glove', 'guante', 'sunglass', 'gafas', 'hair clip', 'accesorio de moda', 'fashion accessor'], cat: 'moda', subcat: 'Accesorios' },
  // Electrónica
  { palabras: ['smartwatch', 'smart watch', 'band ', 'pulsera inteligente', 'wristband', 'smart bracelet', 'electronic watch', 'bluetooth watch', 'reloj inteligente'], cat: 'electronica', subcat: 'Smartwatches' },
  { palabras: ['earphone', 'earbud', 'headphone', 'headset', 'audifono', 'auricular', 'bluetooth speaker', 'altavoz'], cat: 'electronica', subcat: 'Audífonos' },
  { palabras: ['charger', 'cargador', 'power bank', 'cable usb', 'charging', 'adapter', 'adaptador'], cat: 'electronica', subcat: 'Cargadores' },
  { palabras: ['phone case', 'funda', 'screen protector', 'protector de pantalla', 'protector de lente', 'lens protector', 'iphone', 'samsung galaxy', 'redmi', 'xiaomi', 'mobile phone', 'telefono movil', 'smartphone', 'phone holder', 'soporte movil'], cat: 'electronica', subcat: 'Accesorios tech' },
  { palabras: ['camera', 'camara', 'tripod', 'tripode', 'drone', 'gopro', 'lens'], cat: 'electronica', subcat: 'Cámaras', excluir: ['camara de aire', 'camaras de aire', 'inner tube', 'iphone', 'phone', 'telefono'] },
  { palabras: ['gaming', 'gamer', 'joystick', 'controller', 'gamepad', 'mando', 'console', 'consola', 'videojuego', 'video game', 'arcade', 'retro game', 'emulador'], cat: 'electronica', subcat: 'Gaming' },
  { palabras: ['laptop', 'ordenador portatil', 'notebook', 'keyboard', 'teclado', 'mouse', 'raton', 'usb hub', 'webcam'], cat: 'electronica', subcat: 'Laptops' },
  { palabras: ['tablet'], cat: 'electronica', subcat: 'Tablets' },
  { palabras: ['electronic', 'electronica'], cat: 'electronica', subcat: 'Accesorios tech' },
  // Mascotas
  { palabras: ['pet toy', 'juguete para mascota', 'cat toy', 'dog toy'], cat: 'mascotas', subcat: 'Juguetes' },
  { palabras: ['pet food', 'comida para mascota'], cat: 'mascotas', subcat: 'Alimentos' },
  { palabras: ['leash', 'correa', 'harness', 'arnes', 'pet ', 'pets', 'mascota', 'dog', 'perro', 'cat ', 'gato', 'collar de perro'], cat: 'mascotas', subcat: 'Accesorios' },
  // Belleza
  { palabras: ['makeup', 'maquillaje', 'lipstick', 'labial', 'mascara', 'eyeshadow', 'sombra', 'foundation', 'base de maquillaje', 'cosmetic'], cat: 'belleza', subcat: 'Maquillaje' },
  { palabras: ['skincare', 'skin care', 'serum', 'cream', 'crema', 'facial', 'moisturizer', 'cuidado de la piel'], cat: 'belleza', subcat: 'Skincare' },
  { palabras: ['hair', 'cabello', 'pelo', 'wig', 'peluca', 'shampoo', 'champu', 'hair dryer', 'secador', 'straightener', 'plancha de pelo'], cat: 'belleza', subcat: 'Cabello' },
  { palabras: ['nail', 'manicur', 'esmalte', 'para unas', 'de unas', 'cuticula', 'cuticle'], cat: 'belleza', subcat: 'Uñas' },
  { palabras: ['beard', 'barba', 'shaver', 'afeitadora', 'razor', 'trimmer', 'barber'], cat: 'belleza', subcat: 'Barbería' },
  { palabras: ['brush', 'brocha', 'tweezer', 'pinza', 'beauty tool', 'depilad', 'epilat'], cat: 'belleza', subcat: 'Herramientas' },
  // Hogar
  { palabras: ['furniture', 'mueble', 'sofa', 'chair', 'silla', 'table ', 'tables', 'mesa', 'desk', 'escritorio', 'shelf', 'estante', 'cabinet', 'wardrobe', 'bed frame', 'daybed', 'loft bed', 'bunk bed', 'litera', 'vanity'], cat: 'hogar', subcat: 'Muebles', excluir: ['organizer', 'organizador', 'organiser'] },
  { palabras: ['kitchen', 'cocina', 'cookware', 'utensil', 'drinkware', 'cup', 'mug', 'taza', 'bottle', 'botella', 'tableware', 'vajilla'], cat: 'hogar', subcat: 'Cocina' },
  { palabras: ['lamp', 'lampara', 'lighting', 'iluminacion', 'night light', 'led strip', 'bulb', 'bombilla', 'floodlight', 'flood light', 'work light', 'foco led'], cat: 'hogar', subcat: 'Iluminación' },
  { palabras: ['storage', 'organizer', 'organizador', 'almacenamiento', 'rack', 'basket', 'cesta', 'hanger', 'percha'], cat: 'hogar', subcat: 'Organización' },
  { palabras: ['garden', 'jardin', 'planter', 'maceta', 'outdoor', 'patio'], cat: 'hogar', subcat: 'Jardín', excluir: ['bag', 'backpack', 'mochila', 'shoes', 'jacket'] },
  { palabras: ['bedding', 'sabana', 'blanket', 'manta', 'pillow', 'almohada', 'duvet', 'edredon', 'curtain', 'cortina'], cat: 'hogar', subcat: 'Ropa de cama' },
  { palabras: ['appliance', 'electrodomestico', 'blender', 'licuadora', 'fryer', 'freidora', 'vacuum', 'aspiradora', 'fan ', 'ventilador', 'heater'], cat: 'hogar', subcat: 'Electrodomésticos', excluir: ['bag', 'backpack', 'mochila'] },
  { palabras: ['decor', 'decoracion', 'wall art', 'vase', 'jarron', 'frame', 'marco', 'ornament', 'adorno', 'sticker', 'pegatina'], cat: 'hogar', subcat: 'Decoración', excluir: ['halloween', 'christmas', 'navidad', 'navideno', 'wedding', 'boda', 'birthday', 'cumpleanos'] },
  // Bebés
  { palabras: ['baby clothes', 'ropa de bebe', 'newborn', 'recien nacido'], cat: 'bebes', subcat: 'Ropa bebé' },
  { palabras: ['stroller', 'carriage', 'coche de bebe', 'pram'], cat: 'bebes', subcat: 'Coches' },
  { palabras: ['toy', 'juguete', 'doll', 'muneca', 'puzzle', 'lego', 'building block', 'figura', 'action figure', 'plush', 'peluche', 'felpa', 'stuffed', 'puppet', 'marioneta', 'muneco', 'toy figure'], cat: 'bebes', subcat: 'Juguetes', excluir: ['para perro', 'para gato', 'para mascota', 'pet ', 'pets', 'dog toy', 'cat toy', 'perros', 'mascotas'] },
  { palabras: ['baby', 'bebe', 'feeding', 'pacifier', 'chupete', 'biberon'], cat: 'bebes', subcat: 'Alimentación' },
  // Salud y deportes
  { palabras: ['fitness', 'bodybuilding', 'dumbbell', 'mancuerna', 'resistance band', 'banda elastica', 'gym', 'workout', 'exercise', 'ejercicio'], cat: 'salud', subcat: 'Fitness' },
  { palabras: ['massage', 'masaje', 'medical', 'medico', 'thermometer', 'termometro', 'blood pressure', 'tension'], cat: 'salud', subcat: 'Equipos médicos' },
  { palabras: ['supplement', 'suplemento', 'vitamin', 'vitamina'], cat: 'salud', subcat: 'Suplementos' },
  { palabras: ['cycling', 'ciclismo', 'bicycle', 'bicicleta', 'bike'], cat: 'deportes', subcat: 'Ciclismo' },
  { palabras: ['soccer', 'football', 'futbol'], cat: 'deportes', subcat: 'Fútbol' },
  { palabras: ['baseball', 'beisbol'], cat: 'deportes', subcat: 'Béisbol' },
  { palabras: ['camping', 'hiking', 'senderismo', 'fishing', 'pesca', 'tent', 'tienda de campana', 'outdoor sport', 'climbing', 'escalada'], cat: 'deportes', subcat: 'Extremos' },
  { palabras: ['sport', 'deporte', 'sports equipment'], cat: 'deportes', subcat: 'Equipos' },
  // Herramientas
  { palabras: ['power tool', 'herramienta electrica', 'drill', 'taladro', 'electric tool'], cat: 'herramientas', subcat: 'Eléctricas' },
  { palabras: ['hand tool', 'herramienta manual', 'wrench', 'llave', 'screwdriver', 'destornillador', 'hammer', 'martillo', 'tool set', 'sets de herramientas', 'pliers', 'alicate'], cat: 'herramientas', subcat: 'Manuales' },
  { palabras: ['welding', 'soldadura', 'solder'], cat: 'herramientas', subcat: 'Soldadura' },
  { palabras: ['hardware', 'ferreteria', 'screw', 'tornillo', 'bolt', 'nut ', 'tuerca'], cat: 'herramientas', subcat: 'Ferretería' },
  { palabras: ['tool', 'herramienta', 'electrical equipment', 'equipamiento electrico'], cat: 'herramientas', subcat: 'Equipos trabajo' },
  // Vehículos
  { palabras: ['car ', 'auto ', 'coche', 'vehicle', 'vehiculo', 'automotive', 'motorcycle', 'moto ', 'replacement part', 'recambio', 'car accessor'], cat: 'vehiculos', subcat: 'Piezas', excluir: ['juguete', 'toy', 'toys'] },
  // Educación y arte
  { palabras: ['stationery', 'papeleria', 'notebook paper', 'cuaderno', 'pen ', 'boligrafo', 'school', 'escuela', 'office supplies'], cat: 'educacion', subcat: 'Papelería' },
  { palabras: ['book', 'libro'], cat: 'educacion', subcat: 'Libros' },
  { palabras: ['painting', 'pintura artistica', 'craft', 'manualidad', 'sewing', 'costura', 'diy', 'handmade', 'artesania'], cat: 'arte', subcat: 'Manualidades' },
  { palabras: ['instrument', 'guitar', 'guitarra', 'piano', 'ukulele', 'drum'], cat: 'arte', subcat: 'Instrumentos' },
  // Eventos
  { palabras: ['party', 'fiesta', 'event', 'evento', 'wedding', 'boda', 'balloon', 'globo', 'birthday', 'cumpleanos', 'christmas', 'navidad', 'halloween'], cat: 'eventos', subcat: 'Decoración' },
  // Otros / Varios (categoría que Retador añadió el 18/11/2026)
  { palabras: ['gadget'], cat: 'otros', subcat: 'Gadgets' },
  { palabras: ['gift', 'regalo'], cat: 'otros', subcat: 'Regalos' },
];

/**
 * Afinado: una vez elegida la categoría, si Retador tiene una subcategoría más concreta y el texto lo pide, se usa esa
 * (por ejemplo Zapatos → Calzado deportivo). Solo se aplica si la subcategoría de destino existe en la lista de Retador.
 */
const AFINADOS: Array<{ desde: Array<[string, string]>; a: [string, string]; palabras: string[] }> = [
  { desde: [['moda', 'Zapatos']], a: ['moda', 'Calzado deportivo'], palabras: ['sneaker', 'running', 'sport', 'deportiv', 'basketball', 'baloncesto', 'tenis', 'trainer', 'correr', 'athletic'] },
  { desde: [['moda', 'Hombre'], ['moda', 'Mujer']], a: ['moda', 'Abrigos y chaquetas'], palabras: ['jacket', 'chaqueta', 'coat', 'abrigo', 'parka', 'windbreaker', 'cortavientos', 'chaleco', 'vest '] },
  { desde: [['moda', 'Hombre'], ['moda', 'Mujer']], a: ['moda', 'Ropa de invierno'], palabras: ['winter', 'invierno', 'thermal', 'termic', 'fleece', 'polar', 'abrigad'] },
  { desde: [['electronica', 'Accesorios tech']], a: ['electronica', 'Fundas y protectores'], palabras: ['case', 'funda', 'cover', 'protector', 'tempered glass', 'vidrio templado'] },
  { desde: [['electronica', 'Accesorios tech']], a: ['electronica', 'Accesorios de movil'], palabras: ['phone', 'movil', 'telefono', 'smartphone', 'holder', 'soporte'] },
  { desde: [['electronica', 'Cargadores']], a: ['electronica', 'Cables y adaptadores'], palabras: ['cable', 'adapter', 'adaptador', 'converter', 'conversor', 'hub'] },
  { desde: [['belleza', 'Barbería'], ['belleza', 'Herramientas'], ['belleza', 'Cabello']], a: ['belleza', 'Depilación y afeitado'], palabras: ['depil', 'epilat', 'hair remov', 'shaver', 'afeitad', 'razor', 'trimmer', 'wax', 'cera'] },
  { desde: [['belleza', 'Skincare'], ['belleza', 'Herramientas']], a: ['belleza', 'Aparatos de belleza'], palabras: ['device', 'aparato', 'machine', 'maquina', 'electric', 'electrico', 'massager', 'led mask'] },
  { desde: [['belleza', 'Skincare']], a: ['belleza', 'Cuidado corporal'], palabras: ['body', 'corporal', 'lotion', 'locion'] },
  { desde: [['hogar', 'Organización'], ['hogar', 'Decoración'], ['hogar', 'Electrodomésticos']], a: ['hogar', 'Baño'], palabras: ['bathroom', 'bano', 'shower', 'ducha', 'toilet', 'inodoro', 'towel', 'toalla'] },
  { desde: [['herramientas', 'Manuales'], ['herramientas', 'Equipos trabajo']], a: ['herramientas', 'Medición'], palabras: ['measur', 'medicion', 'medir', 'tape measure', 'cinta metrica', 'caliper', 'calibrador', 'multimeter', 'multimetro'] },
  // Subcategorías nuevas de Retador (01/12/2026): de la general a la concreta. El primer afinado que encaja gana.
  // Moda
  { desde: [['moda', 'Mujer'], ['moda', 'Niños']], a: ['moda', 'Ropa de fiesta y boda'], palabras: ['evening dress', 'wedding dress', 'party dress', 'vestido de noche', 'vestido de novia', 'vestido de fiesta', 'prom dress'] },
  { desde: [['moda', 'Mujer'], ['moda', 'Hombre'], ['moda', 'Niños']], a: ['moda', 'Tallas grandes'], palabras: ['plus size', 'talla grande', 'tallas grandes'] },
  { desde: [['moda', 'Mujer'], ['moda', 'Niños']], a: ['moda', 'Vestidos'], palabras: ['dress', 'vestido'] },
  { desde: [['moda', 'Mujer'], ['moda', 'Hombre'], ['moda', 'Niños']], a: ['moda', 'Camisetas y tops'], palabras: ['t-shirt', 't shirt', 'tshirt', 'camiseta', 'tank top', 'crop top', 'tee '] },
  { desde: [['moda', 'Mujer'], ['moda', 'Hombre']], a: ['moda', 'Camisas y blusas'], palabras: ['blouse', 'blusa', 'shirt', 'camisa'] },
  { desde: [['moda', 'Mujer'], ['moda', 'Hombre'], ['moda', 'Niños']], a: ['moda', 'Sudaderas y jerséis'], palabras: ['hoodie', 'sudadera', 'sweater', 'jersey', 'sweatshirt', 'pullover', 'cardigan', 'jersei'] },
  { desde: [['moda', 'Mujer'], ['moda', 'Hombre'], ['moda', 'Niños']], a: ['moda', 'Pantalones y vaqueros'], palabras: ['jeans', 'vaquero', 'pants', 'pantalon', 'trousers', 'joggers'] },
  { desde: [['moda', 'Mujer'], ['moda', 'Hombre'], ['moda', 'Niños']], a: ['moda', 'Faldas y shorts'], palabras: ['skirt', 'falda', 'shorts', 'bermuda'] },
  { desde: [['moda', 'Mujer'], ['moda', 'Hombre']], a: ['moda', 'Trajes y americanas'], palabras: ['blazer', 'americana', 'suit ', 'traje '] },
  { desde: [['moda', 'Mujer'], ['moda', 'Hombre'], ['moda', 'Niños'], ['moda', 'Deportiva']], a: ['moda', 'Conjuntos'], palabras: ['2 piece', 'two piece', '2 pcs', 'conjunto', 'set de 2'] },
  { desde: [['moda', 'Mujer'], ['moda', 'Hombre'], ['moda', 'Lencería']], a: ['moda', 'Pijamas y ropa de casa'], palabras: ['pajama', 'pyjama', 'pijama', 'sleepwear', 'nightgown', 'camison', 'loungewear'] },
  { desde: [['moda', 'Hombre'], ['moda', 'Lencería']], a: ['moda', 'Ropa interior de hombre'], palabras: ['boxer', 'briefs', 'calzoncillo', 'men underwear', "men's underwear"] },
  { desde: [['moda', 'Accesorios']], a: ['moda', 'Gafas de sol'], palabras: ['sunglass', 'gafas de sol'] },
  { desde: [['moda', 'Accesorios']], a: ['moda', 'Bufandas y guantes'], palabras: ['scarf', 'bufanda', 'glove', 'guante'] },
  { desde: [['moda', 'Accesorios'], ['moda', 'Bolsos']], a: ['moda', 'Cinturones y carteras'], palabras: ['belt', 'cinturon', 'wallet', 'cartera', 'billetera'] },
  { desde: [['moda', 'Bolsos']], a: ['moda', 'Mochilas'], palabras: ['backpack', 'mochila'] },
  { desde: [['moda', 'Bolsos']], a: ['moda', 'Maletas y viaje'], palabras: ['luggage', 'suitcase', 'maleta', 'travel bag', 'bolsa de viaje'] },
  // Electrónica
  { desde: [['electronica', 'Audífonos']], a: ['electronica', 'Altavoces'], palabras: ['speaker', 'altavoz', 'bocina', 'parlante'] },
  { desde: [['electronica', 'Cargadores']], a: ['electronica', 'Baterías y estaciones de energía'], palabras: ['power station', 'estacion de energia', 'solar generator', 'generador solar', 'lifepo4'] },
  { desde: [['electronica', 'Laptops']], a: ['electronica', 'Teclados ratones y periféricos'], palabras: ['keyboard', 'teclado', 'mouse', 'raton', 'webcam', 'usb hub', 'mousepad', 'alfombrilla de raton'] },
  { desde: [['electronica', 'Laptops']], a: ['electronica', 'Componentes de ordenador'], palabras: ['graphics card', 'tarjeta grafica', 'motherboard', 'placa base', ' ram ', 'cpu cooler', 'disipador', 'fuente de alimentacion'] },
  { desde: [['electronica', 'Cámaras']], a: ['electronica', 'Drones'], palabras: ['drone', 'dron'] },
  { desde: [['electronica', 'Cámaras']], a: ['hogar', 'Seguridad del hogar'], palabras: ['security camera', 'camara de seguridad', 'cctv', 'surveillance', 'vigilancia', 'ip camera', 'doorbell', 'timbre'] },
  { desde: [['electronica', 'Accesorios tech'], ['electronica', 'Accesorios de móvil']], a: ['electronica', 'Repuestos de móvil'], palabras: ['replacement', 'repuesto', 'lcd screen', 'pantalla de repuesto', 'digitizer'] },
  // Hogar
  { desde: [['hogar', 'Cocina']], a: ['hogar', 'Vajilla y cristalería'], palabras: ['tableware', 'dinnerware', 'vajilla', 'plate set', 'juego de platos', 'wine glass', 'copa', 'cristaleria'] },
  { desde: [['hogar', 'Ropa de cama'], ['hogar', 'Decoración']], a: ['hogar', 'Textiles y cortinas'], palabras: ['curtain', 'cortina', 'tablecloth', 'mantel', 'cushion cover', 'funda de cojin'] },
  { desde: [['hogar', 'Iluminación']], a: ['hogar', 'Iluminación exterior y solar'], palabras: ['solar', 'outdoor', 'exterior', 'garden light', 'luz de jardin'] },
  { desde: [['hogar', 'Electrodomésticos']], a: ['hogar', 'Climatización'], palabras: ['fan', 'ventilador', 'heater', 'calefactor', 'air conditioner', 'aire acondicionado', 'humidifier', 'humidificador', 'dehumidifier', 'deshumidificador', 'air cooler'] },
  { desde: [['hogar', 'Organización'], ['herramientas', 'Ferretería']], a: ['hogar', 'Seguridad del hogar'], palabras: ['door lock', 'cerradura', 'smart lock', 'alarm', 'alarma', 'safe box', 'caja fuerte'] },
  // Belleza
  { desde: [['belleza', 'Herramientas'], ['belleza', 'Maquillaje']], a: ['belleza', 'Brochas y esponjas'], palabras: ['makeup brush', 'brocha', 'sponge', 'esponja', 'beauty blender'] },
  { desde: [['belleza', 'Cabello']], a: ['belleza', 'Pelucas y extensiones'], palabras: ['wig', 'peluca', 'hair extension', 'extensiones'] },
  // Bebés y juguetes (la categoría «Juguetes y juegos» es nueva): lo de bebé primero
  { desde: [['bebes', 'Juguetes']], a: ['bebes', 'Juguetes de bebé (0 a 3 años)'], palabras: ['baby', 'bebe', 'rattle', 'sonajero', 'teether', 'mordedor', 'infant', 'newborn', 'recien nacido'] },
  { desde: [['bebes', 'Alimentación']], a: ['bebes', 'Lactancia'], palabras: ['breast pump', 'sacaleches', 'nursing', 'lactancia'] },
  { desde: [['bebes', 'Juguetes']], a: ['juguetes', 'Peluches'], palabras: ['plush', 'peluche', 'stuffed', 'felpa', 'puppet', 'marioneta'] },
  { desde: [['bebes', 'Juguetes']], a: ['juguetes', 'Construcción'], palabras: ['building block', 'lego', 'bloques de construccion', 'bricks'] },
  { desde: [['bebes', 'Juguetes']], a: ['juguetes', 'Figuras de acción'], palabras: ['action figure', 'figura de accion', 'anime figure'] },
  { desde: [['bebes', 'Juguetes']], a: ['juguetes', 'Muñecas'], palabras: ['doll', 'muneca'] },
  { desde: [['bebes', 'Juguetes']], a: ['juguetes', 'Radiocontrol'], palabras: [' rc', 'remote control car', 'radio control', 'radiocontrol', 'coche teledirigido'] },
  { desde: [['bebes', 'Juguetes']], a: ['juguetes', 'Vehículos de juguete'], palabras: ['toy car', 'diecast', 'die-cast', 'carrito de juguete', 'coche de juguete'] },
  { desde: [['bebes', 'Juguetes']], a: ['juguetes', 'Juegos de mesa y puzles'], palabras: ['puzzle', 'board game', 'rompecabezas', 'juego de mesa', 'chess', 'ajedrez', 'card game'] },
  { desde: [['bebes', 'Juguetes']], a: ['juguetes', 'Antiestrés'], palabras: ['fidget', 'antiestres', 'squishy', 'stress relief', 'pop it'] },
  { desde: [['bebes', 'Juguetes']], a: ['juguetes', 'Juguetes de exterior'], palabras: ['water gun', 'pistola de agua', 'kite', 'cometa', 'bubble', 'burbujas', 'sandbox'] },
  { desde: [['bebes', 'Juguetes']], a: ['juguetes', 'Coleccionables y maquetas'], palabras: ['model kit', 'maqueta', 'collectible', 'coleccionable'] },
  { desde: [['bebes', 'Juguetes']], a: ['juguetes', 'Educativos'], palabras: ['educational', 'educativo', 'montessori', 'stem', 'learning'] },
  // Vehículos
  { desde: [['vehiculos', 'Piezas']], a: ['vehiculos', 'Accesorios de moto'], palabras: ['motorcycle', 'motocicleta', 'moto '] },
  { desde: [['vehiculos', 'Piezas']], a: ['vehiculos', 'Diagnóstico y herramientas'], palabras: ['obd', 'scanner', 'escaner', 'diagnostic', 'diagnostico', 'tire inflator', 'compresor'] },
  { desde: [['vehiculos', 'Piezas']], a: ['vehiculos', 'Electrónica para coche'], palabras: ['dash cam', 'camara para coche', 'car stereo', 'radio de coche', 'carplay', 'android auto', 'gps'] },
  { desde: [['vehiculos', 'Piezas']], a: ['vehiculos', 'Faros e iluminación'], palabras: ['headlight', 'faro', 'tail light', 'luz led', 'led bulb', 'fog light'] },
  { desde: [['vehiculos', 'Piezas']], a: ['vehiculos', 'Accesorios de interior'], palabras: ['seat cover', 'funda de asiento', 'steering wheel', 'volante', 'car mat', 'alfombrilla', 'car organizer', 'interior'] },
  { desde: [['vehiculos', 'Piezas']], a: ['vehiculos', 'Accesorios de exterior'], palabras: ['car cover', 'funda para coche', 'wiper', 'limpiaparabrisas', 'roof rack', 'mud flap', 'exterior'] },
  // Salud y deportes
  { desde: [['salud', 'Equipos médicos']], a: ['salud', 'Masajeadores'], palabras: ['massager', 'masajeador', 'massage gun', 'pistola de masaje'] },
  { desde: [['salud', 'Equipos médicos']], a: ['salud', 'Monitores de salud'], palabras: ['blood pressure', 'tensiometro', 'oximeter', 'oximetro', 'glucose', 'glucometro', 'thermometer', 'termometro'] },
  { desde: [['salud', 'Equipos médicos'], ['salud', 'Fitness']], a: ['salud', 'Ortopedia y soportes'], palabras: ['brace', 'rodillera', 'knee support', 'posture corrector', 'corrector de postura', 'faja lumbar', 'muñequera', 'tobillera'] },
  { desde: [['deportes', 'Extremos'], ['deportes', 'Equipos']], a: ['deportes', 'Pesca'], palabras: ['fishing', 'pesca', 'fishing rod', 'cana de pescar', 'lure', 'senuelo'] },
  { desde: [['deportes', 'Extremos'], ['deportes', 'Equipos']], a: ['deportes', 'Camping y senderismo'], palabras: ['camping', 'hiking', 'senderismo', 'tent', 'tienda de campana', 'sleeping bag', 'saco de dormir', 'trekking'] },
  { desde: [['deportes', 'Equipos'], ['moda', 'Deportiva']], a: ['deportes', 'Running'], palabras: ['running belt', 'cinturon de correr', 'running armband', 'brazalete deportivo'] },
  // Herramientas, educación, arte y eventos
  { desde: [['herramientas', 'Manuales'], ['herramientas', 'Equipos trabajo']], a: ['herramientas', 'Juegos de herramientas'], palabras: ['tool set', 'tool kit', 'juego de herramientas', 'set de herramientas', 'kit de herramientas'] },
  { desde: [['educacion', 'Papelería']], a: ['educacion', 'Escritura y dibujo'], palabras: ['pen ', 'boligrafo', 'pencil', 'lapiz', 'marker', 'rotulador', 'sketchbook'] },
  { desde: [['educacion', 'Papelería']], a: ['educacion', 'Material de oficina'], palabras: ['stapler', 'grapadora', 'calculator', 'calculadora', 'label printer', 'office supplies'] },
  { desde: [['educacion', 'Papelería'], ['hogar', 'Organización']], a: ['educacion', 'Organización de escritorio'], palabras: ['desk organizer', 'organizador de escritorio', 'pen holder', 'portalapices'] },
  { desde: [['arte', 'Manualidades']], a: ['arte', 'Pintura con diamantes'], palabras: ['diamond painting', 'pintura de diamantes', 'pintura con diamantes'] },
  { desde: [['arte', 'Manualidades']], a: ['arte', 'Bordado'], palabras: ['embroidery', 'bordado', 'cross stitch', 'punto de cruz'] },
  { desde: [['arte', 'Manualidades']], a: ['arte', 'Costura y punto'], palabras: ['sewing', 'costura', 'knitting', 'crochet', 'ganchillo', 'tejer'] },
  { desde: [['arte', 'Manualidades']], a: ['arte', 'Material de dibujo'], palabras: ['drawing', 'dibujo', 'acrylic paint', 'acuarela', 'watercolor', 'oil paint'] },
  { desde: [['arte', 'Instrumentos']], a: ['arte', 'Accesorios de música'], palabras: ['guitar strings', 'cuerdas', 'capo', 'pua', 'guitar pick', 'tuner', 'afinador', 'music stand', 'atril'] },
  { desde: [['eventos', 'Decoración']], a: ['eventos', 'Globos'], palabras: ['balloon', 'globo'] },
  { desde: [['eventos', 'Decoración']], a: ['eventos', 'Navidad'], palabras: ['christmas', 'navidad', 'navideno'] },
  { desde: [['eventos', 'Decoración']], a: ['eventos', 'Halloween'], palabras: ['halloween'] },
  { desde: [['eventos', 'Decoración']], a: ['eventos', 'Bodas'], palabras: ['wedding', 'boda'] },
  { desde: [['eventos', 'Decoración']], a: ['eventos', 'Cumpleaños'], palabras: ['birthday', 'cumpleanos'] },
  { desde: [['eventos', 'Decoración']], a: ['eventos', 'Artículos de fiesta'], palabras: ['party', 'fiesta'] },
  // Mascotas
  { desde: [['mascotas', 'Accesorios'], ['mascotas', 'Juguetes']], a: ['mascotas', 'Rascadores y gatos'], palabras: ['scratcher', 'rascador', 'cat tree', 'arbol para gato', 'scratching post'] },
  { desde: [['mascotas', 'Accesorios']], a: ['mascotas', 'Juguetes'], palabras: [' toy', 'juguete', 'chew', 'pelota', 'ball'] },
  { desde: [['mascotas', 'Accesorios']], a: ['mascotas', 'Camas y casas'], palabras: ['pet bed', 'dog bed', 'cat bed', 'cama para', 'cat house', 'dog house', 'casa para', 'kennel', 'caseta'] },
  { desde: [['mascotas', 'Accesorios']], a: ['mascotas', 'Comederos y bebederos'], palabras: ['bowl', 'comedero', 'bebedero', 'feeder', 'water fountain', 'fuente de agua'] },
  { desde: [['mascotas', 'Accesorios']], a: ['mascotas', 'Ropa para mascotas'], palabras: ['dog clothes', 'ropa para perro', 'pet sweater', 'pet coat', 'dog jacket', 'abrigo para perro'] },
  { desde: [['mascotas', 'Accesorios']], a: ['mascotas', 'Transportines'], palabras: ['pet carrier', 'transportin', 'pet backpack', 'dog carrier', 'cat carrier'] },
  { desde: [['mascotas', 'Accesorios']], a: ['mascotas', 'Acuarios y peces'], palabras: ['aquarium', 'acuario', 'fish tank', 'pecera'] },
  { desde: [['mascotas', 'Accesorios']], a: ['mascotas', 'Pájaros'], palabras: ['bird', 'pajaro', 'parrot', 'loro', 'birdcage'] },
  { desde: [['mascotas', 'Accesorios']], a: ['mascotas', 'Paseo'], palabras: ['collar', 'leash', 'correa', 'harness', 'arnes', 'poop bag', 'bolsas para excrementos'] },
  { desde: [['mascotas', 'Accesorios']], a: ['mascotas', 'Higiene y aseo'], palabras: ['grooming', 'aseo', 'pet shampoo', 'nail clipper', 'nail grinder', 'nail trimmer', 'pet nail', 'cortaunas', 'deshedding'] },
];

function normalizar(texto: string): string {
  return ` ${texto}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ');
}

/**
 * Propone una categoría de Retador. Pesos: el ÚLTIMO nivel de la categoría del proveedor (lo más concreto) y el título valen
 * 2 cada uno; los niveles de arriba solo 0,5 (son muy generales: «Home, Garden & Furniture» hacía que una pirámide decorativa
 * guardada por CJ en «Home Storage › Home Office Storage» saliera como «Muebles»). En empate gana la regla que encaja con el
 * TÍTULO (dice qué es el producto) y, si sigue el empate, la que va antes (más concreta). Devuelve `null` si nada encaja o si lo
 * que encaja no está en la lista que informa Retador.
 */
export function sugerirCategoria(categorias: CategoriaRetador[], titulo: string, categoriaProveedor?: string | null): SugerenciaCategoria | null {
  const niveles = String(categoriaProveedor ?? '').split(/\s*(?:>|›|\/)\s*/).filter(Boolean);
  const hoja = normalizar(niveles[niveles.length - 1] ?? '');
  const arriba = normalizar(niveles.slice(0, -1).join(' '));
  const deCategoria = `${arriba} ${hoja}`;
  const deTitulo = normalizar(titulo);
  let mejor: { puntos: number; deTitulo: number; indice: number } | null = null;

  REGLAS.forEach((regla, indice) => {
    const destino = categorias.find((c) => c.cat === regla.cat);
    if (!destino || !destino.subcategorias.includes(regla.subcat)) return; // solo lo que existe en Retador
    if (regla.excluir?.some((x) => deTitulo.includes(normalizar(x).trimEnd()))) return; // el título dice que es otra cosa
    let puntos = 0;
    let enTitulo = 0;
    for (const p of regla.palabras) {
      const clave = normalizar(p).trimEnd();
      const conEspacio = p.endsWith(' ');
      const aparece = (texto: string) => (conEspacio ? texto.includes(clave + ' ') : texto.includes(clave));
      if (aparece(hoja)) puntos += 2;
      else if (aparece(arriba)) puntos += 0.5;
      if (aparece(deTitulo)) {
        puntos += 2;
        enTitulo += 1;
      }
    }
    if (puntos <= 0) return;
    const gana = !mejor || puntos > mejor.puntos || (puntos === mejor.puntos && enTitulo > mejor.deTitulo);
    if (gana) mejor = { puntos, deTitulo: enTitulo, indice };
  });

  const existe = (cat: string, subcat: string) => categorias.find((c) => c.cat === cat && c.subcategorias.includes(subcat));
  if (!mejor) {
    // Nada encaja: «Otros / Varios» si Retador la tiene; si no, no se sugiere nada
    const otros = existe('otros', 'Varios');
    return otros ? { cat: 'otros', nombreCat: otros.nombre, subcat: 'Varios', porDefecto: true } : null;
  }
  const regla = REGLAS[(mejor as { puntos: number; deTitulo: number; indice: number }).indice];
  let cat = regla.cat;
  let subcat = regla.subcat;
  const texto = `${deCategoria} ${deTitulo}`;
  for (const af of AFINADOS) {
    if (!af.desde.some(([c, s]) => c === cat && s === subcat)) continue;
    // La subcategoría de destino se busca tal cual la nombra Retador (con o sin tilde en «móvil»)
    const destinoSub = categorias.find((c) => c.cat === af.a[0])?.subcategorias.find((x) => normalizar(x) === normalizar(af.a[1]));
    if (!destinoSub) continue;
    if (af.palabras.some((p) => texto.includes(normalizar(p).trimEnd()))) {
      cat = af.a[0];
      subcat = destinoSub;
      break;
    }
  }
  const destino = categorias.find((c) => c.cat === cat)!;
  return { cat, nombreCat: destino.nombre, subcat };
}
