import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** النافذة بتتشال من الصفحة على طول، فالخروج بيتعرض على صورة منها مابتستقبلش أي ضغط */
function fadeOut(overlay) {
  if (!overlay.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const copy = overlay.cloneNode(true);
  const { scrollTop } = overlay.firstElementChild;
  queueMicrotask(() => {
    if (overlay.isConnected) return;
    copy.inert = true;
    copy.setAttribute('aria-hidden', 'true');
    copy.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
    copy.style.animation = 'none';
    copy.style.pointerEvents = 'none';
    copy.firstElementChild.style.animation = 'none';
    document.body.append(copy);
    copy.firstElementChild.scrollTop = scrollTop;
    const timing = { duration: 170, easing: 'ease-in', fill: 'forwards' };
    copy.firstElementChild.animate([{ transform: 'none' }, { transform: 'translateY(10px) scale(0.97)' }], timing);
    const done = copy.animate([{ opacity: 1 }, { opacity: 0 }], timing);
    done.onfinish = () => copy.remove();
    done.oncancel = () => copy.remove();
  });
}

/**
 * نافذة موحّدة: Esc بيقفل، التركيز محبوس جواها، والصفحة وراها مابتتحركش.
 * من غير onClose النافذة إجبارية (تحذير مغادرة الامتحان مثلاً).
 */
export default function Modal({ onClose, label, className = '', children }) {
  const overlay = useRef(null);
  const panel = useRef(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useLayoutEffect(() => {
    const el = overlay.current;
    return () => fadeOut(el);
  }, []);

  useEffect(() => {
    const opener = document.activeElement;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    if (!panel.current.contains(document.activeElement)) panel.current.focus();

    const onKey = (e) => {
      if (document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape' && close.current) {
        close.current();
      } else if (e.key === 'Tab') {
        const items = [...panel.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
        if (!items.length) return;
        const edge = e.shiftKey ? items[0] : items[items.length - 1];
        const outside = !panel.current.contains(document.activeElement);
        if (outside || document.activeElement === edge || (e.shiftKey && document.activeElement === panel.current)) {
          e.preventDefault();
          (e.shiftKey ? items[items.length - 1] : items[0]).focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, []);

  return (
    <div ref={overlay} className="overlay">
      <div ref={panel} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} className={`modal outline-none ${className}`}>
        {children}
      </div>
    </div>
  );
}

export function ModalHeader({ title, description, onClose }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-lg font-bold text-ink">{title}</h2>
        {description && <p className="mt-1 text-sm text-ink-600">{description}</p>}
      </div>
      {onClose && (
        <button type="button" onClick={onClose} className="btn-icon -mt-1 -ml-2" aria-label="إغلاق">
          <X className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}
