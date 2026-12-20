import { useState } from 'react';
import { Bus, Check, Moon, Palette, Sun, Sunset, Wrench, X } from 'lucide-react';
import {
  BUS_MODELS,
  LIVERIES,
  SKY_PRESETS,
  UPGRADES,
  type BusModelId,
  type LiveryId,
  type SkyPreset,
  type UpgradeKey,
  type UpgradeLevels,
} from '../game/types';

interface ShopModalProps {
  cash: number;
  selectedBus: BusModelId;
  ownedBuses: BusModelId[];
  upgrades: UpgradeLevels;
  livery: LiveryId;
  skyPreset: SkyPreset;
  tripsCompleted: number;
  toastText?: string | null;
  onBuyOrSelectBus: (id: BusModelId) => void;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onSelectLivery: (id: LiveryId) => void;
  onSelectSky: (preset: SkyPreset) => void;
  onClose: () => void;
}

type GarageTab = 'buses' | 'upgrades' | 'paint';

export function ShopModal({
  cash,
  selectedBus,
  ownedBuses,
  upgrades,
  livery,
  skyPreset,
  tripsCompleted,
  toastText,
  onBuyOrSelectBus,
  onBuyUpgrade,
  onSelectLivery,
  onSelectSky,
  onClose,
}: ShopModalProps) {
  const [tab, setTab] = useState<GarageTab>('buses');

  const skyIcon = (id: SkyPreset) =>
    id === 'morning' ? (
      <Sun className="h-3.5 w-3.5 text-amber-300" />
    ) : id === 'golden' ? (
      <Sunset className="h-3.5 w-3.5 text-orange-300" />
    ) : (
      <Moon className="h-3.5 w-3.5 text-sky-300" />
    );

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#09121b]/70 p-2.5 sm:p-5">
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-2xl border border-white/20 bg-[#101c28] p-4 text-white shadow-2xl">
        {/* Header with Cash Balance */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight">Bus Garage & Shop</h2>
            <p className="text-[11px] text-sky-200/80">
              {tripsCompleted} trips completed · Buy new buses & upgrade
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-emerald-500/20 px-3 py-1.5 font-mono text-sm font-black text-emerald-300 ring-1 ring-emerald-400/40">
              ${cash}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-white/10 p-2 text-white hover:bg-white/20 active:scale-95"
              aria-label="Close Garage"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Inline feedback banner for purchases & insufficient cash */}
        {toastText && (
          <div className="mb-2.5 rounded-xl border border-[#f8cb5e]/50 bg-[#f8cb5e]/15 px-3 py-1.5 text-center text-xs font-extrabold text-[#f8cb5e]">
            {toastText}
          </div>
        )}

        {/* Tab Bar */}
        <div className="mb-3 grid grid-cols-3 gap-1.5 rounded-xl bg-white/5 p-1">
          <button
            type="button"
            onClick={() => setTab('buses')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition-colors ${
              tab === 'buses' ? 'bg-[#2563a8] text-white' : 'text-white/75 hover:bg-white/10'
            }`}
          >
            <Bus className="h-3.5 w-3.5" />
            <span>Buses</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('upgrades')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition-colors ${
              tab === 'upgrades' ? 'bg-[#2563a8] text-white' : 'text-white/75 hover:bg-white/10'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>Upgrades</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('paint')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition-colors ${
              tab === 'paint' ? 'bg-[#2563a8] text-white' : 'text-white/75 hover:bg-white/10'
            }`}
          >
            <Palette className="h-3.5 w-3.5" />
            <span>Paint & Sky</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="mb-3 flex-1 overflow-y-auto pr-0.5">
          {tab === 'buses' && (
            <div className="grid grid-cols-2 gap-2">
              {BUS_MODELS.map((b) => {
                const owned = ownedBuses.includes(b.id);
                const active = selectedBus === b.id;
                const canAfford = cash >= b.price;
                return (
                  <div
                    key={b.id}
                    className={`flex flex-col justify-between gap-2 rounded-xl border p-2.5 ${
                      active
                        ? 'border-[#f8cb5e] bg-[#1a3048]'
                        : 'border-white/15 bg-white/5'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-extrabold text-white">{b.name}</span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                          {b.seats} seats
                        </span>
                      </div>
                      <div className="mt-1.5 grid grid-cols-3 gap-1 text-[10px] text-sky-100/80">
                        <div>Spd {Math.round(b.speedMult * 100)}%</div>
                        <div>Trn {Math.round(b.turnMult * 100)}%</div>
                        <div className="text-emerald-300 font-bold">
                          {Math.round(b.payoutMult * 100)}% $
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onBuyOrSelectBus(b.id)}
                      className={`flex w-full items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-extrabold active:scale-95 ${
                        active
                          ? 'bg-[#f8cb5e] text-[#101c28]'
                          : owned
                            ? 'bg-[#2563a8] text-white hover:bg-[#3174bf]'
                            : canAfford
                              ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                              : 'bg-white/10 text-white/45'
                      }`}
                    >
                      {active ? (
                        <>
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                          Selected
                        </>
                      ) : owned ? (
                        'Drive Bus'
                      ) : (
                        `Buy $${b.price}`
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'upgrades' && (
            <div className="flex flex-col gap-2">
              {UPGRADES.map((u) => {
                const lvl = upgrades[u.key];
                const maxed = lvl >= 3;
                const cost = maxed ? 0 : u.costs[lvl];
                const canAfford = cash >= cost;
                return (
                  <div
                    key={u.key}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/15 bg-white/5 p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-white">{u.label}</span>
                        <span className="text-[10px] font-bold text-amber-300">Lv {lvl}/3</span>
                      </div>
                      <p className="text-[10px] text-sky-100/70">{u.desc}</p>
                      <div className="mt-1.5 flex gap-1">
                        {[0, 1, 2].map((i) => (
                          <div
                            key={i}
                            className={`h-1.5 flex-1 rounded-full ${
                              i < lvl ? 'bg-[#f8cb5e]' : 'bg-white/15'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={maxed}
                      onClick={() => onBuyUpgrade(u.key)}
                      className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold active:scale-95 ${
                        maxed
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : canAfford
                            ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                            : 'bg-white/10 text-white/45'
                      }`}
                    >
                      {maxed ? 'MAX' : `$${cost}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'paint' && (
            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">
                Coach Paint (Free)
              </p>
              <div className="mb-3 grid grid-cols-3 gap-2">
                {LIVERIES.map((item) => {
                  const active = item.id === livery;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectLivery(item.id)}
                      className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-center active:scale-95 ${
                        active ? 'border-[#f8cb5e] bg-white/15' : 'border-white/15 bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      <div
                        className="relative flex h-7 w-full items-center justify-center overflow-hidden rounded-lg border border-black/30"
                        style={{ backgroundColor: item.bodyHex }}
                      >
                        <div className="h-1.5 w-full" style={{ backgroundColor: item.stripeHex }} />
                        {active && (
                          <div className="absolute right-1 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#101c28] text-[#f8cb5e]">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </div>
                        )}
                      </div>
                      <span className="text-[10px] font-semibold leading-tight text-white/95">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">
                Time of Day
              </p>
              <div className="grid grid-cols-3 gap-2">
                {SKY_PRESETS.map((sky) => {
                  const active = sky.id === skyPreset;
                  return (
                    <button
                      key={sky.id}
                      type="button"
                      onClick={() => onSelectSky(sky.id)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold active:scale-95 ${
                        active
                          ? 'border-[#f8cb5e] bg-[#2563a8] text-white'
                          : 'border-white/15 bg-white/5 text-white/85 hover:bg-white/10'
                      }`}
                    >
                      {skyIcon(sky.id)}
                      <span>{sky.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl bg-[#e35d28] py-2.5 text-sm font-extrabold text-white shadow-lg hover:bg-[#f06932] active:scale-95"
        >
          Back to Driving
        </button>
      </div>
    </div>
  );
}
