import type { Problem } from './core/proof';

/** 「この条件から、何がいえる？」の1問 */
export interface Meaning {
  /** 問題文のどの条件か */
  st: string;
  /** 条件の言い方 */
  name: string;
  /** ことばの意味。ヒントと、正解したときの説明に使う */
  means: string;
  answer: string;
  /** 正解したときに、図に付ける印 */
  mark: string;
  /** 図でそう見えたり、ほかの条件とまちがえやすかったりすることと、いえない理由 */
  wrong: { st: string; why: string }[];
}

const MIDDLE = '中点は、線分を同じ長さの2つに分ける点です。';
const HALF = '角の二等分線は、角を同じ大きさの2つに分けます。';
const UPRIGHT = '垂線は、もとの線と直角に交わる線です。';
const SAME_WAY = '平行な2つの直線に、もう1本の直線が交わると、錯角が等しくなります。';
const REGULAR = '正三角形は、3つの辺が等しく、3つの角も等しい三角形です。';

/** 「OA=OB」のように、書いてあるとおりに読めばよい条件は、考えることがないので出題しない */
const MEANINGS: Record<string, Meaning[]> = {
  parallel: [{
    st: 'AB∥CD', name: 'AB∥CD', means: SAME_WAY, answer: '∠OAB=∠ODC', mark: '∠OAB=∠ODC',
    wrong: [
      { st: 'OA=OD', why: '平行は、向きのことです。平行だけでは、長さが等しいとはいえません。' },
      { st: '∠OAB=∠OCD', why: '錯角は、交わる直線をはさんで、斜めに向かい合う角です。∠OABとは、位置が合いません。' },
    ],
  }],
  'to-parallel': [{
    st: 'mid M BC', name: 'Mは、BCの中点', means: MIDDLE, answer: 'BM=CM', mark: 'BM=CM',
    wrong: [
      { st: 'AM=BM', why: 'Mが分けているのは、BCです。AMの長さについては、何もいっていません。' },
      { st: '∠BAM=∠CAM', why: 'それは、AMが∠BACの二等分線のときにいえることです。中点は、線分を分けます。' },
    ],
  }],
  'iso-base': [{
    st: 'bis AD BAC', name: 'ADは、∠BACの二等分線', means: HALF, answer: '∠BAD=∠CAD', mark: '∠BAD=∠CAD',
    wrong: [
      { st: 'BD=CD', why: 'それは、DがBCの中点のときにいえることです。二等分線が分けるのは、角です。' },
      { st: '∠ADB=∠ADC=90°', why: 'それは、ADがBCへの垂線のときにいえることです。図でそう見えても、この条件だけではいえません。' },
    ],
  }],
  altitudes: [{
    st: '∠BDC=∠CEB=90°', name: 'BDは、BからACにひいた垂線', means: UPRIGHT, answer: '∠BDC=90°', mark: '∠BDC=∠BDC=90°',
    wrong: [
      { st: 'AD=CD', why: 'それは、DがACの中点のときにいえることです。垂線は、線分を半分に分けるとはかぎりません。' },
      { st: '∠ABD=∠CBD', why: 'それは、BDが∠ABCの二等分線のときにいえることです。' },
    ],
  }, {
    st: '∠BDC=∠CEB=90°', name: 'CEは、CからABにひいた垂線', means: UPRIGHT, answer: '∠CEB=90°', mark: '∠CEB=∠CEB=90°',
    wrong: [
      { st: '∠ACB=90°', why: '直角になるのは、垂線がABとぶつかるところです。Cのところではありません。' },
      { st: 'AE=BE', why: 'それは、EがABの中点のときにいえることです。' },
    ],
  }],
  'bisector-distance': [{
    st: 'bis OP XOY', name: 'OPは、∠XOYの二等分線', means: HALF, answer: '∠AOP=∠BOP', mark: '∠AOP=∠BOP',
    wrong: [
      { st: 'OA=OB', why: '二等分線が分けるのは、角です。長さについては、何もいっていません。' },
      { st: '∠APO=∠BPO', why: '二等分線が分けているのは、Oのところの角です。Pのところの角については、何もいっていません。' },
    ],
  }, {
    st: '∠OAP=∠OBP=90°', name: 'PA、PBは、PからOX、OYにひいた垂線', means: UPRIGHT, answer: '∠OAP=∠OBP=90°', mark: '∠OAP=∠OBP=90°',
    wrong: [
      { st: '∠APB=90°', why: '直角になるのは、垂線がOX、OYとぶつかるところです。Pのところではありません。' },
      { st: 'OA=AX', why: 'それは、AがOXの中点のときにいえることです。' },
    ],
  }],
  'distance-bisector': [{
    st: '∠OAP=∠OBP=90°', name: 'PA、PBは、PからOX、OYにひいた垂線', means: UPRIGHT, answer: '∠OAP=∠OBP=90°', mark: '∠OAP=∠OBP=90°',
    wrong: [
      { st: '∠AOP=∠BOP', why: 'それは、OPが∠XOYの二等分線のときにいえることです。図でそう見えても、この条件だけではいえません。' },
      { st: 'OA=OB', why: '垂線は、直角に交わる線です。長さについては、何もいっていません。' },
    ],
  }],
  parallelogram: [{
    st: 'AB∥DC', name: 'AB∥DC', means: SAME_WAY, answer: '∠BAC=∠DCA', mark: '∠BAC=∠DCA',
    wrong: [
      { st: 'AB=DC', why: '平行は、向きのことです。図でそう見えても、平行だけでは、長さが等しいとはいえません。' },
      { st: '∠BAC=∠DAC', why: 'それは、ACが∠BADの二等分線のときにいえることです。' },
    ],
  }, {
    st: 'AD∥BC', name: 'AD∥BC', means: SAME_WAY, answer: '∠DAC=∠BCA', mark: '∠DAC=∠BCA',
    wrong: [
      { st: '∠BCA=∠DCA', why: 'それは、ACが∠BCDの二等分線のときにいえることです。' },
      { st: 'AD=BC', why: '平行は、向きのことです。図でそう見えても、平行だけでは、長さが等しいとはいえません。' },
    ],
  }],
  equilateral: [{
    st: 'equi ACD', name: '△ACDは、正三角形', means: REGULAR, answer: 'AC=DC', mark: 'equi ACD',
    wrong: [
      { st: 'AC=CB', why: 'CBは、正三角形ACDの辺ではありません。' },
      { st: '∠ACD=90°', why: '正三角形の角は、3つとも等しくて60°です。' },
    ],
  }, {
    st: 'equi CBE', name: '△CBEは、正三角形', means: REGULAR, answer: '∠ECB=60°', mark: 'equi CBE',
    wrong: [
      { st: 'AE=EB', why: 'AEは、正三角形CBEの辺ではありません。' },
      { st: 'CE=DC', why: 'DCは、もう1つの正三角形ACDの辺です。2つの正三角形の大きさが同じとは、書いてありません。' },
    ],
  }],
};

export const meaningsOf = (p: Problem): Meaning[] => MEANINGS[p.id] ?? [];

/** 選択肢。位置で答えがわからないよう、問題ごとに並びをかえる */
export function choicesFor(m: Meaning): string[] {
  const place = [...m.name].reduce((n, c) => n + c.charCodeAt(0), 0) % (m.wrong.length + 1);
  return m.wrong.map((w) => w.st).toSpliced(place, 0, m.answer);
}
