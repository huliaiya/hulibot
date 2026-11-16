export declare function decodeProfileLikeTip(buffer: Uint8Array): import("hulibot-protobuf").any;
    subType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    content: import("hulibot-protobuf").MessageProtoFieldType<() => {
        msg: import("hulibot-protobuf").MessageProtoFieldType<() => {
            times: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            time: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            detail: import("hulibot-protobuf").MessageProtoFieldType<() => {
                txt: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                uin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT64, false, false>;
                nickname: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            }, false, false>;
        }, false, false>;
    }, false, false>;
}>;
export declare function decodeSysMessage(buffer: Uint8Array): import("hulibot-protobuf").any {
        PeerNumber: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        PeerString: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        Uin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        Uid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    }, false, true>;
    msgSpec: import("hulibot-protobuf").MessageProtoFieldType<() => {
        msgType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        subType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        subSubType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        msgSeq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        time: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        msgId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
        other: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, true>;
    bodyWrapper: import("hulibot-protobuf").MessageProtoFieldType<() => {
        wrappedBody: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    }, false, false>;
}>;
