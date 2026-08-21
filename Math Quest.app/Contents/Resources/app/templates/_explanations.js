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
  u1a: {en:'Area is the number of unit squares that cover a shape. Break an awkward figure into rectangles and triangles, find each area, then add — or subtract a piece that was cut away.',
        es:'El área es el número de cuadrados unitarios que cubren una figura. Divide una figura difícil en rectángulos y triángulos, halla cada área y suma — o resta la parte que se quitó.'},
  u1b: {en:'A parallelogram\'s area is base × height. The height is the straight-up distance between the parallel sides, never the slanted side.',
        es:'El área de un paralelogramo es base × altura. La altura es la distancia vertical entre los lados paralelos, nunca el lado inclinado.'},
  u1c: {en:'A triangle is half of a parallelogram with the same base and height, so area = ½ × base × height.',
        es:'Un triángulo es la mitad de un paralelogramo con la misma base y altura, así que área = ½ × base × altura.'},
  u1d: {en:'Split the polygon into shapes you already know, find each area, and add them. If a piece was removed, subtract it instead.',
        es:'Divide el polígono en figuras que ya conoces, halla cada área y súmalas. Si se quitó una parte, réstala.'},
  u1e: {en:'Surface area is the total of every face. A rectangular prism has three pairs of matching faces, so find the three different faces and double the total.',
        es:'El área de superficie es el total de todas las caras. Un prisma rectangular tiene tres pares de caras iguales, así que halla las tres caras distintas y duplica el total.'},
  u1f: {en:'Area of a square is side × side (cm²); volume of a cube is side × side × side (cm³). Watch which one the units are asking for.',
        es:'El área de un cuadrado es lado × lado (cm²); el volumen de un cubo es lado × lado × lado (cm³). Fíjate cuál piden las unidades.'},
  u1z: {en:'Check whether the question wants area (cm²), surface area (cm²) or volume (cm³) — the units tell you which formula to reach for.',
        es:'Comprueba si la pregunta pide área (cm²), área de superficie (cm²) o volumen (cm³) — las unidades te dicen qué fórmula usar.'},
  u3a: {en:'A unit rate is the amount for exactly one. Divide to find it, then multiply up to whatever the question asks about.',
        es:'Una tasa unitaria es la cantidad para exactamente uno. Divide para hallarla, luego multiplica hasta lo que pida la pregunta.'},
  u3b: {en:'When converting units, decide first whether the answer should be bigger or smaller than what you started with — that tells you whether to multiply or divide.',
        es:'Al convertir unidades, decide primero si la respuesta debe ser mayor o menor que con la que empezaste — eso te dice si multiplicar o dividir.'},
  u3c: {en:'A rate compares two different units, like miles per hour. Divide the first quantity by the second to get "per one".',
        es:'Una tasa compara dos unidades distintas, como millas por hora. Divide la primera cantidad entre la segunda para obtener "por uno".'},
  u3d: {en:'Percent means "out of 100". 50% is half, 25% is a quarter, 10% is a tenth — find that fraction of the whole.',
        es:'Por ciento significa "de 100". 50% es la mitad, 25% un cuarto, 10% un décimo — halla esa fracción del total.'},
  u3z: {en:'Work out what one unit is worth first. Almost every rate and percent question becomes easy once you have the "per one" amount.',
        es:'Averigua primero cuánto vale una unidad. Casi toda pregunta de tasas y porcentajes se vuelve fácil con la cantidad "por uno".'},
  u6a: {en:'Whatever you do to one side of an equation, do to the other. To undo adding, subtract; to undo multiplying, divide.',
        es:'Lo que hagas a un lado de una ecuación, hazlo al otro. Para deshacer una suma, resta; para deshacer una multiplicación, divide.'},
  u6b: {en:'Two expressions are equivalent if they give the same value for every x — try substituting a number to check.',
        es:'Dos expresiones son equivalentes si dan el mismo valor para toda x — prueba sustituyendo un número para comprobar.'},
  u6c: {en:'An exponent counts how many times the base is multiplied by itself: 4³ is 4 × 4 × 4, not 4 × 3.',
        es:'Un exponente cuenta cuántas veces la base se multiplica por sí misma: 4³ es 4 × 4 × 4, no 4 × 3.'},
  u6d: {en:'Find what y is when x is 1, and how much y changes each time x goes up by 1 — that gives you the equation.',
        es:'Halla cuánto vale y cuando x es 1, y cuánto cambia y cada vez que x sube 1 — eso te da la ecuación.'},
  u6z: {en:'Substitute the numbers you are given back into the equation to check your answer actually works.',
        es:'Sustituye los números dados en la ecuación para comprobar que tu respuesta realmente funciona.'},
  u7a: {en:'On a number line, further left is always smaller. −8 is less than −3, even though 8 is bigger than 3.',
        es:'En una recta numérica, más a la izquierda siempre es menor. −8 es menor que −3, aunque 8 sea mayor que 3.'},
  u7b: {en:'An inequality points at the smaller value. Absolute value is distance from zero, so it is never negative.',
        es:'Una desigualdad apunta al valor menor. El valor absoluto es la distancia desde cero, así que nunca es negativo.'},
  u7c: {en:'The signs of the coordinates give the quadrant: (+,+) is I, (−,+) is II, (−,−) is III, (+,−) is IV.',
        es:'Los signos de las coordenadas dan el cuadrante: (+,+) es I, (−,+) es II, (−,−) es III, (+,−) es IV.'},
  u7d: {en:'A common factor divides both numbers; a common multiple is divisible by both. Check which one the question wants.',
        es:'Un factor común divide a ambos números; un múltiplo común es divisible entre ambos. Comprueba cuál pide la pregunta.'},
  u7z: {en:'With negatives, picture the number line before you calculate — it stops sign mistakes before they happen.',
        es:'Con negativos, imagina la recta numérica antes de calcular — evita errores de signo antes de que ocurran.'},
  u8a: {en:'A statistical question is one you expect different answers to. Variability is how spread out those answers are.',
        es:'Una pregunta estadística es una que esperas que tenga respuestas distintas. La variabilidad es cuán dispersas están esas respuestas.'},
  u8b: {en:'Read the plot before calculating: where do the values bunch up, and is anything far away from the rest?',
        es:'Lee el diagrama antes de calcular: ¿dónde se agrupan los valores, y hay algo lejos del resto?'},
  u8c: {en:'The mean shares the total out equally; add every value and divide by how many there are. One extreme value pulls it a long way.',
        es:'La media reparte el total en partes iguales; suma todos los valores y divide entre cuántos hay. Un valor extremo la desplaza mucho.'},
  u8d: {en:'The median is the middle value once the data is in order — sort first, every time.',
        es:'La mediana es el valor del medio una vez ordenados los datos — ordena primero, siempre.'},
  u8z: {en:'Sort the data first. Median and range both depend on the order, and mistakes usually start with an unsorted list.',
        es:'Ordena primero los datos. La mediana y el rango dependen del orden, y los errores suelen empezar con una lista sin ordenar.'},
  u9a: {en:'This unit mixes every topic, so name what kind of question it is first — ratio, fraction, decimal, area, equation — then use that unit\'s method.',
        es:'Esta unidad mezcla todos los temas, así que identifica primero qué tipo de pregunta es — razón, fracción, decimal, área, ecuación — y usa el método de esa unidad.'},
  u9z: {en:'Mixed review: work out which topic the question belongs to before reaching for a method.',
        es:'Repaso mixto: averigua a qué tema pertenece la pregunta antes de elegir un método.'},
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
