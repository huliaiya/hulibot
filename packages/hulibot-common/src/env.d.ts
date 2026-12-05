/// <reference types="vite/client" />

declare global {
  interface ImportMetaEnv {
    readonly VITE_HULIBOT_VERSION: string;
    readonly VITE_HULIBOT_COMMIT: string;
    readonly VITE_HULIBOT_BUILD_TIME: string;
  }
}

export {};
