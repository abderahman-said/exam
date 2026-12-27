import React, { useEffect, useRef, useState } from 'react';
import Modal, { ModalHeader } from './Modal';
import { cropImage } from '../utils/image';
import { notify } from './Feedback';

const MIN = 20; // أصغر ضلع، من 1000
const START = [150, 150, 450, 850];
const CORNERS = [
  { edges: ['top', 'left'], label: 'الركن الشمال من فوق', spot: 'cursor-nwse-resize' },
  { edges: ['top', 'right'], label: 'الركن اليمين من فوق', spot: 'cursor-nesw-resize' },
  { edges: ['bottom', 'left'], label: 'الركن الشمال من تحت', spot: 'cursor-nesw-resize' },
  { edges: ['bottom', 'right'], label: 'الركن اليمين من تحت', spot: 'cursor-nwse-resize' },
];
const EDGE = { top: 0, left: 1, bottom: 2, right: 3 };
const ARROWS = { ArrowUp: [-5, 0], ArrowDown: [5, 0], ArrowLeft: [0, -5], ArrowRight: [0, 5] };

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

function resized(box, edges, dy, dx) {
  const next = [...box];
  edges.forEach((edge) => {
    const i = EDGE[edge];
    const other = box[(i + 2) % 4];
    const moved = box[i] + (i % 2 ? dx : dy);
    next[i] = i < 2 ? clamp(moved, 0, other - MIN) : clamp(moved, other + MIN, 1000);
  });
  return next;
}

function moved(box, dy, dx) {
  const y = clamp(dy, -box[0], 1000 - box[2]);
  const x = clamp(dx, -box[1], 1000 - box[3]);
  return [box[0] + y, box[1] + x, box[2] + y, box[3] + x];
}

/**
 * قص رسمة السؤال من صفحة الورقة بالصباع أو الماوس.
 * pages: ملفات صور الصفحات. spot: { page, box } القص الحالي. onCrop(image, spot)
 */
export default function FigureCropper({ pages, spot, questionNumber, onCrop, onClose }) {
  const [page, setPage] = useState(() => clamp(spot?.page ?? 0, 0, pages.length - 1));
  const [box, setBox] = useState(spot?.box || START);
  const [url, setUrl] = useState(null);
  const [saving, setSaving] = useState(false);
  const area = useRef(null);
  const drag = useRef(null);

  useEffect(() => {
    const next = URL.createObjectURL(pages[page]);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [pages, page]);

  const at = (e) => {
    const rect = area.current.getBoundingClientRect();
    return [clamp((e.clientY - rect.top) / rect.height * 1000, 0, 1000), clamp((e.clientX - rect.left) / rect.width * 1000, 0, 1000)];
  };

  // الضغط على ركن بيكبّر، وجوه المستطيل بينقله، وبره بيبدأ مستطيل جديد
  const start = (e, edges) => {
    if (e.button > 0) return;
    e.stopPropagation();
    area.current.setPointerCapture(e.pointerId);
    const [y, x] = at(e);
    const inside = y >= box[0] && y <= box[2] && x >= box[1] && x <= box[3];
    drag.current = { y, x, box, mode: edges ? 'resize' : inside ? 'move' : 'draw', edges };
  };

  const move = (e) => {
    if (!drag.current) return;
    const { y, x, box: from, mode, edges } = drag.current;
    const [ny, nx] = at(e);
    if (mode === 'resize') setBox(resized(from, edges, ny - y, nx - x));
    else if (mode === 'move') setBox(moved(from, ny - y, nx - x));
    else if (Math.abs(ny - y) >= MIN && Math.abs(nx - x) >= MIN) setBox([Math.min(y, ny), Math.min(x, nx), Math.max(y, ny), Math.max(x, nx)]);
  };

  const stop = () => { drag.current = null; };

  const onKey = (e, edges) => {
    const step = ARROWS[e.key];
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    setBox((b) => (edges ? resized(b, edges, ...step) : moved(b, ...step)));
  };

  const save = async () => {
    setSaving(true);
    try {
      onCrop(await cropImage(pages[page], box), { page, box });
    } catch {
      setSaving(false);
      notify('مقدرناش نقص الرسمة. جرّب تاني.', 'error');
    }
  };

  const [top, left, bottom, right] = box.map((n) => n / 10);

  return (
    <Modal onClose={onClose} label={`قص رسمة سؤال ${questionNumber}`} className="sm:max-w-2xl">
      <ModalHeader title={`رسمة سؤال ${questionNumber}`} description="حرّك المستطيل على الرسمة، واسحب الأركان لحد ما تاخدها كلها." onClose={onClose} />

      {pages.length > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <button type="button" disabled={page === 0} onClick={() => { setPage(page - 1); setBox(START); }} className="btn-outline btn-sm">الصفحة اللي قبلها</button>
          <span className="text-sm text-ink-600 tabular">صفحة {page + 1} من {pages.length}</span>
          <button type="button" disabled={page === pages.length - 1} onClick={() => { setPage(page + 1); setBox(START); }} className="btn-outline btn-sm">الصفحة اللي بعدها</button>
        </div>
      )}

      <div className="mt-4 flex justify-center rounded-lg bg-paper p-3">
        <div
          ref={area}
          dir="ltr"
          onPointerDown={(e) => start(e)}
          onPointerMove={move}
          onPointerUp={stop}
          onPointerCancel={stop}
          className="relative overflow-hidden touch-none select-none cursor-crosshair"
        >
          {url && <img src={url} alt={`صفحة ${page + 1} من الورقة`} draggable={false} className="block max-h-[56vh] max-w-full w-auto" />}
          <div
            role="group"
            tabIndex={0}
            aria-label="مكان القص. حرّكه بالأسهم"
            onKeyDown={(e) => onKey(e)}
            className="absolute border-2 border-grade cursor-move outline-none focus-visible:ring-2 focus-visible:ring-grade shadow-[0_0_0_2000px_rgb(15_23_42/0.45)]"
            style={{ top: `${top}%`, left: `${left}%`, width: `${right - left}%`, height: `${bottom - top}%` }}
          >
            {CORNERS.map(({ edges, label, spot: cursor }) => (
              <button
                key={label}
                type="button"
                aria-label={label}
                onPointerDown={(e) => start(e, edges)}
                onKeyDown={(e) => onKey(e, edges)}
                className={`absolute w-11 h-11 flex items-center justify-center touch-none ${cursor}`}
                style={{ [edges[0]]: -22, [edges[1]]: -22 }}
              >
                <span className="w-4 h-4 rounded-full bg-white border-2 border-grade" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 flex gap-2 justify-end">
        <button type="button" onClick={onClose} className="btn-outline">إلغاء</button>
        <button type="button" disabled={saving} onClick={save} className="btn-primary">{saving ? 'بنقص الرسمة…' : 'قص الرسمة'}</button>
      </div>
    </Modal>
  );
}
