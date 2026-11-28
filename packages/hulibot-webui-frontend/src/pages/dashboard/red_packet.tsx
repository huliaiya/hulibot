import { Button } from '@heroui/button';
import { Card, CardBody, CardHeader } from '@heroui/card';
import { Input, Textarea } from '@heroui/input';
import { Select, SelectItem } from '@heroui/select';
import clsx from 'clsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';

import PageLoading from '@/components/page_loading';
import SwitchCard from '@/components/switch_card';

import { serverRequest } from '@/utils/request';

interface RedPacketConfig {
  grabEnabled: boolean;
  grabLucky: boolean;
  grabExclusive: boolean;
  grabPassword: boolean;
  grabVoice: boolean;
  grabOther: boolean;
  sendPassword: boolean;
  listMode: string;
  whitelist: string;
  blacklist: string;
  grabDelayMs: number;
  grabReply: boolean;
  grabReplyText: string;
  notifyEnabled?: boolean;
  notifyUins?: string;
  [key: string]: unknown;
}

const API_BASE = '/Plugin/ext/hulibot-plugin-builtin';

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

const TEXT_SAVE_DELAY = 600;

const RedPacketPage = () => {
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<RedPacketConfig | null>(null);
  const [loadError, setLoadError] = useState('');
  const [saveState, setSaveState] = useState<SaveState>('idle');

  const configRef = useRef<RedPacketConfig | null>(null);
  const pendingRef = useRef<RedPacketConfig | null>(null);
  const savingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadConfig = async () => {
    try {
      setLoading(true);
      setLoadError('');
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      pendingRef.current = null;
      const { data } = await serverRequest.get<{ code: number; data: RedPacketConfig; message?: string; }>(`${API_BASE}/config`);
      if (data.code !== 0) throw new Error(data.message || '获取配置失败');
      configRef.current = data.data;
      setConfig(data.data);
      setSaveState('idle');
    } catch (e) {
      // 未登录时插件上下文不存在，接口会返回 503。这是预期状态，不是错误，
      // 不用弹窗打扰用户，在页面内给出说明即可。
      const msg = (e as Error).message || '';
      setLoadError(
        /50[34]/.test(msg)
          ? '暂时无法读取红包设置，请确认内置插件已安装。'
          : `读取失败：${msg}`
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const flush = useCallback(async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      while (pendingRef.current) {
        const payload = pendingRef.current;
        pendingRef.current = null;
        setSaveState('saving');
        try {
          const { data } = await serverRequest.post<{ code: number; message?: string; }>(`${API_BASE}/config`, payload);
          if (data.code !== 0) throw new Error(data.message || '保存失败');
          setSaveState('saved');
        } catch (e) {
          setSaveState('error');
          toast.error('保存失败: ' + (e as Error).message);
        }
      }
    } finally {
      savingRef.current = false;
    }
  }, []);

  const schedule = (next: RedPacketConfig, debounce: boolean) => {
    pendingRef.current = next;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (debounce) {
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        flush();
      }, TEXT_SAVE_DELAY);
    } else {
      flush();
    }
  };

  const update = <K extends keyof RedPacketConfig>(
    key: K,
    value: RedPacketConfig[K],
    debounce = false
  ) => {
    if (!configRef.current) return;
    const next = { ...configRef.current, [key]: value };
    configRef.current = next;
    setConfig(next);
    schedule(next, debounce);
  };

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (pendingRef.current) flush();
  }, [flush]);

  const saveHint = saveState === 'saving'
    ? { text: '保存中…', color: 'text-primary' }
    : saveState === 'saved'
      ? { text: '已保存', color: 'text-success' }
      : saveState === 'error'
        ? { text: '保存失败，请修改后重试', color: 'text-danger' }
        : { text: '自动保存', color: 'text-default-400' };

  if (loading) return <PageLoading loading />;
  if (!config) {
    return (
      <div className='p-2 md:p-4'>
        <Card className='w-full'>
          <CardBody className='flex flex-col items-start gap-3'>
            <p className='text-default-500'>{loadError || '无法读取抢红包设置。'}</p>
            <Button radius='full' variant='flat' onPress={loadConfig}>
              重新加载
            </Button>
          </CardBody>
        </Card>
      </div>
    );
  }

  return (
    <div className='p-2 md:p-4 relative flex flex-col gap-4'>
      <title>红包设置 - hulibot WebUI</title>

      <Card className='w-full'>
        <CardHeader className='flex flex-col items-start gap-1'>
          <div className='flex w-full items-center justify-between gap-2'>
            <h3 className='text-lg font-semibold text-default-700'>抢红包总览</h3>
            <span className={clsx('text-xs shrink-0 transition-colors', saveHint.color)}>{saveHint.text}</span>
          </div>
          <p className='text-sm text-default-500'>修改后自动保存，立即生效，无需手动提交。</p>
        </CardHeader>
        <CardBody className='flex flex-col gap-3'>
          <SwitchCard
            label='启用抢红包'
            description='总开关，关闭后不再自动领取任何红包'
            value={config.grabEnabled}
            onValueChange={(v) => update('grabEnabled', v)}
          />
        </CardBody>
      </Card>

      <Card className='w-full'>
        <CardHeader className='flex flex-col items-start gap-1'>
          <h3 className='text-lg font-semibold text-default-700'>红包类型</h3>
          <p className='text-sm text-default-500'>可单独开关不同类型的红包，默认全部开启。</p>
        </CardHeader>
        <CardBody className='flex flex-col gap-3'>
          <SwitchCard
            label='拼手气红包'
            description='群里的拼手气红包（普通红包）'
            value={config.grabLucky}
            onValueChange={(v) => update('grabLucky', v)}
          />
          <SwitchCard
            label='专属红包'
            description='指定人可领的专属红包'
            value={config.grabExclusive}
            onValueChange={(v) => update('grabExclusive', v)}
          />
          <SwitchCard
            label='口令红包'
            description='需要输入口令领取的红包'
            value={config.grabPassword}
            onValueChange={(v) => update('grabPassword', v)}
          />
          <SwitchCard
            label='口令红包抢到后发口令'
            description='开启后，抢到口令红包时把口令文本发到会话里'
            value={config.sendPassword}
            onValueChange={(v) => update('sendPassword', v)}
          />
          <SwitchCard
            label='语音红包'
            description='语音口令红包，Linux 端通常无法领取'
            value={config.grabVoice}
            onValueChange={(v) => update('grabVoice', v)}
          />
          <SwitchCard
            label='其他类型红包'
            description='未识别类型的红包'
            value={config.grabOther}
            onValueChange={(v) => update('grabOther', v)}
          />
        </CardBody>
      </Card>

      <Card className='w-full'>
        <CardHeader className='flex flex-col items-start gap-1'>
          <h3 className='text-lg font-semibold text-default-700'>群名单</h3>
          <p className='text-sm text-default-500'>白名单/黑名单只对群聊生效，多个群号用逗号或空格分隔。</p>
        </CardHeader>
        <CardBody className='flex flex-col gap-4'>
          <Select
            label='群名单模式'
            selectedKeys={[config.listMode]}
            onSelectionChange={(keys) => {
              const v = Array.from(keys)[0];
              if (v) update('listMode', String(v));
            }}
            description='选择「仅白名单」或「仅黑名单」后，对应名单才会生效'
          >
            <SelectItem key='off'>不限制</SelectItem>
            <SelectItem key='whitelist'>仅白名单</SelectItem>
            <SelectItem key='blacklist'>仅黑名单</SelectItem>
          </Select>

          <Textarea
            label='白名单群号'
            placeholder='例如：123456789, 987654321'
            value={config.whitelist}
            onValueChange={(v) => update('whitelist', v, true)}
            description='仅白名单模式生效'
            minRows={2}
          />

          <Textarea
            label='黑名单群号'
            placeholder='例如：123456789, 987654321'
            value={config.blacklist}
            onValueChange={(v) => update('blacklist', v, true)}
            description='仅黑名单模式生效'
            minRows={2}
          />
        </CardBody>
      </Card>

      <Card className='w-full'>
        <CardHeader className='flex flex-col items-start gap-1'>
          <h3 className='text-lg font-semibold text-default-700'>延迟与回复</h3>
          <p className='text-sm text-default-500'>延迟会降低抢中率，红包可能被他人先领走。</p>
        </CardHeader>
        <CardBody className='flex flex-col gap-4'>
          <Input
            type='number'
            label='延迟抢（毫秒）'
            value={String(config.grabDelayMs ?? 0)}
            onValueChange={(v) => update('grabDelayMs', Number(v) || 0, true)}
            description='收到红包后等待指定时间再抢，0 为立即'
          />

          <SwitchCard
            label='抢到后回复'
            description='成功领取红包后自动发送一条消息'
            value={config.grabReply}
            onValueChange={(v) => update('grabReply', v)}
          />

          <Input
            label='抢到回复内容'
            value={config.grabReplyText}
            onValueChange={(v) => update('grabReplyText', v, true)}
            description='可用 {amount} 表示金额（元）'
          />
        </CardBody>
      </Card>

      <Card className='w-full'>
        <CardHeader className='flex flex-col items-start gap-1'>
          <h3 className='text-lg font-semibold text-default-700'>抢红包通知</h3>
          <p className='text-sm text-default-500'>
            抢到红包后，把结果私聊发给指定 QQ。内容包含群名、群号、发送者、金额、耗时和红包类型。
          </p>
        </CardHeader>
        <CardBody className='flex flex-col gap-4'>
          <SwitchCard
            label='启用抢红包通知'
            description='开启后，每次抢到红包都会通知下面的 QQ'
            value={config.notifyEnabled === true}
            onValueChange={(v) => update('notifyEnabled', v)}
          />

          <Textarea
            label='通知 QQ 号'
            placeholder='例如：123456789, 987654321'
            value={String(config.notifyUins ?? '')}
            onValueChange={(v) => update('notifyUins', v, true)}
            description='可填多个，用逗号或空格分隔'
            minRows={2}
          />
        </CardBody>
      </Card>

      <div className='flex items-center justify-center gap-2 mt-2'>
        <Button
          radius='full'
          variant='flat'
          className='font-medium bg-default-100 text-default-600 dark:bg-default-50/50'
          onPress={loadConfig}
        >
          重新加载
        </Button>
      </div>
    </div>
  );
};

export default RedPacketPage;
