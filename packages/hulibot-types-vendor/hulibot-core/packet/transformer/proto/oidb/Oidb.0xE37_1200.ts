export declare const OidbSvcTrpcTcp0XE37_1200: {
    subCommand: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    field2: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    body: import("hulibot-protobuf").MessageProtoFieldType<() => {
        receiverUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        fileUuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        fileHash: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        t2: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    }, true, false>;
    field101: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    field102: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    field200: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    field99999: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
};
export declare const OidbSvcTrpcTcp0XE37_1200Body: {
    receiverUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    fileUuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    fileHash: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    t2: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
};
export declare const OidbSvcTrpcTcp0XE37_1200Response: {
    command: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    subCommand: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    body: import("hulibot-protobuf").MessageProtoFieldType<() => {
        field10: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        state: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        result: import("hulibot-protobuf").MessageProtoFieldType<() => {
            server: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
            port: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
            url: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
            additionalServer: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
            ssoPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
            ssoUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
            extra: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        }, true, false>;
        metadata: import("hulibot-protobuf").MessageProtoFieldType<() => {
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
export declare const OidbSvcTrpcTcp0XE37_1200ResponseBody: {
    field10: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    state: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    result: import("hulibot-protobuf").MessageProtoFieldType<() => {
        server: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        port: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        url: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        additionalServer: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
        ssoPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        ssoUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        extra: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
    }, true, false>;
    metadata: import("hulibot-protobuf").MessageProtoFieldType<() => {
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
export declare const OidbSvcTrpcTcp0XE37_1200Result: {
    server: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    port: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    url: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    additionalServer: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
    ssoPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    ssoUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    extra: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
};
export declare const OidbSvcTrpcTcp0XE37_800_1200Metadata: {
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
};
