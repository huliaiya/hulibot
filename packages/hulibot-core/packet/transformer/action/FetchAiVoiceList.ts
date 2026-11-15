import * as proto from '@/hulibot-core/packet/transformer/proto';
import { NapProtoMsg } from 'hulibot-protobuf';
import { OidbPacket, PacketTransformer } from '@/hulibot-core/packet/transformer/base';
import OidbBase from '@/hulibot-core/packet/transformer/oidb/oidbBase';
import { AIVoiceChatType } from '@/hulibot-core/packet/entities/aiChat';

class FetchAiVoiceList extends PacketTransformer<typeof proto.OidbSvcTrpcTcp0X929D_0Resp> {
  build (groupUin: number, chatType: AIVoiceChatType): OidbPacket {
    const data = new NapProtoMsg(proto.OidbSvcTrpcTcp0X929D_0).encode({
      groupUin,
      chatType,
    });
    return OidbBase.build(0x929D, 0, data);
  }

  parse (data: Buffer) {
    const oidbBody = OidbBase.parse(data).body;
    return new NapProtoMsg(proto.OidbSvcTrpcTcp0X929D_0Resp).decode(oidbBody);
  }
}

export default new FetchAiVoiceList();
