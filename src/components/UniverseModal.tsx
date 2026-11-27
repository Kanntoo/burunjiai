import { useState } from 'react';
import { Globe2, Sparkles, Trash2, X } from 'lucide-react';
import { ASSETS } from '../game/scenarios';
import { NPCCharacter, ScenarioDefinition } from '../game/types';
import { clampRelationship, makeMonogram, normalizeHandle } from '../game/rules';

interface UniverseModalProps {
  initialUniverse?: ScenarioDefinition;
  onSave: (universe: ScenarioDefinition) => void;
  onDelete?: () => void;
  onClose: () => void;
}

const DEFAULT_ACCENTS = ['#FF3B5C', '#F59E0B', '#10B981', '#6366F1', '#EC4899', '#38BDF8'];

export function UniverseModal({ initialUniverse, onSave, onDelete, onClose }: UniverseModalProps) {
  const isEditing = Boolean(initialUniverse);

  const [aiConcept, setAiConcept] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [title, setTitle] = useState(initialUniverse?.title || '');
  const [subtitle, setSubtitle] = useState(initialUniverse?.subtitle || '');
  const [settingDescription, setSettingDescription] = useState(initialUniverse?.settingDescription || '');
  const [startingFollowers, setStartingFollowers] = useState(initialUniverse?.startingFollowers ?? 5000);

  const [playerName, setPlayerName] = useState(initialUniverse?.defaultPlayer.name || '');
  const [playerHandle, setPlayerHandle] = useState(initialUniverse?.defaultPlayer.handle || '');
  const [playerRole, setPlayerRole] = useState(initialUniverse?.defaultPlayer.role || '');
  const [playerBio, setPlayerBio] = useState(initialUniverse?.defaultPlayer.bio || '');

  const [generatedNpcs, setGeneratedNpcs] = useState<NPCCharacter[] | null>(
    initialUniverse ? initialUniverse.npcs : null
  );
  const [starterPostText, setStarterPostText] = useState(
    initialUniverse?.initialPosts[0]?.content || ''
  );
  const [headlineTitle, setHeadlineTitle] = useState(
    initialUniverse?.initialHeadline.headline || ''
  );
  const [headlineSummary, setHeadlineSummary] = useState(
    initialUniverse?.initialHeadline.summary || ''
  );
  const [headlineSource, setHeadlineSource] = useState(
    initialUniverse?.initialHeadline.source || 'WORLD PULSE'
  );
  const [trendsRaw, setTrendsRaw] = useState(
    initialUniverse
      ? initialUniverse.initialTrends.map((t) => t.tag).join(', ')
      : '#NewWorld, #BreakingStory, #SecretAlliance'
  );
  const [generatedActivities, setGeneratedActivities] = useState(
    initialUniverse?.activities || null
  );

  // Quick manual starter rival/friend inputs if user creates manually without AI
  const [rivalName, setRivalName] = useState(initialUniverse?.npcs[0]?.name || '');
  const [rivalRole, setRivalRole] = useState(initialUniverse?.npcs[0]?.role || '');
  const [rivalDynamic, setRivalDynamic] = useState(initialUniverse?.npcs[0]?.relationshipRole || 'Enemies');
  const [allyName, setAllyName] = useState(initialUniverse?.npcs[1]?.name || '');
  const [allyRole, setAllyRole] = useState(initialUniverse?.npcs[1]?.role || '');
  const [allyDynamic, setAllyDynamic] = useState(initialUniverse?.npcs[1]?.relationshipRole || 'Best Friends');

  const handleGenerateWithAI = async () => {
    setIsGenerating(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/generate-universe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ concept: aiConcept }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate universe.');
      }

      setTitle(data.title || 'Custom Universe');
      setSubtitle(data.subtitle || 'Custom world on STATUS: PULSE');
      setSettingDescription(data.settingDescription || '');
      setPlayerName(data.defaultPlayer?.name || 'Alex Mercer');
      setPlayerHandle(data.defaultPlayer?.handle || '@alex_world');
      setPlayerRole(data.defaultPlayer?.role || 'Rising Outsider');
      setPlayerBio(data.defaultPlayer?.bio || 'Stepping into a brand-new world.');

      const mappedNpcs: NPCCharacter[] = (data.npcs || []).map(
        (
          n: {
            name: string;
            handle: string;
            role: string;
            bio: string;
            personality: string;
            relationshipRole: string;
            mood: string;
            followers: number;
            relationship: number;
            verified: boolean;
            accentColor?: string;
          },
          idx: number
        ) => {
          const cleanName = n.name || `Character ${idx + 1}`;
          return {
            id: `u_npc_${idx}_${Date.now().toString(36)}`,
            name: cleanName,
            handle: normalizeHandle(n.handle || cleanName, cleanName),
            role: n.role || 'Insider',
            bio: n.bio || 'Watching everything unfold.',
            personality: n.personality || 'Expressive, unpredictable, and vocal online.',
            relationshipRole: n.relationshipRole || 'Neutral',
            avatarUrl: null,
            monogram: makeMonogram(cleanName),
            accentColor: n.accentColor || DEFAULT_ACCENTS[idx % DEFAULT_ACCENTS.length],
            verified: Boolean(n.verified),
            followers: Math.max(1000, Number(n.followers) || 95000),
            relationship: clampRelationship(Number(n.relationship) || 0),
            mood: n.mood || 'Watching',
          };
        }
      );

      setGeneratedNpcs(mappedNpcs);
      if (mappedNpcs[0]) {
        setRivalName(mappedNpcs[0].name);
        setRivalRole(mappedNpcs[0].role);
        setRivalDynamic(mappedNpcs[0].relationshipRole);
      }
      if (mappedNpcs[1]) {
        setAllyName(mappedNpcs[1].name);
        setAllyRole(mappedNpcs[1].role);
        setAllyDynamic(mappedNpcs[1].relationshipRole);
      }

      if (data.starterPost?.content) {
        setStarterPostText(data.starterPost.content);
      }
      if (data.headline) {
        setHeadlineSource(data.headline.source || 'WORLD PULSE');
        setHeadlineTitle(data.headline.headline || '');
        setHeadlineSummary(data.headline.summary || '');
      }
      if (Array.isArray(data.trends) && data.trends.length > 0) {
        setTrendsRaw(
          data.trends
            .map((t: { tag: string }) => (t.tag.startsWith('#') ? t.tag : `#${t.tag}`))
            .join(', ')
        );
      }
      if (Array.isArray(data.activities) && data.activities.length > 0) {
        setGeneratedActivities(
          data.activities.map(
            (
              a: {
                title: string;
                description: string;
                riskLabel: string;
                potentialLabel: string;
                category: string;
              },
              idx: number
            ) => ({
              id: `act_custom_${idx}_${Date.now().toString(36)}`,
              title: a.title,
              description: a.description,
              riskLabel:
                a.riskLabel === 'Low risk' || a.riskLabel === 'High risk'
                  ? a.riskLabel
                  : 'Medium risk',
              potentialLabel: a.potentialLabel || '+Followers & drama',
              category:
                a.category === 'tvorba' ||
                a.category === 'media' ||
                a.category === 'drama' ||
                a.category === 'vztahy'
                  ? a.category
                  : 'drama',
            })
          )
        );
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate universe.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Please enter a universe name.');
      return;
    }

    const cleanTitle = title.trim();
    const cleanPlayerName = playerName.trim() || 'Alex Mercer';
    const cleanPlayerHandle = normalizeHandle(playerHandle || cleanPlayerName, cleanPlayerName);

    let finalNpcs: NPCCharacter[];
    if (generatedNpcs && generatedNpcs.length > 0) {
      finalNpcs = generatedNpcs;
    } else {
      const rName = rivalName.trim() || 'Soren Vale';
      const aName = allyName.trim() || 'Lyra Vance';
      finalNpcs = [
        {
          id: `u_npc_0_${Date.now().toString(36)}`,
          name: rName,
          handle: normalizeHandle(rName, rName),
          role: rivalRole.trim() || 'Key Rival',
          bio: `Watching every move in ${cleanTitle}.`,
          personality: 'Sharp-tongued, ambitious, refuses to let anyone outshine them.',
          relationshipRole: rivalDynamic || 'Enemies',
          avatarUrl: null,
          monogram: makeMonogram(rName),
          accentColor: '#FF3B5C',
          verified: true,
          followers: 320000,
          relationship: rivalDynamic === 'Enemies' ? -45 : -15,
          mood: 'Suspicious',
        },
        {
          id: `u_npc_1_${Date.now().toString(36)}`,
          name: aName,
          handle: normalizeHandle(aName, aName),
          role: allyRole.trim() || 'Trusted Insider',
          bio: `Always has your back in ${cleanTitle}.`,
          personality: 'Warm, perceptive, fiercely loyal when drama erupts.',
          relationshipRole: allyDynamic || 'Best Friends',
          avatarUrl: null,
          monogram: makeMonogram(aName),
          accentColor: '#10B981',
          verified: true,
          followers: 240000,
          relationship: allyDynamic === 'Lovers' ? 88 : 58,
          mood: 'Ready',
        },
        {
          id: `u_npc_2_${Date.now().toString(36)}`,
          name: 'The Whisperer',
          handle: '@world_gossip',
          role: 'Anonymous Rumor Mill',
          bio: `Nothing stays secret for long in ${cleanTitle}.`,
          personality: 'Sensationalist gossip chronicler who loves exposing private alliances.',
          relationshipRole: 'Rivals',
          avatarUrl: null,
          monogram: 'TW',
          accentColor: '#6366F1',
          verified: true,
          followers: 450000,
          relationship: -20,
          mood: 'Lurking',
        },
      ];
    }

    const leadNpc = finalNpcs[0];
    const parsedTrends = trendsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4)
      .map((tag, idx) => ({
        tag: tag.startsWith('#') ? tag : `#${tag.replace(/\s+/g, '')}`,
        category: cleanTitle,
        postsCount: 18500 - idx * 3200,
      }));

    const universe: ScenarioDefinition = {
      id: initialUniverse?.id || `custom_${cleanTitle.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)}_${Date.now().toString(36)}`,
      title: cleanTitle,
      subtitle: subtitle.trim() || 'Custom user-created universe',
      settingDescription:
        settingDescription.trim() ||
        `An original world created on the STATUS: PULSE platform. Rise to 1,000,000 followers and shape every alliance.`,
      isCustom: true,
      startingFollowers: Math.max(500, Number(startingFollowers) || 5000),
      targetFollowers: 1000000,
      defaultPlayer: {
        name: cleanPlayerName,
        handle: cleanPlayerHandle,
        role: playerRole.trim() || 'Main Character',
        bio: playerBio.trim() || `Navigating ${cleanTitle} one post at a time.`,
        avatarUrl: initialUniverse?.defaultPlayer.avatarUrl || ASSETS.avatarPlayer,
      },
      npcs: finalNpcs,
      initialPosts: initialUniverse?.initialPosts?.length
        ? initialUniverse.initialPosts
        : [
            {
              id: `u-post-${Date.now()}`,
              authorId: leadNpc.id,
              authorName: leadNpc.name,
              authorHandle: leadNpc.handle,
              authorAvatarUrl: leadNpc.avatarUrl,
              authorMonogram: leadNpc.monogram,
              authorAccent: leadNpc.accentColor,
              verified: leadNpc.verified,
              content:
                starterPostText.trim() ||
                `Everyone in ${cleanTitle} is talking today. Let's see who actually has what it takes to run this timeline.`,
              likes: 11200,
              reposts: 1640,
              likedByPlayer: false,
              repostedByPlayer: false,
              dayPosted: 1,
              timestampLabel: '20m ago',
              comments: [],
            },
          ],
      initialTrends:
        parsedTrends.length > 0
          ? parsedTrends
          : [{ tag: '#NewEra', category: cleanTitle, postsCount: 14200 }],
      initialHeadline: {
        id: `hl-u-${Date.now()}`,
        source: (headlineSource.trim() || 'WORLD PULSE').toUpperCase(),
        headline: headlineTitle.trim() || `Newcomer Enters ${cleanTitle} — Alliances Already Shifting`,
        summary:
          headlineSummary.trim() ||
          `Insiders are watching closely as ${cleanPlayerName} steps into the spotlight.`,
        day: 1,
      },
      activities:
        generatedActivities && generatedActivities.length > 0
          ? generatedActivities
          : [
              {
                id: 'u-act-1',
                title: 'Make a Bold Public Statement',
                description: `Take center stage in ${cleanTitle} and rally supporters behind your vision.`,
                riskLabel: 'Medium risk',
                potentialLabel: '+4K to +35K followers',
                category: 'media',
              },
              {
                id: 'u-act-2',
                title: 'Secret Late-Night Meetup',
                description: 'Build an unexpected bond or spark romance away from the cameras.',
                riskLabel: 'Low risk',
                potentialLabel: '+Relationship boost',
                category: 'vztahy',
              },
              {
                id: 'u-act-3',
                title: 'Showcase Your Signature Talent',
                description: 'Prove why you belong at the top with a standout performance.',
                riskLabel: 'Low risk',
                potentialLabel: '+3K to +25K followers',
                category: 'tvorba',
              },
              {
                id: 'u-act-4',
                title: 'Expose a Rival’s Secret',
                description: 'Drop receipts on the timeline. Explosive reach with major fallout.',
                riskLabel: 'High risk',
                potentialLabel: 'Massive viral drama',
                category: 'drama',
              },
            ],
    };

    onSave(universe);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="universe-modal-title"
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-[#12151E] border border-white/15 rounded-2xl p-6 space-y-5 my-auto max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FF3B5C]/15 border border-[#FF3B5C]/40 flex items-center justify-center text-[#FF3B5C] shrink-0">
              <Globe2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="universe-modal-title" className="font-display font-extrabold text-xl text-white">
                {isEditing ? `Edit ${initialUniverse?.title}` : 'Create New Universe'}
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Build any fandom, fantasy realm, or original world on the platform
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close universe creator"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* AI Universe Generator */}
        <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3.5 space-y-2.5">
          <div className="text-xs font-semibold text-[#E5E7EB]">
            AI Worldbuilder (optional — auto-fills characters, setting &amp; events)
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={aiConcept}
              onChange={(e) => setAiConcept(e.target.value)}
              placeholder="e.g. 'Bridgerton Regency Society', 'Marvel Avengers', 'Cyberpunk Night City'..."
              aria-label="Universe idea for AI worldbuilder"
              className="flex-1 bg-[#12151E] border border-white/15 rounded-lg px-3 py-2 text-sm text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#FF3B5C]"
            />
            <button
              type="button"
              disabled={isGenerating}
              onClick={handleGenerateWithAI}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1E2333] hover:bg-[#2A3147] border border-white/15 text-white text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4 text-[#FF3B5C]" aria-hidden="true" />
              <span>{isGenerating ? 'Building World...' : 'Generate with AI'}</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <p role="alert" className="text-xs text-[#FCA5A5] bg-[#1F1216] border border-[#EF4444]/40 rounded-lg px-3 py-2">
            {errorMsg}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#9CA3AF]">Universe Name</span>
              <input
                type="text"
                required
                maxLength={48}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Stranger Things Hawkins"
                className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FF3B5C]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#9CA3AF]">Short Tagline</span>
              <input
                type="text"
                maxLength={64}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="e.g. Supernatural secrets & small-town rumors"
                className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FF3B5C]"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#9CA3AF]">World Premise</span>
            <textarea
              rows={2}
              maxLength={240}
              value={settingDescription}
              onChange={(e) => setSettingDescription(e.target.value)}
              placeholder="Describe the setting, stakes, and vibe of this universe..."
              className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FF3B5C] resize-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#9CA3AF]">Default Hero Name</span>
              <input
                type="text"
                maxLength={32}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Alex Mercer"
                className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FF3B5C]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#9CA3AF]">Hero Role</span>
              <input
                type="text"
                maxLength={36}
                value={playerRole}
                onChange={(e) => setPlayerRole(e.target.value)}
                placeholder="New Arrival"
                className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FF3B5C]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#9CA3AF]">Starting Followers</span>
              <input
                type="number"
                min={500}
                max={200000}
                value={startingFollowers}
                onChange={(e) => setStartingFollowers(Number(e.target.value))}
                className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white font-mono-nums focus:outline-none focus:border-[#FF3B5C]"
              />
            </label>
          </div>

          {generatedNpcs && generatedNpcs.length > 0 ? (
            <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-[#10B981]">
                Starter Cast Ready ({generatedNpcs.length} characters)
              </div>
              <div className="text-xs text-[#9CA3AF]">
                {generatedNpcs.map((n) => `${n.name} (${n.relationshipRole})`).join(' · ')}
              </div>
              <div className="text-[11px] text-[#6B7280]">
                You can customize every character further in the “Customize Cast” tab after saving.
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#0B0D13] border border-white/10 rounded-xl p-3.5">
              <div className="space-y-2">
                <span className="text-xs font-semibold text-[#E5E7EB]">Starter Character #1</span>
                <input
                  type="text"
                  value={rivalName}
                  onChange={(e) => setRivalName(e.target.value)}
                  placeholder="Name (e.g. Soren Vale)"
                  className="w-full rounded-lg bg-[#12151E] border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF3B5C]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={rivalRole}
                    onChange={(e) => setRivalRole(e.target.value)}
                    placeholder="Role"
                    className="w-full rounded-lg bg-[#12151E] border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF3B5C]"
                  />
                  <select
                    value={rivalDynamic}
                    onChange={(e) => setRivalDynamic(e.target.value)}
                    className="w-full rounded-lg bg-[#12151E] border border-white/15 px-2 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF3B5C]"
                  >
                    <option value="Enemies">Enemies</option>
                    <option value="Rivals">Rivals</option>
                    <option value="Exes">Exes</option>
                    <option value="Lovers">Lovers</option>
                    <option value="Friends">Friends</option>
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <span className="text-xs font-semibold text-[#E5E7EB]">Starter Character #2</span>
                <input
                  type="text"
                  value={allyName}
                  onChange={(e) => setAllyName(e.target.value)}
                  placeholder="Name (e.g. Lyra Vance)"
                  className="w-full rounded-lg bg-[#12151E] border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF3B5C]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={allyRole}
                    onChange={(e) => setAllyRole(e.target.value)}
                    placeholder="Role"
                    className="w-full rounded-lg bg-[#12151E] border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF3B5C]"
                  />
                  <select
                    value={allyDynamic}
                    onChange={(e) => setAllyDynamic(e.target.value)}
                    className="w-full rounded-lg bg-[#12151E] border border-white/15 px-2 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF3B5C]"
                  >
                    <option value="Best Friends">Best Friends</option>
                    <option value="Friends">Friends</option>
                    <option value="Lovers">Lovers</option>
                    <option value="Secret Crush">Secret Crush</option>
                    <option value="Mentor">Mentor</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#9CA3AF]">Trending Hashtags (comma separated)</span>
            <input
              type="text"
              value={trendsRaw}
              onChange={(e) => setTrendsRaw(e.target.value)}
              placeholder="#HawkinsLab, #UpsideDown, #ArcadeMystery"
              className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FF3B5C]"
            />
          </label>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-white/10">
            <div>
              {isEditing && onDelete && (
                <button
                  type="button"
                  onClick={onDelete}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-transparent hover:bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#FCA5A5] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Delete Universe</span>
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
                {isEditing ? 'Save Universe' : 'Publish Universe'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
