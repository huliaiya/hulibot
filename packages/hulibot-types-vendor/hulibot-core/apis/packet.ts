import { InstanceContext, HulibotCore } from '../index';
import { PacketClientSession } from '../packet/clientSession';
import { LogWrapper } from '../helper/log';
export declare class NTQQPacketApi {
    context: InstanceContext;
    core: HulibotCore;
    logger: LogWrapper;
    qqVersion: string | undefined;
    pkt: PacketClientSession;
    errStack: string[];
    packetStatus: boolean;
    constructor(context: InstanceContext, core: HulibotCore);
    initApi(): Promise<void>;
    get available(): boolean;
    get clientLogStack(): string;
    InitSendPacket(qqVer: string): Promise<boolean>;
}
