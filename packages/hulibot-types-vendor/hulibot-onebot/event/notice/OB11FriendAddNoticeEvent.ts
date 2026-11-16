import { OB11BaseNoticeEvent } from './OB11BaseNoticeEvent';
import { HulibotCore } from '../../../hulibot-core';
export declare class OB11FriendAddNoticeEvent extends OB11BaseNoticeEvent {
    notice_type: string;
    user_id: number;
    constructor(core: HulibotCore, userId: number);
}
