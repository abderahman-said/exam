import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/** خانة كلمة مرور بزرار يعرض المكتوب أو يخفيه. بتبدأ مخفية كل مرة */
export default function PasswordInput(props) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;

  return (
    <div className="relative">
      <input {...props} type={shown ? 'text' : 'password'} className="field field-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()} // المؤشر يفضل في الخانة، والكيبورد مايقفلش على الموبايل
        onClick={() => setShown((v) => !v)}
        className="absolute inset-y-0 left-0 w-11 flex items-center justify-center rounded-lg text-ink-500 hover:text-ink transition-colors"
        aria-label={shown ? 'اخفي كلمة المرور' : 'اعرض كلمة المرور'}
        title={shown ? 'اخفي كلمة المرور' : 'اعرض كلمة المرور'}
        aria-controls={props.id}
      >
        <Icon className="w-5 h-5" aria-hidden="true" />
      </button>
    </div>
  );
}
