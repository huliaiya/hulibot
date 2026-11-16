import { HulibotCore } from '../../../hulibot-core';
import { OB11BaseRequestEvent } from './OB11BaseRequestEvent';
export declare class OB11FriendRequestEvent extends OB11BaseRequestEvent {
    request_type: string;
    user_id: number;
    comment: string;
    flag: string;
    constructor(core: HulibotCore, user_id: number, comment: string, flag: string);
}
