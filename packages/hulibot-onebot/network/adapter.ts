import { NetworkAdapterConfig } from '@/hulibot-onebot/config/config';
import { LogWrapper } from 'hulibot-core/helper/log';
import { HulibotCore } from 'hulibot-core';
import { HulibotOneBot11Adapter } from '@/hulibot-onebot/index';
import { ActionMap } from '@/hulibot-onebot/action';
import { OB11EmitEventContent, OB11NetworkReloadType } from '@/hulibot-onebot/network/index';

export abstract class IOB11NetworkAdapter<CT extends NetworkAdapterConfig> {
  name: string;
  isEnable: boolean = false;
  config: CT;
  readonly logger: LogWrapper;
  readonly core: HulibotCore;
  readonly obContext: HulibotOneBot11Adapter;
  readonly actions: ActionMap;

  constructor (name: string, config: CT, core: HulibotCore, obContext: HulibotOneBot11Adapter, actions: ActionMap) {
    this.name = name;
    this.config = structuredClone(config);
    this.core = core;
    this.obContext = obContext;
    this.actions = actions;
    this.logger = core.context.logger;
  }

  abstract onEvent<T extends OB11EmitEventContent> (event: T): Promise<void>;

  abstract open (): void | Promise<void>;

  abstract close (): void | Promise<void>;

  abstract reload (config: unknown): OB11NetworkReloadType | Promise<OB11NetworkReloadType>;

  get isActive (): boolean {
    return this.isEnable;
  }
}
