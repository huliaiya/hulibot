import { OB11BaseNoticeEvent } from './OB11BaseNoticeEvent';
import { HulibotCore } from '../../../hulibot-core';
export declare class OB11FriendRecallNoticeEvent extends OB11BaseNoticeEvent {
    notice_type: string;
    user_id: number;
    message_id: number;
    constructor(core: HulibotCore, userId: number, messageId: number);
}
