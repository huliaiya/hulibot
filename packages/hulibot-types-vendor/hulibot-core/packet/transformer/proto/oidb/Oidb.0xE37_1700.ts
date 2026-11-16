export declare const OidbSvcTrpcTcp0XE37_1700: {
    command: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    seq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    upload: import("hulibot-protobuf").MessageProtoFieldType<() => {
        senderUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        receiverUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        md510MCheckSum: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        sha1CheckSum: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        localPath: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        md5CheckSum: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        sha3CheckSum: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
    }, true, false>;
    businessId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    clientType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    flagSupportMediaPlatform: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
};
export declare const ApplyUploadReqV3: {
    senderUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    receiverUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    md510MCheckSum: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
    sha1CheckSum: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
    localPath: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    md5CheckSum: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
    sha3CheckSum: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
};
