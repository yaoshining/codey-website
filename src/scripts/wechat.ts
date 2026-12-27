interface Signature {
  appId: string;
  timestamp: number;
  nonceStr: string;
  signature: string;
}

interface ShareCard { title: string; link: string; imgUrl: string }
interface WeChat {
  config(options: Signature & { debug: boolean; jsApiList: string[] }): void;
  ready(callback: () => void): void;
  error(callback: () => void): void;
  updateAppMessageShareData(card: ShareCard & { desc: string }): void;
  updateTimelineShareData(card: ShareCard): void;
}

function isSignature(value: unknown): value is Signature {
  if (!value || typeof value !== 'object') return false;
  const { appId, timestamp, nonceStr, signature } = value as Partial<Signature>;
  return typeof appId === 'string' && appId.trim() !== '' &&
    typeof timestamp === 'number' && Number.isSafeInteger(timestamp) && timestamp > 0 &&
    typeof nonceStr === 'string' && /^[a-f0-9]{32}$/i.test(nonceStr) &&
    typeof signature === 'string' && /^[a-f0-9]{40}$/i.test(signature);
}

async function requestSignature(signUrl: URL) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(signUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // 签名保留查询串原文；分享只用规范地址。
      body: JSON.stringify({ url: location.href.split('#')[0] }),
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'strict-origin',
      signal: controller.signal,
    });
    if (!response.ok) return;
    const value: unknown = await response.json();
    if (isSignature(value)) return value;
  } finally {
    clearTimeout(timer);
  }
}

async function loadSDK() {
  const host = window as Window & { wx?: WeChat };
  for (const domain of ['res.wx.qq.com', 'res2.wx.qq.com']) {
    if (host.wx) return host.wx;
    await new Promise<void>((resolve) => {
      const script = document.createElement('script');
      script.src = `https://${domain}/open/js/jweixin-1.6.0.js`;
      script.async = true;
      script.referrerPolicy = 'no-referrer';
      const timer = setTimeout(finish, 5000);
      function finish() {
        clearTimeout(timer);
        script.onload = script.onerror = null;
        script.remove();
        resolve();
      }
      script.onload = script.onerror = finish;
      document.head.append(script);
    });
  }
  return host.wx;
}

export async function configureSharing() {
  if (!/MicroMessenger/i.test(navigator.userAgent) || new URLSearchParams(location.search).has('eo_token')) return;
  const { wechatLink, wechatImage, wechatTitle, wechatDesc, wechatSignUrl } = document.body.dataset;
  if (!wechatLink || !wechatImage || !wechatTitle || !wechatDesc || !wechatSignUrl) return;

  try {
    const link = new URL(wechatLink);
    if (link.protocol !== 'https:' || link.origin !== location.origin) return;
    const image = new URL(wechatImage);
    if (image.origin !== link.origin) return;
    const signUrl = new URL(wechatSignUrl);
    if (signUrl.protocol !== 'https:' || signUrl.username || signUrl.password) return;

    const signed = await requestSignature(signUrl);
    if (!signed) return;
    const { appId, timestamp, nonceStr, signature } = signed;
    const wx = await loadSDK();
    if (!wx?.updateAppMessageShareData || !wx.updateTimelineShareData) return;

    let failed = false;
    wx.error(() => { failed = true; });
    wx.config({
      appId, timestamp, nonceStr, signature,
      debug: false,
      jsApiList: ['updateAppMessageShareData', 'updateTimelineShareData'],
    });
    wx.ready(() => {
      if (failed) return;
      try {
        const card = { title: wechatTitle, link: link.href, imgUrl: image.href };
        wx.updateAppMessageShareData({ ...card, desc: wechatDesc });
        wx.updateTimelineShareData(card);
      } catch { /* 保留微信原生分享。 */ }
    });
  } catch { /* 签名或 SDK 不可用时不影响页面。 */ }
}
