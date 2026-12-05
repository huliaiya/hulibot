import { ConfigBase } from '../helper/config-base';
import { HulibotCore } from '../index';
import { Static } from '@sinclair/typebox';
export declare const HulibotConfigSchema: import("@sinclair/typebox").TObject<{
    fileLog: import("@sinclair/typebox").TBoolean;
    consoleLog: import("@sinclair/typebox").TBoolean;
    fileLogLevel: import("@sinclair/typebox").TString;
    consoleLogLevel: import("@sinclair/typebox").TString;
    errorLog: import("@sinclair/typebox").TBoolean;
    errorLogRetentionDays: import("@sinclair/typebox").TNumber;
    packetBackend: import("@sinclair/typebox").TString;
    packetServer: import("@sinclair/typebox").TString;
    o3HookMode: import("@sinclair/typebox").TNumber;
}>;
export type HulibotConfig = Static<typeof HulibotConfigSchema>;
export declare class HulibotConfigLoader extends ConfigBase<HulibotConfig> {
    constructor(core: HulibotCore, configPath: string, schema: any);
}
