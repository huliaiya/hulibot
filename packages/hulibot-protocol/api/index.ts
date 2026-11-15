import { HulibotCore } from 'hulibot-core';
import { HulibotProtocolAdapter } from '@/hulibot-protocol/index';

// Hulibot Protocol API 基类
export abstract class HulibotProtocolApiBase {
  protected adapter: HulibotProtocolAdapter;
  protected core: HulibotCore;

  constructor (adapter: HulibotProtocolAdapter, core: HulibotCore) {
    this.adapter = adapter;
    this.core = core;
  }
}

// 消息 API
export class HulibotProtocolMsgApi extends HulibotProtocolApiBase {
  // 消息相关 API 方法可以在这里实现
}

// 用户 API
export class HulibotProtocolUserApi extends HulibotProtocolApiBase {
  // 用户相关 API 方法可以在这里实现
}

// 群组 API
export class HulibotProtocolGroupApi extends HulibotProtocolApiBase {
  // 群组相关 API 方法可以在这里实现
}

// 好友 API
export class HulibotProtocolFriendApi extends HulibotProtocolApiBase {
  // 好友相关 API 方法可以在这里实现
}
