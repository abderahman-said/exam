// الصفحات اللي بتظهر في جوجل. وقت الـ build كل صفحة بتتكتب HTML كامل بعنوانها ووصفها (vite.config.js).
// لو الدومين اتغيّر، غيّره هنا بس
export const SITE_URL = 'https://exam-coral-beta-27.vercel.app';
export const SITE_NAME = 'كنترول';

export const PAGES = [
  {
    path: '/',
    title: 'تصحيح بابل شيت بالموبايل وامتحانات للمدرسين | كنترول',
    description: 'برنامج تصحيح امتحانات للمدرسين والسناتر في مصر: صوّر البابل شيت بموبايلك والدرجة تطلع لوحدها، وصحّح المقالي بالذكاء الاصطناعي، وابعت النتيجة لولي الأمر على واتساب.',
  },
  {
    path: '/bubble-sheet',
    name: 'تصحيح البابل شيت بالموبايل',
    title: 'تصحيح البابل شيت بكاميرا الموبايل من غير سكانر | كنترول',
    description: 'إزاي تصحّح ورق البابل شيت بكاميرا موبايلك من غير سكانر: اكتب المفتاح، اطبع ورقة الإجابة، وصوّر. 4 نماذج، والتظليل المش واضح بتراجعه بنفسك.',
  },
  {
    path: '/bubble-sheet-template',
    name: 'نموذج بابل شيت للطباعة',
    title: 'نموذج بابل شيت فارغ للطباعة PDF بالعربي مجاناً | كنترول',
    description: 'اعمل ورقة بابل شيت فاضية واطبعها أو احفظها PDF مجاناً ومن غير تسجيل: من 10 لـ 100 سؤال، بحروف أ ب ج د أو A B C D، على ورقة A4 واحدة.',
  },
  {
    path: '/essay-grading',
    name: 'تصحيح المقالي بالذكاء الاصطناعي',
    title: 'تصحيح الأسئلة المقالية بالذكاء الاصطناعي بالعربي | كنترول',
    description: 'صحّح الأسئلة المقالية والمسائل بالعربي بالذكاء الاصطناعي: درجة لكل نقطة على إجابتك النموذجية، والإجابة اللي فيها شك بترجعلك. شوف أمثلة حقيقية.',
  },
  {
    path: '/online-exams',
    name: 'امتحان إلكتروني من صورة',
    title: 'عمل امتحان إلكتروني من صورة ورقة الامتحان | كنترول',
    description: 'حوّل ورقة الامتحان لامتحان إلكتروني: صوّرها والأسئلة تتكتب برسوماتها، راجعها، وابعت الكود للطلبة. تصحيح تلقائي ووقت محدد وتسجيل الخروج من الصفحة.',
  },
];

export const pageAt = (path) => PAGES.find((p) => p.path === path);

const escape = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const absolute = (path) => SITE_URL + path;

function structuredData(page) {
  const home = absolute('/');
  if (page.path !== '/') {
    return {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: SITE_NAME, item: home },
        { '@type': 'ListItem', position: 2, name: page.name, item: absolute(page.path) },
      ],
    };
  }
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': `${home}#site`, name: SITE_NAME, alternateName: ['كَنترول', 'منصة كنترول', 'Kontrol'], url: home, inLanguage: 'ar' },
      { '@type': 'Organization', '@id': `${home}#org`, name: SITE_NAME, url: home, logo: absolute('/logo.png') },
      {
        '@type': 'SoftwareApplication',
        name: SITE_NAME,
        url: home,
        description: page.description,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web',
        inLanguage: 'ar',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EGP', description: 'باقة مجانية، والباقات المدفوعة على عدد الطلاب' },
        publisher: { '@id': `${home}#org` },
      },
    ],
  };
}

/** كل اللي جوجل وواتساب بيقروه من رأس الصفحة */
export function headOf(page) {
  const url = absolute(page.path);
  const title = escape(page.title);
  const description = escape(page.description);
  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<link rel="canonical" href="${url}" />`,
    '<meta name="robots" content="index, follow, max-image-preview:large" />',
    '<meta property="og:type" content="website" />',
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    '<meta property="og:locale" content="ar_EG" />',
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:image" content="${absolute('/og.png')}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<script type="application/ld+json">${JSON.stringify(structuredData(page)).replace(/</g, '\\u003c')}</script>`,
  ].join('\n    ');
}

export const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGES.map((p) => `  <url><loc>${absolute(p.path)}</loc></url>`).join('\n')}
</urlset>
`;

// صفحات الحسابات والتقارير مش مقفولة هنا: جوجل لازم يفتحها علشان يشوف noindex
export const robots = () => `User-agent: *
Allow: /

Sitemap: ${absolute('/sitemap.xml')}
`;
