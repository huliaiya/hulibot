import { OB11BaseNoticeEvent } from './OB11BaseNoticeEvent';
import { HulibotCore } from '../../../hulibot-core';
export declare class BotOfflineEvent extends OB11BaseNoticeEvent {
    notice_type: string;
    user_id: number;
    tag: string;
    message: string;
    constructor(core: HulibotCore, tag: string, message: string);
}
