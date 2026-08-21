// MATH HELPERS
// ═══════════════════════════════════════════
const rand  = (lo,hi) => Math.floor(Math.random()*(hi-lo+1))+lo;
const pick  = a => a[Math.floor(Math.random()*a.length)];
const gcd   = (a,b) => b===0?a:gcd(b,a%b);
const lcm   = (a,b) => a*b/gcd(a,b);
const red   = (n,d) => { const g=gcd(Math.abs(n),Math.abs(d)); return [n/g,d/g]; };
const fstr  = (n,d) => d===1?`${n}`:`${n}/${d}`;
const shuf  = a => { const b=[...a]; for(let i=b.length-1;i>0;i--){const j=rand(0,i);[b[i],b[j]]=[b[j],b[i]];} return b; };
const uniq4 = arr => { const s=new Set(),o=[]; for(const v of arr){if(!s.has(String(v))){s.add(String(v));o.push(String(v));} if(o.length===4)break;} return o; };

// a/b ÷ c/d, reduced. Built from the numbers rather than a lookup table, so the
// answer cannot disagree with the question.
function fracDiv(a,b,c,d){
  const [rn,rd]=red(a*d,b*c);
  const ans=fstr(rn,rd);
  const wrongs=[fstr(...red(a*c,b*d)), fstr(...red(a+c,b+d)), fstr(...red(b*c,a*d))]
                 .filter(w=>w!==ans);
  return {ans,wrongs};
}

function mk(question, answer, wrongs){
  const choices=uniq4(shuf([String(answer),...wrongs.filter(w=>String(w)!==String(answer))]));
  if(!choices.includes(String(answer))) choices[0]=String(answer);
  return {question, answer:String(answer), choices:shuf(choices)};
}
// Bilingual mk — produces {en, es, answer, choices}
function mkB(en, es, answer, wrongs){
  const choices=uniq4(shuf([String(answer),...wrongs.filter(w=>String(w)!==String(answer))]));
  if(!choices.includes(String(answer))) choices[0]=String(answer);
  return {en, es, answer:String(answer), choices:shuf(choices)};
}

// ─── CMAS format support ──────────────────────────────────────
const CMAS_DOMAINS = {
  RP:'Ratios & Proportional Relationships',
  NS:'The Number System',
  EE:'Expressions & Equations',
  G: 'Geometry',
  SP:'Statistics & Probability',
};
// Multi-select builder — answers[] must all appear in allChoices[]
// Options are de-duplicated: a repeated option makes the question ungradable,
// because ticking both copies of a correct answer no longer matches answers[].
function mkMS(en,es,answers,allChoices,domain){
  const ans     = [...new Set(answers.map(String))];
  const choices = [...new Set(allChoices.map(String))];
  // A distractor collision must never cost us a correct option
  for(const a of ans) if(!choices.includes(a)) choices.push(a);
  return {en,es,type:'ms',domain,answers:ans,choices:shuf(choices)};
}
// Short-answer builder — answer is the canonical numeric string
function mkSA(en,es,answer,domain){
  return {en,es,type:'sa',domain,answer:String(answer)};
}
// Normalize student input: accepts "1/2", "0.5", ".5", "50%" → number
function normNum(s){
  s=String(s).trim().replace(/,/g,'').replace(/\s/g,'');
  if(s.endsWith('%')) return parseFloat(s)/100;
  const m=s.match(/^(-?\d+)\/(-?\d+)$/);
  if(m){const d=parseInt(m[2]);return d?parseInt(m[1])/d:NaN;}
  return parseFloat(s);
}
function numEq(a,b){
  const na=normNum(a),nb=normNum(b);
  return !isNaN(na)&&!isNaN(nb)&&Math.abs(na-nb)<1e-9;
}

// Shuffle multiple parallel arrays with the same permutation so positions stay aligned
function shufParallel(...arrays){
  const len=arrays[0].length;
  const idx=Array.from({length:len},(_,i)=>i);
  for(let i=len-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[idx[i],idx[j]]=[idx[j],idx[i]];}
  return arrays.map(a=>idx.map(i=>a[i]));
}
// Two distinct integers from an inclusive range, in O(1): draw the second from
// a range one smaller and step it over the first. Used by "which is greater"
// questions, where equal operands make the stated answer ambiguous —
// "Which is greater: 0.9 or 0.9?" has no greater value, so a student picking
// "They are equal" was marked wrong.
function twoDistinct(lo,hi){
  const a=rand(lo,hi);
  let   b=rand(lo,hi-1);
  if(b>=a) b++;
  return [a,b];
}

function nearWrongs(ans,count=3,spread=5){
  // Distractors have to carry the answer's own precision. Adding an integer to
  // a decimal in binary floating point yields values like 0.6000000000000001 —
  // visibly not the answer, so a student can eliminate them without doing the
  // maths. Round every candidate back to the answer's decimal places.
  const dp    = (String(ans).split('.')[1] || '').length;
  const round = v => dp ? +v.toFixed(dp) : v;
  const s=new Set(); let t=0;
  while(s.size<count&&t++<60){
    const d=rand(1,spread)*(Math.random()<.5?1:-1);
    const w=round(+ans+d);
    if(w!==+ans&&w>0) s.add(w);
  }
  // Top up with strictly increasing values. The old fallback added
  // `+ans+s.size+1`, which re-proposed a value already in the set as soon as
  // the sampler had left a gap — and then spun forever, because a duplicate
  // add never grows s.size.
  for(let k=1; s.size<count; k++) s.add(round(+ans+spread+k));
  return [...s].map(String);
}

// ═══════════════════════════════════════════
// QUESTION GENERATORS — IM Aligned
// ═══════════════════════════════════════════

// ── Unit 1: Area and Surface Area ────────────────────────────
function u1Easy(){
  if(rand(0,1)===0){
    const w=rand(3,12),h=rand(3,12);
    return mkB(`A rectangle is ${w} cm long and ${h} cm wide. What is its area?`,
               `Un rectángulo tiene ${w} cm de largo y ${h} cm de ancho. ¿Cuál es su área?`,
               `${w*h} cm²`,[`${w+h} cm²`,`${2*(w+h)} cm²`,`${w*h+w} cm²`]);
  }
  const b=rand(4,12),h=rand(3,10),a=b*h/2;
  return mkB(`A right triangle has base ${b} cm and height ${h} cm. What is its area?`,
             `Un triángulo rectángulo tiene base ${b} cm y altura ${h} cm. ¿Cuál es su área?`,
             `${a} cm²`,[`${b*h} cm²`,`${b+h} cm²`,`${a+b} cm²`]);
}
function u1Medium(){
  if(rand(0,1)===0){
    const b=rand(4,14),h=rand(3,10);
    return mkB(`A parallelogram has base ${b} cm and height ${h} cm. What is its area?`,
               `Un paralelogramo tiene base ${b} cm y altura ${h} cm. ¿Cuál es su área?`,
               `${b*h} cm²`,[`${b*h/2} cm²`,`${2*(b+h)} cm²`,`${b*h+b} cm²`]);
  }
  const b=rand(4,14),h=rand(3,10),a=b*h/2;
  return mkB(`A triangle has base ${b} cm and height ${h} cm. Find its area.`,
             `Un triángulo tiene base ${b} cm y altura ${h} cm. Halla su área.`,
             `${a} cm²`,[`${b*h} cm²`,`${b+h} cm²`,`${a+b} cm²`]);
}
function u1Hard(){
  if(rand(0,1)===0){
    const l=rand(2,6),w=rand(2,6),h=rand(2,6),sa=2*(l*w+w*h+l*h);
    return mkB(`What is the surface area of a box that is ${l}×${w}×${h} cm?`,
               `¿Cuál es el área de superficie de una caja de ${l}×${w}×${h} cm?`,
               `${sa} cm²`,[`${l*w*h} cm³`,`${sa+l*2} cm²`,`${2*(l+w+h)} cm²`]);
  }
  const W=rand(8,14),H=rand(6,10),tb=rand(2,4),th=rand(2,4),area=W*H-tb*th/2;
  return mkB(`A ${W}×${H} cm rectangle has a triangle (base ${tb}, height ${th} cm) removed from one corner. What is the remaining area?`,
             `Un rectángulo de ${W}×${H} cm tiene un triángulo (base ${tb}, altura ${th} cm) recortado de una esquina. ¿Cuál es el área restante?`,
             `${area} cm²`,[`${W*H} cm²`,`${W*H-tb*th} cm²`,`${area+tb} cm²`]);
}

// ── Unit 2: Introducing Ratios ───────────────────────────────
function u2Easy(){
  if(rand(0,1)===0){
    const pairs=pick([['cats','dogs','gatos','perros'],['boys','girls','niños','niñas'],['red tiles','blue tiles','fichas rojas','fichas azules'],['apples','oranges','manzanas','naranjas']]);
    const [a,b,aEs,bEs]=pairs;
    const na=rand(2,8),nb=rand(2,8);
    return {en:`There are ${na} ${a} and ${nb} ${b}. What is the ratio of ${a} to ${b}?`,
      es:`Hay ${na} ${aEs} y ${nb} ${bEs}. ¿Cuál es la razón de ${aEs} a ${bEs}?`,
      answer:`${na}:${nb}`, choices:shuf([`${na}:${nb}`,`${nb}:${na}`,`${na+nb}:${nb}`,`${na}:${na+nb}`])};
  }
  const a=rand(1,5),b=rand(1,5),m=rand(2,4);
  return mkB(`The ratio is ${a}:${b}. What is the missing value in ${a*m}:___?`,
             `La razón es ${a}:${b}. ¿Cuál es el valor que falta en ${a*m}:___?`,
             String(b*m),nearWrongs(b*m,3,3));
}
function u2Medium(){
  if(rand(0,1)===0){
    const a=rand(1,6),b=rand(1,6),m=rand(3,6);
    return mkB(`In a ratio table: ${a} → ${b}, so ${a*m} → ___`,
               `En una tabla de razones: ${a} → ${b}, entonces ${a*m} → ___`,
               String(b*m),nearWrongs(b*m,3,3));
  }
  const total=rand(12,24),part=rand(3,total-3);
  return {en:`${part} out of ${total} students chose soccer. What is the ratio of soccer to non-soccer?`,
    es:`${part} de ${total} estudiantes eligieron fútbol. ¿Cuál es la razón de fútbol a no-fútbol?`,
    answer:`${part}:${total-part}`,choices:shuf([`${part}:${total-part}`,`${total-part}:${part}`,`${part}:${total}`,`${total}:${part}`])};
}
function u2Hard(){
  if(rand(0,1)===0){
    const r1=rand(1,4),r2=rand(1,4),mult=rand(2,5),total=(r1+r2)*mult,partA=r1*mult;
    return mkB(`The ratio of juice to water is ${r1}:${r2}. There are ${total} cups total. How many cups of juice?`,
               `La razón de jugo a agua es ${r1}:${r2}. Hay ${total} tazas en total. ¿Cuántas tazas de jugo hay?`,
               String(partA),nearWrongs(partA,3,3));
  }
  const rate=rand(2,8),qty1=rand(2,5),qty2=rand(2,5)+qty1;
  return mkB(`If ${qty1} pencils cost $${qty1*rate}, how much do ${qty2} pencils cost?`,
             `Si ${qty1} lápices cuestan $${qty1*rate}, ¿cuánto cuestan ${qty2} lápices?`,
             `$${qty2*rate}`,[`$${qty1*rate+qty2}`,`$${qty2*rate+rate}`,`$${(qty1+qty2)*rate}`]);
}

// ── Unit 3: Unit Rates and Percentages ──────────────────────
function u3Easy(){
  if(rand(0,1)===0){
    const rate=rand(3,10),qty=rand(2,5),total=rate*qty;
    const [item,unit,itemEs,unitEs]=pick([['miles','hour','millas','hora'],['pages','minute','páginas','minuto'],['points','game','puntos','juego'],['apples','bag','manzanas','bolsa']]);
    return mkB(`${qty} ${unit}s = ${total} ${item}. How many ${item} per ${unit}?`,
               `${qty} ${unitEs}s = ${total} ${itemEs}. ¿Cuántas ${itemEs} por ${unitEs}?`,
               String(rate),nearWrongs(rate,3,3));
  }
  const p=pick([10,20,50]),base=rand(2,10)*10;
  return mkB(`What is ${p}% of ${base}?`,`¿Cuánto es el ${p}% de ${base}?`,
             String(p/100*base),[String(base+p),String(p/100*base+5),String(p/100*base*2)]);
}
function u3Medium(){
  if(rand(0,1)===0){
    const p=pick([25,75]),base=rand(2,8)*4;
    return mkB(`What is ${p}% of ${base}?`,`¿Cuánto es el ${p}% de ${base}?`,
               String(p/100*base),[String(base-p/10),String(Math.round(p/100*base)+2),String(p/100*base+p/10)]);
  }
  const p=pick([10,20,25,50]),base=rand(2,10)*10,part=p/100*base;
  return {en:`${part} is what percent of ${base}?`,es:`${part} es qué porcentaje de ${base}?`,
    answer:`${p}%`,choices:shuf([`${p}%`,`${p+10}%`,`${p>10?p-10:p+20}%`,`${Math.min(p*2,100)}%`])};
}
function u3Hard(){
  return pick([
    ()=>{ const p=pick([10,20,25,50]),whole=rand(2,10)*10,part=p/100*whole;
      return mkB(`${part} is ${p}% of what number?`,`${part} es el ${p}% de qué número?`,
                 String(whole),nearWrongs(whole,3,5)); },
    ()=>{ const p=pick([10,20,25,50,75]),whole=rand(2,10)*4,part=p/100*whole;
      if(!Number.isInteger(part)) return u3dEasy();
      return mkB(`What percent of ${whole} is ${part}?`,`¿Qué porcentaje de ${whole} es ${part}?`,
                 `${p}%`,[`${p+10}%`,`${p-5}%`,`${Math.round(part)}%`]); },
    ()=>{ const p=pick([10,20,25,50]),base=rand(2,10)*20,part=p/100*base,total=base+part;
      return mkB(`A $${base} jacket goes up by ${p}%. What is the new price?`,
                 `Una chaqueta de $${base} sube un ${p}%. ¿Cuál es el nuevo precio?`,
                 `$${total}`,[`$${base}`,`$${part}`,`$${base-part}`]); },
    ()=>{ const p=pick([10,20,25,50]),base=rand(2,10)*20,part=p/100*base;
      return mkB(`A $${base} game is discounted by ${p}%. What do you pay?`,
                 `Un juego de $${base} tiene un descuento del ${p}%. ¿Cuánto pagas?`,
                 `$${base-part}`,[`$${part}`,`$${base+part}`,`$${base}`]); },
  ])();
}

// ── Unit 4: Dividing Fractions ───────────────────────────────
function u4Easy(){
  if(rand(0,1)===0){
    const d=pick([2,3,4,5]),n=rand(2,6),ans=n*d;
    const namesEn=['','','halves','thirds','fourths','fifths'];
    const namesEs=['','','mitades','tercios','cuartos','quintos'];
    return mkB(`How many one-${namesEn[d]} are in ${n}?`,
               `¿Cuántas ${namesEs[d]} hay en ${n}?`,
               String(ans),nearWrongs(ans,3,3));
  }
  const d=pick([2,3,4]),n=rand(2,4),rd=d*n;
  return mkB(`You have 1/${d} of a pizza. You split it equally among ${n} people. Each person gets:`,
             `Tienes 1/${d} de una pizza. La divides en partes iguales entre ${n} personas. Cada persona recibe:`,
             `1/${rd}`,[`1/${d+n}`,`${n}/${d}`,`${n-1}/${rd}`]);
}
function u4Medium(){
  const cases=[[4,2,3,6],[6,3,4,8],[5,1,2,10],[8,2,3,12],[9,3,4,12],[6,2,5,15],[10,2,5,25]];
  const [n,a,b,ans]=pick(cases);
  if(rand(0,1)===0){
    return mkB(`How many ${a}/${b}-cup servings are in ${n} cups?`,
               `¿Cuántas porciones de ${a}/${b} de taza hay en ${n} tazas?`,
               String(ans),nearWrongs(ans,3,3));
  }
  return mkB(`${n} ÷ ${a}/${b} = ?`,`${n} ÷ ${a}/${b} = ?`,String(ans),nearWrongs(ans,3,3));
}

function u4Hard(){
  return pick([
    ()=>{ const b=pick([2,3,4,5]),a=rand(1,b-1),d=pick([2,3,4,5]),c=rand(1,d-1);
      const {ans,wrongs}=fracDiv(a,b,c,d);
      return {en:`What is ${a}/${b} ÷ ${c}/${d}?`,es:`¿Cuánto es ${a}/${b} ÷ ${c}/${d}?`,
        answer:ans,choices:shuf(uniq4([ans,...wrongs]))}; },
    ()=>{ const b=pick([2,3,4,6]),a=rand(1,b-1),n=rand(2,5);
      const {ans,wrongs}=fracDiv(n,1,a,b);
      return {en:`What is ${n} ÷ ${a}/${b}?`,es:`¿Cuánto es ${n} ÷ ${a}/${b}?`,
        answer:ans,choices:shuf(uniq4([ans,...wrongs]))}; },
    ()=>{ const b=pick([2,3,4]),a=rand(1,b-1),n=rand(2,5);
      const {ans,wrongs}=fracDiv(a,b,n,1);
      return {en:`${a}/${b} of a bag is shared equally among ${n} people. What fraction of a bag does each get?`,
        es:`${a}/${b} de una bolsa se reparte en partes iguales entre ${n} personas. ¿Qué fracción de bolsa recibe cada una?`,
        answer:ans,choices:shuf(uniq4([ans,...wrongs]))}; },
    ()=>{ const b=pick([2,3,4,5]),a=rand(1,b-1),d=pick([2,3,4,5]),c=rand(1,d-1);
      const {ans,wrongs}=fracDiv(a,b,c,d);
      return {en:`How many ${c}/${d}-cup scoops fill ${a}/${b} of a cup?`,
        es:`¿Cuántas cucharadas de ${c}/${d} de taza llenan ${a}/${b} de taza?`,
        answer:ans,choices:shuf(uniq4([ans,...wrongs]))}; },
  ])();
}

// ── Unit 5: Arithmetic in Base Ten ──────────────────────────
function u5Easy(){
  if(rand(0,1)===0){
    const a=(rand(1,19)/10).toFixed(1),b=(rand(1,19)/10).toFixed(1),ans=(+a+ +b).toFixed(1);
    return withWhy(mkB(`${a} + ${b} = ?`,`${a} + ${b} = ?`,ans,[String((+ans+.1).toFixed(1)),String((+ans+.2).toFixed(1)),String((+ans-.1).toFixed(1))]),
      `Line up the points and add the tenths: ${a} + ${b} = ${ans}.`,
      `Alinea los puntos y suma las décimas: ${a} + ${b} = ${ans}.`);
  }
  const a=(rand(5,29)/10).toFixed(1),b=(rand(1,Math.floor(+a*10)-1)/10).toFixed(1),ans=(+a- +b).toFixed(1);
  return withWhy(mkB(`${a} − ${b} = ?`,`${a} − ${b} = ?`,ans,[String((+ans+.1).toFixed(1)),String((+ans-.1).toFixed(1)),String((+ans+.2).toFixed(1))]),
    `Line up the points and subtract: ${a} − ${b} = ${ans}.`,
    `Alinea los puntos y resta: ${a} − ${b} = ${ans}.`);
}
function u5Medium(){
  if(rand(0,1)===0){
    const a=(rand(11,99)/10).toFixed(1),b=(rand(11,99)/100).toFixed(2),ans=(+a+ +b).toFixed(2);
    return withWhy(mkB(`${a} + ${b} = ?`,`${a} + ${b} = ?`,ans,[String((+ans+.1).toFixed(2)),String((+ans+.01).toFixed(2)),String((+ans-.01).toFixed(2))]),
      `Write ${a} as ${(+a).toFixed(2)} so both have two decimal places, then add: ${ans}.`,
      `Escribe ${a} como ${(+a).toFixed(2)} para que ambos tengan dos decimales, luego suma: ${ans}.`);
  }
  const a=rand(2,9),b=(rand(1,9)/10).toFixed(1),ans=(a* +b).toFixed(1);
  return withWhy(mkB(`${a} × ${b} = ?`,`${a} × ${b} = ?`,ans,nearWrongs(+ans,3,2).map(v=>v.toString())),
    `Ignore the point: ${a} × ${Math.round(+b*10)} = ${a*Math.round(+b*10)}. There is 1 decimal place in ${b}, so put 1 back: ${ans}.`,
    `Ignora el punto: ${a} × ${Math.round(+b*10)} = ${a*Math.round(+b*10)}. Hay 1 lugar decimal en ${b}, así que devuelve 1: ${ans}.`);
}
function u5Hard(){
  if(rand(0,1)===0){
    const whole=rand(2,5),ans=(rand(1,9)/10).toFixed(1),dividend=(whole* +ans).toFixed(1);
    return withWhy(mkB(`${dividend} ÷ ${whole} = ?`,`${dividend} ÷ ${whole} = ?`,ans,
      [String((+ans+.1).toFixed(1)),String((+ans-.1).toFixed(1)),String((+ans+.2).toFixed(1))]),
      `The divisor ${whole} is whole, so divide straight through — check it: ${whole} × ${ans} = ${dividend}.`,
      `El divisor ${whole} es entero, así que divide directamente — compruébalo: ${whole} × ${ans} = ${dividend}.`);
  }
  const a=(rand(2,9)/10).toFixed(1),b=rand(2,9),ans=(+a*b).toFixed(1);
  return withWhy(mkB(`${a} × ${b} = ?`,`${a} × ${b} = ?`,ans,nearWrongs(+ans,3,2).map(String)),
    `Ignore the point: ${Math.round(+a*10)} × ${b} = ${Math.round(+a*10)*b}. One decimal place in ${a}, so put 1 back: ${ans}.`,
    `Ignora el punto: ${Math.round(+a*10)} × ${b} = ${Math.round(+a*10)*b}. Un lugar decimal en ${a}, así que devuelve 1: ${ans}.`);
}

// ── Unit 6: Expressions and Equations ───────────────────────
function u6Easy(){
  if(rand(0,1)===0){
    const vn=pick(['x','n','y','m']),a=rand(2,9),val=rand(2,10);
    const forms=[{e:`${a} + ${vn}`,a:a+val},{e:`${vn} × ${a}`,a:val*a},{e:`${vn} + ${a}`,a:val+a}];
    const f=pick(forms);
    return mkB(`If ${vn} = ${val}, what is ${f.e}?`,`Si ${vn} = ${val}, ¿cuánto es ${f.e}?`,String(f.a),nearWrongs(f.a,3,4));
  }
  const x=rand(3,15),a=rand(2,10);
  return mkB(`Solve:  x + ${a} = ${x+a}`,`Resuelve:  x + ${a} = ${x+a}`,String(x),nearWrongs(x,3,3));
}
function u6Medium(){
  const t=rand(0,2);
  if(t===0){ const x=rand(2,9),a=rand(2,9); return mkB(`Solve:  ${a}x = ${a*x}`,`Resuelve:  ${a}x = ${a*x}`,String(x),nearWrongs(x,3,3)); }
  if(t===1){ const a=rand(2,10),x=rand(a+1,20); return mkB(`Solve:  x − ${a} = ${x-a}`,`Resuelve:  x − ${a} = ${x-a}`,String(x),nearWrongs(x,3,3)); }
  const a=rand(2,8),b=rand(2,8),c=rand(2,8);
  return mkB(`${a} + ${b} × ${c} = ?`,`${a} + ${b} × ${c} = ?`,String(a+b*c),[String((a+b)*c),String(a*b+c),String(a+b+c)]);
}
function u6Hard(){
  if(rand(0,1)===0){
    const coeff=rand(2,9),constant=rand(1,12),vn=pick(['x','n','y']);
    return {en:`In the expression  ${coeff}${vn} + ${constant},  what is the coefficient?`,
      es:`En la expresión  ${coeff}${vn} + ${constant},  ¿cuál es el coeficiente?`,
      answer:String(coeff),choices:shuf([String(coeff),String(constant),String(coeff+constant),String(coeff*constant)])};
  }
  const a=rand(2,6),b=rand(2,6),vn=pick(['x','n']);
  const correct=`${a+b}${vn}`;
  return {en:`Which expression is equivalent to  ${a}${vn} + ${b}${vn}?`,
    es:`¿Cuál expresión es equivalente a  ${a}${vn} + ${b}${vn}?`,
    answer:correct,choices:shuf(uniq4([correct,`${a*b}${vn}`,`${a}${vn} − ${b}`,`${a+b}+${vn}`]))};
}

// ── Unit 7: Rational Numbers ─────────────────────────────────
function u7Easy(){
  if(rand(0,1)===0){
    const n=rand(1,15);
    return mkB(`What is |−${n}|?`,`¿Cuánto es |−${n}|?`,String(n),[String(-n),String(n+1),String(n-1>0?n-1:n+2)]);
  }
  const [ai,bi]=twoDistinct(1,10);
  const a=-ai,b=-bi;
  const bigger=Math.max(a,b),smaller=Math.min(a,b);
  const [choices,choices_es]=shufParallel(
    [String(bigger),String(smaller),'They are equal','Cannot tell'],
    [String(bigger),String(smaller),'Son iguales','No se puede saber']);
  return {en:`Which is greater:  ${a}  or  ${b}?`,es:`¿Cuál es mayor:  ${a}  o  ${b}?`,
    answer:String(bigger),choices,choices_es};
}
function u7Medium(){
  if(rand(0,1)===0){
    const a=rand(-8,-1),b=rand(1,8),dist=b-a;
    return mkB(`What is the distance between ${a} and ${b} on the number line?`,
               `¿Cuál es la distancia entre ${a} y ${b} en la recta numérica?`,
               String(dist),nearWrongs(dist,3,3));
  }
  const nums=[rand(-5,-1),rand(-5,-1),rand(1,5),rand(1,5)].sort((a,b)=>a-b);
  const sorted=nums.join(', ');
  const shuffled=[...nums].sort(()=>Math.random()-.5).join(', ');
  const wrong1=[...nums].reverse().join(', ');
  const wrong2=[nums[0],nums[2],nums[1],nums[3]].join(', ');
  return {en:`Order from least to greatest:  ${shuffled}`,es:`Ordena de menor a mayor:  ${shuffled}`,
    answer:sorted,choices:shuf(uniq4([sorted,wrong1,wrong2,[nums[1],nums[0],nums[2],nums[3]].join(', ')]))};
}
function u7Hard(){
  if(rand(0,1)===0){
    const signs=[[1,1,'I'],[-1,1,'II'],[-1,-1,'III'],[1,-1,'IV']];
    const [sx,sy,quad]=pick(signs);
    const x=sx*rand(1,8),y=sy*rand(1,8);
    const [choices,choices_es]=shufParallel(
      ['Quadrant I','Quadrant II','Quadrant III','Quadrant IV'],
      ['Cuadrante I','Cuadrante II','Cuadrante III','Cuadrante IV']);
    return {en:`The point (${x}, ${y}) is in which quadrant?`,
      es:`El punto (${x}, ${y}) está en qué cuadrante?`,
      answer:`Quadrant ${quad}`,choices,choices_es};
  }
  const contexts=[
    {en:'A submarine is 120 feet below sea level. Which integer represents this?',
     es:'Un submarino está 120 pies bajo el nivel del mar. ¿Qué entero representa esto?',
     a:'−120',w:['120','−12','1,200']},
    {en:'The temperature dropped 8 degrees. Which best describes this change?',
     es:'La temperatura bajó 8 grados. ¿Cuál describe mejor este cambio?',
     a:'−8 degrees',aEs:'−8 grados',w:['+8 degrees','8 degrees warmer','0 degrees'],wEs:['+8 grados','8 grados más caliente','0 grados']},
    {en:'A bank account has a balance of $−45. What does this mean?',
     es:'Una cuenta bancaria tiene un saldo de $−45. ¿Qué significa esto?',
     a:'Owes $45',aEs:'Debe $45',w:['Has $45','Earned $45','Spent $4.50'],wEs:['Tiene $45','Ganó $45','Gastó $4.50']},
  ];
  const c=pick(contexts);
  if(c.aEs){
    const [choices,choices_es]=shufParallel([c.a,...c.w],[c.aEs,...c.wEs]);
    return {en:c.en,es:c.es,answer:c.a,choices,choices_es};
  }
  return {en:c.en,es:c.es,answer:c.a,choices:shuf([c.a,...c.w])};
}

// ── Unit 8: Data Sets and Distributions ─────────────────────
function u8Easy(){
  if(rand(0,1)===0){
    const nums=Array.from({length:rand(4,6)},()=>rand(2,20));
    const mean=Math.round(nums.reduce((a,b)=>a+b,0)/nums.length*10)/10;
    return mkB(`Find the mean of:  ${nums.join(', ')}`,`Halla la media de:  ${nums.join(', ')}`,String(mean),nearWrongs(mean,3,3));
  }
  const base=rand(2,12),others=[rand(2,12),rand(2,12)];
  const nums=shuf([base,base,...others]);
  return mkB(`Find the mode of:  ${nums.join(', ')}`,`Halla la moda de:  ${nums.join(', ')}`,String(base),
    [String(others[0]),String(others[1]),String(base+1)]);
}
function u8Medium(){
  if(rand(0,1)===0){
    const nums=Array.from({length:5},()=>rand(2,20));
    const sorted=[...nums].sort((a,b)=>a-b);
    return mkB(`Find the median of:  ${nums.join(', ')}`,`Halla la mediana de:  ${nums.join(', ')}`,String(sorted[2]),nearWrongs(sorted[2],3,3));
  }
  const nums=Array.from({length:rand(4,6)},()=>rand(2,25));
  const range=Math.max(...nums)-Math.min(...nums);
  return mkB(`Find the range of:  ${nums.join(', ')}`,`Halla el rango de:  ${nums.join(', ')}`,String(range),nearWrongs(range,3,3));
}
function u8Hard(){
  if(rand(0,1)===0){
    const lo=rand(1,5),q1=lo+rand(1,4),mid=q1+rand(1,4),q3=mid+rand(1,4),hi=q3+rand(1,4);
    const extras=[lo+1,q1-1];
    const set=[lo,extras[0],q1,mid,q3,extras[1]+q3,hi].sort((a,b)=>a-b);
    const IQR=set[5]-set[1];
    return mkB(`For the data set:  ${set.join(', ')}  — what is the IQR?`,
               `Para el conjunto de datos:  ${set.join(', ')}  — ¿cuál es el RIC?`,
               String(IQR),nearWrongs(IQR,3,3));
  }
  const contexts=[
    {en:'A data set has one very large outlier. Which measure of center is LEAST affected?',
     es:'Un conjunto de datos tiene un valor atípico muy grande. ¿Qué medida de tendencia central se ve MENOS afectada?',
     a:'Median',aEs:'Mediana',w:['Mean','Mode','Range'],wEs:['Media','Moda','Rango']},
    {en:'All values in a data set appear once except 7, which appears 4 times. Which measure of center equals 7?',
     es:'Todos los valores de un conjunto aparecen una vez, excepto el 7, que aparece 4 veces. ¿Qué medida de tendencia central es igual a 7?',
     a:'Mode',aEs:'Moda',w:['Mean','Median','Range'],wEs:['Media','Mediana','Rango']},
    {en:'Which measure of center uses ALL values in its calculation?',
     es:'¿Qué medida de tendencia central usa TODOS los valores en su cálculo?',
     a:'Mean',aEs:'Media',w:['Median','Mode','Range'],wEs:['Mediana','Moda','Rango']},
  ];
  const c=pick(contexts);
  const [choices,choices_es]=shufParallel([c.a,...c.w],[c.aEs,...c.wEs]);
  return {en:c.en,es:c.es,answer:c.a,choices,choices_es};
}

// ══════════════════════════════════════════════════════════════
// SUB-TOPIC GENERATORS
// ══════════════════════════════════════════════════════════════

// ── u1a: Reasoning to Find Area ──────────────────────────────
function u1aEasy(){
  const w=rand(3,10),h=rand(3,10);
  if(rand(0,1)===0) return mkB(
    `A shape is covered by unit squares arranged in ${h} rows with ${w} squares in each row. What is its area?`,
    `Una figura está cubierta por cuadrados unitarios en ${h} filas con ${w} cuadrados en cada fila. ¿Cuál es su área?`,
    `${w*h} sq units`,[`${w+h} sq units`,`${2*(w+h)} sq units`,`${w*h+w} sq units`]);
  return mkB(
    `A rectangle is ${w} units wide and ${h} units tall. How many square units cover it?`,
    `Un rectángulo tiene ${w} unidades de ancho y ${h} de alto. ¿Cuántas unidades cuadradas lo cubren?`,
    `${w*h} sq units`,nearWrongs(w*h,3,4).map(v=>`${v} sq units`));
}

function u1aMedium(){
  return pick([
    ()=>{ const w1=rand(4,8),h1=rand(2,5),w2=rand(2,4),h2=rand(2,4),area=w1*h1+w2*h2;
      return mkB(
        `An L-shaped figure is made of a ${w1}×${h1} rectangle and a ${w2}×${h2} rectangle joined together. What is the total area?`,
        `Una figura en forma de L está formada por un rectángulo de ${w1}×${h1} y uno de ${w2}×${h2} unidos. ¿Cuál es el área total?`,
        `${area} sq units`,nearWrongs(area,3,5).map(v=>`${v} sq units`)); },
    ()=>{ const W=rand(6,10),H=rand(5,9),w=rand(2,4),h=rand(2,4),area=W*H-w*h;
      return mkB(
        `A ${W}×${H} rectangle has a ${w}×${h} rectangular hole cut out of the middle. What area is left?`,
        `Un rectángulo de ${W}×${H} tiene un agujero rectangular de ${w}×${h} recortado en el medio. ¿Qué área queda?`,
        `${area} sq units`,[`${W*H} sq units`,`${W*H+w*h} sq units`,`${area-w} sq units`]); },
    ()=>{ const a=rand(2,5),b=rand(2,5),c=rand(2,5),h=rand(2,4),area=(a+b+c)*h;
      return mkB(
        `A figure is split into three rectangles, each ${h} units tall, with widths ${a}, ${b} and ${c}. What is the total area?`,
        `Una figura se divide en tres rectángulos, cada uno de ${h} unidades de alto, con anchos ${a}, ${b} y ${c}.  ¿Cuál es el área total?`,
        `${area} sq units`,[`${a+b+c+h} sq units`,`${(a+b+c)*h+h} sq units`,`${a*b*c} sq units`]); },
    ()=>{ const full=rand(6,14),half=rand(2,8)*2,area=full+half/2;
      return mkB(
        `On grid paper a shape covers ${full} whole squares and ${half} half-squares. What is its area?`,
        `En papel cuadriculado una figura cubre ${full} cuadrados completos y ${half} medios cuadrados. ¿Cuál es su área?`,
        `${area} sq units`,[`${full+half} sq units`,`${full} sq units`,`${area+1} sq units`]); },
  ])();
}

function u1aHard(){
  return pick([
    ()=>{ const W=rand(6,12),H=rand(4,8),tb=rand(2,4),th=rand(2,4),area=W*H-Math.floor(tb*th/2);
      return mkB(
        `A ${W}×${H} rectangle has a triangle (base ${tb}, height ${th}) cut from one corner. What is the remaining area?`,
        `Un rectángulo de ${W}×${H} tiene un triángulo (base ${tb}, altura ${th}) recortado de una esquina. ¿Cuál es el área restante?`,
        `${area} sq units`,[`${W*H} sq units`,`${W*H-tb*th} sq units`,`${area+tb} sq units`]); },
    ()=>{ const W=rand(8,14),H=rand(6,10),b=rand(2,4),area=W*H-2*(b*b);
      return mkB(
        `A ${W}×${H} rectangle has a ${b}×${b} square removed from two opposite corners. What area remains?`,
        `Un rectángulo de ${W}×${H} tiene un cuadrado de ${b}×${b} quitado de dos esquinas opuestas. ¿Qué área queda?`,
        `${area} sq units`,[`${W*H-b*b} sq units`,`${W*H} sq units`,`${area-b} sq units`]); },
    ()=>{ const w=rand(4,9),h=rand(3,7),tb=w,th=rand(2,6),area=w*h+tb*th/2;
      if(!Number.isInteger(area)) return u1aMedium();
      return mkB(
        `A house shape is a ${w}×${h} rectangle with a triangular roof on top (base ${tb}, height ${th}). What is the total area?`,
        `Una figura de casa es un rectángulo de ${w}×${h} con un techo triangular encima (base ${tb}, altura ${th}). ¿Cuál es el área total?`,
        `${area} sq units`,[`${w*h+tb*th} sq units`,`${w*h} sq units`,`${area+th} sq units`]); },
    ()=>{ const inner=rand(4,8),border=rand(1,3),outer=inner+2*border,area=outer*outer-inner*inner;
      return mkB(
        `A square garden ${inner} m on each side is surrounded by a path ${border} m wide. What is the area of the path alone?`,
        `Un jardín cuadrado de ${inner} m por lado está rodeado por un camino de ${border} m de ancho. ¿Cuál es el área solo del camino?`,
        `${area} m²`,[`${outer*outer} m²`,`${inner*inner} m²`,`${area+border} m²`]); },
  ])();
}

// ── u1b: Parallelograms ──────────────────────────────────────

function u1bEasy(){
  return pick([
    ()=>{ const b=rand(4,14),h=rand(3,10);
      return mkB(
        `A parallelogram has base ${b} cm and height ${h} cm. What is its area?`,
        `Un paralelogramo tiene base ${b} cm y altura ${h} cm. ¿Cuál es su área?`,
        `${b*h} cm²`,[`${b*h/2} cm²`,`${2*(b+h)} cm²`,`${b*h+b} cm²`]); },
    ()=>{ const b=rand(3,9),h=rand(3,9),slant=h+rand(1,3);
      return mkB(
        `A parallelogram has base ${b} cm, height ${h} cm, and a slanted side of ${slant} cm. What is its area?`,
        `Un paralelogramo tiene base ${b} cm, altura ${h} cm, y un lado inclinado de ${slant} cm. ¿Cuál es su área?`,
        `${b*h} cm²`,[`${b*slant} cm²`,`${b*h/2} cm²`,`${2*(b+slant)} cm²`]); },
    ()=>{ const b=rand(4,10),h=rand(3,8);
      const [choices,choices_es]=shufParallel(
        [`${b} × ${h}`,`${b} + ${h}`,`2 × (${b} + ${h})`,`½ × ${b} × ${h}`],
        [`${b} × ${h}`,`${b} + ${h}`,`2 × (${b} + ${h})`,`½ × ${b} × ${h}`]);
      return {en:`Which expression gives the area of a parallelogram with base ${b} and height ${h}?`,
        es:`¿Qué expresión da el área de un paralelogramo con base ${b} y altura ${h}?`,
        answer:`${b} × ${h}`,choices,choices_es}; },
    ()=>{ const b=rand(3,8),h=rand(2,6);
      return mkB(
        `On grid paper a parallelogram has a base of ${b} squares and a height of ${h} squares. How many square units is its area?`,
        `En papel cuadriculado un paralelogramo tiene una base de ${b} cuadrados y una altura de ${h} cuadrados. ¿Cuántas unidades cuadradas es su área?`,
        `${b*h} sq units`,[`${b+h} sq units`,`${b*h/2} sq units`,`${2*b+2*h} sq units`]); },
  ])();
}
function u1bMedium(){
  if(rand(0,1)===0){
    const h=rand(3,10),area=rand(2,8)*h;
    return mkB(
      `A parallelogram has area ${area} cm² and height ${h} cm. What is its base?`,
      `Un paralelogramo tiene área ${area} cm² y altura ${h} cm. ¿Cuál es su base?`,
      `${area/h} cm`,nearWrongs(area/h,3,3).map(v=>`${v} cm`));
  }
  const b=rand(4,14),h=rand(3,10);
  return mkB(
    `A tile is shaped like a parallelogram with base ${b} cm and height ${h} cm. What area does it cover?`,
    `Una ficha tiene forma de paralelogramo con base ${b} cm y altura ${h} cm. ¿Qué área cubre?`,
    `${b*h} cm²`,[`${2*(b+h)} cm²`,`${b*h/2} cm²`,`${b+h} cm²`]);
}

function u1bHard(){
  return pick([
    ()=>{ const b=rand(5,15),h=rand(4,12),n=rand(3,8),total=b*h*n;
      return mkB(
        `A floor is paved with ${n} parallelogram-shaped tiles, each with base ${b} cm and height ${h} cm. What is the total area covered?`,
        `Un piso está pavimentado con ${n} fichas en forma de paralelogramo, cada una con base ${b} cm y altura ${h} cm. ¿Cuál es el área total cubierta?`,
        `${total} cm²`,nearWrongs(total,3,20).map(v=>`${v} cm²`)); },
    ()=>{ let b1=rand(6,12),h1=rand(3,8),b2=rand(4,10),h2=rand(3,8);
      // Deliberately make the areas equal about a quarter of the time, so
      // "They are equal" is a live answer rather than a permanent distractor.
      if(rand(1,4)===1){ b2=h1; h2=b1; }
      const a1=b1*h1,a2=b2*h2;
      const bigger=a1>a2?'A':a1<a2?'B':'They are equal';
      const [choices,choices_es]=shufParallel(
        ['A','B','They are equal','Cannot tell'],
        ['A','B','Son iguales','No se puede saber']);
      return {en:`Parallelogram A has base ${b1} cm and height ${h1} cm. Parallelogram B has base ${b2} cm and height ${h2} cm. Which has the greater area?`,
        es:`El paralelogramo A tiene base ${b1} cm y altura ${h1} cm. El paralelogramo B tiene base ${b2} cm y altura ${h2} cm. ¿Cuál tiene mayor área?`,
        answer:bigger,choices,choices_es}; },
    ()=>{ const h=rand(4,12),base=rand(6,15),area=base*h;
      return mkB(
        `A parallelogram has area ${area} cm² and height ${h} cm. What is its base?`,
        `Un paralelogramo tiene área ${area} cm² y altura ${h} cm. ¿Cuál es su base?`,
        `${base} cm`,nearWrongs(base,3,3).map(v=>`${v} cm`)); },
    ()=>{ const b=rand(5,12),h=rand(4,9),cost=rand(2,6),total=b*h*cost;
      return mkB(
        `A parallelogram-shaped panel has base ${b} m and height ${h} m. At $${cost} per square metre, what does it cost to paint?`,
        `Un panel en forma de paralelogramo tiene base ${b} m y altura ${h} m. A $${cost} por metro cuadrado, ¿cuánto cuesta pintarlo?`,
        `$${total}`,[`$${b*h}`,`$${(b+h)*cost}`,`$${total+cost}`]); },
  ])();
}

// ── u1c: Triangles ───────────────────────────────────────────
function u1cEasy(){
  const b=rand(4,14),h=rand(2,10),a=b*h/2;
  if(Number.isInteger(a)) return mkB(
    `A right triangle has base ${b} cm and height ${h} cm. What is its area?`,
    `Un triángulo rectángulo tiene base ${b} cm y altura ${h} cm. ¿Cuál es su área?`,
    `${a} cm²`,[`${b*h} cm²`,`${b+h} cm²`,`${a+b} cm²`]);
  return mkB(
    `A triangle has base ${b} cm and height ${h} cm. What is its area?`,
    `Un triángulo tiene base ${b} cm y altura ${h} cm. ¿Cuál es su área?`,
    `${a} cm²`,[`${b*h} cm²`,`${(a+1)} cm²`,`${b+h} cm²`]);
}
function u1cMedium(){
  if(rand(0,1)===0){
    const area=rand(2,10)*3,b=rand(3,9)*2,h=area*2/b;
    if(Number.isInteger(h)) return mkB(
      `A triangle has area ${area} cm² and base ${b} cm. What is its height?`,
      `Un triángulo tiene área ${area} cm² y base ${b} cm. ¿Cuál es su altura?`,
      `${h} cm`,nearWrongs(h,3,3).map(v=>`${v} cm`));
  }
  const b=rand(4,14),h=rand(3,10),a=b*h/2;
  return mkB(
    `A triangular garden has base ${b} m and height ${h} m. What is its area?`,
    `Un jardín triangular tiene base ${b} m y altura ${h} m. ¿Cuál es su área?`,
    `${a} m²`,[`${b*h} m²`,`${b+h} m²`,`${a+2} m²`]);
}
function u1cHard(){
  const b1=rand(4,10),h1=rand(3,8),b2=rand(3,8),h2=rand(2,6),a=b1*h1/2+b2*h2/2;
  if(Number.isInteger(a)) return mkB(
    `A shape is made of two triangles: one with base ${b1} cm and height ${h1} cm, another with base ${b2} cm and height ${h2} cm. What is the total area?`,
    `Una figura está formada por dos triángulos: uno con base ${b1} cm y altura ${h1} cm, y otro con base ${b2} cm y altura ${h2} cm. ¿Cuál es el área total?`,
    `${a} cm²`,nearWrongs(a,3,4).map(v=>`${v} cm²`));
  const b=rand(4,14)*2,h=rand(4,10);
  return mkB(
    `A triangle has base ${b} cm and height ${h} cm. If you doubled the height, what would the new area be?`,
    `Un triángulo tiene base ${b} cm y altura ${h} cm. Si duplicas la altura, ¿cuál sería la nueva área?`,
    `${b*h} cm²`,[`${b*h/2} cm²`,`${b*h*2} cm²`,`${b*h+h} cm²`]);
}

// ── u1d: Polygons ────────────────────────────────────────────

function u1dEasy(){
  return pick([
    ()=>{ const a=rand(3,7),b=rand(3,7),c=rand(2,5),d=rand(2,5),area=a*b+c*d;
      return mkB(
        `A polygon is split into a ${a}×${b} rectangle and a ${c}×${d} rectangle. What is its total area?`,
        `Un polígono se divide en un rectángulo de ${a}×${b} y uno de ${c}×${d}. ¿Cuál es su área total?`,
        `${area} cm²`,nearWrongs(area,3,5).map(v=>`${v} cm²`)); },
    ()=>{ const a=rand(2,5),b=rand(2,5),c=rand(2,5),d=rand(2,5),e=rand(2,4),f=rand(2,4);
      const area=a*b+c*d+e*f;
      return mkB(
        `A polygon splits into three rectangles: ${a}×${b}, ${c}×${d} and ${e}×${f}. What is its total area?`,
        `Un polígono se divide en tres rectángulos: ${a}×${b}, ${c}×${d} y ${e}×${f}. ¿Cuál es su área total?`,
        `${area} cm²`,nearWrongs(area,3,6).map(v=>`${v} cm²`)); },
    ()=>{ const b=rand(4,10),h=rand(3,8),area=b*h/2;
      if(!Number.isInteger(area)) return u1dEasy();
      return mkB(
        `A polygon is split into two identical triangles, each with base ${b} cm and height ${h} cm. What is the total area?`,
        `Un polígono se divide en dos triángulos idénticos, cada uno con base ${b} cm y altura ${h} cm. ¿Cuál es el área total?`,
        `${b*h} cm²`,[`${area} cm²`,`${b*h*2} cm²`,`${b+h} cm²`]); },
    ()=>{ const W=rand(6,10),H=rand(4,8),w=rand(2,4),h=rand(2,3),area=W*H-w*h;
      return mkB(
        `An L-shaped polygon is a ${W}×${H} rectangle with a ${w}×${h} corner removed. What is its area?`,
        `Un polígono en forma de L es un rectángulo de ${W}×${H} con una esquina de ${w}×${h} quitada. ¿Cuál es su área?`,
        `${area} cm²`,[`${W*H} cm²`,`${W*H+w*h} cm²`,`${area+h} cm²`]); },
  ])();
}
function u1dMedium(){
  const b1=rand(4,10),b2=rand(2,b1-1),h=rand(3,8),area=(b1+b2)*h/2;
  if(Number.isInteger(area)) return mkB(
    `A trapezoid has parallel sides of ${b1} cm and ${b2} cm, and a height of ${h} cm. What is its area?`,
    `Un trapezoide tiene lados paralelos de ${b1} cm y ${b2} cm, y una altura de ${h} cm. ¿Cuál es su área?`,
    `${area} cm²`,[`${b1*h} cm²`,`${(b1+b2)*h} cm²`,`${area+h} cm²`]);
  return u1dEasy();
}
function u1dHard(){
  const b2=rand(3,7),h=rand(4,8),area=rand(3,9)*h,b1=area*2/h-b2;
  if(Number.isInteger(b1)&&b1>b2) return mkB(
    `A trapezoid has area ${area} cm², height ${h} cm, and one parallel side is ${b2} cm. What is the other parallel side?`,
    `Un trapezoide tiene área ${area} cm², altura ${h} cm, y un lado paralelo de ${b2} cm. ¿Cuál es el otro lado paralelo?`,
    `${b1} cm`,nearWrongs(b1,3,3).map(v=>`${v} cm`));
  return u1dMedium();
}

// ── u1e: Surface Area ────────────────────────────────────────

function u1eEasy(){
  return pick([
    ()=>{ const s=rand(2,8),sa=6*s*s;
      return mkB(
        `What is the surface area of a cube with side length ${s} cm?`,
        `¿Cuál es el área de superficie de un cubo con lado de ${s} cm?`,
        `${sa} cm²`,[`${s*s*s} cm³`,`${4*s*s} cm²`,`${sa+s} cm²`]); },
    ()=>{ const face=rand(2,9),area=face*face,sa=6*area;
      return mkB(
        `Each face of a cube has an area of ${area} cm². What is the total surface area?`,
        `Cada cara de un cubo tiene un área de ${area} cm². ¿Cuál es el área de superficie total?`,
        `${sa} cm²`,[`${area} cm²`,`${4*area} cm²`,`${sa+area} cm²`]); },
    ()=>{ const s=rand(2,7),sa=6*s*s;
      const [choices,choices_es]=shufParallel(
        ['6 squares','4 squares','8 squares','12 squares'],
        ['6 cuadrados','4 cuadrados','8 cuadrados','12 cuadrados']);
      return {en:`A net for a cube with side ${s} cm is made of how many identical squares?`,
        es:`Una red para un cubo con lado de ${s} cm está formada por cuántos cuadrados idénticos?`,
        answer:'6 squares',choices,choices_es}; },
    ()=>{ const l=rand(3,7),w=rand(2,5),h=rand(2,5),sa=2*(l*w+w*h+l*h);
      return mkB(
        `A rectangular prism is ${l} cm long, ${w} cm wide and ${h} cm tall. What is its surface area?`,
        `Un prisma rectangular mide ${l} cm de largo, ${w} cm de ancho y ${h} cm de alto. ¿Cuál es su área de superficie?`,
        `${sa} cm²`,[`${l*w*h} cm³`,`${sa/2} cm²`,`${sa+l} cm²`]); },
  ])();
}

function u1eMedium(){
  return pick([
    ()=>{ const l=rand(2,7),w=rand(2,6),h=rand(2,5),sa=2*(l*w+w*h+l*h);
      return mkB(
        `What is the surface area of a rectangular prism that is ${l}×${w}×${h} cm?`,
        `¿Cuál es el área de superficie de un prisma rectangular de ${l}×${w}×${h} cm?`,
        `${sa} cm²`,[`${l*w*h} cm³`,`${sa+l*2} cm²`,`${2*(l+w+h)} cm²`]); },
    ()=>{ const a=rand(4,12),b=rand(4,12),c=rand(4,12),sa=2*(a+b+c);
      return mkB(
        `A box has faces of ${a} cm², ${b} cm² and ${c} cm² — and each of those has a matching face on the opposite side. What is its surface area?`,
        `Una caja tiene caras de ${a} cm², ${b} cm² y ${c} cm² — y cada una tiene una cara igual en el lado opuesto. ¿Cuál es su área de superficie?`,
        `${sa} cm²`,[`${a+b+c} cm²`,`${sa+a} cm²`,`${a*b*c} cm³`]); },
    ()=>{ const s=rand(3,9),sa=6*s*s;
      return mkB(
        `A cube has a surface area of ${sa} cm². What is the length of one side?`,
        `Un cubo tiene un área de superficie de ${sa} cm². ¿Cuál es la longitud de un lado?`,
        `${s} cm`,nearWrongs(s,3,2).map(v=>`${v} cm`)); },
    ()=>{ const l=rand(3,8),w=rand(2,6),h=rand(2,5),sa=2*(l*w+w*h+l*h),cost=rand(2,5);
      return mkB(
        `A ${l}×${w}×${h} cm box is wrapped in paper costing $${cost} per cm². What does the paper cost?`,
        `Una caja de ${l}×${w}×${h} cm se envuelve en papel que cuesta $${cost} por cm². ¿Cuánto cuesta el papel?`,
        `$${sa*cost}`,[`$${sa}`,`$${l*w*h*cost}`,`$${sa*cost+cost}`]); },
  ])();
}
function u1eHard(){
  if(rand(0,1)===0){
    const l=rand(3,8),w=rand(2,5),h=rand(2,5),top=l*w,front=l*h,side=w*h;
    return mkB(
      `A box has top/bottom faces of ${top} cm² each, front/back faces of ${front} cm² each, and left/right faces of ${side} cm² each. What is its surface area?`,
      `Una caja tiene caras superior/inferior de ${top} cm² cada una, caras frontal/trasera de ${front} cm² cada una, y caras laterales de ${side} cm² cada una. ¿Cuál es su área de superficie?`,
      `${2*(top+front+side)} cm²`,nearWrongs(2*(top+front+side),3,8).map(v=>`${v} cm²`));
  }
  const l=rand(2,6),w=rand(2,5),h=rand(2,4),sa=2*(l*w+w*h+l*h);
  return mkB(
    `How many faces does a rectangular prism have, and what is the surface area of one with dimensions ${l}×${w}×${h} cm?`,
    `¿Cuántas caras tiene un prisma rectangular, y cuál es el área de superficie de uno con dimensiones ${l}×${w}×${h} cm?`,
    `6 faces; ${sa} cm²`,[`4 faces; ${sa} cm²`,`6 faces; ${l*w*h} cm³`,`8 faces; ${sa} cm²`]);
}

// ── u1f: Squares and Cubes ───────────────────────────────────
function u1fEasy(){
  if(rand(0,1)===0){
    const s=rand(2,12);
    return mkB(
      `What is the area of a square with side length ${s} cm?`,
      `¿Cuál es el área de un cuadrado con lado de ${s} cm?`,
      `${s*s} cm²`,nearWrongs(s*s,3,5).map(v=>`${v} cm²`));
  }
  const s=rand(2,6);
  return mkB(
    `What is the volume of a cube with side length ${s} cm?`,
    `¿Cuál es el volumen de un cubo con lado de ${s} cm?`,
    `${s*s*s} cm³`,[`${6*s*s} cm²`,`${s*s} cm²`,`${s*s*s+s} cm³`]);
}
function u1fMedium(){
  if(rand(0,1)===0){
    const areas=[4,9,16,25,36,49,64,81,100],a=pick(areas),s=Math.sqrt(a);
    return mkB(
      `A square has area ${a} cm². What is its side length?`,
      `Un cuadrado tiene área ${a} cm². ¿Cuál es la longitud de su lado?`,
      `${s} cm`,nearWrongs(s,3,2).map(v=>`${v} cm`));
  }
  const vols=[8,27,64,125],v=pick(vols),s=Math.round(Math.cbrt(v));
  return mkB(
    `A cube has volume ${v} cm³. What is its side length?`,
    `Un cubo tiene volumen ${v} cm³. ¿Cuál es la longitud de su lado?`,
    `${s} cm`,nearWrongs(s,3,1).map(v=>`${v} cm`));
}

function u1fHard(){
  return pick([
    ()=>{ const s=rand(2,6),sa=6*s*s,vol=s*s*s;
      const [choices,choices_es]=shufParallel(
        [`Surface area, ${sa}`,`Volume, ${vol}`,'They are equal','Cannot tell'],
        [`Área de superficie, ${sa}`,`Volumen, ${vol}`,'Son iguales','No se puede saber']);
      const ans = sa>vol ? `Surface area, ${sa}` : sa<vol ? `Volume, ${vol}` : 'They are equal';
      return {en:`A cube has side ${s} cm. Comparing the numbers only, which is greater — its surface area in cm² or its volume in cm³?`,
        es:`Un cubo tiene lado de ${s} cm. Comparando solo los números, ¿cuál es mayor — su área de superficie en cm² o su volumen en cm³?`,
        answer:ans,choices,choices_es}; },
    ()=>{ const s=rand(2,6),vol=s*s*s,sa=6*s*s;
      return mkB(
        `A cube has volume ${vol} cm³. What is its surface area?`,
        `Un cubo tiene volumen ${vol} cm³. ¿Cuál es su área de superficie?`,
        `${sa} cm²`,[`${vol} cm²`,`${sa/6} cm²`,`${sa+s} cm²`]); },
    ()=>{ const s=rand(2,5),vol=s*s*s,vol2=(2*s)*(2*s)*(2*s);
      return mkB(
        `A cube with side ${s} cm has its side length doubled to ${2*s} cm. What is the new volume?`,
        `Un cubo con lado de ${s} cm duplica su lado a ${2*s} cm. ¿Cuál es el nuevo volumen?`,
        `${vol2} cm³`,[`${vol*2} cm³`,`${vol*4} cm³`,`${vol} cm³`]); },
    ()=>{ const s=rand(2,6),n=rand(2,5),vol=s*s*s*n;
      return mkB(
        `${n} identical cubes each have side ${s} cm. What is their total volume?`,
        `${n} cubos idénticos tienen cada uno lado de ${s} cm. ¿Cuál es su volumen total?`,
        `${vol} cm³`,[`${s*s*s} cm³`,`${6*s*s*n} cm²`,`${vol+n} cm³`]); },
  ])();
}

// ── u1z: Let's Put it to Work (u1 mix) ───────────────────────
function u1zEasy()  { return pick([u1aEasy,u1bEasy,u1cEasy,u1fEasy])(); }
function u1zMedium(){ return pick([u1aMedium,u1bMedium,u1cMedium,u1dMedium,u1eMedium])(); }
function u1zHard()  { return pick([u1aHard,u1bHard,u1cHard,u1dHard,u1eHard,u1fHard])(); }

// ── u2a: What Are Ratios? ────────────────────────────────────
function u2aEasy(){
  const pairs=pick([['cats','dogs','gatos','perros'],['red marbles','blue marbles','canicas rojas','canicas azules'],['apples','oranges','manzanas','naranjas'],['boys','girls','niños','niñas']]);
  const [a,b,aEs,bEs]=pairs;
  const na=rand(2,9),nb=rand(2,9);
  if(rand(0,1)===0){
    return {en:`There are ${na} ${a} and ${nb} ${b}. What is the ratio of ${a} to ${b}?`,
      es:`Hay ${na} ${aEs} y ${nb} ${bEs}. ¿Cuál es la razón de ${aEs} a ${bEs}?`,
      answer:`${na}:${nb}`,choices:shuf([`${na}:${nb}`,`${nb}:${na}`,`${na+nb}:1`,`${nb}:${na+nb}`])};
  }
  return {en:`A ratio is written as ${na} to ${nb}. Which notation is also correct?`,
    es:`Una razón se escribe como ${na} a ${nb}. ¿Cuál notación también es correcta?`,
    answer:`${na}:${nb}`,choices:shuf([`${na}:${nb}`,`${na}/${nb+1}`,`${nb}:${na}`,`${na+nb}:${nb}`])};
}
function u2aMedium(){
  const total=rand(8,20),partA=rand(2,total-2),partB=total-partA;
  if(rand(0,1)===0){
    return {en:`In a class of ${total} students, ${partA} play soccer and ${partB} do not. What is the ratio of soccer players to non-soccer players?`,
      es:`En una clase de ${total} estudiantes, ${partA} juegan fútbol y ${partB} no. ¿Cuál es la razón de jugadores a no jugadores?`,
      answer:`${partA}:${partB}`,choices:shuf([`${partA}:${partB}`,`${partB}:${partA}`,`${partA}:${total}`,`${total}:${partA}`])};
  }
  return {en:`A recipe uses ${partA} cups of flour and ${partB} cups of sugar. What is the ratio of flour to the total ingredients?`,
    es:`Una receta usa ${partA} tazas de harina y ${partB} tazas de azúcar. ¿Cuál es la razón de harina al total de ingredientes?`,
    answer:`${partA}:${total}`,choices:shuf([`${partA}:${total}`,`${partB}:${total}`,`${partA}:${partB}`,`${total}:${partA}`])};
}
function u2aHard(){
  const sets=pick([['red','blue','green','rojas','azules','verdes'],['small','medium','large','pequeñas','medianas','grandes'],['math','science','art','matemáticas','ciencias','arte']]);
  const [item1,item2,item3,es1,es2,es3]=sets;
  const a=rand(2,6),b=rand(2,6),c=rand(2,6);
  return {en:`A bag has ${a} ${item1}, ${b} ${item2}, and ${c} ${item3} tiles. What is the ratio of ${item1} tiles to ALL tiles?`,
    es:`Una bolsa tiene ${a} fichas ${es1}, ${b} ${es2}, y ${c} ${es3}. ¿Cuál es la razón de fichas ${es1} al TOTAL de fichas?`,
    answer:`${a}:${a+b+c}`,choices:shuf([`${a}:${a+b+c}`,`${a}:${b+c}`,`${b+c}:${a}`,`${a}:${b}`])};
}

// ── u2b: Equivalent Ratios ───────────────────────────────────
function u2bEasy(){
  const a=rand(1,5),b=rand(1,5),m=rand(2,5);
  if(rand(0,1)===0)
    return mkB(`The ratio ${a}:${b} is equivalent to ${a*m}:___`,
               `La razón ${a}:${b} es equivalente a ${a*m}:___`,
               String(b*m),nearWrongs(b*m,3,3));
  return {en:`Which ratio is equivalent to ${a}:${b}?`,
    es:`¿Cuál razón es equivalente a ${a}:${b}?`,
    answer:`${a*m}:${b*m}`,choices:shuf([`${a*m}:${b*m}`,`${a+m}:${b+m}`,`${a*m+1}:${b*m}`,`${a}:${b*m}`])};
}

function u2bMedium(){
  return pick([
    ()=>{ const a=rand(2,6),b=rand(2,6),m=rand(3,7);
      return mkB(`In a ratio table: ${a} → ${b}, so ${a*m} → ___`,
                 `En una tabla de razones: ${a} → ${b}, entonces ${a*m} → ___`,
                 String(b*m),nearWrongs(b*m,3,3)); },
    ()=>{ const a=rand(2,6),b=rand(2,6),m=rand(3,7);
      return mkB(`In a ratio table: ${a} → ${b}, so ___ → ${b*m}`,
                 `En una tabla de razones: ${a} → ${b}, entonces ___ → ${b*m}`,
                 String(a*m),nearWrongs(a*m,3,3)); },
    ()=>{ const a=rand(2,5),b=rand(2,5),m=rand(3,6);
      return mkB(`In a ratio table: ${a*m} → ${b*m}, so ${a} → ___`,
                 `En una tabla de razones: ${a*m} → ${b*m}, entonces ${a} → ___`,
                 String(b),nearWrongs(b,3,2)); },
    ()=>{ const a=rand(2,6),b=rand(2,6),m=rand(3,8);
      return mkB(`A ratio table goes from ${a} to ${a*m}. What was every value multiplied by?`,
                 `Una tabla de razones va de ${a} a ${a*m}. ¿Por cuánto se multiplicó cada valor?`,
                 String(m),nearWrongs(m,3,2)); },
  ])();
}

function u2bHard(){
  return pick([
    ()=>{ const a=rand(2,5),b=rand(2,5),m=rand(4,8);
      return {en:`Mia mixes ${a} cups of juice and ${b} cups of water. She wants a larger batch with ${a*m} cups of juice. How many cups of water should she use?`,
        es:`Mia mezcla ${a} tazas de jugo y ${b} de agua. Quiere una mezcla más grande con ${a*m} tazas de jugo. ¿Cuántas tazas de agua debe usar?`,
        answer:`${b*m} cups`,choices:shuf(uniq4([`${b*m} cups`,`${b*m+b} cups`,`${b+m} cups`,`${b*m-b} cups`]))}; },
    ()=>{ const a=rand(2,5),b=rand(2,5),m=rand(3,7);
      return {en:`A recipe uses ${a} cups of flour for every ${b} eggs. If a baker uses ${b*m} eggs, how much flour is needed?`,
        es:`Una receta usa ${a} tazas de harina por cada ${b} huevos. Si un panadero usa ${b*m} huevos, ¿cuánta harina se necesita?`,
        answer:`${a*m} cups`,choices:shuf(uniq4([`${a*m} cups`,`${a+m} cups`,`${a*m+a} cups`,`${b*m} cups`]))}; },
    ()=>{ const a=rand(2,6),b=rand(2,6),m=rand(3,6);
      return {en:`Paint is mixed ${a*m} parts blue to ${b*m} parts white. What is this ratio in its simplest form?`,
        es:`La pintura se mezcla ${a*m} partes azul por ${b*m} partes blanco. ¿Cuál es esta razón en su forma más simple?`,
        answer:`${a/gcd(a,b)}:${b/gcd(a,b)}`,
        choices:shuf(uniq4([`${a/gcd(a,b)}:${b/gcd(a,b)}`,`${a*m}:${b*m}`,`${b/gcd(a,b)}:${a/gcd(a,b)}`,`${a}:${b*m}`]))}; },
    ()=>{ const a=rand(2,5),b=rand(2,5),m=rand(4,8);
      return {en:`A scaled-up mix uses ${a*m} cups of syrup and ${b*m} cups of soda. The original recipe used ${a} cups of syrup. How much soda did it use?`,
        es:`Una mezcla ampliada usa ${a*m} tazas de jarabe y ${b*m} tazas de refresco. La receta original usaba ${a} tazas de jarabe. ¿Cuánto refresco usaba?`,
        answer:`${b} cups`,choices:shuf(uniq4([`${b} cups`,`${b*m} cups`,`${b+1} cups`,`${a} cups`]))}; },
  ])();
}

// ── u2c: Representing Equivalent Ratios ──────────────────────
function u2cEasy(){
  const a=rand(1,4),b=rand(1,4);
  const table=[1,2,3,4].map(m=>({x:a*m,y:b*m}));
  const miss=pick([1,2,3]);
  return mkB(`Ratio table: ${table.map((r,i)=>i===miss?`${r.x}:?`:`${r.x}:${r.y}`).join(' | ')}. What is the missing value?`,
             `Tabla de razones: ${table.map((r,i)=>i===miss?`${r.x}:?`:`${r.x}:${r.y}`).join(' | ')}. ¿Cuál es el valor que falta?`,
             String(table[miss].y),nearWrongs(table[miss].y,3,2));
}

function u2cMedium(){
  return pick([
    ()=>{ const rate=rand(2,8),n1=rand(1,4),n2=n1+rand(1,3);
      return {en:`A double number line shows: 0—${n1}—${n2}— on top and 0—${n1*rate}—?— on bottom. What is the missing value?`,
        es:`Una recta numérica doble muestra: 0—${n1}—${n2}— arriba y 0—${n1*rate}—?— abajo. ¿Cuál es el valor que falta?`,
        answer:String(n2*rate),choices:shuf(uniq4([String(n2*rate),String(n2*rate+rate),String(n2*rate-rate),String(n1*rate+n2)]))}; },
    ()=>{ const per=rand(2,7),boxes=rand(3,8),total=per*boxes;
      return {en:`A tape diagram shows ${boxes} equal boxes making a total of ${total}. What does one box represent?`,
        es:`Un diagrama de barras muestra ${boxes} cajas iguales que suman ${total}. ¿Qué representa una caja?`,
        answer:String(per),choices:shuf(uniq4([String(per),String(total),String(per+1),String(boxes)]))}; },
    ()=>{ const a=rand(2,5),b=rand(2,6),m=rand(2,5);
      return mkB(`A graph of a ratio passes through (${a}, ${b}). Which other point is on the same line?`,
                 `Una gráfica de una razón pasa por (${a}, ${b}). ¿Qué otro punto está en la misma recta?`,
                 `(${a*m}, ${b*m})`,[`(${a+m}, ${b+m})`,`(${b*m}, ${a*m})`,`(${a*m}, ${b})`]); },
    ()=>{ const a=rand(2,5),b=rand(2,5),m1=rand(2,4),m2=m1+rand(1,3);
      return mkB(`Ratio table: ${a}:${b} | ${a*m1}:? | ${a*m2}:${b*m2}. What is the missing value?`,
                 `Tabla de razones: ${a}:${b} | ${a*m1}:? | ${a*m2}:${b*m2}. ¿Cuál es el valor que falta?`,
                 String(b*m1),nearWrongs(b*m1,3,3)); },
  ])();
}

function u2cHard(){
  return pick([
    ()=>{ const a=rand(2,5),b=rand(2,5),m=rand(3,6);
      const partial=[1,m,m+2].map(k=>({x:a*k,y:b*k}));
      return mkB(`Ratio table: ${partial[0].x}:${partial[0].y} | ${partial[1].x}:? | ${partial[2].x}:${partial[2].y}. Find the missing value.`,
                 `Tabla de razones: ${partial[0].x}:${partial[0].y} | ${partial[1].x}:? | ${partial[2].x}:${partial[2].y}. Halla el valor que falta.`,
                 String(partial[1].y),nearWrongs(partial[1].y,3,3)); },
    ()=>{ const a=rand(2,5),b=rand(2,5),m=rand(3,6);
      return mkB(`Ratio table: ${a}:${b} | ?:${b*m} | ${a*(m+2)}:${b*(m+2)}. Find the missing value.`,
                 `Tabla de razones: ${a}:${b} | ?:${b*m} | ${a*(m+2)}:${b*(m+2)}. Halla el valor que falta.`,
                 String(a*m),nearWrongs(a*m,3,3)); },
    ()=>{ const a=rand(2,6),b=rand(2,6),m=rand(3,7),bad=b*m+rand(1,3);
      const [choices,choices_es]=shufParallel(
        ['Yes — they are equivalent','No — they are not equivalent','Only if doubled','Cannot tell'],
        ['Sí — son equivalentes','No — no son equivalentes','Solo si se duplican','No se puede saber']);
      return {en:`Is ${a}:${b} equivalent to ${a*m}:${bad}?`,
        es:`¿Es ${a}:${b} equivalente a ${a*m}:${bad}?`,
        answer:'No — they are not equivalent',choices,choices_es}; },
    ()=>{ const a=rand(2,5),b=rand(2,5),m=rand(4,9);
      return mkB(`A ratio table has ${a}:${b} in the first row and ${b*m} in the second column of another row. What is the first value of that row?`,
                 `Una tabla de razones tiene ${a}:${b} en la primera fila y ${b*m} en la segunda columna de otra fila. ¿Cuál es el primer valor de esa fila?`,
                 String(a*m),nearWrongs(a*m,3,3)); },
  ])();
}

// ── u2d: Solving Ratio & Rate Problems ───────────────────────
function u2dEasy(){
  const rate=rand(2,8),qty=rand(2,6);
  const [item,itemEs,itemSingEs]=pick([['pencils','lápices','lápiz'],['stickers','calcomanías','calcomanía'],['cookies','galletas','galleta'],['stamps','estampillas','estampilla']]);
  return mkB(`${qty} ${item} cost $${qty*rate}. How much does 1 ${item.slice(0,-1)} cost?`,
             `${qty} ${itemEs} cuestan $${qty*rate}. ¿Cuánto cuesta 1 ${itemSingEs}?`,
             `$${rate}`,nearWrongs(rate,3,2).map(v=>`$${v}`));
}
function u2dMedium(){
  const speed=rand(30,70),hours=rand(2,5);
  if(rand(0,1)===0)
    return mkB(`A car travels at ${speed} miles per hour. How far does it travel in ${hours} hours?`,
               `Un auto viaja a ${speed} millas por hora. ¿Cuántas millas recorre en ${hours} horas?`,
               `${speed*hours} miles`,nearWrongs(speed*hours,3,15).map(v=>`${v} miles`));
  const rate=rand(2,8),qty1=rand(2,5),qty2=rand(2,5)+qty1;
  return mkB(`If ${qty1} notebooks cost $${qty1*rate}, how much do ${qty2} notebooks cost?`,
             `Si ${qty1} cuadernos cuestan $${qty1*rate}, ¿cuánto cuestan ${qty2} cuadernos?`,
             `$${qty2*rate}`,[`$${qty1*rate+rate}`,`$${qty2*rate+rate}`,`$${qty2+rate}`]);
}

function u2dHard(){
  return pick([
    ()=>{ const r1=rand(1,4),r2=rand(1,4),mult=rand(3,6),total=(r1+r2)*mult;
      return mkB(`Juice to water ratio is ${r1}:${r2}. There are ${total} cups total. How many cups of juice?`,
                 `La razón de jugo a agua es ${r1}:${r2}. Hay ${total} tazas en total. ¿Cuántas son de jugo?`,
                 String(r1*mult),nearWrongs(r1*mult,3,3)); },
    ()=>{ const r1=rand(1,4),r2=rand(1,4),mult=rand(3,6),total=(r1+r2)*mult;
      return mkB(`Sand to cement ratio is ${r1}:${r2}. A mix uses ${total} buckets in all. How many buckets of cement?`,
                 `La razón de arena a cemento es ${r1}:${r2}. Una mezcla usa ${total} cubetas en total. ¿Cuántas cubetas de cemento?`,
                 String(r2*mult),nearWrongs(r2*mult,3,3)); },
    ()=>{ const r1=rand(2,5),r2=rand(1,r1-1),mult=rand(3,6);
      return mkB(`Red to blue marbles is ${r1}:${r2}. There are ${r1*mult} red marbles. How many more red than blue?`,
                 `La razón de canicas rojas a azules es ${r1}:${r2}. Hay ${r1*mult} canicas rojas. ¿Cuántas rojas más que azules?`,
                 String((r1-r2)*mult),nearWrongs((r1-r2)*mult,3,3)); },
    ()=>{ const speed=rand(20,60),d=speed*rand(2,5);
      return mkB(`A train travels ${d} km at ${speed} km per hour. How many hours does the journey take?`,
                 `Un tren recorre ${d} km a ${speed} km por hora. ¿Cuántas horas dura el viaje?`,
                 `${d/speed} hours`,nearWrongs(d/speed,3,2).map(v=>`${v} hours`)); },
  ])();
}

// ── u2e: Part-Part-Whole Ratios ──────────────────────────────

function u2eEasy(){
  return pick([
    ()=>{ const p=rand(2,7),w=rand(p+2,p+8);
      return {en:`The ratio of shaded to total squares is ${p}:${w}. How many squares are NOT shaded?`,
        es:`La razón de cuadrados sombreados al total es ${p}:${w}. ¿Cuántos cuadrados NO están sombreados?`,
        answer:String(w-p),choices:shuf(uniq4([String(w-p),String(p),String(w),String(w-p+1)]))}; },
    ()=>{ const a=rand(2,6),b=rand(2,6);
      return {en:`A box has ${a} red pens and ${b} blue pens. What is the ratio of red pens to the total?`,
        es:`Una caja tiene ${a} plumas rojas y ${b} azules. ¿Cuál es la razón de plumas rojas al total?`,
        answer:`${a}:${a+b}`,choices:shuf(uniq4([`${a}:${a+b}`,`${a}:${b}`,`${b}:${a+b}`,`${a+b}:${a}`]))}; },
    ()=>{ const a=rand(2,6),b=rand(2,6);
      return {en:`In a group the ratio of boys to the whole group is ${a}:${a+b}. What is the ratio of boys to girls?`,
        es:`En un grupo la razón de niños al grupo entero es ${a}:${a+b}. ¿Cuál es la razón de niños a niñas?`,
        answer:`${a}:${b}`,choices:shuf(uniq4([`${a}:${b}`,`${a}:${a+b}`,`${b}:${a}`,`${a+b}:${b}`]))}; },
    ()=>{ const part=rand(2,6),mult=rand(2,5),whole=part*mult;
      return mkB(`${part} out of every ${whole} students walk to school. In a class of ${whole*2}, how many walk?`,
                 `${part} de cada ${whole} estudiantes caminan a la escuela. En una clase de ${whole*2}, ¿cuántos caminan?`,
                 String(part*2),nearWrongs(part*2,3,3)); },
  ])();
}

function u2eMedium(){
  return pick([
    ()=>{ const r1=rand(2,5),r2=rand(2,5),k=rand(2,4),total=(r1+r2)*k;
      return mkB(`The ratio of cats to dogs in a shelter is ${r1}:${r2}. There are ${total} animals total. How many are cats?`,
                 `La razón de gatos a perros en un refugio es ${r1}:${r2}. Hay ${total} animales en total. ¿Cuántos son gatos?`,
                 String(r1*k),nearWrongs(r1*k,3,3)); },
    ()=>{ const r1=rand(2,5),r2=rand(2,5),k=rand(2,4),total=(r1+r2)*k;
      return mkB(`The ratio of apples to pears in a crate is ${r1}:${r2}. There are ${total} pieces of fruit. How many are pears?`,
                 `La razón de manzanas a peras en una caja es ${r1}:${r2}. Hay ${total} frutas. ¿Cuántas son peras?`,
                 String(r2*k),nearWrongs(r2*k,3,3)); },
    ()=>{ const r1=rand(3,6),r2=rand(1,r1-1),k=rand(2,4),total=(r1+r2)*k;
      return mkB(`Adults to children at a picnic is ${r1}:${r2}, with ${total} people in all. How many more adults than children?`,
                 `La razón de adultos a niños en un picnic es ${r1}:${r2}, con ${total} personas en total. ¿Cuántos adultos más que niños?`,
                 String((r1-r2)*k),nearWrongs((r1-r2)*k,3,3)); },
    ()=>{ const r1=rand(2,5),r2=rand(2,5),k=rand(2,5);
      return mkB(`A team has ${r1*k} wins and ${r2*k} losses. What is the ratio of wins to losses in simplest form?`,
                 `Un equipo tiene ${r1*k} victorias y ${r2*k} derrotas. ¿Cuál es la razón de victorias a derrotas en su forma más simple?`,
                 `${r1/gcd(r1,r2)}:${r2/gcd(r1,r2)}`,
                 [`${r1*k}:${r2*k}`,`${r2/gcd(r1,r2)}:${r1/gcd(r1,r2)}`,`${r1}:${r2*k}`]); },
  ])();
}

function u2eHard(){
  return pick([
    ()=>{ const a=rand(2,4),b=rand(2,4),c=rand(2,4),k=rand(2,3),total=(a+b+c)*k;
      return mkB(`A bag has coins in a ratio pennies:nickels:dimes = ${a}:${b}:${c}. There are ${total} coins. How many are nickels?`,
                 `Una bolsa tiene monedas en razón centavos:níqueles:dimes = ${a}:${b}:${c}. Hay ${total} monedas. ¿Cuántos son níqueles?`,
                 String(b*k),nearWrongs(b*k,3,3)); },
    ()=>{ const a=rand(2,4),b=rand(2,4),c=rand(2,4),k=rand(2,3),total=(a+b+c)*k;
      return mkB(`Beads are strung red:green:blue = ${a}:${b}:${c}. There are ${total} beads. How many are red?`,
                 `Las cuentas están ensartadas rojo:verde:azul = ${a}:${b}:${c}. Hay ${total} cuentas. ¿Cuántas son rojas?`,
                 String(a*k),nearWrongs(a*k,3,3)); },
    ()=>{ const a=rand(2,4),b=rand(2,4),c=rand(2,4),k=rand(2,3),total=(a+b+c)*k;
      return mkB(`A recipe mixes oats:nuts:raisins = ${a}:${b}:${c}, making ${total} cups. How many cups are oats and nuts together?`,
                 `Una receta mezcla avena:nueces:pasas = ${a}:${b}:${c}, haciendo ${total} tazas. ¿Cuántas tazas son de avena y nueces juntas?`,
                 String((a+b)*k),nearWrongs((a+b)*k,3,4)); },
    ()=>{ const a=rand(2,5),b=rand(2,5),k=rand(3,6),known=b*k;
      return mkB(`The ratio of pens to pencils is ${a}:${b}. There are ${known} pencils. How many items are there altogether?`,
                 `La razón de plumas a lápices es ${a}:${b}. Hay ${known} lápices. ¿Cuántos artículos hay en total?`,
                 String((a+b)*k),nearWrongs((a+b)*k,3,4)); },
  ])();
}

// ── u2z: Let's Put it to Work (u2 mix) ───────────────────────
function u2zEasy()  { return pick([u2aEasy,u2bEasy,u2cEasy])(); }
function u2zMedium(){ return pick([u2bMedium,u2cMedium,u2dMedium,u2eMedium])(); }
function u2zHard()  { return pick([u2bHard,u2dHard,u2eHard])(); }

// ── u3a: The Burj Khalifa (unit rates in context) ────────────
function u3aEasy(){
  const contexts=[
    {en:'A car travels 240 miles in 4 hours. What is the unit rate (speed)?',
     es:'Un auto recorre 240 millas en 4 horas. ¿Cuál es la tasa unitaria (velocidad)?',
     a:'60 miles/hour',w:['50 miles/hour','64 miles/hour','56 miles/hour']},
    {en:'A factory produces 350 toys in 7 days. What is the unit rate?',
     es:'Una fábrica produce 350 juguetes en 7 días. ¿Cuál es la tasa unitaria?',
     a:'50 toys/day',w:['45 toys/day','55 toys/day','350 toys/week']},
    {en:'A faucet drips 120 drops in 6 minutes. How many drops per minute?',
     es:'Un grifo gotea 120 gotas en 6 minutos. ¿Cuántas gotas por minuto?',
     a:'20 drops/min',w:['18 drops/min','22 drops/min','24 drops/min']},
  ];
  const {en,es,a,w}=pick(contexts);
  return {en,es,answer:a,choices:shuf([a,...w])};
}
function u3aMedium(){
  const rate=rand(30,80),hours=rand(2,6);
  if(rand(0,1)===0)
    return mkB(`A cyclist rides at a unit rate of ${rate} km/hour. How far does she travel in ${hours} hours?`,
               `Un ciclista pedalea a una tasa unitaria de ${rate} km/hora. ¿Cuántos km recorre en ${hours} horas?`,
               `${rate*hours} km`,nearWrongs(rate*hours,3,15).map(v=>`${v} km`));
  const cost=rand(2,6),qty=rand(3,8);
  return mkB(`One item costs $${cost}. How much do ${qty} items cost at the same unit rate?`,
             `Un artículo cuesta $${cost}. ¿Cuánto cuestan ${qty} artículos a la misma tasa unitaria?`,
             `$${cost*qty}`,nearWrongs(cost*qty,3,5).map(v=>`$${v}`));
}
function u3aHard(){
  const cases=[
    {en:'Store A sells 5 pens for $3. Store B sells 8 pens for $4. Which store has the lower unit price?',
     es:'La tienda A vende 5 bolígrafos por $3. La tienda B vende 8 por $4. ¿Cuál tienda tiene el precio unitario más bajo?',
     a:'Store B ($0.50 each)',aEs:'Tienda B ($0.50 c/u)',
     w:['Store A ($0.60 each)','They are the same','Cannot tell'],
     wEs:['Tienda A ($0.60 c/u)','Son iguales','No se puede saber']},
    {en:'Car A travels 300 miles on 10 gallons. Car B travels 280 miles on 8 gallons. Which has better fuel efficiency?',
     es:'El auto A recorre 300 millas con 10 galones. El auto B recorre 280 millas con 8 galones. ¿Cuál tiene mejor eficiencia de combustible?',
     a:'Car B (35 mpg)',aEs:'Auto B (35 mpg)',
     w:['Car A (30 mpg)','They are equal','Cannot tell without more info'],
     wEs:['Auto A (30 mpg)','Son iguales','No se puede saber sin más información']},
  ];
  const {en,es,a,aEs,w,wEs}=pick(cases);
  const [choices,choices_es]=shufParallel([a,...w],[aEs,...wEs]);
  return {en,es,answer:a,choices,choices_es};
}

// ── u3b: Unit Conversion ─────────────────────────────────────
function u3bEasy(){
  const conversions=[
    {en:'1 foot = 12 inches. How many inches are in 5 feet?',es:'1 pie = 12 pulgadas. ¿Cuántas pulgadas hay en 5 pies?',a:'60 inches',w:['50 inches','17 inches','55 inches']},
    {en:'1 pound = 16 ounces. How many ounces are in 3 pounds?',es:'1 libra = 16 onzas. ¿Cuántas onzas hay en 3 libras?',a:'48 ounces',w:['45 ounces','19 ounces','42 ounces']},
    {en:'1 yard = 3 feet. How many feet are in 8 yards?',es:'1 yarda = 3 pies. ¿Cuántos pies hay en 8 yardas?',a:'24 feet',w:['21 feet','11 feet','27 feet']},
    {en:'1 hour = 60 minutes. How many minutes are in 4 hours?',es:'1 hora = 60 minutos. ¿Cuántos minutos hay en 4 horas?',a:'240 minutes',w:['220 minutes','64 minutes','180 minutes']},
  ];
  const {en,es,a,w}=pick(conversions);
  return {en,es,answer:a,choices:shuf([a,...w])};
}
function u3bMedium(){
  if(rand(0,1)===0){
    const feet=rand(2,8),inches=feet*12;
    return mkB(`A rope is ${feet} feet long. How many inches is that? (1 foot = 12 inches)`,
               `Una cuerda mide ${feet} pies de largo. ¿Cuántas pulgadas son? (1 pie = 12 pulgadas)`,
               `${inches} inches`,nearWrongs(inches,3,8).map(v=>`${v} inches`));
  }
  const lbs=rand(2,6),oz=lbs*16;
  return mkB(`A package weighs ${lbs} pounds. A shipping label requires the weight in ounces. (1 lb = 16 oz) What should the label say?`,
             `Un paquete pesa ${lbs} libras. Una etiqueta de envío requiere el peso en onzas. (1 lb = 16 oz) ¿Qué debe decir la etiqueta?`,
             `${oz} oz`,nearWrongs(oz,3,8).map(v=>`${v} oz`));
}
function u3bHard(){
  const cases=[
    {en:'A recipe needs 2.5 cups of milk. How many fluid ounces is that? (1 cup = 8 fl oz)',es:'Una receta necesita 2.5 tazas de leche. ¿Cuántas onzas fluidas son? (1 taza = 8 fl oz)',a:'20 fl oz',w:['16 fl oz','10 fl oz','24 fl oz']},
    {en:'A swimming pool holds 75,000 liters. Convert to kiloliters. (1 kL = 1,000 L)',es:'Una piscina contiene 75,000 litros. Convierte a kilolitros. (1 kL = 1,000 L)',a:'75 kL',w:['750 kL','7.5 kL','7,500 kL']},
    {en:'A car travels 90 km/hr. How fast is that in meters per second? (1 km = 1,000 m)',es:'Un auto viaja a 90 km/h. ¿A cuántos metros por segundo equivale? (1 km = 1,000 m)',a:'25 m/s',w:['90 m/s','9 m/s','250 m/s']},
  ];
  const {en,es,a,w}=pick(cases);
  return {en,es,answer:a,choices:shuf([a,...w])};
}

// ── u3c: Rates ───────────────────────────────────────────────
function u3cEasy(){
  const rate=rand(3,10),qty=rand(2,6);
  const [item,unit,itemEs,unitEs]=pick([['miles','hour','millas','hora'],['pages','minute','páginas','minuto'],['points','game','puntos','juego'],['words','minute','palabras','minuto']]);
  return mkB(`${qty} ${unit}s = ${rate*qty} ${item}. What is the rate per ${unit}?`,
             `${qty} ${unitEs}s = ${rate*qty} ${itemEs}. ¿Cuál es la tasa por ${unitEs}?`,
             `${rate} ${item}/${unit}`,nearWrongs(rate,3,3).map(v=>`${v} ${item}/${unit}`));
}
function u3cMedium(){
  if(rand(0,1)===0){
    const rate=rand(25,55),qty=rand(2,5);
    return mkB(`A runner burns ${rate*qty} calories in ${qty} hours. What is the rate in calories per hour?`,
               `Un corredor quema ${rate*qty} calorías en ${qty} horas. ¿Cuál es la tasa en calorías por hora?`,
               `${rate} cal/hr`,nearWrongs(rate,3,5).map(v=>`${v} cal/hr`));
  }
  return u3cEasy();
}
function u3cHard(){
  const cases=[
    {en:'Printer A prints 40 pages in 5 minutes. Printer B prints 54 pages in 6 minutes. Which is faster?',
     es:'La impresora A imprime 40 páginas en 5 minutos. La B imprime 54 páginas en 6 minutos. ¿Cuál es más rápida?',
     a:'Printer B (9 pages/min)',aEs:'Impresora B (9 págs/min)',
     w:['Printer A (8 pages/min)','They are equal','Cannot tell'],
     wEs:['Impresora A (8 págs/min)','Son iguales','No se puede saber']},
    {en:'Runner A finishes 400 m in 50 seconds. Runner B finishes 600 m in 80 seconds. Who is faster?',
     es:'El corredor A termina 400 m en 50 segundos. El B termina 600 m en 80 segundos. ¿Quién es más rápido?',
     a:'Runner A (8 m/s)',aEs:'Corredor A (8 m/s)',
     w:['Runner B (7.5 m/s)','They are equal','Cannot determine'],
     wEs:['Corredor B (7.5 m/s)','Son iguales','No se puede determinar']},
  ];
  const {en,es,a,aEs,w,wEs}=pick(cases);
  const [choices,choices_es]=shufParallel([a,...w],[aEs,...wEs]);
  return {en,es,answer:a,choices,choices_es};
}

// ── u3d: Percentages ─────────────────────────────────────────

function u3dEasy(){
  return pick([
    ()=>{ const p=pick([10,20,25,50]),base=rand(2,10)*10;
      return mkB(`What is ${p}% of ${base}?`,`¿Cuánto es el ${p}% de ${base}?`,
                 String(p/100*base),[String(base+p),String(p/100*base+5),String(p/100*base*2)]); },
    ()=>{ const p=pick([10,25,50]),base=rand(2,10)*4;
      const frac={10:'1/10',25:'1/4',50:'1/2'}[p];
      const [choices,choices_es]=shufParallel(
        [frac,'1/3','2/3','1/5'],[frac,'1/3','2/3','1/5']);
      return {en:`${p}% is the same as which fraction?`,es:`${p}% es igual a qué fracción?`,
        answer:frac,choices,choices_es}; },
    ()=>{ const p=pick([10,20,50]),base=rand(2,9)*10,part=p/100*base;
      return mkB(`${part} out of ${base} students walk to school. What percent is that?`,
                 `${part} de ${base} estudiantes caminan a la escuela. ¿Qué porcentaje es?`,
                 `${p}%`,[`${p*2}%`,`${p+5}%`,`${part}%`]); },
    ()=>{ const base=rand(2,10)*10;
      return mkB(`What is 100% of ${base}?`,`¿Cuánto es el 100% de ${base}?`,
                 String(base),[String(base*2),String(base/2),'100']); },
  ])();
}
function u3dMedium(){
  if(rand(0,1)===0){
    const p=pick([10,20,25,50]),base=rand(2,10)*10,part=p/100*base;
    return {en:`${part} is what percent of ${base}?`,es:`${part} es qué porcentaje de ${base}?`,
      answer:`${p}%`,choices:shuf([`${p}%`,`${p+10}%`,`${p>10?p-10:p+20}%`,`${p*2>100?p/2:p*2}%`])};
  }
  const p=pick([25,75]),base=rand(2,8)*4;
  return mkB(`What is ${p}% of ${base}?`,`¿Cuánto es el ${p}% de ${base}?`,
             String(p/100*base),[String(base-p/10),String(Math.round(p/100*base)+2),String(p/100*base+p/10)]);
}
function u3dHard(){
  return pick([
    ()=>{ const p=pick([10,20,25,50]),whole=rand(2,10)*10,part=p/100*whole;
      return mkB(`${part} is ${p}% of what number?`,`${part} es el ${p}% de qué número?`,
                 String(whole),nearWrongs(whole,3,5)); },
    ()=>{ const p=pick([10,20,25,50,75]),whole=rand(2,10)*4,part=p/100*whole;
      if(!Number.isInteger(part)) return u3dEasy();
      return mkB(`What percent of ${whole} is ${part}?`,`¿Qué porcentaje de ${whole} es ${part}?`,
                 `${p}%`,[`${p+10}%`,`${p-5}%`,`${Math.round(part)}%`]); },
    ()=>{ const p=pick([10,20,25,50]),base=rand(2,10)*20,part=p/100*base,total=base+part;
      return mkB(`A $${base} jacket goes up by ${p}%. What is the new price?`,
                 `Una chaqueta de $${base} sube un ${p}%. ¿Cuál es el nuevo precio?`,
                 `$${total}`,[`$${base}`,`$${part}`,`$${base-part}`]); },
    ()=>{ const p=pick([10,20,25,50]),base=rand(2,10)*20,part=p/100*base;
      return mkB(`A $${base} game is discounted by ${p}%. What do you pay?`,
                 `Un juego de $${base} tiene un descuento del ${p}%. ¿Cuánto pagas?`,
                 `$${base-part}`,[`$${part}`,`$${base+part}`,`$${base}`]); },
  ])();
}

// ── u3z: Let's Put it to Work (u3 mix) ───────────────────────
function u3zEasy()  { return pick([u3aEasy,u3bEasy,u3cEasy,u3dEasy])(); }
function u3zMedium(){ return pick([u3aMedium,u3bMedium,u3cMedium,u3dMedium])(); }
function u3zHard()  { return pick([u3aHard,u3bHard,u3cHard,u3dHard])(); }

// ── u4a: Making Sense of Division ────────────────────────────

function u4aEasy(){
  const namesEs=['','','mitades','tercios','cuartos','quintos','sextos'];
  return pick([
    ()=>{ const whole=rand(2,6),frac=pick([2,3,4]);
      return mkB(`How many 1/${frac}s fit into ${whole}?`,`¿Cuántas ${namesEs[frac]} caben en ${whole}?`,
                 String(whole*frac),nearWrongs(whole*frac,3,3)); },
    ()=>{ const frac=pick([2,3,4,5]),whole=rand(2,5);
      return mkB(`A pizza is cut into ${frac}ths. How many slices are in ${whole} pizzas?`,
                 `Una pizza se corta en ${namesEs[frac]}. ¿Cuántas rebanadas hay en ${whole} pizzas?`,
                 String(whole*frac),nearWrongs(whole*frac,3,3)); },
    ()=>{ const frac=pick([2,3,4]),whole=rand(2,6);
      return mkB(`${whole} ÷ 1/${frac} means "how many 1/${frac}s are in ${whole}". What is it?`,
                 `${whole} ÷ 1/${frac} significa "cuántos 1/${frac} hay en ${whole}". ¿Cuánto es?`,
                 String(whole*frac),[fstr(...red(whole,frac)),String(whole+frac),String(whole*frac+frac)]); },
    ()=>{ const frac=pick([2,3,4]),count=rand(2,6)*frac;
      return mkB(`${count} pieces are each 1/${frac} of a whole. How many wholes is that?`,
                 `${count} piezas son cada una 1/${frac} de un entero. ¿Cuántos enteros son?`,
                 String(count/frac),nearWrongs(count/frac,3,2)); },
  ])();
}
function u4aMedium(){
  const cases=[
    {en:'You have 3 cups of rice. Each serving is 1/2 cup. How many servings can you make?',
     es:'Tienes 3 tazas de arroz. Cada porción es 1/2 taza. ¿Cuántas porciones puedes hacer?',a:'6',w:['1.5','3.5','5']},
    {en:'A ribbon is 4 meters long. You cut it into 1/3-meter pieces. How many pieces do you get?',
     es:'Un listón mide 4 metros de largo. Lo cortas en trozos de 1/3 de metro. ¿Cuántos trozos obtienes?',a:'12',w:['4/3','3','8']},
    {en:'A recipe needs 1/4 cup of oil. You have 2 cups. How many recipes can you make?',
     es:'Una receta necesita 1/4 de taza de aceite. Tienes 2 tazas. ¿Cuántas recetas puedes hacer?',a:'8',w:['2','6','4']},
  ];
  const {en,es,a,w}=pick(cases);
  return {en,es,answer:a,choices:shuf([a,...w])};
}
function u4aHard(){
  const contexts=[
    {en:'Which expression represents: "How many 2/3-cup servings are in 4 cups?"',
     es:'¿Cuál expresión representa: "¿Cuántas porciones de 2/3 de taza hay en 4 tazas?"',
     a:'4 ÷ 2/3',w:['2/3 ÷ 4','4 × 2/3','4 − 2/3']},
    {en:'A 3/4-mile trail is divided into equal sections of 1/4 mile each. Which expression gives the number of sections?',
     es:'Un sendero de 3/4 de milla se divide en secciones iguales de 1/4 de milla. ¿Cuál expresión da el número de secciones?',
     a:'3/4 ÷ 1/4',w:['1/4 ÷ 3/4','3/4 × 1/4','3 ÷ 4']},
  ];
  const {en,es,a,w}=pick(contexts);
  return {en,es,answer:a,choices:shuf([a,...w])};
}

// ── u4b: Meanings of Fraction Division ───────────────────────

function u4bEasy(){
  return pick([
    ()=>{ const d=pick([2,3,4,5]),n=rand(2,5);
      return mkB(`How many 1/${d}-cup servings are in ${n} cups?`,
                 `¿Cuántas porciones de 1/${d} de taza hay en ${n} tazas?`,
                 String(n*d),nearWrongs(n*d,3,3)); },
    ()=>{ const d=pick([2,3,4]),n=rand(2,5);
      return mkB(`A board is ${n} feet long. How many 1/${d}-foot pieces can be cut from it?`,
                 `Una tabla mide ${n} pies. ¿Cuántos trozos de 1/${d} de pie se pueden cortar?`,
                 String(n*d),nearWrongs(n*d,3,3)); },
    ()=>{ const d=pick([2,3,4]),n=rand(2,5);
      const [choices,choices_es]=shufParallel(
        [`${n} ÷ 1/${d}`,`1/${d} ÷ ${n}`,`${n} × 1/${d}`,`${n} − 1/${d}`],
        [`${n} ÷ 1/${d}`,`1/${d} ÷ ${n}`,`${n} × 1/${d}`,`${n} − 1/${d}`]);
      return {en:`Which expression answers "how many 1/${d}s are in ${n}"?`,
        es:`¿Qué expresión responde "cuántos 1/${d} hay en ${n}"?`,
        answer:`${n} ÷ 1/${d}`,choices,choices_es}; },
    ()=>{ const d=pick([2,3,4]),n=rand(2,5),total=n*d;
      return mkB(`${total} scoops each hold 1/${d} of a litre. How many litres in total?`,
                 `${total} cucharadas contienen cada una 1/${d} de litro. ¿Cuántos litros en total?`,
                 String(n),nearWrongs(n,3,2)); },
  ])();
}

function u4bMedium(){
  return pick([
    ()=>{ const b=pick([2,3,4,5]),a=rand(1,b-1),k=rand(2,5),n=a*k;
      const ans=n*b/a;
      return mkB(`How many ${a}/${b}-cup servings are in ${n} cups?`,
                 `¿Cuántas porciones de ${a}/${b} de taza hay en ${n} tazas?`,
                 String(ans),nearWrongs(ans,3,3)); },
    ()=>{ const b=pick([2,3,4]),a=rand(1,b-1),k=rand(2,5),n=a*k;
      return mkB(`A ${n}-metre ribbon is cut into ${a}/${b}-metre pieces. How many pieces?`,
                 `Un listón de ${n} metros se corta en trozos de ${a}/${b} de metro. ¿Cuántos trozos?`,
                 String(n*b/a),nearWrongs(n*b/a,3,3)); },
    ()=>{ const b=pick([2,3,4]),a=rand(1,b-1),pieces=rand(3,8);
      const [rn,rd]=red(a*pieces,b);
      return mkB(`Each piece is ${a}/${b} of a metre. How long are ${pieces} pieces together?`,
                 `Cada trozo mide ${a}/${b} de metro. ¿Cuánto miden ${pieces} trozos juntos?`,
                 `${fstr(rn,rd)} m`,[`${fstr(...red(a,b*pieces))} m`,`${fstr(...red(a+pieces,b))} m`,`${pieces} m`]); },
    ()=>{ const b=pick([2,3,4,6]),a=rand(1,b-1),k=rand(2,4),n=a*k;
      const [choices,choices_es]=shufParallel(
        [`${n} ÷ ${a}/${b}`,`${a}/${b} ÷ ${n}`,`${n} × ${a}/${b}`,`${n} + ${a}/${b}`],
        [`${n} ÷ ${a}/${b}`,`${a}/${b} ÷ ${n}`,`${n} × ${a}/${b}`,`${n} + ${a}/${b}`]);
      return {en:`Which expression gives the number of ${a}/${b}-litre bottles that fill ${n} litres?`,
        es:`¿Qué expresión da el número de botellas de ${a}/${b} de litro que llenan ${n} litros?`,
        answer:`${n} ÷ ${a}/${b}`,choices,choices_es}; },
  ])();
}
function u4bHard(){
  const cases=[
    {en:'You share 3/4 of a pizza equally among 3 friends. What fraction of the whole pizza does each friend get?',
     es:'Compartes 3/4 de una pizza en partes iguales entre 3 amigos. ¿Qué fracción de la pizza entera recibe cada uno?',
     a:'1/4',w:['3/4','1/3','2/4']},
    {en:'A 5/6-meter rope is cut into 5 equal pieces. How long is each piece?',
     es:'Una cuerda de 5/6 de metro se corta en 5 trozos iguales. ¿Cuánto mide cada trozo?',
     a:'1/6 meter',w:['5 meters','1/5 meter','5/6 meter']},
    {en:'You have 2/3 of a bag of flour. You use 1/6 of a bag per loaf. How many loaves can you make?',
     es:'Tienes 2/3 de una bolsa de harina. Usas 1/6 de bolsa por hogaza. ¿Cuántas hogazas puedes hacer?',
     a:'4',w:['2','3','6']},
  ];
  const {en,es,a,w}=pick(cases);
  return {en,es,answer:a,choices:shuf([a,...w])};
}

// ── u4c: Algorithm for Fraction Division ─────────────────────

function u4cEasy(){
  return pick([
    ()=>{ const d=pick([2,3,4]),n=rand(2,5);
      return mkB(`${n} ÷ 1/${d} = ?`,`${n} ÷ 1/${d} = ?`,String(n*d),nearWrongs(n*d,3,3)); },
    ()=>{ const d=pick([2,3,4]),n=rand(2,5);
      return mkB(`1/${d} × ? = ${n}`,`1/${d} × ? = ${n}`,String(n*d),nearWrongs(n*d,3,3)); },
    ()=>{ const d=pick([2,3,4,5]),n=rand(2,6);
      const [rn,rd]=red(n,d);
      return mkB(`${n} ÷ ${d} = ?`,`${n} ÷ ${d} = ?`,fstr(rn,rd),
                 [String(n*d),fstr(...red(d,n)),String(n+d)]); },
    ()=>{ const d=pick([2,3,4]),n=rand(2,5);
      const [choices,choices_es]=shufParallel(
        [`${n} × ${d}`,`${n} ÷ ${d}`,`${n} + ${d}`,`${d} ÷ ${n}`],
        [`${n} × ${d}`,`${n} ÷ ${d}`,`${n} + ${d}`,`${d} ÷ ${n}`]);
      return {en:`Dividing by 1/${d} gives the same result as which operation on ${n}?`,
        es:`Dividir entre 1/${d} da el mismo resultado que ¿qué operación sobre ${n}?`,
        answer:`${n} × ${d}`,choices,choices_es}; },
  ])();
}

function u4cMedium(){
  return pick([
    ()=>{ const b=pick([2,3,4,5]),a=rand(1,b-1),k=rand(2,5),n=a*k;
      return mkB(`${n} ÷ ${a}/${b} = ?`,`${n} ÷ ${a}/${b} = ?`,String(n*b/a),nearWrongs(n*b/a,3,3)); },
    ()=>{ const b=pick([2,3,4]),a=rand(1,b-1),k=rand(2,5),n=a*k;
      return mkB(`${a}/${b} × ? = ${n}`,`${a}/${b} × ? = ${n}`,String(n*b/a),nearWrongs(n*b/a,3,3)); },
    ()=>{ const b=pick([2,3,4,5]),a=rand(1,b-1);
      const [choices,choices_es]=shufParallel(
        [`${b}/${a}`,`${a}/${b}`,`-${a}/${b}`,`${a}×${b}`],
        [`${b}/${a}`,`${a}/${b}`,`-${a}/${b}`,`${a}×${b}`]);
      return {en:`To divide by ${a}/${b} you multiply by its reciprocal. What is the reciprocal of ${a}/${b}?`,
        es:`Para dividir entre ${a}/${b} multiplicas por su recíproco. ¿Cuál es el recíproco de ${a}/${b}?`,
        answer:`${b}/${a}`,choices,choices_es}; },
    ()=>{ const b=pick([2,3,4]),a=rand(1,b-1),k=rand(2,4),n=a*k;
      return mkB(`A tank holds ${n} litres. Each jug holds ${a}/${b} of a litre. How many jugs fill the tank?`,
                 `Un tanque contiene ${n} litros. Cada jarra contiene ${a}/${b} de litro. ¿Cuántas jarras llenan el tanque?`,
                 String(n*b/a),nearWrongs(n*b/a,3,4)); },
  ])();
}

function u4cHard(){
  return pick([
    ()=>{ const b=pick([2,3,4,5]),a=rand(1,b-1),d=pick([2,3,4,5]),c=rand(1,d-1);
      const {ans,wrongs}=fracDiv(a,b,c,d);
      return {en:`What is ${a}/${b} ÷ ${c}/${d}?`,es:`¿Cuánto es ${a}/${b} ÷ ${c}/${d}?`,
        answer:ans,choices:shuf(uniq4([ans,...wrongs]))}; },
    ()=>{ const b=pick([2,3,4,6]),a=rand(1,b-1),d=pick([2,3,4,6]),c=rand(1,d-1);
      const {ans,wrongs}=fracDiv(a,b,c,d);
      return {en:`How many ${c}/${d}s are in ${a}/${b}?`,es:`¿Cuántos ${c}/${d} hay en ${a}/${b}?`,
        answer:ans,choices:shuf(uniq4([ans,...wrongs]))}; },
    ()=>{ const b=pick([2,3,4]),a=rand(1,b-1),d=pick([2,3,4]),c=rand(1,d-1);
      const {ans,wrongs}=fracDiv(a,b,c,d);
      return {en:`A ${a}/${b}-metre plank is cut into ${c}/${d}-metre pieces. How many pieces?`,
        es:`Una tabla de ${a}/${b} de metro se corta en trozos de ${c}/${d} de metro. ¿Cuántos trozos?`,
        answer:ans,choices:shuf(uniq4([ans,...wrongs]))}; },
    ()=>{ const b=pick([2,3,4,5]),a=rand(1,b-1),d=pick([2,3,4,5]),c=rand(1,d-1);
      const [choices,choices_es]=shufParallel(
        [`${a}/${b} × ${d}/${c}`,`${a}/${b} × ${c}/${d}`,`${b}/${a} × ${c}/${d}`,`${a}/${b} ÷ ${d}/${c}`],
        [`${a}/${b} × ${d}/${c}`,`${a}/${b} × ${c}/${d}`,`${b}/${a} × ${c}/${d}`,`${a}/${b} ÷ ${d}/${c}`]);
      return {en:`Which expression is equal to ${a}/${b} ÷ ${c}/${d}?`,
        es:`¿Qué expresión es igual a ${a}/${b} ÷ ${c}/${d}?`,
        answer:`${a}/${b} × ${d}/${c}`,choices,choices_es}; },
  ])();
}

// ── u4d: Fractions in Lengths, Areas & Volumes ───────────────
function u4dEasy(){
  const total=rand(2,5),parts=rand(2,4),ans=total/parts;
  if(Number.isInteger(ans)) return mkB(
    `A ribbon is ${total} meters long and is cut into ${parts} equal pieces. How long is each piece?`,
    `Un listón mide ${total} metros de largo y se corta en ${parts} trozos iguales. ¿Cuánto mide cada trozo?`,
    `${ans} meters`,nearWrongs(ans,3,1).map(v=>`${v} meters`));
  return mkB(
    `A ${total}-foot rope is divided into ${parts} equal pieces. How long is each piece?`,
    `Una cuerda de ${total} pies se divide en ${parts} trozos iguales. ¿Cuánto mide cada trozo?`,
    `${total}/${parts} ft`,[`${total*parts} ft`,`${total+parts} ft`,`${parts}/${total} ft`]);
}
function u4dMedium(){
  const a=pick([2,3,4,5]),b=pick([2,3,4]),w=`${a}/${b}`,l=rand(2,6),ans=l*a/b;
  if(Number.isInteger(ans)) return mkB(
    `A garden is ${l} m long and ${w} m wide. What is its area?`,
    `Un jardín mide ${l} m de largo y ${w} m de ancho. ¿Cuál es su área?`,
    `${ans} m²`,nearWrongs(ans,3,2).map(v=>`${v} m²`));
  return u4dEasy();
}
function u4dHard(){
  const cases=[
    {en:'A box is 1/2 foot tall, 2/3 foot wide, and 3/4 foot long. What is its volume?',
     es:'Una caja mide 1/2 pie de alto, 2/3 de pie de ancho y 3/4 de pie de largo. ¿Cuál es su volumen?',
     a:'1/4 cubic foot',w:['1/2 cubic foot','1 cubic foot','3/8 cubic foot']},
    {en:'A floor is 5/2 meters long and 4/3 meters wide. What is its area?',
     es:'Un piso mide 5/2 metros de largo y 4/3 metros de ancho. ¿Cuál es su área?',
     a:'10/3 m²',w:['20/6 m²','5/3 m²','9/5 m²']},
  ];
  const {en,es,a,w}=pick(cases);
  return {en,es,answer:a,choices:shuf([a,...w])};
}

// ── u4z: Let's Put it to Work (u4 mix) ───────────────────────
function u4zEasy()  { return pick([u4aEasy,u4bEasy,u4cEasy,u4dEasy])(); }
function u4zMedium(){ return pick([u4aMedium,u4bMedium,u4cMedium,u4dMedium])(); }
function u4zHard()  { return pick([u4aHard,u4bHard,u4cHard,u4dHard])(); }

// ── u5a: Warming Up to Decimals ──────────────────────────────
function u5aEasy(){
  const [ai,bi]=twoDistinct(1,9);
  const a=ai/10,b=bi/10;
  if(rand(0,1)===0){
    const [choices,choices_es]=shufParallel(
      [String(Math.max(a,b)),String(Math.min(a,b)),'They are equal','Cannot tell'],
      [String(Math.max(a,b)),String(Math.min(a,b)),'Son iguales','No se puede saber']);
    const hi=Math.max(a,b), lo=Math.min(a,b);
    return withWhy({en:`Which decimal is greater: ${a} or ${b}?`,
      es:`¿Qué decimal es mayor: ${a} o ${b}?`,
      answer:String(hi),choices,choices_es},
      `Compare the tenths digit: ${String(hi)[2]} is more than ${String(lo)[2]}, so ${hi} > ${lo}.`,
      `Compara el dígito de las décimas: ${String(hi)[2]} es más que ${String(lo)[2]}, así que ${hi} > ${lo}.`);
  }
  const n=(rand(10,99)/10).toFixed(1);
  const tenths=n.split('.')[1][0], ones=n.split('.')[0].slice(-1);
  // Keep the ones digit as the lead distractor — mixing up ones and tenths is
  // the actual misconception — then fill from the remaining digits. The old
  // fixed '0'/'5' distractors duplicated the answer about one time in seven.
  const choices=uniq4([tenths, ones, ...shuf(['0','1','2','3','4','5','6','7','8','9'])]);
  return withWhy({en:`What digit is in the tenths place in ${n}?`,
    es:`¿Qué dígito está en el lugar de las décimas en ${n}?`,
    answer:tenths,
    choices:shuf(choices)},
    `In ${n}, the ${ones} is in the ones place and the ${tenths} is just after the point — that is the tenths place.`,
    `En ${n}, el ${ones} está en el lugar de las unidades y el ${tenths} está justo después del punto — ese es el lugar de las décimas.`);
}
function u5aMedium(){
  const n=(rand(100,999)/100).toFixed(2);
  if(rand(0,1)===0){
    const rounded=(Math.round(+n*10)/10).toFixed(1);
    const hun=n.split('.')[1][1];
    return withWhy(mkB(`Round ${n} to the nearest tenth.`,`Redondea ${n} a la décima más cercana.`,
               rounded,[String((+rounded+0.1).toFixed(1)),String((+rounded-0.1).toFixed(1)),String(Math.round(+n))]),
      `Look at the hundredths digit, ${hun}. It is ${+hun>=5?'5 or more, so round the tenths up':'less than 5, so the tenths stays'} — ${n} rounds to ${rounded}.`,
      `Mira el dígito de las centésimas, ${hun}. Es ${+hun>=5?'5 o más, así que redondea las décimas hacia arriba':'menos de 5, así que las décimas no cambian'} — ${n} se redondea a ${rounded}.`);
  }
  const [ai,bi]=twoDistinct(10,99);
  const a=ai/100,b=bi/100;
  const [choices,choices_es]=shufParallel(
    [String(Math.max(a,b).toFixed(2)),String(Math.min(a,b).toFixed(2)),'They are equal','Cannot tell'],
    [String(Math.max(a,b).toFixed(2)),String(Math.min(a,b).toFixed(2)),'Son iguales','No se puede saber']);
  const hi2=Math.max(a,b).toFixed(2), lo2=Math.min(a,b).toFixed(2);
  return withWhy({en:`Which decimal is greater: ${a.toFixed(2)} or ${b.toFixed(2)}?`,
    es:`¿Qué decimal es mayor: ${a.toFixed(2)} o ${b.toFixed(2)}?`,
    answer:String(hi2),choices,choices_es},
    hi2[2]===lo2[2]
      ? `The tenths are both ${hi2[2]}, so compare hundredths: ${hi2[3]} beats ${lo2[3]}, making ${hi2} greater.`
      : `Compare the tenths first: ${hi2[2]} beats ${lo2[2]}, so ${hi2} is greater — no need to look further.`,
    hi2[2]===lo2[2]
      ? `Las décimas son ${hi2[2]} en ambos, así que compara las centésimas: ${hi2[3]} gana a ${lo2[3]}, así que ${hi2} es mayor.`
      : `Compara primero las décimas: ${hi2[2]} gana a ${lo2[2]}, así que ${hi2} es mayor — no hace falta mirar más.`);
}

function u5aHard(){
  return pick([
    ()=>{ const nums=[(rand(1,9)/10),(rand(10,99)/100),(rand(100,999)/1000),(rand(1,9)/10+rand(1,4))].map(n=>+n.toFixed(3));
      const sorted=[...nums].sort((a,b)=>a-b).join(', ');
      const shuffled=[...nums].sort(()=>Math.random()-.5).join(', ');
      const wrong1=[...nums].sort((a,b)=>b-a).join(', ');
      const least=Math.min(...nums), most=Math.max(...nums);
      return withWhy({en:`Order from least to greatest: ${shuffled}`,
        es:`Ordena de menor a mayor: ${shuffled}`,
        answer:sorted,choices:shuf(uniq4([sorted,wrong1,[nums[1],nums[0],nums[2],nums[3]].join(', '),nums.join(', ')]))},
        `Line the numbers up by place value, not by how many digits they have. ${least} is smallest and ${most} is largest, giving ${sorted}.`,
        `Alinea los números por valor posicional, no por cuántos dígitos tienen. ${least} es el menor y ${most} el mayor, resultando ${sorted}.`); },
    ()=>{ const nums=[(rand(1,9)/10),(rand(10,99)/100),(rand(100,999)/1000),(rand(1,9)/10+rand(1,3))].map(n=>+n.toFixed(3));
      const desc=[...nums].sort((a,b)=>b-a).join(', ');
      const asc=[...nums].sort((a,b)=>a-b).join(', ');
      const shuffled=[...nums].sort(()=>Math.random()-.5).join(', ');
      const most=Math.max(...nums);
      return withWhy({en:`Order from greatest to least: ${shuffled}`,
        es:`Ordena de mayor a menor: ${shuffled}`,
        answer:desc,choices:shuf(uniq4([desc,asc,[nums[2],nums[0],nums[1],nums[3]].join(', '),nums.join(', ')]))},
        `Start with the largest whole-number part. ${most} is greatest, then compare tenths, giving ${desc}.`,
        `Empieza con la parte entera más grande. ${most} es el mayor, luego compara las décimas, resultando ${desc}.`); },
    ()=>{ const lo=(rand(10,40)/100), hi=(rand(60,95)/100);
      const mid=+(((lo+hi)/2).toFixed(3));
      const wrongs=[+(lo-0.05).toFixed(3), +(hi+0.05).toFixed(3), +(hi+0.2).toFixed(3)];
      return withWhy(mkB(`Which decimal lies between ${lo.toFixed(2)} and ${hi.toFixed(2)}?`,
        `¿Qué decimal está entre ${lo.toFixed(2)} y ${hi.toFixed(2)}?`,
        String(mid), wrongs.map(String)),
        `A number between them must be bigger than ${lo.toFixed(2)} and smaller than ${hi.toFixed(2)} — ${mid} fits.`,
        `Un número entre ellos debe ser mayor que ${lo.toFixed(2)} y menor que ${hi.toFixed(2)} — ${mid} cumple.`); },
    ()=>{ const whole=rand(1,4), t=rand(1,8);
      const a=+(whole + t/10).toFixed(2), b=+(whole + (t+1)/10).toFixed(2);
      const mid=+((a+b)/2).toFixed(2);
      return withWhy(mkB(`Which decimal is between ${a} and ${b}?`,
        `¿Qué decimal está entre ${a} y ${b}?`,
        String(mid),[String(+(a-0.1).toFixed(2)),String(+(b+0.1).toFixed(2)),String(+(a-0.05).toFixed(2))]),
        `${a} and ${b} differ by one tenth, so look at hundredths: ${mid} sits between them.`,
        `${a} y ${b} difieren en una décima, así que mira las centésimas: ${mid} está entre ellos.`); },
  ])();
}

// ── u5b: Adding & Subtracting Decimals ───────────────────────
function u5bEasy(){
  const a=(rand(1,19)/10).toFixed(1),b=(rand(1,19)/10).toFixed(1),ans=(+a+ +b).toFixed(1);
  if(rand(0,1)===0) return withWhy(mkB(`${a} + ${b} = ?`,`${a} + ${b} = ?`,ans,[String((+ans+.1).toFixed(1)),String((+ans+.2).toFixed(1)),String((+ans-.1).toFixed(1))]),
    `Line up the points and add the tenths: ${a} + ${b} = ${ans}.`,
    `Alinea los puntos y suma las décimas: ${a} + ${b} = ${ans}.`);
  const x=(rand(5,29)/10).toFixed(1),y=(rand(1,Math.floor(+x*10)-1)/10).toFixed(1),diff=(+x- +y).toFixed(1);
  return withWhy(mkB(`${x} − ${y} = ?`,`${x} − ${y} = ?`,diff,[String((+diff+.1).toFixed(1)),String((+diff-.1).toFixed(1)),String((+diff+.2).toFixed(1))]),
    `Line up the points and subtract: ${x} − ${y} = ${diff}.`,
    `Alinea los puntos y resta: ${x} − ${y} = ${diff}.`);
}
function u5bMedium(){
  const a=(rand(11,99)/10).toFixed(1),b=(rand(11,99)/100).toFixed(2),ans=(+a+ +b).toFixed(2);
  if(rand(0,1)===0) return withWhy(mkB(`${a} + ${b} = ?`,`${a} + ${b} = ?`,ans,[String((+ans+.1).toFixed(2)),String((+ans+.01).toFixed(2)),String((+ans-.01).toFixed(2))]),
    `Write ${a} as ${(+a).toFixed(2)} so both have two decimal places, then add: ${(+a).toFixed(2)} + ${b} = ${ans}.`,
    `Escribe ${a} como ${(+a).toFixed(2)} para que ambos tengan dos decimales, luego suma: ${(+a).toFixed(2)} + ${b} = ${ans}.`);
  const x=(rand(10,50)/10).toFixed(1),y=(rand(10,50)/100).toFixed(2);
  const diff=Math.max(+x,+y)-Math.min(+x,+y);
  const bigX=Math.max(+x,+y), smallX=Math.min(+x,+y);
  return withWhy(mkB(`${bigX} − ${smallX.toFixed(2)} = ?`,`${bigX} − ${smallX.toFixed(2)} = ?`,
    diff.toFixed(2),[String((diff+.1).toFixed(2)),String((diff-.1).toFixed(2)),String((diff+.01).toFixed(2))]),
    `Write ${bigX} as ${bigX.toFixed(2)} so both have two decimal places, then subtract: ${bigX.toFixed(2)} − ${smallX.toFixed(2)} = ${diff.toFixed(2)}.`,
    `Escribe ${bigX} como ${bigX.toFixed(2)} para que ambos tengan dos decimales, luego resta: ${bigX.toFixed(2)} − ${smallX.toFixed(2)} = ${diff.toFixed(2)}.`);
}

function u5bHard(){
  return pick([
    ()=>{ const a=(rand(100,999)/100).toFixed(2),b=(rand(10,99)/10).toFixed(1),c=(rand(1,9)/1);
      const ans=(+a+ +b+ +c).toFixed(2);
      return withWhy(mkB(`${a} + ${b} + ${c} = ?`,`${a} + ${b} + ${c} = ?`,ans,[String((+ans+.1).toFixed(2)),String((+ans+1).toFixed(2)),String((+ans-.01).toFixed(2))]),
        `Give every number two decimal places — ${a}, ${(+b).toFixed(2)}, ${(+c).toFixed(2)} — line up the points and add: ${ans}.`,
        `Da a cada número dos decimales — ${a}, ${(+b).toFixed(2)}, ${(+c).toFixed(2)} — alinea los puntos y suma: ${ans}.`); },
    ()=>{ const a=(rand(500,999)/100).toFixed(2),b=(rand(10,49)/10).toFixed(1),c=(rand(10,99)/100).toFixed(2);
      const ans=(+a - +b - +c).toFixed(2);
      return withWhy(mkB(`${a} − ${b} − ${c} = ?`,`${a} − ${b} − ${c} = ?`,ans,[String((+ans+.1).toFixed(2)),String((+ans-.1).toFixed(2)),String((+ans+.01).toFixed(2))]),
        `Work left to right: ${a} − ${(+b).toFixed(2)} = ${(+a - +b).toFixed(2)}, then − ${c} = ${ans}.`,
        `Trabaja de izquierda a derecha: ${a} − ${(+b).toFixed(2)} = ${(+a - +b).toFixed(2)}, luego − ${c} = ${ans}.`); },
    ()=>{ const paid=(rand(1000,2000)/100).toFixed(2),i1=(rand(100,400)/100).toFixed(2),i2=(rand(100,400)/100).toFixed(2);
      const change=(+paid - +i1 - +i2).toFixed(2);
      return withWhy(mkB(`You pay with $${paid} for items costing $${i1} and $${i2}. What is the change?`,
        `Pagas con $${paid} artículos que cuestan $${i1} y $${i2}. ¿Cuál es el cambio?`,
        `$${change}`,[`$${(+change+1).toFixed(2)}`,`$${(+change-0.1).toFixed(2)}`,`$${(+i1 + +i2).toFixed(2)}`]),
        `Add the items first: ${i1} + ${i2} = ${(+i1 + +i2).toFixed(2)}. Then ${paid} − ${(+i1 + +i2).toFixed(2)} = ${change}, so the change is $${change}.`,
        `Suma primero los artículos: ${i1} + ${i2} = ${(+i1 + +i2).toFixed(2)}. Luego ${paid} − ${(+i1 + +i2).toFixed(2)} = ${change}, así que el cambio es $${change}.`); },
    ()=>{ const total=(rand(500,999)/100).toFixed(2),known=(rand(100,400)/100).toFixed(2);
      const missing=(+total - +known).toFixed(2);
      return withWhy(mkB(`${known} + ? = ${total}`,`${known} + ? = ${total}`,
        missing,[String((+missing+.1).toFixed(2)),String((+missing-.1).toFixed(2)),String((+total + +known).toFixed(2))]),
        `Subtract to find the missing part: ${total} − ${known} = ${missing}.`,
        `Resta para hallar la parte que falta: ${total} − ${known} = ${missing}.`); },
  ])();
}

// ── u5c: Multiplying Decimals ────────────────────────────────

function u5cEasy(){
  return pick([
    ()=>{ const a=rand(2,9),b=(rand(1,9)/10).toFixed(1),ans=(a* +b).toFixed(1);
      return withWhy(mkB(`${a} × ${b} = ?`,`${a} × ${b} = ?`,ans,nearWrongs(+ans,3,2).map(v=>`${v}`)),
        `Ignore the point: ${a} × ${Math.round(+b*10)} = ${a*Math.round(+b*10)}. There is 1 decimal place in ${b}, so put 1 back: ${ans}.`,
        `Ignora el punto: ${a} × ${Math.round(+b*10)} = ${a*Math.round(+b*10)}. Hay 1 lugar decimal en ${b}, así que devuelve 1: ${ans}.`); },
    ()=>{ const a=(rand(1,9)/10).toFixed(1),b=rand(2,9),ans=(+a*b).toFixed(1);
      return withWhy(mkB(`${a} × ${b} = ?`,`${a} × ${b} = ?`,ans,nearWrongs(+ans,3,2).map(v=>`${v}`)),
        `Ignore the point: ${Math.round(+a*10)} × ${b} = ${Math.round(+a*10)*b}. One decimal place in ${a}, so put 1 back: ${ans}.`,
        `Ignora el punto: ${Math.round(+a*10)} × ${b} = ${Math.round(+a*10)*b}. Un lugar decimal en ${a}, así que devuelve 1: ${ans}.`); },
    ()=>{ const n=rand(3,9),price=(rand(1,9)/10).toFixed(1),total=(n* +price).toFixed(1);
      return withWhy(mkB(`Pencils cost $${price} each. What do ${n} pencils cost?`,
        `Los lápices cuestan $${price} cada uno. ¿Cuánto cuestan ${n} lápices?`,
        `$${total}`,[`$${(+total+1).toFixed(1)}`,`$${(n+ +price).toFixed(1)}`,`$${(+total-0.5).toFixed(1)}`]),
        `Multiply: ${n} × ${Math.round(+price*10)} = ${n*Math.round(+price*10)}, then put the 1 decimal place back — $${total}.`,
        `Multiplica: ${n} × ${Math.round(+price*10)} = ${n*Math.round(+price*10)}, luego devuelve el 1 lugar decimal — $${total}.`); },
    ()=>{ const a=rand(2,20),ans=(a*0.1).toFixed(1);
      return withWhy(mkB(`${a} × 0.1 = ?`,`${a} × 0.1 = ?`,ans,[String(a),String((a*10).toFixed(1)),String((a*0.01).toFixed(2))]),
        `Multiplying by 0.1 makes a number ten times smaller, so ${a} becomes ${ans}.`,
        `Multiplicar por 0.1 hace un número diez veces más pequeño, así que ${a} se convierte en ${ans}.`); },
  ])();
}

function u5cMedium(){
  return pick([
    ()=>{ const a=(rand(11,99)/10).toFixed(1),b=(rand(2,9)/10).toFixed(1),ans=(+a* +b).toFixed(2);
      return withWhy(mkB(`${a} × ${b} = ?`,`${a} × ${b} = ?`,ans,[String((+ans+.1).toFixed(2)),String((+ans-.1).toFixed(2)),String((+ans+1).toFixed(2))]),
        `Ignore the points: ${Math.round(+a*10)} × ${Math.round(+b*10)} = ${Math.round(+a*10)*Math.round(+b*10)}. Both factors have 1 decimal place, so put 2 back: ${ans}.`,
        `Ignora los puntos: ${Math.round(+a*10)} × ${Math.round(+b*10)} = ${Math.round(+a*10)*Math.round(+b*10)}. Ambos factores tienen 1 lugar decimal, así que devuelve 2: ${ans}.`); },
    ()=>{ const a=(rand(11,99)/100).toFixed(2),b=rand(2,9),ans=(+a*b).toFixed(2);
      return withWhy(mkB(`${a} × ${b} = ?`,`${a} × ${b} = ?`,ans,[String((+ans+.1).toFixed(2)),String((+ans-.01).toFixed(2)),String((+ans*10).toFixed(2))]),
        `Ignore the point: ${Math.round(+a*100)} × ${b} = ${Math.round(+a*100)*b}. Two decimal places in ${a}, so put 2 back: ${ans}.`,
        `Ignora el punto: ${Math.round(+a*100)} × ${b} = ${Math.round(+a*100)*b}. Dos lugares decimales en ${a}, así que devuelve 2: ${ans}.`); },
    ()=>{ const kg=(rand(11,49)/10).toFixed(1),price=(rand(2,9)/10).toFixed(1),total=(+kg* +price).toFixed(2);
      return withWhy(mkB(`Apples cost $${price} per kg. What do ${kg} kg cost?`,
        `Las manzanas cuestan $${price} por kg. ¿Cuánto cuestan ${kg} kg?`,
        `$${total}`,[`$${(+total+1).toFixed(2)}`,`$${(+kg + +price).toFixed(2)}`,`$${(+total/10).toFixed(2)}`]),
        `Multiply ${Math.round(+kg*10)} × ${Math.round(+price*10)} = ${Math.round(+kg*10)*Math.round(+price*10)}, then put 2 decimal places back — $${total}.`,
        `Multiplica ${Math.round(+kg*10)} × ${Math.round(+price*10)} = ${Math.round(+kg*10)*Math.round(+price*10)}, luego devuelve 2 lugares decimales — $${total}.`); },
    ()=>{ const a=(rand(11,99)/10).toFixed(1),ans=(+a*0.5).toFixed(2);
      return withWhy(mkB(`${a} × 0.5 = ?`,`${a} × 0.5 = ?`,ans,[String((+a*2).toFixed(2)),String((+a+0.5).toFixed(2)),String((+ans+1).toFixed(2))]),
        `Multiplying by 0.5 is the same as halving, so ${a} becomes ${ans}.`,
        `Multiplicar por 0.5 es lo mismo que dividir a la mitad, así que ${a} se convierte en ${ans}.`); },
  ])();
}

function u5cHard(){
  return pick([
    ()=>{ const a=(rand(2,9)/10).toFixed(1),b=rand(2,9),ans=(+a*b).toFixed(1);
      return withWhy(mkB(`${a} × ${b} = ?`,`${a} × ${b} = ?`,ans,nearWrongs(+ans,3,2).map(String)),
        `Ignore the point: ${Math.round(+a*10)} × ${b} = ${Math.round(+a*10)*b}. One decimal place in ${a}, so put 1 back: ${ans}.`,
        `Ignora el punto: ${Math.round(+a*10)} × ${b} = ${Math.round(+a*10)*b}. Un lugar decimal en ${a}, así que devuelve 1: ${ans}.`); },
    ()=>{ const x=(rand(10,50)/10).toFixed(1),y=(rand(10,50)/10).toFixed(1),p=(+x* +y).toFixed(2);
      return withWhy(mkB(`${x} × ${y} = ?`,`${x} × ${y} = ?`,p,[String((+p+.1).toFixed(2)),String((+p-1).toFixed(2)),String((+p+1).toFixed(2))]),
        `Ignore the points: ${Math.round(+x*10)} × ${Math.round(+y*10)} = ${Math.round(+x*10)*Math.round(+y*10)}. Two decimal places altogether, so put 2 back: ${p}.`,
        `Ignora los puntos: ${Math.round(+x*10)} × ${Math.round(+y*10)} = ${Math.round(+x*10)*Math.round(+y*10)}. Dos lugares decimales en total, así que devuelve 2: ${p}.`); },
    ()=>{ const a=(rand(2,9)/10).toFixed(1),b=(rand(2,9)/10).toFixed(1),c=rand(2,5);
      const p=(+a* +b*c).toFixed(2);
      return withWhy(mkB(`${a} × ${b} × ${c} = ?`,`${a} × ${b} × ${c} = ?`,p,[String((+p+.1).toFixed(2)),String((+p*10).toFixed(2)),String((+p-.1).toFixed(2))]),
        `Work left to right: ${Math.round(+a*10)} × ${Math.round(+b*10)} = ${Math.round(+a*10)*Math.round(+b*10)}, which is ${(+a* +b).toFixed(2)} with 2 places back, then × ${c} = ${p}.`,
        `Trabaja de izquierda a derecha: ${Math.round(+a*10)} × ${Math.round(+b*10)} = ${Math.round(+a*10)*Math.round(+b*10)}, que es ${(+a* +b).toFixed(2)} con 2 lugares devueltos, luego × ${c} = ${p}.`); },
    ()=>{ const rate=(rand(11,49)/10).toFixed(1),hrs=(rand(11,29)/10).toFixed(1),pay=(+rate* +hrs).toFixed(2);
      return withWhy(mkB(`A job pays $${rate} per hour. What is the pay for ${hrs} hours?`,
        `Un trabajo paga $${rate} por hora. ¿Cuál es el pago por ${hrs} horas?`,
        `$${pay}`,[`$${(+pay+1).toFixed(2)}`,`$${(+rate + +hrs).toFixed(2)}`,`$${(+pay/10).toFixed(2)}`]),
        `Multiply ${Math.round(+rate*10)} × ${Math.round(+hrs*10)} = ${Math.round(+rate*10)*Math.round(+hrs*10)}, then put 2 decimal places back — $${pay}.`,
        `Multiplica ${Math.round(+rate*10)} × ${Math.round(+hrs*10)} = ${Math.round(+rate*10)*Math.round(+hrs*10)}, luego devuelve 2 lugares decimales — $${pay}.`); },
  ])();
}

// ── u5d: Dividing Decimals ───────────────────────────────────

function u5dEasy(){
  return pick([
    ()=>{ const whole=rand(2,5),ans=(rand(1,9)/10).toFixed(1),dividend=(whole* +ans).toFixed(1);
      return withWhy(mkB(`${dividend} ÷ ${whole} = ?`,`${dividend} ÷ ${whole} = ?`,ans,[String((+ans+.1).toFixed(1)),String((+ans-.1).toFixed(1)),String((+ans+.2).toFixed(1))]),
        `The divisor ${whole} is already whole, so divide straight through — check it: ${whole} × ${ans} = ${dividend}.`,
        `El divisor ${whole} ya es entero, así que divide directamente — compruébalo: ${whole} × ${ans} = ${dividend}.`); },
    ()=>{ const q=rand(2,9),d=rand(2,8),n=q*d,ans=(n/d).toFixed(1);
      const dividend=(n/10).toFixed(1),res=(+dividend/d).toFixed(2);
      return withWhy(mkB(`${dividend} ÷ ${d} = ?`,`${dividend} ÷ ${d} = ?`,res,[String((+res+.1).toFixed(2)),String((+res*10).toFixed(2)),String((+res-.01).toFixed(2))]),
        `Divide as usual and keep the point in place — check it: ${d} × ${res} = ${dividend}.`,
        `Divide como siempre y mantén el punto en su lugar — compruébalo: ${d} × ${res} = ${dividend}.`); },
    ()=>{ const people=rand(2,6),each=(rand(115,985)/100).toFixed(2),total=(people* +each).toFixed(2);
      return withWhy(mkB(`$${total} is shared equally between ${people} people. How much does each get?`,
        `$${total} se reparte en partes iguales entre ${people} personas. ¿Cuánto recibe cada una?`,
        `$${each}`,[`$${(+each+1).toFixed(2)}`,`$${(+each-1).toFixed(2)}`,`$${(+each/2).toFixed(2)}`]),
        `Divide the total by ${people}, keeping the point in place: each gets $${each}. Check it — ${people} × ${each} = ${total}.`,
        `Divide el total entre ${people}, manteniendo el punto en su lugar: cada una recibe $${each}. Compruébalo — ${people} × ${each} = ${total}.`); },
    ()=>{ const a=(rand(11,99)/10).toFixed(1),ans=(+a/10).toFixed(2);
      return withWhy(mkB(`${a} ÷ 10 = ?`,`${a} ÷ 10 = ?`,ans,[String((+a*10).toFixed(1)),String((+a/2).toFixed(2)),String((+ans/10).toFixed(3))]),
        `Dividing by 10 shifts every digit one place right, so ${a} becomes ${ans}.`,
        `Dividir entre 10 mueve cada dígito un lugar a la derecha, así que ${a} se convierte en ${ans}.`); },
  ])();
}

function u5dMedium(){
  return pick([
    ()=>{ const ans=rand(2,8),div=(rand(1,9)/10).toFixed(1),dividend=(ans* +div).toFixed(1);
      return withWhy(mkB(`${dividend} ÷ ${div} = ?`,`${dividend} ÷ ${div} = ?`,String(ans),nearWrongs(ans,3,2)),
        `Move both points one place: ${dividend} ÷ ${div} becomes ${Math.round(+dividend*10)} ÷ ${Math.round(+div*10)} = ${ans}.`,
        `Mueve ambos puntos un lugar: ${dividend} ÷ ${div} se convierte en ${Math.round(+dividend*10)} ÷ ${Math.round(+div*10)} = ${ans}.`); },
    ()=>{ const ans=(rand(11,49)/10).toFixed(1),div=rand(2,6),dividend=(+ans*div).toFixed(1);
      return withWhy(mkB(`${dividend} ÷ ${div} = ?`,`${dividend} ÷ ${div} = ?`,ans,[String((+ans+.1).toFixed(1)),String((+ans-.1).toFixed(1)),String((+ans*2).toFixed(1))]),
        `The divisor is whole, so divide straight through — check it: ${div} × ${ans} = ${dividend}.`,
        `El divisor es entero, así que divide directamente — compruébalo: ${div} × ${ans} = ${dividend}.`); },
    ()=>{ const each=(rand(2,9)/10).toFixed(1),n=rand(3,9),total=(n* +each).toFixed(1);
      return withWhy(mkB(`Ribbon costs $${each} per metre. How many metres can you buy for $${total}?`,
        `La cinta cuesta $${each} por metro. ¿Cuántos metros puedes comprar con $${total}?`,
        `${n} m`,[`${n+1} m`,`${n-1} m`,`${(n*2)} m`]),
        `Move both points one place: ${total} ÷ ${each} becomes ${Math.round(+total*10)} ÷ ${Math.round(+each*10)} = ${n}, so you can buy ${n} m.`,
        `Mueve ambos puntos un lugar: ${total} ÷ ${each} se convierte en ${Math.round(+total*10)} ÷ ${Math.round(+each*10)} = ${n}, así que puedes comprar ${n} m.`); },
    ()=>{ const ans=rand(2,9),div=(rand(11,49)/100).toFixed(2),dividend=(ans* +div).toFixed(2);
      return withWhy(mkB(`${dividend} ÷ ${div} = ?`,`${dividend} ÷ ${div} = ?`,String(ans),nearWrongs(ans,3,2)),
        `Move both points two places: ${dividend} ÷ ${div} becomes ${Math.round(+dividend*100)} ÷ ${Math.round(+div*100)} = ${ans}.`,
        `Mueve ambos puntos dos lugares: ${dividend} ÷ ${div} se convierte en ${Math.round(+dividend*100)} ÷ ${Math.round(+div*100)} = ${ans}.`); },
  ])();
}

function u5dHard(){
  return pick([
    ()=>{ const b=(rand(2,5)/10).toFixed(1),ansv=rand(2,9),a=(+b*ansv).toFixed(1);
      return withWhy(mkB(`${a} ÷ ${b} = ?`,`${a} ÷ ${b} = ?`,String(ansv),nearWrongs(ansv,3,2)),
        `Move both points one place: ${a} ÷ ${b} becomes ${Math.round(+a*10)} ÷ ${Math.round(+b*10)} = ${ansv}.`,
        `Mueve ambos puntos un lugar: ${a} ÷ ${b} se convierte en ${Math.round(+a*10)} ÷ ${Math.round(+b*10)} = ${ansv}.`); },
    ()=>{ const div=(rand(2,9)/100).toFixed(2),ansv=rand(2,9),dividend=(+div*ansv).toFixed(2);
      return withWhy(mkB(`${dividend} ÷ ${div} = ?`,`${dividend} ÷ ${div} = ?`,String(ansv),nearWrongs(ansv,3,2)),
        `Move both points two places: ${dividend} ÷ ${div} becomes ${Math.round(+dividend*100)} ÷ ${Math.round(+div*100)} = ${ansv}.`,
        `Mueve ambos puntos dos lugares: ${dividend} ÷ ${div} se convierte en ${Math.round(+dividend*100)} ÷ ${Math.round(+div*100)} = ${ansv}.`); },
    ()=>{ const per=(rand(11,49)/10).toFixed(1),n=rand(3,8),total=(+per*n).toFixed(1);
      return withWhy(mkB(`A ${total} m rope is cut into pieces ${per} m long. How many pieces are there?`,
        `Una cuerda de ${total} m se corta en trozos de ${per} m. ¿Cuántos trozos hay?`,
        String(n),nearWrongs(n,3,2)),
        `Move both points one place: ${total} ÷ ${per} becomes ${Math.round(+total*10)} ÷ ${Math.round(+per*10)} = ${n}.`,
        `Mueve ambos puntos un lugar: ${total} ÷ ${per} se convierte en ${Math.round(+total*10)} ÷ ${Math.round(+per*10)} = ${n}.`); },
    ()=>{ const div=(rand(2,9)/10).toFixed(1),q=(rand(11,49)/10).toFixed(1),dividend=(+div* +q).toFixed(2);
      return withWhy(mkB(`${dividend} ÷ ${div} = ?`,`${dividend} ÷ ${div} = ?`,q,[String((+q+.1).toFixed(1)),String((+q-.1).toFixed(1)),String((+q*10).toFixed(1))]),
        `Move both points one place: ${dividend} ÷ ${div} becomes ${(+dividend*10).toFixed(1)} ÷ ${Math.round(+div*10)} = ${q}.`,
        `Mueve ambos puntos un lugar: ${dividend} ÷ ${div} se convierte en ${(+dividend*10).toFixed(1)} ÷ ${Math.round(+div*10)} = ${q}.`); },
  ])();
}

// ── u5z: Let's Put it to Work (u5 mix) ───────────────────────
function u5zEasy()  { return pick([u5aEasy,u5bEasy,u5cEasy,u5dEasy])(); }
function u5zMedium(){ return pick([u5aMedium,u5bMedium,u5cMedium,u5dMedium])(); }
function u5zHard()  { return pick([u5aHard,u5bHard,u5cHard,u5dHard])(); }

// ── u6a: Equations in One Variable ───────────────────────────
function u6aEasy(){
  if(rand(0,1)===0){
    const x=rand(3,15),a=rand(2,10);
    return mkB(`Solve:  x + ${a} = ${x+a}`,`Resuelve:  x + ${a} = ${x+a}`,String(x),nearWrongs(x,3,3));
  }
  const x=rand(3,15),a=rand(2,10);
  return mkB(`Solve:  x − ${a} = ${x-a}`,`Resuelve:  x − ${a} = ${x-a}`,String(x),nearWrongs(x,3,3));
}
function u6aMedium(){
  if(rand(0,1)===0){
    const x=rand(2,9),a=rand(2,9);
    return mkB(`Solve:  ${a}x = ${a*x}`,`Resuelve:  ${a}x = ${a*x}`,String(x),nearWrongs(x,3,3));
  }
  const vn=pick(['x','n','y','m']),a=rand(2,9),val=rand(2,10),c=rand(1,8);
  return mkB(`If ${vn} = ${val}, what is ${a}${vn} + ${c}?`,`Si ${vn} = ${val}, ¿cuánto es ${a}${vn} + ${c}?`,String(a*val+c),nearWrongs(a*val,3,4));
}
function u6aHard(){
  const contexts=[
    {en:'A number plus 15 equals 42. What is the number?',es:'Un número más 15 es igual a 42. ¿Cuál es el número?',a:'27',w:['57','13','37']},
    {en:'Five times a number equals 85. What is the number?',es:'Cinco veces un número es igual a 85. ¿Cuál es el número?',a:'17',w:['80','12','425']},
    {en:'A number divided by 4 equals 9. What is the number?',es:'Un número dividido entre 4 es igual a 9. ¿Cuál es el número?',a:'36',w:['13','2.25','45']},
  ];
  const {en,es,a,w}=pick(contexts);
  return {en,es,answer:a,choices:shuf([a,...w])};
}

// ── u6b: Equal and Equivalent ────────────────────────────────
function u6bEasy(){
  const a=rand(2,6),b=rand(2,6),vn=pick(['x','n']);
  const correct=`${a+b}${vn}`;
  return {en:`Which expression is equivalent to  ${a}${vn} + ${b}${vn}?`,
    es:`¿Cuál expresión es equivalente a  ${a}${vn} + ${b}${vn}?`,
    answer:correct,choices:shuf(uniq4([correct,`${a*b}${vn}`,`${a}${vn} − ${b}`,`${a+b}+${vn}`]))};
}
function u6bMedium(){
  if(rand(0,1)===0){
    const a=rand(2,8),b=rand(2,8),c=rand(2,8);
    return mkB(`${a} + ${b} × ${c} = ?`,`${a} + ${b} × ${c} = ?`,String(a+b*c),[String((a+b)*c),String(a*b+c),String(a+b+c)]);
  }
  const factor=rand(2,6),a=rand(2,8),b=rand(2,8);
  return {en:`Which expression applies the distributive property to  ${factor}(${a} + ${b})?`,
    es:`¿Cuál expresión aplica la propiedad distributiva a  ${factor}(${a} + ${b})?`,
    answer:`${factor*a} + ${factor*b}`,choices:shuf([`${factor*a} + ${factor*b}`,`${factor*a} + ${b}`,`${factor}${a} + ${factor*b}`,`${factor*(a+b)}`])};
}
function u6bHard(){
  const coeff=rand(2,9),constant=rand(1,12),vn=pick(['x','n','y']);
  if(rand(0,1)===0) return {en:`In the expression  ${coeff}${vn} + ${constant},  what is the coefficient?`,
    es:`En la expresión  ${coeff}${vn} + ${constant},  ¿cuál es el coeficiente?`,
    answer:String(coeff),choices:shuf([String(coeff),String(constant),String(coeff+constant),String(coeff*constant)])};
  const a=rand(2,5),b=rand(2,5),c=rand(2,5);
  const constSum=b-constant, absConst=Math.abs(constSum);
  const ansStr=constSum>=0?`${a+c}${vn} + ${constSum}`:`${a+c}${vn} − ${absConst}`;
  const wrongFlip=constSum>=0?`${a+c}${vn} − ${constSum||1}`:`${a+c}${vn} + ${absConst}`;
  return {en:`Simplify:  ${a}${vn} + ${b} + ${c}${vn} − ${constant}`,
    es:`Simplifica:  ${a}${vn} + ${b} + ${c}${vn} − ${constant}`,
    answer:ansStr,
    choices:shuf([ansStr,wrongFlip,`${a*c}${vn} − ${absConst}`,`${a+c+b}${vn}`])};
}

// ── u6c: Expressions with Exponents ──────────────────────────
function u6cEasy(){
  const base=rand(2,5),exp=rand(2,4),val=Math.pow(base,exp);
  if(rand(0,1)===0) return mkB(`What is ${base}${exp===2?'²':exp===3?'³':'⁴'}?`,`¿Cuánto es ${base}${exp===2?'²':exp===3?'³':'⁴'}?`,String(val),nearWrongs(val,3,5));
  return {en:`What does 4³ equal?`,es:`¿A qué es igual 4³?`,answer:'64',choices:shuf(['64','12','43','81'])};
}
function u6cMedium(){
  const base=rand(2,4),exp=rand(2,3),val=Math.pow(base,exp),add=rand(1,8);
  if(rand(0,1)===0) return mkB(`Evaluate:  ${add} + ${base}${exp===2?'²':'³'} = ?`,`Evalúa:  ${add} + ${base}${exp===2?'²':'³'} = ?`,String(add+val),nearWrongs(add+val,3,5));
  return {en:`Which expression equals 2 × 2 × 2 × 2?`,es:`¿Cuál expresión es igual a 2 × 2 × 2 × 2?`,answer:'2⁴',choices:shuf(['2⁴','4²','2+4','8²'])};
}
function u6cHard(){
  if(rand(0,1)===0){
    const base=rand(2,5),exp=rand(2,3),val=Math.pow(base,exp);
    return {en:`Write ${val} as a power of ${base}. Which is correct?`,
      es:`Escribe ${val} como potencia de ${base}. ¿Cuál es correcto?`,
      answer:`${base}${exp===2?'²':'³'}`,choices:shuf([`${base}${exp===2?'²':'³'}`,`${val}¹`,`${base}×${exp}`,`${exp}${base===2?'²':'³'}`])};
  }
  const [choices,choices_es]=shufParallel(
    ['25','32','2×2×2×2×2','2 to the 5th power'],
    ['25','32','2×2×2×2×2','2 a la quinta potencia']);
  return {en:`Which value is NOT equal to 2⁵?`,es:`¿Cuál valor NO es igual a 2⁵?`,
    answer:'25',choices,choices_es};
}

// ── u6d: Relationships Between Quantities ────────────────────
function u6dEasy(){
  const m=rand(2,8),b_val=rand(0,6),xVals=[1,2,3,4],yVals=xVals.map(x=>m*x+b_val),miss=rand(0,3);
  return mkB(`Table: x → y  |  ${xVals.map((x,i)=>i===miss?`${x}→?`:`${x}→${yVals[i]}`).join('  |  ')}. What is the missing y?`,
    `Tabla: x → y  |  ${xVals.map((x,i)=>i===miss?`${x}→?`:`${x}→${yVals[i]}`).join('  |  ')}. ¿Cuál es la y que falta?`,
    String(yVals[miss]),nearWrongs(yVals[miss],3,3));
}

function u6dMedium(){
  return pick([
    ()=>{ const m=rand(2,6);
      return {en:`A table shows: (1,${m}), (2,${m*2}), (3,${m*3}). Which equation describes the pattern?`,
        es:`Una tabla muestra: (1,${m}), (2,${m*2}), (3,${m*3}). ¿Cuál ecuación describe el patrón?`,
        answer:`y = ${m}x`,choices:shuf(uniq4([`y = ${m}x`,`y = x + ${m}`,`y = ${m+1}x`,`y = ${m}x + 1`]))}; },
    ()=>{ const m=rand(2,6),x=rand(4,9);
      return mkB(`In the pattern y = ${m}x, what is y when x = ${x}?`,
                 `En el patrón y = ${m}x, ¿cuánto vale y cuando x = ${x}?`,
                 String(m*x),nearWrongs(m*x,3,3)); },
    ()=>{ const m=rand(2,6),y=m*rand(3,8);
      return mkB(`In the pattern y = ${m}x, what is x when y = ${y}?`,
                 `En el patrón y = ${m}x, ¿cuánto vale x cuando y = ${y}?`,
                 String(y/m),nearWrongs(y/m,3,2)); },
    ()=>{ const m=rand(2,6),n=rand(3,7);
      return mkB(`A recipe uses ${m} cups of water for every 1 cup of rice. Which equation links water (y) to rice (x)?`,
                 `Una receta usa ${m} tazas de agua por cada 1 taza de arroz. ¿Qué ecuación relaciona el agua (y) con el arroz (x)?`,
                 `y = ${m}x`,[`x = ${m}y`,`y = x + ${m}`,`y = ${m} + x`]); },
  ])();
}

function u6dHard(){
  return pick([
    ()=>{ const m=rand(2,5),b=rand(1,5);
      return {en:`A table shows: (1,${m+b}), (2,${2*m+b}), (4,${4*m+b}). Which equation fits?`,
        es:`Una tabla muestra: (1,${m+b}), (2,${2*m+b}), (4,${4*m+b}). ¿Cuál ecuación encaja?`,
        answer:`y = ${m}x + ${b}`,choices:shuf(uniq4([`y = ${m}x + ${b}`,`y = ${m+1}x + ${b}`,`y = ${m}x − ${b}`,`y = ${b}x + ${m}`]))}; },
    ()=>{ const m=rand(2,5),b=rand(1,6),x=rand(4,9);
      return mkB(`In y = ${m}x + ${b}, what is y when x = ${x}?`,
                 `En y = ${m}x + ${b}, ¿cuánto vale y cuando x = ${x}?`,
                 String(m*x+b),nearWrongs(m*x+b,3,4)); },
    ()=>{ const m=rand(2,5),b=rand(1,6),x=rand(3,8),y=m*x+b;
      return mkB(`In y = ${m}x + ${b}, what is x when y = ${y}?`,
                 `En y = ${m}x + ${b}, ¿cuánto vale x cuando y = ${y}?`,
                 String(x),nearWrongs(x,3,2)); },
    ()=>{ const fee=rand(3,9),per=rand(2,6),n=rand(3,7);
      return mkB(`A club charges a $${fee} joining fee plus $${per} per week. What is the cost after ${n} weeks?`,
                 `Un club cobra $${fee} de inscripción más $${per} por semana. ¿Cuál es el costo después de ${n} semanas?`,
                 `$${fee+per*n}`,[`$${per*n}`,`$${fee+per}`,`$${(fee+per)*n}`]); },
  ])();
}

// ── u7a: Negative Numbers & Absolute Value ───────────────────
function u7aEasy(){
  if(rand(0,1)===0){
    const n=rand(1,15);
    return mkB(`What is |−${n}|?`,`¿Cuánto es |−${n}|?`,String(n),[String(-n),String(n+1),String(n-1>0?n-1:n+2)]);
  }
  const [ai,bi]=twoDistinct(1,10);
  const a=-ai,b=-bi;
  const bigger=Math.max(a,b),smaller=Math.min(a,b);
  const [choices,choices_es]=shufParallel(
    [String(bigger),String(smaller),'They are equal','Cannot tell'],
    [String(bigger),String(smaller),'Son iguales','No se puede saber']);
  return {en:`Which is greater:  ${a}  or  ${b}?`,es:`¿Cuál es mayor:  ${a}  o  ${b}?`,
    answer:String(bigger),choices,choices_es};
}
function u7aMedium(){
  const a=rand(-8,-1),b=rand(1,8),dist=b-a;
  if(rand(0,1)===0) return mkB(
    `What is the distance between ${a} and ${b} on the number line?`,
    `¿Cuál es la distancia entre ${a} y ${b} en la recta numérica?`,
    String(dist),nearWrongs(dist,3,3));
  const nums=[rand(-5,-1),rand(-5,-1),rand(1,5),rand(1,5)].sort((a,b)=>a-b);
  const sorted=nums.join(', ');
  const shuffled=[...nums].sort(()=>Math.random()-.5).join(', ');
  return {en:`Order from least to greatest:  ${shuffled}`,es:`Ordena de menor a mayor:  ${shuffled}`,
    answer:sorted,choices:shuf(uniq4([sorted,[...nums].reverse().join(', '),[nums[0],nums[2],nums[1],nums[3]].join(', '),[nums[1],nums[0],nums[2],nums[3]].join(', ')]))};
}
function u7aHard(){
  const r=rand(0,2);
  if(r===0) return {en:'A submarine is 120 feet below sea level. Which integer represents this?',
    es:'Un submarino está 120 pies bajo el nivel del mar. ¿Qué entero representa esto?',
    answer:'−120',choices:shuf(['−120','120','−12','1,200'])};
  if(r===1){
    const [choices,choices_es]=shufParallel(
      ['−8 degrees','+8 degrees','8 degrees warmer','0 degrees'],
      ['−8 grados','+8 grados','8 grados más cálido','0 grados']);
    return {en:'The temperature dropped 8 degrees. Which best describes this change?',
      es:'La temperatura bajó 8 grados. ¿Cuál describe mejor este cambio?',
      answer:'−8 degrees',choices,choices_es};
  }
  const [choices,choices_es]=shufParallel(
    ['Owes $45','Has $45','Earned $45','Spent $4.50'],
    ['Debe $45','Tiene $45','Ganó $45','Gastó $4.50']);
  return {en:'A bank account has a balance of $−45. What does this mean?',
    es:'Una cuenta bancaria tiene saldo de $−45. ¿Qué significa esto?',
    answer:'Owes $45',choices,choices_es};
}

// ── u7b: Inequalities ────────────────────────────────────────
function u7bEasy(){
  const n=rand(2,10);
  const r=rand(0,2);
  if(r===0) return {en:`Which inequality means "x is greater than ${n}"?`,
    es:`¿Qué desigualdad significa "x es mayor que ${n}"?`,
    answer:`x > ${n}`,choices:shuf([`x > ${n}`,`x < ${n}`,`x = ${n}`,`x ≥ ${n}`])};
  if(r===1) return {en:`Which inequality means "x is at most ${n}"?`,
    es:`¿Qué desigualdad significa "x es como máximo ${n}"?`,
    answer:`x ≤ ${n}`,choices:shuf([`x ≤ ${n}`,`x ≥ ${n}`,`x < ${n}`,`x > ${n}`])};
  const [choices,choices_es]=shufParallel(
    ['Yes','No','They are equal','Cannot tell'],
    ['Sí','No','Son iguales','No se puede saber']);
  return {en:'Is −3 > −5?',es:'¿Es −3 > −5?',answer:'Yes',choices,choices_es};
}
function u7bMedium(){
  const n=rand(1,8);
  if(rand(0,1)===0){
    const answer=String(n+rand(1,4));
    return mkB(`Which value satisfies  x > ${n}?`,`¿Qué valor satisface  x > ${n}?`,
      answer,[String(n),String(n-1),String(n-2)]);
  }
  const a=rand(-5,5),b=rand(-5,5);
  const ans=a<b?'True':'False';
  const [choices,choices_es]=shufParallel(
    ['True','False','Cannot tell','Not enough info'],
    ['Verdadero','Falso','No se puede saber','No hay suficiente información']);
  return {en:`True or False:  ${a} < ${b}`,es:`Verdadero o Falso:  ${a} < ${b}`,
    answer:ans,choices,choices_es};
}
function u7bHard(){
  const cases=[
    {en:'A roller coaster requires riders to be at least 48 inches tall. Which inequality represents this?',
     es:'Una montaña rusa requiere que los pasajeros midan al menos 48 pulgadas. ¿Cuál desigualdad representa esto?',
     answer:'h ≥ 48',choices:shuf(['h ≥ 48','h > 48','h ≤ 48','h = 48'])},
    {en:'The speed limit is 65 mph. Write an inequality for allowed speeds s.',
     es:'El límite de velocidad es 65 mph. Escribe una desigualdad para velocidades permitidas s.',
     answer:'s ≤ 65',choices:shuf(['s ≤ 65','s < 65','s ≥ 65','s > 65'])},
    {en:'A bag can hold at most 20 pounds. Which values for weight w satisfy the inequality?',
     es:'Una bolsa puede contener como máximo 20 libras. ¿Cuáles valores de peso w satisfacen la desigualdad?',
     answer:'w ≤ 20',choices:shuf(['w ≤ 20','w < 20','w ≥ 20','w > 20'])},
  ];
  return pick(cases);
}

// ── u7c: The Coordinate Plane ────────────────────────────────

function u7cEasy(){
  const QUADS=[[1,1,'Quadrant I'],[-1,1,'Quadrant II'],[-1,-1,'Quadrant III'],[1,-1,'Quadrant IV']];
  return pick([
    ()=>{ const [sx,sy,quad]=pick(QUADS),x=sx*rand(1,8),y=sy*rand(1,8);
      const [choices,choices_es]=shufParallel(
        ['Quadrant I','Quadrant II','Quadrant III','Quadrant IV'],
        ['Cuadrante I','Cuadrante II','Cuadrante III','Cuadrante IV']);
      return {en:`The point (${x}, ${y}) is in which quadrant?`,
        es:`El punto (${x}, ${y}) está en qué cuadrante?`,
        answer:quad,choices,choices_es}; },
    ()=>{ const [sx,sy,quad]=pick(QUADS),x=sx*rand(1,8),y=sy*rand(1,8);
      const [choices,choices_es]=shufParallel(
        [`(${x}, ${y})`,`(${-x}, ${y})`,`(${x}, ${-y})`,`(${-x}, ${-y})`],
        [`(${x}, ${y})`,`(${-x}, ${y})`,`(${x}, ${-y})`,`(${-x}, ${-y})`]);
      return {en:`Which point lies in ${quad}?`,es:`¿Qué punto está en el ${quad.replace('Quadrant','Cuadrante')}?`,
        answer:`(${x}, ${y})`,choices,choices_es}; },
    ()=>{ const x=rand(1,8)*pick([1,-1]),y=rand(1,8)*pick([1,-1]);
      return mkB(`What is the reflection of (${x}, ${y}) across the x-axis?`,
                 `¿Cuál es el reflejo de (${x}, ${y}) sobre el eje x?`,
                 `(${x}, ${-y})`,[`(${-x}, ${y})`,`(${-x}, ${-y})`,`(${y}, ${x})`]); },
    ()=>{ const v=rand(1,8)*pick([1,-1]);
      const [choices,choices_es]=shufParallel(
        ['On the x-axis','On the y-axis','Quadrant I','Quadrant III'],
        ['En el eje x','En el eje y','Cuadrante I','Cuadrante III']);
      return {en:`Where is the point (${v}, 0)?`,es:`¿Dónde está el punto (${v}, 0)?`,
        answer:'On the x-axis',choices,choices_es}; },
  ])();
}
function u7cMedium(){
  if(rand(0,1)===0){
    const x=rand(-8,8),y=rand(-8,8);
    return {en:`A point is at x = ${x} and y = ${y}. What are its coordinates?`,
      es:`Un punto está en x = ${x} e y = ${y}. ¿Cuáles son sus coordenadas?`,
      answer:`(${x}, ${y})`,choices:shuf([`(${x}, ${y})`,`(${y}, ${x})`,`(${-x}, ${y})`,`(${x}, ${-y})`])};
  }
  return {en:`A point is 3 units to the right of the y-axis and 5 units below the x-axis. What are its coordinates?`,
    es:`Un punto está 3 unidades a la derecha del eje y y 5 unidades debajo del eje x. ¿Cuáles son sus coordenadas?`,
    answer:'(3, −5)',choices:shuf(['(3, −5)','(−5, 3)','(3, 5)','(−3, −5)'])};
}
function u7cHard(){
  const x=rand(1,7),y=rand(1,7);
  if(rand(0,1)===0){
    return {en:`What are the coordinates of (${x}, ${y}) reflected across the x-axis?`,
      es:`¿Cuáles son las coordenadas de (${x}, ${y}) reflejado sobre el eje x?`,
      answer:`(${x}, ${-y})`,choices:shuf([`(${x}, ${-y})`,`(${-x}, ${y})`,`(${-x}, ${-y})`,`(${y}, ${x})`])};
  }
  return {en:`What are the coordinates of (${x}, ${y}) reflected across the y-axis?`,
    es:`¿Cuáles son las coordenadas de (${x}, ${y}) reflejado sobre el eje y?`,
    answer:`(${-x}, ${y})`,choices:shuf([`(${-x}, ${y})`,`(${x}, ${-y})`,`(${-x}, ${-y})`,`(${y}, ${-x})`])};
}

// ── u7d: Common Factors & Multiples ──────────────────────────
function u7dEasy(){
  const pairs=[[12,8,4],[15,10,5],[18,12,6],[20,16,4],[24,18,6],[30,20,10],[14,21,7]];
  const [a,b,g]=pick(pairs);
  if(rand(0,1)===0) return mkB(`What is the GCF of ${a} and ${b}?`,`¿Cuál es el MCD de ${a} y ${b}?`,String(g),nearWrongs(g,3,2));
  const lcmPairs=[[4,6,12],[3,5,15],[4,8,8],[6,9,18],[5,10,10],[3,7,21]];
  const [x,y,l]=pick(lcmPairs);
  return mkB(`What is the LCM of ${x} and ${y}?`,`¿Cuál es el MCM de ${x} y ${y}?`,String(l),nearWrongs(l,3,3));
}
function u7dMedium(){
  if(rand(0,1)===0){
    const pairs=[[12,18,6],[20,30,10],[16,24,8],[15,25,5],[24,36,12]];
    const [a,b,g]=pick(pairs);
    return mkB(`What is the GCF of ${a} and ${b}?`,`¿Cuál es el MCD de ${a} y ${b}?`,String(g),nearWrongs(g,3,2));
  }
  const pairs=[[4,6,12],[6,8,24],[5,7,35],[8,12,24],[6,10,30]];
  const [a,b,l]=pick(pairs);
  return mkB(`What is the LCM of ${a} and ${b}?`,`¿Cuál es el MCM de ${a} y ${b}?`,String(l),nearWrongs(l,3,3));
}
function u7dHard(){
  const r=rand(0,2);
  if(r===0) return {en:'Tiles come in sizes of 6 cm and 9 cm. What is the smallest square floor that both tile sizes can cover exactly?',
    es:'Baldosas vienen en tamaños de 6 cm y 9 cm. ¿Cuál es el piso cuadrado más pequeño que ambos tamaños pueden cubrir exactamente?',
    answer:'18 cm',choices:shuf(['18 cm','9 cm','6 cm','54 cm'])};
  if(r===1){
    const [choices,choices_es]=shufParallel(
      ['12 minutes','24 minutes','6 minutes','10 minutes'],
      ['12 minutos','24 minutos','6 minutos','10 minutos']);
    return {en:'Two lights flash every 4 minutes and 6 minutes. How many minutes until they flash together again?',
      es:'Dos luces destellan cada 4 minutos y 6 minutos. ¿Cuántos minutos hasta que destellen juntas de nuevo?',
      answer:'12 minutes',choices,choices_es};
  }
  return {en:'Using the GCF, rewrite 24 + 36 as a product.',
    es:'Usando el MCD, reescribe 24 + 36 como producto.',
    answer:'12(2 + 3)',choices:shuf(['12(2 + 3)','6(4 + 6)','4(6 + 9)','24(1 + 1.5)'])};
}

// ── u8a: Data, Variability & Statistical Questions ───────────
function u8aEasy(){
  const statQ_en=['How tall are students in a 6th grade class?','How many books did students read last month?','How long does it take students to get to school?'];
  const statQ_es=['¿Cuánto miden los estudiantes de 6.° grado?','¿Cuántos libros leyeron los estudiantes el mes pasado?','¿Cuánto tiempo les toma a los estudiantes llegar a la escuela?'];
  const nonStatQ_en=['How tall is the Eiffel Tower?','What is 12 × 8?','When was the school built?'];
  const nonStatQ_es=['¿Qué altura tiene la Torre Eiffel?','¿Cuánto es 12 × 8?','¿Cuándo fue construida la escuela?'];
  const i=rand(0,2);
  if(rand(0,1)===0){
    const [choices,choices_es]=shufParallel(
      ['Yes — answers will vary','No — only one answer','Maybe','Cannot tell'],
      ['Sí — las respuestas varían','No — solo una respuesta','Tal vez','No se puede saber']);
    return {en:`Is this a statistical question? "${statQ_en[i]}"`,
      es:`¿Es esta una pregunta estadística? "${statQ_es[i]}"`,
      answer:'Yes — answers will vary',choices,choices_es};
  }
  const j=rand(0,2);
  const [choices,choices_es]=shufParallel(
    ['Yes — answers will vary','No — only one answer','Maybe','Depends on context'],
    ['Sí — las respuestas varían','No — solo una respuesta','Tal vez','Depende del contexto']);
  return {en:`Is this a statistical question? "${nonStatQ_en[j]}"`,
    es:`¿Es esta una pregunta estadística? "${nonStatQ_es[j]}"`,
    answer:'No — only one answer',choices,choices_es};
}
function u8aMedium(){
  const cases=[
    {en:'Which of these is a statistical question?',
     es:'¿Cuál de estas es una pregunta estadística?',
     a:'How much time do students spend on homework each night?',
     aEs:'¿Cuánto tiempo pasan los estudiantes haciendo tarea cada noche?',
     w:['How many days are in a week?','What is the capital of France?','How tall is Mt. Everest?'],
     wEs:['¿Cuántos días tiene una semana?','¿Cuál es la capital de Francia?','¿Qué altura tiene el Monte Everest?']},
    {en:'Which statement best describes variability in data?',
     es:'¿Cuál enunciado describe mejor la variabilidad en datos?',
     a:'Data values are spread out from each other',
     aEs:'Los valores de datos están dispersos entre sí',
     w:['All data values are the same','There is only one data point','Data is always normally distributed'],
     wEs:['Todos los valores son iguales','Solo hay un dato','Los datos siempre se distribuyen normalmente']},
  ];
  const c=pick(cases);
  const [choices,choices_es]=shufParallel([c.a,...c.w],[c.aEs,...c.wEs]);
  return {en:c.en,es:c.es,answer:c.a,choices,choices_es};
}
function u8aHard(){
  const cases=[
    {en:'A teacher records the scores of 30 students on a quiz. This is an example of:',
     es:'Un maestro registra las calificaciones de 30 estudiantes en un examen. Esto es un ejemplo de:',
     a:'Statistical data with variability',
     aEs:'Datos estadísticos con variabilidad',
     w:['A single observation','A non-statistical question','A constant value'],
     wEs:['Una sola observación','Una pregunta no estadística','Un valor constante']},
    {en:'You want to know the typical number of hours teens sleep. Which is the BEST statistical question?',
     es:'Quieres saber cuántas horas duermen típicamente los adolescentes. ¿Cuál es la MEJOR pregunta estadística?',
     a:'How many hours do teens in our school sleep on school nights?',
     aEs:'¿Cuántas horas duermen los adolescentes de nuestra escuela en noches de escuela?',
     w:['How many hours did I sleep last night?','Do teens sleep?','How much sleep is healthy?'],
     wEs:['¿Cuántas horas dormí anoche?','¿Duermen los adolescentes?','¿Cuánto sueño es saludable?']},
  ];
  const c=pick(cases);
  const [choices,choices_es]=shufParallel([c.a,...c.w],[c.aEs,...c.wEs]);
  return {en:c.en,es:c.es,answer:c.a,choices,choices_es};
}

// ── u8b: Dot Plots & Histograms ──────────────────────────────

function u8bEasy(){
  return pick([
    ()=>{ const mode=pick([2,3,4,5]);
      // Distinct non-mode values keep the mode unique.
      const rest=shuf([2,3,4,5,6,7].filter(v=>v!==mode));
      const sorted=[mode,mode,mode,rest[0],rest[1]].sort((a,b)=>a-b);
      return mkB(`A dot plot shows these values: ${sorted.join(', ')}. What is the mode?`,
        `Un diagrama de puntos muestra estos valores: ${sorted.join(', ')}. ¿Cuál es la moda?`,
        String(mode),[String(rest[0]),String(rest[1]),String(rest[2])]); },
    ()=>{ const vals=shuf([rand(1,4),rand(5,8),rand(9,12),rand(13,16),rand(17,20)]);
      const sorted=[...vals].sort((a,b)=>a-b);
      return mkB(`A dot plot shows: ${sorted.join(', ')}. What is the range?`,
        `Un diagrama de puntos muestra: ${sorted.join(', ')}. ¿Cuál es el rango?`,
        String(sorted[4]-sorted[0]),[String(sorted[4]),String(sorted[0]),String(sorted[4]+sorted[0])]); },
    ()=>{ const base=rand(2,6),vals=[base,base+1,base+2,base+3,base+4];
      const median=vals[2];
      return mkB(`A dot plot shows: ${vals.join(', ')}. What is the median?`,
        `Un diagrama de puntos muestra: ${vals.join(', ')}. ¿Cuál es la mediana?`,
        String(median),[String(vals[0]),String(vals[4]),String(median+1)]); },
    ()=>{ const n=rand(4,9),counts=[rand(1,4),rand(1,4),rand(1,4)];
      const total=counts.reduce((a,b)=>a+b,0);
      return mkB(`A dot plot has ${counts[0]} dots at ${n}, ${counts[1]} at ${n+1} and ${counts[2]} at ${n+2}. How many values are there in all?`,
        `Un diagrama de puntos tiene ${counts[0]} puntos en ${n}, ${counts[1]} en ${n+1} y ${counts[2]} en ${n+2}. ¿Cuántos valores hay en total?`,
        String(total),nearWrongs(total,3,2)); },
  ])();
}

function u8bMedium(){
  const BINS=['1–5','6–10','11–15','16–20'];
  const spread=()=>{ const f=[rand(2,8),rand(5,12),rand(3,9),rand(1,5)];
    const i=f.indexOf(Math.max(...f));
    const runnerUp=Math.max(...f.filter((_,j)=>j!==i));
    if(f[i]===runnerUp) f[i]=runnerUp+1;      // a tie makes two answers correct
    return {f,i}; };
  return pick([
    ()=>{ const {f,i}=spread();
      return {en:`A histogram shows: ${BINS.map((b,j)=>b+': '+f[j]+' students').join(', ')}. Which interval has the most students?`,
        es:`Un histograma muestra: ${BINS.map((b,j)=>b+': '+f[j]+' estudiantes').join(', ')}. ¿Qué intervalo tiene más estudiantes?`,
        answer:BINS[i],choices:shuf(BINS)}; },
    ()=>{ const {f}=spread();
      const least=f.indexOf(Math.min(...f));
      const runnerUp=Math.min(...f.filter((_,j)=>j!==least));
      if(f[least]===runnerUp) f[least]=runnerUp-1;
      return {en:`A histogram shows: ${BINS.map((b,j)=>b+': '+f[j]+' students').join(', ')}. Which interval has the fewest students?`,
        es:`Un histograma muestra: ${BINS.map((b,j)=>b+': '+f[j]+' estudiantes').join(', ')}. ¿Qué intervalo tiene menos estudiantes?`,
        answer:BINS[f.indexOf(Math.min(...f))],choices:shuf(BINS)}; },
    ()=>{ const {f}=spread();
      const total=f.reduce((a,b)=>a+b,0);
      return mkB(`A histogram shows: ${BINS.map((b,j)=>b+': '+f[j]+' students').join(', ')}. How many students were surveyed?`,
        `Un histograma muestra: ${BINS.map((b,j)=>b+': '+f[j]+' estudiantes').join(', ')}. ¿Cuántos estudiantes fueron encuestados?`,
        String(total),nearWrongs(total,3,4)); },
    ()=>{ const {f}=spread();
      const upper=f[2]+f[3];
      return mkB(`A histogram shows: ${BINS.map((b,j)=>b+': '+f[j]+' students').join(', ')}. How many scored 11 or more?`,
        `Un histograma muestra: ${BINS.map((b,j)=>b+': '+f[j]+' estudiantes').join(', ')}. ¿Cuántos obtuvieron 11 o más?`,
        String(upper),nearWrongs(upper,3,3)); },
  ])();
}

function u8bHard(){
  return pick([
    ()=>{ const c=rand(4,9);
      // Cluster the data around c instead of shipping one fixed array.
      const vals=[c-2,c,c,c+1,c+1,c+1,c+2,c+3,c-1,c+4].sort((a,b)=>a-b);
      const [choices,choices_es]=shufParallel(
        [`Around ${c-1}–${c+2}`,`Around ${c-6}–${c-4}`,`Around ${c+5}–${c+7}`,'Equally spread'],
        [`Alrededor de ${c-1}–${c+2}`,`Alrededor de ${c-6}–${c-4}`,`Alrededor de ${c+5}–${c+7}`,'Igualmente distribuido']);
      return {en:`A dot plot shows: ${vals.join(', ')}. Where does the data CLUSTER?`,
        es:`Un diagrama de puntos muestra: ${vals.join(', ')}. ¿Dónde se AGRUPA el dato?`,
        answer:`Around ${c-1}–${c+2}`,choices,choices_es}; },
    ()=>{ const c=rand(5,9),out=c+rand(9,14);
      const vals=[c-1,c,c,c+1,c+1,c+2,out].sort((a,b)=>a-b);
      return mkB(`A dot plot shows: ${vals.join(', ')}. Which value is the outlier?`,
        `Un diagrama de puntos muestra: ${vals.join(', ')}. ¿Cuál valor es el atípico?`,
        String(out),[String(c),String(c-1),String(c+2)]); },
    ()=>{ const c=rand(4,8);
      const vals=[c,c,c+1,c+1,c+1,c+2,c+2].sort((a,b)=>a-b);
      const [choices,choices_es]=shufParallel(
        ['Fairly symmetric','Strongly skewed left','Strongly skewed right','Two separate clusters'],
        ['Bastante simétrico','Muy sesgado a la izquierda','Muy sesgado a la derecha','Dos grupos separados']);
      return {en:`A dot plot shows: ${vals.join(', ')}. How would you describe its shape?`,
        es:`Un diagrama de puntos muestra: ${vals.join(', ')}. ¿Cómo describirías su forma?`,
        answer:'Fairly symmetric',choices,choices_es}; },
    ()=>{ const c=rand(4,8),out=c+rand(10,15);
      const vals=[c,c,c+1,c+1,c+2,out];
      const noOut=[c,c,c+1,c+1,c+2];
      const [choices,choices_es]=shufParallel(
        ['The mean','The median','The mode','The range'],
        ['La media','La mediana','La moda','El rango']);
      return {en:`A dot plot shows: ${vals.join(', ')}. The value ${out} is far from the rest. Which measure of centre does it pull the most?`,
        es:`Un diagrama de puntos muestra: ${vals.join(', ')}. El valor ${out} está lejos del resto. ¿Qué medida de centro afecta más?`,
        answer:'The mean',choices,choices_es}; },
  ])();
}

// ── u8c: Mean and MAD ────────────────────────────────────────
function u8cEasy(){
  const nums=Array.from({length:rand(4,6)},()=>rand(2,20));
  const sum=nums.reduce((a,b)=>a+b,0);
  const mean=Math.round(sum/nums.length*10)/10;
  if(rand(0,1)===0) return mkB(`Find the mean of:  ${nums.join(', ')}`,`Halla la media de:  ${nums.join(', ')}`,String(mean),nearWrongs(mean,3,3));
  const base=rand(2,12);
  // Draw the other values distinct from each other and from the mode: two equal
  // extras made the set bimodal (two correct answers), and an extra equal to the
  // mode turned a distractor into the answer.
  const pool=shuf([2,3,4,5,6,7,8,9,10,11,12].filter(v=>v!==base));
  const modeNums=shuf([base,base,pool[0],pool[1]]);
  return mkB(`Find the mode of:  ${modeNums.join(', ')}`,`Halla la moda de:  ${modeNums.join(', ')}`,String(base),[String(pool[0]),String(pool[1]),String(pool[2])]);
}
function u8cMedium(){
  // MAD: mean absolute deviation
  const data=[rand(4,8),rand(4,8),rand(4,8),rand(4,8),rand(4,8)];
  const mean=data.reduce((a,b)=>a+b,0)/data.length;
  if(!Number.isInteger(mean)) return u8cEasy();
  const mad=data.map(v=>Math.abs(v-mean)).reduce((a,b)=>a+b,0)/data.length;
  if(!Number.isInteger(mad)) return u8cEasy();
  return mkB(`Data: ${data.join(', ')}. The mean is ${mean}. What is the Mean Absolute Deviation (MAD)?`,
    `Datos: ${data.join(', ')}. La media es ${mean}. ¿Cuál es la Desviación Absoluta Media (DAM)?`,
    String(mad),nearWrongs(mad,3,2));
}
function u8cHard(){
  const r=rand(0,2);
  if(r===0){
    const [choices,choices_es]=shufParallel(
      ['Class A','Class B','They are the same','Cannot tell'],
      ['Clase A','Clase B','Son iguales','No se puede saber']);
    return {en:'Class A has a mean of 80 and MAD of 2. Class B has a mean of 80 and MAD of 10. Which class has more consistent scores?',
      es:'La clase A tiene media de 80 y DAM de 2. La clase B tiene media de 80 y DAM de 10. ¿Qué clase tiene calificaciones más consistentes?',
      answer:'Class A',choices,choices_es};
  }
  if(r===1){
    const [choices,choices_es]=shufParallel(
      ['All values are the same','There is no data','The mean is 0','The data is very spread out'],
      ['Todos los valores son iguales','No hay datos','La media es 0','Los datos están muy dispersos']);
    return {en:'What does a MAD of 0 tell you about a data set?',
      es:'¿Qué indica una DAM de 0 sobre un conjunto de datos?',
      answer:'All values are the same',choices,choices_es};
  }
  return mkB('A data set has values {10, 10, 20, 20}. What is the mean?',
    'Un conjunto de datos tiene los valores {10, 10, 20, 20}. ¿Cuál es la media?',
    '15',['10','20','12.5']);
}

// ── u8d: Median and IQR ──────────────────────────────────────
function u8dEasy(){
  if(rand(0,1)===0){
    const nums=Array.from({length:5},()=>rand(2,20));
    const sorted=[...nums].sort((a,b)=>a-b);
    return mkB(`Find the median of:  ${nums.join(', ')}`,`Halla la mediana de:  ${nums.join(', ')}`,String(sorted[2]),nearWrongs(sorted[2],3,3));
  }
  const nums=Array.from({length:rand(4,6)},()=>rand(2,25));
  const range=Math.max(...nums)-Math.min(...nums);
  return mkB(`Find the range of:  ${nums.join(', ')}`,`Halla el rango de:  ${nums.join(', ')}`,String(range),nearWrongs(range,3,3));
}
function u8dMedium(){
  const lo=rand(1,5),q1=lo+rand(1,4),mid=q1+rand(1,4),q3=mid+rand(1,4),hi=q3+rand(1,4);
  const set=[lo,lo+1,q1,mid,q3,q3+1,hi].sort((a,b)=>a-b);
  const IQR=set[5]-set[1];
  if(rand(0,1)===0) return mkB(`For: ${set.join(', ')}  — what is the IQR?`,`Para: ${set.join(', ')}  — ¿cuál es el RIC?`,String(IQR),nearWrongs(IQR,3,3));
  return mkB(`For: ${set.join(', ')}  — what is Q1 (the lower quartile)?`,`Para: ${set.join(', ')}  — ¿cuál es Q1 (el cuartil inferior)?`,String(set[1]),nearWrongs(set[1],3,2));
}
function u8dHard(){
  const r=rand(0,2);
  if(r===0){
    const [choices,choices_es]=shufParallel(
      ['Median','Mean','Mode','Range'],
      ['Mediana','Media','Moda','Rango']);
    return {en:'A data set has one very large outlier. Which measure of center is LEAST affected?',
      es:'Un conjunto de datos tiene un valor atípico muy grande. ¿Qué medida de tendencia central se ve MENOS afectada?',
      answer:'Median',choices,choices_es};
  }
  if(r===1) return mkB('The IQR of a data set is 8. Q1 = 12. What is Q3?',
    'El RIC de un conjunto de datos es 8. Q1 = 12. ¿Cuál es Q3?',
    '20',['4','8','6']);
  const [choices,choices_es]=shufParallel(
    ['Mean','Median','Mode','Range'],
    ['Media','Mediana','Moda','Rango']);
  return {en:'Which measure of center uses ALL values in its calculation?',
    es:'¿Qué medida de tendencia central usa TODOS los valores en su cálculo?',
    answer:'Mean',choices,choices_es};
}

// ── u8z: Let's Put it to Work (u8 mix) ───────────────────────
function u8zEasy()  { return pick([u8aEasy,u8bEasy,u8cEasy,u8dEasy])(); }
function u8zMedium(){ return pick([u8aMedium,u8bMedium,u8cMedium,u8dMedium])(); }
function u8zHard()  { return pick([u8aHard,u8bHard,u8cHard,u8dHard])(); }

// ── u9a: Making Connections (cross-unit mixed review) ────────
const U9_POOL=['u1a','u1b','u1c','u1e','u1f','u2a','u2b','u2d','u2e','u3a','u3b','u3c','u3d','u4a','u4b','u4c','u5a','u5b','u5c','u5d','u6a','u6b','u6c','u6d','u7a','u7b','u7c','u7d','u8c','u8d'];
function u9aEasy()  { const id=pick(U9_POOL); return ({u1a:u1aEasy,u1b:u1bEasy,u1c:u1cEasy,u1e:u1eEasy,u1f:u1fEasy,u2a:u2aEasy,u2b:u2bEasy,u2d:u2dEasy,u2e:u2eEasy,u3a:u3aEasy,u3b:u3bEasy,u3c:u3cEasy,u3d:u3dEasy,u4a:u4aEasy,u4b:u4bEasy,u4c:u4cEasy,u5a:u5aEasy,u5b:u5bEasy,u5c:u5cEasy,u5d:u5dEasy,u6a:u6aEasy,u6b:u6bEasy,u6c:u6cEasy,u6d:u6dEasy,u7a:u7aEasy,u7b:u7bEasy,u7c:u7cEasy,u7d:u7dEasy,u8c:u8cEasy,u8d:u8dEasy})[id](); }
function u9aMedium(){ const id=pick(U9_POOL); return ({u1a:u1aMedium,u1b:u1bMedium,u1c:u1cMedium,u1e:u1eMedium,u1f:u1fMedium,u2a:u2aMedium,u2b:u2bMedium,u2d:u2dMedium,u2e:u2eMedium,u3a:u3aMedium,u3b:u3bMedium,u3c:u3cMedium,u3d:u3dMedium,u4a:u4aMedium,u4b:u4bMedium,u4c:u4cMedium,u5a:u5aMedium,u5b:u5bMedium,u5c:u5cMedium,u5d:u5dMedium,u6a:u6aMedium,u6b:u6bMedium,u6c:u6cMedium,u6d:u6dMedium,u7a:u7aMedium,u7b:u7bMedium,u7c:u7cMedium,u7d:u7dMedium,u8c:u8cMedium,u8d:u8dMedium})[id](); }
function u9aHard()  { const id=pick(U9_POOL); return ({u1a:u1aHard,u1b:u1bHard,u1c:u1cHard,u1e:u1eHard,u1f:u1fHard,u2a:u2aHard,u2b:u2bHard,u2d:u2dHard,u2e:u2eHard,u3a:u3aHard,u3b:u3bHard,u3c:u3cHard,u3d:u3dHard,u4a:u4aHard,u4b:u4bHard,u4c:u4cHard,u5a:u5aHard,u5b:u5bHard,u5c:u5cHard,u5d:u5dHard,u6a:u6aHard,u6b:u6bHard,u6c:u6cHard,u6d:u6dHard,u7a:u7aHard,u7b:u7bHard,u7c:u7cHard,u7d:u7dHard,u8c:u8cHard,u8d:u8dHard})[id](); }

// ═══════════════════════════════════════════
// CMAS-STYLE QUESTION GENERATORS
// Multi-select (MS) and short-answer (SA) questions
// mapped to CMAS reporting categories
// ═══════════════════════════════════════════

// ─── Unit 1 · Geometry (G) ───────────────────────────────────
function u1CMAS(diff){
  if(diff===0){
    if(rand(0,1)===0){
      const w=rand(3,9),h=rand(3,9);
      return mkMS(
        `A rectangle is ${w} cm wide and ${h} cm tall. Select ALL true statements.`,
        `Un rectángulo mide ${w} cm de ancho y ${h} cm de alto. Selecciona TODAS las afirmaciones verdaderas.`,
        [`Area = ${w*h} cm²`,`Perimeter = ${2*(w+h)} cm`],
        shuf([`Area = ${w*h} cm²`,`Perimeter = ${2*(w+h)} cm`,`Area = ${w+h} cm²`,`Perimeter = ${w*h} cm`]),
        'G');
    }
    const b=rand(2,8)*2,h=rand(3,8);
    return mkSA(
      `A triangle has base ${b} cm and height ${h} cm. What is its area in cm²?`,
      `Un triángulo tiene base ${b} cm y altura ${h} cm. ¿Cuál es su área en cm²?`,
      b*h/2,'G');
  }
  if(diff===1){
    if(rand(0,1)===0){
      const l=rand(2,6),w=rand(2,5),h=rand(2,5);
      const sa=2*(l*w+l*h+w*h);
      return mkMS(
        `A rectangular box is ${l} cm × ${w} cm × ${h} cm. Select ALL true statements.`,
        `Una caja rectangular mide ${l} cm × ${w} cm × ${h} cm. Selecciona TODAS las afirmaciones verdaderas.`,
        [`Surface area = ${sa} cm²`,`The box has 6 faces`],
        shuf([`Surface area = ${sa} cm²`,`The box has 6 faces`,`Surface area = ${l*w*h} cm³`,`The box has 8 faces`]),
        'G');
    }
    const b=rand(4,14),h=rand(3,10);
    return mkSA(
      `A parallelogram has base ${b} cm and height ${h} cm. What is its area in cm²?`,
      `Un paralelogramo tiene base ${b} cm y altura ${h} cm. ¿Cuál es su área en cm²?`,
      b*h,'G');
  }
  if(rand(0,1)===0){
    const b1=rand(5,10),b2=rand(2,b1-2),h=rand(3,8);
    const area=(b1+b2)*h/2;
    return mkMS(
      `A trapezoid has bases ${b1} cm and ${b2} cm and height ${h} cm. Select ALL expressions equal to its area.`,
      `Un trapezoide tiene bases ${b1} cm y ${b2} cm y altura ${h} cm. Selecciona TODAS las expresiones iguales a su área.`,
      [`${area} cm²`,`(${b1} + ${b2}) × ${h} ÷ 2 cm²`],
      shuf([`${area} cm²`,`(${b1} + ${b2}) × ${h} ÷ 2 cm²`,`${b1*h} cm²`,`${(b1+b2)*h} cm²`]),
      'G');
  }
  const l=rand(2,6),w=rand(2,5),h=rand(2,5);
  return mkSA(
    `What is the surface area of a rectangular box that is ${l} cm × ${w} cm × ${h} cm?`,
    `¿Cuál es el área de superficie de una caja rectangular de ${l} cm × ${w} cm × ${h} cm?`,
    2*(l*w+l*h+w*h),'G');
}

// ─── Unit 2 · Ratios & Proportional Relationships (RP) ───────
function u2CMAS(diff){
  if(diff===0){
    if(rand(0,1)===0){
      const a=rand(1,5),b=rand(1,5),m2=rand(2,4),m3=rand(5,9);
      return mkMS(
        `Which ratios are equivalent to ${a}:${b}? Select ALL that apply.`,
        `¿Cuáles razones son equivalentes a ${a}:${b}? Selecciona TODAS las que aplican.`,
        [`${a*m2}:${b*m2}`,`${a*m3}:${b*m3}`],
        shuf([`${a*m2}:${b*m2}`,`${a*m3}:${b*m3}`,`${a+1}:${b}`,`${a}:${b+1}`]),
        'RP');
    }
    const a=rand(2,6),b=rand(2,6),m=rand(2,5);
    return mkSA(
      `The ratio of apples to oranges is ${a}:${b}. If there are ${a*m} apples, how many oranges are there?`,
      `La razón de manzanas a naranjas es ${a}:${b}. Si hay ${a*m} manzanas, ¿cuántas naranjas hay?`,
      b*m,'RP');
  }
  if(diff===1){
    if(rand(0,1)===0){
      const r1=rand(2,4),r2=rand(2,4),mult=rand(2,4);
      const total=(r1+r2)*mult,part1=r1*mult;
      return mkMS(
        `The ratio of boys to girls is ${r1}:${r2}. There are ${total} students total. Select ALL true statements.`,
        `La razón de niños a niñas es ${r1}:${r2}. Hay ${total} estudiantes en total. Selecciona TODAS las afirmaciones verdaderas.`,
        [`There are ${part1} boys`,`There are ${total-part1} girls`],
        shuf([`There are ${part1} boys`,`There are ${total-part1} girls`,`There are ${r1} boys`,`There are ${r2} girls`]),
        'RP');
    }
    const a=rand(2,5),b=rand(2,5),m=rand(2,4);
    return mkSA(
      `A ratio table uses the rule ${a} → ${b}. What value pairs with ${a*m}?`,
      `Una tabla de razones usa la regla ${a} → ${b}. ¿Qué valor corresponde a ${a*m}?`,
      b*m,'RP');
  }
  if(rand(0,1)===0){
    const a=rand(2,5),b=rand(2,6),m2=rand(2,4),m3=rand(5,9);
    return mkMS(
      `A ratio table uses the rule ${a} → ${b}. Select ALL pairs that belong in this table.`,
      `Una tabla de razones usa la regla ${a} → ${b}. Selecciona TODOS los pares que pertenecen a esta tabla.`,
      [`${a*m2} → ${b*m2}`,`${a*m3} → ${b*m3}`],
      shuf([`${a*m2} → ${b*m2}`,`${a*m3} → ${b*m3}`,`${a+1} → ${b+1}`,`${a*m2} → ${b*m2+1}`]),
      'RP');
  }
  const r1=rand(2,4),r2=rand(3,6),mult=rand(3,6);
  return mkSA(
    `The ratio of red beads to blue beads is ${r1}:${r2}. There are ${(r1+r2)*mult} beads in all. How many are red?`,
    `La razón de cuentas rojas a azules es ${r1}:${r2}. Hay ${(r1+r2)*mult} cuentas en total. ¿Cuántas son rojas?`,
    r1*mult,'RP');
}

// ─── Unit 3 · Ratios & Proportional Relationships (RP) ───────
function u3CMAS(diff){
  if(diff===0){
    if(rand(0,1)===0){
      const p=pick([10,20,25,50]),base=rand(2,9)*10;
      const ans=base*p/100;
      return mkMS(
        `${p}% of ${base} = ? Select ALL equivalent expressions.`,
        `${p}% de ${base} = ? Selecciona TODAS las expresiones equivalentes.`,
        [`${ans}`,`${base} × ${p}/100`],
        shuf([`${ans}`,`${base} × ${p}/100`,`${ans+base}`,`${p} × ${base}`]),
        'RP');
    }
    const p=pick([10,20,25,50]),base=rand(2,9)*10;
    return mkSA(`What is ${p}% of ${base}?`,`¿Cuánto es el ${p}% de ${base}?`,base*p/100,'RP');
  }
  if(diff===1){
    if(rand(0,1)===0){
      const speed=rand(3,8)*10,hrs=rand(2,4);
      return mkMS(
        `A car travels at ${speed} miles per hour. Select ALL true statements.`,
        `Un automóvil viaja a ${speed} millas por hora. Selecciona TODAS las afirmaciones verdaderas.`,
        [`In ${hrs} hours it travels ${speed*hrs} miles`,`In 1 hour it travels ${speed} miles`],
        shuf([`In ${hrs} hours it travels ${speed*hrs} miles`,`In 1 hour it travels ${speed} miles`,
              `In ${hrs} hours it travels ${speed*(hrs+1)} miles`,`In 2 hours it travels ${speed} miles`]),
        'RP');
    }
    const total=rand(2,4)*25,p=pick([20,25,40,50]);
    return mkSA(
      `${p}% of a class of ${total} students walked to school. How many walked?`,
      `El ${p}% de una clase de ${total} estudiantes caminaron a la escuela. ¿Cuántos caminaron?`,
      total*p/100,'RP');
  }
  if(rand(0,1)===0){
    const base=rand(4,8)*10,p=pick([10,20,25]);
    const afterInc=base+base*p/100;
    return mkMS(
      `A price of $${base} increases by ${p}%. Select ALL true statements.`,
      `Un precio de $${base} aumenta un ${p}%. Selecciona TODAS las afirmaciones verdaderas.`,
      [`The new price is $${afterInc}`,`The increase is $${base*p/100}`],
      shuf([`The new price is $${afterInc}`,`The increase is $${base*p/100}`,
            `The new price is $${base+p}`,`The increase is $${base*p}`]),
      'RP');
  }
  const base2=pick([40,50,60,80,100,200]),p2=pick([15,30,35,45,60,70]);
  return mkSA(`What is ${p2}% of ${base2}?`,`¿Cuánto es el ${p2}% de ${base2}?`,base2*p2/100,'RP');
}

// ─── Unit 4 · The Number System (NS) — Dividing Fractions ────
function u4CMAS(diff){
  if(diff===0){
    if(rand(0,1)===0){
      const n=rand(2,6),d=rand(2,5);
      return mkMS(
        `Which expressions are equal to ${n} ÷ (1/${d})? Select ALL that apply.`,
        `¿Cuáles expresiones son iguales a ${n} ÷ (1/${d})? Selecciona TODAS las que aplican.`,
        [`${n} × ${d}`,`${n*d}`],
        shuf([`${n} × ${d}`,`${n*d}`,`${n} ÷ ${d}`,`${n} × (1/${d})`]),
        'NS');
    }
    const total=rand(2,8),d=rand(2,5);
    return mkSA(
      `You have ${total} cups of rice. Each serving is 1/${d} cup. How many servings do you have?`,
      `Tienes ${total} tazas de arroz. Cada porción es 1/${d} de taza. ¿Cuántas porciones tienes?`,
      total*d,'NS');
  }
  if(diff===1){
    if(rand(0,1)===0){
      const a=rand(2,4),b=rand(2,5),mult=rand(1,3);
      const n=a*mult,ans=n*b/a;
      return mkMS(
        `Select ALL expressions equal to ${n} ÷ (${a}/${b}).`,
        `Selecciona TODAS las expresiones iguales a ${n} ÷ (${a}/${b}).`,
        [`${n} × (${b}/${a})`,`${ans}`],
        shuf([`${n} × (${b}/${a})`,`${ans}`,`${n} × (${a}/${b})`,`${a*b}`]),
        'NS');
    }
    const pieces=rand(2,5),a=rand(2,3),b=rand(3,5);
    const totalNum=pieces*a;
    return mkSA(
      `A ribbon is ${totalNum}/${b} meters long. It is cut into pieces each ${a}/${b} meters long. How many pieces are there?`,
      `Una cinta mide ${totalNum}/${b} metros. Se corta en piezas de ${a}/${b} metros. ¿Cuántas piezas hay?`,
      pieces,'NS');
  }
  if(rand(0,1)===0){
    const a=rand(2,4),b=rand(2,3),c=rand(2,3),d2=rand(2,4);
    const numAns=a*d2,denAns=b*c,g2=gcd(numAns,denAns);
    const reduced=(denAns/g2===1)?`${numAns/g2}`:`${numAns/g2}/${denAns/g2}`;
    const unreduced=`${numAns}/${denAns}`;
    const correct=(reduced===unreduced)?[reduced]:[reduced,unreduced];
    const wrongA=`${a*c}/${b*d2}`,wrongB=`${b*d2}/${a*c}`;
    const pool=[...new Set([...correct,wrongA,wrongB])];
    while(pool.length<4) pool.push(`${rand(2,7)}/${rand(2,5)}`);
    const allChoices=shuf(pool).slice(0,4);
    return mkMS(
      `${a}/${b} ÷ ${c}/${d2} = ? Select ALL equivalent answers.`,
      `${a}/${b} ÷ ${c}/${d2} = ? Selecciona TODAS las respuestas equivalentes.`,
      correct.filter(v=>allChoices.includes(v)),
      allChoices,'NS');
  }
  const a2=rand(2,3),b2=rand(3,5),mult2=rand(2,4);
  return mkSA(
    `How many groups of ${a2}/${b2} are in ${a2*mult2}?`,
    `¿Cuántos grupos de ${a2}/${b2} hay en ${a2*mult2}?`,
    a2*mult2*b2/a2,'NS');
}

// ─── Unit 5 · The Number System (NS) — Arithmetic in Base Ten ─
function u5CMAS(diff){
  if(diff===0){
    if(rand(0,1)===0){
      const lo=rand(1,7),hi=lo+rand(2,4),mid=lo+1,tenths=rand(2,8);
      return mkMS(
        `Which numbers are between ${lo} and ${hi}? Select ALL that apply.`,
        `¿Cuáles números están entre ${lo} y ${hi}? Selecciona TODOS los que aplican.`,
        [`${mid}`,`${lo}.${tenths}`],
        shuf([`${mid}`,`${lo}.${tenths}`,`${hi}.${rand(1,5)}`,`${lo-1}`]),
        'NS');
    }
    const a=rand(1,7),at=rand(1,9),b=rand(1,6),bt=rand(1,9);
    const sum=Math.round((a+at/10+b+bt/10)*10)/10;
    return mkSA(`${a}.${at} + ${b}.${bt} = ?`,`${a}.${at} + ${b}.${bt} = ?`,sum.toFixed(1),'NS');
  }
  if(diff===1){
    if(rand(0,1)===0){
      const a=rand(2,8),at=rand(1,9),m=rand(2,5);
      const prod=Math.round((a+at/10)*m*10)/10;
      return mkMS(
        `${a}.${at} × ${m} = ? Select ALL true statements.`,
        `${a}.${at} × ${m} = ? Selecciona TODAS las afirmaciones verdaderas.`,
        [`Product = ${prod.toFixed(1)}`,`This equals adding ${a}.${at} a total of ${m} times`],
        shuf([`Product = ${prod.toFixed(1)}`,`This equals adding ${a}.${at} a total of ${m} times`,
              `Product = ${(prod+1).toFixed(1)}`,`Product = ${(a*m).toFixed(1)}`]),
        'NS');
    }
    const a=rand(2,8),at=rand(1,9),m=rand(2,5);
    const prod=Math.round((a+at/10)*m*10)/10;
    return mkSA(`${a}.${at} × ${m} = ?`,`${a}.${at} × ${m} = ?`,prod.toFixed(1),'NS');
  }
  if(rand(0,1)===0){
    const div=pick([2,4,5,8,25]),mult=rand(2,9),dividend=div*mult;
    return mkMS(
      `${dividend} ÷ ${div} = ? Select ALL equivalent answers.`,
      `${dividend} ÷ ${div} = ? Selecciona TODAS las respuestas equivalentes.`,
      [`${mult}`,`${dividend}/${div}`],
      shuf([`${mult}`,`${dividend}/${div}`,`${mult+1}`,`${dividend-div}`]),
      'NS');
  }
  const big=rand(5,12),bigt=rand(2,9),small=rand(1,big-1),smalt=rand(1,9);
  const diff2=Math.round((big+bigt/10-(small+smalt/10))*10)/10;
  return mkSA(
    `${big}.${bigt} − ${small}.${smalt} = ?`,
    `${big}.${bigt} − ${small}.${smalt} = ?`,
    diff2.toFixed(1),'NS');
}

// ─── Unit 6 · Expressions & Equations (EE) ───────────────────
function u6CMAS(diff){
  if(diff===0){
    if(rand(0,1)===0){
      const a=rand(2,6),b=rand(1,5),x=rand(3,8);
      const val=a*x+b;
      // Two correct: ax+b and an equivalent form (a-1)x+(b+x) = same value
      // Two wrong:  ax+(b+1) and (a+1)x+b — differ by ±x from val
      return mkMS(
        `When x = ${x}, which expressions equal ${val}? Select ALL that apply.`,
        `Cuando x = ${x}, ¿cuáles expresiones son iguales a ${val}? Selecciona TODAS las que aplican.`,
        [`${a}x + ${b}`,`${a-1}x + ${b+x}`],
        shuf([`${a}x + ${b}`,`${a-1}x + ${b+x}`,`${a}x + ${b+1}`,`${a+1}x + ${b}`]),
        'EE');
    }
    const a=rand(2,9),b=rand(1,8),x=rand(2,9);
    return mkSA(`Evaluate ${a}x + ${b} when x = ${x}.`,`Evalúa ${a}x + ${b} cuando x = ${x}.`,a*x+b,'EE');
  }
  if(diff===1){
    if(rand(0,1)===0){
      const a=rand(2,9),x=rand(2,9);
      return mkMS(
        `Which values of x make x + ${a} = ${x+a} true? Select ALL that apply.`,
        `¿Cuáles valores de x hacen verdadera x + ${a} = ${x+a}? Selecciona TODOS.`,
        [`x = ${x}`],
        shuf([`x = ${x}`,`x = ${x+1}`,`x = ${x-1>0?x-1:x+2}`,`x = ${x+a}`]),
        'EE');
    }
    const a=rand(2,9),x=rand(2,12);
    return mkSA(`Solve:   x + ${a} = ${x+a}`,`Resuelve:   x + ${a} = ${x+a}`,x,'EE');
  }
  if(rand(0,1)===0){
    const sol=rand(2,9),a=rand(2,6),b=rand(1,5);
    const c=a*sol+b;
    return mkMS(
      `Which equations have x = ${sol} as a solution? Select ALL that apply.`,
      `¿Cuáles ecuaciones tienen x = ${sol} como solución? Selecciona TODAS las que aplican.`,
      [`${a}x + ${b} = ${c}`,`${a}x = ${c-b}`],
      shuf([`${a}x + ${b} = ${c}`,`${a}x = ${c-b}`,`${a}x + ${b} = ${c+a}`,`x + ${sol} = ${c}`]),
      'EE');
  }
  const a=rand(2,6),b=rand(1,8),x=rand(2,9);
  return mkSA(`Solve:   ${a}x + ${b} = ${a*x+b}`,`Resuelve:   ${a}x + ${b} = ${a*x+b}`,x,'EE');
}

// ─── Unit 7 · The Number System (NS) — Rational Numbers ──────
function u7CMAS(diff){
  if(diff===0){
    if(rand(0,1)===0){
      const n1=-rand(2,8),n2=-rand(1,5),p1=rand(1,8),p2=rand(2,9);
      return mkMS(
        `Which of these are negative numbers? Select ALL that apply.`,
        `¿Cuáles de estos son números negativos? Selecciona TODOS los que aplican.`,
        [String(n1),String(n2)],
        shuf([String(n1),String(n2),String(p1),String(p2)]),
        'NS');
    }
    const n=rand(2,12);
    return mkSA(`What is |−${n}|?`,`¿Cuánto es |−${n}|?`,n,'NS');
  }
  if(diff===1){
    if(rand(0,1)===0){
      const lo=-rand(3,6),hi=rand(3,6);
      const m1=rand(1,hi-1),m2=-rand(1,Math.abs(lo)-1);
      const out1=hi+rand(1,4),out2=lo-rand(1,3);
      return mkMS(
        `Which numbers are between ${lo} and ${hi} on a number line? Select ALL that apply.`,
        `¿Cuáles números están entre ${lo} y ${hi} en una recta numérica? Selecciona TODOS los que aplican.`,
        [String(m1),String(m2)],
        shuf([String(m1),String(m2),String(out1),String(out2)]),
        'NS');
    }
    const a=-rand(1,8),b=rand(1,8);
    return mkSA(
      `What is the distance between ${a} and ${b} on a number line?`,
      `¿Cuál es la distancia entre ${a} y ${b} en una recta numérica?`,
      Math.abs(b-a),'NS');
  }
  if(rand(0,1)===0){
    const a=-rand(1,8),c=rand(1,8),d=-rand(1,7);
    return mkMS(
      `Which inequalities are true? Select ALL that apply.`,
      `¿Cuáles desigualdades son verdaderas? Selecciona TODAS las que aplican.`,
      [`${a} < ${c}`,`${d} < ${c}`],
      shuf([`${a} < ${c}`,`${d} < ${c}`,`${c} < ${a}`,`${d} > ${c}`]),
      'NS');
  }
  const a=-rand(2,8),b=rand(1,6);
  return mkSA(`${a} + ${b} = ?`,`${a} + ${b} = ?`,a+b,'NS');
}

// ─── Unit 8 · Statistics & Probability (SP) ──────────────────
function u8CMAS(diff){
  if(diff===0){
    if(rand(0,1)===0){
      const base=rand(3,8),d1=rand(1,3),d2=rand(1,3),tail=rand(2,5);
      const nums=[base-d1,base,base,base+d2,base+d2+tail];
      const range=nums[4]-nums[0];
      return mkMS(
        `For the data:  ${nums.join(', ')}.  Select ALL true statements.`,
        `Para los datos:  ${nums.join(', ')}.  Selecciona TODAS las afirmaciones verdaderas.`,
        [`Mode = ${base}`,`Range = ${range}`],
        shuf([`Mode = ${base}`,`Range = ${range}`,`Mode = ${nums[0]}`,`Range = ${range+1}`]),
        'SP');
    }
    const m=rand(5,12),d=rand(1,3);
    const disp=shuf([m-2*d,m-d,m,m+d,m+2*d]).join(', ');
    return mkSA(`Find the mean of:  ${disp}`,`Halla la media de:  ${disp}`,m,'SP');
  }
  if(diff===1){
    if(rand(0,1)===0){
      const sorted=[];let p=rand(1,4);
      for(let i=0;i<7;i++){p+=rand(1,3);sorted.push(p);}
      const med=sorted[3],range=sorted[6]-sorted[0];
      return mkMS(
        `For the sorted data:  ${sorted.join(', ')}.  Select ALL true statements.`,
        `Para los datos ordenados:  ${sorted.join(', ')}.  Selecciona TODAS las afirmaciones verdaderas.`,
        [`Median = ${med}`,`Range = ${range}`],
        shuf([`Median = ${med}`,`Range = ${range}`,`Median = ${sorted[2]}`,`Range = ${range+2}`]),
        'SP');
    }
    const v=[rand(3,7),rand(8,12),rand(5,9),rand(10,15),rand(1,6)];
    const s=[...v].sort((a,b)=>a-b);
    return mkSA(`Find the median of:  ${v.join(', ')}`,`Halla la mediana de:  ${v.join(', ')}`,s[2],'SP');
  }
  if(rand(0,1)===0){
    const sorted=[];let p=rand(2,5);
    for(let i=0;i<7;i++){p+=rand(1,4);sorted.push(p);}
    const q1=sorted[1],q3=sorted[5],iqr=q3-q1;
    return mkMS(
      `For the sorted data:  ${sorted.join(', ')}.  Select ALL true statements about quartiles.`,
      `Para los datos ordenados:  ${sorted.join(', ')}.  Selecciona TODAS las afirmaciones verdaderas sobre los cuartiles.`,
      [`Q1 = ${q1}`,`IQR = ${iqr}`],
      shuf([`Q1 = ${q1}`,`IQR = ${iqr}`,`Q1 = ${sorted[0]}`,`IQR = ${iqr+2}`]),
      'SP');
  }
  const sorted=[];let p=rand(2,5);
  for(let i=0;i<7;i++){p+=rand(1,4);sorted.push(p);}
  const q1=sorted[1],q3=sorted[5];
  return mkSA(
    `For the sorted data:  ${sorted.join(', ')}  — what is the IQR (Q3 − Q1)?`,
    `Para los datos ordenados:  ${sorted.join(', ')}  — ¿cuál es el RIC (Q3 − Q1)?`,
    q3-q1,'SP');
}

const CMAS_GEN={u1:u1CMAS,u2:u2CMAS,u3:u3CMAS,u4:u4CMAS,u5:u5CMAS,u6:u6CMAS,u7:u7CMAS,u8:u8CMAS};

// ── Dispatcher ───────────────────────────────────────────────
const GENERATORS = {
  // original broad-unit generators (kept for "Let's Put it to Work" z sections)
  u1:[u1Easy,u1Medium,u1Hard], u2:[u2Easy,u2Medium,u2Hard],
  u3:[u3Easy,u3Medium,u3Hard], u4:[u4Easy,u4Medium,u4Hard],
  u5:[u5Easy,u5Medium,u5Hard], u6:[u6Easy,u6Medium,u6Hard],
  u7:[u7Easy,u7Medium,u7Hard], u8:[u8Easy,u8Medium,u8Hard],
  // sub-topic generators
  u1a:[u1aEasy,u1aMedium,u1aHard], u1b:[u1bEasy,u1bMedium,u1bHard],
  u1c:[u1cEasy,u1cMedium,u1cHard], u1d:[u1dEasy,u1dMedium,u1dHard],
  u1e:[u1eEasy,u1eMedium,u1eHard], u1f:[u1fEasy,u1fMedium,u1fHard],
  u1z:[u1zEasy,u1zMedium,u1zHard],
  u2a:[u2aEasy,u2aMedium,u2aHard], u2b:[u2bEasy,u2bMedium,u2bHard],
  u2c:[u2cEasy,u2cMedium,u2cHard], u2d:[u2dEasy,u2dMedium,u2dHard],
  u2e:[u2eEasy,u2eMedium,u2eHard], u2z:[u2zEasy,u2zMedium,u2zHard],
  u3a:[u3aEasy,u3aMedium,u3aHard], u3b:[u3bEasy,u3bMedium,u3bHard],
  u3c:[u3cEasy,u3cMedium,u3cHard], u3d:[u3dEasy,u3dMedium,u3dHard],
  u3z:[u3zEasy,u3zMedium,u3zHard],
  u4a:[u4aEasy,u4aMedium,u4aHard], u4b:[u4bEasy,u4bMedium,u4bHard],
  u4c:[u4cEasy,u4cMedium,u4cHard], u4d:[u4dEasy,u4dMedium,u4dHard],
  u4z:[u4zEasy,u4zMedium,u4zHard],
  u5a:[u5aEasy,u5aMedium,u5aHard], u5b:[u5bEasy,u5bMedium,u5bHard],
  u5c:[u5cEasy,u5cMedium,u5cHard], u5d:[u5dEasy,u5dMedium,u5dHard],
  u5z:[u5zEasy,u5zMedium,u5zHard],
  u6a:[u6aEasy,u6aMedium,u6aHard], u6b:[u6bEasy,u6bMedium,u6bHard],
  u6c:[u6cEasy,u6cMedium,u6cHard], u6d:[u6dEasy,u6dMedium,u6dHard],
  u7a:[u7aEasy,u7aMedium,u7aHard], u7b:[u7bEasy,u7bMedium,u7bHard],
  u7c:[u7cEasy,u7cMedium,u7cHard], u7d:[u7dEasy,u7dMedium,u7dHard],
  u8a:[u8aEasy,u8aMedium,u8aHard], u8b:[u8bEasy,u8bMedium,u8bHard],
  u8c:[u8cEasy,u8cMedium,u8cHard], u8d:[u8dEasy,u8dMedium,u8dHard],
  u8z:[u8zEasy,u8zMedium,u8zHard],
  u9a:[u9aEasy,u9aMedium,u9aHard],
};

function genQ(topicId, diff){
  // anyTopic (treasure map) now expands the topic *select* screen so the student
  // actively chose from all units — honour that choice; only randomise for 'mix'.
  // For 'mix', bias the draw toward sub-topics this student keeps missing —
  // entering them twice makes them roughly twice as likely, which is steering
  // rather than force-feeding. practiceWeak is empty until they have enough
  // attempts for the signal to mean anything.
  let uid;
  if(topicId === 'mix'){
    const pool = powerup.anyTopic ? IM_UNITS.map(u=>u.id) : enabledUnits;
    const weak = (typeof practiceWeak !== 'undefined' ? practiceWeak : [])
                   .filter(w => pool.includes(w));
    uid = pick(pool.concat(weak));
  } else {
    uid = topicId;
  }
  // Extract parent unit (e.g. 'u1a' → 'u1') for CMAS pool lookup
  const parentMatch = uid.match(/^(u\d+)[a-z]$/);
  const parentUid = parentMatch ? parentMatch[1] : uid;
  // ~50% chance to serve a CMAS-style question when available
  if(CMAS_GEN[parentUid] && Math.random()<0.5){
    const q=CMAS_GEN[parentUid](diff);
    q._unit=uid;
    return q;
  }
  let q = GENERATORS[uid][diff]();
  q.answer = String(q.answer);
  // choices and choices_es are parallel: button i is labelled from choices_es[i]
  // but graded against choices[i]. Every reorder below has to move both, so we
  // carry them as pairs. A mismatched length means we cannot trust the pairing
  // at all — drop the Spanish list and let the board fall back to English.
  let es = Array.isArray(q.choices_es) && q.choices_es.length === q.choices.length
         ? q.choices_es.map(String) : null;
  if(q.choices_es && !es) delete q.choices_es;
  let pairs = q.choices.map((c,i) => [String(c), es ? es[i] : String(c)]);

  // The answer has to be on the board.
  if(!pairs.some(p => p[0] === q.answer)) pairs[0] = [q.answer, q.answer];
  // Drop duplicates: a repeated option renders two identical buttons and grades
  // only one of them right.
  const seen = new Set();
  pairs = pairs.filter(p => seen.has(p[0]) ? false : (seen.add(p[0]), true));
  // Pad short lists with values that collide with nothing already on the board.
  for(let guard=0; pairs.length<4 && guard<200; guard++){
    const v = String(rand(1, 30) + (guard > 60 ? guard : 0));
    if(seen.has(v)) continue;
    seen.add(v); pairs.push([v, v]);
  }
  // Trim to four without ever slicing the answer away.
  if(pairs.length > 4){
    const ans = pairs.find(p => p[0] === q.answer);
    pairs = [ans, ...pairs.filter(p => p !== ans)].slice(0, 4);
  }
  pairs = shuf(pairs);
  q.choices = pairs.map(p => p[0]);
  if(es) q.choices_es = pairs.map(p => p[1]);
  q._unit = uid;  // track actual unit (needed for mix mode)
  return q;
}
