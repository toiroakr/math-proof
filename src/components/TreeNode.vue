<script setup lang="ts">
import { computed, inject } from 'vue';
import type { ProofNode } from '../core/proof';
import { rule } from '../core/rules';
import { label, SLOT_LABEL } from '../core/statement';
import { PLAY } from './play';

const props = defineProps<{ node: ProofNode }>();
const play = inject(PLAY)!;

const error = computed(() => play.status.value.errors.get(props.node.id));
const done = computed(() => play.status.value.done.has(props.node.id));
const picked = (part: 'st' | 'why') => play.sel.value?.id === props.node.id && play.sel.value.part === part;
const slotName = computed(() => (props.node.kind === 'goal' ? '' : SLOT_LABEL[props.node.kind]));
</script>

<template>
  <li>
    <div class="node" :class="{ done, bad: error, goal: node.kind === 'goal' }">
      <button
        type="button" class="st" :class="{ empty: !node.st, picked: picked('st'), locked: node.lockSt }"
        :data-slot="`${node.id}:st`" :aria-pressed="picked('st')"
        @click="play.select(node.id, 'st')" @pointerenter="play.look(node.st)" @pointerleave="play.look(null)"
      >
        <small v-if="node.kind === 'goal'">結論</small>
        {{ node.st ? label(node.st) : slotName }}
      </button>
      <button
        v-if="node.st || node.rule"
        type="button" class="why" :class="{ empty: !node.rule, picked: picked('why'), locked: node.lockRule }"
        :data-slot="`${node.id}:why`" :aria-pressed="picked('why')"
        @click="play.select(node.id, 'why')"
      >
        {{ node.rule ? rule(node.rule).name : 'なぜ？' }}
      </button>
      <button
        v-if="(picked('st') && node.st && !node.lockSt) || (picked('why') && node.rule && !node.lockRule && node.rule !== 'given')"
        type="button" class="remove" @click="play.remove()"
      >はずす</button>
    </div>
    <p v-if="error" class="error">{{ error }}</p>
    <ul v-if="node.kids.length">
      <TreeNode v-for="k in node.kids" :key="k.id" :node="k" />
    </ul>
  </li>
</template>
