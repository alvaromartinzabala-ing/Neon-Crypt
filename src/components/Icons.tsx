import type { UpgradeId, WeaponId } from '../game/types';

export function HeartSocketIcon({ state }: { state: 'full' | 'half' | 'empty' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-6 h-6 shrink-0"
      aria-hidden="true"
    >
      {/* Dark outer silhouette socket */}
      <path
        d="M12 21.2 4.1 13.5C1.9 11.3 1.9 7.6 4.1 5.4c2.1-2.1 5.4-2.1 7.5 0l.4.4.4-.4c2.1-2.1 5.4-2.1 7.5 0 2.2 2.2 2.2 5.9 0 8.1L12 21.2Z"
        fill="#0b101b"
        stroke={state === 'empty' ? '#334155' : '#ff2a5f'}
        strokeWidth="1.8"
      />
      {state === 'full' && (
        <>
          <path
            d="M12 19.2 5.4 12.7c-1.5-1.5-1.5-4 0-5.5 1.4-1.4 3.6-1.4 5 0l1.6 1.6 1.6-1.6c1.4-1.4 3.6-1.4 5 0 1.5 1.5 1.5 4 0 5.5L12 19.2Z"
            fill="#ff2a5f"
          />
          <path
            d="M6.4 8.2c.6-.8 1.5-1.2 2.4-1.2"
            stroke="#fda4af"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
          />
        </>
      )}
      {state === 'half' && (
        <>
          <path
            d="M12 19.2 5.4 12.7c-1.5-1.5-1.5-4 0-5.5 1.4-1.4 3.6-1.4 5 0l1.6 1.6v10.4Z"
            fill="#ff2a5f"
          />
          <path
            d="M12 8.8v10.4"
            stroke="#fecdd3"
            strokeWidth="1.2"
          />
        </>
      )}
    </svg>
  );
}

export function UpgradeIcon({
  id,
  className = 'w-5 h-5',
  color,
}: {
  id: UpgradeId;
  className?: string;
  color: string;
}) {
  switch (id) {
    case 'multishot':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M4 18 12 6l8 12" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 6v14" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="5" r="2" fill={color} />
          <circle cx="5" cy="17" r="2" fill={color} />
          <circle cx="19" cy="17" r="2" fill={color} />
        </svg>
      );
    case 'ricochet':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M3 19 10 5l5 12 6-10" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M17 7h4v4" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'piercing':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="5" stroke="#64748b" strokeWidth="1.8" />
          <path d="M3 12h18" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
          <path d="m17 8 4 4-4 4" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'homing':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="7.5" stroke={color} strokeWidth="1.8" strokeDasharray="3 3" />
          <circle cx="12" cy="12" r="2.6" fill={color} />
          <path d="M12 2v4M12 18v4M2 12h4M18 12h4" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'heavy':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <polygon points="12,3 20,8 20,16 12,21 4,16 4,8" stroke={color} strokeWidth="2" fill="rgba(255,122,24,0.18)" />
          <circle cx="12" cy="12" r="3.5" fill={color} />
        </svg>
      );
    case 'overclock':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M13 2 5 13h6l-1 9 9-12h-6l0-8Z" stroke={color} strokeWidth="2" fill="rgba(250,204,21,0.18)" strokeLinejoin="round" />
        </svg>
      );
    case 'vitality':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M12 20.5 4.6 13.3C2.6 11.3 2.6 8 4.6 6c1.9-1.9 5-1.9 6.9 0l.5.5.5-.5c1.9-1.9 5-1.9 6.9 0 2 2 2 5.3 0 7.3L12 20.5Z"
            stroke={color}
            strokeWidth="2"
            fill="rgba(255,42,95,0.2)"
          />
          <path d="M12 9v6M9 12h6" stroke="#fff1f2" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
}

export function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
      <path
        d="M11 5 6 9H3v6h3l5 4V5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {muted ? (
        <path d="m16 9 5 6M21 9l-5 6" stroke="#ff2a5f" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <>
          <path d="M15.5 8.8a4.5 4.5 0 0 1 0 6.4" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
          <path d="M18.3 6a8.2 8.2 0 0 1 0 12" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
      <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" />
      <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" />
    </svg>
  );
}

export function TitleEmblemSvg() {
  return (
    <svg
      viewBox="0 0 520 116"
      className="w-full max-w-[490px] h-auto"
      role="img"
      aria-label="NEON CRYPT"
    >
      {/* Left geometric cyber crest */}
      <g transform="translate(8, 14)">
        <polygon
          points="42,2 80,22 80,64 42,84 4,64 4,22"
          fill="#0f172a"
          stroke="#2dd4bf"
          strokeWidth="2.5"
        />
        <polygon
          points="42,16 66,30 66,56 42,70 18,56 18,30"
          fill="#1b0a14"
          stroke="#ff2a5f"
          strokeWidth="2"
        />
        <polygon points="42,28 54,43 42,58 30,43" fill="#38bdf8" />
        <circle cx="42" cy="43" r="4.5" fill="#090b10" />
      </g>

      {/* Crisp display typography lockup */}
      <text
        x="108"
        y="68"
        fill="#f8fafc"
        fontFamily="'Barlow Condensed', system-ui, sans-serif"
        fontWeight="800"
        fontSize="68"
        letterSpacing="4"
      >
        NEON CRYPT
      </text>

      {/* Architectural accent line under wordmark */}
      <line x1="108" y1="84" x2="380" y2="84" stroke="#2dd4bf" strokeWidth="2.5" />
      <line x1="390" y1="84" x2="438" y2="84" stroke="#ff2a5f" strokeWidth="2.5" />

      <text
        x="108"
        y="106"
        fill="#94a3b8"
        fontFamily="'JetBrains Mono', monospace"
        fontWeight="600"
        fontSize="13"
        letterSpacing="3.5"
      >
        TWIN-STICK CYBER-DUNGEON ROGUELIKE
      </text>
    </svg>
  );
}

export function ShardIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} shrink-0`} fill="none" aria-hidden="true">
      <polygon
        points="12,2 20,12 12,22 4,12"
        fill="#064e3b"
        stroke="#34d399"
        strokeWidth="2"
      />
      <polygon points="12,6 16,12 12,18 8,12" fill="#a7f3d0" />
    </svg>
  );
}

export function ShieldSocketIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="none" aria-hidden="true">
      <polygon
        points="12,2 20,6.5 20,15.5 12,22 4,15.5 4,6.5"
        fill={active ? '#083344' : '#0b101b'}
        stroke={active ? '#22d3ee' : '#334155'}
        strokeWidth="1.9"
      />
      {active && <polygon points="12,6.5 16.5,9.2 16.5,14.2 12,17.5 7.5,14.2 7.5,9.2" fill="#22d3ee" />}
    </svg>
  );
}

export function WeaponIcon({
  id,
  color,
  className = 'w-5 h-5',
}: {
  id: WeaponId;
  color: string;
  className?: string;
}) {
  switch (id) {
    case 'pulse':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="3" y="9" width="16" height="5" rx="1" stroke={color} strokeWidth="2" />
          <path d="M8 14v5M19 11.5h3" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'scatter_blaster':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="3" y="10" width="11" height="5" rx="1" stroke={color} strokeWidth="2" />
          <path d="M16 7l5-2M16 12h6M16 17l5 2" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'railgun':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M2 10h19M2 14h15M7 14v5" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <path d="M16 7l5 5-5 5" stroke="#e0f2fe" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'plasma_smg':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="3" y="10" width="12" height="4" rx="1" stroke={color} strokeWidth="2" />
          <path d="M7 7h3M14 7h3M7 17h3M14 17h3" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M17 12l3 2" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'plasma_launcher':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="3" y="8" width="12" height="8" rx="2" stroke={color} strokeWidth="2" />
          <circle cx="18.5" cy="12" r="3.2" fill={color} />
          <path d="M7 16v4" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'ricochet_disc':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="5" stroke={color} strokeWidth="2" />
          <circle cx="12" cy="12" r="2" fill={color} />
          <path d="M3 12h18" stroke="#64748b" strokeWidth="1.4" strokeDasharray="4 4" strokeLinecap="round" />
          <path d="M21 9l4 4M21 15l4-4" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'arc_cannon':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="11" y="3" width="2" height="6" fill={color} />
          <path d="M6 16Q3 10 12 8T18 16" stroke={color} strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <path d="M18 8Q21 4 12 6T6 8" stroke={color} strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'sonic_wave':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="1.2" fill={color} />
          <path d="M12 12A9 9 0 0 1 21 12" stroke={color} strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <path d="M12 12A6 6 0 0 1 18 12" stroke={color} strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <path d="M3 12h6M15 12h6" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
  }
}
