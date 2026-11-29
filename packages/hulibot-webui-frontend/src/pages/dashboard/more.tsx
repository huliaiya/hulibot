import { Button } from '@heroui/button';
import { Card, CardBody, CardHeader } from '@heroui/card';
import { Input, Textarea } from '@heroui/input';
import { Modal, ModalBody, ModalContent, ModalHeader } from '@heroui/modal';
import { Select, SelectItem } from '@heroui/select';
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';

import PageLoading from '@/components/page_loading';
import SwitchCard from '@/components/switch_card';

import key from '@/const/key';

import WebUIManager from '@/controllers/webui_manager';

import { serverRequest } from '@/utils/request';

const QQ_EMOJI_FACES: [number, string, string][] = [
  [0, '惊讶', '114'],
  [1, '撇嘴', '101'],
  [2, '色', '102'],
  [3, '发呆', '103'],
  [4, '得意', '104'],
  [5, '流泪', '105'],
  [6, '害羞', '106'],
  [7, '闭嘴', '107'],
  [8, '睡', '108'],
  [9, '大哭', '109'],
  [10, '尴尬', '110'],
  [11, '发怒', '111'],
  [12, '调皮', '112'],
  [13, '呲牙', '113'],
  [14, '微笑', '100'],
  [15, '难过', '115'],
  [16, '酷', '116'],
  [18, '抓狂', '118'],
  [19, '吐', '119'],
  [20, '偷笑', '120'],
  [21, '可爱', '121'],
  [22, '白眼', '122'],
  [23, '傲慢', '123'],
  [24, '饥饿', '124'],
  [25, '困', '125'],
  [26, '惊恐', '126'],
  [27, '流汗', '127'],
  [28, '憨笑', '128'],
  [29, '悠闲', '129'],
  [30, '奋斗', '130'],
  [31, '咒骂', '131'],
  [32, '疑问', '132'],
  [33, '嘘', '133'],
  [34, '晕', '134'],
  [35, '折磨', '135'],
  [36, '衰', '136'],
  [37, '骷髅', '137'],
  [38, '敲打', '138'],
  [39, '再见', '139'],
  [41, '发抖', '193'],
  [42, '爱情', '190'],
  [43, '跳跳', '192'],
  [46, '猪头', '162'],
  [49, '拥抱', '178'],
  [53, '蛋糕', '168'],
  [55, '炸弹', '170'],
  [56, '刀', '171'],
  [59, '便便', '174'],
  [60, '咖啡', '160'],
  [63, '玫瑰', '163'],
  [64, '凋谢', '164'],
  [66, '爱心', '166'],
  [67, '心碎', '167'],
  [74, '太阳', '176'],
  [75, '月亮', '175'],
  [76, '赞', '179'],
  [77, '踩', '180'],
  [78, '握手', '181'],
  [79, '胜利', '182'],
  [85, '飞吻', '191'],
  [86, '怄火', '194'],
  [89, '西瓜', '156'],
  [96, '冷汗', '117'],
  [97, '擦汗', '140'],
  [98, '抠鼻', '141'],
  [99, '鼓掌', '142'],
  [100, '糗大了', '143'],
  [101, '坏笑', '144'],
  [102, '左哼哼', '145'],
  [103, '右哼哼', '146'],
  [104, '哈欠', '147'],
  [105, '鄙视', '148'],
  [106, '委屈', '149'],
  [107, '快哭了', '150'],
  [108, '阴险', '151'],
  [109, '左亲亲', '152'],
  [110, '吓', '153'],
  [111, '可怜', '154'],
  [112, '菜刀', '155'],
  [114, '篮球', '158'],
  [116, '示爱', '165'],
  [118, '抱拳', '183'],
  [119, '勾引', '184'],
  [120, '拳头', '185'],
  [121, '差劲', '186'],
  [122, '爱你', '187'],
  [123, 'NO', '188'],
  [124, 'OK', '189'],
  [125, '转圈', '195'],
  [129, '挥手', '199'],
  [137, '鞭炮', '121002'],
  [144, '喝彩', '121009'],
  [146, '爆筋', '121011'],
  [147, '棒棒糖', '121012'],
  [148, '喝奶', '121013'],
  [169, '手枪', '121034'],
  [171, '茶', '241'],
  [172, '眨眼睛', '242'],
  [173, '泪奔', '243'],
  [174, '无奈', '244'],
  [175, '卖萌', '245'],
  [176, '小纠结', '246'],
  [177, '喷血', '247'],
  [178, '斜眼笑', '248'],
  [179, 'doge', '249'],
  [180, '惊喜', '250'],
  [181, '戳一戳', '251'],
  [182, '笑哭', '252'],
  [183, '我最美', '253'],
  [185, '羊驼', '255'],
  [187, '幽灵', '257'],
  [193, '大笑', '263'],
  [194, '不开心', '264'],
  [198, '呃', '268'],
  [200, '求求', '270'],
  [201, '点赞', '271'],
  [202, '无聊', '272'],
  [203, '托脸', '273'],
  [204, '吃', '274'],
  [206, '害怕', '276'],
  [210, '飙泪', '280'],
  [211, '我不看', '281'],
  [212, '托腮', '282'],
  [214, '啵啵', '284'],
  [215, '糊脸', '285'],
  [216, '拍头', '286'],
  [217, '扯一扯', '287'],
  [218, '舔一舔', '288'],
  [219, '蹭一蹭', '289'],
  [221, '顶呱呱', '291'],
  [222, '抱抱', '292'],
  [223, '暴击', '293'],
  [224, '开枪', '295'],
  [225, '撩一撩', '296'],
  [226, '拍桌', '297'],
  [227, '拍手', '294'],
  [229, '干杯', '299'],
  [230, '嘲讽', '300'],
  [231, '哼', '301'],
  [232, '佛系', '302'],
  [233, '掐一掐', '303'],
  [235, '颤抖', '305'],
  [237, '偷看', '307'],
  [238, '扇脸', '308'],
  [239, '原谅', '309'],
  [240, '喷脸', '310'],
  [241, '生日快乐', '311'],
  [243, '甩头', '313'],
  [244, '扔狗', '312'],
  [262, '脑阔疼', '10262'],
  [263, '沧桑', '10263'],
  [264, '捂脸', '10264'],
  [265, '辣眼睛', '10265'],
  [266, '哦哟', '10266'],
  [267, '头秃', '10267'],
  [268, '问号脸', '10268'],
  [269, '暗中观察', '10269'],
  [270, 'emm', '10270'],
  [271, '吃瓜', '10271'],
  [272, '呵呵哒', '10272'],
  [273, '我酸了', '10273'],
  [277, '汪汪', '10277'],
  [278, '汗', '20237'],
  [281, '无眼笑', '10281'],
  [282, '敬礼', '10282'],
  [283, '狂笑', '10283'],
  [284, '面无表情', '10284'],
  [285, '摸鱼', '10285'],
  [286, '魔鬼笑', '10286'],
  [287, '哦', '10287'],
  [288, '请', '10288'],
  [289, '睁眼', '10289'],
  [290, '敲开心', '20240'],
  [292, '让我康康', '20242'],
  [293, '摸锦鲤', '10293'],
  [294, '期待', '10294'],
  [295, '拿到红包', '10295'],
  [297, '拜谢', '10297'],
  [298, '元宝', '10298'],
  [299, '牛啊', '10299'],
  [300, '胖三斤', '10300'],
  [301, '好闪', '10301'],
  [302, '左拜年', '10302'],
  [303, '右拜年', '10303'],
  [305, '右亲亲', '10305'],
  [306, '牛气冲天', '10306'],
  [307, '喵喵', '10307'],
  [311, '打call', '10311'],
  [312, '变形', '10312'],
  [314, '仔细分析', '10314'],
  [317, '菜汪', '10317'],
  [318, '崇拜', '10318'],
  [319, '比心', '10319'],
  [320, '庆祝', '10320'],
  [322, '拒绝', '10322'],
  [323, '嫌弃', '10323'],
  [324, '吃糖', '10324'],
  [325, '惊吓', '10325'],
  [326, '生气', '10326'],
  [332, '举牌牌', '10332'],
  [333, '烟花', '10333'],
  [334, '虎虎生威', '10334'],
  [336, '豹富', '10336'],
  [337, '花朵脸', '10337'],
  [338, '我想开了', '10338'],
  [339, '舔屏', '10339'],
  [341, '打招呼', '10341'],
  [342, '酸Q', '10342'],
  [343, '我方了', '10343'],
  [344, '大怨种', '10344'],
  [345, '红包多多', '10345'],
  [346, '你真棒棒', '10346'],
  [347, '大展宏兔', '10347'],
  [348, '福萝卜', '10348'],
  [349, '坚强', '10349'],
  [350, '贴贴', '10350'],
  [351, '敲敲', '10351'],
  [352, '咦', '10352'],
  [353, '拜托', '10353'],
  [354, '尊嘟假嘟', '10354'],
  [355, '耶', '10355'],
  [356, '666', '10356'],
  [357, '裂开', '10357'],
  [358, '骰子', '10358'],
  [359, '包剪锤', '10359'],
  [360, '亲亲', '10360'],
  [361, '狗狗笑哭', '10361'],
  [362, '好兄弟', '10362'],
  [363, '狗狗可怜', '10363'],
  [364, '超级赞', '10364'],
  [365, '狗狗生气', '10365'],
  [366, '芒狗', '10366'],
  [367, '狗狗疑问', '10367'],
  [368, '奥特笑哭', '10368'],
  [369, '彩虹', '10369'],
  [370, '祝贺', '10370'],
  [371, '冒泡', '10371'],
  [372, '气呼呼', '10372'],
  [373, '忙', '10373'],
  [374, '波波流泪', '10374'],
  [375, '超级鼓掌', '10375'],
  [376, '跺脚', '10376'],
  [377, '嗨', '10377'],
  [378, '企鹅笑哭', '10378'],
  [379, '企鹅流泪', '10379'],
  [380, '真棒', '10380'],
  [381, '路过', '10381'],
  [382, 'emo', '10382'],
  [383, '企鹅爱心', '10383'],
  [384, '晚安', '10384'],
  [385, '太气了', '10385'],
  [386, '呜呜呜', '10386'],
  [387, '太好笑', '10387'],
  [388, '太头疼', '10388'],
  [389, '太赞了', '10389'],
  [390, '太头秃', '10390'],
  [391, '太沧桑', '10391'],
  [392, '龙年快乐', '10392'],
  [393, '新年中龙', '10393'],
  [394, '新年大龙', '10394'],
  [395, '略略略', '10395'],
  [396, '狼狗', '10396'],
  [397, '抛媚眼', '10397'],
  [398, '超级ok', '10398'],
  [399, 'tui', '10399'],
  [400, '快乐', '10400'],
  [401, '超级转圈', '10401'],
  [402, '别说话', '10402'],
  [403, '出去玩', '10403'],
  [404, '闪亮登场', '10404'],
  [405, '好运来', '10405'],
  [406, '姐是女王', '10406'],
  [407, '我听听', '10407'],
  [408, '臭美', '10408'],
  [409, '送你花花', '10409'],
  [410, '么么哒', '10410'],
  [411, '一起嗨', '10411'],
  [412, '开心', '10412'],
  [413, '摇起来', '10413'],
  [415, '划龙舟', '10415'],
  [416, '中龙舟', '10416'],
  [417, '大龙舟', '10417'],
  [418, '填罐罐', '10418'],
  [419, '火车', '10419'],
  [420, '中火车', '10420'],
  [421, '大火车', '10421'],
  [422, '粽于等到你', '10422'],
  [423, '复兴号', '10423'],
  [424, '续标识', '10424'],
  [425, '求放过', '10425'],
  [426, '玩火', '10426'],
  [427, '偷感', '10427'],
  [428, '收到', '10428'],
  [429, '蛇年快乐', '10429'],
  [430, '蛇身', '10430'],
  [431, '蛇尾', '10431'],
  [432, '灵蛇献瑞', '10432'],
  [433, '大鸽', '10433'],
  [434, '鸽来了', '10434'],
  [435, '关我鸟事', '10435'],
  [436, '跟鸽走', '10436'],
  [437, '鸽鸽生气', '10437'],
  [438, '可靠', '10438'],
  [439, '鸽瞅瞅', '10439'],
  [440, '鸽喜欢', '10440'],
  [441, '相信鸽', '10441'],
  [442, '鸽王', '10442'],
  [443, '戳一下', '10443'],
  [444, '超级6', '10444'],
  [445, '比个心', '10445'],
  [446, '超级心碎', '10446'],
  [447, '太赞了', '10443'],
  [448, '放大招', '10448'],
  [449, '+1', '10449'],
  [450, '撇嘴', '10450'],
  [451, '色', '10451'],
  [452, '微笑', '10452'],
  [453, '发呆', '10453'],
  [454, '得意', '10454'],
  [455, '害羞', '10455'],
  [456, '闭嘴', '10456'],
  [457, '睡', '10457'],
  [458, '我吗', '10458'],
  [459, '优雅', '10459'],
  [460, '硬撑', '10460'],
  [461, '宕机', '10461'],
  [462, '无语', '10462'],
  [463, '新年快乐', '10463'],
  [464, '马上到', '10464'],
  [465, '拆红包', '10465'],
  [466, '羞羞哒', '10466'],
  [467, '摇花手', '10467'],
  [468, '失眠', '10468'],
  [469, '坚毅', '10469'],
  [470, '马到成功', '10470'],
  [471, '深情', '10471'],
  [472, '心动', '10472'],
  [473, '爱意', '10473'],
  [474, '给你一拳', '10474'],
  [475, '干饭', '10475'],
  [476, '不是吧', '10476'],
  [477, '你懂的', '10477'],
  [478, '对的对的', '10478'],
  [479, '不对不对', '10479'],
  [480, '散味儿', '10480'],
  [481, '学习', '10481'],
  [482, '热化了', '10482'],
  [483, '略', '10483'],
  [484, '比爱心', '10484'],
  [485, '开学啦', '10485'],
  [486, '开学啦2', '10486'],
  [487, '开学啦3', '10487'],
  [488, '开学大吉', '10488'],
  [489, '知识增加', '10489'],
  [490, '能送我吗', '10490'],
  [491, '自信学霸', '10491'],
  [492, '让我细品', '10492'],
  [493, '又是早八', '10493'],
  [494, '举杯邀月', '10494'],
  [495, '兔来', '10495'],
  [496, '阴晴圆缺', '10496'],
  [497, '休假了', '10497'],
  [498, '中!', '10498'],
  [499, '观月C位', '10499'],
  [500, '秋秋赏月', '10500'],
  [501, '秋秋之约', '10501'],
  [502, '秋秋泛舟', '10502'],
  [503, '秋愿达成', '10503'],
  [504, '同你玩', '10504'],
  [505, '送花花', '10505'],
  [506, '捡到宝了', '10506'],
  [507, '被发现了', '10507'],
  [508, '马可波罗', '10508'],
  [509, '李白', '10509'],
  [510, '妲己', '10510'],
  [511, '朵莉亚', '10511'],
  [512, '王者召唤', '10512'],
  [513, '王者开大', '10513'],
  [514, '王者连招', '10514'],
  [515, '王者再战', '10515'],
  [524, '朵莉亚', '10524'],
];
const QQ_EMOJI_IMG = (qzoneCode: string, id: number) =>
  !qzoneCode || qzoneCode.length >= 5
    ? `https://koishi.js.org/QFace/assets/qq_emoji/${id}/png/${id}.png`
    : `https://qzonestyle.gtimg.cn/qzone/em/e${qzoneCode}.gif`;

const API_BASE = '/Plugin/ext/hulibot-plugin-builtin';
const RUN_BASE = '/plugin/hulibot-plugin-builtin/api';

// 多账号：运行时接口需要指明由哪个实例处理，空表示面板默认取第一个运行实例
let targetInstance = '';

const pluginFetch = (path: string, options: RequestInit = {}) => {
  const rawToken = localStorage.getItem(key.token);
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (rawToken) headers.Authorization = `Bearer ${JSON.parse(rawToken)}`;
  const url = targetInstance
    ? `${RUN_BASE}${path}${path.includes('?') ? '&' : '?'}instance=${encodeURIComponent(targetInstance)}`
    : `${RUN_BASE}${path}`;
  return fetch(url, { ...options, headers });
};

const fetchImages = async (): Promise<string[]> => {
  try {
    const resp = await pluginFetch('/qzone/images');
    const data = await resp.json();
    return (data.data || []) as string[];
  } catch {
    return [];
  }
};

interface MoreConfig {
  qzoneLikeEnabled?: boolean;
  qzoneLikeIntervalMin?: number;
  qzoneCommentEnabled?: boolean;
  qzoneCommentText?: string;
  [key: string]: unknown;
}

interface RunResult {
  total?: number;
  liked?: number;
  commented?: number;
  skipped?: number;
  failed?: number;
}

type VipScoreResult = {
  already?: boolean;
  success?: boolean;
  packetName?: string;
  score?: number | null;
  scoreBefore?: number | null;
  scoreAfter?: number | null;
  continuedDays?: number | null;
};

const formatVipScore = (v: VipScoreResult): string => {
  const parts: string[] = [];
  if (v.already) parts.push('今日已签');
  else if (v.success) parts.push('签到成功' + (v.packetName ? '（' + v.packetName + '）' : ''));
  if (v.scoreAfter !== null && v.scoreAfter !== undefined) {
    parts.push('积分 ' + (v.scoreBefore !== null && v.scoreBefore !== undefined ? v.scoreBefore + '→' : '') + v.scoreAfter);
  } else if (v.score !== null && v.score !== undefined) {
    parts.push('积分 ' + v.score);
  }
  if (v.continuedDays !== null && v.continuedDays !== undefined) parts.push('连续 ' + v.continuedDays + ' 天');
  return parts.length ? parts.join('，') : '无';
};

const MorePage = () => {
  const [view, setView] = useState<'home' | 'qzone' | 'sign' | 'likemeback' | 'tool'>('home');
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [emojiFaces, setEmojiFaces] = useState<[number, string, string][]>(
    QQ_EMOJI_FACES.map(([id, name]) => [id, name, ''])
  );
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [signRunning, setSignRunning] = useState(false);
  const [signResult, setSignResult] = useState('');
  const [vipScoreRunning, setVipScoreRunning] = useState(false);
  const [postRunning, setPostRunning] = useState(false);
  const [postResult, setPostResult] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [config, setConfig] = useState<MoreConfig | null>(null);
  const [loadError, setLoadError] = useState('');
  const [lastResult, setLastResult] = useState<RunResult | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [levelInfo, setLevelInfo] = useState<{ level?: number; rank?: number; days?: number; totalDays?: number; nick?: string; tasks?: { title: string; status: number; days: number; doneAt?: number }[] } | null>(null);
  const [levelLoading, setLevelLoading] = useState(false);
  const [claimRunning, setClaimRunning] = useState(false);
  const [benefitRunning, setBenefitRunning] = useState(false);
  const [likeBackRunning, setLikeBackRunning] = useState(false);
  const [dailyLikeRunning, setDailyLikeRunning] = useState(false);
  const [likeResult, setLikeResult] = useState('');
  const [votersLoading, setVotersLoading] = useState(false);
  const [votersTotal, setVotersTotal] = useState(0);
  const [todayVoters, setTodayVoters] = useState<Array<{ uid: string; uin?: string; nick?: string; todayCount?: number; latestTime?: number }>>([]);
  const [signCards, setSignCards] = useState<Array<{ type: number; subType: number; done: boolean; title: string }>>([]);
  const [cardsLoading, setCardsLoading] = useState(false);
  const [blindBoxImages, setBlindBoxImages] = useState<string[]>([]);
  const [blindBoxLoading, setBlindBoxLoading] = useState(false);
  const [blindBoxPublishing, setBlindBoxPublishing] = useState(false);
  const [bigVipTasks, setBigVipTasks] = useState<Array<{ taskId: string; state: number; title: string; budget: string }>>([]);
  const [bigVipLoading, setBigVipLoading] = useState(false);
  const [bigVipRunning, setBigVipRunning] = useState(false);
  const [bigVipResult, setBigVipResult] = useState('');
  // 多账号：每个实例各跑自己的号，功能请求要指明目标实例
  const [accounts, setAccounts] = useState<Array<{ name: string; label: string }>>([]);
  const [activeInstance, setActiveInstance] = useState('');

  const loadAccounts = async () => {
    try {
      const data = await WebUIManager.getInstances();
      const list = ((data && data.instances) || [])
        .filter((i) => i.isLogin && i.running)
        .map((i) => ({
          name: i.name,
          label: `${i.nickname || '未命名'}${i.loginUin ? ' (' + i.loginUin + ')' : ''}`,
        }));
      setAccounts(list);
      setActiveInstance((prev) => {
        if (prev && list.some((x) => x.name === prev)) return prev;
        return list[0]?.name || '';
      });
    } catch {
      setAccounts([]);
    }
  };

  const loadConfig = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const { data } = await serverRequest.get<{
        code: number;
        data: MoreConfig;
        message?: string;
      }>(`${API_BASE}/config`);
      if (data.code !== 0) throw new Error(data.message || '获取配置失败');
      setConfig(data.data);
    } catch (e) {
      const msg = (e as Error).message || '';
      setLoadError(
        /50[34]/.test(msg)
          ? '暂时无法读取配置，请确认内置插件已加载（需要先登录 QQ）。'
          : `读取失败：${msg}`
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
    loadAccounts();
    fetchImages().then(setImages);
    pluginFetch('/emoji/list')
      .then((resp) => resp.json())
      .then((data) => {
        const list = (data?.data || []) as Array<{ id: string; name: string; type?: number; icon?: string }>;
        if (Array.isArray(list) && list.length > 0) {
          // 只保留静态表情（type 0/1），动态/超级表情的 PNG 仅是首帧，预览会与客户端不一致
          const statics = list.filter((item) => item.type === 0 || item.type === 1);
          const shown = statics.length > 0 ? statics : list;
          setEmojiFaces(shown.map((item) => [Number(item.id), item.name, item.icon || ''] as [number, string, string]));
        }
      })
      .catch(() => {});
  }, []);

  const update = <K extends keyof MoreConfig>(key: K, value: MoreConfig[K]) => {
    setConfig(prev => (prev ? { ...prev, [key]: value } : prev));
  };

  const patchAndSave = async (patch: Partial<MoreConfig>) => {
    if (!config) return;
    const next = { ...config, ...patch };
    setConfig(next);
    try {
      const { data } = await serverRequest.post<{ code: number; message?: string }>(
        `${API_BASE}/config`,
        next
      );
      if (data.code !== 0) throw new Error(data.message || '保存失败');
      toast.success('已保存');
    } catch (e) {
      toast.error('保存失败: ' + (e as Error).message);
    }
  };

  const runOnce = async () => {
    try {
      setRunning(true);
      setLastResult(null);
      const resp = await pluginFetch('/qzone/run', { method: 'GET' });
      const data = await resp.json();
      if (data.code !== 0) throw new Error(data.message || '执行失败');
      setLastResult(data.data || {});
      toast.success('已执行一轮');
    } catch (e) {
      toast.error('执行失败: ' + (e as Error).message);
    } finally {
      setRunning(false);
    }
  };

  const runPost = async () => {
    try {
      setPostRunning(true);
      setPostResult('');
      const resp = await pluginFetch('/qzone/post/run', { method: 'GET' });
      const data = await resp.json();
      if (data.code !== 0) throw new Error(data.message || '发布失败');
      setPostResult('已发布');
      toast.success('已发布一条说说');
    } catch (e) {
      toast.error('发布失败: ' + (e as Error).message);
    } finally {
      setPostRunning(false);
    }
  };

  const fetchLevel = async () => {
    try {
      setLevelLoading(true);
      const resp = await pluginFetch('/qqsign/level');
      const data = await resp.json();
      if (data.code !== 0) throw new Error(data.message || '获取失败');
      setLevelInfo(data.data || {});
    } catch (e) {
      toast.error('获取等级失败: ' + (e as Error).message);
    } finally {
      setLevelLoading(false);
    }
  };

  const fetchTodayVoters = async () => {
    try {
      setVotersLoading(true);
      const resp = await pluginFetch('/like/today');
      const data = await resp.json();
      if (data.code !== 0) throw new Error(data.message || '拉取失败');
      setTodayVoters((data.data && data.data.voters) || []);
      setVotersTotal(Number(data.data && data.data.total) || 0);
    } catch (e) {
      toast.error('拉取今日点赞失败: ' + (e as Error).message);
    } finally {
      setVotersLoading(false);
    }
  };

  const fetchSignCards = async () => {
    try {
      setCardsLoading(true);
      const resp = await pluginFetch('/qqsign/cards');
      const data = await resp.json();
      if (data.code !== 0) throw new Error(data.message || '获取失败');
      setSignCards((data.data && data.data.cards) || []);
    } catch (e) {
      toast.error('获取打卡状态失败: ' + (e as Error).message);
    } finally {
      setCardsLoading(false);
    }
  };

  const BIG_VIP_TASK_NAMES: Record<string, string> = {
    task_login_in_qq_big_vip_website: '官网签到',
    task_qq_big_vip_relationship_sign_in: '师徒打卡',
  };

  const runBlindBox = async () => {
    try {
      setBlindBoxLoading(true);
      const resp = await pluginFetch('/blindbox/draw');
      const data = await resp.json();
      if (data.code !== 0) throw new Error(data.message || '抽签失败');
      const images = (data.data && data.data.images) || [];
      setBlindBoxImages(images);
      toast.success('盲盒签抽好了');
    } catch (e) {
      toast.error('盲盒签失败: ' + (e as Error).message);
    } finally {
      setBlindBoxLoading(false);
    }
  };

  const runBlindBoxPublish = async () => {
    try {
      setBlindBoxPublishing(true);
      const resp = await pluginFetch('/blindbox/publish');
      const data = await resp.json();
      if (data.code !== 0) throw new Error(data.message || '发布失败');
      const images = (data.data && data.data.draw && data.data.draw.images) || [];
      if (images.length > 0) setBlindBoxImages(images);
      toast.success('盲盒签已发布到空间，24 小时后自动删除');
    } catch (e) {
      toast.error('发布盲盒签失败: ' + (e as Error).message);
    } finally {
      setBlindBoxPublishing(false);
    }
  };

  const fetchBigVipTasks = async () => {
    try {
      setBigVipLoading(true);
      const resp = await pluginFetch('/bigvip/tasks');
      const data = await resp.json();
      if (data.code !== 0) throw new Error(data.message || '获取失败');
      setBigVipTasks((data.data && data.data.tasks) || []);
    } catch (e) {
      toast.error('获取大会员任务失败: ' + (e as Error).message);
    } finally {
      setBigVipLoading(false);
    }
  };

  const runBigVip = async () => {
    try {
      setBigVipRunning(true);
      setBigVipResult('');
      const resp = await pluginFetch('/bigvip/run');
      const data = await resp.json();
      if (data.code !== 0) throw new Error(data.message || '执行失败');
      const results = (data.data && data.data.results) || [];
      const text = results.map((r: { name: string; status: string; message?: string }) => {
        const label = r.status === 'success' ? '成功' : r.status === 'already' ? '今日已完成' : r.status === 'skipped' ? '跳过' : '失败';
        return `${r.name}：${label}${r.message ? '（' + r.message + '）' : ''}`;
      }).join('\n');
      setBigVipResult(text || '没有可执行的任务');
      const failed = results.filter((r: { status: string }) => r.status === 'failed');
      if (failed.length) {
        toast.error('大会员签到有失败项');
      } else {
        toast.success('大会员签到完成');
      }
      await fetchBigVipTasks();
    } catch (e) {
      toast.error('大会员签到失败: ' + (e as Error).message);
    } finally {
      setBigVipRunning(false);
    }
  };

  const runLikeBack = async () => {
    try {
      setLikeBackRunning(true);
      setLikeResult('');
      const perUser = Number(config?.likeBackMaxPerUser ?? 20) || 20;
      const match = config?.likeBackMatchReceived !== false;
      const resp = await pluginFetch(
        `/like/back?limit=50&perUser=${perUser}&matchReceived=${match ? '1' : '0'}`
      );
      const data = await resp.json();
      if (data.code !== 0) throw new Error(data.message || '回赞失败');
      const liked = (data.data && data.data.liked) || [];
      const failed = (data.data && data.data.failed) || [];
      const reason = failed.length ? String(failed[0].error || '') : '';
      setLikeResult(`已回赞 ${liked.length} 人${failed.length ? '，失败 ' + failed.length + ' 人：' + reason : ''}`);
      if (liked.length) {
        toast.success('已回赞 ' + liked.length + ' 人');
      } else if (failed.length) {
        toast.error('回赞失败：' + reason);
      } else {
        toast('没有需要回赞的人');
      }
      await fetchTodayVoters();
    } catch (e) {
      toast.error('回赞失败: ' + (e as Error).message);
    } finally {
      setLikeBackRunning(false);
    }
  };

  const runDailyLike = async () => {
    try {
      setDailyLikeRunning(true);
      const resp = await pluginFetch('/like/daily/run');
      const data = await resp.json();
      if (data.code !== 0) throw new Error(data.message || '执行失败');
      const d = data.data || {};
      const liked = d.liked || [];
      const failed = d.failed || [];
      if (!d || !d.targets) {
        toast('请先配置定时点赞 QQ 号');
      } else if (liked.length) {
        toast.success(`已点赞 ${liked.length}/${d.targets} 个号${failed.length ? '，失败 ' + failed.length + ' 个' : ''}`);
      } else {
        toast.error('点赞失败：' + String(failed[0] || '接口未返回成功'));
      }
    } catch (e) {
      toast.error('定时点赞失败: ' + (e as Error).message);
    } finally {
      setDailyLikeRunning(false);
    }
  };

  const claimBenefit = async () => {
    try {
      setBenefitRunning(true);
      const resp = await pluginFetch('/qqsign/claim-benefit?count=10');
      const data = await resp.json();
      if (data.code !== 0) throw new Error(data.message || '领取失败');
      const d = data.data || {};
      if (d.claimed) {
        toast.success('已领：' + d.claimed.name);
      } else if (d.tried) {
        toast.error('领取失败：' + (d.failed || []).join('；'));
      } else {
        toast('没有可领的福利券');
      }
      await fetchLevel();
    } catch (e) {
      toast.error('领券失败: ' + (e as Error).message);
    } finally {
      setBenefitRunning(false);
    }
  };

  const claimRewards = async () => {
    try {
      setClaimRunning(true);
      const resp = await pluginFetch('/qqsign/claim');
      const data = await resp.json();
      if (data.code !== 0) throw new Error(data.message || '领取失败');
      const d = data.data || {};
      if (!d.pending) {
        toast('没有待领取的任务');
      } else if (d.claimed && d.claimed.length) {
        toast.success('已领取：' + d.claimed.join('、'));
      } else {
        toast.error('领取失败：' + (d.failed || []).join('；'));
      }
      await fetchLevel();
    } catch (e) {
      toast.error('领取失败: ' + (e as Error).message);
    } finally {
      setClaimRunning(false);
    }
  };

  // 切换账号时让后续运行时请求打到对应实例
  useEffect(() => {
    targetInstance = activeInstance;
  }, [activeInstance]);

  useEffect(() => {
    if (view === 'sign') {
      fetchLevel();
      fetchSignCards();
      fetchBigVipTasks();
    }
    if (view === 'likemeback') fetchTodayVoters();
  }, [view, activeInstance]);

  const runSign = async () => {
    try {
      setSignRunning(true);
      setSignResult('');
      const resp = await pluginFetch('/qqsign/run', { method: 'GET' });
      const data = await resp.json();
      if (data.code !== 0) throw new Error(data.message || '执行失败');
      const d = data.data || {};
      const s = d.sign || {};
      const parts: string[] = [];
      if (s.signed && s.signed.length) parts.push('打卡：' + s.signed.join('、'));
      if (s.already && s.already.length) parts.push('已打过：' + s.already.join('、'));
      if (s.pending && s.pending.length) parts.push('未到时间：' + s.pending.join('、'));
      if (s.failed && s.failed.length) parts.push('打卡失败：' + s.failed.join('、'));
      if (d.browse && d.browse.count) parts.push('浏览 ' + d.browse.count + ' 条说说');
      if (d.claim && d.claim.claimed && d.claim.claimed.length) parts.push('领取加速：' + d.claim.claimed.join('、'));
      if (d.benefit && d.benefit.claimed) parts.push('领券：' + d.benefit.claimed.name);
      if (d.bigVip && d.bigVip.results && d.bigVip.results.length) {
        const vip = d.bigVip.results.map((r: { name: string; status: string }) => {
          const label = r.status === 'success' ? '成功' : r.status === 'already' ? '已完成' : r.status === 'skipped' ? '跳过' : '失败';
          return r.name + '：' + label;
        });
        parts.push('大会员：' + vip.join('、'));
      }
      if (d.blindBox) parts.push('盲盒：已发布到空间');
      if (d.vipScore) parts.push('福利社：' + formatVipScore(d.vipScore));
      const errs = [d.browseError, d.claimError, d.benefitError, d.bigVipError, d.blindBoxError, d.vipScoreError].filter(Boolean);
      if (errs.length) parts.push('异常：' + errs.join('；'));
      const msg = parts.length ? parts.join('；') : '没有可执行的项目';
      setSignResult(msg);
      toast.success(msg);
      await fetchLevel();
    } catch (e) {
      toast.error('执行失败: ' + (e as Error).message);
    } finally {
      setSignRunning(false);
      fetchSignCards();
    }
  };

  const runVipScore = async () => {
    try {
      setVipScoreRunning(true);
      const resp = await pluginFetch('/qqsign/vip-score-sign', { method: 'GET' });
      const data = await resp.json();
      if (data.code !== 0) throw new Error(data.message || '执行失败');
      const v = data.data || {};
      const msg = '福利社：' + formatVipScore(v);
      setSignResult(msg);
      toast.success(msg);
    } catch (e) {
      toast.error('执行失败: ' + (e as Error).message);
    } finally {
      setVipScoreRunning(false);
    }
  };

  if (loading) return <PageLoading loading />;
  if (!config) {
    return (
      <div className='p-2 md:p-4'>
        <Card className='w-full'>
          <CardBody className='flex flex-col items-start gap-3'>
            <p className='text-default-500'>{loadError || '无法读取配置。'}</p>
            <Button radius='full' variant='flat' onPress={loadConfig}>
              重新加载
            </Button>
          </CardBody>
        </Card>
      </div>
    );
  }

  return (
    <div className='p-2 md:p-4 flex flex-col gap-4'>
      <title>更多功能 - hulibot WebUI</title>

      {accounts.length > 1 && (
        <Card className='w-full'>
          <CardBody className='flex flex-row items-center justify-between gap-3'>
            <span className='text-sm font-medium text-default-600'>当前账号</span>
            <Select
              aria-label='选择账号'
              size='sm'
              className='w-64'
              selectedKeys={activeInstance ? [activeInstance] : []}
              onSelectionChange={(keys) => {
                const picked = Array.from(keys as Set<string>)[0];
                if (picked) setActiveInstance(picked);
              }}
            >
              {accounts.map((acc) => (
                <SelectItem key={acc.name}>{acc.label}</SelectItem>
              ))}
            </Select>
          </CardBody>
        </Card>
      )}

      {view !== 'home' && (
        <Button
          radius='full'
          size='sm'
          variant='flat'
          className='self-start'
          onPress={() => setView('home')}
        >
          ← 返回
        </Button>
      )}

      {view === 'home' && (
        <>
          <Card className='w-full'>
            <CardBody className='flex flex-row items-center justify-between gap-3'>
              <div className='flex min-w-0 flex-col gap-1'>
                <span className='text-base font-semibold text-default-700'>QQ 空间</span>
                <span className='text-sm text-default-500'>秒赞、自动评论、自动发说说</span>
              </div>
              <Button
                radius='full'
                size='sm'
                color='primary'
                variant='flat'
                className='shrink-0'
                onPress={() => setView('qzone')}
              >
                进入
              </Button>
            </CardBody>
          </Card>

          <Card className='w-full'>
            <CardBody className='flex flex-row items-center justify-between gap-3'>
              <div className='flex min-w-0 flex-col gap-1'>
                <span className='text-base font-semibold text-default-700'>QQ 等级加速</span>
                <span className='text-sm text-default-500'>日签卡、晚安卡、收集卡等每日任务</span>
              </div>
              <Button
                radius='full'
                size='sm'
                color='primary'
                variant='flat'
                className='shrink-0'
                onPress={() => setView('sign')}
              >
                进入
              </Button>
            </CardBody>
          </Card>

          <Card className='w-full'>
            <CardBody className='flex flex-row items-center justify-between gap-3'>
              <div className='flex min-w-0 flex-col gap-1'>
                <span className='text-base font-semibold text-default-700'>名片赞</span>
                <span className='text-sm text-default-500'>自动回赞、定时点赞、一键回赞今日点赞人</span>
              </div>
              <Button
                radius='full'
                size='sm'
                color='primary'
                variant='flat'
                className='shrink-0'
                onPress={() => setView('likemeback')}
              >
                进入
              </Button>
            </CardBody>
          </Card>

          <Card className='w-full'>
            <CardBody className='flex flex-row items-center justify-between gap-3'>
              <div className='flex min-w-0 flex-col gap-1'>
                <span className='text-base font-semibold text-default-700'>小功能</span>
                <span className='text-sm text-default-500'>群接龙 TAG</span>
              </div>
              <Button
                radius='full'
                size='sm'
                color='primary'
                variant='flat'
                className='shrink-0'
                onPress={() => setView('tool')}
              >
                进入
              </Button>
            </CardBody>
          </Card>
        </>
      )}

      {view === 'qzone' && (
        <>
      <Card className='w-full'>
        <CardHeader className='flex flex-col items-start gap-1'>
          <h3 className='text-lg font-semibold text-default-700'>QQ 空间秒赞</h3>
          <p className='text-sm text-default-500'>
            定时检查好友动态，给新发布的说说点赞。开关与间隔对所有实例生效，各实例按自己的账号执行。
          </p>
        </CardHeader>
        <CardBody className='flex flex-col gap-4'>
          <SwitchCard
            label='启用空间秒赞'
            description='开启后按下方间隔自动检查并点赞'
            value={config.qzoneLikeEnabled === true}
            onValueChange={(v) => patchAndSave({ qzoneLikeEnabled: v })}
          />

          <Input
            type='number'
            label='检查间隔（分钟）'
            value={String(config.qzoneLikeIntervalMin ?? 10)}
            onValueChange={(v) => update('qzoneLikeIntervalMin', Number(v) || 10)}
            onBlur={() => patchAndSave({ qzoneLikeIntervalMin: Number(config.qzoneLikeIntervalMin ?? 10) || 10 })}
            description='最短 1 分钟。建议 10 分钟以上，太频繁容易触发风控；失焦保存'
          />
        </CardBody>
      </Card>

      <Card className='w-full'>
        <CardHeader className='flex flex-col items-start gap-1'>
          <h3 className='text-lg font-semibold text-default-700'>QQ 空间评论</h3>
          <p className='text-sm text-default-500'>
            给检查到的新说说自动留一条评论，和秒赞共用同一个检查间隔。
          </p>
        </CardHeader>
        <CardBody className='flex flex-col gap-4'>
          <SwitchCard
            label='启用空间评论'
            description='开启后给新说说自动评论'
            value={config.qzoneCommentEnabled === true}
            onValueChange={(v) => patchAndSave({ qzoneCommentEnabled: v })}
          />

          <Select
            label='评论内容来源'
            selectedKeys={[String(config.qzoneCommentMode ?? 'text')]}
            onSelectionChange={(keys) => {
              const v = Array.from(keys)[0];
              if (v) patchAndSave({ qzoneCommentMode: String(v) });
            }}
            description='固定文本 / 一言接口随机取一条 / 本地一言库随机取一条'
          >
            <SelectItem key='text'>固定文本</SelectItem>
            <SelectItem key='hitokoto'>一言接口</SelectItem>
            <SelectItem key='local'>本地一言库</SelectItem>
          </Select>

          {(config.qzoneCommentMode ?? 'text') === 'hitokoto' && (
            <Input
              label='一言接口地址'
              value={String(config.qzoneHitokotoUrl ?? 'https://v1.hitokoto.cn/?c=a&encode=json')}
              onValueChange={(v) => update('qzoneHitokotoUrl', v)}
              onBlur={() => patchAndSave({ qzoneHitokotoUrl: String(config.qzoneHitokotoUrl ?? '') })}
              description='返回 JSON 且包含 hitokoto 字段的接口，例如 v1.hitokoto.cn；失焦保存'
            />
          )}

          {(config.qzoneCommentMode ?? 'text') === 'local' && (
            <Textarea
              label='本地一言库'
              placeholder='每行一条，例如：\n支持一下\n路过捧场\n说得好\n（留空使用内置一言库）'
              value={String(config.qzoneLocalComments ?? '')}
              onValueChange={(v) => update('qzoneLocalComments', v)}
              onBlur={() => patchAndSave({ qzoneLocalComments: String(config.qzoneLocalComments ?? '') })}
              description='评论时随机取一行；留空则使用内置一言库（古诗 / 科技语录）；失焦保存'
              minRows={4}
            />
          )}

          {(config.qzoneCommentMode ?? 'text') === 'text' && (
            <Textarea
              label='评论内容'
              placeholder={'每行一条，例如：\n赞一个\n说得好\n路过捧场'}
              value={String(config.qzoneCommentText ?? '')}
              onValueChange={(v) => update('qzoneCommentText', v)}
              onBlur={() => patchAndSave({ qzoneCommentText: String(config.qzoneCommentText ?? '') })}
              description='一行一条，每次随机选一条；留空则不会评论；失焦保存'
              minRows={3}
            />
          )}
        </CardBody>
      </Card>

      <Card className='w-full'>
        <CardHeader className='flex flex-col items-start gap-1'>
          <h3 className='text-lg font-semibold text-default-700'>评论图片</h3>
          <p className='text-sm text-default-500'>
            上传本地图片，评论时随机带一张。不上传也可以，评论就是纯文字。
          </p>
        </CardHeader>
        <CardBody className='flex flex-col gap-3'>
          <input
            ref={fileRef}
            type='file'
            accept='image/*'
            multiple
            aria-label='选择评论图片'
            className='hidden'
            onChange={async (e) => {
              const files = Array.from(e.target.files || []);
              if (!files.length) return;
              let uploadedCount = 0;
              for (const file of files) {
                const base64 = await new Promise((resolve) => {
                  const reader = new FileReader();
                  reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
                  reader.readAsDataURL(file);
                });
                try {
                  const resp = await pluginFetch('/qzone/upload', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: file.name, base64 })
                  });
                  const data = await resp.json();
                  if (data.code === 0) uploadedCount++;
                } catch {
                  // 单个上传失败继续下一个
                }
              }
              if (uploadedCount) {
                toast.success(`已上传 ${uploadedCount} 张图片`);
                setImages(await fetchImages());
              } else {
                toast.error('图片上传失败');
              }
              e.target.value = '';
            }}
          />
          <Button
            radius='full'
            size='sm'
            color='primary'
            variant='flat'
            className='self-start'
            onPress={() => fileRef.current?.click()}
          >
            选择图片并上传
          </Button>

          <Textarea
            label='图片链接（一行一个）'
            placeholder={'https://example.com/a.png\nhttps://api.example.com/random'}
            value={String(config.qzoneCommentImageUrls ?? '')}
            onValueChange={(v) => update('qzoneCommentImageUrls', v)}
            onBlur={() => patchAndSave({ qzoneCommentImageUrls: String(config.qzoneCommentImageUrls ?? '') })}
            description='不保存图片，每次评论时实时下载；适合随机图片接口。本地已上传的图片会一起参与随机；失焦保存'
            minRows={3}
          />
          {images.length > 0 && (
            <div className='flex flex-wrap gap-2'>
              {images.map((name) => (
                <span
                  key={name}
                  className='rounded-md bg-default-100/70 px-2 py-1 text-[11px] text-default-500 dark:bg-default-100/10'
                >
                  {name}
                </span>
              ))}
            </div>
          )}
          {images.length === 0 && (
            <p className='text-xs text-default-400'>还没有上传图片，评论将只有文字。</p>
          )}
        </CardBody>
      </Card>

      <Card className='w-full'>
        <CardHeader className='flex flex-col items-start gap-1'>
          <h3 className='text-lg font-semibold text-default-700'>QQ 空间自动发说说</h3>
          <p className='text-sm text-default-500'>
            按间隔或每天固定时间发一条说说，开关与模式修改后立即保存。
          </p>
        </CardHeader>
        <CardBody className='flex flex-col gap-4'>
          <SwitchCard
            label='启用自动发说说'
            description='开启后按下方模式发布'
            value={config.qzonePostEnabled === true}
            onValueChange={(v) => patchAndSave({ qzonePostEnabled: v })}
          />

          <Select
            label='发布模式'
            selectedKeys={[String(config.qzonePostMode ?? 'interval')]}
            onSelectionChange={(keys) => {
              const v = Array.from(keys)[0];
              if (v) patchAndSave({ qzonePostMode: String(v) });
            }}
            description='按间隔：每 N 分钟发一次；每天定时：到点发一次'
          >
            <SelectItem key='interval'>按间隔</SelectItem>
            <SelectItem key='daily'>每天定时</SelectItem>
          </Select>

          {(config.qzonePostMode ?? 'interval') === 'interval'
            ? (
              <Input
                type='number'
                label='间隔（分钟）'
                value={String(config.qzonePostIntervalMin ?? 10)}
                onValueChange={(v) => update('qzonePostIntervalMin', Number(v) || 10)}
                onBlur={() => patchAndSave({ qzonePostIntervalMin: Number(config.qzonePostIntervalMin ?? 10) || 10 })}
                description='最小 1 分钟，修改后失焦保存'
              />
            )
            : (
              <Input
                label='每天时间'
                placeholder='HH:mm'
                value={String(config.qzonePostTime ?? '00:00')}
                onValueChange={(v) => update('qzonePostTime', v)}
                onBlur={() => patchAndSave({ qzonePostTime: String(config.qzonePostTime ?? '00:00') })}
                description='24 小时制，00:00 表示每天凌晨零点，修改后失焦保存'
              />
            )}

          <Textarea
            label='说说内容'
            placeholder={'每行一条，例如：\n今天天气不错\n在忙，晚点回'}
            value={String(config.qzonePostText ?? '')}
            onValueChange={(v) => update('qzonePostText', v)}
            onBlur={() => patchAndSave({ qzonePostText: String(config.qzonePostText ?? '') })}
            description='一行一条，每次随机选一条发布；留空则只发图片；失焦保存'
            minRows={3}
          />

          <Textarea
            label='说说图片链接（一行一个）'
            placeholder={'https://example.com/a.png\nhttps://api.example.com/random'}
            value={String(config.qzonePostImages ?? '')}
            onValueChange={(v) => update('qzonePostImages', v)}
            onBlur={() => patchAndSave({ qzonePostImages: String(config.qzonePostImages ?? '') })}
            description='发布时全部带上，不保存到本地；每行一个图片地址'
            minRows={2}
          />

          <Select
            label='可见范围'
            selectedKeys={[String(config.qzonePostRight ?? '1')]}
            onSelectionChange={(keys) => {
              const v = Array.from(keys)[0];
              if (v) patchAndSave({ qzonePostRight: String(v) });
            }}
            description='发布时使用的查看权限'
          >
            <SelectItem key='1'>所有人</SelectItem>
            <SelectItem key='4'>仅 QQ 好友</SelectItem>
            <SelectItem key='64'>私密（仅自己）</SelectItem>
          </Select>

          <SwitchCard
            label='24 小时后自动删除'
            description='开启后，通过本插件发布的说说会在 24 小时后自动删除'
            value={config.qzonePostDeleteAfter === true}
            onValueChange={(v) => patchAndSave({ qzonePostDeleteAfter: v })}
          />

          <Button
            radius='full'
            size='sm'
            color='primary'
            variant='flat'
            isLoading={postRunning}
            onPress={runPost}
          >
            立即发一条
          </Button>

          {postResult && (
            <p className='text-xs text-default-500'>{postResult}</p>
          )}
        </CardBody>
      </Card>

      <Card className='w-full'>
        <CardBody className='flex flex-col gap-3'>
          <div className='flex flex-wrap items-center gap-2'>
            <Button
              radius='full'
              variant='flat'
              isLoading={running}
              onPress={runOnce}
            >
              立即执行一次
            </Button>
          </div>

          {lastResult && (
            <div className='rounded-xl bg-default-100/60 px-4 py-3 text-xs text-default-600 dark:bg-default-100/10'>
              本轮结果：共 {lastResult.total ?? 0} 条动态，点赞 {lastResult.liked ?? 0} 条，
              评论 {lastResult.commented ?? 0} 条，跳过 {lastResult.skipped ?? 0} 条，
              失败 {lastResult.failed ?? 0} 条
            </div>
          )}

          <div className='flex flex-col gap-1 text-xs text-default-500'>
            <p>· 只处理最近一小时内新发的说说，刚开启时不会翻旧账。</p>
            <p>· 同一条说说只点赞、评论各一次，记录按账号保存在本地。</p>
            <p>· 自己的说说会跳过；每次动作之间间隔 1.5 秒，避免请求过密。</p>
            <p>· 需要当前账号已登录；未登录时无法取到 QQ 空间凭证。</p>
          </div>
        </CardBody>
      </Card>

        </>
      )}

      {view === 'likemeback' && (
        <>
      <Card className='w-full'>
        <CardHeader className='flex flex-col items-start gap-1'>
          <h3 className='text-lg font-semibold text-default-700'>名片赞</h3>
          <p className='text-sm text-default-500'>
            别人给你点名片赞后自动回赞；也可以每天定时给指定 QQ 号点赞。开关与时间对所有实例生效。
          </p>
        </CardHeader>
        <CardBody className='flex flex-col gap-4'>
          <SwitchCard
            label='启用自动回赞'
            description='开启后每分钟检查新收到的名片赞并自动回赞；首次开启只记录当前点赞人'
            value={config.likeBackAutoEnabled === true}
            onValueChange={(v) => patchAndSave({ likeBackAutoEnabled: v })}
          />

          <SwitchCard
            label='按对方点赞数等量回赞'
            description='开启后别人点几个就回几个，超过下方上限时只回上限值；关闭后固定回赞下方数量'
            value={config.likeBackMatchReceived !== false}
            onValueChange={(v) => patchAndSave({ likeBackMatchReceived: v })}
          />

          <Input
            type='number'
            label='单个好友回赞上限'
            value={String(config.likeBackMaxPerUser ?? 20)}
            onValueChange={(v) => update('likeBackMaxPerUser', Number(v) || 20)}
            onBlur={() => patchAndSave({ likeBackMaxPerUser: Math.min(20, Math.max(1, Number(config.likeBackMaxPerUser ?? 20) || 20)) })}
            description='1-20，受接口单次点赞上限限制；失焦保存'
          />
        </CardBody>
      </Card>

      <Card className='w-full'>
        <CardHeader className='flex flex-col items-start gap-1'>
          <h3 className='text-lg font-semibold text-default-700'>每天定时点赞</h3>
          <p className='text-sm text-default-500'>
            每天到设定时间给下方 QQ 号点赞，每个号点赞次数可单独配置。
          </p>
        </CardHeader>
        <CardBody className='flex flex-col gap-4'>
          <SwitchCard
            label='启用每天定时点赞'
            description='开启后每天到设定时间执行一次，切换后立即生效'
            value={config.likeBackDailyEnabled === true}
            onValueChange={(v) => patchAndSave({ likeBackDailyEnabled: v })}
          />

          <Input
            label='每天点赞时间'
            placeholder='HH:mm'
            value={String(config.likeBackDailyTime ?? '00:00')}
            onValueChange={(v) => update('likeBackDailyTime', v)}
            onBlur={() => patchAndSave({ likeBackDailyTime: String(config.likeBackDailyTime ?? '00:00') })}
            description='24 小时制，00:00 表示每天凌晨零点；修改后失焦即保存'
          />

          <Textarea
            label='定时点赞 QQ 号'
            placeholder='123456789, 987654321'
            minRows={3}
            value={String(config.likeBackDailyTargets ?? '')}
            onValueChange={(v) => update('likeBackDailyTargets', v)}
            onBlur={() => patchAndSave({ likeBackDailyTargets: String(config.likeBackDailyTargets ?? '') })}
            description='多个 QQ 号用逗号、空格或换行分隔；失焦保存'
          />

          <Input
            type='number'
            label='每个号点赞次数'
            value={String(config.likeBackDailyCount ?? 1)}
            onValueChange={(v) => update('likeBackDailyCount', Number(v) || 1)}
            onBlur={() => patchAndSave({ likeBackDailyCount: Math.min(20, Math.max(1, Number(config.likeBackDailyCount ?? 1) || 1)) })}
            description='1-20；受 QQ 每日同一好友点赞上限限制，满了会提示失败；失焦保存'
          />

          <Button
            radius='full'
            size='sm'
            variant='flat'
            isLoading={dailyLikeRunning}
            onPress={runDailyLike}
          >
            立即执行一次
          </Button>
        </CardBody>
      </Card>

      <Card className='w-full'>
        <CardHeader className='flex flex-col items-start gap-1'>
          <h3 className='text-lg font-semibold text-default-700'>今日点赞人</h3>
          <p className='text-sm text-default-500'>
            拉取今天给你点过名片赞的人，按上面的回赞配置一键回赞。
          </p>
        </CardHeader>
        <CardBody className='flex flex-col gap-3'>
          <div className='flex flex-wrap items-center gap-2'>
            <Button
              radius='full'
              size='sm'
              variant='flat'
              isLoading={votersLoading}
              onPress={fetchTodayVoters}
            >
              拉取今日点赞人
            </Button>
            <Button
              radius='full'
              size='sm'
              color='primary'
              variant='flat'
              isLoading={likeBackRunning}
              onPress={runLikeBack}
            >
              一键回赞
            </Button>
          </div>

          {votersTotal > 0 && (
            <p className='text-xs text-default-500'>今日共 {votersTotal} 人点赞</p>
          )}

          {todayVoters.length > 0 && (
            <div className='flex max-h-64 flex-col gap-1 overflow-y-auto'>
              {todayVoters.map((v) => (
                <div key={v.uid} className='flex items-center justify-between gap-2 text-xs'>
                  <span className='min-w-0 truncate text-default-600'>{v.nick || v.uin || v.uid}</span>
                  <span className='shrink-0 text-default-400'>今日 {v.todayCount ?? 1} 次</span>
                </div>
              ))}
            </div>
          )}

          {!votersLoading && votersTotal === 0 && (
            <p className='text-sm text-default-500'>暂无今日点赞记录，点上方按钮刷新。</p>
          )}

          {likeResult && (
            <p className='text-xs text-default-500'>{likeResult}</p>
          )}

          <p className='text-xs text-default-400'>
            回赞数量按「等量回赞」与「单个好友上限」执行；每次操作之间会随机间隔，避免请求过密。
          </p>
        </CardBody>
      </Card>
        </>
      )}

      {view === 'sign' && (
        <>
      <Card className='w-full'>
        <CardHeader className='flex flex-col items-start gap-1'>
          <h3 className='text-lg font-semibold text-default-700'>QQ 等级加速</h3>
          <p className='text-sm text-default-500'>
            到设定时间自动执行整套等级任务：每日打卡、浏览好友说说、领取加速奖励、福利社领券、福利社积分签到、大会员签到、AI 盲盒签。手动发送 #等级加速 或点「执行加速」也会一次跑完这些任务。
          </p>
        </CardHeader>
        <CardBody className='flex flex-col gap-4'>
          <SwitchCard
            label='启用自动打卡'
            description='开启后每天到设定时间自动执行全部等级任务（打卡、浏览、领奖、领券、大会员、盲盒），切换后立即生效'
            value={config.qqSignAutoEnabled === true}
            onValueChange={(v) => patchAndSave({ qqSignAutoEnabled: v })}
          />

          <Input
            label='每天执行时间'
            placeholder='HH:mm'
            value={String(config.qqSignAutoTime ?? '00:00')}
            onValueChange={(v) => update('qqSignAutoTime', v)}
            onBlur={() => patchAndSave({ qqSignAutoTime: String(config.qqSignAutoTime ?? '00:00') })}
            description='24 小时制，00:00 表示每天凌晨零点，20:00 表示晚上八点；修改后失焦即保存'
          />

          <div className='flex flex-wrap items-center gap-2'>
            <Button
              radius='full'
              size='sm'
              color='primary'
              variant='flat'
              isLoading={signRunning}
              onPress={runSign}
            >
              执行加速
            </Button>
            <Button
              radius='full'
              size='sm'
              color='secondary'
              variant='flat'
              isLoading={vipScoreRunning}
              onPress={runVipScore}
            >
              福利社签到
            </Button>
          </div>

          {signResult && (
            <p className='text-xs text-default-500'>{signResult}</p>
          )}

          <p className='text-xs text-default-400'>开关与时间修改后自动保存，不需要再点上方按钮。</p>
        </CardBody>
      </Card>

          <Card className='w-full'>
            <CardHeader className='flex flex-col items-start gap-1'>
              <h3 className='text-lg font-semibold text-default-700'>今日打卡</h3>
              <p className='text-sm text-default-500'>
                显示日签卡、晚安卡、收集卡今天是否已经打卡。
              </p>
            </CardHeader>
            <CardBody className='flex flex-col gap-3'>
              {signCards.length > 0
                ? (
                  <div className='grid grid-cols-3 gap-2'>
                    {signCards.map((c) => (
                      <div key={c.title + c.type + c.subType} className='flex flex-col items-center gap-1 rounded-lg bg-default-100 px-2 py-3'>
                        <span className='text-sm font-medium text-default-700'>{c.title}</span>
                        <span className={c.done ? 'text-sm text-success-600' : 'text-sm text-warning-600'}>
                          {c.done ? '已打卡' : '未打卡'}
                        </span>
                      </div>
                    ))}
                  </div>
                )
                : (
                  <p className='text-sm text-default-500'>暂无打卡数据，点下方刷新试试。</p>
                )}
              <Button
                radius='full'
                size='sm'
                variant='flat'
                isLoading={cardsLoading}
                onPress={fetchSignCards}
              >
                刷新打卡状态
              </Button>
            </CardBody>
          </Card>

          <Card className='w-full'>
            <CardHeader className='flex flex-col items-start gap-1'>
              <h3 className='text-lg font-semibold text-default-700'>AI 盲盒签</h3>
              <p className='text-sm text-default-500'>
                抽一次生成主图、分享图和资源图；也可把分享图直接发布到空间，发布后的说说会在 24 小时后自动删除。
              </p>
            </CardHeader>
            <CardBody className='flex flex-col gap-3'>
              {blindBoxImages.length > 0
                ? (
                  <div className='grid grid-cols-3 gap-2'>
                    {blindBoxImages.map((url, i) => (
                      <a key={url} href={url} target='_blank' rel='noreferrer' className='block overflow-hidden rounded-lg bg-default-100'>
                        <img src={url} alt={'盲盒签图 ' + (i + 1)} className='h-28 w-full object-cover' />
                      </a>
                    ))}
                  </div>
                )
                : (
                  <p className='text-sm text-default-500'>还没有抽签，点下方按钮抽一次。</p>
                )}
              <div className='flex flex-wrap gap-2'>
                <Button
                  radius='full'
                  size='sm'
                  color='primary'
                  variant='flat'
                  isLoading={blindBoxLoading}
                  onPress={runBlindBox}
                >
                  抽一次盲盒签
                </Button>
                <Button
                  radius='full'
                  size='sm'
                  color='secondary'
                  variant='flat'
                  isLoading={blindBoxPublishing}
                  onPress={runBlindBoxPublish}
                >
                  抽签并发布到空间
                </Button>
              </div>
            </CardBody>
          </Card>

          <Card className='w-full'>
            <CardHeader className='flex flex-col items-start gap-1'>
              <h3 className='text-lg font-semibold text-default-700'>QQ 大会员签到</h3>
              <p className='text-sm text-default-500'>
                读取大会员任务中心，自动完成官网签到和师徒打卡；每天只能签一次，已完成会自动跳过。
              </p>
            </CardHeader>
            <CardBody className='flex flex-col gap-3'>
              {bigVipTasks.length > 0
                ? (
                  <div className='flex flex-col gap-1'>
                    {[...bigVipTasks]
                      .sort((a, b) => {
                        const rank = (s: number) => (s === 2 ? 0 : s === 1 ? 1 : 2);
                        return rank(a.state) - rank(b.state);
                      })
                      .map((t) => (
                        <div key={t.taskId} className='flex items-center justify-between gap-2 text-xs'>
                          <span className='min-w-0 truncate text-default-600'>{BIG_VIP_TASK_NAMES[t.taskId] || t.title || t.taskId}</span>
                          <span className={t.state === 2 ? 'shrink-0 text-success-600' : t.state === 1 ? 'shrink-0 text-warning-600' : 'shrink-0 text-default-400'}>
                            {t.state === 2 ? '已完成' : t.state === 1 ? '待领取' : '未完成'}
                          </span>
                        </div>
                      ))}
                  </div>
                )
                : (
                  <p className='text-sm text-default-500'>暂无任务数据，点下方刷新试试。</p>
                )}
              <div className='flex flex-wrap items-center gap-2'>
                <Button
                  radius='full'
                  size='sm'
                  variant='flat'
                  isLoading={bigVipLoading}
                  onPress={fetchBigVipTasks}
                >
                  刷新状态
                </Button>
                <Button
                  radius='full'
                  size='sm'
                  color='primary'
                  variant='flat'
                  isLoading={bigVipRunning}
                  onPress={runBigVip}
                >
                  执行大会员签到
                </Button>
              </div>
              {bigVipResult && (
                <p className='whitespace-pre-line text-xs text-default-500'>{bigVipResult}</p>
              )}
            </CardBody>
          </Card>

      <Card className='w-full'>
        <CardHeader className='flex flex-col items-start gap-1'>
          <h3 className='text-lg font-semibold text-default-700'>当前等级</h3>
          <p className='text-sm text-default-500'>
            数据来自 ti.qq.com，每次进入本页刷新一次；下面的任务按上方设定的时间每天自动执行一次。
          </p>
        </CardHeader>
        <CardBody className='flex flex-col gap-3'>
          {levelInfo
            ? (
              <>
                <div className='grid grid-cols-2 gap-2 text-sm text-default-700'>
                  <span className='col-span-2'>账号：{levelInfo.nick || '未登录'}</span>
                  <span>等级：LV{levelInfo.level ?? '-'}</span>
                  <span>好友排名：第 {levelInfo.rank ?? '-'} 名</span>
                  <span className='col-span-2'>加速天数：{levelInfo.days ?? 0}/{levelInfo.totalDays ?? 0}</span>
                </div>
                {levelInfo.tasks && levelInfo.tasks.length > 0 && (

                  <div className='flex flex-col gap-1'>
                    {[...levelInfo.tasks]
                      .sort((a, b) => {
                        const rank = (s: number) => (s === 1 || s === 3 ? 0 : s === 2 ? 1 : s === 0 ? 2 : 3);
                        const r = rank(a.status) - rank(b.status);
                        if (r !== 0) return r;
                        if (rank(a.status) === 0) return (a.doneAt || 0) - (b.doneAt || 0);
                        return 0;
                      })
                      .map((t) => (
                      <div key={t.title} className='flex items-center justify-between gap-2 text-xs'>
                        <span className='min-w-0 truncate text-default-600'>{t.title}</span>
                        <span className={t.status === 1 || t.status === 3 ? 'shrink-0 text-success-600' : t.status === 2 ? 'shrink-0 text-warning-600' : 'shrink-0 text-default-400'}>
                          {t.status === 1 ? '已完成' : t.status === 2 ? '待领取' : t.status === 3 ? '已领取' : t.status === 0 ? '未完成' : '状态' + t.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )
            : (
              <p className='text-sm text-default-500'>暂无数据，点下方刷新试试。</p>
            )}
          <div className='flex flex-wrap items-center gap-2'>
            <Button
              radius='full'
              size='sm'
              variant='flat'
              isLoading={levelLoading}
              onPress={fetchLevel}
            >
              刷新等级
            </Button>
            <Button
              radius='full'
              size='sm'
              color='primary'
              variant='flat'
              isLoading={claimRunning}
              onPress={claimRewards}
            >
              领取加速
            </Button>
            <Button
              radius='full'
              size='sm'
              color='primary'
              variant='flat'
              isLoading={benefitRunning}
              onPress={claimBenefit}
            >
              领福利券
            </Button>
          </div>

          <Input
            label='等级加速指令主人 QQ'
            placeholder='例如 123456789'
            value={String(config.levelAccelCmdOwner ?? '')}
            onValueChange={(v) => update('levelAccelCmdOwner', v.replace(/\D/g, ''))}
            onBlur={() => patchAndSave({ levelAccelCmdOwner: String(config.levelAccelCmdOwner ?? '').replace(/\D/g, '') })}
            description='只有该 QQ 号发送 #等级加速 才会执行整套任务并回复成功/失败；留空则禁用；失焦保存'
          />

          <SwitchCard
            label='自动通过好友申请'
            description='开启后收到好友申请自动通过，可用于完成「加一位好友」等级任务'
            value={config.friendAutoAcceptEnabled === true}
            onValueChange={(v) => patchAndSave({ friendAutoAcceptEnabled: v })}
          />

          <SwitchCard
            label='启用 #我的等级 指令'
            description='开启后群里发送 #我的等级 会查询发送者自己的 QQ 等级'
            value={config.levelCmdEnabled === true}
            onValueChange={(v) => patchAndSave({ levelCmdEnabled: v })}
          />
        </CardBody>
      </Card>
        </>
      )}

      {view === 'tool' && (
        <>
          <Card className='w-full'>
            <CardHeader className='flex flex-col items-start gap-1'>
              <h3 className='text-lg font-semibold text-default-700'>群接龙 TAG</h3>
              <p className='text-sm text-default-500'>
                开启后，通过本框架发送的所有消息都会在气泡下方显示「群接龙」标签。
              </p>
            </CardHeader>
            <CardBody className='flex flex-col gap-4'>
              <SwitchCard
                label='开启假接龙标签'
                description='只影响本框架发出的消息，不会在群里生成真实接龙'
                value={config?.dragonTagEnabled === true}
                onValueChange={(v) => patchAndSave({ dragonTagEnabled: v })}
              />
            </CardBody>
          </Card>

          <Card className='w-full'>
            <CardHeader className='flex flex-col items-start gap-1'>
              <h3 className='text-lg font-semibold text-default-700'>篡改图片比例</h3>
              <p className='text-sm text-default-500'>
                只改写发送时上行的宽高声明，图片文件本身不变；接收端按新的宽高比显示气泡。
              </p>
            </CardHeader>
            <CardBody className='flex flex-col gap-4'>
              <Select
                label='比例档位'
                selectedKeys={[String(config?.imageTamperSize ?? 0)]}
                onSelectionChange={(keys) => {
                  const v = Array.from(keys)[0];
                  if (v !== undefined) patchAndSave({ imageTamperSize: Number(v) });
                }}
                description='默认关闭；最小为 1×1；随机每次从各档位中抽一个；略小/略大/最大按长边等比缩放'
              >
                <SelectItem key='-1'>随机（每次发送随机档位）</SelectItem>
                <SelectItem key='0'>默认（关闭）</SelectItem>
                <SelectItem key='1'>最小（1×1）</SelectItem>
                <SelectItem key='64'>略小（长边 64）</SelectItem>
                <SelectItem key='512'>略大（长边 512）</SelectItem>
                <SelectItem key='1024'>最大（长边 1024）</SelectItem>
              </Select>
            </CardBody>
          </Card>

          <Card className='w-full'>
            <CardHeader className='flex flex-col items-start gap-1'>
              <h3 className='text-lg font-semibold text-default-700'>表情回应</h3>
              <p className='text-sm text-default-500'>
                开启后，机器人会给白名单人、白名单群里的消息自动点指定的表情回应，支持一次回应多个。
              </p>
            </CardHeader>
            <CardBody className='flex flex-col gap-4'>
              <SwitchCard
                label='开启表情回应'
                description='命中任一白名单人或白名单群时回应；两个白名单都留空则不生效'
                value={config?.emojiReactionEnabled === true}
                onValueChange={(v) => patchAndSave({ emojiReactionEnabled: v })}
              />
              <SwitchCard
                label='随机回应'
                description='开启后忽略下方表情列表，从 QQ 官方静态表情里随机抽取指定数量回应；关闭时回应选中的表情'
                value={config?.emojiReactionRandom === true}
                onValueChange={(v) => patchAndSave({ emojiReactionRandom: v })}
              />
              {config?.emojiReactionRandom === true && (
                <Input
                  label='随机回应数量'
                  placeholder='默认 5'
                  value={String(config.emojiReactionRandomCount ?? 5)}
                  onValueChange={(v) => update('emojiReactionRandomCount', v.replace(/\D/g, ''))}
                  onBlur={() => {
                    const n = Number(String(config.emojiReactionRandomCount ?? '').replace(/\D/g, ''));
                    const count = Number.isFinite(n) && n > 0 ? Math.min(20, Math.floor(n)) : 5;
                    patchAndSave({ emojiReactionRandomCount: count });
                  }}
                  description='每条消息随机抽取的表情数量，范围 1-20，默认 5；随机模式会忽略下方表情列表'
                />
              )}
              <Input
                label='回应表情 ID'
                placeholder='默认 46，例如 46,14,178'
                value={String(config.emojiReactionEmojiId ?? '46')}
                onValueChange={(v) => update('emojiReactionEmojiId', v.replace(/[^\d,\s]/g, ''))}
                onBlur={() => {
                  const ids = Array.from(new Set(
                    String(config.emojiReactionEmojiId ?? '').split(/[^\d]+/).filter(Boolean)
                  ));
                  patchAndSave({ emojiReactionEmojiId: ids.length ? ids.join(',') : '46' });
                }}
                description='QQ 表情 ID，默认 46；多个 ID 用逗号分隔；单条消息最多回应 20 个；留空保存后恢复默认值'
              />
              <Button radius='full' size='sm' color='primary' variant='flat' onPress={() => setEmojiPickerOpen(true)}>
                选择表情（可多选）
              </Button>
              <Input
                label='回应的人（QQ 号白名单）'
                placeholder='例如 123456789,987654321'
                value={String(config.emojiReactionUsers ?? '')}
                onValueChange={(v) => update('emojiReactionUsers', v.replace(/[^\d,\s]/g, ''))}
                onBlur={() => patchAndSave({ emojiReactionUsers: String(config.emojiReactionUsers ?? '').replace(/[^\d,\s]/g, '').trim() })}
                description='这些 QQ 号在任意群里发消息都会回应；多个号码用逗号或空格分隔；留空表示不按人匹配'
              />
              <Input
                label='回应的群（群号白名单）'
                placeholder='例如 833256957,123456789'
                value={String(config.emojiReactionGroups ?? '')}
                onValueChange={(v) => update('emojiReactionGroups', v.replace(/[^\d,\s]/g, ''))}
                onBlur={() => patchAndSave({ emojiReactionGroups: String(config.emojiReactionGroups ?? '').replace(/[^\d,\s]/g, '').trim() })}
                description='这些群里的所有消息都会回应；多个群号用逗号或空格分隔；留空表示不按群匹配'
              />
            </CardBody>
          </Card>
        </>
      )}

      <Modal isOpen={emojiPickerOpen} onOpenChange={setEmojiPickerOpen} size='4xl' scrollBehavior='inside'>
        <ModalContent>
          <ModalHeader className='flex flex-col gap-1'>
            选择回应表情
            <span className='text-sm font-normal text-default-500'>
              可多选，单条消息最多回应 20 个；再次点击取消选择，关闭弹窗即保存。已选 {String(config?.emojiReactionEmojiId ?? '').split(/[^\d]+/).filter(Boolean).length} 个
            </span>
          </ModalHeader>
          <ModalBody className='pb-6'>
            <div className='grid grid-cols-8 gap-1 sm:grid-cols-10 md:grid-cols-12'>
              {emojiFaces.map(([id, name, icon]) => {
                const selected = String(config?.emojiReactionEmojiId ?? '')
                  .split(/[^\d]+/)
                  .filter(Boolean)
                  .includes(String(id));

                return (
                  <button
                    key={id}
                    type='button'
                    className={`flex flex-col items-center gap-0.5 rounded-lg p-1 hover:bg-default-100 ${selected ? 'bg-primary-50 ring-2 ring-primary' : ''}`}
                    title={`${name}（表情 ID ${id}）`}
                    onClick={() => {
                      const ids = String(config?.emojiReactionEmojiId ?? '46').split(/[^\d]+/).filter(Boolean);
                      const next = ids.includes(String(id))
                        ? ids.filter((item) => item !== String(id))
                        : [...ids, String(id)];
                      patchAndSave({ emojiReactionEmojiId: next.length ? next.join(',') : '46' });
                    }}
                  >
                    <img
                      alt={name}
                      className='h-7 w-7'
                      loading='lazy'
                      src={icon || QQ_EMOJI_IMG('', id)}
                    />
                    <span className='text-[10px] leading-none text-default-500'>{id}</span>
                  </button>
                );
              })}
            </div>
          </ModalBody>
        </ModalContent>
      </Modal>
    </div>
  );
};

export default MorePage;
