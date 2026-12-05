import { Button } from '@heroui/button';
import { Input } from '@heroui/input';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import toast from 'react-hot-toast';

import SaveButtons from '@/components/button/save_buttons';
import PageLoading from '@/components/page_loading';
import SwitchCard from '@/components/switch_card';

import QQManager from '@/controllers/qq_manager';
import WebUIManager from '@/controllers/webui_manager';

interface CoreFormData {
  fileLog: boolean;
  consoleLog: boolean;
  autoTimeSync: boolean;
  errorLog: boolean;
  errorLogRetentionDays: number;
}

interface ErrorLogInfo {
  files: Array<{ name: string; size: number; mtimeMs: number; }>;
  totalSize: number;
}

const inputClassNames = {
  inputWrapper:
    'bg-default-100/50 dark:bg-white/5 backdrop-blur-md border border-transparent hover:bg-default-200/50 dark:hover:bg-white/10 transition-all shadow-sm data-[hover=true]:border-default-300',
  input: 'bg-transparent text-gray-800 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500',
};

const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
};

const CoreConfigCard = () => {
  const [loading, setLoading] = useState(true);
  const [errorLogInfo, setErrorLogInfo] = useState<ErrorLogInfo | null>(null);
  const [exporting, setExporting] = useState(false);
  const [clearing, setClearing] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
    setValue,
  } = useForm<CoreFormData>();

  const loadErrorLogInfo = async () => {
    try {
      setErrorLogInfo(await WebUIManager.getErrorLogInfo());
    } catch {
      setErrorLogInfo(null);
    }
  };

  const loadConfig = async (showTip = false) => {
    try {
      setLoading(true);
      const config = await QQManager.getHulibotUinConfig();
      setValue('fileLog', config.fileLog ?? false);
      setValue('consoleLog', config.consoleLog ?? true);
      setValue('autoTimeSync', config.autoTimeSync ?? true);
      setValue('errorLog', config.errorLog ?? true);
      setValue('errorLogRetentionDays', config.errorLogRetentionDays ?? 7);
      await loadErrorLogInfo();
      if (showTip) toast.success('刷新成功');
    } catch (error) {
      const msg = (error as Error).message;
      // 未登录时接口可能不可用，配置页仍应能打开，只是保留默认值
      if (showTip) toast.error(`获取配置失败: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = handleSubmit(async (data) => {
    try {
      await QQManager.setHulibotUinConfig(data);
      toast.success('保存成功，重启后生效');
    } catch (error) {
      const msg = (error as Error).message;
      toast.error(`保存失败: ${msg}`);
    }
  });

  const onReset = () => {
    loadConfig();
  };

  const onRefresh = async () => {
    await loadConfig(true);
  };

  const onExport = async () => {
    try {
      setExporting(true);
      const blob = await WebUIManager.exportErrorLogs();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const now = new Date();
      const stamp = now.toISOString().replace(/[:.]/g, '-');
      link.href = url;
      link.download = `hulibot-error-logs-${stamp}.log`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success('错误日志已导出');
    } catch (error) {
      const msg = (error as Error).message;
      toast.error(`导出失败: ${msg}`);
    } finally {
      setExporting(false);
    }
  };

  const onClear = async () => {
    if (!window.confirm('确定清空全部错误日志？该操作不可恢复。')) {
      return;
    }
    try {
      setClearing(true);
      const result = await WebUIManager.clearErrorLogs();
      await loadErrorLogInfo();
      toast.success(`已清空 ${result.deleted} 个错误日志文件`);
    } catch (error) {
      const msg = (error as Error).message;
      toast.error(`清空失败: ${msg}`);
    } finally {
      setClearing(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  if (loading) return <PageLoading loading />;

  return (
    <>
      <title>核心配置 - hulibot WebUI</title>
      <div className='flex flex-col gap-1 mb-2'>
        <h3 className='text-lg font-semibold text-default-700'>hulibot 核心配置</h3>
        <p className='text-sm text-default-500'>
          控制 hulibot 框架底层的核心行为设定，修改后需重启生效。
        </p>
      </div>
      <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3'>
        <Controller
          control={control}
          name='autoTimeSync'
          render={({ field }) => (
            <SwitchCard
              {...field}
              label='自动对时'
              description='自动校验并矫正系统时间偏差'
            />
          )}
        />
        <Controller
          control={control}
          name='fileLog'
          render={({ field }) => (
            <SwitchCard
              {...field}
              label='文件日志'
              description='是否将登录后日志写入到本地文件'
            />
          )}
        />
        <Controller
          control={control}
          name='consoleLog'
          render={({ field }) => (
            <SwitchCard
              {...field}
              label='控制台日志'
              description='是否在终端标准输出显示日志'
            />
          )}
        />
        <Controller
          control={control}
          name='errorLog'
          render={({ field }) => (
            <SwitchCard
              {...field}
              label='错误日志'
              description='自动记录 error/fatal 级别、异常关键字和未捕获异常到独立错误日志'
            />
          )}
        />
        <Controller
          control={control}
          name='errorLogRetentionDays'
          render={({ field }) => (
            <Input
              {...field}
              type='number'
              value={field.value?.toString() || ''}
              onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
              min={1}
              max={365}
              label='错误日志保留天数'
              description='范围 1-365 天，过期错误日志会自动清理'
              classNames={inputClassNames}
            />
          )}
        />
      </div>

      <div className='mt-4 rounded-2xl border border-default-200/60 bg-default-100/40 p-4 backdrop-blur-md'>
        <div className='flex flex-wrap items-start justify-between gap-3'>
          <div>
            <h4 className='text-medium font-semibold text-default-700'>错误日志文件</h4>
            <p className='mt-1 text-sm text-default-500'>
              {errorLogInfo
                ? `共 ${errorLogInfo.files.length} 个文件，占用 ${formatSize(errorLogInfo.totalSize)}`
                : '暂未读取到错误日志信息'}
            </p>
          </div>
          <div className='flex gap-2'>
            <Button
              size='sm'
              variant='flat'
              radius='full'
              isLoading={exporting}
              isDisabled={!errorLogInfo || errorLogInfo.files.length === 0}
              onPress={onExport}
            >
              导出
            </Button>
            <Button
              size='sm'
              color='danger'
              variant='flat'
              radius='full'
              isLoading={clearing}
              isDisabled={!errorLogInfo || errorLogInfo.files.length === 0}
              onPress={onClear}
            >
              清空
            </Button>
          </div>
        </div>
      </div>

      <SaveButtons
        onSubmit={onSubmit}
        reset={onReset}
        isSubmitting={isSubmitting}
        refresh={onRefresh}
      />
    </>
  );
};

export default CoreConfigCard;
