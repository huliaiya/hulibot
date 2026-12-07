import {
  LuActivity,
  LuFileText,
  LuFolderOpen,
  LuInfo,
  LuLayoutDashboard,
  LuSettings,
  LuSignal,
  LuTerminal,
  LuZap,
  LuPackage,
  LuStore,
  LuPuzzle,
  LuUsers,
  LuSparkles,
  LuBox,
} from 'react-icons/lu';

const RedPacketIcon = ({ className }: { className?: string; }) => (
  <svg
    className={className}
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='2'
    strokeLinecap='round'
    strokeLinejoin='round'
  >
    <rect x='4' y='3' width='16' height='18' rx='3' />
    <path d='M4 8c2.5 1.5 5 2.2 8 2.2s5.5-.7 8-2.2' />
    <circle cx='12' cy='14' r='2.2' />
  </svg>
);

export type SiteConfig = typeof siteConfig;
export interface MenuItem {
  label: string;
  icon?: React.ReactNode;
  autoOpen?: boolean;
  href?: string;
  items?: MenuItem[];
  customIcon?: string;
}

export const siteConfig = {
  name: 'hulibot',
  description: 'hulibot WebUI.',
  navItems: [
    {
      label: '基础信息',
      icon: <LuLayoutDashboard className='w-5 h-5' />,
      href: '/',
    },
    {
      label: '网络配置',
      icon: <LuSignal className='w-5 h-5' />,
      href: '/network',
    },
    {
      label: 'huli日志',
      icon: <LuFileText className='w-5 h-5' />,
      href: '/logs',
    },
    {
      label: '接口调试',
      icon: <LuActivity className='w-5 h-5' />,
      href: '/debug/http',
    },
    {
      label: '实时调试',
      icon: <LuZap className='w-5 h-5' />,
      href: '/debug/ws',
    },
    {
      label: '文件管理',
      icon: <LuFolderOpen className='w-5 h-5' />,
      href: '/file_manager',
    },
    {
      label: '插件商店',
      icon: <LuStore className='w-5 h-5' />,
      href: '/plugin_store',
    },
    {
      label: '插件管理',
      icon: <LuPackage className='w-5 h-5' />,
      href: '/plugins',
    },
    {
      label: '扩展页面',
      icon: <LuPuzzle className='w-5 h-5' />,
      href: '/extension',
    },
    {
      label: '红包设置',
      icon: <RedPacketIcon className='w-5 h-5' />,
      href: '/red_packet',
    },
    {
      label: '更多功能',
      icon: <LuSparkles className='w-5 h-5' />,
      href: '/more',
    },
    {
      label: '机器人实例',
      icon: <LuUsers className='w-5 h-5' />,
      href: '/instances',
    },
    {
      label: '系统终端',
      icon: <LuTerminal className='w-5 h-5' />,
      href: '/terminal',
    },
    {
      label: '内置工具',
      icon: <LuBox className='w-5 h-5' />,
      href: '/tools',
    },
    {
      label: '系统配置',
      icon: <LuSettings className='w-5 h-5' />,
      href: '/config',
    },
    {
      label: '关于我们',
      icon: <LuInfo className='w-5 h-5' />,
      href: '/about',
    },
  ] as MenuItem[],
  links: {
    github: 'https://github.com/huliaiya/hulibot',
    docs: 'https://github.com/huliaiya/hulibot',
  },
};
