export declare const OidbSvcTrpcTcp0X929D_0: {
    groupUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    chatType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const OidbSvcTrpcTcp0X929D_0Resp: {
    content: import("hulibot-protobuf").MessageProtoFieldType<() => {
        category: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        voices: import("hulibot-protobuf").MessageProtoFieldType<() => {
            voiceId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            voiceDisplayName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            voiceExampleUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        }, false, true>;
    }, false, true>;
};
export declare const OidbSvcTrpcTcp0X929D_0RespContent: {
    category: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    voices: import("hulibot-protobuf").MessageProtoFieldType<() => {
        voiceId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        voiceDisplayName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        voiceExampleUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, false, true>;
};
export declare const OidbSvcTrpcTcp0X929D_0RespContentVoice: {
    voiceId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    voiceDisplayName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    voiceExampleUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
export declare const OidbSvcTrpcTcp0X929B_0: {
    groupUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    voiceId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    text: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    chatType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    session: import("hulibot-protobuf").MessageProtoFieldType<() => {
        sessionId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, false>;
};
export declare const OidbSvcTrpcTcp0X929B_0_Session: {
    sessionId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const OidbSvcTrpcTcp0X929B_0Resp: {
    statusCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    field2: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    field3: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    msgInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
        MsgInfoBody: import("hulibot-protobuf").MessageProtoFieldType<() => {
            Index: import("hulibot-protobuf").MessageProtoFieldType<() => {
                Info: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    FileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    FileHash: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    FileSha1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    FileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    Type: import("hulibot-protobuf").MessageProtoFieldType<() => {
                        Type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                        PicFormat: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                        VideoFormat: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                        VoiceFormat: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    }, false, false>;
                    Width: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    Height: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    Time: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    Original: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                }, false, false>;
                FileUuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                StoreId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                UploadTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                Ttl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                SubType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            }, false, false>;
            Picture: import("hulibot-protobuf").MessageProtoFieldType<() => {
                UrlPath: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                Ext: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    OriginalParameter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    BigParameter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    ThumbParameter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                }, false, false>;
                Domain: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            }, false, false>;
            Video: import("hulibot-protobuf").MessageProtoFieldType<() => {}, false, false>;
            Audio: import("hulibot-protobuf").MessageProtoFieldType<() => {}, false, false>;
            FileExist: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
            HashSum: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        }, false, true>;
        ExtBizInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
            Pic: import("hulibot-protobuf").MessageProtoFieldType<() => {
                BizType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                TextSummary: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                BytesPbReserveC2c: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    subType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    field3: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    field4: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    field8: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    field10: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    field12: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    field18: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    field19: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    field20: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                }, false, false>;
                BytesPbReserveTroop: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    subType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    field3: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    field4: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    field9: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    field10: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    field12: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    field18: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    field19: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    field21: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                }, false, false>;
                FromScene: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                ToScene: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                OldFileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            }, false, false>;
            Video: import("hulibot-protobuf").MessageProtoFieldType<() => {
                FromScene: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                ToScene: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                BytesPbReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            }, false, false>;
            Ptt: import("hulibot-protobuf").MessageProtoFieldType<() => {
                SrcUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
                PttScene: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                PttType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                ChangeVoice: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                Waveform: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                AutoConvertText: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                BytesReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                BytesPbReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                BytesGeneralFlags: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            }, false, false>;
            BusiType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        }, false, false>;
    }, true, false>;
};
