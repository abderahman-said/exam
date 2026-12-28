// الصفحات اللي بتظهر في جوجل. وقت الـ build كل صفحة بتتكتب HTML كامل بعنوانها ووصفها (vite.config.js).
// لو الدومين اتغيّر، غيّره هنا بس
export const SITE_URL = 'https://exam-coral-beta-27.vercel.app';
export const SITE_NAME = 'كنترول';

export const PAGES = [
  {
    path: '/',
    updated: '2026-12-28',
    title: 'تصحيح بابل شيت واستخراج أسئلة الامتحان من صورة | كنترول',
    description: 'منصة امتحانات للمدرسين والسناتر في مصر: صوّر ورقة الامتحان والأسئلة تتكتب بإجاباتها، والبابل شيت والمقالي يتصحّحوا لوحدهم، والتقرير يوصل لولي الأمر على واتساب.',
  },
  {
    path: '/bubble-sheet',
    updated: '2026-12-28',
    name: 'تصحيح البابل شيت بالموبايل',
    title: 'تصحيح البابل شيت بكاميرا الموبايل من غير سكانر | كنترول',
    description: 'إزاي تصحّح ورق البابل شيت بكاميرا موبايلك من غير سكانر: اكتب المفتاح، اطبع ورقة الإجابة، وصوّر. 4 نماذج، والتظليل المش واضح بتراجعه بنفسك.',
  },
  {
    path: '/bubble-sheet-template',
    updated: '2026-12-28',
    name: 'نموذج بابل شيت للطباعة',
    title: 'نموذج بابل شيت فارغ للطباعة PDF بالعربي مجاناً | كنترول',
    description: 'اعمل ورقة بابل شيت فاضية واطبعها أو احفظها PDF مجاناً ومن غير تسجيل: من 10 لـ 100 سؤال، بحروف أ ب ج د أو A B C D، على ورقة A4 واحدة.',
  },
  {
    path: '/essay-grading',
    updated: '2026-12-28',
    name: 'تصحيح المقالي بالذكاء الاصطناعي',
    title: 'تصحيح الأسئلة المقالية بالذكاء الاصطناعي بالعربي | كنترول',
    description: 'صحّح الأسئلة المقالية والمسائل بالعربي بالذكاء الاصطناعي: درجة لكل نقطة على إجابتك النموذجية، والإجابة اللي فيها شك بترجعلك. شوف أمثلة حقيقية.',
  },
  {
    path: '/online-exams',
    updated: '2026-12-28',
    name: 'امتحان إلكتروني من صورة',
    title: 'عمل امتحان إلكتروني من صورة ورقة الامتحان | كنترول',
    description: 'حوّل ورقة الامتحان لامتحان إلكتروني: صوّرها والأسئلة تتكتب برسوماتها، راجعها، وابعت الكود للطلبة. تصحيح تلقائي ووقت محدد وتسجيل الخروج من الصفحة.',
  },
  {
    path: '/about',
    updated: '2026-12-28',
    name: 'كنترول إيه، وبكام؟',
    title: 'كنترول إيه؟ منصة تصحيح امتحانات، أسعارها ومميزاتها | كنترول',
    description: 'كنترول منصة مصرية للمدرسين والسناتر: تصحيح بابل شيت بالموبايل، ومقالي بالذكاء الاصطناعي، ونتيجة لولي الأمر على واتساب. الأسعار، والمميزات، ومناسبة لمين.',
  },
  {
    path: '/compare',
    updated: '2026-12-28',
    name: 'كنترول وZipGrade وGoogle Forms',
    title: 'بديل ZipGrade بالعربي: مقارنة مع كنترول وGoogle Forms',
    description: 'مقارنة بين كنترول وZipGrade وGoogle Forms للمدرسين: التصحيح بالكاميرا، والمقالي، والشغل من غير إنترنت، والنتيجة لولي الأمر، والأسعار. وامتى تختار كل واحد.',
  },
  {
    path: '/privacy',
    updated: '2026-12-28',
    name: 'الخصوصية',
    title: 'سياسة الخصوصية: بياناتك وبيانات طلابك | كنترول',
    description: 'كنترول بيحفظ إيه عن المدرس والطالب وولي الأمر، ومين بيشوفه، وإيه اللي بيتبعت للذكاء الاصطناعي، وموافقة ولي الأمر، وإزاي تطلب تعديل بياناتك أو مسحها.',
  },
];

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
/** تاريخ آخر تعديل حقيقي في كلام الصفحة. غيّر updated لما تغيّر الكلام بس */
export function updatedLabel({ updated }) {
  const [year, month, day] = updated.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

export const pageAt = (path) => PAGES.find((p) => p.path === path);

const escape = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const absolute = (path) => SITE_URL + path;

const WHAT_IT_IS = 'منصة مصرية للمدرسين والسناتر لعمل الامتحانات وتصحيحها: كتابة الأسئلة بإجاباتها من صورة ورقة الامتحان، وتصحيح بابل شيت بكاميرا الموبايل، ومقالي بالذكاء الاصطناعي، وتقرير لولي الأمر على واتساب.';

function offers(plans) {
  const free = { '@type': 'Offer', name: 'الباقة المجانية', price: 0, priceCurrency: 'EGP' };
  const paid = (plans?.plans || []).map((p) => ({
    '@type': 'Offer',
    name: `باقة لحد ${p.students} طالب`,
    price: p.price,
    priceCurrency: 'EGP',
    priceSpecification: { '@type': 'UnitPriceSpecification', price: p.price, priceCurrency: 'EGP', unitCode: 'MON', unitText: 'شهر' },
  }));
  return [free, ...paid];
}

/** كل معلومة هنا لازم تكون مكتوبة في الصفحة نفسها */
function structuredData(page, { plans, faq = [] }) {
  const home = absolute('/');
  const url = absolute(page.path);
  const site = { '@id': `${home}#site` };
  const org = { '@id': `${home}#org` };
  const describesApp = page.path === '/' || page.path === '/about';
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': page.path === '/about' ? 'AboutPage' : 'WebPage', '@id': `${url}#page`, url, name: page.title, description: page.description,
        inLanguage: 'ar-EG', dateModified: page.updated, isPartOf: site, publisher: org,
      },
      { '@type': 'WebSite', ...site, name: SITE_NAME, alternateName: ['كَنترول', 'منصة كنترول', 'Kontrol'], url: home, inLanguage: 'ar', publisher: org },
      { '@type': 'Organization', ...org, name: SITE_NAME, alternateName: 'Kontrol', url: home, logo: absolute('/logo.png'), description: WHAT_IT_IS, areaServed: 'EG' },
      describesApp && {
        '@type': 'SoftwareApplication', '@id': `${home}#app`, name: SITE_NAME, url: home, description: WHAT_IT_IS,
        applicationCategory: 'EducationalApplication', operatingSystem: 'Web', inLanguage: 'ar', offers: offers(plans), publisher: org,
      },
      page.path !== '/' && {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: home },
          { '@type': 'ListItem', position: 2, name: page.name, item: url },
        ],
      },
      faq.length > 0 && {
        '@type': 'FAQPage', '@id': `${url}#faq`, inLanguage: 'ar-EG',
        mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
      },
    ].filter(Boolean),
  };
}

/** كل اللي جوجل وواتساب بيقروه من رأس الصفحة */
export function headOf(page, facts = {}) {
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
    `<script type="application/ld+json">${JSON.stringify(structuredData(page, facts)).replace(/</g, '\\u003c')}</script>`,
  ].join('\n    ');
}

export const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGES.map((p) => `  <url><loc>${absolute(p.path)}</loc><lastmod>${p.updated}</lastmod></url>`).join('\n')}
</urlset>
`;

// صفحات الحسابات والتقارير مش مقفولة هنا: جوجل لازم يفتحها علشان يشوف noindex
export const robots = () => `User-agent: *
Allow: /

Sitemap: ${absolute('/sitemap.xml')}
`;
