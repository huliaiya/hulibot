export declare const GroupAdminExtra: {
    adminUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    isPromote: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
};
export declare const GroupAdminBody: {
    extraDisable: import("hulibot-protobuf").MessageProtoFieldType<() => {
        adminUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        isPromote: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
    }, false, false>;
    extraEnable: import("hulibot-protobuf").MessageProtoFieldType<() => {
        adminUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        isPromote: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
    }, false, false>;
};
export declare const GroupAdmin: {
    groupUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    flag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    isPromote: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
    body: import("hulibot-protobuf").MessageProtoFieldType<() => {
        extraDisable: import("hulibot-protobuf").MessageProtoFieldType<() => {
            adminUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            isPromote: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
        }, false, false>;
        extraEnable: import("hulibot-protobuf").MessageProtoFieldType<() => {
            adminUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            isPromote: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
        }, false, false>;
    }, false, false>;
};
