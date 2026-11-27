import { useState, useEffect } from 'react';
import { Globe2, ImagePlus, Infinity as InfinityIcon, Pencil, Plus, Target } from 'lucide-react';
import { ASSETS } from '../game/scenarios';
import { NPCCharacter, PlayMode, ScenarioDefinition } from '../game/types';
import { Avatar } from './Avatar';
import { formatFollowers, makeMonogram, normalizeHandle } from '../game/rules';
import { resizeImageFileToDataUrl } from '../utils/imageUpload';
import { CharacterDraft, CharacterModal } from './CharacterModal';
import { UniverseModal } from './UniverseModal';

interface TitleScreenProps {
  universes: ScenarioDefinition[];
  hasSavedGame: boolean;
  onStartNew: (
    scenario: ScenarioDefinition,
    customPlayer: { name: string; handle: string; role: string; bio: string; avatarUrl: string },
    customNpcs: NPCCharacter[],
    playMode: PlayMode
  ) => void;
  onContinueSaved: () => void;
  onSaveCustomUniverse: (universe: ScenarioDefinition) => void;
  onDeleteCustomUniverse: (universeId: string) => void;
}

const AVATAR_CHOICES = [
  { label: 'Street Creator', url: ASSETS.avatarPlayer },
  { label: 'Stage Icon', url: ASSETS.avatarNova },
  { label: 'Studio Producer', url: ASSETS.avatarKrystof },
  { label: 'Podcast Host', url: ASSETS.avatarEliska },
];

export function TitleScreen({
  universes,
  hasSavedGame,
  onStartNew,
  onContinueSaved,
  onSaveCustomUniverse,
  onDeleteCustomUniverse,
}: TitleScreenProps) {
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(universes[0]?.id || '');
  const scenario = universes.find((s) => s.id === selectedScenarioId) || universes[0];

  const [setupTab, setSetupTab] = useState<'profile' | 'cast'>('profile');
  const [playMode, setPlayMode] = useState<PlayMode>('goal');
  const [name, setName] = useState(scenario.defaultPlayer.name);
  const [handle, setHandle] = useState(scenario.defaultPlayer.handle);
  const [bio, setBio] = useState(scenario.defaultPlayer.bio);
  const [avatarUrl, setAvatarUrl] = useState(scenario.defaultPlayer.avatarUrl);
  const [customNpcs, setCustomNpcs] = useState<NPCCharacter[]>(() => scenario.npcs.map((n) => ({ ...n })));

  const [editingNpc, setEditingNpc] = useState<NPCCharacter | null>(null);
  const [creatingNpc, setCreatingNpc] = useState(false);

  const [creatingUniverse, setCreatingUniverse] = useState(false);
  const [editingUniverse, setEditingUniverse] = useState<ScenarioDefinition | null>(null);

  const handleSelectScenario = (next: ScenarioDefinition) => {
    setSelectedScenarioId(next.id);
    setName(next.defaultPlayer.name);
    setHandle(next.defaultPlayer.handle);
    setBio(next.defaultPlayer.bio);
    setAvatarUrl(next.defaultPlayer.avatarUrl);
    setCustomNpcs(next.npcs.map((n) => ({ ...n })));
  };

  const triggerStart = () => {
    onStartNew(
      scenario,
      {
        name: name.trim() || scenario.defaultPlayer.name,
        handle: handle.trim() || scenario.defaultPlayer.handle,
        role: scenario.defaultPlayer.role,
        bio: bio.trim() || scenario.defaultPlayer.bio,
        avatarUrl,
      },
      customNpcs,
      playMode
    );
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (editingNpc || creatingNpc || creatingUniverse || editingUniverse) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleSaveNpc = (draft: CharacterDraft) => {
    if (editingNpc) {
      setCustomNpcs((prev) =>
        prev.map((n) =>
          n.id === editingNpc.id
            ? {
                ...n,
                ...draft,
                handle: normalizeHandle(draft.handle, draft.name),
                monogram: makeMonogram(draft.name),
              }
            : n
        )
      );
      setEditingNpc(null);
    } else if (creatingNpc) {
      const id = `npc_${draft.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) || 'custom'}_${Date.now().toString(36)}`;
      setCustomNpcs((prev) => [
        ...prev,
        {
          ...draft,
          id,
          handle: normalizeHandle(draft.handle, draft.name),
          monogram: makeMonogram(draft.name),
        },
      ]);
      setCreatingNpc(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#0B0D13] text-[#F3F4F6] flex flex-col justify-between">
      {/* Key-art illustrated backdrop */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
        <img
          src={ASSETS.titleBg}
          alt="Atmospheric backstage spotlight scene"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-right opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0D13] via-[#0B0D13]/92 to-[#0B0D13]/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D13] via-transparent to-[#0B0D13]/60" />
      </div>

      {/* Main composition over left negative space */}
      <main className="relative z-10 max-w-6xl w-full mx-auto px-6 py-8 md:py-10 flex-1 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left column: Brand Emblem, Pitch, Multi-Universe Platform */}
          <div className="lg:col-span-6 space-y-5">
            <div className="flex items-center gap-4">
              <svg
                width="48"
                height="48"
                viewBox="0 0 48 48"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                className="shrink-0"
              >
                <rect x="2" y="2" width="44" height="44" rx="12" fill="#141824" stroke="#FF3B5C" strokeWidth="2" />
                <path
                  d="M11 25H17L20.5 14L26 34L30 21L33 25H37"
                  stroke="#FF3B5C"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <div>
                <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white text-balance leading-none">
                  STATUS: PULSE
                </h1>
                <p className="text-sm text-[#9CA3AF] mt-1.5">
                  Multi-Universe AI Social Media &amp; Relationship Platform
                </p>
              </div>
            </div>

            <p className="text-sm sm:text-base text-[#D1D5DB] leading-relaxed max-w-xl">
              Explore iconic worlds or build your own universe. Every post and action is <span className="text-white font-semibold">100% free</span>—shape custom personalities, share Stories &amp; photos, choose your special dynamics, and play with a story goal or in open sandbox mode.
            </p>

            {/* Universe Platform Selector */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-[#E5E7EB] flex items-center gap-2">
                  <Globe2 className="w-4 h-4 text-[#FF3B5C]" aria-hidden="true" />
                  <span>Explore Universes ({universes.length})</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setCreatingUniverse(true)}
                  className="px-3 py-1.5 rounded-lg bg-[#1E2333] hover:bg-[#2A3147] border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#FF3B5C]" aria-hidden="true" />
                  <span>Create Universe</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                {universes.map((item) => {
                  const active = item.id === scenario.id;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border transition-colors ${
                        active
                          ? 'bg-[#171B26] border-[#FF3B5C] text-white'
                          : 'bg-[#12151E]/90 border-white/10 text-[#D1D5DB] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 p-3.5">
                        <button
                          type="button"
                          onClick={() => handleSelectScenario(item)}
                          className="text-left flex-1 min-w-0 cursor-pointer"
                        >
                          <div className="flex items-baseline justify-between gap-3">
                            <span className="font-display font-bold text-base text-white truncate">
                              {item.title}
                            </span>
                            <span className="text-xs font-mono-nums text-[#9CA3AF] shrink-0">
                              {item.isCustom ? 'Custom · ' : ''}Start {formatFollowers(item.startingFollowers)}
                            </span>
                          </div>
                          <p className="text-xs text-[#9CA3AF] mt-1 line-clamp-2">{item.settingDescription}</p>
                        </button>
                        {item.isCustom && (
                          <button
                            type="button"
                            onClick={() => setEditingUniverse(item)}
                            aria-label={`Edit universe ${item.title}`}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#9CA3AF] hover:text-white shrink-0 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right column: Persona & Cast Setup */}
          <div className="lg:col-span-6 bg-[#12151E]/95 border border-white/10 rounded-2xl p-6 space-y-5">
            {/* Setup Tabs: Your Profile vs Cast */}
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-center gap-1 p-1 bg-[#0B0D13] rounded-lg">
                <button
                  type="button"
                  onClick={() => setSetupTab('profile')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    setupTab === 'profile' ? 'bg-[#1D2231] text-white' : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  Your Profile
                </button>
                <button
                  type="button"
                  onClick={() => setSetupTab('cast')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    setupTab === 'cast' ? 'bg-[#1D2231] text-white' : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  Customize Cast ({customNpcs.length})
                </button>
              </div>
              <span className="text-xs text-[#9CA3AF] truncate">{scenario.title}</span>
            </div>

            {setupTab === 'profile' ? (
              <>
                <div className="flex items-center gap-3.5">
                  <Avatar
                    src={avatarUrl}
                    name={name}
                    monogram={makeMonogram(name || 'PL')}
                    size="lg"
                    verified
                  />
                  <div>
                    <div className="font-display font-bold text-lg text-white">{name || 'Your Name'}</div>
                    <div className="text-xs text-[#9CA3AF]">
                      {handle || '@profile'} · {scenario.defaultPlayer.role}
                    </div>
                  </div>
                </div>

                <div className="space-y-3.5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="block text-xs font-medium text-[#9CA3AF]">Profile Picture</span>
                      <label className="px-2.5 py-1 rounded-md bg-[#1E2333] hover:bg-[#2A3147] text-[11px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer">
                        <ImagePlus className="w-3.5 h-3.5 text-[#FF3B5C]" aria-hidden="true" />
                        <span>Upload Photo</span>
                        <input
                          type="file"
                          accept="image/*"
                          aria-label="Upload player profile picture"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            try {
                              const dataUrl = await resizeImageFileToDataUrl(file, 400);
                              setAvatarUrl(dataUrl);
                            } catch {
                              // Ignore invalid file
                            }
                          }}
                          className="sr-only"
                        />
                      </label>
                    </div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      {AVATAR_CHOICES.map((choice) => {
                        const selected = avatarUrl === choice.url;
                        return (
                          <button
                            key={choice.url}
                            type="button"
                            onClick={() => setAvatarUrl(choice.url)}
                            aria-label={`Select avatar: ${choice.label}`}
                            className={`p-1 rounded-full border-2 transition-transform active:scale-95 cursor-pointer ${
                              selected ? 'border-[#FF3B5C]' : 'border-transparent opacity-70 hover:opacity-100'
                            }`}
                          >
                            <Avatar src={choice.url} name={choice.label} monogram="AV" size="sm" />
                          </button>
                        );
                      })}
                    </div>
                    <input
                      type="url"
                      value={avatarUrl && !avatarUrl.startsWith('data:') && !AVATAR_CHOICES.some((c) => c.url === avatarUrl) ? avatarUrl : ''}
                      onChange={(e) => {
                        const val = e.target.value.trim();
                        if (val) setAvatarUrl(val);
                      }}
                      placeholder="Or paste custom avatar image URL..."
                      aria-label="Custom player profile picture URL"
                      className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-1.5 text-xs text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#FF3B5C]"
                    />
                  </div>

                  {/* Story Goal vs Free Sandbox Choice */}
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-[#9CA3AF]">Story Mode</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPlayMode('goal')}
                        className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          playMode === 'goal'
                            ? 'bg-[#1A1F2E] border-[#FF3B5C] text-white'
                            : 'bg-[#0B0D13] border-white/10 text-[#9CA3AF] hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                          <Target className="w-3.5 h-3.5 text-[#FF3B5C]" aria-hidden="true" />
                          <span>
                            {scenario.storyArc
                              ? `Goal: ${scenario.storyArc.acts.length}-Act Story Arc`
                              : 'Goal: 1M Followers'}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                          {scenario.storyArc
                            ? `Unlock Acts 1–${scenario.storyArc.acts.length} step by step & break the Council`
                            : 'Complete the rise-to-fame story & protect reputation'}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlayMode('sandbox')}
                        className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          playMode === 'sandbox'
                            ? 'bg-[#1A1F2E] border-[#10B981] text-white'
                            : 'bg-[#0B0D13] border-white/10 text-[#9CA3AF] hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                          <InfinityIcon className="w-3.5 h-3.5 text-[#10B981]" aria-hidden="true" />
                          <span>Free Sandbox</span>
                        </div>
                        <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                          No goal or game over—just enjoy the universe freely
                        </div>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-[#9CA3AF]">Display Name</span>
                      <input
                        type="text"
                        value={name}
                        maxLength={32}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF3B5C]"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-[#9CA3AF]">Handle</span>
                      <input
                        type="text"
                        value={handle}
                        maxLength={24}
                        onChange={(e) => setHandle(e.target.value)}
                        className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF3B5C]"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#9CA3AF]">Short Bio</span>
                    <textarea
                      value={bio}
                      rows={2}
                      maxLength={120}
                      onChange={(e) => setBio(e.target.value)}
                      className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FF3B5C] resize-none"
                    />
                  </label>
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-[#9CA3AF]">
                    Set personalities &amp; special dynamics (Enemies, Friends, Lovers) or invent new NPCs.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCreatingNpc(true)}
                    className="px-3 py-1.5 rounded-lg bg-[#1E2333] hover:bg-[#2A3147] border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#FF3B5C]" aria-hidden="true" />
                    <span>New Character</span>
                  </button>
                </div>

                <div className="divide-y divide-white/10 max-h-[260px] overflow-y-auto pr-1">
                  {customNpcs.map((npc) => (
                    <div key={npc.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar
                          src={npc.avatarUrl}
                          name={npc.name}
                          monogram={npc.monogram}
                          accentColor={npc.accentColor}
                          size="sm"
                          verified={npc.verified}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">
                            {npc.name}{' '}
                            {npc.relationshipRole && npc.relationshipRole !== 'Neutral' && (
                              <span className="text-xs font-medium text-[#FF3B5C]">
                                · {npc.relationshipRole}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#9CA3AF] truncate">
                            {npc.role} · {npc.personality}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingNpc(npc)}
                        aria-label={`Edit ${npc.name}`}
                        className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-white flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                data-start="true"
                onClick={triggerStart}
                className="flex-1 min-h-[48px] px-6 py-3 rounded-xl bg-[#FF3B5C] hover:bg-[#E12D4B] text-white font-display font-bold text-base transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Enter {scenario.title}
              </button>
              {hasSavedGame && (
                <button
                  type="button"
                  onClick={onContinueSaved}
                  className="min-h-[48px] px-5 py-3 rounded-xl bg-[#1C202E] hover:bg-[#252A3B] border border-white/15 text-white font-medium text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Continue Saved Run
                </button>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 max-w-6xl w-full mx-auto px-6 py-4 text-xs text-[#6B7280] flex items-center justify-between">
        <span>Enter or Space to start · Esc or P to pause in-game · M to mute audio</span>
      </footer>

      {(editingNpc || creatingNpc) && (
        <CharacterModal
          mode={editingNpc ? 'edit' : 'create'}
          initialCharacter={editingNpc || undefined}
          scenarioTitle={scenario.title}
          existingNames={customNpcs.map((n) => n.name)}
          canDelete={customNpcs.length > 1}
          onSave={handleSaveNpc}
          onDelete={
            editingNpc
              ? () => {
                  setCustomNpcs((prev) => prev.filter((n) => n.id !== editingNpc.id));
                  setEditingNpc(null);
                }
              : undefined
          }
          onClose={() => {
            setEditingNpc(null);
            setCreatingNpc(false);
          }}
        />
      )}

      {(creatingUniverse || editingUniverse) && (
        <UniverseModal
          initialUniverse={editingUniverse || undefined}
          onSave={(saved) => {
            onSaveCustomUniverse(saved);
            handleSelectScenario(saved);
            setCreatingUniverse(false);
            setEditingUniverse(null);
          }}
          onDelete={
            editingUniverse
              ? () => {
                  const idToDelete = editingUniverse.id;
                  onDeleteCustomUniverse(idToDelete);
                  setEditingUniverse(null);
                  if (selectedScenarioId === idToDelete && universes[0]) {
                    handleSelectScenario(universes[0]);
                  }
                }
              : undefined
          }
          onClose={() => {
            setCreatingUniverse(false);
            setEditingUniverse(null);
          }}
        />
      )}
    </div>
  );
}
