import React from 'react';

export default function MobileLayout({ children, bottomNav }) {
  return (
    <div className="relative min-h-screen bg-stage flex justify-center overflow-hidden">
      <div className="blob blob-1" />
      <div className="blob blob-2" />
      <div className="app-shell w-full max-w-[412px] min-h-screen shadow-2xl relative flex flex-col sm:my-0">
        <main className="app-main animate-pageIn flex-1 pb-28 overflow-x-hidden">
          {children}
        </main>
        {bottomNav && (
          <div className="fixed bottom-3 left-0 right-0 z-40 flex justify-center px-3 pointer-events-none">
            <div className="w-full max-w-[388px] pointer-events-auto rounded-[28px] bg-[#084B73]/95 backdrop-blur-md shadow-[0_14px_40px_-8px_rgba(6,57,90,.7)] border border-white/10">
              {bottomNav}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
