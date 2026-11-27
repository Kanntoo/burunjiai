import { useEffect, useState } from 'react';
import {
  Camera,
  ExternalLink,
  Flame,
  Heart,
  MessageCircle,
  MessageSquare,
  Newspaper,
  Repeat2,
  Shield,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { GameState, PostItem } from '../game/types';
import { formatFollowers, getCareerTier, getRelationshipProgress, getRelationshipStage, getReputationLabel, makeMonogram } from '../game/rules';
import { Avatar } from './Avatar';
import { resolveSceneUrl, STORY_SCENES } from '../game/scenarios';

interface ProfileModalProps {
  state: GameState;
  characterId: string; // 'player', npc id, handle, or 'anon_news'
  onClose: () => void;
  onMessageNpc?: (npcId: string) => void;
  onUpdatePlayerAvatar?: (avatarUrl: string) => void;
}

export function ProfileModal({
  state,
  characterId,
  onClose,
  onMessageNpc,
  onUpdatePlayerAvatar,
}: ProfileModalProps) {
  const [activeTab, setActiveTab] = useState<'posts' | 'about'>('posts');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const safeId = (characterId || 'player').trim();
  const isPlayer =
    safeId === 'player' ||
    safeId.toLowerCase() === (state.player.handle || '').toLowerCase() ||
    safeId.toLowerCase() === (state.player.name || '').toLowerCase();

  const npc = !isPlayer
    ? state.npcs.find(
        (n) =>
          n.id === safeId ||
          n.handle.toLowerCase() === safeId.toLowerCase() ||
          n.name.toLowerCase() === safeId.toLowerCase()
      )
    : null;

  const isAnonNews =
    !isPlayer &&
    !npc &&
    (safeId === 'anon_news' ||
      safeId.toLowerCase().includes('anon') ||
      safeId.toLowerCase().includes('news') ||
      safeId.toLowerCase().includes('tea') ||
      safeId.toLowerCase().includes('leaks'));

  // If not player, not npc, and not anon news: look up if this was a known post or comment author
  const matchedPost =
    !isPlayer && !npc && !isAnonNews
      ? state.posts.find(
          (p) => p.authorId === safeId || p.authorHandle.toLowerCase() === safeId.toLowerCase()
        )
      : null;
  const matchedComment =
    !isPlayer && !npc && !isAnonNews
      ? state.posts
          .flatMap((p) => p.comments)
          .find((c) => c.authorId === safeId || c.authorHandle.toLowerCase() === safeId.toLowerCase())
      : null;

  // Account details based on who was clicked
  const profile = isPlayer
    ? {
        id: 'player',
        name: state.player.name,
        handle: state.player.handle,
        role: state.player.role,
        bio: state.player.bio,
        avatarUrl: state.player.avatarUrl,
        monogram: makeMonogram(state.player.name),
        followers: state.player.followers,
        verified: state.player.followers >= 50_000,
        accentColor: '#FF3B5C',
        aura: state.player.aura,
        reputation: state.player.reputation,
        career: getCareerTier(state.player.followers).title,
        mood: 'Active on Timeline',
        coverGradient: 'linear-gradient(135deg, #3B0764 0%, #1E1B4B 50%, #0F172A 100%)',
        isAnon: false,
      }
    : npc
    ? {
        id: npc.id,
        name: npc.name,
        handle: npc.handle,
        role: npc.role,
        bio: npc.bio,
        avatarUrl: npc.avatarUrl,
        monogram: npc.monogram,
        followers: npc.followers,
        verified: npc.verified,
        accentColor: npc.accentColor || '#6366F1',
        relationship: npc.relationship,
        stage: getRelationshipStage(npc.relationship),
        dynamic: npc.relationshipRole || 'Neutral',
        personality: npc.personality,
        vibe: npc.aestheticVibe,
        mood: npc.mood,
        coverGradient: 'linear-gradient(135deg, #1E1B4B 0%, #172554 50%, #042F2E 100%)',
        isAnon: false,
      }
    : matchedPost || matchedComment
    ? {
        id: safeId,
        name: matchedPost?.authorName || matchedComment?.authorName || safeId,
        handle: matchedPost?.authorHandle || matchedComment?.authorHandle || `@${safeId}`,
        role: 'Timeline Commentator & Fan',
        bio: 'Active campus voice on the timeline following drama, hot takes, and events.',
        avatarUrl: matchedPost?.authorAvatarUrl ?? matchedComment?.authorAvatarUrl ?? null,
        monogram: matchedPost?.authorMonogram || matchedComment?.authorMonogram || makeMonogram(safeId),
        followers: 4800,
        verified: matchedPost?.verified ?? matchedComment?.verified ?? false,
        accentColor: matchedPost?.authorAccent || matchedComment?.authorAccent || '#EC4899',
        mood: 'Chatting on Timeline',
        coverGradient: 'linear-gradient(135deg, #500724 0%, #1F1235 50%, #0F172A 100%)',
        isAnon: false,
      }
    : {
        id: 'anon_news',
        name: 'The Anonymous News Network',
        handle: '@pulse_anon_tea',
        role: 'Underground Gossip & Leak Wire',
        bio: 'Unfiltered leaks, confidential sightings, and the raw truth from across the universe.',
        avatarUrl: null,
        monogram: 'TEA',
        followers: 125000,
        verified: true,
        accentColor: '#F59E0B',
        mood: 'Investigating',
        coverGradient: 'linear-gradient(135deg, #451A03 0%, #292524 50%, #0C0A09 100%)',
        isAnon: true,
      };

  // Find posts belonging to this account
  const accountPosts = state.posts.filter((p) => {
    if (isPlayer) return p.authorId === 'player';
    if (npc) return p.authorId === npc.id;
    if (isAnonNews) return p.isAnonymousNews || p.authorId === 'anon_news';
    return p.authorId === safeId || p.comments.some((c) => c.authorId === safeId);
  });

  const repInfo = getReputationLabel(state.player.reputation);
  const relProgress = npc ? getRelationshipProgress(npc.relationship) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="profile-modal"
      aria-label={`${profile.name} Account Page`}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#12151E] border border-white/15 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl space-y-0 relative animate-in fade-in zoom-in-95 duration-150">
        {/* Top Cover Banner */}
        <div
          style={{ background: profile.coverGradient }}
          className="h-32 sm:h-40 w-full relative p-4 flex items-start justify-between"
        >
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/10 text-[11px] font-semibold text-white/90">
              {state.scenarioTitle}
            </span>
            {profile.isAnon && (
              <span className="px-2.5 py-1 rounded-full bg-[#F59E0B]/30 backdrop-blur-md border border-[#F59E0B]/50 text-[11px] font-bold text-[#F59E0B] flex items-center gap-1">
                <Newspaper className="w-3 h-3" />
                <span>ANON NEWS WIRE</span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close account page"
            className="w-9 h-9 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer transition-colors border border-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Profile Card Body */}
        <div className="px-5 sm:px-7 pb-6 space-y-5 -mt-14 relative z-10">
          {/* Avatar + Main Details */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex items-end gap-3.5">
              <div className="p-1 rounded-full bg-[#12151E] ring-4 ring-[#12151E] shadow-xl">
                <Avatar
                  src={profile.avatarUrl}
                  name={profile.name}
                  monogram={profile.monogram}
                  accentColor={profile.accentColor}
                  size="xl"
                  verified={profile.verified}
                />
              </div>
              <div className="pb-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h1 className="font-display font-extrabold text-xl text-white truncate">{profile.name}</h1>
                  {profile.verified && <Shield className="w-4 h-4 text-[#FF3B5C] fill-[#FF3B5C] shrink-0" />}
                </div>
                <div className="text-xs text-[#9CA3AF] truncate">{profile.handle}</div>
                <div className="text-xs text-[#C084FC] font-semibold mt-0.5">{profile.role}</div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-2 pt-1 sm:pt-0">
              {!isPlayer && npc && onMessageNpc && (
                <button
                  type="button"
                  onClick={() => {
                    onMessageNpc(npc.id);
                    onClose();
                  }}
                  className="min-h-[38px] px-4 py-2 rounded-xl bg-[#FF3B5C] hover:bg-[#E12D4B] text-white text-xs font-display font-bold flex items-center gap-2 cursor-pointer transition-colors shadow-lg shadow-[#FF3B5C]/20"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Send DM</span>
                </button>
              )}
              {isPlayer && onUpdatePlayerAvatar && (
                <label className="min-h-[38px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors">
                  <Camera className="w-4 h-4 text-[#FF3B5C]" />
                  <span>Change Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          onUpdatePlayerAvatar(reader.result);
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                    className="sr-only"
                  />
                </label>
              )}
            </div>
          </div>

          {/* Bio */}
          <p className="text-sm text-[#E5E7EB] leading-relaxed bg-[#0B0D13] border border-white/10 rounded-2xl p-4">
            {profile.bio}
          </p>

          {/* Stats Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3 text-center">
              <div className="text-[11px] text-[#9CA3AF]">Followers</div>
              <div className="font-mono-nums font-bold text-base text-white tabular-nums mt-0.5">
                {formatFollowers(profile.followers)}
              </div>
            </div>

            {isPlayer ? (
              <>
                <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3 text-center">
                  <div className="text-[11px] text-[#9CA3AF]">Aura</div>
                  <div className="font-mono-nums font-bold text-base text-[#A855F7] tabular-nums mt-0.5">
                    {state.player.aura}
                  </div>
                </div>
                <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3 text-center">
                  <div className="text-[11px] text-[#9CA3AF]">Reputation</div>
                  <div className="font-mono-nums font-bold text-base text-[#10B981] tabular-nums mt-0.5">
                    {state.player.reputation}%
                  </div>
                </div>
                <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3 text-center">
                  <div className="text-[11px] text-[#9CA3AF]">Career Tier</div>
                  <div className="font-mono-nums font-bold text-xs text-[#FF3B5C] truncate mt-1">
                    {profile.career}
                  </div>
                </div>
              </>
            ) : npc ? (
              <>
                <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3 text-center">
                  <div className="text-[11px] text-[#9CA3AF]">Affinity with You</div>
                  <div className="font-mono-nums font-bold text-base text-[#10B981] tabular-nums mt-0.5">
                    {npc.relationship > 0 ? `+${npc.relationship}` : npc.relationship}/100
                  </div>
                </div>
                <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3 text-center">
                  <div className="text-[11px] text-[#9CA3AF]">Relationship Level</div>
                  <div className="font-mono-nums font-bold text-xs text-white truncate mt-1">
                    {profile.stage}
                  </div>
                </div>
                <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3 text-center">
                  <div className="text-[11px] text-[#9CA3AF]">Special Role</div>
                  <div className="font-mono-nums font-bold text-xs text-[#FF3B5C] truncate mt-1">
                    {profile.dynamic}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3 text-center">
                  <div className="text-[11px] text-[#9CA3AF]">Status</div>
                  <div className="font-mono-nums font-bold text-xs text-[#F59E0B] truncate mt-1">
                    Confidential
                  </div>
                </div>
                <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3 text-center">
                  <div className="text-[11px] text-[#9CA3AF]">Network</div>
                  <div className="font-mono-nums font-bold text-xs text-white truncate mt-1">
                    Global Wire
                  </div>
                </div>
                <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3 text-center">
                  <div className="text-[11px] text-[#9CA3AF]">Reliability</div>
                  <div className="font-mono-nums font-bold text-xs text-[#10B981] truncate mt-1">
                    99.4% Leaks
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Tabs: Posts vs About Lore */}
          <div className="border-b border-white/10 flex items-center gap-6 text-sm font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('posts')}
              className={`pb-2.5 transition-colors border-b-2 cursor-pointer flex items-center gap-2 ${
                activeTab === 'posts'
                  ? 'border-[#FF3B5C] text-white'
                  : 'border-transparent text-[#9CA3AF] hover:text-white'
              }`}
            >
              <Flame className="w-4 h-4 text-[#FF3B5C]" />
              <span>Posts ({accountPosts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('about')}
              className={`pb-2.5 transition-colors border-b-2 cursor-pointer flex items-center gap-2 ${
                activeTab === 'about'
                  ? 'border-[#A855F7] text-white'
                  : 'border-transparent text-[#9CA3AF] hover:text-white'
              }`}
            >
              <Sparkles className="w-4 h-4 text-[#A855F7]" />
              <span>About &amp; Vibe</span>
            </button>
          </div>

          {/* Tab Content */}
          {activeTab === 'posts' ? (
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {accountPosts.length === 0 ? (
                <div className="p-8 text-center text-[#9CA3AF] bg-[#0B0D13] border border-white/5 rounded-2xl space-y-1">
                  <p className="text-sm font-medium">No posts published yet.</p>
                  <p className="text-xs text-[#6B7280]">
                    {isPlayer ? 'Post a status on your feed to see it here!' : 'Check back as the timeline progresses.'}
                  </p>
                </div>
              ) : (
                accountPosts.map((post) => (
                  <div
                    key={post.id}
                    className="p-4 rounded-xl bg-[#0B0D13] border border-white/10 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                      <span>{post.timestampLabel}</span>
                      {post.tag && <span className="text-[#A855F7]">{post.tag}</span>}
                    </div>
                    <p className="text-sm text-white leading-relaxed">{post.content}</p>
                    {post.imageUrl && (
                      <div className="rounded-lg overflow-hidden border border-white/10 max-h-40">
                        <img
                          src={post.imageUrl}
                          alt="Post photo"
                          referrerPolicy="no-referrer"
                          className="w-full h-36 object-cover"
                        />
                      </div>
                    )}
                    <div className="flex items-center gap-4 text-xs text-[#9CA3AF] pt-1">
                      <span className="flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5 fill-[#FF3B5C]/30 text-[#FF3B5C]" />
                        <span>{formatFollowers(post.likes)}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <Repeat2 className="w-3.5 h-3.5 text-[#10B981]" />
                        <span>{formatFollowers(post.reposts)}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageSquare className="w-3.5 h-3.5 text-[#38BDF8]" />
                        <span>{post.comments.length}</span>
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-3.5 max-h-72 overflow-y-auto pr-1 text-xs text-[#D1D5DB]">
              {npc && (
                <>
                  <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3.5 space-y-1">
                    <span className="text-[11px] font-semibold text-[#9CA3AF] uppercase">Personality &amp; Speech</span>
                    <p className="text-sm text-white leading-relaxed">{npc.personality}</p>
                  </div>
                  {npc.aestheticVibe && (
                    <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3.5 flex items-center justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-semibold text-[#F59E0B] uppercase">Pinterest Aesthetic</span>
                        <p className="text-sm text-white mt-0.5">{npc.aestheticVibe}</p>
                      </div>
                      <a
                        href={`https://www.pinterest.com/search/pins/?q=${encodeURIComponent(npc.name)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0"
                      >
                        <span>View Pins</span>
                        <ExternalLink className="w-3.5 h-3.5 text-[#FF3B5C]" />
                      </a>
                    </div>
                  )}
                  {relProgress && (
                    <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-[#9CA3AF] uppercase">Progression to Next Tier</span>
                        <span className="text-xs font-bold text-white">
                          {relProgress.nextThreshold !== null
                            ? `${relProgress.pointsToNext} pts to ${relProgress.nextLabel}`
                            : 'Maximum Relationship Achieved'}
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#FF3B5C] to-[#10B981] transition-all"
                          style={{
                            width: `${Math.min(100, Math.max(5, ((npc.relationship + 100) / 200) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </>
              )}
              {isPlayer && (
                <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3.5 space-y-2">
                  <div className="text-sm font-semibold text-white">Protagonist Details</div>
                  <p className="text-xs text-[#9CA3AF] leading-relaxed">
                    You are navigating the timeline in {state.scenarioTitle}. Make posts, host activities, steer the story, and grow your followers to reach legendary status!
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
