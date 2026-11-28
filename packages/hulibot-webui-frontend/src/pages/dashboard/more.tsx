import { Button } from '@heroui/button';
import { Card, CardBody, CardHeader } from '@heroui/card';
import { Input, Textarea } from '@heroui/input';
import { Select, SelectItem } from '@heroui/select';
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';

import PageLoading from '@/components/page_loading';
import SwitchCard from '@/components/switch_card';

import key from '@/const/key';

import { serverRequest } from '@/utils/request';

const API_BASE = '/Plugin/ext/hulibot-plugin-builtin';
const RUN_BASE = '/plugin/hulibot-plugin-builtin/api';

const pluginFetch = (path: string, options: RequestInit = {}) => {
  const rawToken = localStorage.getItem(key.token);
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (rawToken) headers.Authorization = `Bearer ${JSON.parse(rawToken)}`;
  return fetch(`${RUN_BASE}${path}`, { ...options, headers });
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

const MorePage = () => {
  const [view, setView] = useState<'home' | 'qzone' | 'sign' | 'likemeback' | 'tool'>('home');
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [signRunning, setSignRunning] = useState(false);
  const [signResult, setSignResult] = useState('');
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
    fetchImages().then(setImages);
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

  useEffect(() => {
    if (view === 'sign') {
      fetchLevel();
      fetchSignCards();
      fetchBigVipTasks();
    }
    if (view === 'likemeback') fetchTodayVoters();
  }, [view]);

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
      const errs = [d.browseError, d.claimError, d.benefitError].filter(Boolean);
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
            调用 ti.qq.com 的每日任务接口，完成日签卡、晚安卡、收集卡，为 QQ 等级加速。每天到设定时间执行一次，开关与时间对所有实例生效。
          </p>
        </CardHeader>
        <CardBody className='flex flex-col gap-4'>
          <SwitchCard
            label='启用自动打卡'
            description='开启后每天到设定时间自动打一次卡，切换后立即生效'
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
                    {bigVipTasks.map((t) => (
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
      )}
    </div>
  );
};

export default MorePage;
