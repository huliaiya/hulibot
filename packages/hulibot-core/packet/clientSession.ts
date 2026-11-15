import { PacketContext } from '@/hulibot-core/packet/context/packetContext';
import { HulibotCore } from '@/hulibot-core/index';

export class PacketClientSession {
  private readonly context: PacketContext;

  constructor (core: HulibotCore) {
    this.context = new PacketContext(core);
  }

  init (pid: number, recv: string, send: string): Promise<void> {
    return this.context.client.init(pid, recv, send);
  }

  get clientLogStack () {
    return this.context.client.clientLogStack;
  }

  get available () {
    return this.context.client.available;
  }

  get operation () {
    return this.context.operation;
  }

  // TODO: global message element adapter (?
  get msgConverter () {
    return this.context.msgConverter;
  }
}
