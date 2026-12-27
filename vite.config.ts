import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// GitHub Pages が master の docs/ を配信しているので、そこへ出力する
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'docs', emptyOutDir: true },
});
