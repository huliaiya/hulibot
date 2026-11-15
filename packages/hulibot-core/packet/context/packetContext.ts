import { PacketHighwayContext } from '@/hulibot-core/packet/highway/highwayContext';
import { HulibotCore } from '@/hulibot-core/index';
import { PacketLogger } from '@/hulibot-core/packet/context/loggerContext';
import { NapCoreContext } from '@/hulibot-core/packet/context/napCoreContext';
import { PacketClientContext } from '@/hulibot-core/packet/context/clientContext';
import { PacketOperationContext } from '@/hulibot-core/packet/context/operationContext';
import { PacketMsgConverter } from '@/hulibot-core/packet/message/converter';

export class PacketContext {
  readonly msgConverter: PacketMsgConverter;
  readonly napcore: NapCoreContext;
  readonly logger: PacketLogger;
  readonly client: PacketClientContext;
  readonly highway: PacketHighwayContext;
  readonly operation: PacketOperationContext;

  constructor (core: HulibotCore) {
    this.msgConverter = new PacketMsgConverter();
    this.napcore = new NapCoreContext(core);
    this.logger = new PacketLogger(this.napcore);
    this.client = new PacketClientContext(this.napcore, this.logger, this.napcore.napi2nativeLoader);
    this.highway = new PacketHighwayContext(this.napcore, this.logger, this.client);
    this.operation = new PacketOperationContext(this);
  }
}
