import { OB11OnlineFileNoticeEvent } from './OB11OnlineFileNoticeEvent';
import { HulibotCore } from '../../../hulibot-core';
export declare class OB11OnlineFileReceiveEvent extends OB11OnlineFileNoticeEvent {
    notice_type: string;
    sub_type: string;
    constructor(core: HulibotCore, peer_id: number);
}
