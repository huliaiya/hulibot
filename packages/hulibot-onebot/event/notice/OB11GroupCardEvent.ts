import { OB11GroupNoticeEvent } from './OB11GroupNoticeEvent';
import { HulibotCore } from 'hulibot-core';

export class OB11GroupCardEvent extends OB11GroupNoticeEvent {
  notice_type = 'group_card';
  card_new: string;
  card_old: string;

  constructor (core: HulibotCore, groupId: number, userId: number, cardNew: string, cardOld: string) {
    super(core, groupId, userId);
    this.group_id = groupId;
    this.user_id = userId;
    this.card_new = cardNew;
    this.card_old = cardOld;
  }
}
