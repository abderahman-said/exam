import { useLayoutEffect } from 'react';
import './teacher.css';

/** بيلبّس صفحات المدرس ألوانها. على html مش على الصفحة، علشان النوافذ والرسايل اللي بتتفتح برّه الصفحة تاخدها كمان */
export default function useTeacherTheme() {
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = 'teacher';
    return () => { delete document.documentElement.dataset.theme; };
  }, []);
}
