<script setup lang="ts">
import { computed, nextTick, provide, ref, watch } from 'vue';
import { hint, type Hint } from '../core/hint';
import {
  clearRule, clearStatement, evaluate, find, givens, openSlots, putRule, putStatement, STAGES, start,
  textParts, walk, whyNotRule, whyNotStatement, type Problem, type ProofNode, type Slot, type Stage,
} from '../core/proof';
import { rule, type RuleId } from '../core/rules';
import { label } from '../core/statement';
import { circled, writeup } from '../core/writeup';
import { PROBLEMS } from '../problems';
import { cleared, markCleared } from '../progress';
import FigureBoard from './FigureBoard.vue';
import { PLAY } from './play';
import TreeNode from './TreeNode.vue';

const props = defineProps<{ problem: Problem; stage: Stage }>();
type Piece = { st: string } | { rule: RuleId };

const root = ref<ProofNode>(start(props.problem, props.stage));
const sel = ref<Slot | null>(openSlots(root.value)[0]);
const history = ref<string[]>([]);
const message = ref('');
const looking = ref<string | null>(null);
const nudge = ref<Hint | null>(null);
const glow = ref(false);

const status = computed(() => evaluate(props.problem, root.value));
const lines = computed(() => writeup(props.problem, root.value));
const stage = STAGES.find((s) => s.id === props.stage)!;
const parts = textParts(props.problem);
const given = givens(props.problem);
const selNode = computed(() => (sel.value ? find(root.value, sel.value.id) : null));

const marks = computed(() => {
  // 問題文の数値は最初から図に書いておく
  const out = given.filter((s) => /cm$|^∠\w{3}=\d/.test(s));
  walk(root.value, (n) => { if (n.st && n.kind !== 'goal' && !status.value.errors.has(n.id)) out.push(n.st); });
  return out;
});
const used = computed(() => {
  const s = new Set<string>();
  walk(root.value, (n) => { if (n.st) s.add(n.st); });
  return s;
});

const nextStep = computed(() => {
  if (props.stage < 3) return { href: `#${props.problem.id}-${props.stage + 1}`, text: `「${STAGES[props.stage].name}」でもう一度` };
  const p = PROBLEMS[PROBLEMS.indexOf(props.problem) + 1];
  return p ? { href: `#${p.id}-1`, text: `次の問題「${p.title}」` } : { href: '#', text: '問題をえらぶ' };
});

watch(() => status.value.proven, (ok) => { if (ok) markCleared(props.problem.id, props.stage); });

function change(edit: () => void): void {
  history.value.push(JSON.stringify(root.value));
  edit();
  message.value = '';
  nudge.value = null;
  glow.value = false;
  looking.value = null;
}

function undo(): void {
  const last = history.value.pop();
  if (!last) return;
  root.value = JSON.parse(last);
  sel.value = openSlots(root.value)[0] ?? null;
  message.value = '';
  nudge.value = null;
}

function reset(): void {
  change(() => { root.value = start(props.problem, props.stage); });
  sel.value = openSlots(root.value)[0];
}

const fitsHere = (n: ProofNode | null, p: Piece) => !!n && ('st' in p ? whyNotStatement(n, p.st) : whyNotRule(n, p.rule)) === null;

function place(p: Piece, target?: Slot): void {
  const part: Slot['part'] = 'st' in p ? 'st' : 'why';
  let slot = target ?? sel.value;
  // 選んでいる場所と種類がちがうピースは、入る空きを探して入れる
  if (!target && (slot?.part !== part || !fitsHere(selNode.value, p))) {
    slot = openSlots(root.value).find((s) => s.part === part && fitsHere(find(root.value, s.id), p)) ?? slot;
  }
  const n = slot && find(root.value, slot.id);
  if (!n) { message.value = '空いているところがありません。'; return; }
  const no = slot!.part !== part && !target
    ? 'いま、このピースが入る空きはありません。'
    : 'st' in p ? whyNotStatement(n, p.st) : whyNotRule(n, p.rule);
  if (no) { message.value = no; return; }

  change(() => ('st' in p ? putStatement(props.problem, n, p.st) : putRule(n, p.rule)));
  const open = openSlots(root.value);
  const inside = new Set<number>();
  walk(n, (m) => inside.add(m.id));
  sel.value = open.find((s) => inside.has(s.id)) ?? open[0] ?? null;
  void nextTick(() => {
    document.querySelector('.tree .picked')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
}

function askHint(): void {
  const h = hint(props.problem, root.value, sel.value);
  if (!h) {
    message.value = 'すべて埋まっています。赤いところを見直してみましょう。';
    return;
  }
  const again = nudge.value && nudge.value.slot.id === h.slot.id && nudge.value.slot.part === h.slot.part;
  glow.value = !!again;
  nudge.value = h;
  sel.value = h.slot;
  message.value = '';
}

const glowing = (p: Piece) => {
  const g = glow.value && nudge.value?.piece;
  return !!g && ('st' in p ? 'st' in g && g.st === p.st : 'rule' in g && g.rule === p.rule);
};

// マウスではドラッグでも置ける。タッチはスクロールとぶつかるのでタップだけにする
const drag = ref<{ p: Piece; x: number; y: number; on: boolean } | null>(null);
let justDragged = false;
function grab(e: PointerEvent, p: Piece): void {
  justDragged = false;
  if (e.pointerType === 'touch' || e.button !== 0) return;
  const [x0, y0] = [e.clientX, e.clientY];
  drag.value = { p, x: x0, y: y0, on: false };
  const move = (m: PointerEvent) => {
    const d = drag.value!;
    d.on ||= Math.hypot(m.clientX - x0, m.clientY - y0) > 6;
    [d.x, d.y] = [m.clientX, m.clientY];
  };
  const end = (u: PointerEvent) => {
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', end);
    removeEventListener('pointercancel', end);
    const on = drag.value?.on;
    drag.value = null;
    if (!on) return;
    justDragged = true;
    if (u.type === 'pointercancel') return;
    const hit = document.elementFromPoint(u.clientX, u.clientY)?.closest('.node');
    const id = hit?.querySelector<HTMLElement>('[data-slot]')?.dataset.slot?.split(':')[0];
    if (id) place(p, { id: +id, part: 'st' in p ? 'st' : 'why' });
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
}
function tap(p: Piece): void {
  if (justDragged) { justDragged = false; return; }
  place(p);
}

provide(PLAY, {
  sel,
  status,
  select: (id, part) => { sel.value = { id, part }; looking.value = null; message.value = ''; },
  look: (st) => { looking.value = st; },
  remove: () => {
    const n = selNode.value;
    if (n) change(() => (sel.value!.part === 'st' ? clearStatement(n) : clearRule(n)));
  },
});

const focus = computed(() => looking.value ?? (status.value.proven ? null : selNode.value?.st ?? null));
const pieceProps = (p: Piece) => ({
  type: 'button' as const,
  class: ['piece', 'st' in p ? 'fact' : 'reason', { dim: !status.value.proven && !fitsHere(selNode.value, p), used: 'st' in p && used.value.has(p.st), glow: glowing(p) }],
});
</script>

<template>
  <header class="bar">
    <a href="#" class="back">問題一覧</a>
    <h1>{{ problem.title }}</h1>
    <nav aria-label="ステップ">
      <a v-for="s in STAGES" :key="s.id" :href="`#${problem.id}-${s.id}`" :aria-current="s.id === stage.id ? 'step' : undefined">
        {{ s.name }}<span v-if="cleared[problem.id]?.includes(s.id)" aria-label="クリア済み"> ✓</span>
      </a>
    </nav>
  </header>

  <main class="play" :class="{ dragging: drag?.on }">
    <section class="question" aria-label="問題">
      <p class="text">
        <template v-for="(t, i) in parts" :key="i">
          <button
            v-if="t.st" type="button" class="phrase" @click="tap({ st: t.st })" @pointerdown="grab($event, { st: t.st })"
            @pointerenter="looking = t.st" @pointerleave="looking = null"
          >{{ t.text }}</button>
          <template v-else>{{ t.text }}</template>
        </template>
      </p>
      <FigureBoard :figure="problem.figure" :marks="marks" :focus="focus" />
    </section>

    <section class="work" aria-label="証明ツリー">
      <p class="lead">{{ stage.lead }}</p>
      <div class="tree-scroll">
        <ul class="tree"><TreeNode :node="root" /></ul>
      </div>

      <div v-if="status.proven" class="clear" role="status">
        <strong>証明完成！</strong>
        <span>仮定から結論まで、すべてつながりました。</span>
        <a class="primary" :href="nextStep.href">{{ nextStep.text }}</a>
      </div>
    </section>

    <section class="answer" aria-label="証明文">
      <h2>証明文</h2>
      <p v-for="(l, i) in lines" :key="i"><span>{{ l.text }}</span><b v-if="l.no">…{{ circled(l.no) }}</b></p>
    </section>
  </main>

  <aside v-if="!status.proven" class="tray" :class="sel?.part === 'why' ? 'for-why' : 'for-st'" aria-label="ピース">
    <div class="talk">
      <p role="status">{{ message || nudge?.ask || (sel?.part === 'why' ? 'なぜそれがいえるのか、根拠をえらびましょう。' : '空きに入ることがらをえらびましょう。') }}</p>
      <button type="button" @click="askHint">{{ nudge?.piece && !glow ? 'もっとヒント' : 'ヒント' }}</button>
      <button type="button" :disabled="!history.length" @click="undo">もどす</button>
      <button type="button" :disabled="!history.length" @click="reset">最初から</button>
    </div>
    <div class="pieces">
      <div class="facts">
        <h2>問題文から</h2>
        <div>
          <button v-for="s in given" :key="s" v-bind="pieceProps({ st: s })" @click="tap({ st: s })" @pointerdown="grab($event, { st: s })" @pointerenter="looking = s" @pointerleave="looking = null">{{ label(s) }}</button>
        </div>
        <h2>図から考える</h2>
        <div>
          <button v-for="s in problem.pieces" :key="s" v-bind="pieceProps({ st: s })" @click="tap({ st: s })" @pointerdown="grab($event, { st: s })" @pointerenter="looking = s" @pointerleave="looking = null">{{ label(s) }}</button>
        </div>
      </div>
      <div class="reasons">
        <h2>根拠</h2>
        <div>
          <button v-for="r in problem.rules" :key="r" v-bind="pieceProps({ rule: r })" @click="tap({ rule: r })" @pointerdown="grab($event, { rule: r })">{{ rule(r).name }}</button>
        </div>
      </div>
    </div>
  </aside>

  <div v-if="drag?.on" class="ghost piece" :class="'st' in drag.p ? 'fact' : 'reason'" :style="{ left: `${drag.x}px`, top: `${drag.y}px` }">
    {{ 'st' in drag.p ? label(drag.p.st) : rule(drag.p.rule).name }}
  </div>
</template>
