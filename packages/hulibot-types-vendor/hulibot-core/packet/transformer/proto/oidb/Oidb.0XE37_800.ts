export declare const OidbSvcTrpcTcp0XE37_800: {
    subCommand: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    field2: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    body: import("hulibot-protobuf").MessageProtoFieldType<() => {
        senderUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        receiverUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        fileUuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        fileHash: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    }, true, false>;
    field101: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    field102: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    field200: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
};
export declare const OidbSvcTrpcTcp0XE37_800Body: {
    senderUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    receiverUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    fileUuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    fileHash: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
};
export declare const OidbSvcTrpcTcp0XE37Response: {
    command: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    seq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    upload: import("hulibot-protobuf").MessageProtoFieldType<() => {
        retCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        retMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        totalSpace: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT64, false, false>;
        usedSpace: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT64, false, false>;
        uploadedSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT64, false, false>;
        uploadIp: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        uploadDomain: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        uploadPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        uuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        uploadKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        boolFileExist: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
        packSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        uploadIpList: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
        uploadHttpsPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        uploadHttpsDomain: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        uploadDns: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        uploadLanip: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        fileAddon: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        mediaPlatformUploadKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
    }, true, false>;
    businessId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    clientType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    flagSupportMediaPlatform: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
};
export declare const ApplyUploadRespV3: {
    retCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    retMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    totalSpace: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT64, false, false>;
    usedSpace: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT64, false, false>;
    uploadedSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT64, false, false>;
    uploadIp: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    uploadDomain: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    uploadPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    uuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    uploadKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
    boolFileExist: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
    packSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    uploadIpList: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
    uploadHttpsPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    uploadHttpsDomain: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    uploadDns: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    uploadLanip: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    fileAddon: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    mediaPlatformUploadKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
};
export declare const OidbSvcTrpcTcp0XE37_800Response: {
    command: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    subCommand: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    body: import("hulibot-protobuf").MessageProtoFieldType<() => {
        field10: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        field30: import("hulibot-protobuf").MessageProtoFieldType<() => {
            uin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
            field2: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
            field3: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
            size: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
            timestamp: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
            fileUuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
            fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
            field100: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
            field101: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
            field110: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
            timestamp1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
            fileHash: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
            field141: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
            field142: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        }, true, false>;
    }, true, false>;
    field50: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
};
export declare const OidbSvcTrpcTcp0XE37_800ResponseBody: {
    field10: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    field30: import("hulibot-protobuf").MessageProtoFieldType<() => {
        uin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        field2: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        field3: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        size: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        timestamp: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        fileUuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        field100: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        field101: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        field110: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        timestamp1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        fileHash: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        field141: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        field142: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
    }, true, false>;
};
