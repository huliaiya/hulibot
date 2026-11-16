import * as proto from '../../../packet/transformer/proto';
import { OidbPacket, PacketTransformer } from '../../../packet/transformer/base';
import { PacketMsgFileElement } from '../../../packet/message/element';
declare class UploadPrivateFile extends PacketTransformer<typeof proto.OidbSvcTrpcTcp0XE37Response> {
    build(selfUid: string, peerUid: string, file: PacketMsgFileElement): Promise<OidbPacket>;
    parse(data: Buffer): import("hulibot-protobuf").any;
        seq: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.INT32, false, false>;
        upload: import("hulibot-protobuf").MessageProtoFieldType<() => {
            retCode: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.INT32, false, false>;
            retMsg: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, true, false>;
            totalSpace: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.INT64, false, false>;
            usedSpace: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.INT64, false, false>;
            uploadedSize: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.INT64, false, false>;
            uploadIp: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, true, false>;
            uploadDomain: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, true, false>;
            uploadPort: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
            uuid: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, true, false>;
            uploadKey: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, true, false>;
            boolFileExist: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BOOL, false, false>;
            packSize: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.INT32, false, false>;
            uploadIpList: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, true>;
            uploadHttpsPort: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.INT32, false, false>;
            uploadHttpsDomain: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, true, false>;
            uploadDns: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, true, false>;
            uploadLanip: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, true, false>;
            fileAddon: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, true, false>;
            mediaPlatformUploadKey: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, true, false>;
        }, true, false>;
        businessId: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.INT32, false, false>;
        clientType: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.INT32, false, false>;
        flagSupportMediaPlatform: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.INT32, false, false>;
    }>;
}
declare const _default: UploadPrivateFile;
export default _default;
