<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import HomeView from './components/HomeView.vue';
import PlayView from './components/PlayView.vue';
import type { Stage } from './core/proof';
import { PROBLEMS } from './problems';

// URL は #問題ID-ステップ（例: #crossing-2）
const hash = ref(location.hash);
const onHash = () => { hash.value = location.hash; };
addEventListener('hashchange', onHash);
onUnmounted(() => removeEventListener('hashchange', onHash));

const route = computed(() => {
  const m = hash.value.match(/^#(.+)-([123])$/);
  const problem = m && PROBLEMS.find((p) => p.id === m[1]);
  return problem ? { problem, stage: +m![2] as Stage } : null;
});
watch(hash, () => scrollTo(0, 0));
</script>

<template>
  <PlayView v-if="route" :key="hash" :problem="route.problem" :stage="route.stage" />
  <HomeView v-else />
</template>
