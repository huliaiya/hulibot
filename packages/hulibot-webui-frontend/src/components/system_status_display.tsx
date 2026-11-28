import { Card, CardBody } from '@heroui/card';
import { Image } from '@heroui/image';
import { useLocalStorage } from '@uidotdev/usehooks';
import clsx from 'clsx';
import { BiSolidMemoryCard } from 'react-icons/bi';
import { GiCpu } from 'react-icons/gi';

import bkg from '@/assets/images/bg/hulibot-status.png';
import key from '@/const/key';

import UsagePie from './usage_pie';

export interface SystemStatusItemProps {
  title: string;
  value?: string | number;
  unit?: string;
  emphasis?: boolean;
  className?: string;
  hasBackground?: boolean;
}

const SystemStatusItem: React.FC<SystemStatusItemProps> = ({
  title,
  value = '-',
  unit,
  emphasis = false,
  className,
  hasBackground = false,
}) => {
  const text = String(value);
  return (
    <div
      className={clsx(
        'flex items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 min-w-0 transition-colors',
        hasBackground ? 'bg-white/5' : 'bg-default-100/60 dark:bg-default-100/5',
        className
      )}
    >
      <span className={clsx(
        'text-xs whitespace-nowrap shrink-0',
        hasBackground ? 'text-white/70' : 'text-default-500'
      )}
      >
        {title}
      </span>
      <span className='flex items-baseline gap-1 min-w-0 font-mono tabular-nums'>
        <span
          title={text}
          className={clsx(
            'truncate',
            emphasis ? 'text-sm font-semibold' : 'text-xs font-medium',
            hasBackground ? 'text-white' : 'text-default-900 dark:text-white'
          )}
        >
          {text}
        </span>
        {unit && text !== '-' && (
          <span className={clsx(
            'text-[10px] shrink-0',
            hasBackground ? 'text-white/60' : 'text-default-400'
          )}
          >
            {unit}
          </span>
        )}
      </span>
    </div>
  );
};

const Section: React.FC<{
  icon: React.ReactNode;
  title: string;
  extra?: React.ReactNode;
  hasBackground: boolean;
  children: React.ReactNode;
}> = ({ icon, title, extra, hasBackground, children }) => (
  <div
    className={clsx(
      'flex flex-col gap-1.5 rounded-xl border p-3',
      hasBackground
        ? 'border-white/10 bg-white/5'
        : 'border-default-200/70 bg-default-50/60 dark:border-white/10 dark:bg-white/5'
    )}
  >
    <div className='flex items-center justify-between gap-2 px-1 mb-0.5'>
      <div className='flex items-center gap-1.5 min-w-0'>
        <span className={clsx(
          'text-base shrink-0',
          hasBackground ? 'text-white/80' : 'text-primary-500'
        )}
        >
          {icon}
        </span>
        <span className={clsx(
          'text-xs font-semibold uppercase tracking-wider truncate',
          hasBackground ? 'text-white/80' : 'text-default-600 dark:text-default-300'
        )}
        >
          {title}
        </span>
      </div>
      {extra}
    </div>
    {children}
  </div>
);

const formatMB = (raw?: string | number) => {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return { value: '-', unit: '' };
  if (num < 1024) return { value: num.toFixed(0), unit: 'MB' };
  const gb = (num / 1024).toFixed(1).replace(/\.0$/, '');
  return { value: gb, unit: 'GB' };
};

export interface SystemStatusDisplayProps {
  data?: SystemStatus;
}

const SystemStatusDisplay: React.FC<SystemStatusDisplayProps> = ({ data }) => {
  const memoryTotal = Number(data?.memory.total) || 0;
  const memorySystem = Number(data?.memory.usage.system) || 0;
  const memoryQQ = Number(data?.memory.usage.qq) || 0;
  const memoryUsage = {
    system: memoryTotal > 0 ? Math.min((memorySystem / memoryTotal) * 100, 100) : 0,
    qq: memoryTotal > 0 ? Math.min((memoryQQ / memoryTotal) * 100, 100) : 0,
  };

  const [backgroundImage] = useLocalStorage<string>(key.backgroundImage, '');
  const hasBackground = !!backgroundImage;

  const total = formatMB(data?.memory.total);
  const used = formatMB(data?.memory.usage.system);
  const qqUsed = formatMB(data?.memory.usage.qq);

  return (
    <Card className={clsx(
      'backdrop-blur-sm border border-white/40 dark:border-white/10 shadow-sm col-span-1 lg:col-span-2 relative overflow-hidden',
      hasBackground ? 'bg-white/10 dark:bg-black/10' : 'bg-white/60 dark:bg-black/40'
    )}
    >
      <div className='absolute h-full right-0 top-0'>
        <Image
          src={bkg}
          alt='background'
          className='select-none pointer-events-none !opacity-30 w-full h-full'
          classNames={{
            wrapper: 'w-full h-full',
            img: 'object-contain w-full h-full',
          }}
        />
      </div>
      <CardBody className='z-10 gap-4 overflow-visible'>
        <div className='flex items-center justify-between gap-3'>
          <div className='flex items-center gap-2'>
            <span className='relative flex h-2 w-2'>
              <span className='absolute inline-flex h-full w-full animate-ping rounded-full bg-success-400 opacity-60' />
              <span className='relative inline-flex h-2 w-2 rounded-full bg-success-500' />
            </span>
            <h2 className={clsx(
              'text-base font-semibold',
              hasBackground ? 'text-white drop-shadow-sm' : 'text-default-700 dark:text-gray-200'
            )}
            >
              运行状态
            </h2>
          </div>
          <span className={clsx(
            'text-[11px]',
            hasBackground ? 'text-white/60' : 'text-default-400'
          )}
          >
            实时刷新
          </span>
        </div>

        <div className='flex flex-col gap-4 lg:flex-row lg:items-center'>
          <div className='grid flex-1 gap-3 sm:grid-cols-2'>
            <Section
              icon={<GiCpu />}
              title='CPU'
              hasBackground={hasBackground}
              extra={(
                <span className={clsx(
                  'text-[11px] font-mono tabular-nums shrink-0',
                  hasBackground ? 'text-white/70' : 'text-default-500'
                )}
                >
                  {data?.cpu.usage.system != null ? `${data.cpu.usage.system}%` : '-'}
                </span>
              )}
            >
              <SystemStatusItem
                title='型号'
                value={data?.cpu.model}
                emphasis
                hasBackground={hasBackground}
              />
              <div className='grid grid-cols-2 gap-1.5'>
                <SystemStatusItem title='内核数' value={data?.cpu.core} hasBackground={hasBackground} />
                <SystemStatusItem title='主频' value={data?.cpu.speed} unit='GHz' hasBackground={hasBackground} />
                <SystemStatusItem
                  title='使用率'
                  value={data?.cpu.usage.system}
                  unit='%'
                  hasBackground={hasBackground}
                />
                <SystemStatusItem
                  title='QQ主线程'
                  value={data?.cpu.usage.qq}
                  unit='%'
                  hasBackground={hasBackground}
                />
              </div>
            </Section>

            <Section
              icon={<BiSolidMemoryCard />}
              title='内存'
              hasBackground={hasBackground}
              extra={(
                <span className={clsx(
                  'text-[11px] font-mono tabular-nums shrink-0',
                  hasBackground ? 'text-white/70' : 'text-default-500'
                )}
                >
                  {data ? `${memoryUsage.system.toFixed(0)}%` : '-'}
                </span>
              )}
            >
              <SystemStatusItem
                title='总量'
                value={total.value}
                unit={total.unit}
                emphasis
                hasBackground={hasBackground}
              />
              <div className='grid grid-cols-2 gap-1.5'>
                <SystemStatusItem
                  title='使用量'
                  value={used.value}
                  unit={used.unit}
                  hasBackground={hasBackground}
                />
                <SystemStatusItem
                  title='QQ主线程'
                  value={qqUsed.value}
                  unit={qqUsed.unit}
                  hasBackground={hasBackground}
                />
              </div>
            </Section>
          </div>

          <div className='grid w-full grid-cols-2 gap-2 shrink-0 place-items-center lg:w-44 lg:grid-cols-1'>
            <UsagePie
              systemUsage={Number(data?.cpu.usage.system) || 0}
              processUsage={Number(data?.cpu.usage.qq) || 0}
              title='CPU占用'
              hasBackground={hasBackground}
            />
            <UsagePie
              systemUsage={memoryUsage.system}
              processUsage={memoryUsage.qq}
              title='内存占用'
              hasBackground={hasBackground}
            />
          </div>
        </div>
      </CardBody>
    </Card>
  );
};
export default SystemStatusDisplay;
