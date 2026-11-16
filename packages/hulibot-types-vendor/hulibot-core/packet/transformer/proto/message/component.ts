export declare const Attr: {
    codePage: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    time: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    random: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    color: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    size: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    effect: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    charSet: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    pitchAndFamily: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    fontName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    reserveData: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
};
export declare const NotOnlineFile: {
    fileType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    sig: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
    fileUuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    fileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
    fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT64, true, false>;
    note: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
    reserved: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    subcmd: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    microCloud: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    bytesFileUrls: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, true>;
    downloadFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    dangerEvel: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    lifeTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    uploadTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    absFileType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    clientType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    expireTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
    pbReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
    fileHash: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
};
export declare const Ptt: {
    fileType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    srcUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    fileUuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    fileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    reserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    serverIp: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    serverPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    boolValid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
    signature: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    shortcut: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    fileKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    magicPttIndex: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    voiceSwitch: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    pttUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    groupFileKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    time: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    downPara: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    format: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    pbReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    bytesPttUrls: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, true>;
    downloadFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
};
export declare const RichText: {
    attr: import("hulibot-protobuf").MessageProtoFieldType<() => {
        codePage: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        time: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        random: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        color: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        size: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        effect: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        charSet: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        pitchAndFamily: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        fontName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        reserveData: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    }, true, false>;
    elems: import("hulibot-protobuf").MessageProtoFieldType<() => {
        text: import("hulibot-protobuf").MessageProtoFieldType<() => {
            str: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
            lint: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
            attr6Buf: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
            attr7Buf: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
            buf: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
            pbReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        }, true, false>;
        face: import("hulibot-protobuf").MessageProtoFieldType<() => {
            index: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
            old: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
            buf: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        }, true, false>;
        onlineImage: import("hulibot-protobuf").MessageProtoFieldType<() => {
            guid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            filePath: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            oldVerSendFile: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        }, true, false>;
        notOnlineImage: import("hulibot-protobuf").MessageProtoFieldType<() => {
            filePath: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            fileLen: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            downloadPath: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            oldVerSendFile: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            imgType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            previewsImage: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            picMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            picHeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            picWidth: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            resId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            flag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            thumbUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            original: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            bigUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            origUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            bizType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            result: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            index: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            opFaceBuf: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            oldPicMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
            thumbWidth: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            thumbHeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            showLen: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            downloadLen: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            x400Url: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            x400Width: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            x400Height: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            pbRes: import("hulibot-protobuf").MessageProtoFieldType<() => {
                subType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                field3: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                field4: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                summary: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                field10: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                field20: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    field1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    field2: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    field3: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    field4: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    field5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    field7: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                }, false, false>;
                url: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                md5Str: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            }, false, false>;
        }, true, false>;
        transElem: import("hulibot-protobuf").MessageProtoFieldType<() => {
            elemType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            elemValue: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        }, true, false>;
        marketFace: import("hulibot-protobuf").MessageProtoFieldType<() => {
            faceName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            itemType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            faceInfo: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            faceId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            tabId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            subType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            key: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            param: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            mediaType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            imageWidth: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            imageHeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            mobileparam: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            pbReserve: import("hulibot-protobuf").MessageProtoFieldType<() => {
                field8: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            }, false, false>;
        }, true, false>;
        customFace: import("hulibot-protobuf").MessageProtoFieldType<() => {
            guid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            filePath: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            shortcut: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            buffer: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            flag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            oldData: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
            fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            serverIp: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
            serverPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
            fileType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            signature: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            useful: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            md5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            thumbUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            bigUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            origUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            bizType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            repeatIndex: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            repeatImage: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            imageType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            index: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            width: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            height: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            source: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            size: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            origin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            thumbWidth: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
            thumbHeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
            showLen: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            downloadLen: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            x400Url: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
            x400Width: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            x400Height: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            pbRes: import("hulibot-protobuf").MessageProtoFieldType<() => {
                subType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                summary: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            }, true, false>;
        }, true, false>;
        elemFlags2: import("hulibot-protobuf").MessageProtoFieldType<() => {
            colorTextId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            msgId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
            whisperSessionId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            pttChangeBit: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            vipStatus: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            compatibleId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            insts: import("hulibot-protobuf").MessageProtoFieldType<() => {
                appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                instId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            }, false, true>;
            msgRptCnt: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            srcInst: import("hulibot-protobuf").MessageProtoFieldType<() => {
                appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                instId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            }, false, false>;
            longtitude: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            latitude: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            customFont: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            pcSupportDef: import("hulibot-protobuf").MessageProtoFieldType<() => {
                pcPtlBegin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                pcPtlEnd: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                macPtlBegin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                macPtlEnd: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                ptlsSupport: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, true>;
                ptlsNotSupport: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, true>;
            }, false, false>;
            crmFlags: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        }, true, false>;
        richMsg: import("hulibot-protobuf").MessageProtoFieldType<() => {
            template1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
            serviceId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
            msgResId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
            rand: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
            seq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
        }, true, false>;
        groupFile: import("hulibot-protobuf").MessageProtoFieldType<() => {
            filename: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
            fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            batchId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            fileKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            mark: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            sequence: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
            batchItemId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            feedMsgTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            pbReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        }, true, false>;
        extraInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
            nick: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            groupCard: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            level: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            flags: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            groupMask: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            msgTailId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            senderTitle: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            apnsTips: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            uin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
            msgStateFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            apnsSoundType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            newGroupFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        }, true, false>;
        videoFile: import("hulibot-protobuf").MessageProtoFieldType<() => {
            fileUuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            fileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            fileFormat: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            fileTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            thumbWidth: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            thumbHeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            thumbFileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            source: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            thumbFileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            busiType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            fromChatType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            toChatType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            boolSupportProgressive: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
            fileWidth: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            fileHeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            subBusiType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            videoAttr: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            bytesThumbFileUrls: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, true>;
            bytesVideoFileUrls: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, true>;
            thumbDownloadFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            videoDownloadFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            pbReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        }, true, false>;
        anonymousGroupMessage: import("hulibot-protobuf").MessageProtoFieldType<() => {
            flags: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            anonId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            anonNick: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            headPortrait: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            expireTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            bubbleId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            rankColor: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        }, true, false>;
        customElem: import("hulibot-protobuf").MessageProtoFieldType<() => {
            desc: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            data: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            enumType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            ext: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            sound: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        }, true, false>;
        generalFlags: import("hulibot-protobuf").MessageProtoFieldType<() => {
            bubbleDiyTextId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            groupFlagNew: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            uin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
            rpId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            prpFold: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            longTextFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            longTextResId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
            groupType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            toUinFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            glamourLevel: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            memberLevel: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            groupRankSeq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
            olympicTorch: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            babyqGuideMsgCookie: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            uin32ExpertFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            bubbleSubId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            pendantId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
            rpIndex: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            pbReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        }, true, false>;
        srcMsg: import("hulibot-protobuf").MessageProtoFieldType<() => {
            origSeqs: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, true>;
            senderUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
            time: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
            flag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
            elems: import("hulibot-protobuf").MessageProtoFieldType<() => {
                text: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    str: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
                    lint: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
                    attr6Buf: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
                    attr7Buf: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
                    buf: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
                    pbReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
                }, true, false>;
                face: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    index: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
                    old: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
                    buf: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
                }, true, false>;
                onlineImage: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    guid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    filePath: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    oldVerSendFile: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                }, true, false>;
                notOnlineImage: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    filePath: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    fileLen: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    downloadPath: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    oldVerSendFile: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    imgType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    previewsImage: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    picMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    picHeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    picWidth: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    resId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    flag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    thumbUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    original: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    bigUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    origUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    bizType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    result: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    index: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    opFaceBuf: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    oldPicMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
                    thumbWidth: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    thumbHeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    showLen: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    downloadLen: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    x400Url: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    x400Width: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    x400Height: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    pbRes: import("hulibot-protobuf").MessageProtoFieldType<() => {
                        subType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                        field3: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                        field4: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                        summary: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                        field10: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                        field20: import("hulibot-protobuf").MessageProtoFieldType<() => {
                            field1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                            field2: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                            field3: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                            field4: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                            field5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                            field7: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                        }, false, false>;
                        url: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                        md5Str: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    }, false, false>;
                }, true, false>;
                transElem: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    elemType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    elemValue: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                }, true, false>;
                marketFace: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    faceName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    itemType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    faceInfo: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    faceId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    tabId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    subType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    key: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    param: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    mediaType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    imageWidth: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    imageHeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    mobileparam: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    pbReserve: import("hulibot-protobuf").MessageProtoFieldType<() => {
                        field8: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    }, false, false>;
                }, true, false>;
                customFace: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    guid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    filePath: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    shortcut: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    buffer: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    flag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    oldData: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
                    fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    serverIp: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
                    serverPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
                    fileType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    signature: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    useful: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    md5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    thumbUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    bigUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    origUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    bizType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    repeatIndex: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    repeatImage: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    imageType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    index: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    width: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    height: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    source: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    size: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    origin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    thumbWidth: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
                    thumbHeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
                    showLen: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    downloadLen: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    x400Url: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
                    x400Width: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    x400Height: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    pbRes: import("hulibot-protobuf").MessageProtoFieldType<() => {
                        subType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                        summary: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    }, true, false>;
                }, true, false>;
                elemFlags2: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    colorTextId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    msgId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
                    whisperSessionId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    pttChangeBit: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    vipStatus: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    compatibleId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    insts: import("hulibot-protobuf").MessageProtoFieldType<() => {
                        appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                        instId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    }, false, true>;
                    msgRptCnt: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    srcInst: import("hulibot-protobuf").MessageProtoFieldType<() => {
                        appId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                        instId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    }, false, false>;
                    longtitude: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    latitude: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    customFont: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                    pcSupportDef: import("hulibot-protobuf").MessageProtoFieldType<() => {
                        pcPtlBegin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                        pcPtlEnd: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                        macPtlBegin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                        macPtlEnd: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                        ptlsSupport: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, true>;
                        ptlsNotSupport: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, true>;
                    }, false, false>;
                    crmFlags: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
                }, true, false>;
                richMsg: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    template1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
                    serviceId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
                    msgResId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
                    rand: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
                    seq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
                }, true, false>;
                groupFile: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    filename: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
                    fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    batchId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    fileKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    mark: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    sequence: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
                    batchItemId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    feedMsgTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    pbReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                }, true, false>;
                extraInfo: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    nick: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    groupCard: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    level: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    flags: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    groupMask: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    msgTailId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    senderTitle: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    apnsTips: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    uin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
                    msgStateFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    apnsSoundType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    newGroupFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                }, true, false>;
                videoFile: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    fileUuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    fileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    fileFormat: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    fileTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    thumbWidth: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    thumbHeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    thumbFileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    source: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    thumbFileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    busiType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    fromChatType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    toChatType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    boolSupportProgressive: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
                    fileWidth: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    fileHeight: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    subBusiType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    videoAttr: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    bytesThumbFileUrls: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, true>;
                    bytesVideoFileUrls: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, true>;
                    thumbDownloadFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    videoDownloadFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    pbReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                }, true, false>;
                anonymousGroupMessage: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    flags: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    anonId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    anonNick: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    headPortrait: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    expireTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    bubbleId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    rankColor: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                }, true, false>;
                customElem: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    desc: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    data: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    enumType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    ext: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    sound: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                }, true, false>;
                generalFlags: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    bubbleDiyTextId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    groupFlagNew: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    uin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
                    rpId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    prpFold: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    longTextFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    longTextResId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
                    groupType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    toUinFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    glamourLevel: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    memberLevel: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    groupRankSeq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
                    olympicTorch: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    babyqGuideMsgCookie: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    uin32ExpertFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    bubbleSubId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    pendantId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
                    rpIndex: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    pbReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                }, true, false>;
                srcMsg: import("hulibot-protobuf").MessageProtoFieldType</*elided*/ any, true, false>;
                lightAppElem: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    data: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    msgResid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
                }, true, false>;
                commonElem: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    serviceType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    pbElem: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
                    businessType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
                }, true, false>;
            }, false, true>;
            type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
            richMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
            pbReserve: import("hulibot-protobuf").MessageProtoFieldType<() => {
                messageId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
                senderUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
                receiverUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
                friendSeq: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, true, false>;
            }, true, false>;
            sourceMsg: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
            toUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, true, false>;
            troopName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        }, true, false>;
        lightAppElem: import("hulibot-protobuf").MessageProtoFieldType<() => {
            data: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            msgResid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        }, true, false>;
        commonElem: import("hulibot-protobuf").MessageProtoFieldType<() => {
            serviceType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            pbElem: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            businessType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        }, true, false>;
    }, false, true>;
    notOnlineFile: import("hulibot-protobuf").MessageProtoFieldType<() => {
        fileType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        sig: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        fileUuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        fileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT64, true, false>;
        note: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        reserved: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        subcmd: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        microCloud: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        bytesFileUrls: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, true>;
        downloadFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        dangerEvel: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        lifeTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        uploadTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        absFileType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        clientType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        expireTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        pbReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        fileHash: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    }, true, false>;
    ptt: import("hulibot-protobuf").MessageProtoFieldType<() => {
        fileType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        srcUin: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
        fileUuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        fileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        reserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        serverIp: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        serverPort: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        boolValid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
        signature: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        shortcut: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        fileKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        magicPttIndex: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        voiceSwitch: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        pttUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        groupFileKey: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        time: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        downPara: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        format: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        pbReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        bytesPttUrls: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, true>;
        downloadFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    }, true, false>;
};
export declare const ButtonExtra: {
    data: import("hulibot-protobuf").MessageProtoFieldType<() => {
        rows: import("hulibot-protobuf").MessageProtoFieldType<() => {
            buttons: import("hulibot-protobuf").MessageProtoFieldType<() => {
                id: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                renderData: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    label: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    visitedLabel: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    style: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                }, false, false>;
                action: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    permission: import("hulibot-protobuf").MessageProtoFieldType<() => {
                        type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                        specifyRoleIds: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
                        specifyUserIds: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
                    }, false, false>;
                    unsupportTips: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    data: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                    reply: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
                    enter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
                }, false, false>;
            }, false, true>;
        }, false, true>;
    }, false, false>;
};
export declare const KeyboardData: {
    rows: import("hulibot-protobuf").MessageProtoFieldType<() => {
        buttons: import("hulibot-protobuf").MessageProtoFieldType<() => {
            id: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            renderData: import("hulibot-protobuf").MessageProtoFieldType<() => {
                label: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                visitedLabel: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                style: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            }, false, false>;
            action: import("hulibot-protobuf").MessageProtoFieldType<() => {
                type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                permission: import("hulibot-protobuf").MessageProtoFieldType<() => {
                    type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                    specifyRoleIds: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
                    specifyUserIds: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
                }, false, false>;
                unsupportTips: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                data: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
                reply: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
                enter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
            }, false, false>;
        }, false, true>;
    }, false, true>;
};
export declare const Row: {
    buttons: import("hulibot-protobuf").MessageProtoFieldType<() => {
        id: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        renderData: import("hulibot-protobuf").MessageProtoFieldType<() => {
            label: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            visitedLabel: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            style: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        }, false, false>;
        action: import("hulibot-protobuf").MessageProtoFieldType<() => {
            type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            permission: import("hulibot-protobuf").MessageProtoFieldType<() => {
                type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
                specifyRoleIds: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
                specifyUserIds: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
            }, false, false>;
            unsupportTips: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            data: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            reply: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
            enter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
        }, false, false>;
    }, false, true>;
};
export declare const Button: {
    id: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    renderData: import("hulibot-protobuf").MessageProtoFieldType<() => {
        label: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        visitedLabel: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        style: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    }, false, false>;
    action: import("hulibot-protobuf").MessageProtoFieldType<() => {
        type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        permission: import("hulibot-protobuf").MessageProtoFieldType<() => {
            type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
            specifyRoleIds: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
            specifyUserIds: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
        }, false, false>;
        unsupportTips: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        data: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        reply: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
        enter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
    }, false, false>;
};
export declare const RenderData: {
    label: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    visitedLabel: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    style: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
};
export declare const Action: {
    type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    permission: import("hulibot-protobuf").MessageProtoFieldType<() => {
        type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
        specifyRoleIds: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
        specifyUserIds: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
    }, false, false>;
    unsupportTips: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    data: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    reply: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
    enter: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BOOL, false, false>;
};
export declare const Permission: {
    type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, false, false>;
    specifyRoleIds: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
    specifyUserIds: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, true>;
};
export declare const FileExtra: {
    file: import("hulibot-protobuf").MessageProtoFieldType<() => {
        fileType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        sig: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        fileUuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        fileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
        fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT64, true, false>;
        note: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        reserved: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        subcmd: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        microCloud: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        bytesFileUrls: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, true>;
        downloadFlag: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        dangerEvel: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        lifeTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        uploadTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        absFileType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        clientType: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        expireTime: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.INT32, true, false>;
        pbReserve: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, true, false>;
        fileHash: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, true, false>;
    }, false, false>;
    field6: import("hulibot-protobuf").MessageProtoFieldType<() => {
        field2: import("hulibot-protobuf").MessageProtoFieldType<() => {
            field1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            fileUuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            field6: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            field7: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            field8: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            timestamp1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            fileHash: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            selfUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            destUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        }, false, false>;
    }, false, false>;
};
export declare const PrivateFileExtra: {
    field2: import("hulibot-protobuf").MessageProtoFieldType<() => {
        field1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        fileUuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        field6: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        field7: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        field8: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        timestamp1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        fileHash: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        selfUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        destUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    }, false, false>;
};
export declare const PrivateFileExtraField2: {
    field1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    fileUuid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    field6: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    field7: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    field8: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    timestamp1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    fileHash: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    selfUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    destUid: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
export declare const GroupFileExtra: {
    field1: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    display: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    inner: import("hulibot-protobuf").MessageProtoFieldType<() => {
        info: import("hulibot-protobuf").MessageProtoFieldType<() => {
            busId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
            fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            field5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
            fileSha: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
            extInfoString: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
            fileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        }, false, false>;
    }, false, false>;
};
export declare const GroupFileExtraInner: {
    info: import("hulibot-protobuf").MessageProtoFieldType<() => {
        busId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
        fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        field5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
        fileSha: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
        extInfoString: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
        fileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    }, false, false>;
};
export declare const GroupFileExtraInfo: {
    busId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    fileId: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    fileSize: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT64, false, false>;
    fileName: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    field5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    fileSha: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
    extInfoString: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
    fileMd5: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.BYTES, false, false>;
};
export declare const ImageExtraUrl: {
    origUrl: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.STRING, false, false>;
};
export declare const PokeExtra: {
    type: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    field7: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
    field8: import("hulibot-protobuf").ScalarProtoFieldType<ScalarType.UINT32, false, false>;
};
