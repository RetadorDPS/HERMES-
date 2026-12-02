// Entidades HTML de los textos de los proveedores → caracteres normales. Lo comparten las funciones (retador-tienda) y la app
// (src/lib/retador/plan-publicacion.ts, que usan la pantalla de publicar y el asistente), para que el arreglo valga en todas partes.

/**
 * Entidades HTML con nombre que traen las descripciones de los proveedores (CJ escribe «monta&ntilde;a», «env&iacute;o»…).
 * Antes solo se entendían 7 y el resto llegaba tal cual a Retador. Las numéricas (&#233; y &#xE9;) se traducen aparte.
 */
const ENTIDADES: Record<string, string> = {
  nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'",
  aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú",
  agrave: "à", egrave: "è", igrave: "ì", ograve: "ò", ugrave: "ù", Agrave: "À", Egrave: "È", Igrave: "Ì", Ograve: "Ò", Ugrave: "Ù",
  acirc: "â", ecirc: "ê", icirc: "î", ocirc: "ô", ucirc: "û", Acirc: "Â", Ecirc: "Ê", Icirc: "Î", Ocirc: "Ô", Ucirc: "Û",
  auml: "ä", euml: "ë", iuml: "ï", ouml: "ö", uuml: "ü", yuml: "ÿ", Auml: "Ä", Euml: "Ë", Iuml: "Ï", Ouml: "Ö", Uuml: "Ü",
  atilde: "ã", otilde: "õ", Atilde: "Ã", Otilde: "Õ", ntilde: "ñ", Ntilde: "Ñ", ccedil: "ç", Ccedil: "Ç", aring: "å", Aring: "Å",
  aelig: "æ", AElig: "Æ", oslash: "ø", Oslash: "Ø", szlig: "ß", yacute: "ý", Yacute: "Ý",
  iexcl: "¡", iquest: "¿", ordf: "ª", ordm: "º", deg: "°", plusmn: "±", times: "×", divide: "÷", micro: "µ", middot: "·",
  sup1: "¹", sup2: "²", sup3: "³", frac14: "¼", frac12: "½", frac34: "¾", para: "¶", sect: "§", laquo: "«", raquo: "»",
  hellip: "…", ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", sbquo: "‚", ldquo: "“", rdquo: "”", bdquo: "„", bull: "•",
  prime: "′", Prime: "″", trade: "™", reg: "®", copy: "©", euro: "€", pound: "£", yen: "¥", cent: "¢", dollar: "$",
  larr: "←", rarr: "→", uarr: "↑", darr: "↓", harr: "↔", check: "✓", hearts: "♥", star: "☆", le: "≤", ge: "≥", ne: "≠", asymp: "≈",
  shy: "", zwj: "", zwnj: "", lrm: "", rlm: "", ensp: " ", emsp: " ", thinsp: " ",
};

/** Traduce las entidades HTML (con nombre y numéricas) a sus caracteres; las desconocidas se dejan tal cual. */
export function decodificarEntidades(texto: string): string {
  return texto.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1));
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
    }
    return ENTIDADES[e] ?? m;
  });
}

