/**
 * Reduce una foto del teléfono o del ordenador antes de buscar con ella: AliExpress admite fotos de hasta unos 100 KB y
 * una foto de móvil pesa varios MB. Se dibuja más pequeña (lado mayor de 800 px como mucho) y se guarda como JPEG, bajando
 * calidad y tamaño hasta que quepa. Todo ocurre en el navegador: la foto original no sale del dispositivo.
 */

/** Tamaño máximo que se manda (algo por debajo de los 100 KB del proveedor). */
export const MAX_BYTES_FOTO = 95 * 1024;
/** Lados (px) y calidades que se prueban, de mejor a peor, hasta que la foto quepa. */
export const PASOS_REDUCCION: { lado: number; calidad: number }[] = [
  { lado: 800, calidad: 0.82 },
  { lado: 800, calidad: 0.7 },
  { lado: 640, calidad: 0.72 },
  { lado: 512, calidad: 0.7 },
  { lado: 400, calidad: 0.65 },
];

/** Medidas para que el lado mayor no pase de `lado` (sin agrandar nunca una foto pequeña). */
export function medidasReducidas(ancho: number, alto: number, lado: number): { ancho: number; alto: number } {
  const escala = Math.min(1, lado / Math.max(ancho, alto, 1));
  return { ancho: Math.max(1, Math.round(ancho * escala)), alto: Math.max(1, Math.round(alto * escala)) };
}

async function cargar(archivo: Blob): Promise<{ dibujable: CanvasImageSource; ancho: number; alto: number; cerrar: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      // `from-image` respeta el giro de las fotos hechas con el móvil en vertical
      const b = await createImageBitmap(archivo, { imageOrientation: 'from-image' } as ImageBitmapOptions);
      return { dibujable: b, ancho: b.width, alto: b.height, cerrar: () => b.close() };
    } catch {
      /* algunos navegadores no aceptan la opción: se prueba con una imagen normal */
    }
  }
  const url = URL.createObjectURL(archivo);
  const img = new Image();
  await new Promise<void>((ok, mal) => {
    img.onload = () => ok();
    img.onerror = () => mal(new Error('No se pudo abrir esa foto. Prueba con otra (JPG o PNG).'));
    img.src = url;
  });
  return { dibujable: img, ancho: img.naturalWidth, alto: img.naturalHeight, cerrar: () => URL.revokeObjectURL(url) };
}

const comoBlob = (lienzo: HTMLCanvasElement, calidad: number) =>
  new Promise<Blob | null>((ok) => lienzo.toBlob((b) => ok(b), 'image/jpeg', calidad));

function aBase64(blob: Blob): Promise<string> {
  return new Promise((ok, mal) => {
    const lector = new FileReader();
    lector.onload = () => ok(String(lector.result));
    lector.onerror = () => mal(new Error('No se pudo preparar la foto.'));
    lector.readAsDataURL(blob);
  });
}

/** Devuelve la foto reducida en base64 (sin el prefijo) y como dirección `data:` para enseñarla en pequeño. */
export async function reducirFoto(archivo: File): Promise<{ base64: string; vistaPrevia: string; bytes: number }> {
  if (!archivo.type.startsWith('image/') && !/\.(jpe?g|png|webp|heic|heif)$/i.test(archivo.name)) throw new Error('Elige una foto (JPG o PNG).');
  const { dibujable, ancho, alto, cerrar } = await cargar(archivo);
  try {
    const lienzo = document.createElement('canvas');
    const ctx = lienzo.getContext('2d');
    if (!ctx) throw new Error('Este navegador no puede preparar la foto.');
    for (const paso of PASOS_REDUCCION) {
      const m = medidasReducidas(ancho, alto, paso.lado);
      lienzo.width = m.ancho;
      lienzo.height = m.alto;
      ctx.fillStyle = '#ffffff'; // una foto con transparencia (PNG) queda sobre blanco, no sobre negro
      ctx.fillRect(0, 0, m.ancho, m.alto);
      ctx.drawImage(dibujable, 0, 0, m.ancho, m.alto);
      const blob = await comoBlob(lienzo, paso.calidad);
      if (blob && blob.size <= MAX_BYTES_FOTO) {
        const vistaPrevia = await aBase64(blob);
        return { base64: vistaPrevia.replace(/^data:image\/[a-z+]+;base64,/i, ''), vistaPrevia, bytes: blob.size };
      }
    }
    throw new Error('No se pudo reducir esa foto lo suficiente. Prueba con otra o recórtala.');
  } finally {
    cerrar();
  }
}
