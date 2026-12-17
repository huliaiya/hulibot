import { Button } from '@heroui/button';
import { Card, CardBody, CardHeader } from '@heroui/card';
import { Chip } from '@heroui/chip';
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { LuCopy, LuExternalLink, LuRefreshCw, LuSquare, LuTerminal } from 'react-icons/lu';

import PageLoading from '@/components/page_loading';

import ToolsManager, { type AstrBotCredentials, type ToolJob, type ToolStatus } from '@/controllers/tools_manager';

const LOG_TAIL = 12000;

function statusChip (tool: ToolStatus) {
  if (tool.running) return <Chip color='success' size='sm' variant='flat'>运行中</Chip>;
  if (tool.installed) return <Chip color='warning' size='sm' variant='flat'>已安装</Chip>;
  return <Chip color='default' size='sm' variant='flat'>未安装</Chip>;
}

const ToolsPage = () => {
  const [loading, setLoading] = useState(true);
  const [tools, setTools] = useState<ToolStatus[]>([]);
  const [busy, setBusy] = useState<Record<string, string>>({});
  const [job, setJob] = useState<ToolJob | null>(null);
  const [credentials, setCredentials] = useState<AstrBotCredentials | null>(null);
  const [astrbotOpen, setAstrbotOpen] = useState(false);
  const [astrbotKey, setAstrbotKey] = useState(0);
  const logRef = useRef<HTMLPreElement | null>(null);

  const load = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const list = await ToolsManager.list();
      setTools(list);
      const astrbot = list.find(item => item.id === 'astrbot');
      if (astrbot?.installed) {
        ToolsManager.astrbotCredentials().then(setCredentials).catch(() => setCredentials(null));
      } else {
        setCredentials(null);
      }
    } catch (e) {
      if (!silent) toast.error(`获取工具状态失败: ${(e as Error).message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (!document.hidden) load(true);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!job || job.status !== 'running') return;
    const timer = setInterval(async () => {
      try {
        const next = await ToolsManager.job(job.id);
        setJob(next);
        if (next.status !== 'running') {
          clearInterval(timer);
          toast[next.status === 'success' ? 'success' : 'error'](
            next.status === 'success' ? `${next.tool} 安装完成` : `${next.tool} 安装失败: ${next.error || ''}`
          );
          load(true);
        }
      } catch (e) {
        clearInterval(timer);
        toast.error((e as Error).message);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [job?.id, job?.status]);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [job?.log]);

  const install = async (tool: ToolStatus) => {
    setBusy(prev => ({ ...prev, [tool.id]: 'install' }));
    try {
      const { jobId } = await ToolsManager.install(tool.id);
      const created = await ToolsManager.job(jobId);
      setJob(created);
      toast.success('安装任务已启动，可在下方查看进度');
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(prev => ({ ...prev, [tool.id]: '' }));
    }
  };

  const start = async (tool: ToolStatus) => {
    setBusy(prev => ({ ...prev, [tool.id]: 'start' }));
    try {
      const result = await ToolsManager.start(tool.id);
      toast.success(result.message);
      setTimeout(() => load(true), 1200);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(prev => ({ ...prev, [tool.id]: '' }));
    }
  };

  const stop = async (tool: ToolStatus) => {
    setBusy(prev => ({ ...prev, [tool.id]: 'stop' }));
    try {
      const result = await ToolsManager.stop(tool.id);
      toast.success(result.message);
      setTimeout(() => load(true), 800);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(prev => ({ ...prev, [tool.id]: '' }));
    }
  };

  const uninstall = async (tool: ToolStatus) => {
    if (!window.confirm(`确定卸载 ${tool.name}？\n\n将停止运行中的进程并删除该框架的程序与数据，此操作无法恢复。`)) {
      return;
    }
    setBusy(prev => ({ ...prev, [tool.id]: 'uninstall' }));
    try {
      const result = await ToolsManager.uninstall(tool.id);
      toast.success(result.message);
      setTimeout(() => load(true), 500);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(prev => ({ ...prev, [tool.id]: '' }));
    }
  };

  const openAstrBot = async () => {
    try {
      const result = await ToolsManager.openAstrBot();
      // AstrBot 前端已被代理改写到 astrbot_token，两个面板共用 origin 也不会互相覆盖。
      localStorage.setItem('astrbot_token', result.token);
      localStorage.setItem('user', result.username);
      localStorage.removeItem('change_pwd_hint');
      localStorage.removeItem('md5_pwd_hint');
      localStorage.removeItem('password_upgrade_required');
      setAstrbotKey(prev => prev + 1);
      setAstrbotOpen(true);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const copy = (text: string) => {
    navigator.clipboard.writeText(text).then(() => toast.success('已复制')).catch(() => toast.error('复制失败'));
  };

  if (loading) return <PageLoading />;

  if (astrbotOpen) {
    return (
      <div className='flex h-[calc(100vh-5rem)] flex-col gap-2 p-2 md:p-4'>
        <div className='flex flex-wrap items-center gap-2'>
          <Chip color='primary' variant='flat'>AstrBot</Chip>
          {credentials && (
            <span className='text-xs text-default-500'>
              {credentials.username} / {credentials.password}
            </span>
          )}
          <Button size='sm' variant='flat' startContent={<LuCopy size={14} />} onPress={() => credentials && copy(credentials.password)}>
            复制密码
          </Button>
          <Button size='sm' variant='flat' startContent={<LuRefreshCw size={14} />} onPress={openAstrBot}>
            重新登录
          </Button>
          <Button className='ml-auto' size='sm' color='danger' variant='flat' startContent={<LuSquare size={14} />} onPress={() => setAstrbotOpen(false)}>
            关闭
          </Button>
        </div>
        <iframe
          key={`${credentials?.username || 'astrbot'}-${astrbotKey}`}
          title='AstrBot'
          src='/astrbot/'
          className='min-h-0 flex-1 rounded-xl border border-white/20 bg-white'
        />
      </div>
    );
  }

  return (
    <div className='flex flex-col gap-4 p-4'>
      <div className='flex flex-wrap items-center gap-3'>
        <div className='flex-1'>
          <h2 className='text-xl font-semibold'>内置工具</h2>
          <p className='mt-1 text-sm text-default-500'>一键安装、启动并管理常用机器人面板，无需进入终端手动配置。</p>
        </div>
        <Button size='sm' variant='flat' startContent={<LuRefreshCw size={14} />} onPress={() => load()}>
          刷新
        </Button>
      </div>

      <div className='grid gap-4 md:grid-cols-2'>
        {tools.map(tool => (
          <Card key={tool.id}>
            <CardHeader className='flex flex-wrap items-center gap-2'>
              <div className='flex items-center gap-2'>
                <LuTerminal className='h-5 w-5 text-primary' />
                <span className='text-base font-semibold'>{tool.name}</span>
              </div>
              {statusChip(tool)}
              <span className='ml-auto text-xs text-default-400'>端口 {tool.port}</span>
            </CardHeader>
            <CardBody className='gap-3'>
              <p className='text-sm text-default-500'>{tool.description}</p>
              <div className='flex flex-wrap gap-2'>
                {!tool.installed && (
                  <Button
                    color='primary'
                    size='sm'
                    isLoading={busy[tool.id] === 'install'}
                    onPress={() => install(tool)}
                  >
                    安装
                  </Button>
                )}
                {tool.installed && !tool.running && (
                  <Button
                    color='success'
                    size='sm'
                    isLoading={busy[tool.id] === 'start'}
                    onPress={() => start(tool)}
                  >
                    启动
                  </Button>
                )}
                {tool.installed && tool.running && (
                  <Button
                    color='danger'
                    variant='flat'
                    size='sm'
                    isLoading={busy[tool.id] === 'stop'}
                    onPress={() => stop(tool)}
                  >
                    停止
                  </Button>
                )}
                {tool.installed && (
                  <Button
                    color='danger'
                    variant='bordered'
                    size='sm'
                    isLoading={busy[tool.id] === 'uninstall'}
                    onPress={() => uninstall(tool)}
                  >
                    卸载
                  </Button>
                )}
                {tool.id === 'astrbot' && tool.running && (
                  <Button
                    color='primary'
                    variant='flat'
                    size='sm'
                    startContent={<LuExternalLink size={14} />}
                    onPress={openAstrBot}
                  >
                    打开 AstrBot
                  </Button>
                )}
              </div>
              {tool.id === 'astrbot' && credentials && (
                <div className='rounded-lg bg-default-100/60 p-3 text-xs text-default-600 dark:bg-default-100/10'>
                  <div className='flex items-center justify-between gap-2'>
                    <span>账号：{credentials.username}</span>
                    <Button size='sm' variant='light' isIconOnly onPress={() => copy(credentials.username)}>
                      <LuCopy size={13} />
                    </Button>
                  </div>
                  <div className='mt-1 flex items-center justify-between gap-2'>
                    <span className='break-all'>密码：{credentials.password}</span>
                    <Button size='sm' variant='light' isIconOnly onPress={() => copy(credentials.password)}>
                      <LuCopy size={13} />
                    </Button>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        ))}
      </div>

      {job && (
        <Card>
          <CardHeader className='flex items-center gap-2'>
            <span className='font-semibold'>{job.tool} {job.action === 'install' ? '安装日志' : job.action}</span>
            <Chip
              size='sm'
              variant='flat'
              color={job.status === 'success' ? 'success' : job.status === 'failed' ? 'danger' : 'primary'}
            >
              {job.status === 'running' ? '进行中' : job.status === 'success' ? '完成' : '失败'}
            </Chip>
            <Button className='ml-auto' size='sm' variant='light' onPress={() => setJob(null)}>收起</Button>
          </CardHeader>
          <CardBody>
            <pre ref={logRef} className='max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-black/90 p-3 text-xs text-green-300'>
              {(job.log || '等待输出…').slice(-LOG_TAIL)}
            </pre>
          </CardBody>
        </Card>
      )}
    </div>
  );
};

export default ToolsPage;
