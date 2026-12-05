interface BypassOptions {
  hook: boolean;
  window: boolean;
  module: boolean;
  process: boolean;
  container: boolean;
  js: boolean;
}

interface HulibotConfig {
  fileLog: boolean;
  consoleLog: boolean;
  fileLogLevel: string;
  consoleLogLevel: string;
  errorLog: boolean;
  errorLogRetentionDays: number;
  packetBackend: string;
  packetServer: string;
  o3HookMode: number;
  autoTimeSync: boolean;
  bypass?: BypassOptions;
}
