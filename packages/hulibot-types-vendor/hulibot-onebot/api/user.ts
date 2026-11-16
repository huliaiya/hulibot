import { HulibotCore } from '../../hulibot-core';
import { HulibotOneBot11Adapter } from '../index';
import { OB11ProfileLikeEvent } from '../event/notice/OB11ProfileLikeEvent';
export declare class OneBotUserApi {
    obContext: HulibotOneBot11Adapter;
    core: HulibotCore;
    constructor(obContext: HulibotOneBot11Adapter, core: HulibotCore);
    parseLikeEvent(wrappedBody: Uint8Array): Promise<OB11ProfileLikeEvent | undefined>;
}
