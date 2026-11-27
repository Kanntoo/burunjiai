import { useState } from 'react';
import {
  Calendar,
  Check,
  Heart,
  ImagePlus,
  MessageSquare,
  Newspaper,
  Repeat2,
  Send,
  Sparkles,
  Users,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { ActivitySession, GameState, NPCCharacter, PostItem, PostMood, StoryActDef } from '../game/types';
import { STORY_SCENES } from '../game/scenarios';
import { formatFollowers, makeMonogram } from '../game/rules';
import { resizeImageFileToDataUrl } from '../utils/imageUpload';
import { Avatar } from './Avatar';
import { StoriesBar } from './StoriesBar';
import { StoryArcPanel } from './StoryArcPanel';

interface FeedViewProps {
  state: GameState;
  draftText: string;
  onChangeDraft: (text: string) => void;
  isPosting: boolean;
  replyingPostId: string | null;
  runningActivityId: string | null;
  activitySession: ActivitySession | null;
  onPublishPost: (text: string, mood: PostMood, imageUrl?: string | null) => Promise<void>;
  onToggleLike: (postId: string) => void;
  onToggleRepost: (postId: string) => void;
  onReplyToPost: (post: PostItem, replyText: string) => Promise<void>;
  onAddPlayerStory: (input: {
    caption: string;
    imageUrl: string | null;
    bgGradient?: string;
  }) => void;
  onViewStory: (storyId: string) => void;
  onReplyToStory: (npcId: string, storyCaption: string, replyText: string) => Promise<void>;
  onPlayStoryChapter: (act: StoryActDef) => Promise<void>;
  onAdvanceStoryAct: () => void;
  onStartActivitySession: (input: {
    title: string;
    description: string;
    scheduledTime: string;
    attendeeIds: string[];
  }) => Promise<void>;
  onAlterActivitySession: (alterationText: string) => Promise<void>;
  onFinalizeActivitySession: () => Promise<void>;
  onCancelActivitySession: () => void;
  onOpenProfile: (characterId: string) => void;
}

const MOODS: Array<{ id: PostMood; label: string }> = [
  { id: 'chill', label: 'Chill' },
  { id: 'hype', label: 'Hype' },
  { id: 'promo', label: 'Promo' },
  { id: 'vulnerable', label: 'Honest' },
  { id: 'shade', label: 'Shade' },
];

const QUICK_POST_SCENES: Array<{ label: string; url: string }> = [
  { label: 'Backstage', url: STORY_SCENES.backstage },
  { label: 'Studio', url: STORY_SCENES.studio },
  { label: 'Castle Hall', url: STORY_SCENES.magic },
  { label: 'Forest', url: STORY_SCENES.forest },
];

const TIME_PRESETS = [
  'Tonight · 11:00 PM',
  'After Curfew · Midnight',
  'Great Hall · Noon',
  'Dawn · Black Lake',
];

interface ParsedStoryItem {
  type: 'dialogue' | 'narrative';
  speaker?: string;
  quote?: string;
  action?: string;
  text?: string;
}

function parseStoryTextBlocks(
  rawText: string,
  npcs: NPCCharacter[],
  playerName: string
): ParsedStoryItem[] {
  // Pattern matches either Speaker: "quote" or standalone "quote" / “quote”
  const regex = /([A-Za-z0-9\s"'-]{2,25}:\s*["“][^"”]+["”]|["“][^"”]+["”])/g;
  const blocks: ParsedStoryItem[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(rawText)) !== null) {
    if (match.index > lastIndex) {
      const narrative = rawText.slice(lastIndex, match.index).trim();
      if (narrative) {
        blocks.push({ type: 'narrative', text: narrative });
      }
    }

    const matchedSegment = match[1];
    if (matchedSegment.includes(':')) {
      const colonIdx = matchedSegment.indexOf(':');
      const rawSpeaker = matchedSegment.slice(0, colonIdx).replace(/["']/g, '').trim();
      const quote = matchedSegment
        .slice(colonIdx + 1)
        .trim()
        .replace(/^["“]|["”]$/g, '');

      const isPlayer =
        rawSpeaker.toLowerCase() === playerName.toLowerCase() ||
        rawSpeaker.toLowerCase() === 'you' ||
        rawSpeaker.toLowerCase() === 'player';
      const matchedNpc = npcs.find(
        (n) =>
          n.name.toLowerCase() === rawSpeaker.toLowerCase() ||
          n.handle.toLowerCase() === rawSpeaker.toLowerCase() ||
          rawSpeaker.toLowerCase().includes(n.name.toLowerCase()) ||
          n.name.toLowerCase().includes(rawSpeaker.toLowerCase())
      );

      blocks.push({
        type: 'dialogue',
        speaker: isPlayer ? `${playerName} (You)` : matchedNpc?.name || rawSpeaker,
        quote,
      });
    } else {
      const quote = matchedSegment.replace(/^["“]|["”]$/g, '');
      const surrounding = rawText.slice(
        Math.max(0, match.index - 60),
        Math.min(rawText.length, match.index + match[0].length + 60)
      );
      let detected = 'Spoken Line';
      for (const n of npcs) {
        if (surrounding.toLowerCase().includes(n.name.toLowerCase())) {
          detected = n.name;
          break;
        }
      }
      if (
        detected === 'Spoken Line' &&
        (surrounding.toLowerCase().includes(playerName.toLowerCase()) ||
          surrounding.toLowerCase().includes(' you said') ||
          surrounding.toLowerCase().includes(' you whispered') ||
          surrounding.toLowerCase().includes(' you asked'))
      ) {
        detected = `${playerName} (You)`;
      }

      blocks.push({
        type: 'dialogue',
        speaker: detected,
        quote,
      });
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < rawText.length) {
    const trailing = rawText.slice(lastIndex).trim();
    if (trailing) {
      blocks.push({ type: 'narrative', text: trailing });
    }
  }

  // If no quotes matched at all, return the clean paragraph as narrative
  if (blocks.length === 0 && rawText.trim()) {
    blocks.push({ type: 'narrative', text: rawText.trim() });
  }

  return blocks;
}

export function FeedView({
  state,
  draftText,
  onChangeDraft,
  isPosting,
  replyingPostId,
  runningActivityId,
  activitySession,
  onPublishPost,
  onToggleLike,
  onToggleRepost,
  onReplyToPost,
  onAddPlayerStory,
  onViewStory,
  onReplyToStory,
  onPlayStoryChapter,
  onAdvanceStoryAct,
  onStartActivitySession,
  onAlterActivitySession,
  onFinalizeActivitySession,
  onCancelActivitySession,
  onOpenProfile,
}: FeedViewProps) {
  const [composerMode, setComposerMode] = useState<'post' | 'activity'>('post');
  const [mood, setMood] = useState<PostMood>('hype');
  const [attachedImageUrl, setAttachedImageUrl] = useState<string | null>(null);
  const [showPhotoPicker, setShowPhotoPicker] = useState(false);
  const [openReplyPostId, setOpenReplyPostId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Interactive Activity builder state
  const [actTitle, setActTitle] = useState('');
  const [actTime, setActTime] = useState('Tonight · 11:00 PM');
  const [actDescription, setActDescription] = useState('');
  const [actAttendeeIds, setActAttendeeIds] = useState<string[]>(() =>
    state.npcs.slice(0, 2).map((n) => n.id)
  );
  const [attendeeSearch, setAttendeeSearch] = useState('');
  const [alterInput, setAlterInput] = useState('');
  const [isGeneratingStory, setIsGeneratingStory] = useState(false);

  const canPost = draftText.trim().length > 0 && !isPosting;
  const filteredNpcs = state.npcs.filter((n) => {
    const q = attendeeSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      n.name.toLowerCase().includes(q) ||
      n.handle.toLowerCase().includes(q) ||
      n.role.toLowerCase().includes(q)
    );
  });

  const toggleAttendee = (npcId: string) => {
    setActAttendeeIds((prev) =>
      prev.includes(npcId) ? prev.filter((id) => id !== npcId) : [...prev, npcId]
    );
  };

  const handleSubmitPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canPost) return;
    const imgToSend = attachedImageUrl;
    setAttachedImageUrl(null);
    setShowPhotoPicker(false);
    await onPublishPost(draftText.trim(), mood, imgToSend);
  };

  const handleStartActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actDescription.trim() || isGeneratingStory) return;
    setIsGeneratingStory(true);
    try {
      await onStartActivitySession({
        title: actTitle.trim() || 'Secret Meetup',
        description: actDescription.trim(),
        scheduledTime: actTime.trim() || 'Tonight · 11:00 PM',
        attendeeIds: actAttendeeIds,
      });
      setActTitle('');
      setActDescription('');
    } finally {
      setIsGeneratingStory(false);
    }
  };

  const handleAlterStory = async (twistText?: string) => {
    const textToApply = (twistText ?? alterInput).trim();
    if (!textToApply || !activitySession || activitySession.isUpdating) return;
    setAlterInput('');
    await onAlterActivitySession(textToApply);
  };

  const handleSubmitReply = async (e: React.FormEvent, post: PostItem) => {
    e.preventDefault();
    const txt = (replyDrafts[post.id] || '').trim();
    if (!txt || replyingPostId) return;
    setReplyDrafts((prev) => ({ ...prev, [post.id]: '' }));
    await onReplyToPost(post, txt);
  };

  return (
    <div className="space-y-5">
      {/* Instagram-style Stories Bar */}
      <StoriesBar
        state={state}
        onAddPlayerStory={onAddPlayerStory}
        onViewStory={onViewStory}
        onReplyToStory={onReplyToStory}
        onOpenProfile={onOpenProfile}
      />

      {/* Story Goal Panel (30 Acts & 4 Milestone Quests) */}
      {state.playMode === 'goal' && state.storyArc && (
        <StoryArcPanel
          state={state}
          runningActivityId={runningActivityId}
          onPlayStoryChapter={onPlayStoryChapter}
          onAdvanceStoryAct={onAdvanceStoryAct}
        />
      )}

      {/* STATUS-Style POST | ACTIVITY Composer Card */}
      <div className="bg-[#12151E] border border-white/10 rounded-2xl overflow-hidden">
        {/* Top Mode Tabs: POST | ACTIVITY */}
        <div className="grid grid-cols-2 border-b border-white/10 bg-[#0E1118]">
          <button
            type="button"
            data-testid="composer-tab-post"
            onClick={() => setComposerMode('post')}
            className={`py-3 px-4 text-xs font-display font-bold tracking-wider uppercase flex items-center justify-center gap-2 transition-colors border-b-2 cursor-pointer ${
              composerMode === 'post'
                ? 'border-[#FF3B5C] text-white bg-[#12151E]'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FF3B5C]" aria-hidden="true" />
            <span>POST</span>
          </button>
          <button
            type="button"
            data-testid="composer-tab-activity"
            onClick={() => setComposerMode('activity')}
            className={`py-3 px-4 text-xs font-display font-bold tracking-wider uppercase flex items-center justify-center gap-2 transition-colors border-b-2 cursor-pointer ${
              composerMode === 'activity'
                ? 'border-[#A855F7] text-white bg-[#12151E]'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-[#A855F7]" aria-hidden="true" />
            <span>ACTIVITY</span>
            {activitySession && (
              <span className="w-2 h-2 rounded-full bg-[#10B981]" aria-hidden="true" />
            )}
          </button>
        </div>

        {composerMode === 'post' ? (
          <form onSubmit={handleSubmitPost} className="p-4 sm:p-5 space-y-4">
            <div className="flex items-start gap-3.5">
              <Avatar
                src={state.player.avatarUrl}
                name={state.player.name}
                monogram={makeMonogram(state.player.name)}
                size="md"
                verified={state.player.followers >= 50_000}
              />
              <div className="flex-1 min-w-0 space-y-2.5">
                <label htmlFor="status-composer" className="sr-only">
                  Write a new status update
                </label>
                <textarea
                  id="status-composer"
                  value={draftText}
                  onChange={(e) => onChangeDraft(e.target.value)}
                  maxLength={280}
                  rows={3}
                  placeholder="What's happening? Mention a @character, share a photo, or spark drama..."
                  className="w-full bg-[#0B0D13] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#FF3B5C] resize-none"
                />

                {attachedImageUrl && (
                  <div className="relative rounded-xl overflow-hidden border border-white/10 max-h-52">
                    <img
                      src={attachedImageUrl}
                      alt="Attached post preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-48 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setAttachedImageUrl(null)}
                      aria-label="Remove attached photo"
                      className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {showPhotoPicker && (
                  <div className="flex items-center gap-2 flex-wrap bg-[#0B0D13] border border-white/10 rounded-xl p-2.5">
                    <label className="px-2.5 py-1.5 rounded-lg bg-[#1E2333] hover:bg-[#2A3147] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer">
                      <ImagePlus className="w-3.5 h-3.5 text-[#FF3B5C]" aria-hidden="true" />
                      <span>Upload Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            const dataUrl = await resizeImageFileToDataUrl(file, 900);
                            setAttachedImageUrl(dataUrl);
                          } catch {
                            // Ignore invalid file
                          }
                        }}
                        className="sr-only"
                      />
                    </label>
                    {QUICK_POST_SCENES.map((sc) => (
                      <button
                        key={sc.label}
                        type="button"
                        onClick={() => setAttachedImageUrl(sc.url)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                          attachedImageUrl === sc.url
                            ? 'bg-[#FF3B5C] text-white'
                            : 'bg-[#12151E] border border-white/10 text-[#D1D5DB] hover:text-white'
                        }`}
                      >
                        {sc.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Quick Mention Buttons & Photo Toggle */}
                <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-[#9CA3AF]">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span>Mention:</span>
                    {state.npcs.slice(0, 6).map((npc) => (
                      <button
                        key={npc.id}
                        type="button"
                        onClick={() =>
                          onChangeDraft(
                            draftText.includes(npc.handle)
                              ? draftText
                              : `${draftText}${draftText.endsWith(' ') || draftText === '' ? '' : ' '}${npc.handle} `
                          )
                        }
                        className="px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 text-[#D1D5DB] hover:text-white transition-colors cursor-pointer"
                      >
                        {npc.handle}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPhotoPicker((prev) => !prev)}
                    className="px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/10 text-[#D1D5DB] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-[#FF3B5C]" aria-hidden="true" />
                    <span>{attachedImageUrl ? 'Change Photo' : 'Add Photo'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Mood Selector & Publish CTA */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-white/10">
              <div className="flex items-center gap-1 bg-[#0B0D13] p-1 rounded-lg overflow-x-auto">
                {MOODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMood(m.id)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      mood === m.id
                        ? 'bg-[#1D2231] text-white'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                <span className="text-xs text-[#9CA3AF] font-mono-nums tabular-nums whitespace-nowrap">
                  {draftText.length}/280 · Free
                </span>
                <button
                  type="submit"
                  disabled={!canPost}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#FF3B5C] hover:bg-[#E12D4B] disabled:opacity-45 disabled:hover:bg-[#FF3B5C] text-white text-sm font-display font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>{isPosting ? 'Getting reactions...' : 'Post Status'}</span>
                </button>
              </div>
            </div>
          </form>
        ) : activitySession ? (
          /* Interactive AI Activity Story & Player Alteration View */
          <div data-testid="activity-story-session" className="p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold text-[#A855F7] uppercase tracking-wider">
                  Live Activity Story · {activitySession.scheduledTime}
                </div>
                <h3 className="font-display font-bold text-base text-white mt-0.5">
                  {activitySession.title}
                </h3>
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                  {activitySession.attendeeIds.map((id) => {
                    const npc = state.npcs.find((n) => n.id === id);
                    if (!npc) return null;
                    return (
                      <span
                        key={id}
                        className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[11px] text-[#E5E7EB]"
                      >
                        {npc.name}
                      </span>
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                onClick={onCancelActivitySession}
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-[#9CA3AF] hover:text-white cursor-pointer"
              >
                Discard
              </button>
            </div>

            {/* Narrative Segments & Distinct Spoken Dialogue Cards */}
            <div className="bg-[#0B0D13] border border-white/10 rounded-2xl p-4 space-y-3.5 max-h-80 overflow-y-auto">
              {activitySession.storySegments.map((seg, idx) => {
                if (seg.author === 'player') {
                  return (
                    <div
                      key={idx}
                      className="bg-[#A855F7]/15 border border-[#A855F7]/40 rounded-xl px-4 py-3 text-xs text-[#E9D5FF] space-y-1 shadow-sm"
                    >
                      <div className="font-bold text-[#C084FC] flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
                        <Sparkles className="w-3.5 h-3.5 text-[#C084FC]" />
                        <span>You altered the scene</span>
                      </div>
                      <p className="text-sm text-white italic pl-2 border-l-2 border-[#A855F7]">
                        "{seg.text}"
                      </p>
                    </div>
                  );
                }

                const blocks = parseStoryTextBlocks(seg.text, state.npcs, state.player.name);

                return (
                  <div key={idx} className="space-y-3">
                    {blocks.map((block, bIdx) => {
                      if (block.type === 'dialogue') {
                        return (
                          <div
                            key={bIdx}
                            className="my-3.5 p-3.5 sm:p-4 rounded-xl bg-[#161B2B] border border-[#A855F7]/35 shadow-md space-y-2 transition-all"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-2.5 h-2.5 rounded-full bg-[#C084FC] shrink-0 animate-pulse" />
                                <span className="font-display font-bold text-xs text-[#E9D5FF] tracking-wide truncate">
                                  💬 {block.speaker}
                                </span>
                              </div>
                              <span className="text-[10px] text-[#A855F7] font-semibold tracking-wider uppercase px-2 py-0.5 rounded bg-[#A855F7]/15 shrink-0">
                                Spoken Line
                              </span>
                            </div>
                            <blockquote className="pl-3.5 border-l-2 border-[#A855F7] text-sm sm:text-[15px] font-medium text-white italic leading-relaxed">
                              "{block.quote}"
                            </blockquote>
                            {block.action && (
                              <p className="text-xs text-[#9CA3AF] pl-3.5 leading-snug">
                                ↳ {block.action}
                              </p>
                            )}
                          </div>
                        );
                      }

                      return (
                        <div
                          key={bIdx}
                          className="my-1.5 p-3 rounded-xl bg-[#10131C] border border-white/5 text-sm text-[#D1D5DB] leading-relaxed"
                        >
                          {block.text}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Suggested Twists & Custom Alteration Input */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-[#E5E7EB] flex items-center gap-1.5">
                <Wand2 className="w-3.5 h-3.5 text-[#A855F7]" aria-hidden="true" />
                <span>Alter the Story (optional — steer what happens next)</span>
              </div>

              {activitySession.suggestedTwists.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {activitySession.suggestedTwists.map((twist) => (
                    <button
                      key={twist}
                      type="button"
                      disabled={activitySession.isUpdating || Boolean(runningActivityId)}
                      onClick={() => handleAlterStory(twist)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#1B202E] hover:bg-[#252C3F] border border-[#A855F7]/30 text-xs text-[#E9D5FF] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      + {twist}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  data-testid="activity-alter-input"
                  value={alterInput}
                  onChange={(e) => setAlterInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAlterStory();
                    }
                  }}
                  placeholder="Write your own twist or action to alter how this scene plays out..."
                  className="flex-1 bg-[#0B0D13] border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#A855F7]"
                />
                <button
                  type="button"
                  disabled={!alterInput.trim() || activitySession.isUpdating}
                  onClick={() => handleAlterStory()}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#A855F7] hover:bg-[#9333EA] disabled:opacity-45 text-white text-xs font-display font-bold whitespace-nowrap cursor-pointer"
                >
                  {activitySession.isUpdating ? 'Altering...' : 'Alter Story'}
                </button>
              </div>
            </div>

            {/* Finalize Activity */}
            <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-[11px] text-[#9CA3AF]">
                Finishing awards Aura, Reputation, Character Likeness &amp; triggers an Anonymous News report.
              </span>
              <button
                type="button"
                data-testid="finalize-activity-btn"
                disabled={activitySession.isUpdating || Boolean(runningActivityId)}
                onClick={onFinalizeActivitySession}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] disabled:opacity-50 text-[#051B14] text-sm font-display font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Zap className="w-4 h-4" aria-hidden="true" />
                <span>
                  {runningActivityId === activitySession.id
                    ? 'Posting outcome...'
                    : 'Finish Activity & Post Outcome'}
                </span>
              </button>
            </div>
          </div>
        ) : (
          /* Plan New Activity Form (Attendees, Time, Description) */
          <form onSubmit={handleStartActivity} className="p-4 sm:p-5 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="feed-act-title" className="block text-[11px] font-semibold text-[#9CA3AF] mb-1">
                  Activity Title (optional)
                </label>
                <input
                  id="feed-act-title"
                  type="text"
                  value={actTitle}
                  onChange={(e) => setActTitle(e.target.value)}
                  maxLength={70}
                  placeholder="e.g. Midnight Astronomy Tower Hangout"
                  className="w-full bg-[#0B0D13] border border-white/15 rounded-xl px-3 py-2 text-sm text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#A855F7]"
                />
              </div>

              <div>
                <label htmlFor="feed-act-time" className="block text-[11px] font-semibold text-[#9CA3AF] mb-1 flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-[#A855F7]" aria-hidden="true" />
                  <span>Time of Activity</span>
                </label>
                <input
                  id="feed-act-time"
                  type="text"
                  value={actTime}
                  onChange={(e) => setActTime(e.target.value)}
                  maxLength={40}
                  placeholder="Tonight · 11:00 PM"
                  className="w-full bg-[#0B0D13] border border-white/15 rounded-xl px-3 py-2 text-sm text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#A855F7]"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {TIME_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setActTime(preset)}
                  className={`px-2 py-1 rounded-md text-[11px] cursor-pointer ${
                    actTime === preset
                      ? 'bg-[#A855F7]/20 border border-[#A855F7] text-white'
                      : 'bg-[#0B0D13] border border-white/10 text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            {/* Who Will Attend */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#9CA3AF] flex items-center gap-1">
                  <Users className="w-3 h-3 text-[#A855F7]" aria-hidden="true" />
                  <span>Who Will Attend ({actAttendeeIds.length} selected)</span>
                </span>
                {state.npcs.length > 8 && (
                  <input
                    type="search"
                    value={attendeeSearch}
                    onChange={(e) => setAttendeeSearch(e.target.value)}
                    placeholder="Filter cast..."
                    className="w-36 bg-[#0B0D13] border border-white/10 rounded-lg px-2 py-1 text-[11px] text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#A855F7]"
                  />
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-1">
                {filteredNpcs.map((npc) => {
                  const selected = actAttendeeIds.includes(npc.id);
                  return (
                    <button
                      key={npc.id}
                      type="button"
                      onClick={() => toggleAttendee(npc.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#A855F7]/20 border-[#A855F7] text-white'
                          : 'bg-[#0B0D13] border-white/10 text-[#D1D5DB] hover:border-white/25'
                      }`}
                    >
                      <Avatar
                        src={npc.avatarUrl}
                        name={npc.name}
                        monogram={npc.monogram}
                        accentColor={npc.accentColor}
                        size="sm"
                      />
                      <span>{npc.name}</span>
                      {selected && <Check className="w-3 h-3 text-[#C084FC]" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="feed-act-desc" className="block text-[11px] font-semibold text-[#9CA3AF] mb-1">
                Describe the Activity
              </label>
              <textarea
                id="feed-act-desc"
                data-testid="activity-description-input"
                value={actDescription}
                onChange={(e) => setActDescription(e.target.value)}
                rows={3}
                maxLength={320}
                placeholder="Describe what happens, what sparks drama or romance, or what secret you're uncovering..."
                className="w-full bg-[#0B0D13] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#A855F7] resize-none"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-1 border-t border-white/10">
              <span className="text-[11px] text-[#9CA3AF]">
                AI writes an interactive story you can alter before posting · Free
              </span>
              <button
                type="submit"
                data-testid="generate-activity-story-btn"
                disabled={!actDescription.trim() || isGeneratingStory}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#A855F7] hover:bg-[#9333EA] disabled:opacity-45 text-white text-sm font-display font-bold flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Wand2 className="w-4 h-4" aria-hidden="true" />
                <span>{isGeneratingStory ? 'Writing story...' : 'Generate Activity Story'}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Posts Timeline (Swarming Comments & Anonymous News Posts) */}
      <div className="space-y-4" data-testid="feed-timeline">
        {state.posts.map((post) => {
          const isReplyOpen = openReplyPostId === post.id;
          return (
            <article
              key={post.id}
              data-testid={post.isAnonymousNews ? 'anon-news-post' : 'feed-post'}
              className={`bg-[#12151E] rounded-2xl p-4 sm:p-5 space-y-3.5 border ${
                post.isAnonymousNews ? 'border-[#F59E0B]/40' : 'border-white/10'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  onClick={() => onOpenProfile(post.authorId)}
                  className="flex items-center gap-3 min-w-0 cursor-pointer group"
                >
                  <Avatar
                    src={post.authorAvatarUrl}
                    name={post.authorName}
                    monogram={post.authorMonogram}
                    accentColor={post.authorAccent}
                    size="md"
                    verified={post.verified}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display font-bold text-sm text-white truncate group-hover:text-[#FF3B5C] transition-colors">
                        {post.authorName}
                      </span>
                      {post.isAnonymousNews && (
                        <span className="px-1.5 py-0.5 rounded bg-[#F59E0B]/15 border border-[#F59E0B]/35 text-[10px] font-bold text-[#F59E0B] inline-flex items-center gap-1">
                          <Newspaper className="w-3 h-3" aria-hidden="true" />
                          <span>ANON NEWS</span>
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#9CA3AF] truncate">
                      {post.authorHandle} · {post.timestampLabel}
                      {post.tag ? ` · ${post.tag}` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap justify-end shrink-0">
                  {typeof post.auraImpact === 'number' && post.auraImpact !== 0 && (
                    <span
                      className={`text-xs font-mono-nums font-semibold tabular-nums px-2 py-0.5 rounded-md ${
                        post.auraImpact > 0
                          ? 'bg-[#A855F7]/15 text-[#C084FC]'
                          : 'bg-[#EF4444]/15 text-[#FCA5A5]'
                      }`}
                    >
                      {post.auraImpact > 0 ? '+' : ''}
                      {post.auraImpact} Aura
                    </span>
                  )}
                  {typeof post.followerImpact === 'number' && post.followerImpact !== 0 && (
                    <span
                      className={`text-xs font-mono-nums font-semibold tabular-nums ${
                        post.followerImpact > 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                      }`}
                    >
                      {post.followerImpact > 0 ? '+' : ''}
                      {formatFollowers(post.followerImpact)} followers
                    </span>
                  )}
                </div>
              </div>

              <p className="text-[15px] leading-relaxed text-[#F3F4F6] whitespace-pre-wrap">
                {post.content}
              </p>

              {post.imageUrl && (
                <div className="rounded-xl overflow-hidden border border-white/10 bg-[#0B0D13]">
                  <img
                    src={post.imageUrl}
                    alt={`${post.authorName} post photo`}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[340px] object-cover"
                  />
                </div>
              )}

              <div className="flex items-center gap-6 pt-1 text-xs text-[#9CA3AF]">
                <button
                  type="button"
                  onClick={() => onToggleLike(post.id)}
                  aria-label={`Like post (${post.likes})`}
                  className={`flex items-center gap-1.5 min-h-[36px] transition-colors cursor-pointer ${
                    post.likedByPlayer ? 'text-[#FF3B5C]' : 'hover:text-white'
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 ${post.likedByPlayer ? 'fill-[#FF3B5C]' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="font-mono-nums tabular-nums">{formatFollowers(post.likes)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleRepost(post.id)}
                  aria-label={`Repost (${post.reposts})`}
                  className={`flex items-center gap-1.5 min-h-[36px] transition-colors cursor-pointer ${
                    post.repostedByPlayer ? 'text-[#10B981]' : 'hover:text-white'
                  }`}
                >
                  <Repeat2 className="w-4 h-4" aria-hidden="true" />
                  <span className="font-mono-nums tabular-nums">{formatFollowers(post.reposts)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setOpenReplyPostId(isReplyOpen ? null : post.id)}
                  aria-expanded={isReplyOpen}
                  aria-label={`Comments (${post.comments.length})`}
                  className="flex items-center gap-1.5 min-h-[36px] hover:text-white transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" aria-hidden="true" />
                  <span className="font-mono-nums tabular-nums">{post.comments.length}</span>
                  <span>Reply</span>
                </button>
              </div>

              {post.comments.length > 0 && (
                <div className="pt-3 border-t border-white/10 space-y-2.5">
                  {post.comments.map((cmt) => (
                    <div
                      key={cmt.id}
                      onClick={() => onOpenProfile(cmt.authorId)}
                      className="flex items-start gap-2.5 cursor-pointer group"
                    >
                      <Avatar
                        src={cmt.authorAvatarUrl}
                        name={cmt.authorName}
                        monogram={cmt.authorMonogram}
                        accentColor={cmt.authorAccent}
                        size="sm"
                        verified={cmt.verified}
                      />
                      <div className="flex-1 min-w-0 bg-[#0B0D13] border border-white/10 rounded-xl px-3.5 py-2 group-hover:border-white/25 transition-colors">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-white truncate group-hover:text-[#FF3B5C] transition-colors">
                            {cmt.authorName}{' '}
                            <span className="font-normal text-[#9CA3AF]">{cmt.authorHandle}</span>
                          </span>
                          <span className="text-[#6B7280] font-mono-nums tabular-nums shrink-0">
                            {cmt.likes} ❤
                          </span>
                        </div>
                        <p className="text-sm text-[#E5E7EB] mt-1 leading-snug">{cmt.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {isReplyOpen && (
                <form
                  onSubmit={(e) => handleSubmitReply(e, post)}
                  className="pt-2 flex items-center gap-2"
                >
                  <label htmlFor={`reply-${post.id}`} className="sr-only">
                    Write a reply
                  </label>
                  <input
                    id={`reply-${post.id}`}
                    type="text"
                    value={replyDrafts[post.id] || ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                    }
                    placeholder={`Reply to ${post.authorHandle}...`}
                    className="flex-1 bg-[#0B0D13] border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#FF3B5C]"
                  />
                  <button
                    type="submit"
                    disabled={!(replyDrafts[post.id] || '').trim() || replyingPostId === post.id}
                    aria-label="Send reply"
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1E2333] hover:bg-[#2A3147] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-45 transition-colors cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{replyingPostId === post.id ? '...' : 'Send'}</span>
                  </button>
                </form>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
