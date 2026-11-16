import { OB11GroupNoticeEvent } from './OB11GroupNoticeEvent';
import { HulibotCore } from '../../../hulibot-core';
export declare class OB11GroupNameEvent extends OB11GroupNoticeEvent {
    notice_type: string;
    sub_type: string;
    name_new: string;
    constructor(core: HulibotCore, groupId: number, userId: number, nameNew: string);
}
