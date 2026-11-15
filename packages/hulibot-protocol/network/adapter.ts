import { NetworkAdapterConfig } from '@/hulibot-protocol/config/config';
import { LogWrapper } from 'hulibot-core/helper/log';
import { HulibotCore } from 'hulibot-core';
import { HulibotProtocolAdapter } from '@/hulibot-protocol/index';
import { ActionMap } from '@/hulibot-protocol/action';
import { HulibotProtocolEmitEventContent, HulibotProtocolNetworkReloadType } from '@/hulibot-protocol/network/index';

export abstract class IHulibotProtocolNetworkAdapter<CT extends NetworkAdapterConfig> {
  name: string;
  isEnable: boolean = false;
  config: CT;
  readonly logger: LogWrapper;
  readonly core: HulibotCore;
  readonly protocolContext: HulibotProtocolAdapter;
  readonly actions: ActionMap;

  constructor (name: string, config: CT, core: HulibotCore, protocolContext: HulibotProtocolAdapter, actions: ActionMap) {
    this.name = name;
    this.config = structuredClone(config);
    this.core = core;
    this.protocolContext = protocolContext;
    this.actions = actions;
    this.logger = core.context.logger;
  }

  abstract onEvent<T extends HulibotProtocolEmitEventContent> (event: T): Promise<void>;

  abstract open (): void | Promise<void>;

  abstract close (): void | Promise<void>;

  abstract reload (config: unknown): HulibotProtocolNetworkReloadType | Promise<HulibotProtocolNetworkReloadType>;

  get isActive (): boolean {
    return this.isEnable;
  }
}
