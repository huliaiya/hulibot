import { defineConfig } from 'vite';
import path, { resolve } from 'path';
import { builtinModules } from 'module';
import nodeResolve from '@rollup/plugin-node-resolve';
import hulibotVersion from 'hulibot-vite/vite-plugin-version';
// 依赖排除
const external = [
  'ws',
  'express',
  'electron',
];
const nodeModules = [...builtinModules, builtinModules.map((m) => `node:${m}`), 'node:sqlite'].flat();

export default defineConfig({
  resolve: {
    conditions: ['node', 'default'],
    alias: {
      '@/hulibot-rpc': resolve(__dirname, '../hulibot-rpc'),
      '@/hulibot-onebot': resolve(__dirname, '../hulibot-onebot'),
      '@/hulibot-common': resolve(__dirname, '../hulibot-common'),
      '@/hulibot-schema': resolve(__dirname, './src'),
      '@/hulibot-core': resolve(__dirname, '../hulibot-core'),
      '@/hulibot-webui-backend': resolve(__dirname, '../hulibot-webui-backend'),
      '@/hulibot-image-size': resolve(__dirname, '../hulibot-image-size'),
    },
  },
  plugins: [
    nodeResolve(),
    hulibotVersion(),
  ],
  build: {
    target: 'esnext',
    minify: false,
    emptyOutDir: true,
    outDir: 'dist',
    lib: {
      entry: path.resolve(__dirname, './index.ts'),
      formats: ['es'],
      fileName: () => 'schemas.mjs',
    },
    rollupOptions: {
      external: [
        ...nodeModules,
        ...external,
      ],
    },
  },
});
