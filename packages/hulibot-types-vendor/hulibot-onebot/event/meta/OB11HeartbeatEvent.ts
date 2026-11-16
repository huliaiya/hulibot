import { OB11BaseMetaEvent } from './OB11BaseMetaEvent';
import { HulibotCore } from '../../../hulibot-core';
interface HeartbeatStatus {
    online: boolean | undefined;
    good: boolean;
}
export declare class OB11HeartbeatEvent extends OB11BaseMetaEvent {
    meta_event_type: string;
    status: HeartbeatStatus;
    interval: number;
    constructor(core: HulibotCore, interval: number, isOnline: boolean, isGood: boolean);
}
export {};
