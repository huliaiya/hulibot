import { GrayTipElement, HulibotCore } from '../../hulibot-core';
import { HulibotOneBot11Adapter } from '../index';
import { OB11FriendPokeEvent } from '../event/notice/OB11PokeEvent';
export declare class OneBotFriendApi {
    obContext: HulibotOneBot11Adapter;
    core: HulibotCore;
    constructor(obContext: HulibotOneBot11Adapter, core: HulibotCore);
    parsePrivatePokeEvent(grayTipElement: GrayTipElement, uin: number): Promise<OB11FriendPokeEvent | undefined>;
}
