import { HulibotCore } from 'hulibot-core';
import { HulibotProtocolResponse } from '@/hulibot-protocol/types';

// 前向声明类型，避免循环依赖
import type { HulibotProtocolAdapter } from '@/hulibot-protocol/index';

// Action 基类
export abstract class BaseAction<PayloadType = unknown, ReturnType = unknown> {
  abstract actionName: string;
  protected core: HulibotCore;
  protected adapter: HulibotProtocolAdapter;

  constructor (adapter: HulibotProtocolAdapter, core: HulibotCore) {
    this.adapter = adapter;
    this.core = core;
  }

  protected abstract _handle (payload: PayloadType): Promise<ReturnType>;

  async handle (payload: PayloadType): Promise<HulibotProtocolResponse<ReturnType>> {
    try {
      const result = await this._handle(payload);
      return {
        status: 'ok',
        retcode: 0,
        data: result,
      };
    } catch (e) {
      return {
        status: 'failed',
        retcode: -1,
        data: null,
        message: e instanceof Error ? e.message : String(e),
      };
    }
  }
}

// Action 映射类型
export type ActionMap = Map<string, BaseAction<unknown, unknown>>;

// 创建 Action 映射

export function createActionMap (_adapter: HulibotProtocolAdapter, _core: HulibotCore): ActionMap {
  const actionMap = new Map<string, BaseAction<unknown, unknown>>();

  // 这里可以注册各种 Action
  // 例如: actionMap.set('send_msg', new SendMsgAction(adapter, core));

  return actionMap;
}
