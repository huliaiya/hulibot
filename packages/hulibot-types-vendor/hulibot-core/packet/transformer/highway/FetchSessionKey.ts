import * as proto from '../../../packet/transformer/proto';
import { OidbPacket, PacketTransformer } from '../../../packet/transformer/base';
declare class FetchSessionKey extends PacketTransformer<typeof proto.HttpConn0x6ff_501Response> {
    build(): OidbPacket;
    parse(data: Buffer): import("hulibot-protobuf").any {
            sigSession: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, false, false>;
            sessionKey: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, false, false>;
            serverInfos: import("hulibot-protobuf").MessageProtoFieldType<() => {
                serviceType: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
                serverAddrs: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    type: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
                    ip: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.FIXED32, false, false>;
                    port: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
                    area: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
                }, false, true>;
            }, false, true>;
        }, false, false>;
    }>;
}
declare const _default: FetchSessionKey;
export default _default;
