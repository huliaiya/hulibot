import { Button } from '@heroui/button';
import { Input } from '@heroui/input';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import toast from 'react-hot-toast';

import SaveButtons from '@/components/button/save_buttons';
import PageLoading from '@/components/page_loading';
import SwitchCard from '@/components/switch_card';
import WebUIManager from '@/controllers/webui_manager';

const RECOMMENDED_HARDWARE: VirtualHardwareConfig = {
  enabled: true,
  cpuModel: 'Qualcomm Snapdragon 8 Gen 2',
  cpuCores: 8,
  cpuSpeedGHz: 3.19,
  cpuUsagePercent: 0,
  memoryTotalMB: 8192,
  memoryUsagePercent: 0,
  arch: 'Android 14 arm64-v8a',
};

const inputClassNames = {
  inputWrapper:
    'bg-default-100/50 dark:bg-white/5 backdrop-blur-md border border-transparent hover:bg-default-200/50 dark:hover:bg-white/10 transition-all shadow-sm data-[hover=true]:border-default-300',
  input: 'bg-transparent text-gray-800 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500',
};

const VirtualHardwareConfigCard = () => {
  const [loading, setLoading] = useState(true);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
    reset,
    setValue,
  } = useForm<VirtualHardwareConfig>({
    defaultValues: RECOMMENDED_HARDWARE,
  });

  const loadConfig = async (showTip = false) => {
    try {
      setLoading(true);
      const config = await WebUIManager.getWebUIConfig();
      const virtualHardware = config.virtualHardware ?? RECOMMENDED_HARDWARE;
      reset(virtualHardware);
      if (showTip) toast.success('刷新成功');
    } catch (error) {
      const msg = (error as Error).message;
      toast.error(`获取配置失败: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = handleSubmit(async (data) => {
    try {
      await WebUIManager.updateWebUIConfig({ virtualHardware: data });
      toast.success('保存成功，状态面板已实时生效');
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

  const applyRecommended = () => {
    setValue('cpuModel', RECOMMENDED_HARDWARE.cpuModel);
    setValue('cpuCores', RECOMMENDED_HARDWARE.cpuCores);
    setValue('cpuSpeedGHz', RECOMMENDED_HARDWARE.cpuSpeedGHz);
    setValue('cpuUsagePercent', RECOMMENDED_HARDWARE.cpuUsagePercent);
    setValue('memoryTotalMB', RECOMMENDED_HARDWARE.memoryTotalMB);
    setValue('memoryUsagePercent', RECOMMENDED_HARDWARE.memoryUsagePercent);
    setValue('arch', RECOMMENDED_HARDWARE.arch);
    toast.success('已填入推荐值，保存后生效');
  };

  useEffect(() => {
    loadConfig();
  }, []);

  if (loading) return <PageLoading loading />;

  return (
    <>
      <title>虚拟硬件配置 - hulibot WebUI</title>
      <div className='flex flex-col gap-1 mb-2'>
        <div className='flex items-center justify-between gap-3'>
          <h3 className='text-lg font-semibold text-default-700'>虚拟硬件配置</h3>
          <Button size='sm' variant='flat' radius='full' onPress={applyRecommended}>
            填入推荐值
          </Button>
        </div>
        <p className='text-sm text-default-500'>
          仅控制状态面板展示的 CPU、内存和架构信息，不会修改真实硬件或提升 QQ 稳定性。使用率填 0 表示显示实时值。
        </p>
      </div>

      <Controller
        control={control}
        name='enabled'
        render={({ field }) => (
          <SwitchCard
            {...field}
            label='启用虚拟硬件覆盖'
            description='开启后状态面板强制显示下方配置值；关闭时优先显示真实信息，读取不到时才使用虚拟值'
          />
        )}
      />

      <div className='grid grid-cols-1 md:grid-cols-2 gap-3 mt-2'>
        <Controller
          control={control}
          name='cpuModel'
          render={({ field }) => (
            <Input
              {...field}
              label='CPU 型号'
              placeholder='例如 Qualcomm Snapdragon 8 Gen 2'
              description='状态面板显示的 CPU 型号'
              classNames={inputClassNames}
            />
          )}
        />
        <Controller
          control={control}
          name='arch'
          render={({ field }) => (
            <Input
              {...field}
              label='系统架构'
              placeholder='例如 Android 14 arm64-v8a'
              description='状态面板显示的系统架构'
              classNames={inputClassNames}
            />
          )}
        />
        <Controller
          control={control}
          name='cpuCores'
          render={({ field }) => (
            <Input
              {...field}
              type='number'
              value={field.value?.toString() || ''}
              onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
              min={1}
              max={256}
              label='CPU 核心数'
              description='范围 1-256'
              classNames={inputClassNames}
            />
          )}
        />
        <Controller
          control={control}
          name='cpuSpeedGHz'
          render={({ field }) => (
            <Input
              {...field}
              type='number'
              step='0.01'
              value={field.value?.toString() || ''}
              onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
              min={0.1}
              max={20}
              label='CPU 主频 (GHz)'
              description='范围 0.1-20'
              classNames={inputClassNames}
            />
          )}
        />
        <Controller
          control={control}
          name='cpuUsagePercent'
          render={({ field }) => (
            <Input
              {...field}
              type='number'
              step='0.01'
              value={field.value?.toString() || ''}
              onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
              min={0}
              max={100}
              label='CPU 使用率 (%)'
              description='0 表示实时值，范围 0-100'
              classNames={inputClassNames}
            />
          )}
        />
        <Controller
          control={control}
          name='memoryTotalMB'
          render={({ field }) => (
            <Input
              {...field}
              type='number'
              value={field.value?.toString() || ''}
              onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
              min={128}
              max={1048576}
              label='内存总量 (MB)'
              description='范围 128-1048576'
              classNames={inputClassNames}
            />
          )}
        />
        <Controller
          control={control}
          name='memoryUsagePercent'
          render={({ field }) => (
            <Input
              {...field}
              type='number'
              step='0.01'
              value={field.value?.toString() || ''}
              onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
              min={0}
              max={100}
              label='内存使用率 (%)'
              description='0 表示实时值，范围 0-100'
              classNames={inputClassNames}
            />
          )}
        />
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

export default VirtualHardwareConfigCard;
