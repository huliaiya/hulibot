import * as proto from '../../../packet/transformer/proto';
import { OidbPacket, PacketTransformer } from '../../../packet/transformer/base';
import { MiniAppReqParams } from '../../../packet/entities/miniApp';
declare class GetMiniAppAdaptShareInfo extends PacketTransformer<typeof proto.MiniAppAdaptShareInfoResp> {
    build(req: MiniAppReqParams): OidbPacket;
    parse(data: Buffer): import("hulibot-protobuf").any;
        field3: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
        content: import("hulibot-protobuf").MessageProtoFieldType<() => {
            jsonContent: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
        }, false, false>;
    }>;
}
declare const _default: GetMiniAppAdaptShareInfo;
export default _default;
