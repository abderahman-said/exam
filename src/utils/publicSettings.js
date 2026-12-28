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

/** رقم واتساب الدعم زي 201012345678، أو '' لو صاحب المنصة لسه ماكتبوش في الإعدادات */
export function useSupportNumber() {
  const [number, setNumber] = useState(() => livePlans()?.supportWhatsapp || '');

  useEffect(() => {
    let left = false;
    // لو السيرفر ماردش، بيفضل الرقم اللي كان مكتوب في الصفحة وقت النشر
    loadPublicSettings().then((s) => { if (!left) setNumber(s.supportWhatsapp || ''); }).catch(() => {});
    return () => { left = true; };
  }, []);

  return number;
}
