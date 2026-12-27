import { useEffect } from 'react';
import { pageAt, SITE_NAME } from './pages';

/** التنقل جوه الموقع مابيحمّلش صفحة جديدة، فالعنوان بيتغيّر من هنا */
export function usePageTitle(path) {
  useEffect(() => {
    document.title = pageAt(path).title;
    return () => { document.title = SITE_NAME; };
  }, [path]);
}
