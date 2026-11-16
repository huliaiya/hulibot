import type { HulibotCore } from '../../hulibot-core';
export declare abstract class ConfigBase<T> {
    name: string;
    core: HulibotCore;
    configPath: string;
    configData: T;
    ajv: any;
    validate: any;
    protected constructor(name: string, core: HulibotCore, configPath: string, ConfigSchema: any);
    getConfigPath(pathName?: string): string;
    read(): T;
    private loadConfig;
    save(newConfigData?: T): void;
    private handleError;
}
