import axios from 'axios';

import key from '@/const/key';

/**
 * 当前正在代管的实例名。
 * 设置后，所有 QQ 登录相关请求会转发到该实例（由后端代理），
 * 这样在一个 WebUI 里就能登录其他实例的账号，不需要跳端口。
 */
let proxyInstance: string | null = null;
const PROXY_PREFIX = '/Instances/Proxy/';
const PROXIED_PREFIXES = ['/QQLogin/', '/OB11Config/', '/HulibotConfig/'];

export const setProxyInstance = (name: string | null) => {
  proxyInstance = name;
};

export const getProxyInstance = () => proxyInstance;

export const serverRequest = axios.create({
  timeout: 30000, // 30秒，获取版本列表可能较慢
});

export const request = axios.create({
  timeout: 10000,
});

export const requestServerWithFetch = async (
  url: string,
  options: RequestInit
) => {
  const token = localStorage.getItem(key.token);

  if (token) {
    options.headers = {
      ...options.headers,
      Authorization: `Bearer ${JSON.parse(token)}`,
    };
  }

  const baseURL = '/api';
  const target = proxyInstance && PROXIED_PREFIXES.some((p) => url.startsWith(p))
    ? `${PROXY_PREFIX}${encodeURIComponent(proxyInstance)}${url}`
    : url;

  const response = await fetch(baseURL + target, options);

  return response;
};

serverRequest.interceptors.request.use((config) => {
  const baseURL = '/api';

  config.baseURL = baseURL;

  const token = localStorage.getItem(key.token);

  if (token) {
    config.headers['Authorization'] = `Bearer ${JSON.parse(token)}`;
  }

  // 登录其他实例时把请求转给后端代理，避免跨端口跳转
  const url = config.url || '';
  if (proxyInstance && PROXIED_PREFIXES.some((p) => url.startsWith(p))) {
    config.url = `${PROXY_PREFIX}${encodeURIComponent(proxyInstance)}${url}`;
  }

  return config;
});

serverRequest.interceptors.response.use((response) => {
  // 如果是流式传输的文件
  if (response.headers['content-type'] === 'application/octet-stream') {
    return response;
  }
  if (response.data.code !== 0) {
    if (response.data.message === 'Unauthorized') {
      // 只有本次请求确实携带了凭证，才认为当前登录态失效。
      // 启动阶段的探测请求（如 checkWebUiLogined）在自动登录成功之后才返回时，
      // 不能因为此时 localStorage 已写入新凭证就把它清掉，否则会把刚登录的用户踢出。
      const sentAuth = response.config?.headers?.['Authorization']
        || response.config?.headers?.['authorization'];
      const token = localStorage.getItem(key.token);
      if (sentAuth && token && JSON.parse(token)) {
        localStorage.removeItem(key.token);
        window.location.reload();
      }
    }
    throw new Error(response.data.message);
  }

  return response;
});
