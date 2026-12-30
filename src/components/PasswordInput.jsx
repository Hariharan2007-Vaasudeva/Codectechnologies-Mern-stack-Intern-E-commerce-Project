import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export function PasswordInput({
  id,
  value,
  onChange,
  placeholder = '',
  minLength,
  required = false,
  label = 'password',
  className = '',
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        required={required}
        minLength={minLength}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={`w-full pl-3 pr-10 py-2 text-sm border border-[#A6A6A6] rounded-sm focus:border-[#D97706] focus:outline-none ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((show) => !show)}
        aria-label={visible ? `Hide ${label}` : `Show ${label}`}
        title={visible ? `Hide ${label}` : `Show ${label}`}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-[#565959] hover:text-[#0F1111] cursor-pointer"
      >
        {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}
