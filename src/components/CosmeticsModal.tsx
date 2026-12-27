import { useEffect, useRef, useState } from 'react';
import {
  buyMetaPerk,
  buyOrEquipMonsterSkin,
  buyOrEquipPlayerSkin,
  CosmeticsSaveData,
  getMetaPerkNextCost,
  loadCosmetics,
  META_PERKS,
  MONSTER_SKINS,
  PLAYER_SKINS,
} from '../game/cosmetics';
import { getStrings } from '../game/i18n';
import { Language } from '../game/settings';
import { drawSpriteAsset, getAnimationFrameIndex, getSpriteFrameAsset, getSpriteSpec, SpriteEntityKey } from '../game/sprites';

export interface CosmeticsModalProps {
  open: boolean;
  language: Language;
  onClose: () => void;
  onCosmeticsChange: (data: CosmeticsSaveData) => void;
  onPlayHover: () => void;
  onPlayClick: () => void;
}

type ShopTab = 'hero' | 'monsters' | 'perks';

function SkinPreview({
  spriteKey,
  filter,
  auraColor,
}: {
  spriteKey: SpriteEntityKey;
  filter: string;
  auraColor?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let t = 0;
    let last = performance.now();
    const spec = getSpriteSpec(spriteKey);

    const draw = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      t += dt;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (auraColor && auraColor !== 'transparent') {
        ctx.fillStyle = auraColor;
        ctx.beginPath();
        ctx.arc(canvas.width / 2, canvas.height / 2 + 2, 26, 0, Math.PI * 2);
        ctx.fill();
      }

      const frame = getAnimationFrameIndex(t, Math.max(2, spec.fps * 0.65), spec.frameCount);
      const asset = getSpriteFrameAsset(spriteKey, frame);
      if (asset) {
        const size = 60;
        const bob = Math.sin(t * 4) * 2.5;
        ctx.save();
        if (filter && filter !== 'none' && 'filter' in ctx) {
          ctx.filter = filter;
        }
        drawSpriteAsset(ctx, asset, canvas.width / 2, canvas.height / 2 + bob, size, size);
        ctx.restore();
      }
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [spriteKey, filter, auraColor]);

  return (
    <canvas
      ref={ref}
      width={72}
      height={72}
      className="w-[72px] h-[72px] rounded bg-[#0c0716] border-2 border-[#463663] shrink-0"
      style={{ imageRendering: 'pixelated' }}
    />
  );
}

export function CosmeticsModal({
  open,
  language,
  onClose,
  onCosmeticsChange,
  onPlayHover,
  onPlayClick,
}: CosmeticsModalProps) {
  const [tab, setTab] = useState<ShopTab>('hero');
  const [data, setData] = useState<CosmeticsSaveData>(() => loadCosmetics());
  const strings = getStrings(language).cosmetics;

  useEffect(() => {
    if (!open) return;
    setData(loadCosmetics());
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onPlayClick();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, onPlayClick]);

  if (!open) return null;

  const tabs: ReadonlyArray<{ id: ShopTab; label: string }> = [
    { id: 'hero', label: strings.tabPlayerSkins },
    { id: 'monsters', label: strings.tabMonsterSkins },
    { id: 'perks', label: strings.tabPerks },
  ];

  return (
    <div
      data-testid="cosmetics-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#06030d]/85 backdrop-blur-sm select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onPlayClick();
          onClose();
        }
      }}
    >
      <div className="cyber-panel w-full max-w-3xl max-h-[88vh] flex flex-col rounded-lg border-4 border-[#6e5c94] bg-[#160f26] text-[#f5eedc] overflow-hidden shadow-[0_12px_0_#06030d]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#201636] border-b-4 border-[#3c2d5c]">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-wider text-[#fde047] hud-text-shadow uppercase">
              {strings.title}
            </h2>
            <p className="text-xs text-[#cbbfe3] mt-0.5">{strings.subtitle}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 rounded bg-[#0c0716] border-2 border-[#fbbf24] flex items-center gap-2">
              <span className="inline-block w-3.5 h-3.5 rounded-full bg-[#fbbf24] border-2 border-[#78350f]" />
              <span className="text-sm font-bold text-[#fde047] tabular-nums">
                {data.coins}
              </span>
              <span className="text-[10px] text-[#e8dfce] uppercase hidden sm:inline">
                {strings.coinsLabel}
              </span>
            </div>
            <button
              type="button"
              onMouseEnter={onPlayHover}
              onClick={() => {
                onPlayClick();
                onClose();
              }}
              className="retro-btn retro-btn-stone px-3 py-1.5 rounded text-xs font-bold uppercase cursor-pointer"
            >
              {strings.close}
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 px-5 pt-3 pb-2 bg-[#120b20] border-b-2 border-[#32274a]">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              data-testid={`cosmetics-tab-${t.id}`}
              onMouseEnter={onPlayHover}
              onClick={() => {
                onPlayClick();
                setTab(t.id);
              }}
              className={`retro-btn px-4 py-1.5 rounded text-xs sm:text-sm font-bold uppercase cursor-pointer ${
                tab === t.id ? 'retro-btn-primary' : 'retro-btn-stone'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {tab === 'hero' &&
            PLAYER_SKINS.map((skin) => {
              const owned = data.ownedPlayerSkins.includes(skin.id);
              const equipped = data.equippedPlayerSkin === skin.id;
              const loc = strings.playerSkins[skin.id];
              const canAfford = data.coins >= skin.cost;
              return (
                <div
                  key={skin.id}
                  data-testid={`player-skin-${skin.id}`}
                  className="p-3 rounded-md bg-[#1d1430] border-2 flex items-center gap-3 shadow-[0_4px_0_#090512]"
                  style={{ borderColor: equipped ? '#fde047' : owned ? skin.accent : '#463663' }}
                >
                  <SkinPreview spriteKey="player" filter={skin.bodyFilter} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold uppercase truncate" style={{ color: skin.accent }}>
                      {loc.name}
                    </div>
                    <p className="text-[11px] text-[#cbbfe3] leading-snug mt-0.5">{loc.desc}</p>
                    <button
                      type="button"
                      disabled={equipped || (!owned && !canAfford)}
                      onMouseEnter={onPlayHover}
                      onClick={() => {
                        const res = buyOrEquipPlayerSkin(skin.id);
                        if (res.ok) {
                          onPlayClick();
                          setData(res.data);
                          onCosmeticsChange(res.data);
                        }
                      }}
                      className={`mt-2 retro-btn px-3 py-1 rounded text-[11px] font-bold uppercase cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        equipped ? 'bg-emerald-800 border-emerald-300 text-emerald-100' : owned ? 'retro-btn-stone' : 'retro-btn-primary'
                      }`}
                    >
                      {equipped ? strings.equipped : owned ? strings.equip : `${strings.buy} · ${skin.cost}`}
                    </button>
                  </div>
                </div>
              );
            })}

          {tab === 'monsters' &&
            MONSTER_SKINS.map((skin) => {
              const owned = data.ownedMonsterSkins.includes(skin.id);
              const equipped = data.equippedMonsterSkin === skin.id;
              const loc = strings.monsterSkins[skin.id];
              const canAfford = data.coins >= skin.cost;
              return (
                <div
                  key={skin.id}
                  data-testid={`monster-skin-${skin.id}`}
                  className="p-3 rounded-md bg-[#1d1430] border-2 flex items-center gap-3 shadow-[0_4px_0_#090512]"
                  style={{ borderColor: equipped ? '#fde047' : owned ? skin.accent : '#463663' }}
                >
                  <SkinPreview spriteKey="rusher" filter={skin.bodyFilter} auraColor={skin.auraColor} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold uppercase truncate" style={{ color: skin.accent }}>
                      {loc.name}
                    </div>
                    <p className="text-[11px] text-[#cbbfe3] leading-snug mt-0.5">{loc.desc}</p>
                    <button
                      type="button"
                      disabled={equipped || (!owned && !canAfford)}
                      onMouseEnter={onPlayHover}
                      onClick={() => {
                        const res = buyOrEquipMonsterSkin(skin.id);
                        if (res.ok) {
                          onPlayClick();
                          setData(res.data);
                          onCosmeticsChange(res.data);
                        }
                      }}
                      className={`mt-2 retro-btn px-3 py-1 rounded text-[11px] font-bold uppercase cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        equipped ? 'bg-emerald-800 border-emerald-300 text-emerald-100' : owned ? 'retro-btn-stone' : 'retro-btn-primary'
                      }`}
                    >
                      {equipped ? strings.equipped : owned ? strings.equip : `${strings.buy} · ${skin.cost}`}
                    </button>
                  </div>
                </div>
              );
            })}

          {tab === 'perks' &&
            META_PERKS.map((perk) => {
              const lvl = data.perkLevels[perk.id] ?? 0;
              const nextCost = getMetaPerkNextCost(perk.id, lvl);
              const loc = strings.perks[perk.id];
              const canAfford = nextCost !== null && data.coins >= nextCost;
              return (
                <div
                  key={perk.id}
                  data-testid={`meta-perk-${perk.id}`}
                  className="p-3.5 rounded-md bg-[#1d1430] border-2 flex flex-col justify-between gap-2 shadow-[0_4px_0_#090512]"
                  style={{ borderColor: lvl >= perk.maxLevel ? '#fde047' : perk.accent }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold uppercase" style={{ color: perk.accent }}>
                        {loc.name}
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#0c0716] border border-[#463663] text-[#f5eedc]">
                        {strings.levelFmt.replace('{lv}', String(lvl)).replace('{max}', String(perk.maxLevel))}
                      </span>
                    </div>
                    <p className="text-xs text-[#cbbfe3] mt-1">{loc.desc}</p>
                    <div className="flex gap-1.5 mt-2">
                      {Array.from({ length: perk.maxLevel }).map((_, i) => (
                        <span
                          key={i}
                          className="h-2 flex-1 rounded-[2px] border border-[#0a0514]"
                          style={{ backgroundColor: i < lvl ? perk.accent : '#2a203e' }}
                        />
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={nextCost === null || !canAfford}
                    onMouseEnter={onPlayHover}
                    onClick={() => {
                      const res = buyMetaPerk(perk.id);
                      if (res.ok) {
                        onPlayClick();
                        setData(res.data);
                        onCosmeticsChange(res.data);
                      }
                    }}
                    className={`retro-btn w-full py-1.5 rounded text-xs font-bold uppercase cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      nextCost === null ? 'bg-emerald-900 border-emerald-400 text-emerald-100' : 'retro-btn-primary'
                    }`}
                  >
                    {nextCost === null ? strings.maxed : `${strings.buy} · ${nextCost}`}
                  </button>
                </div>
              );
            })}
        </div>

        <div className="px-5 py-2.5 bg-[#120b20] border-t-2 border-[#32274a] text-[11px] text-[#b4a6cf] text-center">
          {strings.earnHint}
        </div>
      </div>
    </div>
  );
}
