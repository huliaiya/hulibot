import * as proto from '../../../packet/transformer/proto';
import { OidbPacket, PacketTransformer } from '../../../packet/transformer/base';
declare class FetchRkey extends PacketTransformer<typeof proto.OidbSvcTrpcTcp0X9067_202_Rsp_Body> {
    build(): OidbPacket;
    parse(data: Buffer): import("hulibot-protobuf").any {
            rkeyList: import("hulibot-protobuf").MessageProtoFieldType<() => {
                rkey: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.STRING, false, false>;
                ttl: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT64, false, false>;
                time: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
                type: import("hulibot-protobuf").ScalarProtoFieldType<import("hulibot-protobuf").ScalarType.UINT32, false, false>;
            }, false, true>;
        }, false, false>;
    }>;
}
declare const _default: FetchRkey;
export default _default;
