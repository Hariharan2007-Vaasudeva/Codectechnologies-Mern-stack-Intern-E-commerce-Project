import { Star } from 'lucide-react';

export function StarRating({ rating = 4.6, reviewCount = 0, showCount = true }) {
  const rounded = Math.round(rating);
  return (
    <div className="inline-flex items-center gap-1.5 text-xs">
      <span className="font-semibold text-[#0F1111] tabular-nums">{Number(rating).toFixed(1)}</span>
      <span className="inline-flex items-center text-[#D97706]" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            className={`w-3.5 h-3.5 ${n <= rounded ? 'fill-[#F59E0B] text-[#D97706]' : 'text-[#D5D9D9]'}`}
          />
        ))}
      </span>
      {showCount && (
        <span className="text-[#007185] tabular-nums">({reviewCount})</span>
      )}
    </div>
  );
}
