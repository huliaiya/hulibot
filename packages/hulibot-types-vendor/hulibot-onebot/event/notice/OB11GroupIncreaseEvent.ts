import { OB11GroupNoticeEvent } from './OB11GroupNoticeEvent';
import { HulibotCore } from '../../../hulibot-core';
type GroupIncreaseSubType = 'approve' | 'invite';
export declare class OB11GroupIncreaseEvent extends OB11GroupNoticeEvent {
    notice_type: string;
    operator_id: number;
    sub_type: GroupIncreaseSubType;
    constructor(core: HulibotCore, groupId: number, userId: number, operatorId: number, subType?: GroupIncreaseSubType);
}
export {};
