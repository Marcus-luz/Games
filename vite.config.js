import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const hasFigueGlb = fs.existsSync(path.resolve(__dirname, 'public/assets/models/figue.glb'));

export default defineConfig({
  base: './',
  define: {
    __HAS_FIGUE_GLB__: JSON.stringify(hasFigueGlb),
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
});
