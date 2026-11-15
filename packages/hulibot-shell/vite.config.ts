import cp from 'vite-plugin-cp';
import { defineConfig, PluginOption, UserConfig } from 'vite';
import path, { resolve } from 'path';
import nodeResolve from '@rollup/plugin-node-resolve';
import { builtinModules } from 'module';
import hulibotVersion from 'hulibot-vite/vite-plugin-version.js';
import { autoIncludeTSPlugin } from 'hulibot-vite/vite-auto-include.js';
import react from '@vitejs/plugin-react-swc';

// 依赖排除
const external = [
  'ws',
  'express',
  'electron',
];

const nodeModules = [...builtinModules, builtinModules.map((m) => `node:${m}`), 'node:sqlite'].flat();
const ShellBaseConfigPlugin: PluginOption[] = [
  react({ tsDecorators: true }),
  autoIncludeTSPlugin({
    entries: [
      { entry: 'hulibot.ts', dir: path.resolve(__dirname, '../hulibot-core/protocol') },
      { entry: 'hulibot.ts', dir: path.resolve(__dirname, '../hulibot-onebot/action/test') },
    ],
  }),
  cp({
    targets: [
      { src: '../hulibot-native/', dest: 'dist/native', flatten: false },
      { src: '../hulibot-webui-frontend/dist/', dest: 'dist/static/', flatten: false },
      { src: '../hulibot-webui-backend/src/assets/sw_template.js', dest: 'dist/static/' },
      { src: '../hulibot-core/external/hulibot.json', dest: 'dist/config/' },
      { src: '../../package.json', dest: 'dist' },
      { src: '../hulibot-shell-loader', dest: 'dist' },
    ],
  }),
  nodeResolve(),
  hulibotVersion(),
];
const ShellBaseConfig = (source_map: boolean = false) =>
  defineConfig({
    resolve: {
      conditions: ['node', 'default'],
      alias: {
        '@/hulibot-core': resolve(__dirname, '../hulibot-core'),
        '@/hulibot-common': resolve(__dirname, '../hulibot-common'),
        '@/hulibot-onebot': resolve(__dirname, '../hulibot-onebot'),
        '@/hulibot-pty': resolve(__dirname, '../hulibot-pty'),
        '@/hulibot-dpapi': resolve(__dirname, '../hulibot-dpapi'),
        '@/hulibot-webui-backend': resolve(__dirname, '../hulibot-webui-backend'),
        '@/hulibot-image-size': resolve(__dirname, '../hulibot-image-size'),
        '@/hulibot-protocol': resolve(__dirname, '../hulibot-protocol'),
      },
    },
    build: {
      sourcemap: source_map,
      target: 'esnext',
      minify: source_map ? false : 'esbuild',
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
export default defineConfig(({ mode }): UserConfig => {
  if (mode === 'development') {
    return {
      ...ShellBaseConfig(true),
      plugins: [...ShellBaseConfigPlugin],
    };
  }
  return {
    ...ShellBaseConfig(),
    plugins: [...ShellBaseConfigPlugin],
  };
});
