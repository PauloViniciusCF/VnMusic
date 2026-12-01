import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `base: './'` makes the build portable to GitHub Pages (including project
// pages served from a sub-path such as /VnMusic/).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2020',
  },
});
