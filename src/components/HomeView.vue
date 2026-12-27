<script setup lang="ts">
import { STAGES, type Problem } from '../core/proof';
import { label } from '../core/statement';
import { CHAPTERS } from '../problems';
import { cleared } from '../progress';
import FigureBoard from './FigureBoard.vue';

const next = (p: Problem) => STAGES.find((s) => !cleared[p.id]?.includes(s.id))?.id ?? 3;
</script>

<template>
  <header class="top">
    <h1>証明ツリーパズル</h1>
    <p>「結論をいうには、何がいえればいい？」と逆向きにたどって、問題文の条件までつなげるパズルです。つながると、証明文ができあがります。</p>
  </header>
  <main class="home">
    <section v-for="c in CHAPTERS" :key="c.title">
      <h2>{{ c.title }}</h2>
      <ul class="problems">
        <li v-for="p in c.problems" :key="p.id">
          <a class="card" :href="`#${p.id}-${next(p)}`">
            <FigureBoard :figure="p.figure" :marks="[]" />
            <strong>{{ p.title }}</strong>
            <span class="prove">{{ label(p.solution.st) }} を証明</span>
          </a>
          <nav :aria-label="`${p.title}のステップ`">
            <a v-for="s in STAGES" :key="s.id" :href="`#${p.id}-${s.id}`" :class="{ done: cleared[p.id]?.includes(s.id) }">
              {{ s.name }}<span v-if="cleared[p.id]?.includes(s.id)" aria-label="クリア済み"> ✓</span>
            </a>
          </nav>
        </li>
      </ul>
    </section>
  </main>
</template>
