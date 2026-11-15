import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
  },
  resolve: {
    alias: {
      '@/hulibot-rpc': resolve(__dirname, '../hulibot-rpc'),
      '@/hulibot-image-size': resolve(__dirname, '../hulibot-image-size'),
      '@/hulibot-test': resolve(__dirname, '.'),
      '@/hulibot-common': resolve(__dirname, '../hulibot-common'),
      '@/hulibot-core': resolve(__dirname, '../hulibot-core'),
      '@/hulibot-onebot': resolve(__dirname, '../hulibot-onebot'),
      '@/hulibot-shell': resolve(__dirname, '../hulibot-shell'),
      '@/hulibot-webui-backend': resolve(__dirname, '../hulibot-webui-backend'),
      'hulibot-protobuf': resolve(__dirname, '../hulibot-protobuf/NapProto.ts'),
    },
  },
});
