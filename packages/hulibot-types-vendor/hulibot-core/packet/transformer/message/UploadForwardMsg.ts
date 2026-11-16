import * as proto from '../../../packet/transformer/proto';
import { OidbPacket, PacketTransformer } from '../../../packet/transformer/base';
import { PacketMsg } from '../../../packet/message/message';
declare class UploadForwardMsg extends PacketTransformer<typeof proto.SendLongMsgResp> {
    build(selfUid: string, msg: PacketMsg[], groupUin?: number): OidbPacket;
    parse(data: Buffer): import("hulibot-protobuf").any {
            resId: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
        }, false, false>;
        settings: import("hulibot-protobuf").MessageProtoFieldType<() => {
            field1: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
            field2: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
            field3: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
            field4: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
        }, false, false>;
    }>;
}
declare const _default: UploadForwardMsg;
export default _default;
