import { OB11GroupNoticeEvent } from './OB11GroupNoticeEvent';
import { HulibotCore } from '../../../hulibot-core';
export declare class OB11GroupAdminNoticeEvent extends OB11GroupNoticeEvent {
    notice_type: string;
    sub_type: 'set' | 'unset';
    constructor(core: HulibotCore, group_id: number, user_id: number, sub_type: 'set' | 'unset');
}
