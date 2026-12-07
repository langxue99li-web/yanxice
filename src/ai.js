import { completionURL } from './core.js';

export const isLocal = () => ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

export async function complete(config, key, messages) {
  const url = completionURL(config.base);
  if (!config.model.trim()) throw new Error('请填写模型名');
  if (!key.trim()) throw new Error('请填写 API Key');
  const payload = { model: config.model.trim(), messages, stream: false };
  let response;
  try {
    response = await fetch(isLocal() ? '/api/completions' : url, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key.trim()}` },
      body: JSON.stringify(isLocal() ? { url, payload } : payload), signal: AbortSignal.timeout(115_000), redirect: 'error'
    });
  } catch (error) {
    throw new Error(error.name === 'TimeoutError' ? '模型响应超时，请稍后重试。' : '无法连接模型。请检查地址和网络；静态部署还需中转站允许跨域。');
  }
  const output = await response.json().catch(() => null);
  if (!response.ok) {
    const hint = { 401: '请核对 API Key', 403: '请确认密钥有该模型权限', 404: '请核对 Base URL（通常以 /v1 结尾）和模型名', 429: '请检查额度或频率限制', 502: '本地转发未能连接中转站，请检查网络', 504: '中转站响应超时' }[response.status];
    throw new Error(`请求失败（${response.status}）${hint ? `：${hint}。` : '，请检查服务端状态。'}`);
  }
  const content = output?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) throw new Error('模型未返回可用文本，请确认该地址兼容 Chat Completions。');
  return content.trim();
}
