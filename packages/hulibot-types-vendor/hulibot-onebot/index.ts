import { InstanceContext, HulibotCore } from '../hulibot-core';
import { OB11ConfigLoader } from './config';
import { OB11NetworkManager } from './network';
import { HulibotPathWrapper } from '../hulibot-common/src/path';
import { OneBotFriendApi, OneBotGroupApi, OneBotMsgApi, OneBotQuickActionApi, OneBotUserApi } from './api';
import { ActionMap } from './action';
import { OneBotConfig } from './config/config';
import { OneBotFileApi } from './api/file';
interface ApiListType {
    GroupApi: OneBotGroupApi;
    UserApi: OneBotUserApi;
    FriendApi: OneBotFriendApi;
    MsgApi: OneBotMsgApi;
    QuickActionApi: OneBotQuickActionApi;
    FileApi: OneBotFileApi;
}
export declare class HulibotOneBot11Adapter {
    readonly core: HulibotCore;
    readonly context: InstanceContext;
    configLoader: OB11ConfigLoader;
    apis: ApiListType;
    networkManager: OB11NetworkManager;
    actions: ActionMap;
    private readonly bootTime;
    recallEventCache: Map<string, NodeJS.Timeout>;
    constructor(core: HulibotCore, context: InstanceContext, pathWrapper: HulibotPathWrapper);
    creatOneBotLog(ob11Config: OneBotConfig): Promise<string>;
    InitOneBot(): Promise<void>;
    private reloadNetwork;
    private handleConfigChange;
    private initMsgListener;
    private initBuddyListener;
    private initGroupListener;
    private emitMsg;
    private handleMsg;
    private isSelfMessage;
    private handleGroupEvent;
    private handlePrivateMsgEvent;
    private emitRecallMsg;
    private emitFriendRecallMsg;
    private emitGroupRecallMsg;
}
export * from './types/index';
export * from './api/index';
export * from './event/index';
export * from './config/index';
