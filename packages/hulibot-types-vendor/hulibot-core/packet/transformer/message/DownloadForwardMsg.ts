import * as proto from '../../../packet/transformer/proto';
import { OidbPacket, PacketTransformer } from '../../../packet/transformer/base';
declare class DownloadForwardMsg extends PacketTransformer<typeof proto.RecvLongMsgResp> {
    build(uid: string, resId: string): OidbPacket;
    parse(data: Buffer): import("hulibot-protobuf").any {
            resId: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            payload: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, false, false>;
        }, false, false>;
        settings: import("hulibot-protobuf").MessageProtoFieldType<() => {
            field1: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
            field2: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
            field3: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
            field4: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
        }, false, false>;
    }>;
}
declare const _default: DownloadForwardMsg;
export default _default;
