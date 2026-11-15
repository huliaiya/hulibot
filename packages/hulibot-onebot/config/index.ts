import { ConfigBase } from 'hulibot-core/helper/config-base';
import type { HulibotCore } from 'hulibot-core';
import { OneBotConfig } from './config';
import { TSchema } from '@sinclair/typebox';

export * from './config';

export class OB11ConfigLoader extends ConfigBase<OneBotConfig> {
  constructor (core: HulibotCore, configPath: string, schema: TSchema) {
    super('onebot11', core, configPath, schema);
  }
}
