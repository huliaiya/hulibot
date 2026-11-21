import { Button } from '@heroui/button';
import { Card, CardBody, CardHeader } from '@heroui/card';
import { Chip } from '@heroui/chip';
import { Input } from '@heroui/input';
import { Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, useDisclosure } from '@heroui/modal';
import clsx from 'clsx';
import { useEffect, useState } from 'react';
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
  const createModal = useDisclosure();

  const load = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const data = await WebUIManager.getInstances();
      const list = data.instances || [];
      setInstances(list);
      // 已经跑起来的从“启动中”移除
      setStarting(prev => prev.filter(name => {
        const item = list.find(x => x.name === name);
        return item ? !item.running : false;
      }));
    } catch (e) {
      toast.error(`获取实例列表失败: ${(e as Error).message}`);
    } finally {
      setLoading(false);
    }
  };

  // 有实例在启动时用 2 秒轮询，平时 10 秒；页面隐藏时跳过，
  // 免得手机锁屏后还在持续请求。
  useEffect(() => {
    load();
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

  const createInstance = async () => {
    const name = newName.trim();
    if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) {
      toast.error('实例名只能用小写字母、数字和连字符');
      return;
    }
    setCreating(true);
    try {
      const created = await WebUIManager.createInstance(name, newAccount.trim());
      const dirName = created?.name || (name.startsWith('hulibot-') ? name : `hulibot-${name}`);
      setStarting(prev => [...prev.filter(n => n !== dirName), dirName]);
      // 启动失败也不能一直按 2 秒轮询，3 分钟后自动放弃
      setTimeout(() => {
        setStarting(prev => prev.filter(n => n !== dirName));
      }, 180000);
      toast.success(`实例 ${name} 已创建，正在启动`);
      createModal.onClose();
      setNewName('');
      setNewAccount('');
      load(true);
    } catch (e) {
      toast.error(`创建失败: ${(e as Error).message}`);
    } finally {
      setCreating(false);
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

  if (loading) return <PageLoading />;

  return (
    <div className='flex flex-col gap-4 p-2 pt-6 md:p-4 md:pt-6'>
      <Card className='backdrop-blur-sm border border-white/40 dark:border-white/10 shadow-sm'>
        <CardHeader className='flex flex-row items-center justify-between gap-3 pb-2'>
          <p className='text-xs leading-relaxed text-default-500'>
            所有实例共用同一份配置与插件，仅 QQ 登录数据按账号分开存储。
          </p>
          <Button
            size='sm'
            color='primary'
            variant='flat'
            className='shrink-0'
            onPress={createModal.onOpen}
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
                </div>

                <div className='flex shrink-0 items-center gap-1'>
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
                    onPress={() => removeInstance(item)}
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

      <Modal isOpen={createModal.isOpen} onClose={createModal.onClose}>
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
              description='填写后该实例只会登录这个 QQ 号，避免多个实例抢同一个号'
              value={newAccount}
              onChange={(e) => setNewAccount(e.target.value.replace(/\D/g, ''))}
            />
          </ModalBody>
          <ModalFooter>
            <Button variant='light' onPress={createModal.onClose}>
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
