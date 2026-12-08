import { Button } from '@heroui/button';
import { Card, CardBody, CardHeader } from '@heroui/card';
import { Chip } from '@heroui/chip';
import { Input } from '@heroui/input';
import { Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, useDisclosure } from '@heroui/modal';
import { Switch } from '@heroui/switch';
import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';

import PageLoading from '@/components/page_loading';

import WebUIManager from '@/controllers/webui_manager';

interface InstanceItem {
  name: string;
  workdir: string;
  port: number;
  token: string;
  autoLoginAccount: string;
  running: boolean;
  current: boolean;
  isLogin: boolean;
  loginUin: string;
  nickname: string;
  autoStart?: boolean;
}

/** 实例头像：未登录也能用实例绑定账号取 QQ 官方头像，文字作底图 */
function InstanceAvatar ({ item }: { item: InstanceItem }) {
  const [failed, setFailed] = useState(false);
  // 未登录时用实例绑定的账号，也能取到 QQ 官方头像
  const uin = (item.isLogin ? item.loginUin : '') || item.autoLoginAccount;
  const src = uin ? `https://q1.qlogo.cn/g?b=qq&nk=${uin}&s=100` : '';

  // 换了账号或重新登录后要重试一次，
  // 否则一次加载失败会让这个头像永远停在文字占位。
  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <div
      className={clsx(
        'relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-full text-sm font-semibold',
        item.isLogin
          ? 'bg-gradient-to-br from-primary-100 to-primary-200 text-primary-700 dark:from-primary-900/50 dark:to-primary-800/40 dark:text-primary-200'
          : 'bg-default-200/70 text-default-500 dark:bg-default-100/10'
      )}
    >
      {avatarText(item)}
      {src && !failed && (
        <img
          src={src}
          alt={item.nickname || uin}
          onError={() => setFailed(true)}
          className='absolute inset-0 h-full w-full object-cover'
        />
      )}
    </div>
  );
}

/** 头像回退用的占位文字 */
function avatarText (item: InstanceItem) {
  if (item.isLogin) {
    const raw = item.nickname || item.loginUin;
    if (raw) return Array.from(raw)[0]?.toUpperCase() || '?';
  }
  // 未登录时用实例名末尾那段，例如 hulibot-b -> B，hulibot -> 主
  const short = item.name.replace(/^hulibot-?/, '');
  return short ? Array.from(short)[0].toUpperCase() : '主';
}

const InstancesPage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [instances, setInstances] = useState<InstanceItem[]>([]);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAccount, setNewAccount] = useState('');
  // 刚创建、还没起来的实例名，用来显示“启动中”并加快轮询
  const [starting, setStarting] = useState<string[]>([]);
  const [acting, setActing] = useState<Record<string, 'start' | 'stop' | undefined>>({});
  const createModal = useDisclosure();

  // 上一次请求没回来就不发新请求，避免慢响应堆积造成页面卡顿
  const loadingRef = useRef(false);

  const load = async (silent = false) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      if (!silent) setLoading(true);
      const data = await WebUIManager.getInstances();
      const list = (data && data.instances) || [];
      setInstances(list);
      // 已经跑起来的从“启动中”移除；还没跑起来的保留标记，
      // 这样轮询周期稳定在 2 秒，启动状态不会中途退回 10 秒。
      setStarting(prev => prev.filter(name => {
        const item = list.find(x => x.name === name);
        return item ? !item.running : false;
      }));
    } catch (e) {
      toast.error(`获取实例列表失败: ${(e as Error).message}`);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // 有实例在启动时用 2 秒轮询，平时 10 秒；页面隐藏时跳过，
  // 免得手机锁屏后还在持续请求。轮询用静默模式，避免整页闪烁。
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.hidden) return;
      load(true);
    }, starting.length ? 2000 : 10000);
    return () => clearInterval(timer);
  }, [starting.length]);

  // 登录在当前 WebUI 内完成，通过后端代理转发到目标实例，不跳端口。
  // 当前实例直接走本地接口，因为没有必要代理，后端也不允许代理自身。
  const loginInstance = (item: InstanceItem) => {
    if (item.current) {
      navigate('/qq_login');
      return;
    }
    navigate(`/qq_login?instance=${encodeURIComponent(item.name)}`);
  };

  const createInstance = () => {
    if (creating) return;
    const name = newName.trim();
    if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) {
      toast.error('实例名只能用小写字母、数字和连字符');
      return;
    }
    const dirName = name.startsWith('hulibot-') ? name : `hulibot-${name}`;
    const account = newAccount.trim();
    // 先关闭弹窗并在列表里占位，创建请求在后台完成，避免弹窗一直卡在“启动中”
    setCreating(true);
    createModal.onClose();
    setNewName('');
    setNewAccount('');
    setStarting(prev => [...prev.filter(n => n !== dirName), dirName]);
    toast.success(`实例 ${name} 已提交，正在后台启动`);
    WebUIManager.createInstance(name, account)
      .then(created => {
        if (created && created.started === false) {
          setStarting(prev => prev.filter(n => n !== dirName));
          toast.error(`实例 ${dirName} 已创建，但启动超时，请稍后重试`);
          return;
        }
        // 创建期间轮询可能先把占位清掉，成功后再补回来，直到列表确认 running
        setStarting(prev => (prev.includes(dirName) ? prev : [...prev, dirName]));
        // 启动失败也不能一直按 2 秒轮询，3 分钟后自动放弃
        setTimeout(() => {
          setStarting(prev => prev.filter(n => n !== dirName));
        }, 180000);
      })
      .catch((e: Error) => {
        setStarting(prev => prev.filter(n => n !== dirName));
        toast.error(`创建失败: ${e.message}`);
      })
      .finally(() => {
        setCreating(false);
        load(true);
      });
  };

  const startInstance = async (item: InstanceItem) => {
    if (acting[item.name]) return;
    setActing(prev => ({ ...prev, [item.name]: 'start' }));
    setStarting(prev => [...prev.filter(n => n !== item.name), item.name]);
    try {
      const started = await WebUIManager.startInstance(item.name);
      if (started && started.running === false) {
        setStarting(prev => prev.filter(n => n !== item.name));
        toast.error(`实例 ${item.name} 启动超时，请稍后重试`);
        load(true);
        return;
      }
      // 启动接口成功后再兜底，避免进程起来后又退出时一直显示“启动中”
      setTimeout(() => {
        setStarting(prev => prev.filter(n => n !== item.name));
      }, 180000);
      toast.success(`实例 ${item.name} 已启动`);
      load(true);
    } catch (e) {
      setStarting(prev => prev.filter(n => n !== item.name));
      toast.error(`启动失败: ${(e as Error).message}`);
      load(true);
    } finally {
      setActing(prev => ({ ...prev, [item.name]: undefined }));
    }
  };

  const stopInstance = async (item: InstanceItem) => {
    if (acting[item.name]) return;
    if (!window.confirm(`确定停止实例 ${item.name}？停止后该实例的 QQ 会下线，目录与配置会保留。`)) {
      return;
    }
    setActing(prev => ({ ...prev, [item.name]: 'stop' }));
    try {
      const result = await WebUIManager.stopInstance(item.name);
      setStarting(prev => prev.filter(n => n !== item.name));
      if (result && result.stopped === false) {
        toast.error(`实例 ${item.name} 未能完全停止，请稍后再试`);
      } else {
        toast.success(`实例 ${item.name} 已停止`);
      }
      load(true);
    } catch (e) {
      toast.error(`停止失败: ${(e as Error).message}`);
    } finally {
      setActing(prev => ({ ...prev, [item.name]: undefined }));
    }
  };

  const toggleAutoStart = async (item: InstanceItem, next: boolean) => {
    setInstances(prev => prev.map(x => (x.name === item.name ? { ...x, autoStart: next } : x)));
    try {
      await WebUIManager.setInstanceAutoStart(item.name, next);
      toast.success(next ? '已开启自动启动，面板重启后会自动拉起' : '已关闭自动启动');
    } catch (e) {
      setInstances(prev => prev.map(x => (x.name === item.name ? { ...x, autoStart: !next } : x)));
      toast.error(`设置失败: ${(e as Error).message}`);
    }
  };

  const removeInstance = async (item: InstanceItem) => {
    const tip = item.current
      ? `确定移除实例 ${item.name}？这是当前正在使用的实例，移除后页面会断开，需要重新启动进程才能恢复。目录会移到 /tmp/hulibot-removed/。`
      : `确定停止并移除实例 ${item.name}？目录会移到 /tmp/hulibot-removed/，可手动恢复。`;
    if (!window.confirm(tip)) {
      return;
    }
    try {
      await WebUIManager.removeInstance(item.name);
      if (item.current) {
        toast.success(`实例 ${item.name} 已移除，服务已停止`);
        return;
      }
      toast.success(`实例 ${item.name} 已移除`);
      load(true);
    } catch (e) {
      toast.error(`移除失败: ${(e as Error).message}`);
    }
  };

  const handleCreateOpen = () => createModal.onOpen();
  const handleCreateClose = () => createModal.onClose();
  const handleRemoveInstance = (item: InstanceItem) => removeInstance(item);

  if (loading) return <PageLoading />;

  return (
    <div className='flex flex-col gap-4 p-2 pt-6 md:p-4 md:pt-6'>
      <Card className='backdrop-blur-sm border border-white/40 dark:border-white/10 shadow-sm'>
        <CardHeader className='flex flex-row items-center justify-between gap-3 pb-2'>
          <p className='text-xs leading-relaxed text-default-500'>
            所有实例都加载内置插件并共用同一份设置，各自运行自己账号的功能。新建实例会自动启动，重启面板后自动拉起已开启自动启动的实例。
          </p>
          <Button
            size='sm'
            color='primary'
            variant='flat'
            className='shrink-0'
            onPress={handleCreateOpen}
          >
            新增实例
          </Button>
        </CardHeader>
        <CardBody className='gap-3'>
          {instances.length === 0 && (
            <p className='text-sm text-default-500'>未发现实例</p>
          )}
          {instances.map((item) => {
            const isStarting = !item.running && starting.includes(item.name);
            return (
              <div
                key={item.name}
                className={clsx(
                  'group relative overflow-hidden rounded-2xl border p-3.5 transition-all duration-200',
                  'border-default-200/70 dark:border-default-100/10',
                  'bg-gradient-to-br from-default-50/80 to-default-100/40',
                  'dark:from-default-100/10 dark:to-default-100/5',
                  'hover:shadow-md hover:border-primary-200/60 dark:hover:border-primary-800/40'
                )}
              >
                <div className='flex items-start gap-3'>
                  <div className='relative shrink-0'>
                    <InstanceAvatar item={item} />
                    <span
                      className={clsx(
                        'absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-content1',
                        item.running ? 'bg-success-500' : isStarting ? 'animate-pulse bg-warning-500' : 'bg-default-400'
                      )}
                      title={item.running ? '运行中' : isStarting ? '启动中' : '未运行'}
                    />
                  </div>

                  <div className='flex min-w-0 flex-1 flex-col gap-1'>
                    <div className='flex flex-wrap items-center gap-1.5'>
                      <span className='text-[15px] font-semibold leading-tight'>{item.name}</span>
                      <Chip
                        size='sm'
                        color={item.isLogin ? 'success' : 'warning'}
                        variant='flat'
                        className='h-[18px] px-1 text-[11px]'
                      >
                        {item.isLogin
                          ? `${item.nickname || item.loginUin || '已登录'}`
                          : '未登录'}
                      </Chip>
                    </div>

                    <div className='flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-default-500'>
                      <span
                        className={clsx(
                          'inline-flex items-center gap-1',
                          item.running
                            ? 'text-success-600 dark:text-success-400'
                            : isStarting
                              ? 'text-warning-600 dark:text-warning-400'
                              : 'text-default-400'
                        )}
                      >
                        <span
                          className={clsx(
                            'h-1.5 w-1.5 rounded-full',
                            item.running ? 'bg-success-500' : isStarting ? 'animate-pulse bg-warning-500' : 'bg-default-400'
                          )}
                        />
                        {item.running ? '运行中' : isStarting ? '启动中' : '未运行'}
                      </span>
                      <span className='text-default-300'>·</span>
                      <span>端口 {item.port}</span>
                      <span className='text-default-300'>·</span>
                      <span>账号 {item.autoLoginAccount || '未设置'}</span>
                    </div>

                    <p className='truncate text-[11px] leading-tight text-default-400'>
                      {item.workdir}
                    </p>

                    <div className='mt-1 flex items-center gap-2'>
                      <Switch
                        size='sm'
                        isSelected={item.autoStart !== false}
                        onValueChange={(v) => toggleAutoStart(item, v)}
                      >
                        <span className='text-[11px] text-default-500'>自动启动</span>
                      </Switch>
                      <span className='text-[11px] text-default-400'>面板重启后自动拉起</span>
                    </div>
                  </div>

                  <div className='flex shrink-0 items-center gap-1'>
                    {item.running
                      ? (
                        <Button
                          size='sm'
                          color='default'
                          variant='flat'
                          className='h-7 min-w-0 px-3 text-xs'
                          isLoading={acting[item.name] === 'stop'}
                          onPress={() => stopInstance(item)}
                        >
                          停止
                        </Button>
                      )
                      : (
                        <Button
                          size='sm'
                          color='success'
                          variant='flat'
                          className='h-7 min-w-0 px-3 text-xs'
                          isLoading={isStarting || acting[item.name] === 'start'}
                          isDisabled={isStarting}
                          onPress={() => startInstance(item)}
                        >
                          启动
                        </Button>
                      )}
                    {!item.isLogin && (
                      <Button
                        size='sm'
                        color='warning'
                        variant='flat'
                        className='h-7 min-w-0 px-3 text-xs'
                        isDisabled={!item.running}
                        onPress={() => loginInstance(item)}
                      >
                        登录
                      </Button>
                    )}
                    <Button
                      size='sm'
                      variant='light'
                      color='danger'
                      className='h-7 min-w-0 px-2 text-xs'
                      onPress={() => handleRemoveInstance(item)}
                    >
                      移除
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </CardBody>
      </Card>

      <Modal isOpen={createModal.isOpen} onClose={handleCreateClose}>
        <ModalContent>
          <ModalHeader>新增实例</ModalHeader>
          <ModalBody className='gap-4'>
            <Input
              label='实例名'
              placeholder='例如 c'
              description='只能用小写字母、数字和连字符，会创建 /opt/hulibot-<名称>'
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <Input
              label='绑定账号（可选）'
              placeholder='例如 123456789'
              description='填写后该实例只会登录这个 QQ 号，避免多个实例抢同一个号；新实例不加载插件'
              value={newAccount}
              onChange={(e) => setNewAccount(e.target.value.replace(/\D/g, ''))}
            />
          </ModalBody>
          <ModalFooter>
            <Button variant='light' onPress={handleCreateClose}>
              取消
            </Button>
            <Button color='primary' isLoading={creating} onPress={createInstance}>
              创建并启动
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
};

export default InstancesPage;
