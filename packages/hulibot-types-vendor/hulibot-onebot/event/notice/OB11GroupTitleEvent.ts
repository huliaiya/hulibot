import { OB11GroupNoticeEvent } from './OB11GroupNoticeEvent';
import { HulibotCore } from '../../../hulibot-core';
export declare class OB11GroupTitleEvent extends OB11GroupNoticeEvent {
    notice_type: string;
    sub_type: string;
    title: string;
    constructor(core: HulibotCore, groupId: number, userId: number, title: string);
}
