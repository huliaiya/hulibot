import { RequestHandler } from 'express';
import { RequestUtil } from 'hulibot-common/src/request';
import { sendError, sendSuccess } from '../utils/response';
import { assertPublicUrl } from '../utils/ssrf';

/**
 * 检查指定 url 内容的请求接口。
 * 该接口会把目标内容原样回显，为防止 SSRF 探测内网/云元数据，先校验目标为公网地址。
 */
export const GetProxyHandler: RequestHandler = async (req, res) => {
  let { url } = req.query;
  if (url && typeof url === 'string') {
    url = decodeURIComponent(url);
    try {
      await assertPublicUrl(url);
    } catch (e) {
      return sendError(res, String(e instanceof Error ? e.message : e));
    }
    try {
      // 传入校验函数，重定向每一跳都会重新校验，避免跳转绕过 SSRF 检查
      const responseText = await RequestUtil.HttpGetText(url, 'GET', undefined, {}, assertPublicUrl);
      return sendSuccess(res, responseText);
    } catch (e) {
      return sendError(res, String(e instanceof Error ? e.message : e));
    }
  } else {
    return sendError(res, 'url参数不合法');
  }
};
