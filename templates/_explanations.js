// ═══════════════════════════════════════════
// EXPLANATIONS — why an answer is what it is
// ═══════════════════════════════════════════
//
// Shown when a student answers wrongly: the moment they are most ready to read
// it. Two layers, deliberately:
//
//   1. q.why / q.why_es  — a worked line carrying the actual numbers, attached
//      by the generator with withWhy(). Best where the maths is mechanical.
//   2. STRATEGY[subTopicId] — a hand-written strategy hint for the sub-topic,
//      used whenever a question has no worked line of its own. This is what
//      makes coverage complete: every question in every unit gets *something*,
//      and worked lines can be added generator by generator over time.
//
// Prototyped on u5 (decimals). Other units currently fall back to layer 2 only
// once STRATEGY entries are written for them.

// Attach a worked explanation to a question object.
function withWhy(q, en, es){
  q.why = en; q.why_es = es;
  return q;
}

// Strategy hints keyed by sub-topic id. Keep them to one or two sentences —
// they are read in the two seconds after getting something wrong, not studied.
const STRATEGY = {
  u2a: {
    en: 'A ratio compares two amounts. Keep the order the question asks for — "red to blue" is not the same ratio as "blue to red".',
    es: 'Una razón compara dos cantidades. Mantén el orden que pide la pregunta — "rojo a azul" no es la misma razón que "azul a rojo".'
  },
  u2b: {
    en: 'Equivalent ratios come from multiplying or dividing BOTH numbers by the same amount. Adding the same amount to both does not work.',
    es: 'Las razones equivalentes se obtienen multiplicando o dividiendo AMBOS números por la misma cantidad. Sumar la misma cantidad a ambos no funciona.'
  },
  u2c: {
    en: 'In a ratio table every row is the same ratio. Find what one row was multiplied by to get another, then use that same multiplier.',
    es: 'En una tabla de razones cada fila es la misma razón. Halla por cuánto se multiplicó una fila para obtener otra, y usa ese mismo multiplicador.'
  },
  u2d: {
    en: 'Find the value of one unit first — divide to get the rate — then multiply up to the amount the question asks about.',
    es: 'Halla primero el valor de una unidad — divide para obtener la tasa — luego multiplica hasta la cantidad que pide la pregunta.'
  },
  u2e: {
    en: 'Add the ratio parts to get the number of equal shares, divide the total by that, then multiply by the part you want.',
    es: 'Suma las partes de la razón para obtener el número de partes iguales, divide el total entre eso, y multiplica por la parte que quieres.'
  },
  u2z: {
    en: 'Decide first whether the question compares part to part or part to whole — that choice changes which numbers you add.',
    es: 'Decide primero si la pregunta compara parte con parte o parte con el todo — esa elección cambia qué números sumas.'
  },
  u4a: {
    en: 'Dividing by a fraction asks "how many of these fit inside that". Dividing by a number smaller than 1 gives an answer BIGGER than what you started with.',
    es: 'Dividir entre una fracción pregunta "cuántos de estos caben en aquello". Dividir entre un número menor que 1 da una respuesta MAYOR que con la que empezaste.'
  },
  u4b: {
    en: 'Decide what is being shared and what it is being shared into. "How many 1/4s are in 3" is 3 ÷ 1/4; "3 shared among 4" is 3 ÷ 4.',
    es: 'Decide qué se reparte y en qué se reparte. "Cuántos 1/4 hay en 3" es 3 ÷ 1/4; "3 repartido entre 4" es 3 ÷ 4.'
  },
  u4c: {
    en: 'To divide by a fraction, multiply by its reciprocal — flip the second fraction and multiply. Then simplify.',
    es: 'Para dividir entre una fracción, multiplica por su recíproco — invierte la segunda fracción y multiplica. Luego simplifica.'
  },
  u4d: {
    en: 'Area multiplies the two sides; volume multiplies all three. Multiply the numerators together and the denominators together, then simplify.',
    es: 'El área multiplica los dos lados; el volumen multiplica los tres. Multiplica los numeradores entre sí y los denominadores entre sí, luego simplifica.'
  },
  u4z: {
    en: 'Check first whether the question is sharing something out or asking how many fit inside — that decides which number is divided by which.',
    es: 'Comprueba primero si la pregunta reparte algo o pregunta cuántos caben dentro — eso decide qué número se divide entre cuál.'
  },
  u5a: {
    en: 'Compare decimals place by place, left to right — tenths first, then hundredths. Longer is not bigger: 0.4 is greater than 0.39.',
    es: 'Compara los decimales lugar por lugar, de izquierda a derecha — primero las décimas, luego las centésimas. Más largo no es más grande: 0.4 es mayor que 0.39.'
  },
  u5b: {
    en: 'Line up the decimal points, then add or subtract as usual. Fill in missing places with zeros so both numbers have the same length.',
    es: 'Alinea los puntos decimales y luego suma o resta como siempre. Rellena los lugares que falten con ceros para que ambos números tengan la misma longitud.'
  },
  u5c: {
    en: 'Multiply as if there were no decimal points, then count the total decimal places in both factors and put that many in your answer.',
    es: 'Multiplica como si no hubiera puntos decimales, luego cuenta el total de lugares decimales en ambos factores y pon esa cantidad en tu respuesta.'
  },
  u5d: {
    en: 'Move the decimal point in the divisor until it is a whole number, then move it the same number of places in the dividend before dividing.',
    es: 'Mueve el punto decimal del divisor hasta que sea un número entero, luego muévelo la misma cantidad de lugares en el dividendo antes de dividir.'
  },
  u5z: {
    en: 'Check which operation the question is asking for, then use that rule: line up the points to add or subtract, count places to multiply.',
    es: 'Fíjate qué operación pide la pregunta y usa esa regla: alinea los puntos para sumar o restar, cuenta los lugares para multiplicar.'
  },
};

// The explanation to show for a question, in the student's language.
// Falls back to the sub-topic strategy, then to nothing at all.
function explanationFor(q, lang){
  if(q && q.why) return lang === 'es' ? (q.why_es || q.why) : q.why;
  const unit  = String((q && q._unit) || '');
  const strat = STRATEGY[unit]                          // exact sub-topic  (u2c)
             || STRATEGY[unit.replace(/[a-z]$/, 'z')]   // sibling mix      (u2c -> u2z)
             || STRATEGY[unit + 'z'];                   // parent unit      (u2  -> u2z)
  if(!strat) return '';
  return lang === 'es' ? (strat.es || strat.en) : strat.en;
}
