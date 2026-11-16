import * as proto from '../../../packet/transformer/proto';
import { OidbPacket, PacketTransformer } from '../../../packet/transformer/base';
import { PacketMsgFileElement } from '../../../packet/message/element';
declare class UploadGroupFile extends PacketTransformer<typeof proto.OidbSvcTrpcTcp0x6D6Response> {
    build(groupUin: number, file: PacketMsgFileElement): OidbPacket;
    parse(data: Buffer): import("hulibot-protobuf").any {
            retCode: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.INT32, false, false>;
            retMsg: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            clientWording: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            uploadIp: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            serverDns: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            busId: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.INT32, false, false>;
            fileId: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            checkKey: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, false, false>;
            fileKey: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, false, false>;
            boolFileExist: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BOOL, false, false>;
            uploadIpLanV4: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, true>;
            uploadIpLanV6: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, true>;
            uploadPort: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
        }, false, false>;
        download: import("hulibot-protobuf").MessageProtoFieldType<() => {
            retCode: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.INT32, false, false>;
            retMsg: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            clientWording: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            downloadIp: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            downloadDns: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            downloadUrl: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, false, false>;
            fileSha1: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, false, false>;
            fileSha3: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, false, false>;
            fileMd5: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, false, false>;
            cookieVal: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.BYTES, false, false>;
            saveFileName: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            previewPort: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
        }, false, false>;
        delete: import("hulibot-protobuf").MessageProtoFieldType<() => {
            retCode: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.INT32, false, false>;
            retMsg: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            clientWording: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
        }, false, false>;
        rename: import("hulibot-protobuf").MessageProtoFieldType<() => {
            retCode: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.INT32, false, false>;
            retMsg: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            clientWording: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
        }, false, false>;
        move: import("hulibot-protobuf").MessageProtoFieldType<() => {
            retCode: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.INT32, false, false>;
            retMsg: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            clientWording: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
        }, false, false>;
    }>;
}
declare const _default: UploadGroupFile;
export default _default;
