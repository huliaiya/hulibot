import { serverRequest } from '@/utils/request';

export interface ToolStatus {
  id: 'astrbot' | 'trss-yunzai' | 'gsuid-core';
  name: string;
  installed: boolean;
  running: boolean;
  port: number;
  version: string;
  description: string;
}

export interface ToolJob {
  id: string;
  tool: string;
  action: string;
  status: 'running' | 'success' | 'failed';
  log: string;
  startedAt: number;
  finishedAt?: number;
  error?: string;
}

export interface AstrBotCredentials {
  username: string;
  password: string;
}

export interface AstrBotOpenResult extends AstrBotCredentials {
  token: string;
}

export default class ToolsManager {
  public static async list () {
    const { data } = await serverRequest.get<ServerResponse<{ tools: ToolStatus[]; }>>('/Tools');
    return data.data.tools;
  }

  public static async install (id: ToolStatus['id']) {
    const { data } = await serverRequest.post<ServerResponse<{ jobId: string; }>>(`/Tools/${id}/install`);
    return data.data;
  }

  public static async start (id: ToolStatus['id']) {
    const { data } = await serverRequest.post<ServerResponse<{ pid?: number; message: string; }>>(`/Tools/${id}/start`);
    return data.data;
  }

  public static async stop (id: ToolStatus['id']) {
    const { data } = await serverRequest.post<ServerResponse<{ message: string; }>>(`/Tools/${id}/stop`);
    return data.data;
  }

  public static async uninstall (id: ToolStatus['id']) {
    const { data } = await serverRequest.post<ServerResponse<{ message: string; }>>(`/Tools/${id}/uninstall`);
    return data.data;
  }

  public static async job (jobId: string) {
    const { data } = await serverRequest.get<ServerResponse<ToolJob>>(`/Tools/job/${jobId}`);
    return data.data;
  }

  public static async astrbotCredentials () {
    const { data } = await serverRequest.get<ServerResponse<AstrBotCredentials>>('/Tools/AstrBot/credentials');
    return data.data;
  }

  public static async openAstrBot () {
    const { data } = await serverRequest.post<ServerResponse<AstrBotOpenResult>>('/Tools/AstrBot/open');
    return data.data;
  }
}
