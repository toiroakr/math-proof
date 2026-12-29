/**
 * パズルと証明文をつなぐ動き。
 * 同じ枠の中で、ノードが見た目のまま全部同時に文の位置へ動き、その間に地の文が現れる。
 * 両方がそろってから、ノードの枠と色が消えて地の文と同化する。もどすときは逆再生にする。
 */
const MOVE = 1500;
const REST = 350;
const BLEND = 650;
const TOTAL = MOVE + REST + BLEND;
/** 動き終わる時点と、枠と色が消え始める時点 */
const LANDED = MOVE / TOTAL;
const BLENDING = (MOVE + REST) / TOTAL;
const EASE = 'cubic-bezier(.5, 0, .2, 1)';

interface Box { x: number; y: number; w: number; h: number }

/** ページの中の位置。動いている途中でスクロールしても、ずれないようにする */
const place = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
};
const middle = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
const px = (n: number) => `${n}px`;

/** ノードごとに、文の中の行き先を1つ決める。同じ文字で書かれているところを優先する */
function pairs(graph: Element, text: Element): { node: HTMLElement; part: HTMLElement }[] {
  const parts = [...text.querySelectorAll<HTMLElement>('[data-keys]')];
  return [...graph.querySelectorAll<HTMLElement>('[data-slot]')].flatMap((node) => {
    const mine = parts.filter((p) => p.dataset.keys!.split(' ').includes(node.dataset.slot!));
    const words = node.querySelector('span')!.textContent;
    const part = mine.find((p) => p.textContent === words) ?? mine[0];
    return part ? [{ node, part }] : [];
  });
}

/** 動きを始める。返り値を呼ぶと、途中でも元の表示にもどる */
export function morph(area: HTMLElement, text: HTMLElement, forward: boolean, onEnd: () => void): () => void {
  const played: Animation[] = [];
  const added: HTMLElement[] = [];
  const hidden: HTMLElement[] = [];
  const play = (el: Element, frames: Keyframe[]) => {
    const a = el.animate(frames, { duration: TOTAL, direction: forward ? 'normal' : 'reverse', fill: 'both' });
    played.push(a);
    return a;
  };

  const view = place(area.querySelector('.view')!);
  for (const { node, part } of pairs(area, text)) {
    const [a, at] = [place(node), place(part)];
    // 枠は、文字がきゅうくつに見えないよう、左右に少しはみ出させる
    const b = { ...at, x: at.x - 2, w: at.w + 4 };
    const from = middle(a);
    const scale = a.w / node.offsetWidth;
    const look = getComputedStyle(node);
    const prose = getComputedStyle(part);

    const box = document.createElement('div');
    box.className = 'flying';
    box.setAttribute('aria-hidden', 'true');
    document.body.append(box);
    added.push(box);
    const landed = {
      transform: `translate(${b.x}px, ${b.y}px)`, width: px(b.w), height: px(b.h),
      borderWidth: '2px', borderRadius: px(Math.min(parseFloat(look.borderTopLeftRadius), b.h / 2)),
      backgroundColor: look.backgroundColor, borderColor: look.borderTopColor,
    };
    const seen = a.x >= view.x - 1 && a.y >= view.y - 1 && a.x + a.w <= view.x + view.w + 1 && a.y + a.h <= view.y + view.h + 1;
    play(box, [
      {
        ...landed, transform: `translate(${a.x}px, ${a.y}px)`, width: px(a.w), height: px(a.h), opacity: seen ? 1 : 0,
        borderWidth: px(parseFloat(look.borderTopWidth) * scale), borderRadius: px(parseFloat(look.borderTopLeftRadius) * scale), easing: EASE,
      },
      { ...landed, opacity: 1, offset: LANDED },
      { ...landed, opacity: 1, offset: BLENDING },
      { ...landed, opacity: 1, backgroundColor: 'transparent', borderColor: 'transparent' },
    ]);

    /** 箱のまん中に文字を置く */
    const letter = (words: string, style: CSSStyleDeclaration, w: number) => {
      const el = document.createElement('span');
      el.textContent = words;
      Object.assign(el.style, {
        width: px(w), fontSize: style.fontSize, fontWeight: style.fontWeight, lineHeight: style.lineHeight,
        whiteSpace: style.whiteSpace, color: style.color, textAlign: 'center',
      });
      el.style.setProperty('text-wrap', style.getPropertyValue('text-wrap'));
      el.style.setProperty('word-break', style.getPropertyValue('word-break'));
      box.append(el);
      return el;
    };
    const same = node.querySelector('span')!.textContent === part.textContent;
    for (const child of node.children as HTMLCollectionOf<HTMLElement>) {
      const style = getComputedStyle(child);
      const c = middle(place(child));
      const main = child.tagName === 'SPAN';
      const start = `translate(-50%, -50%) translate(${c.x - from.x}px, ${c.y - from.y}px) scale(${scale})`;
      const end = `translate(-50%, -50%) scale(${parseFloat(prose.fontSize) / parseFloat(look.fontSize)})`;
      // 文と同じ文字は、枠と色が消えるまでそのまま見せる
      const keep = main && same;
      const el = letter(child.textContent!, style, child.offsetWidth + 1);
      play(el, [{ transform: start, easing: EASE }, { transform: end, offset: LANDED }, { transform: end }]);
      // 文では別の言い方になるものは、途中ですばやく入れかえて、二重に見えないようにする
      const gone = LANDED * (main ? 0.5 : 0.3);
      play(el, keep ? [{ opacity: 1 }, { opacity: 1, offset: BLENDING }, { opacity: 0 }]
        : [{ opacity: 1 }, { opacity: 1, offset: gone * 0.6 }, { opacity: 0, offset: gone }, { opacity: 0 }]);
    }
    const inner = part.clientWidth - parseFloat(prose.paddingLeft) - parseFloat(prose.paddingRight);
    const written = letter(part.textContent!, prose, inner + 0.5);
    written.style.textAlign = 'left';
    written.style.transform = 'translate(-50%, -50%)';
    play(written, [
      { opacity: 0 }, { opacity: 0, offset: LANDED * 0.45 },
      { opacity: same ? 0 : 1, offset: LANDED * 0.65 }, { opacity: same ? 0 : 1, offset: BLENDING }, { opacity: 1 },
    ]);

    part.style.visibility = 'hidden';
    node.style.visibility = 'hidden';
    hidden.push(part, node);
  }

  // 地の文は、ノードが動いている間に透明から現れる
  for (const row of text.children) play(row, [{ opacity: 0 }, { opacity: 0, offset: LANDED * 0.25 }, { opacity: 1, offset: LANDED }, { opacity: 1 }]);
  // 矢印は先に消える（もどすときは最後に現れる）
  play(area.querySelector('.stage')!, [{ opacity: 1 }, { opacity: 0, offset: LANDED * 0.25 }, { opacity: 0 }]);

  // 文がパズルより長いときは、枠ものびる
  const frameWidth = area.offsetHeight - area.clientHeight;
  const low = view.h + frameWidth;
  const high = Math.max(low, text.offsetHeight + frameWidth);
  play(area, [{ height: px(low), easing: EASE }, { height: px(high), offset: LANDED }, { height: px(high) }]);

  // 枠が画面に入るように、画面も一緒に動かす。自分でスクロールし始めたら、じゃまをしない
  const top = place(area).y;
  const y0 = scrollY;
  const y1 = Math.max(0, Math.min(top - 12, Math.max(y0, top + (forward ? high : low) + 24 - innerHeight)));
  const began = performance.now() + (forward ? 0 : BLEND + REST);
  let frame = 0;
  const stop = () => cancelAnimationFrame(frame);
  const follow = (now: number) => {
    const t = Math.min(1, Math.max(0, (now - began) / MOVE));
    if (t > 0) scrollTo(0, y0 + (y1 - y0) * (t * t * (3 - 2 * t)));
    if (t < 1) frame = requestAnimationFrame(follow);
  };
  frame = requestAnimationFrame(follow);
  addEventListener('wheel', stop, { passive: true });
  addEventListener('touchmove', stop, { passive: true });
  const timer = window.setTimeout(onEnd, TOTAL);

  return () => {
    clearTimeout(timer);
    stop();
    removeEventListener('wheel', stop);
    removeEventListener('touchmove', stop);
    played.forEach((a) => a.cancel());
    added.forEach((e) => e.remove());
    hidden.forEach((e) => { e.style.visibility = ''; });
  };
}
