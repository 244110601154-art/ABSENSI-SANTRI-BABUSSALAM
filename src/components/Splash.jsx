import React from 'react';
import logoMark from '../assets/logo-mark.png';

export default function Splash({ leaving }) {
  return (
    <div className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-stage ${leaving ? 'splash-out' : ''}`}>
      <div className="blob blob-1" />
      <div className="blob blob-2" />

      {/* Orbit dekoratif */}
      <div className="absolute w-[420px] h-[420px] rounded-full border border-white/10 splash-orbit">
        <span className="absolute -top-1.5 left-1/2 w-3 h-3 rounded-full bg-[#F5B82E]" />
      </div>
      <div className="absolute w-[300px] h-[300px] rounded-full border border-white/10 splash-orbit" style={{ animationDirection: 'reverse', animationDuration: '10s' }}>
        <span className="absolute top-1/2 -right-1.5 w-2.5 h-2.5 rounded-full bg-[#8CC4EA]" />
      </div>

      <div className="relative z-10 flex flex-col items-center text-center px-8">
        <div className="relative w-36 h-36 flex items-center justify-center">
          <span className="splash-ring absolute inset-0 rounded-full border-2 border-[#F5B82E]/60" />
          <span className="splash-ring absolute inset-0 rounded-full border-2 border-white/40" style={{ animationDelay: '1.2s' }} />
          <div className="splash-logo logo-tile w-32 h-32 rounded-[36px] shadow-[0_20px_50px_-10px_rgba(0,0,0,.55)] flex items-center justify-center p-3">
            <img src={logoMark} alt="Logo Rumah Qur'an Babussalam" className="w-full h-full object-contain" />
          </div>
        </div>

        <h1 className="splash-up mt-8 text-2xl font-extrabold text-white tracking-tight" style={{ animationDelay: '.9s' }}>
          Rumah Qur&apos;an <span className="text-[#F5B82E]">Babussalam</span>
        </h1>
        <p className="splash-up mt-1 text-sm text-sky-100 tracking-[.25em] uppercase" style={{ animationDelay: '1.1s' }}>
          Karangsentul
        </p>
        <p className="splash-up mt-5 text-xs text-sky-200/80" style={{ animationDelay: '1.4s' }}>
          Sistem Absensi Santri
        </p>

        <div className="splash-up mt-8 w-44 h-1.5 rounded-full bg-white/15 overflow-hidden" style={{ animationDelay: '1.5s' }}>
          <div className="splash-bar h-full rounded-full bg-gradient-to-r from-[#F5B82E] to-[#8CC4EA]" />
        </div>
      </div>
    </div>
  );
}
