/*
 * Reconoce en un texto los artículos citados ("arts. 26 y 707 CCCN", "art. 3 inc. b de la Ley 26.061").
 * normasEn(texto) devuelve [{ i, f, n, a, inc }]: lugar en el texto, norma, artículo e inciso.
 * La clave de la norma es la que entiende el servidor (Normas.gs): L26061, D415/2006, CPCCN, CP o CN.
 */
(function () {
  'use strict';
  var CLAVES = [ // el orden importa: de lo más específico a lo más general
    [/C\.?\s?P\.?\s?C\.?\s?C\.?(?:\s?N\b\.?)?(?![\wáéíóú])|C[óo]digo\s+[Pp]rocesal(?:\s+[Cc]ivil(?:\s+y\s+[Cc]omercial)?)?(?:\s+de\s+la\s+Naci[óo]n)?/y, 'CPCCN'],
    [/C\.?\s?C\.?\s?(?:[yY]\s?)?C\.?(?:\s?N\b\.?)?(?![\wáéíóú])|C[óo]digo\s+[Cc]ivil\s+y\s+[Cc]omercial(?:\s+de\s+la\s+Naci[óo]n)?/y, 'L26994'],
    [/C\.?\s?P\b\.?(?![.\wáéíóú])|C[óo]digo\s+[Pp]enal(?:\s+de\s+la\s+Naci[óo]n)?/y, 'CP'],
    [/C\.?\s?D\.?\s?P\.?\s?D\b\.?|Convenci[óo]n\s+(?:Internacional\s+)?(?:sobre|de)\s+los\s+Derechos\s+de\s+las\s+Personas\s+con\s+Discapacidad/iy, 'L26378'],
    [/C\.?\s?D\.?\s?N\b(?!\.?\s?N)\.?|Convenci[óo]n\s+(?:Internacional\s+)?(?:sobre|de)\s+los\s+Derechos\s+del?\s+(?:los\s+)?Ni[ñn]os?/iy, 'L23849'],
    [/C\.?\s?A\.?\s?D\.?\s?H\b\.?|Convenci[óo]n\s+Americana(?:\s+(?:sobre|de)\s+(?:los\s+)?Derechos\s+Humanos)?|Pacto\s+de\s+San\s+Jos[ée](?:\s+de\s+Costa\s+Rica)?/iy, 'L23054'],
    [/C\.?\s?N\b\.?(?![.\wáéíóú])|Constituci[óo]n\s+(?:Nacional|de\s+la\s+Naci[óo]n(?:\s+Argentina)?)/y, 'CN'],
    [/Ley\s+(?:Nacional\s+)?de\s+Salud\s+Mental/iy, 'L26657'],
    [/C[óo]digo\s+(?:Nacional\s+)?Electoral(?:\s+Nacional)?/iy, 'L19945']
  ];
  var LEY = /ley(?:\s+nacional)?\s+(?:n(?:ro)?[°º.]*\s*)?(\d{1,2}[.,]?\d{3})(?!\d|\s?\/\s?\d)/iy, DECRETO = /(?:decreto(?:\s+reglamentario)?|dec(?:r?\.|to\.?))\s+(?:n(?:ro)?[°º.]*\s*)?(\d{1,3}(?:\.\d{3})+|\d{1,6})\s?\/\s?(\d{4}|\d\d)(?!\d)/iy;
  var MISMO = /(?:citad[oa]|mencionad[oa]|dicho|referid[oa]|mism[oa])\s+(?:c[óo]digo|ley|cuerpo\s+(?:legal|normativo))/iy;
  var CONVENCION = /Convenci[óo]n(?!\s+(?:sobre|de|internacional|americana|interamericana|europea|colectiva)(?![a-zñáéíóú]))/iy, TRATADOS = ['L23849', 'L23054', 'L26378']; // "la Convención", a secas, es la última que se nombró
  var PARTE = /\s*,?\s*(?:primer|segundo|tercer|cuarto|[úu]ltimo|1er\.?|2do\.?|in)\s+(?:p[áa]rrafo|fine|p[áa]rr\.)\s*,?/iy;
  var NUM = /(\d{1,4})(?:\.\d{1,2})?(?![\d\/]|\.\d)\s?[°ºª]?(?:\s?(bis|ter|qu[aá]ter)\b)?/y, ORDINALES = ['primero', 'segundo', 'tercero', 'cuarto', 'quinto', 'sexto', 's[ée]ptimo', 'octavo', 'noveno', 'd[ée]cimo'], ORD = new RegExp('(' + ORDINALES.join('|') + ')(?![\\wáéíóú])', 'iy');
  var C = '["“”\'‘’]?', INC = new RegExp('\\.?\\s*,?\\s*(?:(?:inc(?:iso)?s?|ap(?:artado)?s?|p[áa]rr(?:afo)?s?)(?![a-zñáéíóú])\\.?\\s*' + C + '(\\d{1,3}(?!\\d)|[a-zñ](?![\\wáéíóúñ]))' + C + '[)°º]?(?:\\s*(?:,|y|e)\\s*' + C + '[a-zñ](?![\\wáéíóúñ.]|\\s+\\d)' + C + '\\)?)*|([a-zñ])\\))', 'iy');
  var SEP = /\s*(?:[,;]\s*(?:[ye]\s+)?|[yeoa]\s+|al\s+|-\s*)(?:(?:el|los|art(?:s|[íi]culos?)?\.?)\s*)?/iy, OTROS = /\s*(?:,\s*)?(?:y\s+)?(?:concs?\b\.?|concordantes|cc\.|ss\.|s?s?gtes?\.|siguientes)/iy;
  var NEXO = /\s*[,.(–-]?\s*(?:(?:de\s+la(?:\s+(?:citada|mencionada|referida)(?=\s+(?:ley|convenci|constituci))|)|del|de(?:\s+(?:nuestr[oa]|dich[oa]|es[ea]|est[ea]))?|la|el)\s+)?/iy;
  var ART = /(?:^|[^\wáéíóúñ])(art(?:s|[íi]culos?)?\.?\s*)(?=\d|primero|segundo|tercero|cuarto|quinto|sexto|s[ée]ptimo|octavo|noveno|d[ée]cimo)/gi;

  function en(re, t, p) { re.lastIndex = p; return re.exec(t); }
  function normaEn(t, p, ultima) {
    var m = en(LEY, t, p); if (m) return { n: 'L' + m[1].replace(/\D/g, ''), f: p + m[0].length };
    m = en(DECRETO, t, p); if (m) return { n: 'D' + m[1].replace(/\D/g, '') + '/' + (m[2].length > 2 ? m[2] : (+m[2] > 30 ? '19' : '20') + m[2]), f: p + m[0].length };
    for (var i = 0; i < CLAVES.length; i++) { m = en(CLAVES[i][0], t, p); if (m) return { n: CLAVES[i][1], f: p + m[0].length - (/^[^.]+\.$/.test(m[0]) ? 1 : 0) }; } // el punto final es de la oración, salvo en "C.N."
    m = ultima && (en(MISMO, t, p) || TRATADOS.indexOf(ultima) >= 0 && en(CONVENCION, t, p)); return m ? { n: ultima, f: p + m[0].length } : null;
  }
  /** Una lista de artículos desde p: "3 inc. b, 24 y 27". */
  function listaEn(t, p) {
    var l = [], f = p, m, q;
    for (;;) {
      m = en(NUM, t, p); var a = m && +m[1] + (m[2] ? ' ' + m[2].toLowerCase().replace('á', 'a') : '');
      if (!m) { m = en(ORD, t, p); if (m) ORDINALES.some(function (o, i) { if (new RegExp('^' + o + '$', 'i').test(m[1])) { a = String(i + 1); return true; } return false; }); }
      if (!m) break;
      f = p + m[0].replace(/\s+$/, '').length; var x = { i: p, f: f, a: String(a), inc: '' };
      while ((q = en(INC, t, f))) { x.inc = x.inc || (q[1] || q[2]).toLowerCase(); f += q[0].length; x.f = f; }
      if ((q = en(PARTE, t, f))) { x.f = f + q[0].replace(/[\s,]+$/, '').length; f += q[0].length; }
      l.push(x);
      m = en(SEP, t, f); if (!m) break; p = f + m[0].length;
    }
    m = en(OTROS, t, f); if (m) f += m[0].length;
    return { l: l, f: f };
  }
  /** La norma nombrada justo antes: "la ley 26.061, arts. 3 y 27". */
  function normaAntes(t, ini) {
    var m = t.slice(Math.max(0, ini - 40), ini).match(/(?:ley|dec)[^,(;]*?\d(?=\s*[,(:]?\s*(?:en\s+)?(?:sus?\s+)?$)/i), n = m && normaEn(m[0], 0, '');
    return n && n.f === m[0].length ? n.n : '';
  }
  function normasEn(t) {
    var r = [], m, ultima = '', hasta = 0;
    ART.lastIndex = 0;
    while ((m = ART.exec(t))) {
      var ini = m.index + m[0].length - m[1].length, p = m.index + m[0].length, primero = true, sigue = true;
      if (ini < hasta) continue;
      while (sigue) {
        sigue = false;
        var s = listaEn(t, p); if (!s.l.length) break;
        var nx = en(NEXO, t, s.f), n = normaEn(t, s.f + nx[0].length, ultima), previa = false;
        if (!n && primero && (n = normaAntes(t, ini))) { n = { n: n, f: s.f }; previa = true; }
        if (!n) break;
        if (primero) s.l[0].i = ini; // la primera se marca con la palabra "art."
        if (s.l.length === 1 && !previa) s.l[0].f = n.f; // si es una sola, se marca entera, con su norma
        s.l.forEach(function (x) { x.n = n.n; r.push(x); });
        ultima = n.n; hasta = ART.lastIndex = n.f; primero = false;
        var y = en(SEP, t, n.f); if (y && !/art/i.test(y[0])) { p = n.f + y[0].length; sigue = true; } // "… del CCCN y 43 de la ley 27.149"
      }
    }
    return r;
  }
  var NOMBRES = { L26994: 'Código Civil y Comercial', CPCCN: 'Código Procesal Civil y Comercial', CP: 'Código Penal', CN: 'Constitución Nacional', L23849: 'Convención sobre los Derechos del Niño', L23054: 'Convención Americana sobre Derechos Humanos', L26378: 'Convención sobre los Derechos de las Personas con Discapacidad', L19945: 'Código Electoral Nacional', L26061: 'Ley 26.061, de Protección Integral', L27149: 'Ley 27.149, del Ministerio Público de la Defensa', L26657: 'Ley 26.657, de Salud Mental', L26485: 'Ley 26.485, de Protección Integral a las Mujeres', L24417: 'Ley 24.417, de Violencia Familiar' };
  function nombreNorma(n) { return NOMBRES[n] || (n[0] === 'L' ? 'Ley ' + n.slice(1).replace(/(\d)(\d{3})$/, '$1.$2') : 'Decreto ' + n.slice(1)); }
  window.NORMAS = { en: normasEn, nombre: nombreNorma };
})();
