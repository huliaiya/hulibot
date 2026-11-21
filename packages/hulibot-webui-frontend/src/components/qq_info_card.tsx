import { Button } from '@heroui/button';
import { Card, CardBody } from '@heroui/card';
import { Image } from '@heroui/image';
import { useLocalStorage } from '@uidotdev/usehooks';
import clsx from 'clsx';
import { BsTencentQq } from 'react-icons/bs';
import { useNavigate } from 'react-router-dom';

import key from '@/const/key';

import PageLoading from './page_loading';

export interface QQAccountItem {
  uin: string;
  nick: string;
  avatarUrl?: string;
  online?: boolean;
  instanceName?: string;
}

export interface QQInfoCardProps {
  accounts?: QQAccountItem[];
  error?: Error;
  loading?: boolean;
}

const QQInfoCard: React.FC<QQInfoCardProps> = ({ accounts = [], error, loading }) => {
  const [backgroundImage] = useLocalStorage<string>(key.backgroundImage, '');
  const hasBackground = !!backgroundImage;
  const navigate = useNavigate();
  const isEmpty = accounts.length === 0;

  return (
    <Card
      className={clsx(
        'relative backdrop-blur-sm border border-white/40 dark:border-white/10 overflow-hidden flex-shrink-0 shadow-sm',
        hasBackground ? 'bg-white/10 dark:bg-black/10' : 'bg-white/60 dark:bg-black/40'
      )}
      shadow='none'
      radius='lg'
    >
      <PageLoading loading={loading} />
      {error
        ? (
          <CardBody className='items-center gap-1 justify-center'>
            <div className='flex-1 text-content1-foreground'>Error</div>
            <div className='whitespace-nowrap text-nowrap flex-shrink-0'>
              {error.message}
            </div>
          </CardBody>
        )
        : isEmpty
          ? (
            <CardBody className='flex-row items-center gap-4 overflow-hidden relative p-4'>
              {!hasBackground && (
                <div className='absolute right-[-10px] bottom-[-10px] text-7xl text-default-400/10 rotate-12 pointer-events-none dark:hidden'>
                  <BsTencentQq />
                </div>
              )}
              <div className='relative flex-shrink-0 z-10'>
                <div className='w-14 aspect-square rounded-full bg-default-200/60 dark:bg-default-100/10 flex items-center justify-center ring-2 ring-white/50 dark:ring-white/10 text-default-400'>
                  <BsTencentQq size={28} />
                </div>
              </div>
              <div className='flex flex-col justify-center z-10 gap-1'>
                <div className={clsx(
                  'text-base font-semibold',
                  hasBackground ? 'text-white drop-shadow-sm' : 'text-default-700 dark:text-gray-200'
                )}
                >
                  暂无已登录账号
                </div>
                <Button size='sm' variant='flat' color='warning' radius='full' onPress={() => navigate('/instances')}>
                  去登录
                </Button>
              </div>
            </CardBody>
          )
          : (
            <CardBody className='flex-col gap-3 overflow-hidden relative p-4'>
              {!hasBackground && (
                <div className='absolute right-[-10px] bottom-[-10px] text-7xl text-default-400/10 rotate-12 pointer-events-none dark:hidden'>
                  <BsTencentQq />
                </div>
              )}
              {accounts.map((acc) => (
                <div key={`${acc.instanceName}-${acc.uin}`} className='flex items-center gap-4 relative z-10'>
                  <div className='relative flex-shrink-0'>
                    <Image
                      src={acc.avatarUrl ?? `https://q1.qlogo.cn/g?b=qq&nk=${acc.uin}&s=0`}
                      className='shadow-sm rounded-full w-14 aspect-square ring-2 ring-white/50 dark:ring-white/10'
                    />
                    <div
                      className={clsx(
                        'w-3.5 h-3.5 rounded-full absolute right-0.5 bottom-0.5 border-2 border-white dark:border-zinc-900 z-10',
                        acc.online ? 'bg-success-500' : 'bg-default-400'
                      )}
                    />
                  </div>
                  <div className='flex-col justify-center min-w-0'>
                    <div className={clsx(
                      'text-xl font-bold truncate mb-0.5',
                      hasBackground ? 'text-white drop-shadow-sm' : 'text-default-800 dark:text-gray-100'
                    )}
                    >
                      {acc.nick || acc.uin}
                    </div>
                    <div className={clsx(
                      'font-mono text-xs tracking-wider truncate',
                      hasBackground ? 'text-white/80' : 'text-default-500 opacity-80'
                    )}
                    >
                      {acc.uin}
                    </div>
                  </div>
                </div>
              ))}
            </CardBody>
          )}
    </Card>
  );
};

export default QQInfoCard;
