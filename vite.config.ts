import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

// GitHub Pages が master の docs/ を配信しているので、そこへ出力する
export default defineConfig({
  base: './',
  plugins: [vue()],
  build: { outDir: 'docs', emptyOutDir: true },
});
