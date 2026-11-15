import { OB11GroupNoticeEvent } from './OB11GroupNoticeEvent';
import { HulibotCore } from 'hulibot-core';

export class OB11GroupTitleEvent extends OB11GroupNoticeEvent {
  notice_type = 'notify';
  sub_type = 'title';
  title: string;

  constructor (core: HulibotCore, groupId: number, userId: number, title: string) {
    super(core, groupId, userId);
    this.group_id = groupId;
    this.user_id = userId;
    this.title = title;
  }
}
