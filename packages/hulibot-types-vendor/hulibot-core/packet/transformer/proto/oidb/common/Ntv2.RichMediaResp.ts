export declare const NTV2RichMediaResp: {
    respHead: import("hulibot-protobuf").MessageProtoFieldType<() => {
        common: import("hulibot-protobuf").MessageProtoFieldType<() => {
            RequestId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            Command: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        }, false, false>;
        retCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        message: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, false, false>;
    upload: import("hulibot-protobuf").MessageProtoFieldType<() => {
        uKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        uKeyTtlSecond: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        ipv4s: import("hulibot-protobuf").MessageProtoFieldType<() => {
            outIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            outPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            inIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            inPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            ipType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        }, false, true>;
        ipv6s: import("hulibot-protobuf").MessageProtoFieldType<() => {
            outIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            outPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            inIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            inPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            ipType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        }, false, true>;
        msgSeq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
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
        }, false, false>;
        ext: import("hulibot-protobuf").MessageProtoFieldType<() => {
            subType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            extType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            extValue: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        }, false, true>;
        compatQMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        subFileInfos: import("hulibot-protobuf").MessageProtoFieldType<() => {
            subType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            uKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            uKeyTtlSecond: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            ipv4s: import("hulibot-protobuf").MessageProtoFieldType<() => {
                outIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                outPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                inIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                inPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                ipType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            }, false, true>;
            ipv6s: import("hulibot-protobuf").MessageProtoFieldType<() => {
                outIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                outPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                inIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                inPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                ipType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            }, false, true>;
        }, false, true>;
    }, false, false>;
    download: import("hulibot-protobuf").MessageProtoFieldType<() => {
        rKeyParam: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        rKeyTtlSecond: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        info: import("hulibot-protobuf").MessageProtoFieldType<() => {
            domain: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            urlPath: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            httpsPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            ipv4s: import("hulibot-protobuf").MessageProtoFieldType<() => {
                outIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                outPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                inIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                inPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                ipType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            }, false, true>;
            ipv6s: import("hulibot-protobuf").MessageProtoFieldType<() => {
                outIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                outPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                inIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                inPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                ipType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            }, false, true>;
            picUrlExtInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
                OriginalParameter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                BigParameter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                ThumbParameter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            }, false, false>;
            videoExtInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
                VideoCodecFormat: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            }, false, false>;
        }, false, false>;
        rKeyCreateTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, false>;
    downloadRKey: import("hulibot-protobuf").MessageProtoFieldType<() => {
        rKeys: import("hulibot-protobuf").MessageProtoFieldType<() => {
            rkey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            rkeyTtlSec: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
            storeId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            rkeyCreateTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
            type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        }, false, true>;
    }, false, false>;
    delete: import("hulibot-protobuf").MessageProtoFieldType<() => {}, false, false>;
    uploadCompleted: import("hulibot-protobuf").MessageProtoFieldType<() => {
        msgSeq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    }, false, false>;
    msgInfoAuth: import("hulibot-protobuf").MessageProtoFieldType<() => {
        authCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        msg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        resultTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    }, false, false>;
    uploadKeyRenewal: import("hulibot-protobuf").MessageProtoFieldType<() => {
        ukey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        ukeyTtlSec: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    }, false, false>;
    downloadSafe: import("hulibot-protobuf").MessageProtoFieldType<() => {}, false, false>;
    extension: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
};
export declare const MultiMediaRespHead: {
    common: import("hulibot-protobuf").MessageProtoFieldType<() => {
        RequestId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        Command: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, false>;
    retCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    message: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
export declare const DownloadResp: {
    rKeyParam: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    rKeyTtlSecond: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    info: import("hulibot-protobuf").MessageProtoFieldType<() => {
        domain: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        urlPath: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        httpsPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        ipv4s: import("hulibot-protobuf").MessageProtoFieldType<() => {
            outIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            outPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            inIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            inPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            ipType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        }, false, true>;
        ipv6s: import("hulibot-protobuf").MessageProtoFieldType<() => {
            outIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            outPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            inIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            inPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            ipType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        }, false, true>;
        picUrlExtInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
            OriginalParameter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            BigParameter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            ThumbParameter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        }, false, false>;
        videoExtInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
            VideoCodecFormat: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        }, false, false>;
    }, false, false>;
    rKeyCreateTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const DownloadInfo: {
    domain: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    urlPath: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    httpsPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    ipv4s: import("hulibot-protobuf").MessageProtoFieldType<() => {
        outIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        outPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        inIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        inPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        ipType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, true>;
    ipv6s: import("hulibot-protobuf").MessageProtoFieldType<() => {
        outIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        outPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        inIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        inPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        ipType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, true>;
    picUrlExtInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
        OriginalParameter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        BigParameter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        ThumbParameter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, false, false>;
    videoExtInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
        VideoCodecFormat: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, false>;
};
export declare const IPv4: {
    outIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    outPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    inIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    inPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    ipType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const IPv6: {
    outIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    outPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    inIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    inPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    ipType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const UploadResp: {
    uKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    uKeyTtlSecond: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    ipv4s: import("hulibot-protobuf").MessageProtoFieldType<() => {
        outIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        outPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        inIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        inPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        ipType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, true>;
    ipv6s: import("hulibot-protobuf").MessageProtoFieldType<() => {
        outIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        outPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        inIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        inPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        ipType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, true>;
    msgSeq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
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
    }, false, false>;
    ext: import("hulibot-protobuf").MessageProtoFieldType<() => {
        subType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        extType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        extValue: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    }, false, true>;
    compatQMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    subFileInfos: import("hulibot-protobuf").MessageProtoFieldType<() => {
        subType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        uKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        uKeyTtlSecond: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        ipv4s: import("hulibot-protobuf").MessageProtoFieldType<() => {
            outIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            outPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            inIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            inPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            ipType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        }, false, true>;
        ipv6s: import("hulibot-protobuf").MessageProtoFieldType<() => {
            outIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            outPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            inIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            inPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            ipType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        }, false, true>;
    }, false, true>;
};
export declare const RichMediaStorageTransInfo: {
    subType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    extType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    extValue: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
};
export declare const SubFileInfo: {
    subType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    uKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    uKeyTtlSecond: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    ipv4s: import("hulibot-protobuf").MessageProtoFieldType<() => {
        outIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        outPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        inIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        inPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        ipType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, true>;
    ipv6s: import("hulibot-protobuf").MessageProtoFieldType<() => {
        outIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        outPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        inIP: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        inPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        ipType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, true>;
};
export declare const DownloadSafeResp: {};
export declare const UploadKeyRenewalResp: {
    ukey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    ukeyTtlSec: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
};
export declare const MsgInfoAuthResp: {
    authCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    msg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    resultTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
};
export declare const UploadCompletedResp: {
    msgSeq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
};
export declare const DeleteResp: {};
export declare const DownloadRKeyResp: {
    rKeys: import("hulibot-protobuf").MessageProtoFieldType<() => {
        rkey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        rkeyTtlSec: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
        storeId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        rkeyCreateTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    }, false, true>;
};
export declare const RKeyInfo: {
    rkey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    rkeyTtlSec: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    storeId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    rkeyCreateTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
};
