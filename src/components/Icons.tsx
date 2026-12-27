import type { UpgradeId, WeaponId, OffhandRelicId } from '../game/types';

export function HeartSocketIcon({
  state,
  className = 'w-6 h-6 shrink-0',
}: {
  state: 'full' | 'half' | 'empty';
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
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
    case 'explosive_rounds':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="m12 2 2.4 5.4L20 6l-3 5.2L21 16l-5.6-.4L12 21l-2.4-5.4L4 16l3-4.8L4 6l5.6 1.4L12 2Z"
            stroke={color}
            strokeWidth="1.8"
            fill="rgba(249,115,22,0.2)"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="2.6" fill={color} />
        </svg>
      );
    case 'chain_lightning':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M4 13 9 7l3 6 4-7 4 11" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="4" cy="13" r="2" fill={color} />
          <circle cx="20" cy="17" r="2" fill={color} />
        </svg>
      );
    case 'cryo_rounds':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2.8" fill="rgba(125,211,252,0.35)" stroke={color} strokeWidth="1.5" />
        </svg>
      );
    case 'shield_siphon':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M12 3 5 6v5.5C5 16.3 8 19.7 12 21c4-1.3 7-4.7 7-9.5V6l-7-3Z"
            stroke={color}
            strokeWidth="1.9"
            fill="rgba(52,211,153,0.18)"
            strokeLinejoin="round"
          />
          <path d="M12 8.5v7M8.5 12h7" stroke="#d1fae5" strokeWidth="2" strokeLinecap="round" />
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
        fontFamily="'Pixelify Sans', monospace"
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
        fontFamily="'Pixelify Sans', monospace"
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

export function ShieldSocketIcon({
  active,
  className = 'w-5 h-5 shrink-0',
}: {
  active: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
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
  if (id === 'smg') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <rect x="4" y="8" width="12" height="5" stroke={color} strokeWidth="2" />
        <path d="M16 10h4M9 13v6M12 13v4" stroke={color} strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'shotgun') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path d="M2 15l4-3h15v4H8l-3 2H2v-3z" stroke={color} strokeWidth="2" strokeLinejoin="round" />
        <path d="M13 11V9h5" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'rail') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path d="M2 10h8v4H2z" stroke={color} strokeWidth="2" />
        <path d="M10 8.5h12M10 15.5h12M11 12h10" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'plasma_blaster') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <rect x="3" y="7" width="14" height="9" rx="2" stroke={color} strokeWidth="2" />
        <circle cx="10" cy="11.5" r="2.5" fill={color} />
        <path d="M17 8h4v7h-4z" stroke={color} strokeWidth="2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="3" y="9" width="16" height="5" rx="1" stroke={color} strokeWidth="2" />
      <path d="M8 14v5M19 11.5h3" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function RelicIcon({
  id,
  color,
  className = 'w-5 h-5',
}: {
  id: OffhandRelicId;
  color: string;
  className?: string;
}) {
  switch (id) {
    case 'healing_potion':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="9.5" y="3" width="5" height="4" rx="1" fill="#92400e" stroke={color} strokeWidth="1.4" />
          <path d="M9 7h6l3 6a6 6 0 1 1-12 0l3-6Z" fill={`${color}30`} stroke={color} strokeWidth="2" strokeLinejoin="round" />
          <path d="M12 11v6M9 14h6" stroke="#ffe4e6" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'aegis_core':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <polygon points="12,2.5 20,7 19,15 12,21.5 5,15 4,7" fill={`${color}2c`} stroke={color} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="12,7 16,9.8 15.4,14.2 12,17.2 8.6,14.2 8,9.8" stroke="#e0f2fe" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="2.1" fill="#e0f2fe" />
        </svg>
      );
    case 'immortality_totem':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M3 10.5 8 11.5M21 10.5 16 11.5M4.5 13 8 13M19.5 13 16 13" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <polygon points="12,3 16,7 15,17 12,21 9,17 8,7" fill={`${color}38`} stroke={color} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="10.2" cy="8.5" r="1.1" fill="#34d399" />
          <circle cx="13.8" cy="8.5" r="1.1" fill="#34d399" />
          <polygon points="12,11.5 14,14.5 12,17 10,14.5" fill="#fef08a" />
        </svg>
      );
    case 'emp_pulse':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="7" fill={`${color}2e`} stroke={color} strokeWidth="2" />
          <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <path d="m13 7.5-4 5h3l-1 4 4-5h-3l1-4Z" fill="#f5d0fe" />
        </svg>
      );
  }
}
