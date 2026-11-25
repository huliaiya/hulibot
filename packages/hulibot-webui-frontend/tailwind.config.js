import { createRequire } from 'node:module';
import { heroui } from '@heroui/theme';

// pnpm 的 node-linker=hoisted 下 @heroui/theme 落在工作区根目录，
// 固定写 './node_modules/@heroui/theme/dist' 在子包里扫不到，组件样式类会整批缺失。
const require = createRequire(import.meta.url);
const herouiThemeDist = require.resolve('@heroui/theme/package.json')
  .replace(/package\.json$/, 'dist/**/*.{js,mjs,ts,jsx,tsx}');

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/layouts/**/*.{js,ts,jsx,tsx,mdx}',
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    herouiThemeDist,
  ],
  safelist: [
    {
      pattern:
        /bg-(primary|secondary|success|danger|warning|default)-(50|100|200|300|400|500|600|700|800|900)/,
    },
  ],
  theme: {
    extend: {
      fontFamily: {
        mono: [
          'ui-monospace',
          'SFMono-Regular',
          'SF Mono',
          'Menlo',
          'Consolas',
          'Liberation Mono',
          'JetBrains Mono',
          'monospace',
        ],
      },
    },
  },
  darkMode: 'class',
  plugins: [
    heroui({
      themes: {
        light: {
          colors: {
            primary: {
              DEFAULT: '#38BDF8', // 浅蓝
              foreground: '#fff',
              50: '#F0F9FF',
              100: '#E0F2FE',
              200: '#BAE6FD',
              300: '#7DD3FC',
              400: '#38BDF8',
              500: '#0EA5E9',
              600: '#0284C7',
              700: '#0369A1',
              800: '#075985',
              900: '#0C4A6E',
            },
            secondary: {
              DEFAULT: '#88C0D0', // 冰霜蓝
              foreground: '#fff',
              50: '#F0F9FC',
              100: '#D7F0F8',
              200: '#AEE1F2',
              300: '#88C0D0',
              400: '#5E9FBF',
              500: '#4C8DAE',
              600: '#3A708C',
              700: '#2A546A',
              800: '#1A3748',
              900: '#0B1B26',
            },
            danger: {
              DEFAULT: '#38BDF8',
              foreground: '#fff',
              50: '#F0F9FF',
              100: '#E0F2FE',
              200: '#BAE6FD',
              300: '#7DD3FC',
              400: '#38BDF8',
              500: '#0EA5E9',
              600: '#0284C7',
              700: '#0369A1',
              800: '#075985',
              900: '#0C4A6E',
            },
          },
        },
        dark: {
          colors: {
            primary: {
              DEFAULT: '#38BDF8',
              foreground: '#fff',
              50: '#0C4A6E',
              100: '#075985',
              200: '#0369A1',
              300: '#0284C7',
              400: '#0EA5E9',
              500: '#38BDF8',
              600: '#7DD3FC',
              700: '#BAE6FD',
              800: '#E0F2FE',
              900: '#F0F9FF',
            },
            danger: {
              DEFAULT: '#38BDF8',
              foreground: '#fff',
              50: '#0C4A6E',
              100: '#075985',
              200: '#0369A1',
              300: '#0284C7',
              400: '#0EA5E9',
              500: '#38BDF8',
              600: '#7DD3FC',
              700: '#BAE6FD',
              800: '#E0F2FE',
              900: '#F0F9FF',
            },
          },
        },
      },
    }),
  ],
};
