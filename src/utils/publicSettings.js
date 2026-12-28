import { useEffect, useState } from 'react';
import { livePlans } from '../seo/livePlans';

let loading = null;

/** الأسعار ورقم الدعم من السيرفر. لو كذا مكان في الصفحة طلبوهم مع بعض بيبقى طلب واحد */
export function loadPublicSettings() {
  // الـ API بيتحمّل لوحده عشان مايتقّلش أول ظهور للصفحة
  loading ??= import('../services/api')
    .then(({ plansAPI }) => plansAPI.get())
    .then((res) => res.data)
    .finally(() => { loading = null; });
  return loading;
}

/** الأسعار والتجربة ورقم الدعم، أو null لحد ما يوصلوا */
export function usePublicSettings() {
  const [settings, setSettings] = useState(livePlans);

  useEffect(() => {
    let left = false;
    // لو السيرفر ماردش، بيفضل اللي كان مكتوب في الصفحة وقت النشر
    loadPublicSettings().then((s) => { if (!left) setSettings(s); }).catch(() => {});
    return () => { left = true; };
  }, []);

  return settings;
}

/** رقم واتساب الدعم زي 201012345678، أو '' لو صاحب المنصة لسه ماكتبوش في الإعدادات */
export const useSupportNumber = () => usePublicSettings()?.supportWhatsapp || '';
