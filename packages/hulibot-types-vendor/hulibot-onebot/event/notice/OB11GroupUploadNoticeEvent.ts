import { OB11GroupNoticeEvent } from './OB11GroupNoticeEvent';
import { HulibotCore } from '../../../hulibot-core';
export interface GroupUploadFile {
    id: string;
    name: string;
    size: number;
    busid: number;
}
export declare class OB11GroupUploadNoticeEvent extends OB11GroupNoticeEvent {
    notice_type: string;
    file: GroupUploadFile;
    constructor(core: HulibotCore, groupId: number, userId: number, file: GroupUploadFile);
}
