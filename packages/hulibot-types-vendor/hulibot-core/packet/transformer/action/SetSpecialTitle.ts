import * as proto from '../../../packet/transformer/proto';
import { OidbPacket, PacketTransformer } from '../../../packet/transformer/base';
declare class SetSpecialTitle extends PacketTransformer<typeof proto.OidbSvcTrpcTcpBase> {
    build(groupCode: number, uid: string, title: string): OidbPacket;
    parse(data: Buffer): import("hulibot-protobuf").any;
        subCommand: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
        errorCode: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
        body: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, false, false>;
        errorMsg: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, true, false>;
        isReserved: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
    }>;
}
declare const _default: SetSpecialTitle;
export default _default;
