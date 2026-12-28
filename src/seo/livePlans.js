// الأسعار زي ما كانت وقت الـ build، مكتوبة جوه الصفحة نفسها: جوجل وChatGPT بيقروا الـ HTML ومابيستنوش السيرفر.
// المتصفح بيبدأ بيها، وبعدها الأسعار بتتحدّث من السيرفر (Pricing.jsx)
const ID = 'live-plans';
let atBuild = null;

export const setLivePlans = (data) => { atBuild = data; };

export function livePlans() {
  if (typeof document === 'undefined') return atBuild;
  try { return JSON.parse(document.getElementById(ID)?.textContent || 'null'); } catch { return null; }
}

export const livePlansTag = (data) => (data
  ? `<script type="application/json" id="${ID}">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`
  : '');
