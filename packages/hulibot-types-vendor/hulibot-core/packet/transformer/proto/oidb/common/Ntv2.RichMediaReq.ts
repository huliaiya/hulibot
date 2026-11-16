export declare const NTV2RichMediaReq: {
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
    Upload: import("hulibot-protobuf").MessageProtoFieldType<() => {
        UploadInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
            FileInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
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
            SubFileType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        }, false, true>;
        TryFastUploadCompleted: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
        SrvSendMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
        ClientRandomId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
        CompatQMsgSceneType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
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
        ClientSeq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        NoNeedCompatMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
    }, false, false>;
    Download: import("hulibot-protobuf").MessageProtoFieldType<() => {
        Node: import("hulibot-protobuf").MessageProtoFieldType<() => {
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
        Download: import("hulibot-protobuf").MessageProtoFieldType<() => {
            Pic: import("hulibot-protobuf").MessageProtoFieldType<() => {}, false, false>;
            Video: import("hulibot-protobuf").MessageProtoFieldType<() => {
                BusiType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                SceneType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                SubBusiType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            }, false, false>;
            Ptt: import("hulibot-protobuf").MessageProtoFieldType<() => {}, false, false>;
        }, false, false>;
    }, false, false>;
    DownloadRKey: import("hulibot-protobuf").MessageProtoFieldType<() => {
        Types: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, true>;
    }, false, false>;
    Delete: import("hulibot-protobuf").MessageProtoFieldType<() => {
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
        }, false, true>;
        NeedRecallMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
        MsgSeq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
        MsgRandom: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
        MsgTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    }, false, false>;
    UploadCompleted: import("hulibot-protobuf").MessageProtoFieldType<() => {
        SrvSendMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
        ClientRandomId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
        MsgInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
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
        }, false, false>;
        ClientSeq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, false>;
    MsgInfoAuth: import("hulibot-protobuf").MessageProtoFieldType<() => {
        Msg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        AuthTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    }, false, false>;
    UploadKeyRenewal: import("hulibot-protobuf").MessageProtoFieldType<() => {
        OldUKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        SubType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, false>;
    DownloadSafe: import("hulibot-protobuf").MessageProtoFieldType<() => {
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
    }, false, false>;
    Extension: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
};
export declare const MultiMediaReqHead: {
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
};
export declare const CommonHead: {
    RequestId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    Command: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const SceneInfo: {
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
};
export declare const C2CUserInfo: {
    AccountType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    TargetUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
export declare const NTGroupInfo: {
    GroupUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const ClientMeta: {
    AgentType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const DownloadReq: {
    Node: import("hulibot-protobuf").MessageProtoFieldType<() => {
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
    Download: import("hulibot-protobuf").MessageProtoFieldType<() => {
        Pic: import("hulibot-protobuf").MessageProtoFieldType<() => {}, false, false>;
        Video: import("hulibot-protobuf").MessageProtoFieldType<() => {
            BusiType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            SceneType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            SubBusiType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        }, false, false>;
        Ptt: import("hulibot-protobuf").MessageProtoFieldType<() => {}, false, false>;
    }, false, false>;
};
export declare const IndexNode: {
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
};
export declare const FileInfo: {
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
};
export declare const FileType: {
    Type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    PicFormat: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    VideoFormat: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    VoiceFormat: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const DownloadExt: {
    Pic: import("hulibot-protobuf").MessageProtoFieldType<() => {}, false, false>;
    Video: import("hulibot-protobuf").MessageProtoFieldType<() => {
        BusiType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        SceneType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        SubBusiType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, false>;
    Ptt: import("hulibot-protobuf").MessageProtoFieldType<() => {}, false, false>;
};
export declare const VideoDownloadExt: {
    BusiType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    SceneType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    SubBusiType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const PicDownloadExt: {};
export declare const PttDownloadExt: {};
export declare const DownloadRKeyReq: {
    Types: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, true>;
};
export declare const DeleteReq: {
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
    }, false, true>;
    NeedRecallMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
    MsgSeq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    MsgRandom: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    MsgTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
};
export declare const UploadCompletedReq: {
    SrvSendMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
    ClientRandomId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    MsgInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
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
    }, false, false>;
    ClientSeq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const MsgInfoAuthReq: {
    Msg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    AuthTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
};
export declare const DownloadSafeReq: {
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
};
export declare const UploadKeyRenewalReq: {
    OldUKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    SubType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const MsgInfo: {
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
};
export declare const MsgInfoBody: {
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
};
export declare const VideoInfo: {};
export declare const AudioInfo: {};
export declare const PictureInfo: {
    UrlPath: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    Ext: import("hulibot-protobuf").MessageProtoFieldType<() => {
        OriginalParameter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        BigParameter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        ThumbParameter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, false, false>;
    Domain: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
export declare const PicUrlExtInfo: {
    OriginalParameter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    BigParameter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    ThumbParameter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
export declare const VideoExtInfo: {
    VideoCodecFormat: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const ExtBizInfo: {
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
};
export declare const PttExtBizInfo: {
    SrcUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    PttScene: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    PttType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    ChangeVoice: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    Waveform: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    AutoConvertText: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    BytesReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    BytesPbReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    BytesGeneralFlags: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
};
export declare const VideoExtBizInfo: {
    FromScene: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    ToScene: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    BytesPbReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
};
export declare const PicExtBizInfo: {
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
};
export declare const UploadReq: {
    UploadInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
        FileInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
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
        SubFileType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, true>;
    TryFastUploadCompleted: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
    SrvSendMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
    ClientRandomId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    CompatQMsgSceneType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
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
    ClientSeq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    NoNeedCompatMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
};
export declare const UploadInfo: {
    FileInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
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
    SubFileType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const BytesPbReserveC2c: {
    subType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    field3: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    field4: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    field8: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    field10: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    field12: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    field18: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    field19: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    field20: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
};
export declare const BytesPbReserveTroop: {
    subType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    field3: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    field4: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    field9: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    field10: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    field12: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    field18: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    field19: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    field21: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
};
