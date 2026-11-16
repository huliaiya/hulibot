import { OB11BaseNoticeEvent } from './OB11BaseNoticeEvent';
import { HulibotCore } from '../../../hulibot-core';
export declare abstract class OB11GroupNoticeEvent extends OB11BaseNoticeEvent {
    group_id: number;
    user_id: number;
    constructor(core: HulibotCore, group_id: number, user_id: number);
}
