import { useLayoutEffect } from 'react';
import './theme.css';

/** بيلبّس صفحات المدرس والطالب ألوان صفحات الدخول. على html مش على الصفحة، علشان النوافذ والرسايل اللي بتتفتح برّه الصفحة تاخدها كمان */
export default function useTheme() {
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = 'blue';
    return () => { delete document.documentElement.dataset.theme; };
  }, []);
}
