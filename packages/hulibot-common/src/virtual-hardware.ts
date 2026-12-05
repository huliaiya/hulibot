export interface VirtualHardwareConfig {
  enabled: boolean;
  cpuModel: string;
  cpuCores: number;
  cpuSpeedGHz: number;
  cpuUsagePercent: number;
  memoryTotalMB: number;
  memoryUsagePercent: number;
  arch: string;
}

export const DEFAULT_VIRTUAL_HARDWARE: VirtualHardwareConfig = {
  enabled: false,
  cpuModel: 'Qualcomm Snapdragon 8 Gen 2',
  cpuCores: 8,
  cpuSpeedGHz: 3.19,
  cpuUsagePercent: 0,
  memoryTotalMB: 8192,
  memoryUsagePercent: 0,
  arch: 'Android 14 arm64-v8a',
};

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const positiveNumber = (value: unknown, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const zeroOrPositiveNumber = (value: unknown, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

export function normalizeVirtualHardwareConfig (config?: Partial<VirtualHardwareConfig>): VirtualHardwareConfig {
  const source = config ?? {};
  return {
    enabled: source.enabled === undefined ? DEFAULT_VIRTUAL_HARDWARE.enabled : Boolean(source.enabled),
    cpuModel: typeof source.cpuModel === 'string' && source.cpuModel.trim()
      ? source.cpuModel.trim()
      : DEFAULT_VIRTUAL_HARDWARE.cpuModel,
    cpuCores: Math.round(clamp(positiveNumber(source.cpuCores, DEFAULT_VIRTUAL_HARDWARE.cpuCores), 1, 256)),
    cpuSpeedGHz: clamp(positiveNumber(source.cpuSpeedGHz, DEFAULT_VIRTUAL_HARDWARE.cpuSpeedGHz), 0.1, 20),
    cpuUsagePercent: clamp(zeroOrPositiveNumber(source.cpuUsagePercent, DEFAULT_VIRTUAL_HARDWARE.cpuUsagePercent), 0, 100),
    memoryTotalMB: Math.round(clamp(positiveNumber(source.memoryTotalMB, DEFAULT_VIRTUAL_HARDWARE.memoryTotalMB), 128, 1048576)),
    memoryUsagePercent: clamp(zeroOrPositiveNumber(source.memoryUsagePercent, DEFAULT_VIRTUAL_HARDWARE.memoryUsagePercent), 0, 100),
    arch: typeof source.arch === 'string' && source.arch.trim()
      ? source.arch.trim()
      : DEFAULT_VIRTUAL_HARDWARE.arch,
  };
}

let virtualHardwareConfig: VirtualHardwareConfig = { ...DEFAULT_VIRTUAL_HARDWARE };

export function setVirtualHardwareConfig (config?: Partial<VirtualHardwareConfig>) {
  virtualHardwareConfig = normalizeVirtualHardwareConfig(config);
}

export function getVirtualHardwareConfig (): VirtualHardwareConfig {
  return virtualHardwareConfig;
}
