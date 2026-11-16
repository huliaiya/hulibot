import { OB11GroupNoticeEvent } from './OB11GroupNoticeEvent';
import { HulibotCore } from '../../../hulibot-core';
export declare class OB11GroupBanEvent extends OB11GroupNoticeEvent {
    notice_type: string;
    operator_id: number;
    duration: number;
    sub_type: 'ban' | 'lift_ban';
    constructor(core: HulibotCore, groupId: number, userId: number, operatorId: number, duration: number, sub_type: 'ban' | 'lift_ban');
}
