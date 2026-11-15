/// <reference types="vite/client" />

declare global {
  interface ImportMetaEnv {
    readonly VITE_HULIBOT_VERSION: string;
  }
}

export {};
