import { useEffect, useState } from 'react';

function ArchitecturalIllustration({ illustrationKey, label }) {
  return (
    <div
      className="w-full h-full flex items-center justify-center bg-[#F4F5F6] select-none"
      role="img"
      aria-label={label}
    >
      {illustrationKey === 'clock' && (
        <svg viewBox="0 0 320 240" className="w-4/5 h-4/5" fill="none">
          <ellipse cx="160" cy="186" rx="56" ry="9" fill="#D4D4CE" />
          <circle cx="160" cy="116" r="68" fill="#1F2024" />
          <circle cx="160" cy="116" r="62" fill="#F8F8F5" />
          <circle cx="160" cy="116" r="59" stroke="#D7D7D2" strokeWidth="1" />
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
            const rad = ((deg - 90) * Math.PI) / 180;
            const x1 = 160 + Math.cos(rad) * (deg % 90 === 0 ? 45 : 49);
            const y1 = 116 + Math.sin(rad) * (deg % 90 === 0 ? 45 : 49);
            const x2 = 160 + Math.cos(rad) * 55;
            const y2 = 116 + Math.sin(rad) * 55;
            return (
              <line
                key={deg}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#1F2024"
                strokeWidth={deg % 90 === 0 ? 2.4 : 1.2}
                strokeLinecap="round"
              />
            );
          })}
          <line x1="160" y1="116" x2="160" y2="80" stroke="#1F2024" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="160" y1="116" x2="191" y2="128" stroke="#1F2024" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="160" y1="126" x2="144" y2="74" stroke="#D97706" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="160" cy="116" r="4" fill="#1F2024" />
        </svg>
      )}
      {illustrationKey === 'monitor-stand' && (
        <svg viewBox="0 0 320 240" className="w-4/5 h-4/5" fill="none">
          <ellipse cx="160" cy="168" rx="112" ry="10" fill="#D4D4CE" />
          <path d="M56 122 L264 122 L264 162 L252 162 L252 132 L68 132 L68 162 L56 162 Z" fill="#232429" />
          <polygon points="56,122 86,98 234,98 264,122" fill="#3B3D44" />
          <line x1="86" y1="98" x2="234" y2="98" stroke="#5B5D66" strokeWidth="1" />
          <rect x="68" y="132" width="184" height="3" fill="#16171A" />
          <rect x="116" y="150" width="88" height="8" rx="2" fill="#DCDCD6" />
          <rect x="122" y="152" width="76" height="4" rx="1" fill="#C7C7C0" />
        </svg>
      )}
      {illustrationKey === 'headphones' && (
        <svg viewBox="0 0 320 240" className="w-4/5 h-4/5" fill="none">
          <ellipse cx="160" cy="190" rx="58" ry="8" fill="#D4D4CE" />
          <path d="M96 130 C96 76, 224 76, 224 130" stroke="#222328" strokeWidth="12" strokeLinecap="round" />
          <path d="M104 122 C104 84, 216 84, 216 122" stroke="#44464F" strokeWidth="4" strokeLinecap="round" />
          <rect x="86" y="124" width="10" height="28" rx="3" fill="#6F727C" />
          <rect x="224" y="124" width="10" height="28" rx="3" fill="#6F727C" />
          <rect x="78" y="132" width="28" height="52" rx="14" fill="#1E1F24" />
          <rect x="214" y="132" width="28" height="52" rx="14" fill="#1E1F24" />
          <rect x="98" y="136" width="11" height="44" rx="5.5" fill="#32343B" />
          <rect x="211" y="136" width="11" height="44" rx="5.5" fill="#32343B" />
          <circle cx="90" cy="158" r="3" fill="#4E5059" />
          <circle cx="230" cy="158" r="3" fill="#4E5059" />
        </svg>
      )}
      {(!illustrationKey || illustrationKey === 'tray') && (
        <svg viewBox="0 0 320 240" className="w-4/5 h-4/5" fill="none">
          <ellipse cx="160" cy="166" rx="100" ry="12" fill="#D4D4CE" />
          <polygon points="58,128 106,96 262,96 214,128" fill="#B9BAB4" />
          <polygon points="58,128 214,128 214,158 58,158" fill="#8E908A" />
          <polygon points="214,128 262,96 262,126 214,158" fill="#71736E" />
          <polygon points="82,121 114,102 238,102 206,121" fill="#A0A19B" />
          <line x1="126" y1="112" x2="188" y2="112" stroke="#222328" strokeWidth="4" strokeLinecap="round" />
          <circle cx="192" cy="112" r="2.4" fill="#D97706" />
        </svg>
      )}
    </div>
  );
}

export function ProductVisual({ product, className = '' }) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [product.imageUrl]);

  if (product.imageUrl && !imgFailed) {
    return (
      <div className={`w-full h-full bg-[#F4F5F6] overflow-hidden ${className}`}>
        <img
          src={product.imageUrl}
          alt={product.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div className={`w-full h-full overflow-hidden ${className}`}>
      <ArchitecturalIllustration illustrationKey={product.illustrationKey} label={product.name} />
    </div>
  );
}
