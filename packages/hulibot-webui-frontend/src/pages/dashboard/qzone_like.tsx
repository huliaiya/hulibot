import { Button } from '@heroui/button';
import { Card, CardBody, CardHeader } from '@heroui/card';
import { Input } from '@heroui/input';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';

import PageLoading from '@/components/page_loading';
import SwitchCard from '@/components/switch_card';

import { serverRequest } from '@/utils/request';

const API_BASE = '/Plugin/ext/hulibot-plugin-builtin';
const RUN_URL = '/plugin/hulibot-plugin-builtin/api/qzone/run';

interface QzoneConfig {
  qzoneLikeEnabled?: boolean;
  qzoneLikeIntervalMin?: number;
  [key: string]: unknown;
}

interface RunResult {
  total?: number;
  liked?: number;
  skipped?: number;
  failed?: number;
}

const QzoneLikePage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [config, setConfig] = useState<QzoneConfig | null>(null);
  const [loadError, setLoadError] = useState('');
  const [lastResult, setLastResult] = useState<RunResult | null>(null);

  const loadConfig = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const { data } = await serverRequest.get<{
        code: number;
        data: QzoneConfig;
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
  }, []);

  const update = <K extends keyof QzoneConfig>(key: K, value: QzoneConfig[K]) => {
    setConfig(prev => (prev ? { ...prev, [key]: value } : prev));
  };

  const save = async () => {
    if (!config) return;
    try {
      setSaving(true);
      const { data } = await serverRequest.post<{
        code: number;
        message?: string;
      }>(`${API_BASE}/config`, config);
      if (data.code !== 0) throw new Error(data.message || '保存失败');
      toast.success('保存成功，立即生效');
    } catch (e) {
      toast.error('保存失败: ' + (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const runOnce = async () => {
    try {
      setRunning(true);
      setLastResult(null);
      const resp = await fetch(RUN_URL, { method: 'GET' });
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

  if (loading) return <PageLoading loading />;
  if (!config) {
    return (
      <div className='p-2 md:p-4'>
        <Card className='w-full'>
          <CardBody className='flex flex-col items-start gap-3'>
            <p className='text-default-500'>{loadError || '无法读取配置。'}</p>
            <div className='flex gap-2'>
              <Button radius='full' variant='flat' onPress={loadConfig}>
                重新加载
              </Button>
              <Button radius='full' variant='light' onPress={() => navigate('/red_packet')}>
                返回红包设置
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>
    );
  }

  return (
    <div className='p-2 md:p-4 flex flex-col gap-4'>
      <title>空间秒赞 - hulibot WebUI</title>

      <Card className='w-full'>
        <CardHeader className='flex flex-col items-start gap-1'>
          <h3 className='text-lg font-semibold text-default-700'>QQ 空间秒赞</h3>
          <p className='text-sm text-default-500'>
            定时检查好友动态，给新发布的说说点赞。开关与间隔对所有实例生效，每个实例各自执行。
          </p>
        </CardHeader>
        <CardBody className='flex flex-col gap-4'>
          <SwitchCard
            label='启用空间秒赞'
            description='开启后按下方间隔自动检查并点赞'
            value={config.qzoneLikeEnabled === true}
            onValueChange={(v) => update('qzoneLikeEnabled', v)}
          />

          <Input
            type='number'
            label='检查间隔（分钟）'
            value={String(config.qzoneLikeIntervalMin ?? 10)}
            onValueChange={(v) => update('qzoneLikeIntervalMin', Number(v) || 10)}
            description='最短 1 分钟。建议 10 分钟以上，太频繁容易触发风控'
          />

          <div className='flex flex-wrap items-center gap-2'>
            <Button
              radius='full'
              variant='flat'
              isLoading={running}
              onPress={runOnce}
            >
              立即执行一次
            </Button>
            <Button
              color='primary'
              radius='full'
              className='font-medium shadow-md shadow-primary/20'
              isLoading={saving}
              onPress={save}
            >
              保存
            </Button>
            <Button radius='full' variant='light' onPress={() => navigate('/red_packet')}>
              返回红包设置
            </Button>
          </div>

          {lastResult && (
            <div className='rounded-xl bg-default-100/60 px-4 py-3 text-xs text-default-600 dark:bg-default-100/10'>
              本轮结果：共 {lastResult.total ?? 0} 条动态，点赞 {lastResult.liked ?? 0} 条，
              跳过 {lastResult.skipped ?? 0} 条，失败 {lastResult.failed ?? 0} 条
            </div>
          )}
        </CardBody>
      </Card>

      <Card className='w-full'>
        <CardHeader className='flex flex-col items-start gap-1'>
          <h3 className='text-sm font-semibold text-default-700'>规则说明</h3>
        </CardHeader>
        <CardBody className='flex flex-col gap-2 text-xs text-default-500'>
          <p>· 只给最近一小时内新发的说说点赞，刚开启时不会翻旧账。</p>
          <p>· 同一个说说只点一次，点赞记录按账号保存在本地。</p>
          <p>· 自己的说说会跳过；每条之间间隔 1.5 秒，避免请求过密。</p>
          <p>· 需要当前账号已登录；未登录时无法取到 QQ 空间凭证。</p>
        </CardBody>
      </Card>
    </div>
  );
};

export default QzoneLikePage;
