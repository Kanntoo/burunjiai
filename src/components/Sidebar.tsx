import { useState } from 'react';
import {
  Camera,
  Flame,
  ImagePlus,
  MessageCircle,
  Pause,
  RotateCcw,
  Sun,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { ASSETS } from '../game/scenarios';
import { GameState, GameTab } from '../game/types';
import { formatFollowers, getReputationLabel, makeMonogram } from '../game/rules';
import { resizeImageFileToDataUrl } from '../utils/imageUpload';
import { Avatar } from './Avatar';

interface SidebarProps {
  state: GameState;
  activeTab: GameTab;
  unreadDmsCount: number;
  isBusy: boolean;
  muted: boolean;
  onSelectTab: (tab: GameTab) => void;
  onNextDay: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onUpdatePlayerAvatar: (avatarUrl: string) => void;
  onOpenProfile: (characterId: string) => void;
}

const TABS: Array<{ id: GameTab; label: string; icon: typeof Flame }> = [
  { id: 'feed', label: 'Feed', icon: Flame },
  { id: 'dms', label: 'DMs', icon: MessageCircle },
  { id: 'characters', label: 'Cast', icon: Users },
  { id: 'activities', label: 'Actions', icon: Zap },
  { id: 'career', label: 'Career', icon: Trophy },
];

export function Sidebar({
  state,
  activeTab,
  unreadDmsCount,
  isBusy,
  muted,
  onSelectTab,
  onNextDay,
  onToggleMute,
  onPause,
  onRestart,
  onUpdatePlayerAvatar,
  onOpenProfile,
}: SidebarProps) {
  const [editingAvatar, setEditingAvatar] = useState(false);
  const [avatarUrlInput, setAvatarUrlInput] = useState('');

  const repInfo = getReputationLabel(state.player.reputation);
  const repColor =
    repInfo.tier === 'beloved' || repInfo.tier === 'liked'
      ? 'bg-[#10B981]'
      : repInfo.tier === 'mixed'
      ? 'bg-[#F59E0B]'
      : 'bg-[#EF4444]';

  return (
    <>
      {/* Desktop Left Rail */}
      <aside className="hidden lg:flex flex-col w-[288px] shrink-0 sticky top-0 h-screen py-6 pr-5 border-r border-white/10 justify-between">
        <div className="space-y-6">
          {/* Brand Mark + Utility Icons */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <svg width="26" height="26" viewBox="0 0 48 48" fill="none" aria-hidden="true" className="shrink-0">
                <rect x="2" y="2" width="44" height="44" rx="12" fill="#141824" stroke="#FF3B5C" strokeWidth="2.5" />
                <path
                  d="M11 25H17L20.5 14L26 34L30 21L33 25H37"
                  stroke="#FF3B5C"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="font-display font-extrabold text-[15px] tracking-tight text-white whitespace-nowrap">
                STATUS: PULSE
              </span>
            </div>
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                title={muted ? 'Unmute (M)' : 'Mute (M)'}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={onPause}
                aria-label="Pause game"
                title="Pause (Esc / P)"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onRestart}
                aria-label="Switch universe"
                title="Switch universe"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Player Profile Summary */}
          <div className="bg-[#12151E] border border-white/10 rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div
                onClick={() => onOpenProfile('player')}
                className="flex items-center gap-3 min-w-0 cursor-pointer group"
              >
                <Avatar
                  src={state.player.avatarUrl}
                  name={state.player.name}
                  monogram={makeMonogram(state.player.name)}
                  size="md"
                  verified={state.player.followers >= 50_000}
                />
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-white truncate group-hover:text-[#FF3B5C] transition-colors">
                    {state.player.name}
                  </div>
                  <div className="text-xs text-[#9CA3AF] truncate">{state.player.handle}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingAvatar((p) => !p)}
                aria-label="Change your profile picture"
                title="Change profile picture"
                className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-[#9CA3AF] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>

            {editingAvatar && (
              <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#E5E7EB]">Change Profile Pic</span>
                  <button
                    type="button"
                    onClick={() => setEditingAvatar(false)}
                    aria-label="Close avatar picker"
                    className="text-[#9CA3AF] hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[ASSETS.avatarPlayer, ASSETS.avatarNova, ASSETS.avatarKrystof, ASSETS.avatarEliska].map((url) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => {
                        onUpdatePlayerAvatar(url);
                        setEditingAvatar(false);
                      }}
                      className="rounded-full border border-white/15 hover:border-[#FF3B5C] p-0.5 cursor-pointer"
                    >
                      <Avatar src={url} name="Preset" monogram="AV" size="sm" />
                    </button>
                  ))}
                  <label className="px-2 py-1 rounded-md bg-[#1E2333] hover:bg-[#2A3147] text-[11px] text-white inline-flex items-center gap-1 cursor-pointer">
                    <ImagePlus className="w-3 h-3 text-[#FF3B5C]" aria-hidden="true" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const dataUrl = await resizeImageFileToDataUrl(file, 400);
                          onUpdatePlayerAvatar(dataUrl);
                          setEditingAvatar(false);
                        } catch {
                          // Ignore invalid file
                        }
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!avatarUrlInput.trim()) return;
                    onUpdatePlayerAvatar(avatarUrlInput.trim());
                    setAvatarUrlInput('');
                    setEditingAvatar(false);
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="url"
                    value={avatarUrlInput}
                    onChange={(e) => setAvatarUrlInput(e.target.value)}
                    placeholder="Paste image URL..."
                    className="flex-1 min-w-0 bg-[#12151E] border border-white/15 rounded-md px-2 py-1 text-[11px] text-white focus:outline-none focus:border-[#FF3B5C]"
                  />
                  <button
                    type="submit"
                    className="px-2 py-1 rounded-md bg-[#FF3B5C] text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Set
                  </button>
                </form>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/10">
              <div>
                <div className="text-[11px] text-[#9CA3AF]">Followers</div>
                <div className="font-mono-nums font-semibold text-base text-white tabular-nums">
                  {formatFollowers(state.player.followers)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#9CA3AF]">Aura</div>
                <div
                  data-testid="sidebar-aura"
                  className="font-mono-nums font-semibold text-base text-[#A855F7] tabular-nums"
                >
                  {state.player.aura}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#9CA3AF]">Game Day</div>
                <div className="font-mono-nums font-semibold text-base text-white tabular-nums">
                  Day {state.day}
                </div>
              </div>
            </div>

            {/* Reputation Meter */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#9CA3AF]">Reputation</span>
                <span className="font-medium text-white tabular-nums">
                  {state.player.reputation}% · {repInfo.label}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full ${repColor} transition-all duration-300`}
                  style={{ width: `${state.player.reputation}%` }}
                />
              </div>
            </div>

            <div className="text-xs text-[#9CA3AF] pt-1 border-t border-white/10 flex items-center justify-between gap-2">
              <span className="truncate">{state.scenarioTitle}</span>
              <span className="text-[#10B981] font-medium shrink-0">
                {state.playMode === 'sandbox'
                  ? 'Sandbox · Free'
                  : state.storyArc
                  ? `Act ${Math.min(state.storyAct, state.storyArc.acts.length)}/${state.storyArc.acts.length} · Free`
                  : 'Goal 1M · Free'}
              </span>
            </div>
          </div>

          {/* Primary Navigation & My Profile Menu Item */}
          <nav aria-label="Primary game navigation" className="space-y-1">
            <button
              type="button"
              data-testid="sidebar-profile-nav-btn"
              onClick={() => onOpenProfile('player')}
              aria-label="Open your profile account page"
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer text-[#D1D5DB] hover:bg-white/5 hover:text-white group"
            >
              <span className="flex items-center gap-3 min-w-0">
                <Avatar src={state.player.avatarUrl} name={state.player.name} monogram={makeMonogram(state.player.name)} size="sm" />
                <span className="truncate group-hover:text-white">Profile (You)</span>
              </span>
              <span className="text-[11px] font-semibold text-[#FF3B5C] bg-[#FF3B5C]/15 px-2 py-0.5 rounded-md">Account</span>
            </button>
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#FF3B5C] text-white'
                      : 'text-[#D1D5DB] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </span>
                  {tab.id === 'dms' && unreadDmsCount > 0 && (
                    <span
                      className={`text-xs font-mono-nums px-1.5 py-0.5 rounded ${
                        isActive ? 'bg-white/20 text-white' : 'bg-[#FF3B5C]/20 text-[#FF3B5C]'
                      }`}
                    >
                      {unreadDmsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* End Day CTA */}
        <button
          type="button"
          disabled={isBusy}
          onClick={onNextDay}
          className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#1B202E] hover:bg-[#252C3F] border border-white/15 text-white font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
        >
          <Sun className="w-4 h-4 text-[#F59E0B]" aria-hidden="true" />
          <span>{isBusy ? 'Advancing day...' : 'Advance to Next Day'}</span>
        </button>
      </aside>

      {/* Mobile Compact Top HUD Bar */}
      <div className="lg:hidden sticky top-0 z-30 bg-[#0B0D13]/95 border-b border-white/10 px-4 py-2.5 flex items-center justify-between gap-3">
        <button
          type="button"
          data-testid="mobile-hud-profile-btn"
          onClick={() => onOpenProfile('player')}
          aria-label="Open your profile account page"
          className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
        >
          <div className="p-0.5 rounded-full border border-white/20 group-hover:border-[#FF3B5C] transition-colors shrink-0">
            <Avatar
              src={state.player.avatarUrl}
              name={state.player.name}
              monogram={makeMonogram(state.player.name)}
              size="sm"
              verified={state.player.followers >= 50_000}
            />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate group-hover:text-[#FF3B5C] transition-colors">
              {formatFollowers(state.player.followers)} · Aura {state.player.aura} · Day {state.day}
            </div>
            <div className="text-[11px] text-[#9CA3AF] truncate tabular-nums">
              Rep {state.player.reputation}% · {state.scenarioTitle}
            </div>
          </div>
        </button>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={isBusy}
            onClick={onNextDay}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1B202E] border border-white/15 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
          >
            Next Day
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="min-h-[36px] min-w-[36px] rounded-lg bg-[#12151E] border border-white/10 flex items-center justify-center text-[#D1D5DB] cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mobile Bottom Thumb Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#0B0D13]/95 border-t border-white/10 grid grid-cols-6 h-16 px-1"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-medium transition-colors cursor-pointer ${
                isActive ? 'text-[#FF3B5C]' : 'text-[#9CA3AF]'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span>{tab.label}</span>
              {tab.id === 'dms' && unreadDmsCount > 0 && (
                <span className="absolute top-1.5 right-4 w-2 h-2 rounded-full bg-[#FF3B5C]" aria-hidden="true" />
              )}
            </button>
          );
        })}
        <button
          type="button"
          data-testid="mobile-nav-profile-btn"
          onClick={() => onOpenProfile('player')}
          aria-label="Open your profile account page"
          className="relative flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-medium text-[#9CA3AF] hover:text-white transition-colors cursor-pointer"
        >
          <div className="p-[1.5px] rounded-full border border-[#FF3B5C]/60">
            <Avatar src={state.player.avatarUrl} name={state.player.name} monogram={makeMonogram(state.player.name)} size="xs" />
          </div>
          <span>Profile</span>
        </button>
      </nav>
    </>
  );
}
