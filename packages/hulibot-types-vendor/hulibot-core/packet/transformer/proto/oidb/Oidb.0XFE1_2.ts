export declare const OidbSvcTrpcTcp0XFE1_2: {
    uin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    key: import("hulibot-protobuf").MessageProtoFieldType<() => {
        key: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, true>;
};
export declare const OidbSvcTrpcTcp0XFE1_2Key: {
    key: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const OidbSvcTrpcTcp0XFE1_2RSP_Status: {
    key: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    value: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
};
export declare const OidbSvcTrpcTcp0XFE1_2RSP_Data: {
    status: import("hulibot-protobuf").MessageProtoFieldType<() => {
        key: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        value: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    }, false, false>;
};
export declare const OidbSvcTrpcTcp0XFE1_2RSP: {
    data: import("hulibot-protobuf").MessageProtoFieldType<() => {
        status: import("hulibot-protobuf").MessageProtoFieldType<() => {
            key: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            value: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
        }, false, false>;
    }, false, false>;
};
