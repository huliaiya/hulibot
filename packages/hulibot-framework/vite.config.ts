import cp from 'vite-plugin-cp';
import { defineConfig, PluginOption, UserConfig } from 'vite';
import path, { resolve } from 'path';
import nodeResolve from '@rollup/plugin-node-resolve';
import { autoIncludeTSPlugin } from 'hulibot-vite/vite-auto-include.js';
import { builtinModules } from 'module';
import react from '@vitejs/plugin-react-swc';
import hulibotVersion from 'hulibot-vite/vite-plugin-version.js';
// 依赖排除
const external = [
  'ws',
  'express',
];
const nodeModules = [...builtinModules, builtinModules.map((m) => `node:${m}`), 'node:sqlite'].flat();
const FrameworkBaseConfigPlugin: PluginOption[] = [
  autoIncludeTSPlugin({
    entries: [
      { entry: 'hulibot.ts', dir: path.resolve(__dirname, '../hulibot-core/protocol') },
      { entry: 'hulibot.ts', dir: path.resolve(__dirname, '../hulibot-onebot/action/test') },
    ],
  }),
  react({ tsDecorators: true }),
  cp({
    targets: [
      { src: '../hulibot-napi-loader/', dest: 'dist', flatten: true },
      { src: '../hulibot-native/', dest: 'dist/native', flatten: false },
      { src: '../hulibot-core/external/hulibot.json', dest: 'dist/config/' },
      { src: '../hulibot-webui-frontend/dist/', dest: 'dist/static/', flatten: false },
      { src: './hulibot.cjs', dest: 'dist' },
      { src: './nativeLoader.cjs', dest: 'dist' },
      { src: './preload.cjs', dest: 'dist' },
      { src: './renderer.js', dest: 'dist' },
      { src: '../../package.json', dest: 'dist' },
      { src: '../../logo.png', dest: 'dist' },
    ],
  }),
  nodeResolve(),
  hulibotVersion(),
];
const FrameworkBaseConfig = () =>
  defineConfig({
    resolve: {
      conditions: ['node', 'default'],
      alias: {
        '@/hulibot-core': resolve(__dirname, '../hulibot-core'),
        '@/hulibot-common': resolve(__dirname, '../hulibot-common'),
        '@/hulibot-onebot': resolve(__dirname, '../hulibot-onebot'),
        '@/hulibot-pty': resolve(__dirname, '../hulibot-pty'),
        '@/hulibot-webui-backend': resolve(__dirname, '../hulibot-webui-backend'),
        '@/hulibot-image-size': resolve(__dirname, '../hulibot-image-size'),
        '@/hulibot-protocol': resolve(__dirname, '../hulibot-protocol'),
        '@/hulibot-adapter': resolve(__dirname, '../hulibot-adapter'),
      },
    },
    build: {
      sourcemap: false,
      target: 'esnext',
      minify: false,
      lib: {
        entry: {
          hulibot: path.resolve(__dirname, 'hulibot.ts'),
          'worker/conoutSocketWorker': path.resolve(__dirname, '../hulibot-pty/worker/conoutSocketWorker.ts'),
        },
        formats: ['es'],
        fileName: (_, entryName) => `${entryName}.mjs`,
      },
      rollupOptions: {
        external: [...nodeModules, ...external],
      },
    },
  });
export default defineConfig((): UserConfig => {
  return {
    ...FrameworkBaseConfig(),
    plugins: [...FrameworkBaseConfigPlugin],
  };
});
