import {
  GeneralCallResult,
  GroupMember,
  NTGroupMemberRole,
  NTGroupRequestOperateTypes,
  InstanceContext,
  KickMemberV2Req,
  MemberExtSourceType,
  HulibotCore,
  GroupNotify,
  GroupInfoSource,
  ShutUpGroupMember,
  Peer,
  ChatType,
  GroupManagementSettings,
} from '@/hulibot-core/index';
import { isNumeric, solveAsyncProblem } from 'hulibot-common/src/helper';
import { LimitedHashTable } from 'hulibot-common/src/message-unique';
import { CancelableTask, TaskExecutor } from 'hulibot-common/src/cancel-task';
import {
  createGroupDetailInfoV2Param,
  createGroupExtFilter,
  createGroupExtInfo,
  createGroupManagementRequests,
} from '../data';
import { NTEventWrapper } from '../helper/event';
import { deleteGroupFiles } from '../helper/group-file';

export class NTQQGroupApi {
  context: InstanceContext;
  core: HulibotCore;
  groupMemberCache: Map<string, Map<string, GroupMember>> = new Map<string, Map<string, GroupMember>>();
  // uin -> uid 反向索引，避免按 QQ 号查成员时对整个群成员 Map 做线性扫描
  private groupMemberUinIndex: Map<string, Map<string, string>> = new Map<string, Map<string, string>>();
  // 单成员查询的并发去重表：同一条消息的多个并行分支共享同一次请求
  private singleMemberInflight: Map<string, Promise<GroupMember | undefined>> = new Map();
  essenceLRU = new LimitedHashTable<number, string>(1000);
  // psKey 滑动缓存，TTL 60 秒，惰性删除（不主动清理，等下次访问检测到过期再刷新）
  private _qunPskeyCache: { value: string; expireAt: number; } | null = null;

  constructor (context: InstanceContext, core: HulibotCore) {
    this.context = context;
    this.core = core;
  }

  /** 获取 qun.qq.com 域名的 psKey，滑动 TTL 60 秒（每次访问顺延） */
  private async getQunPskey (): Promise<string> {
    const now = Date.now();
    if (this._qunPskeyCache && this._qunPskeyCache.expireAt > now) {
      // 滑动 TTL：每次访问都顺延过期时间
      this._qunPskeyCache.expireAt = now + 60 * 1000;
      return this._qunPskeyCache.value;
    }
    // 过期或为空，惰性删除旧值（直接覆盖）并重新获取
    const psKey = (await this.core.apis.UserApi.getPSkey(['qun.qq.com'])).domainPskeyMap.get('qun.qq.com')!;
    this._qunPskeyCache = { value: psKey, expireAt: now + 60 * 1000 };
    return psKey;
  }

  async setGroupRemark (groupCode: string, remark: string) {
    return this.context.session.getGroupService().modifyGroupRemark(groupCode, remark);
  }

  async fetchGroupDetail (groupCode: string) {
    const [, detailInfo] = await this.core.eventWrapper.callNormalEventV2(
      'NodeIKernelGroupService/getGroupDetailInfo',
      'NodeIKernelGroupListener/onGroupDetailInfoChange',
      [groupCode, GroupInfoSource.KDATACARD],
      (ret) => ret.result === 0,
      (detailInfo) => detailInfo.groupCode === groupCode,
      1,
      5000
    );
    return detailInfo;
  }

  async initApi () {
    this.initCache().then().catch(e => this.context.logger.logError(e));
  }

  async createGrayTip (groupCode: string, tip: string) {
    return this.context.session.getMsgService().addLocalJsonGrayTipMsg(
      {
        chatType: ChatType.KCHATTYPEGROUP,
        peerUid: groupCode,
      } as Peer,
      {
        busiId: 2201,
        jsonStr: JSON.stringify({ align: 'center', items: [{ txt: tip, type: 'nor' }] }),
        recentAbstract: tip,
        isServer: false,
      },
      true,
      true
    );
  }

  async initCache () {
    for (const group of await this.getGroups(true)) {
      this.refreshGroupMemberCache(group.groupCode, false).then().catch(e => this.context.logger.logError(e));
    }
  }

  async fetchGroupEssenceList (groupCode: string) {
    const pskey = await this.getQunPskey();
    return this.context.session.getGroupService().fetchGroupEssenceList({
      groupCode,
      pageStart: 0,
      pageLimit: 300,
    }, pskey);
  }

  async getGroupShutUpMemberList (groupCode: string): Promise<ShutUpGroupMember[]> {
    const executor: TaskExecutor<ShutUpGroupMember[]> = async (resolve, reject, onCancel) => {
      this.core.eventWrapper.registerListen(
        'NodeIKernelGroupListener/onShutUpMemberListChanged',
        (group_id) => group_id === groupCode,
        1,
        1000
      ).then((data) => {
        resolve(data[1]);
      }).catch(reject);

      onCancel(() => {
        reject(new Error('Task was canceled'));
      });
    };

    const task = new CancelableTask(executor);
    this.context.session.getGroupService().getGroupShutUpMemberList(groupCode).then(e => {
      if (e.result !== 0) {
        task.cancel();
      }
    });
    return await task.catch(() => []);
  }

  async clearGroupNotifiesUnreadCount (doubt: boolean) {
    return this.context.session.getGroupService().clearGroupNotifiesUnreadCount(doubt);
  }

  async setGroupAvatar (groupCode: string, filePath: string) {
    return this.context.session.getGroupService().setHeader(groupCode, filePath);
  }

  // 0 0 无需管理员审核
  // 0 2 需要管理员审核
  // 1 2 禁止Bot入群( 最好只传一个1 ？)
  async setGroupRobotAddOption (groupCode: string, robotMemberSwitch?: number, robotMemberExamine?: number) {
    const extInfo = createGroupExtInfo(groupCode);
    const groupExtFilter = createGroupExtFilter();
    if (robotMemberSwitch !== undefined) {
      extInfo.extInfo.inviteRobotMemberSwitch = robotMemberSwitch;
      groupExtFilter.inviteRobotMemberSwitch = 1;
    }
    if (robotMemberExamine !== undefined) {
      extInfo.extInfo.inviteRobotMemberExamine = robotMemberExamine;
      groupExtFilter.inviteRobotMemberExamine = 1;
    }
    return this.context.session.getGroupService().modifyGroupExtInfoV2(extInfo, groupExtFilter);
  }

  async setGroupAddOption (groupCode: string, option: {
    addOption: number;
    groupQuestion?: string;
    groupAnswer?: string;
  }) {
    const param = createGroupDetailInfoV2Param(groupCode);
    // 设置要修改的目标
    param.filter.addOption = 1;
    if (option.addOption === 4 || option.addOption === 5) {
      // 4 问题进入答案 5 问题管理员批准
      param.filter.groupQuestion = 1;
      param.filter.groupAnswer = option.addOption === 4 ? 1 : 0;
      param.modifyInfo.groupQuestion = option.groupQuestion || '';
      param.modifyInfo.groupAnswer = option.addOption === 4 ? option.groupAnswer || '' : '';
    }
    param.modifyInfo.addOption = option.addOption;
    return this.context.session.getGroupService().modifyGroupDetailInfoV2(param, 0);
  }

  async setGroupMemberInvitePolicy (
    groupCode: string,
    policy: NonNullable<GroupManagementSettings['memberInvite']>
  ) {
    return this.modifyGroupManagementSettings(groupCode, { memberInvite: policy });
  }

  async setGroupMemberPermissions (
    groupCode: string,
    permissions: Pick<
      GroupManagementSettings,
      'allowMemberUploadAlbum' | 'allowMemberTemporarySession' | 'allowMemberCreateGroup'
    >
  ) {
    return this.modifyGroupManagementSettings(groupCode, permissions);
  }

  async setGroupNewMemberHistoryVisibility (groupCode: string, visible: boolean) {
    return this.modifyGroupManagementSettings(groupCode, { newMembersSeeRecentHistory: visible });
  }

  private async modifyGroupManagementSettings (groupCode: string, settings: GroupManagementSettings) {
    const results: Array<{ setting: string, result: GeneralCallResult; }> = [];
    const changesKnownFlags = settings.memberInvite !== undefined ||
      settings.allowMemberUploadAlbum !== undefined ||
      settings.allowMemberTemporarySession !== undefined ||
      settings.allowMemberCreateGroup !== undefined ||
      settings.newMembersSeeRecentHistory !== undefined;
    const currentDetail = changesKnownFlags ? await this.fetchGroupDetail(groupCode) : undefined;

    for (const request of createGroupManagementRequests(
      groupCode,
      settings,
      currentDetail?.privilegeFlag,
      currentDetail?.groupFlagExt4
    )) {
      results.push({
        setting: request.setting,
        result: await this.context.session.getGroupService().modifyGroupDetailInfoV2(
          request.param,
          request.operationType
        ),
      });
    }

    return results;
  }

  async setGroupSearch (groupCode: string, option: {
    noCodeFingerOpenFlag?: number;
    noFingerOpenFlag?: number;
  }) {
    const param = createGroupDetailInfoV2Param(groupCode);
    if (option.noCodeFingerOpenFlag) {
      param.filter.noCodeFingerOpenFlag = 1;
      param.modifyInfo.noCodeFingerOpenFlag = option.noCodeFingerOpenFlag;
    }
    if (option.noFingerOpenFlag) {
      param.filter.noFingerOpenFlag = 1;
      param.modifyInfo.noFingerOpenFlag = option.noFingerOpenFlag;
    }
    return this.context.session.getGroupService().modifyGroupDetailInfoV2(param, 0);
  }

  async getGroups (forced: boolean = false) {
    const [, , groupList] = await this.core.eventWrapper.callNormalEventV2(
      'NodeIKernelGroupService/getGroupList',
      'NodeIKernelGroupListener/onGroupListUpdate',
      [forced]
    );
    return groupList;
  }

  async getGroupExtFE0Info (groupCodes: Array<string>, forced = true) {
    return this.context.session.getGroupService().getGroupExt0xEF0Info(
      groupCodes,
      [],
      {
        bindGuildId: 1,
        blacklistExpireTime: 1,
        companyId: 1,
        essentialMsgPrivilege: 1,
        essentialMsgSwitch: 1,
        fullGroupExpansionSeq: 1,
        fullGroupExpansionSwitch: 1,
        gangUpId: 1,
        groupAioBindGuildId: 1,
        groupBindGuildIds: 1,
        groupBindGuildSwitch: 1,
        groupExcludeGuildIds: 1,
        groupExtFlameData: 1,
        groupFlagPro1: 1,
        groupInfoExtSeq: 1,
        groupOwnerId: 1,
        groupSquareSwitch: 1,
        hasGroupCustomPortrait: 1,
        inviteRobotMemberExamine: 1,
        inviteRobotMemberSwitch: 1,
        inviteRobotSwitch: 1,
        isLimitGroupRtc: 1,
        lightCharNum: 1,
        luckyWord: 1,
        luckyWordId: 1,
        msgEventSeq: 1,
        qqMusicMedalSwitch: 1,
        reserve: 1,
        showPlayTogetherSwitch: 1,
        starId: 1,
        todoSeq: 1,
        viewedMsgDisappearTime: 1,
      },
      forced
    );
  }

  async getGroupMemberAll (groupCode: string, forced = false) {
    return this.context.session.getGroupService().getAllMemberList(groupCode, forced);
  }

  /** 重建指定群的 uin -> uid 反向索引 */
  private rebuildGroupMemberUinIndex (groupCode: string, members: Map<string, GroupMember>) {
    const index = new Map<string, string>();
    for (const [uid, member] of members) {
      const uin = member.uin?.toString();
      if (uin) {
        index.set(uin, uid);
      }
    }
    this.groupMemberUinIndex.set(groupCode, index);
  }

  /** 在已缓存的群成员里按 QQ 号查成员，走反向索引（O(1)），索引缺失时回退线性扫描 */
  private findMemberByUin (groupCode: string, members: Map<string, GroupMember>, uin: string): GroupMember | undefined {
    const index = this.groupMemberUinIndex.get(groupCode);
    if (index) {
      const uid = index.get(uin);
      return uid ? members.get(uid) : undefined;
    }
    return Array.from(members.values()).find(member => member.uin?.toString() === uin);
  }

  /** 往单成员缓存里写入时同步维护反向索引 */
  private setCachedMember (groupCode: string, uid: string, member: GroupMember) {
    let members = this.groupMemberCache.get(groupCode);
    if (!members) {
      members = new Map<string, GroupMember>();
      this.groupMemberCache.set(groupCode, members);
    }
    members.set(uid, member);
    const uin = member.uin?.toString();
    if (uin) {
      let index = this.groupMemberUinIndex.get(groupCode);
      if (!index) {
        index = new Map<string, string>();
        this.groupMemberUinIndex.set(groupCode, index);
      }
      index.set(uin, uid);
    }
  }

  async refreshGroupMemberCache (groupCode: string, isWait = true) {
    const updateCache = async () => {
      try {
        const members = await this.getGroupMemberAll(groupCode, true);
        if (!members?.result?.infos) {
          throw new Error(`errCode: ${members?.errCode}, errMsg: ${members?.errMsg}`);
        }
        this.groupMemberCache.set(groupCode, members.result.infos);
        this.rebuildGroupMemberUinIndex(groupCode, members.result.infos);
      } catch (e) {
        this.context.logger.logError(`刷新群成员缓存失败, 群号: ${groupCode}, 错误: ${e}`);
      }
    };

    if (isWait) {
      await updateCache();
    } else {
      updateCache();
    }

    return this.groupMemberCache.get(groupCode);
  }

  /** 清空指定群的成员缓存与反向索引（自己被踢出群等场景） */
  clearGroupMemberCache (groupCode: string) {
    this.groupMemberCache.delete(groupCode);
    this.groupMemberUinIndex.delete(groupCode);
  }

  async refreshGroupMemberCachePartial (groupCode: string, uid: string) {
    const member = await this.getGroupMemberEx(groupCode, uid, true);
    if (member) {
      this.setCachedMember(groupCode, uid, member);
    }
    return member;
  }

  async getGroupMember (groupCode: string | number, memberUinOrUid: string | number) {
    const groupCodeStr = groupCode.toString();
    const memberUinOrUidStr = memberUinOrUid.toString();

    // 获取群成员缓存
    let members = this.groupMemberCache.get(groupCodeStr);
    const cached = !!members;
    if (!members) {
      members = (await this.refreshGroupMemberCache(groupCodeStr, true));
    }

    // 刚入的群可能拉不到成员列表，这时 members 为空，不能直接抛错，否则整条群消息都上报不出去
    const getMember = () => {
      if (!members) {
        return undefined;
      }
      if (isNumeric(memberUinOrUidStr)) {
        return this.findMemberByUin(groupCodeStr, members, memberUinOrUidStr);
      } else {
        return members.get(memberUinOrUidStr);
      }
    };

    let member = getMember();
    // 缓存里没有该成员（比如新入群）：先用一次轻量的单成员查询补齐，
    // 只有单查也拿不到时才退回全量刷新，避免在发送/上报路径上同步拉整个群成员列表
    if (!member && cached) {
      if (!isNumeric(memberUinOrUidStr)) {
        member = await this.getSingleMemberShared(groupCodeStr, memberUinOrUidStr);
      }
      if (!member) {
        members = (await this.refreshGroupMemberCache(groupCodeStr, true));
        member = getMember();
      }
    }
    return member;
  }

  /**
   * 消息上报用的成员查询：优先读缓存，缓存缺人时只补单个成员，
   * 避免整条消息被「全量刷新群成员列表」的接口调用拖慢。
   * 同一条消息的多个并行分支会共享同一次查询结果，不重复发请求。
   */
  async getGroupMemberBySender (groupCode: string | number, senderUid: string, senderUin: string) {
    const groupCodeStr = groupCode.toString();
    const members = this.groupMemberCache.get(groupCodeStr);

    if (members) {
      const byUid = senderUid ? members.get(senderUid) : undefined;
      if (byUid) {
        return byUid;
      }
      if (senderUin) {
        const byUin = this.findMemberByUin(groupCodeStr, members, senderUin);
        if (byUin) {
          return byUin;
        }
      }
    }

    // 缓存里没有该成员：优先按 uid 单查（一次轻量请求），失败再退回按 uin 查询
    if (senderUid) {
      const member = await this.getSingleMemberShared(groupCodeStr, senderUid);
      if (member) {
        return member;
      }
      // 单查失败时后台补一次缓存，本次先返回 undefined，不阻塞消息上报
      this.refreshGroupMemberCachePartial(groupCodeStr, senderUid).catch(() => undefined);
      return undefined;
    }
    if (senderUin) {
      return this.getGroupMember(groupCodeStr, senderUin);
    }
    return undefined;
  }

  /**
   * 按 uid 单查群成员，并对并发相同请求做去重：
   * 同一条消息的多个处理分支会同时进来，只发一次请求、共享同一个 Promise。
   */
  private async getSingleMemberShared (groupCode: string, uid: string) {
    const key = `${groupCode}:${uid}`;
    const inflight = this.singleMemberInflight.get(key);
    if (inflight) {
      return inflight;
    }
    const task = (async () => {
      const member = await this.getGroupMemberEx(groupCode, uid, false, 0) as GroupMember | undefined;
      if (member) {
        this.setCachedMember(groupCode, uid, member);
      }
      return member;
    })();
    this.singleMemberInflight.set(key, task);
    try {
      return await task;
    } finally {
      this.singleMemberInflight.delete(key);
    }
  }

  /**
   * 按 QQ 号查群成员的轻量版本（发送 @ 转换等热路径用）：
   * 先走 uin 反向索引命中缓存，未命中时用 uid 单查，
   * 全程不触发全量成员列表拉取。
   */
  async getGroupMemberByUinFast (groupCode: string | number, uin: string | number) {
    const groupCodeStr = groupCode.toString();
    const uinStr = uin.toString();
    const members = this.groupMemberCache.get(groupCodeStr);
    if (members) {
      const cached = this.findMemberByUin(groupCodeStr, members, uinStr);
      if (cached) {
        return cached;
      }
    }
    const uid = await this.core.apis.UserApi.getUidByUinV2(uinStr);
    if (!uid) {
      return undefined;
    }
    return this.getSingleMemberShared(groupCodeStr, uid);
  }

  /**
   * 消息上报用的轻量成员查询：优先读缓存；缓存缺人时只做一次本地/单成员拉取，
   * 失败则后台补缓存并在本次返回 undefined，避免整条群消息被全量刷新拖慢。
   */
  async getGroupMemberFast (groupCode: string | number, memberUid: string) {
    const groupCodeStr = groupCode.toString();
    const members = this.groupMemberCache.get(groupCodeStr);
    if (!members) {
      return this.getGroupMember(groupCodeStr, memberUid);
    }
    const cached = members.get(memberUid);
    if (cached) {
      return cached;
    }
    const member = await this.getSingleMemberShared(groupCodeStr, memberUid);
    if (member) {
      return member;
    }
    this.refreshGroupMemberCachePartial(groupCodeStr, memberUid).catch(() => undefined);
    return undefined;
  }

  // 从已缓存的群成员里按 QQ 号找 uid，供 uin 转 uid 兜底
  getUidFromMemberCache (uin: string) {
    for (const [groupCode, members] of this.groupMemberCache) {
      const index = this.groupMemberUinIndex.get(groupCode);
      const uid = index?.get(uin);
      if (uid && members.has(uid)) {
        return uid;
      }
      for (const [memberUid, member] of members) {
        if (member.uin?.toString() === uin) {
          return memberUid;
        }
      }
    }
    return undefined;
  }

  async getGroupRecommendContactArkJson (groupCode: string) {
    return this.context.session.getGroupService().getGroupRecommendContactArkJson(groupCode);
  }

  async getJoinGroupLink (groupCode: string, needShortUrl = true, srcId = 73, additionalParam = '') {
    return this.context.session.getGroupService().getJoinGroupLink({
      groupCode,
      srcId,
      needShortUrl,
      additionalParam,
    });
  }

  async creatGroupFileFolder (groupCode: string, folderName: string) {
    return this.context.session.getRichMediaService().createGroupFolder(groupCode, folderName);
  }

  async delGroupFile (groupCode: string, files: Array<string>, busIds?: Array<number>) {
    return deleteGroupFiles(this.context.session.getRichMediaService(), groupCode, files, busIds);
  }

  async delGroupFileFolder (groupCode: string, folderId: string) {
    return this.context.session.getRichMediaService().deleteGroupFolder(groupCode, folderId);
  }

  async transGroupFile (groupCode: string, fileId: string) {
    return this.context.session.getRichMediaService().transGroupFile(groupCode, fileId);
  }

  async addGroupEssence (groupCode: string, msgId: string) {
    const MsgData = await this.context.session.getMsgService().getMsgsIncludeSelf({
      chatType: 2,
      guildId: '',
      peerUid: groupCode,
    }, msgId, 1, false);
    if (!MsgData.msgList[0]) {
      throw new Error('消息不存在');
    }
    const param = {
      groupCode,
      msgRandom: parseInt(MsgData.msgList[0].msgRandom),
      msgSeq: parseInt(MsgData.msgList[0].msgSeq),
    };
    return this.context.session.getGroupService().addGroupEssence(param);
  }

  async kickMemberV2Inner (param: KickMemberV2Req) {
    return this.context.session.getGroupService().kickMemberV2(param);
  }

  async deleteGroupBulletin (groupCode: string, noticeId: string) {
    const psKey = await this.getQunPskey();
    return this.context.session.getGroupService().deleteGroupBulletin(groupCode, psKey, noticeId);
  }

  async quitGroupV2 (GroupCode: string, needDeleteLocalMsg: boolean) {
    const param = {
      groupCode: GroupCode,
      needDeleteLocalMsg,
    };
    return this.context.session.getGroupService().quitGroupV2(param);
  }

  async removeGroupEssenceBySeq (groupCode: string, msgRandom: string, msgSeq: string) {
    const param = {
      groupCode,
      msgRandom: parseInt(msgRandom),
      msgSeq: parseInt(msgSeq),
    };
    return this.context.session.getGroupService().removeGroupEssence(param);
  }

  async removeGroupEssence (groupCode: string, msgId: string) {
    const MsgData = await this.context.session.getMsgService().getMsgsIncludeSelf({
      chatType: 2,
      guildId: '',
      peerUid: groupCode,
    }, msgId, 1, false);
    if (!MsgData.msgList[0]) {
      throw new Error('消息不存在');
    }
    const param = {
      groupCode,
      msgRandom: parseInt(MsgData.msgList[0].msgRandom),
      msgSeq: parseInt(MsgData.msgList[0].msgSeq),
    };
    return this.context.session.getGroupService().removeGroupEssence(param);
  }

  async getSingleScreenNotifies (doubt: boolean, count: number) {
    const [, , , notifies] = await this.core.eventWrapper.callNormalEventV2(
      'NodeIKernelGroupService/getSingleScreenNotifies',
      'NodeIKernelGroupListener/onGroupSingleScreenNotifies',
      [
        doubt,
        '',
        count,
      ]
    );
    return notifies;
  }

  async searchGroup (groupCode: string) {
    const [, ret] = await this.core.eventWrapper.callNormalEventV2(
      'NodeIKernelSearchService/searchGroup',
      'NodeIKernelSearchListener/onSearchGroupResult',
      [{
        keyWords: groupCode,
        groupNum: 25,
        exactSearch: false,
        penetrate: '',
      }],
      (ret) => ret.result === 0,
      (params) => !!params.groupInfos.find(g => g.groupCode === groupCode),
      1,
      5000
    );
    return ret.groupInfos.find(g => g.groupCode === groupCode);
  }

  async getGroupMemberEx (groupCode: string, uid: string, forced: boolean = false, retry: number = 2) {
    const data = await solveAsyncProblem((eventWrapper: NTEventWrapper, GroupCode: string, uid: string, forced = false) => {
      return eventWrapper.callNormalEventV2(
        'NodeIKernelGroupService/getMemberInfo',
        'NodeIKernelGroupListener/onMemberInfoChange',
        [groupCode, [uid], forced],
        (ret) => ret.result === 0,
        (params: string, _: any, members: Map<string, GroupMember>) => params === GroupCode && members.size > 0 && members.has(uid),
        1,
        forced ? 2500 : 250
      );
    }, this.core.eventWrapper, groupCode, uid, forced);
    if (data && data[3] instanceof Map && data[3].has(uid)) {
      return data[3].get(uid);
    }
    if (retry > 0) {
      const trydata = await this.getGroupMemberEx(groupCode, uid, true, retry - 1) as GroupMember | undefined;
      if (trydata) return trydata;
    }
    return undefined;
  }

  async getGroupFileCount (groupCodes: Array<string>) {
    return this.context.session.getRichMediaService().batchGetGroupFileCount(groupCodes);
  }

  // getGroupFileList also carries the group's used/total space in its call
  // result's `groupSpaceResult`; a single-item fetch is enough to read it.
  async getGroupFileSpace (groupCode: string) {
    const [result] = await this.core.eventWrapper.callNormalEventV2(
      'NodeIKernelRichMediaService/getGroupFileList',
      'NodeIKernelMsgListener/onGroupFileInfoUpdate',
      [
        groupCode,
        { sortType: 1, fileCount: 1, startIndex: 0, sortOrder: 1, showOnlinedocFolder: 0 },
      ],
      () => true,
      () => true,
      1,
      5000
    );
    return result?.groupSpaceResult;
  }

  async getArkJsonGroupShare (groupCode: string) {
    const ret = await this.core.eventWrapper.callNoListenerEvent(
      'NodeIKernelGroupService/getGroupRecommendContactArkJson',
      groupCode
    ) as GeneralCallResult & { arkJson: string; };
    return ret.arkJson;
  }

  async uploadGroupBulletinPic (groupCode: string, imageurl: string) {
    const _Pskey = await this.getQunPskey();
    return this.context.session.getGroupService().uploadGroupBulletinPic(groupCode, _Pskey, imageurl);
  }

  async handleGroupRequest (doubt: boolean, notify: GroupNotify, operateType: NTGroupRequestOperateTypes, reason?: string) {
    return this.context.session.getGroupService().operateSysNotify(
      doubt,
      {
        operateType,
        targetMsg: {
          seq: notify.seq,  // 通知序列号
          type: notify.type,
          groupCode: notify.group.groupCode,
          postscript: reason ?? ' ', // 仅传空值可能导致处理失败，故默认给个空格
        },
      });
  }

  async quitGroup (groupCode: string) {
    return this.context.session.getGroupService().quitGroup(groupCode);
  }

  async destroyGroup (groupCode: string) {
    return this.context.session.getGroupService().destroyGroup(groupCode);
  }

  async kickMember (groupCode: string, kickUids: string[], refuseForever: boolean = false, kickReason: string = '') {
    return this.context.session.getGroupService().kickMember(groupCode, kickUids, refuseForever, kickReason);
  }

  async banMember (groupCode: string, memList: Array<{ uid: string, timeStamp: number; }>) {
    // timeStamp为秒数, 0为解除禁言
    return this.context.session.getGroupService().setMemberShutUp(groupCode, memList);
  }

  async banGroup (groupCode: string, shutUp: boolean) {
    return this.context.session.getGroupService().setGroupShutUp(groupCode, shutUp);
  }

  async setMemberCard (groupCode: string, memberUid: string, cardName: string) {
    return this.context.session.getGroupService().modifyMemberCardName(groupCode, memberUid, cardName);
  }

  async setMemberRole (groupCode: string, memberUid: string, role: NTGroupMemberRole) {
    return this.context.session.getGroupService().modifyMemberRole(groupCode, memberUid, role);
  }

  async setGroupName (groupCode: string, groupName: string, isNormalMember: boolean = false) {
    return this.context.session.getGroupService().modifyGroupName(groupCode, groupName, isNormalMember);
  }

  async publishGroupBulletin (groupCode: string, content: string, picInfo: {
    id: string,
    width: number,
    height: number;
  } | undefined = undefined, pinned: number = 0, confirmRequired: number = 0) {
    const psKey = await this.getQunPskey();
    // text是content内容url编码
    const data = {
      text: encodeURI(content),
      picInfo,
      oldFeedsId: '',
      pinned,
      confirmRequired,
    };
    return this.context.session.getGroupService().publishGroupBulletin(groupCode, psKey!, data);
  }

  async getGroupRemainAtTimes (groupCode: string) {
    return this.context.session.getGroupService().getGroupRemainAtTimes(groupCode);
  }

  async getMemberExtInfo (groupCode: string, uin: string) {
    return this.context.session.getGroupService().getMemberExtInfo(
      {
        groupCode,
        sourceType: MemberExtSourceType.TITLETYPE,
        beginUin: '0',
        dataTime: '0',
        uinList: [uin],
        uinNum: '',
        seq: '',
        groupType: '',
        richCardNameVer: '',
        memberExtFilter: {
          memberLevelInfoUin: 1,
          memberLevelInfoPoint: 1,
          memberLevelInfoActiveDay: 1,
          memberLevelInfoLevel: 1,
          memberLevelInfoName: 1,
          levelName: 1,
          dataTime: 1,
          userShowFlag: 1,
          sysShowFlag: 1,
          timeToUpdate: 1,
          nickName: 1,
          specialTitle: 1,
          levelNameNew: 1,
          userShowFlagNew: 1,
          msgNeedField: 1,
          cmdUinFlagExt3Grocery: 1,
          memberIcon: 1,
          memberInfoSeq: 1,
        },
      }
    );
  }
}
