import { ConfigBase } from '../../hulibot-core/helper/config-base';
import type { HulibotCore } from '../../hulibot-core';
import { OneBotConfig } from './config';
export * from './config';
export declare class OB11ConfigLoader extends ConfigBase<OneBotConfig> {
    constructor(core: HulibotCore, configPath: string, schema: any);
}
