export declare const OidbSvcTrpcTcp0X9067_202: {
    ReqHead: import("hulibot-protobuf").MessageProtoFieldType<() => {
        Common: import("hulibot-protobuf").MessageProtoFieldType<() => {
            RequestId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            Command: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        }, false, false>;
        Scene: import("hulibot-protobuf").MessageProtoFieldType<() => {
            RequestType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            BusinessType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            SceneType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            C2C: import("hulibot-protobuf").MessageProtoFieldType<() => {
                AccountType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                TargetUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            }, true, false>;
            Group: import("hulibot-protobuf").MessageProtoFieldType<() => {
                GroupUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            }, true, false>;
        }, false, false>;
        Client: import("hulibot-protobuf").MessageProtoFieldType<() => {
            AgentType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        }, false, false>;
    }, false, false>;
    DownloadRKeyReq: import("hulibot-protobuf").MessageProtoFieldType<() => {
        key: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, true>;
    }, false, false>;
};
export declare const OidbSvcTrpcTcp0X9067_202Key: {
    key: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, true>;
};
export declare const OidbSvcTrpcTcp0X9067_202_RkeyList: {
    rkey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    ttl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    time: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const OidbSvcTrpcTcp0X9067_202_Data: {
    rkeyList: import("hulibot-protobuf").MessageProtoFieldType<() => {
        rkey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        ttl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
        time: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, true>;
};
export declare const OidbSvcTrpcTcp0X9067_202_Rsp_Body: {
    data: import("hulibot-protobuf").MessageProtoFieldType<() => {
        rkeyList: import("hulibot-protobuf").MessageProtoFieldType<() => {
            rkey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            ttl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
            time: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        }, false, true>;
    }, false, false>;
};
