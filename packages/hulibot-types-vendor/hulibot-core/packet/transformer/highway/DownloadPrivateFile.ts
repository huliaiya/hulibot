import * as proto from '../../../packet/transformer/proto';
import { OidbPacket, PacketTransformer } from '../../../packet/transformer/base';
declare class DownloadPrivateFile extends PacketTransformer<typeof proto.OidbSvcTrpcTcp0XE37_1200Response> {
    build(selfUid: string, fileUUID: string, fileHash: string): OidbPacket;
    parse(data: Buffer): import("hulibot-protobuf").any;
        subCommand: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, true, false>;
        body: import("hulibot-protobuf").MessageProtoFieldType<() => {
            field10: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, true, false>;
            state: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, true, false>;
            result: import("hulibot-protobuf").MessageProtoFieldType<() => {
                server: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, true, false>;
                port: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, true, false>;
                url: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, true, false>;
                additionalServer: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, true>;
                ssoPort: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, true, false>;
                ssoUrl: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, true, false>;
                extra: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, true, false>;
            }, true, false>;
            metadata: import("hulibot-protobuf").MessageProtoFieldType<() => {
                uin: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, true, false>;
                field2: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, true, false>;
                field3: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, true, false>;
                size: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, true, false>;
                timestamp: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, true, false>;
                fileUuid: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, true, false>;
                fileName: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, true, false>;
                field100: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, true, false>;
                field101: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, true, false>;
                field110: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, true, false>;
                timestamp1: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, true, false>;
                fileHash: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, true, false>;
                field141: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, true, false>;
                field142: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, true, false>;
            }, true, false>;
        }, true, false>;
        field50: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, true, false>;
    }>;
}
declare const _default: DownloadPrivateFile;
export default _default;
