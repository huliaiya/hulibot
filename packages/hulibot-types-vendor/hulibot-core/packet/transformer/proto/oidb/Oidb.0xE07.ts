export declare const OidbSvcTrpcTcp0xE07_0: {
    version: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    client: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    entrance: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    ocrReqBody: import("hulibot-protobuf").MessageProtoFieldType<() => {
        imageUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        languageType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        scene: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        originMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        afterCompressMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        afterCompressFileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        afterCompressWeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        afterCompressHeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        isCut: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
    }, true, false>;
};
export declare const OcrReqBody: {
    imageUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    languageType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    scene: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    originMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    afterCompressMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    afterCompressFileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    afterCompressWeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    afterCompressHeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    isCut: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
};
export declare const OidbSvcTrpcTcp0xE07_0_Response: {
    retCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    errMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    wording: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    ocrRspBody: import("hulibot-protobuf").MessageProtoFieldType<() => {
        textDetections: import("hulibot-protobuf").MessageProtoFieldType<() => {
            detectedText: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            confidence: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            polygon: import("hulibot-protobuf").MessageProtoFieldType<() => {
                coordinates: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    x: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    y: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                }, false, true>;
            }, false, false>;
            advancedInfo: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        }, false, true>;
        language: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        requestId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        ocrLanguageList: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
        dstTranslateLanguageList: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
        languageList: import("hulibot-protobuf").MessageProtoFieldType<() => {
            languageCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            languageDesc: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        }, false, true>;
        afterCompressWeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        afterCompressHeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, false>;
};
export declare const OcrRspBody: {
    textDetections: import("hulibot-protobuf").MessageProtoFieldType<() => {
        detectedText: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        confidence: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        polygon: import("hulibot-protobuf").MessageProtoFieldType<() => {
            coordinates: import("hulibot-protobuf").MessageProtoFieldType<() => {
                x: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                y: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            }, false, true>;
        }, false, false>;
        advancedInfo: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, false, true>;
    language: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    requestId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    ocrLanguageList: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
    dstTranslateLanguageList: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
    languageList: import("hulibot-protobuf").MessageProtoFieldType<() => {
        languageCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        languageDesc: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, false, true>;
    afterCompressWeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    afterCompressHeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const TextDetection: {
    detectedText: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    confidence: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    polygon: import("hulibot-protobuf").MessageProtoFieldType<() => {
        coordinates: import("hulibot-protobuf").MessageProtoFieldType<() => {
            x: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            y: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        }, false, true>;
    }, false, false>;
    advancedInfo: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
export declare const Polygon: {
    coordinates: import("hulibot-protobuf").MessageProtoFieldType<() => {
        x: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        y: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    }, false, true>;
};
export declare const Coordinate: {
    x: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    y: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
};
export declare const Language: {
    languageCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    languageDesc: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
