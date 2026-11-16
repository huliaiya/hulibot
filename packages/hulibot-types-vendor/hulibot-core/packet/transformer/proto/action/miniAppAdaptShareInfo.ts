export declare const MiniAppAdaptShareInfoReq: {
    appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    body: import("hulibot-protobuf").MessageProtoFieldType<() => {
        extInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
            field2: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        }, false, false>;
        appid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        title: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        desc: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        time: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
        scene: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        templateType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        businessType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        picUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        vidUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        jumpUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        iconUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        verType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        shareType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        versionId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        withShareTicket: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        webURL: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        appidRich: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        template: import("hulibot-protobuf").MessageProtoFieldType<() => {
            templateId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            templateData: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        }, false, false>;
        field20: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, false, false>;
};
export declare const MiniAppAdaptShareInfoReqBody: {
    extInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
        field2: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    }, false, false>;
    appid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    title: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    desc: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    time: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    scene: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    templateType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    businessType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    picUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    vidUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    jumpUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    iconUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    verType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    shareType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    versionId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    withShareTicket: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    webURL: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    appidRich: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    template: import("hulibot-protobuf").MessageProtoFieldType<() => {
        templateId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        templateData: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, false, false>;
    field20: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
export declare const ExtInfo: {
    field2: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
};
export declare const Template: {
    templateId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    templateData: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
export declare const MiniAppAdaptShareInfoResp: {
    field2: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    field3: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    content: import("hulibot-protobuf").MessageProtoFieldType<() => {
        jsonContent: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, false, false>;
};
export declare const MiniAppAdaptShareInfoRespContent: {
    jsonContent: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
