import { OB11GroupNoticeEvent } from './OB11GroupNoticeEvent';
import { HulibotCore } from '../../../hulibot-core';
export declare class OB11GroupRecallNoticeEvent extends OB11GroupNoticeEvent {
    notice_type: string;
    operator_id: number;
    message_id: number;
    constructor(core: HulibotCore, groupId: number, userId: number, operatorId: number, messageId: number);
}
