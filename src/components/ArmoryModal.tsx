import { useState, useEffect, useMemo, useRef } from 'react';
import { DEFAULT_KEYBINDS, formatKeyCode, KeyBinds, Language } from '../game/settings';
import { getStrings } from '../game/i18n';
import { BESTIARY_ENTRIES, createBestiaryPreviewEntity } from '../game/entities';
import { renderEnemyPreview } from '../game/renderer';
import { WEAPON_CATALOG } from '../game/weapons';
import { WeaponId, EnemyEntity, EnemyKind, BossId } from '../game/types';
import { WeaponIcon } from './Icons';

interface ArmoryModalProps {
  open: boolean;
  language: Language;
  keybinds?: KeyBinds;
  onClose: () => void;
  onPlayHover: () => void;
  onPlayClick: () => void;
}

type ArmoryTab = 'weapons' | 'enemies' | 'controls';

const ENEMY_ACCENT_COLORS: Record<EnemyKind, string> = {
  rusher: '#f43f5e',     // rose-500
  sniper: '#38bdf8',     // sky-400
  shotgunner: '#fb923c', // orange-400
  orbiter: '#34d399',    // emerald-400
  shieldbearer: '#22d3ee', // cyan-400
  predictor: '#a855f7',  // purple-500
  hex_caster: '#e879f9', // fuchsia-400
  chispa: '#22d3ee',
  artillero: '#fb923c',
  blindado: '#94a3b8',
  sombra: '#a855f7',
  devorador: '#ec4899',
  eco: '#2dd4bf',
  boss: '#facc15',       // amber-400
};

const BOSS_ACCENT_COLORS: Record<BossId, string> = {
  warden: '#facc15',
  ibera_lord: '#06b6d4',
  nameless: '#e879f9',
};

export function ArmoryModal({
  open,
  language,
  keybinds = DEFAULT_KEYBINDS,
  onClose,
  onPlayHover,
  onPlayClick,
}: ArmoryModalProps) {
  const [activeTab, setActiveTab] = useState<ArmoryTab>('weapons');

  const t = getStrings(language).armory;

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onPlayClick();
        onClose();
      } else if (e.key === 'ArrowLeft' && !e.repeat) {
        e.preventDefault();
        onPlayClick();
        setActiveTab((prev) => {
          if (prev === 'controls') return 'enemies';
          if (prev === 'enemies') return 'weapons';
          return 'controls';
        });
      } else if (e.key === 'ArrowRight' && !e.repeat) {
        e.preventDefault();
        onPlayClick();
        setActiveTab((prev) => {
          if (prev === 'weapons') return 'enemies';
          if (prev === 'enemies') return 'controls';
          return 'weapons';
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open, onPlayClick, onClose]);

  const commonEntries = useMemo(() => BESTIARY_ENTRIES.filter((entry) => !entry.isBoss), []);
  const bossEntries = useMemo(() => BESTIARY_ENTRIES.filter((entry) => entry.isBoss), []);
  const previewEntitiesRef = useRef<Map<string, EnemyEntity>>(new Map());
  const previewCanvasesRef = useRef<Map<string, HTMLCanvasElement>>(new Map());

  useEffect(() => {
    if (!open || activeTab !== 'enemies') return;

    const entities = previewEntitiesRef.current;
    for (let i = 0; i < BESTIARY_ENTRIES.length; i++) {
      const entry = BESTIARY_ENTRIES[i];
      if (!entities.has(entry.key)) {
        entities.set(entry.key, createBestiaryPreviewEntity(entry.kind, entry.bossId));
      }
    }

    let rafId = 0;
    const startMs = performance.now();

    const drawPreviews = (now: number) => {
      const t = (now - startMs) / 1000;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      for (let i = 0; i < BESTIARY_ENTRIES.length; i++) {
        const entry = BESTIARY_ENTRIES[i];
        const canvas = previewCanvasesRef.current.get(entry.key);
        const entity = entities.get(entry.key);
        if (!canvas || !entity) continue;

        const cssW = canvas.clientWidth || 72;
        const cssH = canvas.clientHeight || 72;
        const targetW = Math.round(cssW * dpr);
        const targetH = Math.round(cssH * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        entity.angle = entry.isBoss ? t * 0.72 : t * 0.95;
        entity.aimAngle = entity.shieldArc > 0 ? entity.angle + Math.sin(t * 1.4) * 0.32 : entity.angle;
        const accent = entry.bossId ? BOSS_ACCENT_COLORS[entry.bossId] : ENEMY_ACCENT_COLORS[entry.kind];
        renderEnemyPreview(ctx, cssW, cssH, entity, t, accent);
      }

      rafId = window.requestAnimationFrame(drawPreviews);
    };

    rafId = window.requestAnimationFrame(drawPreviews);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [open, activeTab]);

  if (!open) return null;

  const registerCanvas = (key: string) => (el: HTMLCanvasElement | null) => {
    if (el) {
      previewCanvasesRef.current.set(key, el);
    } else {
      previewCanvasesRef.current.delete(key);
    }
  };

  const boundSet = new Set(Object.values(keybinds));
  const arrowsFree =
    !boundSet.has('ArrowUp') &&
    !boundSet.has('ArrowDown') &&
    !boundSet.has('ArrowLeft') &&
    !boundSet.has('ArrowRight');
  const shiftFree = !boundSet.has('ShiftLeft') && !boundSet.has('ShiftRight');

  const moveKeys = `${formatKeyCode(keybinds.moveUp, language)} / ${formatKeyCode(keybinds.moveLeft, language)} / ${formatKeyCode(keybinds.moveDown, language)} / ${formatKeyCode(keybinds.moveRight, language)}`;
  const controlRows: Array<{ action: string; keys: string }> = [
    {
      action: t.controls[0]?.action ?? 'Move',
      keys: arrowsFree ? `${moveKeys} / ${t.arrowsLabel}` : moveKeys,
    },
    t.controls[1],
    {
      action: t.controls[2]?.action ?? 'Reload',
      keys: formatKeyCode(keybinds.reload, language),
    },
    {
      action: t.controls[3]?.action ?? 'Switch Weapon',
      keys: `${formatKeyCode(keybinds.prevWeapon, language)} / ${formatKeyCode(keybinds.nextWeapon, language)} / 1-2`,
    },
    {
      action: t.controls[4]?.action ?? 'Dash',
      keys: shiftFree ? `${formatKeyCode(keybinds.dash, language)} / ${t.shiftLabel}` : formatKeyCode(keybinds.dash, language),
    },
    {
      action: t.controls[5]?.action ?? 'Interact',
      keys: formatKeyCode(keybinds.interact, language),
    },
    {
      action: t.controls[6]?.action ?? 'Pause',
      keys: `${formatKeyCode(keybinds.pause, language)} / Esc`,
    },
    {
      action: t.controls[7]?.action ?? 'Mute',
      keys: formatKeyCode(keybinds.mute, language),
    },
    ...t.controls.slice(8),
  ].filter(Boolean);

  const weaponIds: WeaponId[] = [
    'pulse',
    'scatter_blaster',
    'railgun',
    'plasma_smg',
    'plasma_launcher',
    'ricochet_disc',
    'arc_cannon',
    'sonic_wave',
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
      <div className="cyber-panel w-full max-w-4xl max-h-[calc(100dvh-1.5rem)] flex flex-col rounded-lg overflow-hidden border border-sky-500/30 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-sky-500/20 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse" />
            <h2 className="text-xl font-bold tracking-wider font-display uppercase text-cyan-400">
              {t.title}
            </h2>
          </div>
          <button
            type="button"
            onMouseEnter={onPlayHover}
            onClick={() => {
              onPlayClick();
              onClose();
            }}
            className="p-1.5 rounded-md text-slate-400 hover:text-cyan-300 hover:bg-cyan-500/10 transition-colors"
            title={t.close}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
              <path d="M6 6l12 12M6 18L18 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Tabs Bar */}
        <div className="flex border-b border-sky-500/20 bg-slate-950/80 px-6 gap-2 pt-2">
          {[
            { id: 'weapons' as ArmoryTab, label: t.weaponsTab },
            { id: 'enemies' as ArmoryTab, label: t.enemiesTab },
            { id: 'controls' as ArmoryTab, label: t.controlsTab },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onMouseEnter={onPlayHover}
                onClick={() => {
                  onPlayClick();
                  setActiveTab(tab.id);
                }}
                className={`py-2.5 px-6 font-semibold text-xs tracking-wider uppercase transition-all border-b-2 ${
                  isActive
                    ? 'border-cyan-400 text-cyan-300 bg-cyan-500/10 shadow-sm'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/40'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto touch-pan-y p-6 custom-scrollbar">
          {/* Tab 1: Weapons */}
          {activeTab === 'weapons' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {weaponIds.map((id) => {
                const def = WEAPON_CATALOG[id];
                const localized = getStrings(language).weapons[id];
                const accent = def.accent || '#38bdf8';
                return (
                  <div
                    key={id}
                    className="p-4 rounded-lg bg-slate-950/70 border transition-all hover:bg-slate-900/80 flex flex-col justify-between"
                    style={{ borderColor: `${accent}40` }}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="p-2 rounded bg-slate-900/90 border"
                            style={{ borderColor: `${accent}60` }}
                          >
                            <WeaponIcon id={id} color={accent} className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="font-bold text-sm tracking-wide text-slate-100 font-display">
                              {localized?.name || def.name}
                            </div>
                            <div className="text-xs text-slate-400">{localized?.shortRole || def.shortRole}</div>
                          </div>
                        </div>
                        <div
                          className="px-2 py-1 rounded font-mono text-xs font-bold border"
                          style={{ color: accent, borderColor: `${accent}50`, backgroundColor: `${accent}15` }}
                        >
                          {t.dmg} {def.damage}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-800/80 font-mono text-xs text-slate-400">
                      <div>
                        {t.mag}: <span className="text-slate-200">{def.magSize}</span>
                      </div>
                      <div>
                        {t.reserve}:{' '}
                        <span className="text-slate-200">
                          {def.maxAmmo === null ? t.infinite : def.maxAmmo}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab 2: Enemies */}
          {activeTab === 'enemies' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {commonEntries.map((entry) => {
                const enemyInfo = t.enemies[entry.kind];
                const accent = ENEMY_ACCENT_COLORS[entry.kind];
                return (
                  <div
                    key={entry.key}
                    data-bestiary-card={entry.key}
                    className="p-3.5 rounded-lg bg-slate-950/70 border transition-all hover:bg-slate-900/80 flex items-center gap-3.5"
                    style={{ borderColor: `${accent}45` }}
                  >
                    <div
                      className="w-[72px] h-[72px] shrink-0 rounded-md bg-slate-900/85 border border-slate-800/90 flex items-center justify-center overflow-hidden"
                      style={{ boxShadow: `inset 0 0 18px ${accent}1a` }}
                    >
                      <canvas
                        ref={registerCanvas(entry.key)}
                        className="w-[72px] h-[72px] block"
                        aria-hidden="true"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-bold text-sm tracking-wide text-slate-100 font-display uppercase truncate">
                          {enemyInfo?.name || entry.kind}
                        </div>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700/80 text-slate-300 shrink-0">
                          {t.floorLabel} {entry.floor}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mt-1 leading-relaxed">
                        {enemyInfo?.role || ''}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] font-mono text-slate-400">
                        <span>
                          {t.hpLabel}: <strong className="text-emerald-300">{entry.hp}</strong>
                        </span>
                        <span>
                          {t.dmg}: <strong className="text-rose-300">{entry.damage} (0.5 ♥)</strong>
                        </span>
                        {entry.ecoSplitHp && (
                          <span className="text-teal-300">
                            {t.ecoSplitFmt.replace('{hp}', String(entry.ecoSplitHp))}
                          </span>
                        )}
                        {entry.scalesWithFloor && (
                          <span className="text-slate-500">
                            {entry.floor === 1 ? t.scalesFloor1Note : t.scalesFloor2Note}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              {bossEntries.map((entry) => {
                const bossId = entry.bossId ?? 'warden';
                const bossInfo = t.bosses[bossId];
                const accent = BOSS_ACCENT_COLORS[bossId];
                return (
                  <div
                    key={entry.key}
                    data-bestiary-card={entry.key}
                    className="p-4 rounded-lg bg-slate-950/85 border transition-all hover:bg-slate-900/90 flex items-center gap-4 md:col-span-2"
                    style={{ borderColor: `${accent}60` }}
                  >
                    <div
                      className="w-[88px] h-[88px] shrink-0 rounded-md bg-slate-900/90 border border-slate-800 flex items-center justify-center overflow-hidden"
                      style={{ boxShadow: `inset 0 0 22px ${accent}24` }}
                    >
                      <canvas
                        ref={registerCanvas(entry.key)}
                        className="w-[88px] h-[88px] block"
                        aria-hidden="true"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm tracking-wide text-slate-100 font-display uppercase">
                            {bossInfo.name}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">
                            · {bossInfo.subtitle}
                          </span>
                        </div>
                        <span
                          className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 border uppercase"
                          style={{ borderColor: `${accent}66`, color: accent }}
                        >
                          {t.bossTag} · {t.floorLabel} {entry.floor}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                        {bossInfo.role}
                      </div>
                      <div className="flex flex-wrap items-center gap-4 mt-2.5 text-[11px] font-mono text-slate-400">
                        <span>
                          {t.hpLabel}: <strong className="text-emerald-300">{entry.hp}</strong>
                        </span>
                        <span>
                          {t.dmg}: <strong className="text-rose-300">{entry.damage} (0.5 ♥)</strong>
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab 3: Controls */}
          {activeTab === 'controls' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-3xl mx-auto">
              {controlRows.map((ctrl, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3.5 rounded-lg bg-slate-950/70 border border-slate-800 hover:border-slate-700 transition-colors"
                >
                  <span className="text-sm text-slate-300 font-medium">{ctrl.action}</span>
                  <span className="px-2.5 py-1 rounded bg-slate-900 border border-slate-700 font-mono text-xs text-cyan-300 shadow-sm">
                    {ctrl.keys}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-4 border-t border-sky-500/20 bg-slate-950/80">
          <button
            type="button"
            onMouseEnter={onPlayHover}
            onClick={() => {
              onPlayClick();
              onClose();
            }}
            className="py-2 px-6 rounded text-xs font-bold uppercase tracking-wider text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition-all shadow-lg shadow-cyan-400/20"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}
