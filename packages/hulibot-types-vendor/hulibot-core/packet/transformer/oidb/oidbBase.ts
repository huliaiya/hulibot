import * as proto from '../../../packet/transformer/proto';
import { OidbPacket, PacketTransformer } from '../../../packet/transformer/base';
declare class OidbBase extends PacketTransformer<typeof proto.OidbSvcTrpcTcpBase> {
    build(cmd: number, subCmd: number, body: Uint8Array, isUid?: boolean, _isLafter?: boolean): OidbPacket;
    parse(data: Buffer): import("hulibot-protobuf").any;
        subCommand: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
        errorCode: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
        body: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, false, false>;
        errorMsg: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, true, false>;
        isReserved: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
    }>;
}
declare const _default: OidbBase;
export default _default;
