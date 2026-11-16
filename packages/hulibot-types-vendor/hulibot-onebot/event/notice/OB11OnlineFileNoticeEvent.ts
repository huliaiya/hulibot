import { OB11BaseNoticeEvent } from './OB11BaseNoticeEvent';
import { HulibotCore } from '../../../hulibot-core';
export declare abstract class OB11OnlineFileNoticeEvent extends OB11BaseNoticeEvent {
    peer_id: number;
    protected constructor(core: HulibotCore, peer_id: number);
}
