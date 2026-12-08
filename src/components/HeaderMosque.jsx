import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function HeaderMosque({
  title,
  subtitle,
  showBack = false,
  backTo,
  rightElement,
  children,
  center = false,
  mosqueClass = 'right-4 bottom-7 w-40 h-24',
}) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (backTo) navigate(backTo);
    else navigate(-1);
  };

  return (
    <div className="app-header header-anim relative z-0 overflow-hidden text-white pt-8 pb-16 px-5 rounded-b-[36px] shadow-[0_14px_30px_-12px_rgba(6,57,90,.65)]">
      {/* Bentuk dekoratif melayang */}
      <div className="absolute -top-10 -left-8 w-36 h-36 rounded-full bg-[#5FA3D3]/30 animate-headerFloat pointer-events-none" />
      <div className="absolute top-6 right-16 w-3 h-3 rounded-full bg-[#F5B82E] animate-pulse pointer-events-none" />
      <div className="absolute bottom-10 left-1/3 w-2 h-2 rounded-full bg-white/50 animate-pulse pointer-events-none" />

      {/* Siluet Masjid Transparan */}
      <svg
        viewBox="0 0 240 140"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`absolute text-white/15 pointer-events-none select-none animate-headerFloat ${mosqueClass}`}
      >
        <rect x="28" y="45" width="10" height="95" fill="currentColor" />
        <path d="M25 45 L33 25 L41 45 Z" fill="currentColor" />
        <circle cx="33" cy="22" r="2.5" fill="currentColor" />
        <path d="M55 95 C55 52, 135 52, 135 95 Z" fill="currentColor" />
        <rect x="93" y="46" width="4" height="12" fill="currentColor" />
        <circle cx="95" cy="44" r="3" fill="currentColor" />
        <rect x="48" y="95" width="94" height="45" fill="currentColor" />
        <path d="M148 105 C148 80, 188 80, 188 105 Z" fill="currentColor" />
        <rect x="145" y="105" width="46" height="35" fill="currentColor" />
        <rect x="200" y="38" width="12" height="102" fill="currentColor" />
        <path d="M196 38 L206 16 L216 38 Z" fill="currentColor" />
        <circle cx="206" cy="13" r="3" fill="currentColor" />
      </svg>

      <div className={`relative z-10 ${center ? 'text-center' : 'flex items-start justify-between gap-2'}`}>
        {children ? (
          children
        ) : (
          <>
            <div className="flex items-start gap-2.5">
              {showBack && (
                <button
                  type="button"
                  onClick={handleBack}
                  aria-label="Kembali"
                  className="mt-0.5 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur flex items-center justify-center text-white shrink-0"
                >
                  <ArrowLeft size={16} />
                </button>
              )}
              <div className="animate-rise">
                <h1 className="text-[17px] font-extrabold leading-snug">{title}</h1>
                {subtitle && <p className="text-xs text-sky-100 mt-0.5">{subtitle}</p>}
              </div>
            </div>
            {rightElement && <div className="shrink-0">{rightElement}</div>}
          </>
        )}
      </div>
    </div>
  );
}
