import { HulibotOneBot11Adapter } from '../index';
import { HulibotCore, PicSubType, SendFileElement, SendPicElement, SendPttElement, SendVideoElement } from '../../hulibot-core';
import { SendMessageContext } from './msg';
export declare class OneBotFileApi {
    obContext: HulibotOneBot11Adapter;
    core: HulibotCore;
    constructor(obContext: HulibotOneBot11Adapter, core: HulibotCore);
    createValidSendFileElement(context: SendMessageContext, filePath: string, fileName?: string, folderId?: string, uploadGroupFile?: boolean): Promise<SendFileElement>;
    createValidSendPicElement(context: SendMessageContext, picPath: string, summary?: string, subType?: PicSubType): Promise<SendPicElement>;
    createValidSendVideoElement(context: SendMessageContext, filePath: string, fileName?: string, _diyThumbPath?: string): Promise<SendVideoElement>;
    createValidSendPttElement(_context: SendMessageContext, pttPath: string): Promise<SendPttElement>;
}
