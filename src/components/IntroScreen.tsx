import { useEffect, useState } from 'react';
import { Language } from '../game/settings';
import { getStrings } from '../game/i18n';

export interface IntroScreenProps {
  language: Language;
  onComplete: () => void;
}

export function IntroScreen({ language, onComplete }: IntroScreenProps) {
  const [stage, setStage] = useState<'beam' | 'studio' | 'logo' | 'fade'>('beam');
  const strings = getStrings(language).intro;

  useEffect(() => {
    const t1 = window.setTimeout(() => setStage('studio'), 420);
    const t2 = window.setTimeout(() => setStage('logo'), 1750);
    const t3 = window.setTimeout(() => setStage('fade'), 3350);
    const t4 = window.setTimeout(() => onComplete(), 3850);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [onComplete]);

  useEffect(() => {
    const handleSkip = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        onComplete();
      }
    };
    window.addEventListener('keydown', handleSkip);
    return () => window.removeEventListener('keydown', handleSkip);
  }, [onComplete]);

  return (
    <div
      data-testid="intro-screen"
      onClick={onComplete}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#06030d] select-none cursor-pointer overflow-hidden transition-opacity duration-500 ${
        stage === 'fade' ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Subtle CRT scanlines */}
      <div
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'repeating-linear-gradient(to bottom, transparent 0px, transparent 2px, rgba(0,0,0,0.65) 3px, rgba(0,0,0,0.65) 4px)',
        }}
      />

      {/* Ambient radial glow */}
      <div
        className={`pointer-events-none absolute w-[520px] h-[520px] rounded-full transition-all duration-700 ${
          stage === 'logo' || stage === 'fade'
            ? 'bg-rose-500/20 scale-110'
            : stage === 'studio'
              ? 'bg-cyan-400/18 scale-100'
              : 'bg-cyan-300/30 scale-50'
        }`}
        style={{ filter: 'blur(72px)' }}
      />

      {/* CRT horizontal power-on beam */}
      {stage === 'beam' && (
        <div className="w-[92%] max-w-2xl h-[4px] bg-[#e0f2fe] shadow-[0_0_24px_#38bdf8,0_0_48px_#e0f2fe] animate-pulse" />
      )}

      {stage === 'studio' && (
        <div className="relative z-10 flex flex-col items-center text-center px-6">
          <div className="w-16 h-16 mb-4 rounded-md border-4 border-[#38bdf8] bg-[#120b24] flex items-center justify-center shadow-[0_0_28px_rgba(56,189,248,0.45)]">
            <span className="text-3xl font-bold text-[#fde047]">Z</span>
          </div>
          <div
            className="text-3xl sm:text-5xl font-bold tracking-[0.22em] text-[#f8f2e2] uppercase"
            style={{ textShadow: '4px 4px 0 #0a0514, 0 0 24px rgba(56,189,248,0.45)' }}
          >
            ZSTUDIO
          </div>
          <div className="mt-2 text-xs sm:text-sm tracking-[0.3em] text-[#7dd3fc] uppercase">
            {strings.presents}
          </div>
        </div>
      )}

      {(stage === 'logo' || stage === 'fade') && (
        <div className="relative z-10 flex flex-col items-center text-center px-6">
          <div
            className="text-5xl sm:text-7xl font-bold tracking-[0.06em] text-[#f8f2e2] uppercase leading-none -rotate-1"
            style={{
              textShadow:
                '5px 5px 0 #0a0514, -2px -2px 0 #0a0514, 0 0 32px rgba(56,189,248,0.35)',
            }}
          >
            NEON
          </div>
          <div
            className="text-5xl sm:text-7xl font-bold tracking-[0.06em] text-[#ef4444] uppercase leading-none rotate-1 -mt-1"
            style={{
              textShadow:
                '5px 5px 0 #0a0514, -2px -2px 0 #0a0514, 0 8px 0 #5b091d, 0 0 36px rgba(239,68,68,0.45)',
            }}
          >
            CRYPT
          </div>
          <div className="mt-5 px-4 py-1.5 rounded bg-[#18102b] border-2 border-[#fbbf24] text-xs sm:text-sm font-bold tracking-[0.2em] text-[#fde047] uppercase">
            {strings.tagline}
          </div>
        </div>
      )}

      <div className="absolute bottom-6 text-[11px] sm:text-xs tracking-[0.22em] text-[#9c8db8] uppercase">
        {strings.skipHint}
      </div>
    </div>
  );
}
