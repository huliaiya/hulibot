import { OB11GroupNoticeEvent } from './OB11GroupNoticeEvent';
import { HulibotCore } from 'hulibot-core';

export class OB11GroupNameEvent extends OB11GroupNoticeEvent {
  notice_type = 'notify';
  sub_type = 'group_name';
  name_new: string;

  constructor (core: HulibotCore, groupId: number, userId: number, nameNew: string) {
    super(core, groupId, userId);
    this.name_new = nameNew;
  }
}
