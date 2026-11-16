import * as proto from '../../../packet/transformer/proto';
import { OidbPacket, PacketTransformer } from '../../../packet/transformer/base';
import { AIVoiceChatType } from '../../../packet/entities/aiChat';
declare class FetchAiVoiceList extends PacketTransformer<typeof proto.OidbSvcTrpcTcp0X929D_0Resp> {
    build(groupUin: number, chatType: AIVoiceChatType): OidbPacket;
    parse(data: Buffer): import("hulibot-protobuf").any {
            category: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            voices: import("hulibot-protobuf").MessageProtoFieldType<() => {
                voiceId: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
                voiceDisplayName: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
                voiceExampleUrl: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
            }, false, true>;
        }, false, true>;
    }>;
}
declare const _default: FetchAiVoiceList;
export default _default;
