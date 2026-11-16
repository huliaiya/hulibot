import * as proto from '../../../packet/transformer/proto';
import { OidbPacket, PacketTransformer } from '../../../packet/transformer/base';
declare class ImageOCR extends PacketTransformer<typeof proto.OidbSvcTrpcTcp0xE07_0_Response> {
    build(url: string): OidbPacket;
    parse(data: Buffer): import("hulibot-protobuf").any;
        errMsg: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
        wording: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
        ocrRspBody: import("hulibot-protobuf").MessageProtoFieldType<() => {
            textDetections: import("hulibot-protobuf").MessageProtoFieldType<() => {
                detectedText: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
                confidence: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
                polygon: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    coordinates: import("hulibot-protobuf").MessageProtoFieldType<() => {
                        x: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.INT32, false, false>;
                        y: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.INT32, false, false>;
                    }, false, true>;
                }, false, false>;
                advancedInfo: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            }, false, true>;
            language: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            requestId: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            ocrLanguageList: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, true>;
            dstTranslateLanguageList: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, true>;
            languageList: import("hulibot-protobuf").MessageProtoFieldType<() => {
                languageCode: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
                languageDesc: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            }, false, true>;
            afterCompressWeight: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
            afterCompressHeight: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
        }, false, false>;
    }>;
}
declare const _default: ImageOCR;
export default _default;
