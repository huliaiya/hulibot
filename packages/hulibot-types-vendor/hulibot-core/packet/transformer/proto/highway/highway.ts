export declare const DataHighwayHead: {
    version: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    uin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    command: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    seq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    retryTimes: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    dataFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    commandId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    buildVer: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
};
export declare const FileUploadExt: {
    unknown1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    unknown2: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    unknown3: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    entry: import("hulibot-protobuf").MessageProtoFieldType<() => {
        busiBuff: import("hulibot-protobuf").MessageProtoFieldType<() => {
            busId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            senderUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
            receiverUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
            groupCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
        }, false, false>;
        fileEntry: import("hulibot-protobuf").MessageProtoFieldType<() => {
            fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
            md5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            checkKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            md5S2: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            uploadKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        }, false, false>;
        clientInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
            clientType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            terminalType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            clientVer: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            unknown: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        }, false, false>;
        fileNameInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
            fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        }, false, false>;
        host: import("hulibot-protobuf").MessageProtoFieldType<() => {
            hosts: import("hulibot-protobuf").MessageProtoFieldType<() => {
                url: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    unknown: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    host: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                }, false, false>;
                port: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            }, false, true>;
        }, false, false>;
    }, false, false>;
    unknown200: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
};
export declare const FileUploadEntry: {
    busiBuff: import("hulibot-protobuf").MessageProtoFieldType<() => {
        busId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        senderUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
        receiverUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
        groupCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    }, false, false>;
    fileEntry: import("hulibot-protobuf").MessageProtoFieldType<() => {
        fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
        md5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        checkKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        md5S2: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        uploadKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    }, false, false>;
    clientInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
        clientType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        terminalType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        clientVer: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        unknown: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    }, false, false>;
    fileNameInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
        fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, false, false>;
    host: import("hulibot-protobuf").MessageProtoFieldType<() => {
        hosts: import("hulibot-protobuf").MessageProtoFieldType<() => {
            url: import("hulibot-protobuf").MessageProtoFieldType<() => {
                unknown: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                host: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            }, false, false>;
            port: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        }, false, true>;
    }, false, false>;
};
export declare const ExcitingBusiInfo: {
    busId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    senderUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    receiverUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    groupCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
};
export declare const ExcitingFileEntry: {
    fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    md5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    checkKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    md5S2: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    uploadKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
};
export declare const ExcitingClientInfo: {
    clientType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    terminalType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    clientVer: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    unknown: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
};
export declare const ExcitingFileNameInfo: {
    fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
export declare const ExcitingHostConfig: {
    hosts: import("hulibot-protobuf").MessageProtoFieldType<() => {
        url: import("hulibot-protobuf").MessageProtoFieldType<() => {
            unknown: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            host: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        }, false, false>;
        port: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, true>;
};
export declare const ExcitingHostInfo: {
    url: import("hulibot-protobuf").MessageProtoFieldType<() => {
        unknown: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        host: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, false, false>;
    port: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const ExcitingUrlInfo: {
    unknown: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    host: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
export declare const LoginSigHead: {
    uint32LoginSigType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    bytesLoginSig: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const NTV2RichMediaHighwayExt: {
    fileUuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    uKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    network: import("hulibot-protobuf").MessageProtoFieldType<() => {
        ipv4s: import("hulibot-protobuf").MessageProtoFieldType<() => {
            domain: import("hulibot-protobuf").MessageProtoFieldType<() => {
                isEnable: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
                ip: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            }, false, false>;
            port: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        }, false, true>;
    }, false, false>;
    msgInfoBody: import("hulibot-protobuf").MessageProtoFieldType<() => {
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
    blockSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    hash: import("hulibot-protobuf").MessageProtoFieldType<() => {
        fileSha1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, true>;
    }, false, false>;
};
export declare const NTHighwayHash: {
    fileSha1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, true>;
};
export declare const NTHighwayNetwork: {
    ipv4s: import("hulibot-protobuf").MessageProtoFieldType<() => {
        domain: import("hulibot-protobuf").MessageProtoFieldType<() => {
            isEnable: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
            ip: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        }, false, false>;
        port: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, true>;
};
export declare const NTHighwayIPv4: {
    domain: import("hulibot-protobuf").MessageProtoFieldType<() => {
        isEnable: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
        ip: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, false, false>;
    port: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const NTHighwayDomain: {
    isEnable: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
    ip: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
export declare const ReqDataHighwayHead: {
    msgBaseHead: import("hulibot-protobuf").MessageProtoFieldType<() => {
        version: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        uin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        command: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        seq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        retryTimes: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        dataFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        commandId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        buildVer: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
    }, true, false>;
    msgSegHead: import("hulibot-protobuf").MessageProtoFieldType<() => {
        serviceId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        filesize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
        dataOffset: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, true, false>;
        dataLength: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        retCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        serviceTicket: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        flag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        md5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        fileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        cacheAddr: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        queryTimes: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        updateCacheIp: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        cachePort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    }, true, false>;
    bytesReqExtendInfo: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
    timestamp: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    msgLoginSigHead: import("hulibot-protobuf").MessageProtoFieldType<() => {
        uint32LoginSigType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        bytesLoginSig: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, true, false>;
};
export declare const RespDataHighwayHead: {
    msgBaseHead: import("hulibot-protobuf").MessageProtoFieldType<() => {
        version: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        uin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        command: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        seq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        retryTimes: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        dataFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        commandId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        buildVer: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
    }, true, false>;
    msgSegHead: import("hulibot-protobuf").MessageProtoFieldType<() => {
        serviceId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        filesize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
        dataOffset: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, true, false>;
        dataLength: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        retCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        serviceTicket: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        flag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        md5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        fileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        cacheAddr: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        queryTimes: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        updateCacheIp: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        cachePort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    }, true, false>;
    errorCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    allowRetry: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    cacheCost: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    htCost: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    bytesRspExtendInfo: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
    timestamp: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    range: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    isReset: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const SegHead: {
    serviceId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    filesize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    dataOffset: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, true, false>;
    dataLength: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    retCode: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    serviceTicket: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    flag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    md5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    fileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    cacheAddr: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
    queryTimes: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    updateCacheIp: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    cachePort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
};
export declare const GroupAvatarExtra: {
    type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    groupUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    field3: import("hulibot-protobuf").MessageProtoFieldType<() => {
        field1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    }, false, false>;
    field5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    field6: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
export declare const GroupAvatarExtraField3: {
    field1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
