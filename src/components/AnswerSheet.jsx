import React from 'react';
import PrintDocument from './PrintDocument';

// ألوان الحبر الفاتح: الفقاعة الفاضية لازم تفضل أفتح بكتير من المتظللة
const LINE = '#64748B';
const LETTER = '#7C8CA0';
const INK = '#03243F';

function Text({ x, y, size, anchor = 'start', dir = 'rtl', weight = 400, fill = INK, children }) {
  return (
    <text x={x} y={y} fontSize={size} textAnchor={anchor} direction={dir} fontWeight={weight} fill={fill}>
      {children}
    </text>
  );
}

function Bubble({ x, y, radius, children }) {
  return (
    <g>
      <circle cx={x} cy={y} r={radius} fill="none" stroke={LINE} strokeWidth="0.3" />
      <Text x={x} y={y + radius * 0.38} size={radius * 1.1} anchor="middle" fill={LETTER}>{children}</Text>
    </g>
  );
}

function Field({ x, y, width, height, label }) {
  return (
    <g>
      <Text x={x + width} y={y - 2} size="3.6" weight={700}>{label}</Text>
      <rect x={x} y={y} width={width} height={height} rx="1.5" fill="none" stroke={LINE} strokeWidth="0.3" />
    </g>
  );
}

/**
 * صفحة واحدة، مرسومة بالمللي من نفس المقاسات اللي السيرفر بيقرا بيها (sheet.layout).
 * المربعات الأربعة والشريط اللي تحت هما اللي بيعرّفوا القارئ مكان كل فقاعة، فماينفعش يتحركوا من هنا.
 */
function SheetPage({ sheet, code, examCode, modelLabel, page, pagesCount, from, to }) {
  const { width, height, marker, code: strip, phone, name, questions } = sheet.layout;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="block w-full h-auto bg-white" fontFamily="inherit" role="img" aria-label={`ورقة إجابة نموذج (${modelLabel}) صفحة ${page} من ${pagesCount}`}>
      {marker.centers.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x - marker.size / 2} y={y - marker.size / 2} width={marker.size} height={marker.size} fill="#000" />
      ))}
      {code.map((bit, i) => bit === 1 && (
        <rect key={i} x={strip.x + i * strip.cell} y={strip.y - strip.height / 2} width={strip.cell + 0.05} height={strip.height} fill="#000" />
      ))}

      <Text x={174} y={9} size="6" weight={900}>كَنترول</Text>
      <Text x={174} y={16} size="3.6">ورقة إجابة</Text>
      <rect x={76} y={2} width={38} height={11} rx="2" fill="none" stroke={INK} strokeWidth="0.5" />
      <Text x={95} y={9.6} size="6" anchor="middle" weight={900}>نموذج ({modelLabel})</Text>
      {pagesCount > 1 && <Text x={95} y={18.5} size="3.8" anchor="middle" weight={700}>صفحة {page} من {pagesCount}</Text>}
      <Text x={16} y={8} size="4" dir="ltr" weight={700}>EXAM {examCode}</Text>
      <Text x={16} y={14} size="3.4" dir="ltr">Q {from}-{to}</Text>
      <line x1={6} x2={184} y1={23} y2={23} stroke={INK} strokeWidth="0.5" />

      {/* الاسم في كل صفحة، لأن الصفحات ممكن تتفرق بعد الامتحان */}
      <Field {...name} label="اسم الطالب" />
      <Field x={125} y={64} width={59} height={12} label="المجموعة أو السنتر" />
      <Field x={62} y={64} width={57} height={12} label="رقم الجلوس" />

      <Text x={184} y={87} size="3.8" weight={700}>قبل ما تبدأ</Text>
      <Text x={184} y={94} size="3.6">ظلل الدايرة كلها بقلم رصاص أو جاف، دايرة واحدة لكل سؤال.</Text>
      <Text x={184} y={100.5} size="3.6">لو هتغيّر إجابتك امسح القديمة كويس.</Text>
      <Text x={184} y={107} size="3.6">ماتكتبش على المربعات السودا ولا الشريط اللي تحت.</Text>

      <Text x={29} y={30} size="3.6" anchor="middle" weight={700}>آخر 4 أرقام من موبايلك</Text>
      <Text x={29} y={35} size="3.2" anchor="middle">أو موبايل ولي الأمر</Text>
      {phone.x.map((x) => (
        <g key={x}>
          <rect x={x - 4} y={38.5} width={8} height={9} rx="1" fill="none" stroke={LINE} strokeWidth="0.3" />
          {phone.y.map((y, digit) => <Bubble key={y} x={x} y={y} radius={phone.radius}>{digit}</Bubble>)}
        </g>
      ))}

      <line x1={6} x2={184} y1={114} y2={114} stroke={INK} strokeWidth="0.5" />
      {Array.from({ length: to - from + 1 }, (_, i) => {
        const right = questions.x - Math.floor(i / questions.rows) * questions.columnGap;
        const y = questions.y + (i % questions.rows) * questions.rowGap;
        return (
          <g key={i}>
            <Text x={right} y={y + 1.5} size="4.2" weight={700} anchor="middle">{from + i}</Text>
            {sheet.options.map((letter, k) => (
              <Bubble key={letter} x={right - questions.optionStart - k * questions.optionGap} y={y} radius={questions.radius}>{letter}</Bubble>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

/** ورقة إجابة البابل شيت: معاينة على الشاشة + نسخة للطباعة */
export default function AnswerSheet({ sheet, model, modelLabel, examCode, questionsCount, pageSize }) {
  const codes = sheet.codes[model];
  const pages = codes.map((code, i) => ({
    code,
    page: i + 1,
    from: i * pageSize + 1,
    to: Math.min((i + 1) * pageSize, questionsCount)
  }));
  const shared = { sheet, examCode, modelLabel, pagesCount: codes.length };

  return (
    <>
      <div className="space-y-4">
        {pages.map((p) => (
          <div key={p.page} className="rounded-xl border border-rule-strong bg-white p-3">
            <SheetPage {...shared} {...p} />
          </div>
        ))}
      </div>
      <PrintDocument>
        {pages.map((p) => (
          <div key={p.page} className="print-page" style={{ width: `${sheet.layout.width}mm` }}>
            <SheetPage {...shared} {...p} />
          </div>
        ))}
      </PrintDocument>
    </>
  );
}
