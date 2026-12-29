import type { XY } from './core/figure';
import { S, type Problem } from './core/proof';

const foot = (p: XY, a: XY, b: XY): XY => {
  const d = [b[0] - a[0], b[1] - a[1]];
  const t = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2);
  return [a[0] + t * d[0], a[1] + t * d[1]];
};

const iso: Record<'A' | 'B' | 'C', XY> = { A: [120, 0], B: [10, 200], C: [230, 200] };
const [O, P, X, Y]: XY[] = [[0, 110], [240, 110], [270, -33.6], [270, 253.6]];
const perpendicular = {
  points: { O, P, X, Y, A: foot(P, O, X), B: foot(P, O, Y) },
  segments: ['OX', 'OY', 'OP', 'PA', 'PB'],
  lines: ['OAX', 'OBY'],
  labelDir: { A: [-0.4, -1], B: [-0.4, 1], P: [1, 0], O: [-1, 0] } as Record<string, XY>,
};

// ここから下は、条件がまだわからないときの図（loose）をかくための計算
const dist = (p: XY, q: XY) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const size = (p: Record<string, XY>, [a, b]: string) => dist(p[a], p[b]);
/** p から q へ向かって、距離の t 倍だけ進んだ点 */
const along = (p: XY, q: XY, t: number): XY => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
const turn = (from: XY, length: number, deg: number): XY =>
  [from[0] + length * Math.cos((deg * Math.PI) / 180), from[1] - Math.abs(length) * Math.sin((deg * Math.PI) / 180)];
/** f が 0 になるところ（lo と hi で符号が変わる） */
function solve(f: (t: number) => number, lo: number, hi: number): number {
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (f(lo) * f(m) <= 0) hi = m; else lo = m;
  }
  return lo;
}
const meet = (a: XY, b: XY, c: XY, d: XY): XY => {
  const cross = (p: XY, q: XY) => (b[0] - a[0]) * (q[1] - p[1]) - (b[1] - a[1]) * (q[0] - p[0]);
  return along(c, d, cross(c, a) / cross(c, d));
};
/** 2辺とその間の角から△をかく。底辺が負なら左向き */
const sas = ([a, b, c]: string, at: XY, side: number, base: number, deg: number) =>
  ({ [a]: turn(at, side * Math.sign(base), deg), [b]: at, [c]: [at[0] + base, at[1]] as XY });
/** 底辺と、その左の角、上の角から△をかく。上の角が null のときは右の角から決める */
const asa = ([a, b, c]: string, at: XY, base: number, left: number, top: number | null, right = 180 - left - top!) => {
  const s = (d: number) => Math.sin((d * Math.PI) / 180);
  return { [a]: turn(at, (base * s(right)) / s(left + right), left), [b]: at, [c]: [at[0] + base, at[1]] as XY };
};
const cross = (p: Record<'A' | 'C' | 'O', XY>, k: number, l: number) => ({ ...p, B: along(p.A, p.O, 1 + k), D: along(p.C, p.O, 1 + l) });
/** AB=AD、BC=DC の片方だけが成り立つ四角形もかく */
const kite = (ab: boolean, bc: boolean): Record<'A' | 'B' | 'C' | 'D', XY> => {
  const [A, B, C]: XY[] = [[120, 0], [20, 85], [120, 230]];
  return { A, B, C, D: ab ? (bc ? [220, 85] : turn(A, dist(A, B), -58)) : bc ? turn(C, dist(B, C), 68) : [190, 60] };
};
/** AB と AC の長さがちがう△ABC */
const leaning: Record<'A' | 'B' | 'C', XY> = { A: [85, 0], B: [10, 200], C: [230, 200] };

export const CHAPTERS: { title: string; problems: Problem[] }[] = [
  {
    title: '合同条件を使いこなす',
    problems: [
      {
        id: 'numbers',
        title: '数値を見くらべる',
        text: '[△ABCで|AB BC CA]{AB=5cm}、{BC=7cm}、{∠ABC=60°}、[△DEFで|DE EF FD]{DE=5cm}、{EF=7cm}、{∠DEF=60°}のとき、△ABC≡△DEFを証明しなさい。',
        figure: {
          points: { A: [55, 0], B: [0, 95.26], C: [154, 95.26], D: [305, 0], E: [360, 95.26], F: [206, 95.26] },
          segments: ['AB', 'BC', 'CA', 'DE', 'EF', 'FD'],
          labelDir: { A: [0, -1], B: [-1, 0.6], C: [0.6, 1], D: [0, -1], E: [1, 0.6], F: [-0.6, 1] },
        },
        loose: (known) => ({
          // 1cm = 22
          ...sas('ABC', [0, 95.26], known('AB=5cm') ? 110 : 85, known('BC=7cm') ? 154 : 125, known('∠ABC=60°') ? 60 : 48),
          ...sas('DEF', [360, 95.26], known('DE=5cm') ? 110 : 85, known('EF=7cm') ? -154 : -125, known('∠DEF=60°') ? 60 : 50),
        }),
        pieces: ['AB=DE', 'BC=EF', 'AC=DF', '∠ABC=∠DEF', '∠BAC=∠EDF', '∠ACB=∠DFE'],
        rules: ['sss', 'sas', 'asa', 'sameValue', 'commonSide'],
        solution: S('△ABC≡△DEF', 'sas',
          S('AB=DE', 'sameValue', S('AB=5cm', 'given'), S('DE=5cm', 'given')),
          S('∠ABC=∠DEF', 'sameValue', S('∠ABC=60°', 'given'), S('∠DEF=60°', 'given')),
          S('BC=EF', 'sameValue', S('BC=7cm', 'given'), S('EF=7cm', 'given'))),
      },
      {
        id: 'kite',
        title: '重なっている辺',
        text: '[四角形ABCDで|AB BC CD DA]{AB=AD}、{BC=DC}のとき、△ABC≡△ADCを証明しなさい。',
        figure: {
          points: { A: [120, 0], B: [20, 85], C: [120, 230], D: [220, 85] },
          segments: ['AB', 'BC', 'CD', 'DA', 'AC'],
        },
        loose: (known) => kite(known('AB=AD'), known('BC=DC')),
        pieces: ['AC=AC', 'AB=BC', '∠BAC=∠DAC', '∠ABC=∠ADC'],
        rules: ['sss', 'sas', 'asa', 'commonSide', 'commonAngle', 'vertical'],
        solution: S('△ABC≡△ADC', 'sss', S('AB=AD', 'given'), S('BC=DC', 'given'), S('AC=AC', 'commonSide')),
      },
      {
        id: 'angle-sum',
        title: '残りの角を求める',
        text: '[△ABCで|AB BC CA]{BC=6cm}、{∠BAC=70°}、{∠ABC=50°}、[△DEFで|DE EF FD]{EF=6cm}、{∠DEF=50°}、{∠DFE=60°}のとき、△ABC≡△DEFを証明しなさい。',
        figure: {
          points: { A: [88.86, 0], B: [0, 105.9], C: [150, 105.9], D: [288.86, 0], E: [200, 105.9], F: [350, 105.9] },
          segments: ['AB', 'BC', 'CA', 'DE', 'EF', 'FD'],
          labelDir: { A: [0, -1], B: [-1, 0.6], C: [0.6, 1], D: [0, -1], E: [-0.6, 1], F: [1, 0.6] },
        },
        loose: (known) => ({
          ...asa('ABC', [0, 105.9], known('BC=6cm') ? 150 : 120, known('∠ABC=50°') ? 50 : 40, known('∠BAC=70°') ? 70 : 80),
          ...asa('DEF', [200, 105.9], known('EF=6cm') ? 150 : 120, known('∠DEF=50°') ? 50 : 40, null, known('∠DFE=60°') ? 60 : 45),
        }),
        pieces: ['BC=EF', 'AB=DE', '∠ABC=∠DEF', '∠ACB=∠DFE', '∠BAC=∠EDF', '∠ACB=60°', '∠EDF=70°'],
        rules: ['sss', 'sas', 'asa', 'sameValue', 'angleSum'],
        solution: S('△ABC≡△DEF', 'asa',
          S('∠ABC=∠DEF', 'sameValue', S('∠ABC=50°', 'given'), S('∠DEF=50°', 'given')),
          S('BC=EF', 'sameValue', S('BC=6cm', 'given'), S('EF=6cm', 'given')),
          S('∠ACB=∠DFE', 'sameValue',
            S('∠ACB=60°', 'angleSum', S('∠BAC=70°', 'given'), S('∠ABC=50°', 'given')),
            S('∠DFE=60°', 'given'))),
      },
    ],
  },
  {
    title: '図に条件が書いてある問題',
    problems: [
      {
        id: 'figure-values',
        title: '図の数値を読む',
        text: '図の四角形ABCDで、△ABC≡△ADCを証明しなさい。',
        figureGivens: ['AB=5cm', 'AD=5cm', '∠BAC=50°', '∠DAC=50°'],
        figure: {
          points: { A: [0, 100], B: [83.56, 0.41], C: [230, 100], D: [83.56, 199.59] },
          segments: ['AB', 'BC', 'CD', 'DA', 'AC'],
        },
        pieces: ['AB=AD', 'AC=AC', 'BC=DC', '∠BAC=∠DAC', '∠ABC=∠ADC', '∠ACB=∠ACD'],
        rules: ['sss', 'sas', 'asa', 'sameValue', 'commonSide', 'vertical'],
        solution: S('△ABC≡△ADC', 'sas',
          S('AB=AD', 'sameValue', S('AB=5cm', 'given'), S('AD=5cm', 'given')),
          S('∠BAC=∠DAC', 'sameValue', S('∠BAC=50°', 'given'), S('∠DAC=50°', 'given')),
          S('AC=AC', 'commonSide')),
      },
      {
        id: 'figure-marks',
        title: '図の印を読む',
        text: '図で、同じ印を付けたところは、それぞれ等しい。このとき、OC=ODを証明しなさい。',
        figureGivens: ['OA=OB', '∠OAC=∠OBD'],
        figure: {
          points: { A: [0, 30], B: [260, 170], C: [40, 190], D: [220, 10], O: [130, 100] },
          segments: ['AB', 'CD', 'AC', 'BD'],
          lines: ['AOB', 'COD'],
          labelDir: { O: [0, -1.1] },
        },
        pieces: ['∠AOC=∠BOD', '∠ACO=∠BDO', 'AC=BD'],
        rules: ['sss', 'sas', 'asa', 'cpSide', 'cpAngle', 'vertical', 'commonSide', 'commonAngle'],
        solution: S('OC=OD', 'cpSide', S('△OAC≡△OBD', 'asa',
          S('∠OAC=∠OBD', 'given'), S('OA=OB', 'given'), S('∠AOC=∠BOD', 'vertical'))),
      },
      {
        id: 'figure-parallel',
        title: '文と図の両方を読む',
        text: '図の四角形ABCDで{AD=BC}のとき、AB=CDを証明しなさい。',
        figureGivens: ['AD∥BC'],
        figure: {
          points: { A: [60, 0], B: [0, 150], C: [200, 150], D: [260, 0] },
          segments: ['AB', 'BC', 'CD', 'DA', 'AC'],
        },
        pieces: ['AC=CA', '∠DAC=∠BCA', '∠BAC=∠DCA', '∠ABC=∠CDA'],
        rules: ['sss', 'sas', 'asa', 'cpSide', 'cpAngle', 'commonSide', 'vertical', 'alternate', 'correspondingAngle'],
        solution: S('AB=CD', 'cpSide', S('△ABC≡△CDA', 'sas',
          S('AD=BC', 'given'), S('∠DAC=∠BCA', 'alternate', S('AD∥BC', 'given')), S('AC=CA', 'commonSide'))),
      },
      {
        id: 'figure-right',
        title: '直角の印を見つける',
        text: '図の四角形ABCDで、同じ印を付けた辺は等しい。このとき、BC=DCを証明しなさい。',
        figureGivens: ['AB=AD', '∠ABC=∠ADC=90°'],
        figure: {
          points: { A: [0, 110], B: [80, 0.91], C: [228.75, 110], D: [80, 219.09] },
          segments: ['AB', 'BC', 'CD', 'DA', 'AC'],
        },
        pieces: ['AC=AC', '∠BAC=∠DAC', '∠ACB=∠ACD'],
        rules: ['sss', 'sas', 'asa', 'rhs', 'rha', 'cpSide', 'cpAngle', 'commonSide', 'vertical'],
        solution: S('BC=DC', 'cpSide', S('△ABC≡△ADC', 'rhs',
          S('∠ABC=∠ADC=90°', 'given'), S('AC=AC', 'commonSide'), S('AB=AD', 'given'))),
      },
    ],
  },
  {
    title: '合同から、辺や角へ',
    problems: [
      {
        id: 'crossing',
        title: '交わる2本の線分',
        text: '[線分ABとCDが点Oで交わり|AB CD O]、{OA=OB}、{OC=OD}のとき、AC=BDを証明しなさい。',
        figure: {
          points: { A: [10, 40], B: [270, 160], C: [80, 190], D: [200, 10], O: [140, 100] },
          segments: ['AB', 'CD', 'AC', 'BD'],
          lines: ['AOB', 'COD'],
          labelDir: { O: [-0.3, -1] },
        },
        loose: (known) => cross({ A: [10, 40], C: [80, 190], O: [140, 100] }, known('OA=OB') ? 1 : 0.65, known('OC=OD') ? 1 : 0.7),
        pieces: ['∠AOC=∠BOD', '∠OAC=∠OBD', '∠ACO=∠BDO'],
        rules: ['sss', 'sas', 'asa', 'cpSide', 'cpAngle', 'vertical', 'commonAngle', 'commonSide'],
        solution: S('AC=BD', 'cpSide', S('△OAC≡△OBD', 'sas',
          S('OA=OB', 'given'), S('∠AOC=∠BOD', 'vertical'), S('OC=OD', 'given'))),
      },
      {
        id: 'parallel',
        title: '平行線があったら',
        text: '[線分ADとBCが点Oで交わっている|AD BC O]。{AB∥CD}、{AB=DC}のとき、OA=ODを証明しなさい。',
        figure: {
          points: { A: [30, 0], B: [190, 0], C: [70, 170], D: [230, 170], O: [130, 85] },
          segments: ['AB', 'CD', 'AD', 'BC'],
          lines: ['AOD', 'BOC'],
          labelDir: { O: [1, 0] },
        },
        loose: (known) => {
          const base = { A: [30, 0], B: [190, 0], O: [130, 85] } as Record<string, XY>;
          const at = (k: number, l: number) => ({ ...base, D: along(base.A, base.O, 1 + k), C: along(base.B, base.O, 1 + l) });
          if (known('AB∥CD')) return known('AB=DC') ? at(1, 1) : at(0.75, 0.75);
          // 平行でないまま、CD の長さだけを AB にそろえる
          return known('AB=DC') ? at(1.15, solve((l) => size(at(1.15, l), 'CD') - 160, 0.3, 1)) : at(0.7, 0.95);
        },
        pieces: ['∠OAB=∠ODC', '∠OBA=∠OCD', '∠AOB=∠DOC', 'OB=OC'],
        rules: ['sss', 'sas', 'asa', 'cpSide', 'cpAngle', 'vertical', 'alternate', 'correspondingAngle'],
        solution: S('OA=OD', 'cpSide', S('△OAB≡△ODC', 'asa',
          S('∠OAB=∠ODC', 'alternate', S('AB∥CD', 'given')),
          S('AB=DC', 'given'),
          S('∠OBA=∠OCD', 'alternate', S('AB∥CD', 'given')))),
      },
      {
        id: 'to-parallel',
        title: '平行を証明する',
        text: '[△ABCの辺BCの|AB BC CA]{中点をM|mid M BC}とし、[AMの延長上に|AM]{AM=DM}となる点Dをとる。このとき、AB∥CDを証明しなさい。',
        figure: {
          points: { A: [70, 0], B: [0, 115], C: [240, 115], M: [120, 115], D: [170, 230] },
          segments: ['AB', 'BC', 'CA', 'AD', 'CD'],
          lines: ['BMC', 'AMD'],
          labelDir: { M: [-0.6, 1.1], C: [0.7, -1] },
        },
        loose: (known) => {
          const p = { A: [70, 0], B: [0, 115], C: [240, 115], M: known('mid M BC') ? [120, 115] : [95, 115] } as Record<string, XY>;
          return { ...p, D: along(p.A, p.M, known('AM=DM') ? 2 : 1.6) };
        },
        pieces: ['BM=CM', 'AB=DC', '∠AMB=∠DMC', '∠ABM=∠DCM', '∠BAM=∠CDM'],
        rules: ['sss', 'sas', 'asa', 'cpSide', 'cpAngle', 'vertical', 'midpoint', 'alternate', 'alternateConverse'],
        solution: S('AB∥CD', 'alternateConverse', S('∠ABM=∠DCM', 'cpAngle', S('△ABM≡△DCM', 'sas',
          S('AM=DM', 'given'), S('∠AMB=∠DMC', 'vertical'), S('BM=CM', 'midpoint', S('mid M BC', 'given'))))),
      },
    ],
  },
  {
    title: '二等辺三角形と直角三角形',
    problems: [
      {
        id: 'iso-base',
        title: '底角はなぜ等しい？',
        text: '{AB=ACの二等辺三角形ABC|AB=AC|AB BC CA}で、{∠BACの二等分線をAD|bis AD BAC}（[Dは辺BC上の点|BC D]）とする。このとき、∠ABC=∠ACBを証明しなさい。',
        figure: {
          points: { ...iso, D: [120, 200] },
          segments: ['AB', 'BC', 'CA', 'AD'],
          lines: ['BDC'],
          labelDir: { D: [0, 1] },
        },
        loose: (known) => {
          const p = known('AB=AC') ? iso : leaning;
          const [b, c] = [size(p, 'AB'), size(p, 'AC')];
          return { ...p, D: along(p.B, p.C, known('bis AD BAC') ? b / (b + c) : 0.33) };
        },
        pieces: ['∠BAD=∠CAD', 'AD=AD', 'BD=CD', '∠ADB=∠ADC'],
        rules: ['sss', 'sas', 'asa', 'cpSide', 'cpAngle', 'commonSide', 'commonAngle', 'bisector'],
        solution: S('∠ABC=∠ACB', 'cpAngle', S('△ABD≡△ACD', 'sas',
          S('AB=AC', 'given'), S('∠BAD=∠CAD', 'bisector', S('bis AD BAC', 'given')), S('AD=AD', 'commonSide'))),
      },
      {
        id: 'altitudes',
        title: '2本の垂線',
        text: '{AB=ACの二等辺三角形ABC|AB=AC|AB BC CA}で、頂点B、Cから辺AC、ABに{垂線BD、CE|∠BDC=∠CEB=90°;∠ADB=∠AEC=90°}をひく。このとき、BD=CEを証明しなさい。',
        figure: {
          points: { ...iso, D: foot(iso.B, iso.A, iso.C), E: foot(iso.C, iso.A, iso.B) },
          segments: ['AB', 'BC', 'CA', 'BD', 'CE'],
          lines: ['AEB', 'ADC'],
          labelDir: { D: [1, -0.4], E: [-1, -0.4] },
        },
        loose: (known) => {
          const p = known('AB=AC') ? iso : leaning;
          return known('∠BDC=∠CEB=90°')
            ? { ...p, D: foot(p.B, p.A, p.C), E: foot(p.C, p.A, p.B) }
            : { ...p, D: along(p.A, p.C, 0.42), E: along(p.A, p.B, 0.72) };
        },
        pieces: ['BC=CB', '∠BCD=∠CBE', '∠BAD=∠CAE', 'CD=BE', 'AD=AE'],
        rules: ['sss', 'sas', 'asa', 'rhs', 'rha', 'cpSide', 'cpAngle', 'commonSide', 'commonAngle', 'isoBase'],
        solution: S('BD=CE', 'cpSide', S('△BCD≡△CBE', 'rha',
          S('∠BDC=∠CEB=90°', 'given'), S('BC=CB', 'commonSide'), S('∠BCD=∠CBE', 'isoBase', S('AB=AC', 'given')))),
      },
      {
        id: 'bisector-distance',
        title: '二等分線上の点',
        text: '{∠XOYの二等分線OP|bis OP XOY}上の点Pから、OX、OYに{垂線PA、PB|∠OAP=∠OBP=90°}をひく。このとき、PA=PBを証明しなさい。',
        figure: perpendicular,
        loose: (known) => {
          const p = known('bis OP XOY') ? P : [235, 70] as XY;
          const right = known('∠OAP=∠OBP=90°');
          return { O, X, Y, P: p, A: right ? foot(p, O, X) : along(O, X, 0.5), B: right ? foot(p, O, Y) : along(O, Y, 0.6) };
        },
        pieces: ['OP=OP', '∠AOP=∠BOP', 'OA=OB', '∠APO=∠BPO'],
        rules: ['sss', 'sas', 'asa', 'rhs', 'rha', 'cpSide', 'cpAngle', 'commonSide', 'bisector'],
        solution: S('PA=PB', 'cpSide', S('△OAP≡△OBP', 'rha',
          S('∠OAP=∠OBP=90°', 'given'), S('OP=OP', 'commonSide'), S('∠AOP=∠BOP', 'bisector', S('bis OP XOY', 'given')))),
      },
      {
        id: 'distance-bisector',
        title: '逆もいえる？',
        text: '[∠XOYの内部の点P|OX OY P]から、OX、OYに{垂線PA、PB|∠OAP=∠OBP=90°}をひくと、{PA=PB}になった。このとき、∠AOP=∠BOPを証明しなさい。',
        figure: perpendicular,
        loose: (known) => {
          const [right, same] = [known('∠OAP=∠OBP=90°'), known('PA=PB')];
          const p: XY = right && same ? P : [235, 80];
          const [a, b] = [foot(p, O, X), foot(p, O, Y)];
          if (right) return { O, X, Y, P: p, A: a, B: b };
          // 垂線でないまま、PA と PB の長さだけをそろえる
          const r = Math.max(dist(p, a), dist(p, b)) * 1.08;
          const back = (f: XY, to: number): XY => along(f, O, Math.sqrt(to ** 2 - dist(p, f) ** 2) / dist(f, O));
          return { O, X, Y, P: p, A: back(a, r), B: back(b, same ? r : r * 1.15) };
        },
        pieces: ['OP=OP', 'OA=OB', '∠APO=∠BPO'],
        rules: ['sss', 'sas', 'asa', 'rhs', 'rha', 'cpSide', 'cpAngle', 'commonSide', 'bisector'],
        solution: S('∠AOP=∠BOP', 'cpAngle', S('△OAP≡△OBP', 'rhs',
          S('∠OAP=∠OBP=90°', 'given'), S('OP=OP', 'commonSide'), S('PA=PB', 'given'))),
      },
    ],
  },
  {
    title: '組み合わせて解く',
    problems: [
      {
        id: 'parallelogram',
        title: '平行四辺形の対辺',
        text: '[四角形ABCDに対角線ACをひく|AB BC CD DA AC]。{AB∥DC}、{AD∥BC}のとき、AB=CDを証明しなさい。',
        figure: {
          points: { A: [60, 0], B: [0, 150], C: [200, 150], D: [260, 0] },
          segments: ['AB', 'BC', 'CD', 'DA', 'AC'],
        },
        loose: (known) => ({
          A: [60, 0], B: [0, 150], C: [200, 150],
          D: known('AB∥DC') ? (known('AD∥BC') ? [260, 0] : [245, 37.5]) : known('AD∥BC') ? [215, 0] : [225, 30],
        }),
        pieces: ['AC=CA', '∠BAC=∠DCA', '∠BCA=∠DAC', '∠ABC=∠CDA', 'BC=DA'],
        rules: ['sss', 'sas', 'asa', 'cpSide', 'cpAngle', 'commonSide', 'vertical', 'alternate', 'correspondingAngle'],
        solution: S('AB=CD', 'cpSide', S('△ABC≡△CDA', 'asa',
          S('∠BAC=∠DCA', 'alternate', S('AB∥DC', 'given')),
          S('AC=CA', 'commonSide'),
          S('∠BCA=∠DAC', 'alternate', S('AD∥BC', 'given')))),
      },
      {
        id: 'two-congruences',
        title: '合同を2回使う',
        text: '[四角形ABCDで|AB BC CD DA]{AB=AD}、{BC=DC}とし、[対角線ACとBDの交点をE|AC BD E]とする。このとき、BE=DEを証明しなさい。',
        figure: {
          points: { A: [120, 0], B: [20, 85], C: [120, 230], D: [220, 85], E: [120, 85] },
          segments: ['AB', 'BC', 'CD', 'DA', 'AC', 'BD'],
          lines: ['AEC', 'BED'],
          labelDir: { E: [0.8, 0.9] },
        },
        loose: (known) => {
          const p = kite(known('AB=AD'), known('BC=DC'));
          return { ...p, E: meet(p.A, p.C, p.B, p.D) };
        },
        pieces: ['AE=AE', 'AC=AC', '∠BAE=∠DAE', '∠AEB=∠AED', '∠ABE=∠ADE'],
        rules: ['sss', 'sas', 'asa', 'cpSide', 'cpAngle', 'commonSide', 'vertical', 'isoBase'],
        solution: S('BE=DE', 'cpSide', S('△ABE≡△ADE', 'sas',
          S('AB=AD', 'given'),
          S('∠BAE=∠DAE', 'cpAngle', S('△ABC≡△ADC', 'sss', S('AB=AD', 'given'), S('BC=DC', 'given'), S('AC=AC', 'commonSide'))),
          S('AE=AE', 'commonSide'))),
      },
      {
        id: 'equilateral',
        title: '並んだ正三角形',
        text: '[線分AB上に点Cをとり|AB C]、同じ側に{正三角形ACD|equi ACD}と{正三角形CBE|equi CBE}をつくる。このとき、AE=DBを証明しなさい。',
        figure: {
          points: { A: [0, 150], C: [140, 150], B: [240, 150], D: [70, 28.76], E: [190, 63.4] },
          segments: ['AB', 'AD', 'DC', 'CE', 'EB', 'AE', 'DB'],
          lines: ['ACB'],
          labelDir: { C: [0, 1], D: [0, -1], E: [0.4, -1] },
        },
        loose: (known) => ({
          A: [0, 150], C: [140, 150], B: [240, 150],
          D: known('equi ACD') ? [70, 28.76] : [50, 60], E: known('equi CBE') ? [190, 63.4] : [200, 95],
        }),
        pieces: ['AC=DC', 'CE=CB', 'AC=CB', '∠ACE=∠DCB', '∠ACD=∠ECB', '∠CAE=∠CDB'],
        rules: ['sss', 'sas', 'asa', 'cpSide', 'cpAngle', 'equiSide', 'equiAngle', 'addAngle', 'commonAngle', 'vertical'],
        solution: S('AE=DB', 'cpSide', S('△ACE≡△DCB', 'sas',
          S('AC=DC', 'equiSide', S('equi ACD', 'given')),
          S('∠ACE=∠DCB', 'addAngle', S('∠ACD=∠ECB', 'equiAngle', S('equi ACD', 'given'), S('equi CBE', 'given'))),
          S('CE=CB', 'equiSide', S('equi CBE', 'given')))),
      },
    ],
  },
];

export const PROBLEMS = CHAPTERS.flatMap((c) => c.problems);
