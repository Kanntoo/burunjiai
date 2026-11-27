import { useState } from 'react';
import { ImagePlus, Sparkles, Trash2, X } from 'lucide-react';
import { ASSETS } from '../game/scenarios';
import { NPCCharacter, SPECIAL_DYNAMIC_PRESETS } from '../game/types';
import {
  formatSignedScore,
  getRelationshipProgress,
  makeMonogram,
  normalizeHandle,
} from '../game/rules';
import { resizeImageFileToDataUrl } from '../utils/imageUpload';
import { Avatar } from './Avatar';

export interface CharacterDraft {
  name: string;
  handle: string;
  role: string;
  bio: string;
  personality: string;
  aestheticVibe?: string;
  relationshipRole: string;
  avatarUrl: string | null;
  accentColor: string;
  verified: boolean;
  followers: number;
  relationship: number;
  mood: string;
}

interface CharacterModalProps {
  mode: 'create' | 'edit';
  initialCharacter?: NPCCharacter;
  scenarioTitle: string;
  existingNames: string[];
  canDelete?: boolean;
  onSave: (draft: CharacterDraft) => void;
  onDelete?: () => void;
  onClose: () => void;
}

const PORTRAITS: Array<{ label: string; url: string | null }> = [
  { label: 'Monogram', url: null },
  { label: 'Diva', url: ASSETS.avatarNova },
  { label: 'Producer', url: ASSETS.avatarKrystof },
  { label: 'Host', url: ASSETS.avatarEliska },
  { label: 'Insider', url: ASSETS.avatarViktor },
  { label: 'Creator', url: ASSETS.avatarPlayer },
];

const ACCENT_COLORS = ['#FF3B5C', '#F59E0B', '#10B981', '#6366F1', '#EC4899', '#38BDF8'];

export function CharacterModal({
  mode,
  initialCharacter,
  scenarioTitle,
  existingNames,
  canDelete = false,
  onSave,
  onDelete,
  onClose,
}: CharacterModalProps) {
  const [name, setName] = useState(initialCharacter?.name || '');
  const [handle, setHandle] = useState(initialCharacter?.handle || '');
  const [role, setRole] = useState(initialCharacter?.role || '');
  const [bio, setBio] = useState(initialCharacter?.bio || '');
  const [personality, setPersonality] = useState(initialCharacter?.personality || '');
  const [aestheticVibe, setAestheticVibe] = useState(initialCharacter?.aestheticVibe || '');
  const [relationshipRole, setRelationshipRole] = useState(
    initialCharacter?.relationshipRole || 'Neutral'
  );
  const [mood, setMood] = useState(initialCharacter?.mood || 'Curious');
  const [followers, setFollowers] = useState(initialCharacter?.followers ?? 85000);
  const [relationship, setRelationship] = useState(initialCharacter?.relationship ?? 15);
  const [verified, setVerified] = useState(initialCharacter?.verified ?? true);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialCharacter?.avatarUrl ?? null);
  const [accentColor, setAccentColor] = useState(initialCharacter?.accentColor || '#FF3B5C');

  const [aiConcept, setAiConcept] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const relInfo = getRelationshipProgress(relationship);

  const handleGenerateWithAI = async () => {
    setIsGenerating(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/generate-character', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioTitle,
          existingNames,
          concept: aiConcept,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate character.');
      }
      setName(data.name || '');
      setHandle(data.handle || '');
      setRole(data.role || '');
      setBio(data.bio || '');
      setPersonality(data.personality || '');
      setAestheticVibe(data.aestheticVibe || '');
      setRelationshipRole(data.relationshipRole || 'Neutral');
      setMood(data.mood || 'Ready');
      setFollowers(Number(data.followers) || 50000);
      setRelationship(Number(data.relationship) || 0);
      setVerified(Boolean(data.verified));
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate character.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Please enter a character name.');
      return;
    }
    onSave({
      name: name.trim(),
      handle: normalizeHandle(handle || name, name),
      role: role.trim() || 'Scene Figure',
      bio: bio.trim() || 'New voice on the timeline.',
      personality:
        personality.trim() || 'Observant, witty, and reacts directly to your status updates.',
      aestheticVibe: aestheticVibe.trim() || undefined,
      relationshipRole: relationshipRole.trim() || 'Neutral',
      avatarUrl,
      accentColor,
      verified,
      followers: Math.max(100, Number(followers) || 10000),
      relationship: Math.max(-100, Math.min(100, Number(relationship) || 0)),
      mood: mood.trim() || 'Curious',
    });
  };

  const previewName = name.trim() || 'New Character';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="char-modal-title"
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-[#12151E] border border-white/15 rounded-2xl p-6 space-y-5 my-auto max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <Avatar
              src={avatarUrl}
              name={previewName}
              monogram={makeMonogram(previewName)}
              accentColor={accentColor}
              size="md"
              verified={verified}
            />
            <div>
              <h2 id="char-modal-title" className="font-display font-extrabold text-xl text-white">
                {mode === 'create' ? 'Invent New Character' : `Edit ${initialCharacter?.name}`}
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Customize identity, personality, special role with you, and affinity
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close character editor"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* AI Character Generator Bar */}
        <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3.5 space-y-2.5">
          <div className="text-xs font-semibold text-[#E5E7EB]">
            AI Character Generator (optional)
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={aiConcept}
              onChange={(e) => setAiConcept(e.target.value)}
              placeholder="Idea (e.g. 'Chaotic ex-bandmate' or 'Secret Slytherin crush')"
              aria-label="Character concept for AI generator"
              className="flex-1 bg-[#12151E] border border-white/15 rounded-lg px-3 py-2 text-sm text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#FF3B5C]"
            />
            <button
              type="button"
              disabled={isGenerating}
              onClick={handleGenerateWithAI}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1E2333] hover:bg-[#2A3147] border border-white/15 text-white text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4 text-[#FF3B5C]" aria-hidden="true" />
              <span>{isGenerating ? 'Inventing...' : 'Generate with AI'}</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <p role="alert" className="text-xs text-[#FCA5A5] bg-[#1F1216] border border-[#EF4444]/40 rounded-lg px-3 py-2">
            {errorMsg}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Avatar & Accent Color */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="block text-xs font-medium text-[#9CA3AF]">Profile Picture</span>
                <label className="px-2 py-1 rounded-md bg-[#1E2333] hover:bg-[#2A3147] text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer">
                  <ImagePlus className="w-3 h-3 text-[#FF3B5C]" aria-hidden="true" />
                  <span>Upload Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    aria-label="Upload custom character profile picture"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const dataUrl = await resizeImageFileToDataUrl(file, 400);
                        setAvatarUrl(dataUrl);
                        setErrorMsg(null);
                      } catch (err: unknown) {
                        setErrorMsg(err instanceof Error ? err.message : 'Invalid image.');
                      }
                    }}
                    className="sr-only"
                  />
                </label>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {PORTRAITS.map((p) => {
                  const selected = avatarUrl === p.url;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setAvatarUrl(p.url)}
                      aria-label={`Select portrait: ${p.label}`}
                      className={`p-1 rounded-full border-2 transition-transform active:scale-95 cursor-pointer ${
                        selected ? 'border-[#FF3B5C]' : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <Avatar
                        src={p.url}
                        name={p.label}
                        monogram={makeMonogram(previewName)}
                        accentColor={accentColor}
                        size="sm"
                      />
                    </button>
                  );
                })}
              </div>
              <input
                type="url"
                value={avatarUrl && !avatarUrl.startsWith('data:') ? avatarUrl : ''}
                onChange={(e) => setAvatarUrl(e.target.value.trim() || null)}
                placeholder="Or paste custom avatar image URL..."
                aria-label="Custom character profile picture URL"
                className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-2.5 py-1.5 text-xs text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#FF3B5C]"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[#9CA3AF]">Accent Color</span>
              <div className="flex items-center gap-2 pt-1">
                {ACCENT_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setAccentColor(hex)}
                    aria-label={`Select accent color ${hex}`}
                    style={{ backgroundColor: hex }}
                    className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                      accentColor === hex ? 'border-white scale-110' : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#9CA3AF]">Name</span>
              <input
                type="text"
                required
                maxLength={36}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Zara Blade"
                className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FF3B5C]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#9CA3AF]">Handle</span>
              <input
                type="text"
                maxLength={24}
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@zarablade"
                className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FF3B5C]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#9CA3AF]">Role / Title</span>
              <input
                type="text"
                maxLength={40}
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Slytherin Captain"
                className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FF3B5C]"
              />
            </label>
          </div>

          {/* Special Dynamic / Role with Main Character */}
          <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3.5 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#E5E7EB]">
                Special Role with Main Character (Enemies, Friends, Lovers, etc.)
              </span>
              <input
                type="text"
                maxLength={28}
                value={relationshipRole}
                onChange={(e) => setRelationshipRole(e.target.value)}
                aria-label="Custom special role with main character"
                placeholder="Or type custom role..."
                className="sm:w-44 rounded-lg bg-[#12151E] border border-white/15 px-2.5 py-1 text-xs text-white focus:outline-none focus:border-[#FF3B5C]"
              />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {SPECIAL_DYNAMIC_PRESETS.map((preset) => {
                const active = relationshipRole.toLowerCase() === preset.toLowerCase();
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRelationshipRole(preset)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FF3B5C] text-white'
                        : 'bg-[#12151E] hover:bg-[#1B202E] text-[#D1D5DB] border border-white/10'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#9CA3AF]">
              Personality &amp; Behavior (guides how AI roleplays them in feeds &amp; DMs)
            </span>
            <textarea
              rows={2}
              maxLength={240}
              value={personality}
              onChange={(e) => setPersonality(e.target.value)}
              placeholder="Describe how they speak, what they love or hate, and how they treat you..."
              className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FF3B5C] resize-none"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#9CA3AF]">Public Profile Bio</span>
            <input
              type="text"
              maxLength={120}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Short bio visible on their profile..."
              className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FF3B5C]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#9CA3AF]">
              Pinterest Aesthetic / Visual Vibe (optional)
            </span>
            <input
              type="text"
              maxLength={120}
              value={aestheticVibe}
              onChange={(e) => setAestheticVibe(e.target.value)}
              placeholder='e.g. Pinterest: "Theo Nott" — dark academia, silver rings & rainy library'
              className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FF3B5C]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#9CA3AF]">Current Mood</span>
              <input
                type="text"
                maxLength={24}
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FF3B5C]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#9CA3AF]">Followers</span>
              <input
                type="number"
                min={100}
                max={50000000}
                value={followers}
                onChange={(e) => setFollowers(Number(e.target.value))}
                className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white font-mono-nums focus:outline-none focus:border-[#FF3B5C]"
              />
            </label>
            <label className="flex items-center gap-2.5 h-[38px] px-3 rounded-lg bg-[#0B0D13] border border-white/15 cursor-pointer">
              <input
                type="checkbox"
                checked={verified}
                onChange={(e) => setVerified(e.target.checked)}
                className="accent-[#FF3B5C] w-4 h-4"
              />
              <span className="text-sm text-white">Verified badge</span>
            </label>
          </div>

          <div className="space-y-2 bg-[#0B0D13] border border-white/10 rounded-xl p-3.5">
            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-xs gap-2 flex-wrap">
                <span className="font-medium text-[#9CA3AF]">Relationship Score &amp; Level</span>
                <span className="font-semibold text-white font-mono-nums tabular-nums">
                  {formatSignedScore(relationship)} · {relInfo.stage}
                  {relInfo.nextThreshold !== null && relInfo.nextLabel
                    ? ` (Next: ${relInfo.nextLabel} at ${formatSignedScore(relInfo.nextThreshold)})`
                    : ' (Max tier)'}
                </span>
              </div>
              <input
                type="range"
                min={-100}
                max={100}
                value={relationship}
                onChange={(e) => setRelationship(Number(e.target.value))}
                className="w-full accent-[#FF3B5C]"
              />
            </label>
            <div className="flex items-center justify-between text-[11px] font-mono-nums text-[#9CA3AF] tabular-nums">
              <span>-100 Nemesis</span>
              <span>-59 Rival</span>
              <span>-19 Acq.</span>
              <span>+20 Ally</span>
              <span>+55 Bestie</span>
              <span>+85 Partner</span>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-white/10">
            <div>
              {mode === 'edit' && canDelete && onDelete && (
                <button
                  type="button"
                  onClick={onDelete}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-transparent hover:bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#FCA5A5] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Remove Character</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5 justify-end">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B202E] hover:bg-[#252C3F] text-[#D1D5DB] text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#FF3B5C] hover:bg-[#E12D4B] text-white font-display font-bold text-sm cursor-pointer"
              >
                {mode === 'create' ? 'Add to Cast' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
