import { ConfigBase, HulibotCore } from 'hulibot-core';

import { HulibotProtocolConfig, HulibotProtocolConfigSchema } from './config';

export class HulibotProtocolConfigLoader extends ConfigBase<HulibotProtocolConfig> {
  constructor (core: HulibotCore, configPath: string) {
    super('hulibot_protocol', core, configPath, HulibotProtocolConfigSchema);
  }
}

export * from './config';
