import { MessageElement, Peer } from '@/hulibot-core/types';

export interface NodeIkernelTestPerformanceService {

  insertMsg(MsgParam: {
    peer: Peer
    msgTime: string
    msgId: string
    msgSeq: string
    batchNums: number
    timesPerBatch: number
    numPerTime: number
  }, msg: Array<MessageElement>): Promise<unknown>;

}
