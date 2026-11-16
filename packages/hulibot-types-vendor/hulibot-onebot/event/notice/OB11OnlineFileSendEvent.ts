import { OB11OnlineFileNoticeEvent } from './OB11OnlineFileNoticeEvent';
import { HulibotCore } from '../../../hulibot-core';
export declare class OB11OnlineFileSendEvent extends OB11OnlineFileNoticeEvent {
    notice_type: string;
    sub_type: 'receive' | 'refuse';
    constructor(core: HulibotCore, peer_id: number, sub_type: 'receive' | 'refuse');
}
