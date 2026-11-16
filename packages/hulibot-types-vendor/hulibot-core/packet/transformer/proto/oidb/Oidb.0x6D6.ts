export declare const OidbSvcTrpcTcp0x6D6: {
    file: import("hulibot-protobuf").MessageProtoFieldType<() => {
        groupUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        busId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        entrance: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        targetDirectory: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        localDirectory: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
        fileSha1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        fileSha3: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        fileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        field15: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
    }, true, false>;
    download: import("hulibot-protobuf").MessageProtoFieldType<() => {
        groupUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        busId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, true, false>;
    delete: import("hulibot-protobuf").MessageProtoFieldType<() => {
        groupUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        busId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, true, false>;
    rename: import("hulibot-protobuf").MessageProtoFieldType<() => {
        groupUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        busId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        parentFolder: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        newFileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, true, false>;
    move: import("hulibot-protobuf").MessageProtoFieldType<() => {
        groupUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        busId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        parentDirectory: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        targetDirectory: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, true, false>;
};
export declare const OidbSvcTrpcTcp0x6D6Upload: {
    groupUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    busId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    entrance: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    targetDirectory: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    localDirectory: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    fileSha1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    fileSha3: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    fileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    field15: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
};
export declare const OidbSvcTrpcTcp0x6D6Download: {
    groupUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    busId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
export declare const OidbSvcTrpcTcp0x6D6Delete: {
    groupUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    busId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
export declare const OidbSvcTrpcTcp0x6D6Rename: {
    groupUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    busId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    parentFolder: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    newFileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
export declare const OidbSvcTrpcTcp0x6D6Move: {
    groupUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    busId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    parentDirectory: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    targetDirectory: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
export declare const OidbSvcTrpcTcp0x6D6Response: {
    upload: import("hulibot-protobuf").MessageProtoFieldType<() => {
        retCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        retMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        clientWording: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        uploadIp: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        serverDns: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        busId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        checkKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        fileKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        boolFileExist: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
        uploadIpLanV4: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
        uploadIpLanV6: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
        uploadPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, false>;
    download: import("hulibot-protobuf").MessageProtoFieldType<() => {
        retCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        retMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        clientWording: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        downloadIp: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        downloadDns: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        downloadUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        fileSha1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        fileSha3: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        fileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        cookieVal: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        saveFileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        previewPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, false>;
    delete: import("hulibot-protobuf").MessageProtoFieldType<() => {
        retCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        retMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        clientWording: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, false, false>;
    rename: import("hulibot-protobuf").MessageProtoFieldType<() => {
        retCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        retMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        clientWording: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, false, false>;
    move: import("hulibot-protobuf").MessageProtoFieldType<() => {
        retCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        retMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        clientWording: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, false, false>;
};
export declare const OidbSvcTrpcTcp0x6D6_0Response: {
    retCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    retMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    clientWording: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    uploadIp: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    serverDns: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    busId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    checkKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    fileKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    boolFileExist: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
    uploadIpLanV4: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
    uploadIpLanV6: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
    uploadPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const OidbSvcTrpcTcp0x6D6_2Response: {
    retCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    retMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    clientWording: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    downloadIp: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    downloadDns: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    downloadUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    fileSha1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    fileSha3: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    fileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    cookieVal: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    saveFileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    previewPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const OidbSvcTrpcTcp0x6D6_3_4_5Response: {
    retCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    retMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    clientWording: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
