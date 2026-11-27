import { resolveSceneUrl, STORY_SCENES } from './scenarios';
import {
  ActivityOption,
  ActQuest,
  AnonymousNewsPayload,
  AutonomousNpcPayload,
  GameState,
  NPCCharacter,
  PlayMode,
  PlayerProfile,
  PostItem,
  PostReactionPayload,
  QuestActionType,
  ScenarioDefinition,
  StoryArcDefinition,
  StoryItem,
  StorySceneKey,
  TabloidHeadline,
} from './types';

export function formatFollowers(count: number): string {
  const safe = Math.max(0, Math.round(count));
  if (safe >= 1_000_000) {
    return `${(safe / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  }
  if (safe >= 10_000) {
    return `${(safe / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return safe.toLocaleString('en-US');
}

export function clampReputation(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function clampRelationship(val: number): number {
  return Math.max(-100, Math.min(100, Math.round(val)));
}

export function clampAura(val: number): number {
  return Math.max(0, Math.round(val));
}

export function createNewsPostItem(news: AnonymousNewsPayload, day: number): PostItem {
  const authorName = (news.authorName || 'Pulse Tea [ANON]').trim();
  const rawHandle = (news.authorHandle || '@pulse_anon').trim();
  const authorHandle = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`;
  return {
    id: `anon-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    authorId: 'anon_news',
    authorName,
    authorHandle,
    authorAvatarUrl: null,
    authorMonogram: makeMonogram(authorName),
    authorAccent: '#F59E0B',
    verified: false,
    isAnonymousNews: true,
    content: news.content.trim(),
    tag: '#AnonReport',
    likes: Math.max(420, Number(news.likes) || 4800),
    reposts: Math.max(90, Number(news.reposts) || 960),
    likedByPlayer: false,
    repostedByPlayer: false,
    dayPosted: day,
    timestampLabel: 'just now',
    comments: [],
  };
}

export function getActQuestsForAct(
  storyArc: StoryArcDefinition | undefined,
  actNumber: number
): ActQuest[] {
  if (!storyArc || actNumber < 1 || actNumber > storyArc.acts.length) {
    return [];
  }
  const act = storyArc.acts.find((a) => a.actNumber === actNumber);
  if (!act || !Array.isArray(act.quests) || act.quests.length === 0) {
    return [
      { id: `a${actNumber}-q1`, label: 'Post a status update on your feed', type: 'post', completed: false },
      { id: `a${actNumber}-q2`, label: 'Reply to any character or thread', type: 'reply', completed: false },
      { id: `a${actNumber}-q3`, label: 'Message a character in DMs', type: 'dm', completed: false },
      { id: `a${actNumber}-q4`, label: 'Run or create an Activity', type: 'activity', completed: false },
    ];
  }
  return act.quests.map((q) => ({ ...q, completed: false }));
}

export function markActQuestTypeCompleted(
  state: GameState,
  questType: QuestActionType
): { nextState: GameState; newlyCompletedLabel: string | null } {
  if (state.playMode !== 'goal' || !state.storyArc || state.activeActQuests.length === 0) {
    return { nextState: state, newlyCompletedLabel: null };
  }
  const idx = state.activeActQuests.findIndex((q) => q.type === questType && !q.completed);
  if (idx === -1) {
    return { nextState: state, newlyCompletedLabel: null };
  }
  const updated = state.activeActQuests.map((q, i) => (i === idx ? { ...q, completed: true } : q));
  return {
    newlyCompletedLabel: state.activeActQuests[idx].label,
    nextState: {
      ...state,
      activeActQuests: updated,
    },
  };
}

export function getReputationLabel(rep: number): {
  label: string;
  tier: 'cancelled' | 'danger' | 'mixed' | 'liked' | 'beloved';
} {
  if (rep <= 0) return { label: 'Cancelled', tier: 'cancelled' };
  if (rep < 25) return { label: 'On Thin Ice', tier: 'danger' };
  if (rep < 50) return { label: 'Controversial', tier: 'mixed' };
  if (rep < 80) return { label: 'Fan Favorite', tier: 'liked' };
  return { label: 'Scene Darling', tier: 'beloved' };
}

export interface RelationshipTierDef {
  min: number;
  max: number;
  label: string;
  shortLabel: string;
}

export const RELATIONSHIP_TIERS: RelationshipTierDef[] = [
  { min: -100, max: -60, label: 'Arch-Nemesis', shortLabel: 'Nemesis' },
  { min: -59, max: -20, label: 'Rival', shortLabel: 'Rival' },
  { min: -19, max: 19, label: 'Acquaintance', shortLabel: 'Neutral' },
  { min: 20, max: 54, label: 'Ally', shortLabel: 'Ally' },
  { min: 55, max: 84, label: 'Bestie', shortLabel: 'Bestie' },
  { min: 85, max: 100, label: 'Crush / Partner', shortLabel: 'Partner' },
];

export interface RelationshipProgressInfo {
  stage: string;
  currentMin: number;
  currentMax: number;
  nextThreshold: number | null;
  nextLabel: string | null;
  pointsToNext: number | null;
  prevDropThreshold: number | null;
  prevLabel: string | null;
}

export function getRelationshipStage(score: number): string {
  const s = clampRelationship(score);
  const found = RELATIONSHIP_TIERS.find((t) => s >= t.min && s <= t.max);
  return found ? found.label : 'Acquaintance';
}

export function getRelationshipProgress(score: number): RelationshipProgressInfo {
  const s = clampRelationship(score);
  const idx = Math.max(
    0,
    RELATIONSHIP_TIERS.findIndex((t) => s >= t.min && s <= t.max)
  );
  const current = RELATIONSHIP_TIERS[idx];
  const next = idx < RELATIONSHIP_TIERS.length - 1 ? RELATIONSHIP_TIERS[idx + 1] : null;
  const prev = idx > 0 ? RELATIONSHIP_TIERS[idx - 1] : null;

  return {
    stage: current.label,
    currentMin: current.min,
    currentMax: current.max,
    nextThreshold: next ? next.min : null,
    nextLabel: next ? next.label : null,
    pointsToNext: next ? next.min - s : null,
    prevDropThreshold: prev ? prev.max : null,
    prevLabel: prev ? prev.label : null,
  };
}

export function formatSignedScore(score: number): string {
  return score > 0 ? `+${score}` : `${score}`;
}

export interface CareerTierInfo {
  title: string;
  nextThreshold: number;
  progressPct: number;
}

const TIERS = [
  { threshold: 0, title: 'Unknown Profile' },
  { threshold: 15_000, title: 'Rising Breakout' },
  { threshold: 60_000, title: 'Viral Sensation' },
  { threshold: 200_000, title: 'Mainstream Star' },
  { threshold: 500_000, title: 'Festival Headliner' },
  { threshold: 1_000_000, title: 'Global Icon' },
];

export function getCareerTier(followers: number): CareerTierInfo {
  let currentIdx = 0;
  for (let i = 0; i < TIERS.length; i++) {
    if (followers >= TIERS[i].threshold) {
      currentIdx = i;
    }
  }
  const current = TIERS[currentIdx];
  const next = TIERS[Math.min(currentIdx + 1, TIERS.length - 1)];
  if (currentIdx === TIERS.length - 1) {
    return {
      title: current.title,
      nextThreshold: current.threshold,
      progressPct: 100,
    };
  }
  const span = next.threshold - current.threshold;
  const pct =
    span > 0
      ? Math.min(100, Math.max(0, Math.round(((followers - current.threshold) / span) * 100)))
      : 100;
  return {
    title: current.title,
    nextThreshold: next.threshold,
    progressPct: pct,
  };
}

export function normalizeHandle(rawHandle: string, fallbackName = 'user'): string {
  const cleaned = rawHandle.trim().replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_@]/g, '');
  if (!cleaned || cleaned === '@') {
    const base = fallbackName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'user';
    return `@${base}`;
  }
  return cleaned.startsWith('@') ? cleaned : `@${cleaned}`;
}

export function makeMonogram(name: string): string {
  const parts = name
    .trim()
    .replace(/["']/g, '')
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (name.trim().replace(/["']/g, '').slice(0, 2) || 'NP').toUpperCase();
}

export function createInitialGameState(
  scenario: ScenarioDefinition,
  customPlayer?: Partial<{ name: string; handle: string; role: string; bio: string; avatarUrl: string }>,
  phase: 'title' | 'playing' = 'playing',
  customNpcs?: NPCCharacter[],
  playMode: PlayMode = 'goal'
): GameState {
  const playerName = (customPlayer?.name || scenario.defaultPlayer.name).trim() || scenario.defaultPlayer.name;
  const cleanHandle = normalizeHandle(customPlayer?.handle || scenario.defaultPlayer.handle, playerName);
  const npcsSource = customNpcs && customNpcs.length > 0 ? customNpcs : scenario.npcs;
  const npcLookup = new Map(npcsSource.map((n) => [n.id, n]));

  const threads: GameState['threads'] = {};
  for (const npc of npcsSource) {
    threads[npc.id] = {
      npcId: npc.id,
      unread: npc.id === npcsSource[0]?.id,
      messages:
        npc.id === npcsSource[0]?.id
          ? [
              {
                id: `welcome-dm-${npc.id}`,
                sender: 'npc',
                text: `Hey, saw you popping up on everyone's feed in ${scenario.title}. Show us what you've got.`,
                day: 1,
                timeLabel: '10:15',
              },
            ]
          : [],
    };
  }

  const initialStories: StoryItem[] =
    scenario.initialStories && scenario.initialStories.length > 0
      ? scenario.initialStories.map((st) => {
          const matched = npcLookup.get(st.authorId);
          return {
            ...st,
            authorName: matched?.name || st.authorName,
            authorHandle: matched?.handle || st.authorHandle,
            authorAvatarUrl: matched ? matched.avatarUrl : st.authorAvatarUrl,
            authorMonogram: matched?.monogram || st.authorMonogram,
            authorAccent: matched?.accentColor || st.authorAccent,
            verified: matched ? matched.verified : st.verified,
          };
        })
      : npcsSource[0]
      ? [
          {
            id: `st-init-${npcsSource[0].id}`,
            authorId: npcsSource[0].id,
            authorName: npcsSource[0].name,
            authorHandle: npcsSource[0].handle,
            authorAvatarUrl: npcsSource[0].avatarUrl,
            authorMonogram: npcsSource[0].monogram,
            authorAccent: npcsSource[0].accentColor,
            verified: npcsSource[0].verified,
            imageUrl: STORY_SCENES.backstage,
            caption: `Just checked into ${scenario.title}. Who's making noise today?`,
            timestampLabel: '15m ago',
            dayPosted: 1,
            viewed: false,
          },
        ]
      : [];

  return {
    phase,
    outcome: null,
    playMode,
    scenarioId: scenario.id,
    scenarioTitle: scenario.title,
    targetFollowers: scenario.targetFollowers,
    storyAct: scenario.storyArc ? 1 : 0,
    storyArc: scenario.storyArc,
    activeActQuests: getActQuestsForAct(scenario.storyArc, 1),
    day: 1,
    player: {
      name: playerName,
      handle: cleanHandle,
      role: (customPlayer?.role || scenario.defaultPlayer.role).trim() || scenario.defaultPlayer.role,
      bio: (customPlayer?.bio || scenario.defaultPlayer.bio).trim() || scenario.defaultPlayer.bio,
      avatarUrl: customPlayer?.avatarUrl || scenario.defaultPlayer.avatarUrl,
      followers: scenario.startingFollowers,
      reputation: 68,
      aura: 100,
    },
    npcs: npcsSource.map((n) => ({
      ...n,
      relationshipRole: n.relationshipRole || 'Neutral',
    })),
    posts: scenario.initialPosts.map((p) => {
      const matched = npcLookup.get(p.authorId);
      return {
        ...p,
        ...(matched
          ? {
              authorName: matched.name,
              authorHandle: matched.handle,
              authorAvatarUrl: matched.avatarUrl,
              authorMonogram: matched.monogram,
              authorAccent: matched.accentColor,
              verified: matched.verified,
            }
          : {}),
        comments: [...p.comments],
      };
    }),
    stories: initialStories,
    threads,
    trends: scenario.initialTrends.map((t) => ({ ...t })),
    headlines: [{ ...scenario.initialHeadline }],
    activities: scenario.activities.map((a) => ({ ...a })),
    achievements: ['First status on the timeline'],
    peakPostLikes: 0,
    totalPosts: 0,
    bestSingleDelta: 0,
    lastDaySummary: null,
  };
}

export function updatePlayerInState(
  state: GameState,
  updates: Partial<Pick<PlayerProfile, 'name' | 'handle' | 'role' | 'bio' | 'avatarUrl'>>
): GameState {
  const nextName = (updates.name ?? state.player.name).trim() || state.player.name;
  const nextHandle = normalizeHandle(updates.handle ?? state.player.handle, nextName);
  const nextAvatarUrl = updates.avatarUrl ?? state.player.avatarUrl;
  const nextMonogram = makeMonogram(nextName);

  return {
    ...state,
    player: {
      ...state.player,
      name: nextName,
      handle: nextHandle,
      role: (updates.role ?? state.player.role).trim() || state.player.role,
      bio: (updates.bio ?? state.player.bio).trim() || state.player.bio,
      avatarUrl: nextAvatarUrl,
    },
    posts: state.posts.map((post) => ({
      ...post,
      ...(post.authorId === 'player'
        ? {
            authorName: nextName,
            authorHandle: nextHandle,
            authorAvatarUrl: nextAvatarUrl,
            authorMonogram: nextMonogram,
          }
        : {}),
      comments: post.comments.map((cmt) =>
        cmt.authorId === 'player'
          ? {
              ...cmt,
              authorName: nextName,
              authorHandle: nextHandle,
              authorAvatarUrl: nextAvatarUrl,
              authorMonogram: nextMonogram,
            }
          : cmt
      ),
    })),
    stories: state.stories.map((st) =>
      st.authorId === 'player'
        ? {
            ...st,
            authorName: nextName,
            authorHandle: nextHandle,
            authorAvatarUrl: nextAvatarUrl,
            authorMonogram: nextMonogram,
          }
        : st
    ),
  };
}

export function updateCharacterInState(
  state: GameState,
  npcId: string,
  updates: Partial<Omit<NPCCharacter, 'id'>>
): GameState {
  const existing = state.npcs.find((n) => n.id === npcId);
  if (!existing) return state;

  const nextName = (updates.name ?? existing.name).trim() || existing.name;
  const nextHandle = normalizeHandle(updates.handle ?? existing.handle, nextName);
  const nextNpc: NPCCharacter = {
    ...existing,
    ...updates,
    name: nextName,
    handle: nextHandle,
    relationshipRole: (updates.relationshipRole ?? existing.relationshipRole ?? 'Neutral').trim() || 'Neutral',
    monogram: updates.monogram || makeMonogram(nextName),
    relationship: clampRelationship(updates.relationship ?? existing.relationship),
    followers: Math.max(0, Math.round(updates.followers ?? existing.followers)),
  };

  return {
    ...state,
    npcs: state.npcs.map((n) => (n.id === npcId ? nextNpc : n)),
    posts: state.posts.map((post) => ({
      ...post,
      ...(post.authorId === npcId
        ? {
            authorName: nextNpc.name,
            authorHandle: nextNpc.handle,
            authorAvatarUrl: nextNpc.avatarUrl,
            authorMonogram: nextNpc.monogram,
            authorAccent: nextNpc.accentColor,
            verified: nextNpc.verified,
          }
        : {}),
      comments: post.comments.map((cmt) =>
        cmt.authorId === npcId
          ? {
              ...cmt,
              authorName: nextNpc.name,
              authorHandle: nextNpc.handle,
              authorAvatarUrl: nextNpc.avatarUrl,
              authorMonogram: nextNpc.monogram,
              authorAccent: nextNpc.accentColor,
              verified: nextNpc.verified,
            }
          : cmt
      ),
    })),
    stories: state.stories.map((st) =>
      st.authorId === npcId
        ? {
            ...st,
            authorName: nextNpc.name,
            authorHandle: nextNpc.handle,
            authorAvatarUrl: nextNpc.avatarUrl,
            authorMonogram: nextNpc.monogram,
            authorAccent: nextNpc.accentColor,
            verified: nextNpc.verified,
          }
        : st
    ),
  };
}

export function addCharacterToState(
  state: GameState,
  draft: Omit<NPCCharacter, 'id' | 'monogram'> & { id?: string }
): { nextState: GameState; createdNpc: NPCCharacter } {
  const cleanName = draft.name.trim() || 'New Character';
  const cleanHandle = normalizeHandle(draft.handle, cleanName);
  const id =
    draft.id ||
    `npc_${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) || 'custom'}_${Date.now().toString(36)}`;

  const createdNpc: NPCCharacter = {
    ...draft,
    id,
    name: cleanName,
    handle: cleanHandle,
    role: draft.role.trim() || 'Scene Figure',
    bio: draft.bio.trim() || 'New face in the spotlight.',
    personality: draft.personality.trim() || 'Observant, expressive, reacts authentically to your timeline.',
    relationshipRole: (draft.relationshipRole || 'Neutral').trim() || 'Neutral',
    mood: draft.mood.trim() || 'Curious',
    monogram: makeMonogram(cleanName),
    relationship: clampRelationship(draft.relationship),
    followers: Math.max(100, Math.round(draft.followers)),
  };

  return {
    createdNpc,
    nextState: {
      ...state,
      npcs: [...state.npcs, createdNpc],
      threads: {
        ...state.threads,
        [createdNpc.id]: {
          npcId: createdNpc.id,
          unread: false,
          messages: [],
        },
      },
    },
  };
}

export function removeCharacterFromState(state: GameState, npcId: string): GameState {
  if (state.npcs.length <= 1) return state;
  const remaining = state.npcs.filter((n) => n.id !== npcId);
  if (remaining.length === state.npcs.length) return state;

  const nextThreads = { ...state.threads };
  delete nextThreads[npcId];

  return {
    ...state,
    npcs: remaining,
    threads: nextThreads,
    stories: state.stories.filter((st) => st.authorId !== npcId),
  };
}

export function addStoryToState(
  state: GameState,
  input: {
    authorId: string;
    caption: string;
    imageUrl: string | null;
    bgGradient?: string;
    timestampLabel?: string;
    viewed?: boolean;
  }
): GameState {
  const isPlayer = input.authorId === 'player';
  const npc = !isPlayer ? state.npcs.find((n) => n.id === input.authorId) || state.npcs[0] : null;

  const story: StoryItem = {
    id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    authorId: isPlayer ? 'player' : npc ? npc.id : input.authorId,
    authorName: isPlayer ? state.player.name : npc?.name || 'Insider',
    authorHandle: isPlayer ? state.player.handle : npc?.handle || '@insider',
    authorAvatarUrl: isPlayer ? state.player.avatarUrl : npc?.avatarUrl ?? null,
    authorMonogram: isPlayer ? makeMonogram(state.player.name) : npc?.monogram || 'NP',
    authorAccent: isPlayer ? '#FF3B5C' : npc?.accentColor || '#6366F1',
    verified: isPlayer ? state.player.followers >= 50_000 : Boolean(npc?.verified),
    imageUrl: input.imageUrl,
    caption: input.caption.trim() || 'Live moment',
    bgGradient: input.bgGradient,
    timestampLabel: input.timestampLabel || 'just now',
    dayPosted: state.day,
    viewed: input.viewed ?? isPlayer,
  };

  return {
    ...state,
    stories: [story, ...state.stories].slice(0, 24),
  };
}

export function markStoryViewedInState(state: GameState, storyId: string): GameState {
  return {
    ...state,
    stories: state.stories.map((st) => (st.id === storyId ? { ...st, viewed: true } : st)),
  };
}

export function addCustomActivityToState(
  state: GameState,
  draft: {
    title: string;
    description: string;
    scheduledTime: string;
    attendeeIds: string[];
    category?: ActivityOption['category'];
  }
): { nextState: GameState; createdActivity: ActivityOption } {
  const createdActivity: ActivityOption = {
    id: `custom-act-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    title: draft.title.trim() || 'Custom Meetup',
    description: draft.description.trim() || 'An exclusive custom gathering on the schedule.',
    riskLabel: 'Medium risk',
    potentialLabel:
      draft.attendeeIds.length > 0
        ? `${draft.attendeeIds.length} invited · Custom event`
        : 'Open universe event',
    category: draft.category || 'vztahy',
    attendeeIds: draft.attendeeIds,
    scheduledTime: draft.scheduledTime.trim() || 'Tonight · 9:00 PM',
    isCustom: true,
  };

  return {
    createdActivity,
    nextState: {
      ...state,
      activities: [createdActivity, ...state.activities],
    },
  };
}

export function getStoryContextSummary(state: GameState): string | undefined {
  if (state.playMode !== 'goal' || !state.storyArc || state.storyAct < 1) {
    return undefined;
  }
  const activeAct = state.storyArc.acts.find((a) => a.actNumber === state.storyAct);
  const loreNotes = state.storyArc.loreEntries
    .map((entry) => `${entry.title}: ${entry.body}`)
    .join('\n');

  if (!activeAct) {
    return `Universe Mythology (${state.storyArc.loreTitle}):\n${loreNotes}\nResolution Reached: ${state.storyArc.resolutionTitle} — ${state.storyArc.resolutionSummary}`;
  }

  return [
    `Active Story Goal: ${activeAct.title} (${activeAct.subtitle})`,
    `Plot State: ${activeAct.summary}`,
    activeAct.motherPovNote ? `Citadel POV: ${activeAct.motherPovNote}` : '',
    `Current Objective: ${activeAct.objectiveLabel}`,
    `Universe Mythology (${state.storyArc.loreTitle}):`,
    loreNotes,
  ]
    .filter(Boolean)
    .join('\n');
}

export function evaluateOutcome(
  followers: number,
  reputation: number,
  targetFollowers: number,
  playMode: PlayMode = 'goal',
  storyAct = 0,
  totalActs = 0
): GameState['outcome'] {
  if (playMode === 'sandbox') return null;
  if (reputation <= 0) return 'cancelled';
  if (totalActs > 0 && storyAct > totalActs) return 'victory';
  if (followers >= targetFollowers) return 'victory';
  return null;
}

export function advanceStoryActInState(state: GameState, bypassQuestCheck = false): GameState {
  if (!state.storyArc || state.playMode !== 'goal') return state;
  if (
    !bypassQuestCheck &&
    state.activeActQuests.length > 0 &&
    !state.activeActQuests.every((q) => q.completed)
  ) {
    return state;
  }
  const totalActs = state.storyArc.acts.length;
  const currentAct = Math.max(1, state.storyAct);
  const nextAct = Math.min(totalActs + 1, currentAct + 1);
  const outcome = evaluateOutcome(
    state.player.followers,
    state.player.reputation,
    state.targetFollowers,
    state.playMode,
    nextAct,
    totalActs
  );

  const achievements = [...state.achievements];
  const actLabel = `Completed Act ${currentAct}`;
  if (!achievements.includes(actLabel)) {
    achievements.push(actLabel);
  }
  if (nextAct > totalActs && !achievements.includes('Broke the Sovereign Council Strings')) {
    achievements.push('Broke the Sovereign Council Strings');
  }

  return {
    ...state,
    storyAct: nextAct,
    activeActQuests: getActQuestsForAct(state.storyArc, nextAct),
    outcome,
    phase: outcome ? 'gameover' : state.phase,
    achievements,
  };
}

export function applyPostOutcome(
  state: GameState,
  postText: string,
  mood: PostItem['mood'],
  reaction: PostReactionPayload,
  playerImageUrl?: string | null,
  isActivity = false
): GameState {
  const newFollowers = Math.max(0, state.player.followers + reaction.followerDelta);
  const newRep = clampReputation(state.player.reputation + reaction.reputationDelta);
  const auraDelta = Number(reaction.auraDelta) || 0;
  const newAura = clampAura(state.player.aura + auraDelta);
  const outcome = evaluateOutcome(
    newFollowers,
    newRep,
    state.targetFollowers,
    state.playMode,
    state.storyAct,
    state.storyArc?.acts.length ?? 0
  );

  const npcMap = new Map<string, NPCCharacter>(state.npcs.map((n) => [n.id, n]));

  const updatedNpcs = state.npcs.map((npc) => {
    const change = reaction.relationshipChanges.find((c) => c.npcId === npc.id);
    if (!change) return npc;
    return {
      ...npc,
      relationship: clampRelationship(npc.relationship + change.delta),
      mood: change.newMood || npc.mood,
    };
  });

  const postLikes = Math.max(
    18,
    Math.round(Math.max(state.player.followers * 0.04, Math.abs(reaction.followerDelta) * 0.65) + 45)
  );
  const postReposts = Math.max(2, Math.round(postLikes * 0.14));

  const resolvedPostImage = playerImageUrl || resolveSceneUrl(reaction.imageSceneKey);

  const mappedComments = reaction.comments.map((c, idx) => {
    const matchedNpc = npcMap.get(c.authorId);
    return {
      id: `cmt-${Date.now()}-${idx}`,
      authorId: c.authorId,
      authorName: matchedNpc?.name || c.authorName,
      authorHandle: matchedNpc?.handle || c.authorHandle,
      authorAvatarUrl: matchedNpc?.avatarUrl ?? null,
      authorMonogram: matchedNpc?.monogram || makeMonogram(c.authorName),
      authorAccent: matchedNpc?.accentColor || '#EC4899',
      verified: matchedNpc?.verified ?? c.verified,
      text: c.text,
      likes: Math.max(1, c.likes),
      timestampLabel: 'moments ago',
    };
  });

  const nextFeedItems: PostItem[] = [];

  if (!isActivity) {
    const newPost: PostItem = {
      id: `post-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      authorId: 'player',
      authorName: state.player.name,
      authorHandle: state.player.handle,
      authorAvatarUrl: state.player.avatarUrl,
      authorMonogram: makeMonogram(state.player.name),
      authorAccent: '#FF3B5C',
      verified: newFollowers >= 50_000,
      content: postText,
      imageUrl: resolvedPostImage,
      mood,
      tag: reaction.trendingTag,
      likes: postLikes,
      reposts: postReposts,
      likedByPlayer: false,
      repostedByPlayer: false,
      dayPosted: state.day,
      timestampLabel: 'just now',
      followerImpact: reaction.followerDelta,
      reputationImpact: reaction.reputationDelta,
      auraImpact: auraDelta !== 0 ? auraDelta : undefined,
      comments: mappedComments,
    };
    nextFeedItems.push(newPost);
  }

  if (reaction.newsPost && reaction.newsPost.content?.trim()) {
    const newsItem = createNewsPostItem(reaction.newsPost, state.day);
    if (isActivity) {
      newsItem.comments = mappedComments;
    }
    nextFeedItems.unshift(newsItem);
  }

  let nextTrends = [...state.trends];
  if (reaction.trendingTag) {
    const cleanTag = reaction.trendingTag.startsWith('#')
      ? reaction.trendingTag
      : `#${reaction.trendingTag}`;
    const existingIdx = nextTrends.findIndex((t) => t.tag.toLowerCase() === cleanTag.toLowerCase());
    if (existingIdx >= 0) {
      nextTrends[existingIdx] = {
        ...nextTrends[existingIdx],
        postsCount: nextTrends[existingIdx].postsCount + Math.max(450, Math.abs(reaction.followerDelta)),
      };
    } else {
      nextTrends = [
        { tag: cleanTag, category: 'Trending now', postsCount: Math.max(1200, Math.abs(reaction.followerDelta) * 2) },
        ...nextTrends,
      ].slice(0, 5);
    }
  }

  let nextHeadlines = [...state.headlines];
  if (reaction.tabloid && reaction.tabloid.headline) {
    const hl: TabloidHeadline = {
      id: `hl-${Date.now()}`,
      source: 'PULSE TABLOID',
      headline: reaction.tabloid.headline,
      summary: reaction.tabloid.summary,
      day: state.day,
    };
    nextHeadlines = [hl, ...nextHeadlines].slice(0, 8);
  }

  let nextStories = [...state.stories];
  if (Array.isArray(reaction.npcStories) && reaction.npcStories.length > 0) {
    const createdStories: StoryItem[] = reaction.npcStories
      .filter((s) => s.caption && s.caption.trim())
      .map((s, idx) => {
        const npc = npcMap.get(s.authorId) || updatedNpcs[0];
        return {
          id: `st-react-${Date.now()}-${idx}`,
          authorId: npc.id,
          authorName: npc.name,
          authorHandle: npc.handle,
          authorAvatarUrl: npc.avatarUrl,
          authorMonogram: npc.monogram,
          authorAccent: npc.accentColor,
          verified: npc.verified,
          imageUrl: resolveSceneUrl(s.sceneKey) || STORY_SCENES.backstage,
          caption: s.caption.trim(),
          timestampLabel: 'just now',
          dayPosted: state.day,
          viewed: false,
        };
      });
    nextStories = [...createdStories, ...nextStories].slice(0, 24);
  }

  const achievements = [...state.achievements];
  if (newFollowers >= 50_000 && !achievements.includes('Verified Star (50K+)')) {
    achievements.push('Verified Star (50K+)');
  }
  if (newFollowers >= 250_000 && !achievements.includes('Mainstream Sensation (250K+)')) {
    achievements.push('Mainstream Sensation (250K+)');
  }
  if (reaction.followerDelta >= 15_000 && !achievements.includes('Viral Explosion')) {
    achievements.push('Viral Explosion');
  }

  return {
    ...state,
    phase: outcome ? 'gameover' : state.phase,
    outcome,
    player: {
      ...state.player,
      followers: newFollowers,
      reputation: newRep,
      aura: newAura,
    },
    npcs: updatedNpcs,
    posts: [...nextFeedItems, ...state.posts].slice(0, 60),
    stories: nextStories,
    trends: nextTrends,
    headlines: nextHeadlines,
    achievements,
    peakPostLikes: Math.max(state.peakPostLikes, postLikes),
    totalPosts: state.totalPosts + 1,
    bestSingleDelta: Math.max(state.bestSingleDelta, reaction.followerDelta),
  };
}

export function advanceDayState(
  state: GameState,
  npcPosts: Array<{
    authorId: string;
    content: string;
    likes: number;
    reposts: number;
    sceneKey?: StorySceneKey;
  }>,
  morningHeadline: { headline: string; summary: string },
  passiveFollowerGain: number,
  npcStories: Array<{
    authorId: string;
    caption: string;
    sceneKey?: StorySceneKey;
  }> = [],
  newsPost?: AnonymousNewsPayload | null
): GameState {
  const nextDay = state.day + 1;
  const newFollowers = Math.max(0, state.player.followers + passiveFollowerGain);
  const outcome = evaluateOutcome(
    newFollowers,
    state.player.reputation,
    state.targetFollowers,
    state.playMode,
    state.storyAct,
    state.storyArc?.acts.length ?? 0
  );
  const npcMap = new Map<string, NPCCharacter>(state.npcs.map((n) => [n.id, n]));

  const createdPosts: PostItem[] = npcPosts.map((p, i) => {
    const npc = npcMap.get(p.authorId) || state.npcs[0];
    return {
      id: `day-${nextDay}-npc-${i}-${Date.now()}`,
      authorId: npc.id,
      authorName: npc.name,
      authorHandle: npc.handle,
      authorAvatarUrl: npc.avatarUrl,
      authorMonogram: npc.monogram,
      authorAccent: npc.accentColor,
      verified: npc.verified,
      content: p.content,
      imageUrl: resolveSceneUrl(p.sceneKey),
      likes: Math.max(120, p.likes),
      reposts: Math.max(15, p.reposts),
      likedByPlayer: false,
      repostedByPlayer: false,
      dayPosted: nextDay,
      timestampLabel: `Day ${nextDay} · morning`,
      comments: [],
    };
  });

  const createdStories: StoryItem[] = npcStories
    .filter((s) => s.caption && s.caption.trim())
    .map((s, i) => {
      const npc = npcMap.get(s.authorId) || state.npcs[i % state.npcs.length];
      return {
        id: `st-day-${nextDay}-${i}-${Date.now()}`,
        authorId: npc.id,
        authorName: npc.name,
        authorHandle: npc.handle,
        authorAvatarUrl: npc.avatarUrl,
        authorMonogram: npc.monogram,
        authorAccent: npc.accentColor,
        verified: npc.verified,
        imageUrl: resolveSceneUrl(s.sceneKey) || STORY_SCENES.studio,
        caption: s.caption.trim(),
        timestampLabel: `Day ${nextDay} · morning`,
        dayPosted: nextDay,
        viewed: false,
      };
    });

  const hl: TabloidHeadline = {
    id: `hl-day-${nextDay}`,
    source: 'MORNING BRIEFING',
    headline: morningHeadline.headline,
    summary: morningHeadline.summary,
    day: nextDay,
  };

  const prependedNews = newsPost && newsPost.content?.trim()
    ? [createNewsPostItem(newsPost, nextDay)]
    : [];

  return {
    ...state,
    phase: outcome ? 'gameover' : state.phase,
    outcome,
    day: nextDay,
    player: {
      ...state.player,
      followers: newFollowers,
    },
    posts: [...prependedNews, ...createdPosts, ...state.posts].slice(0, 60),
    stories: [...createdStories, ...state.stories].slice(0, 24),
    headlines: [hl, ...state.headlines].slice(0, 8),
    lastDaySummary: {
      day: nextDay,
      headline: morningHeadline.headline,
      followerChange: passiveFollowerGain,
      note: morningHeadline.summary,
    },
  };
}

export function receiveAutonomousNpcEvent(
  state: GameState,
  payload: AutonomousNpcPayload,
  activeDmNpcId?: string,
  isViewingDmsTab = false
): { nextState: GameState; dmNpcName: string | null } {
  let nextNpcs = [...state.npcs];
  let nextThreads = { ...state.threads };
  let nextStories = [...state.stories];
  let nextPosts = [...state.posts];
  let dmNpcName: string | null = null;

  const npcMap = new Map<string, NPCCharacter>(state.npcs.map((n) => [n.id, n]));

  if (payload.dm && payload.dm.text?.trim()) {
    const target = npcMap.get(payload.dm.npcId) || state.npcs[0];
    if (target) {
      dmNpcName = target.name;
      const isCurrentlyOpen = isViewingDmsTab && activeDmNpcId === target.id;
      const existingThread = nextThreads[target.id] || {
        npcId: target.id,
        unread: false,
        messages: [],
      };
      nextThreads[target.id] = {
        ...existingThread,
        unread: isCurrentlyOpen ? false : true,
        messages: [
          ...existingThread.messages,
          {
            id: `dm-auto-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            sender: 'npc',
            text: payload.dm.text.trim(),
            day: state.day,
            timeLabel: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
          },
        ],
      };

      const delta = Number(payload.dm.relationshipDelta) || 0;
      const newMood = payload.dm.newMood;
      nextNpcs = nextNpcs.map((n) =>
        n.id === target.id
          ? {
              ...n,
              relationship: clampRelationship(n.relationship + delta),
              mood: newMood || n.mood,
            }
          : n
      );
    }
  }

  if (payload.story && payload.story.caption?.trim()) {
    const target = npcMap.get(payload.story.npcId) || state.npcs[0];
    if (target) {
      const story: StoryItem = {
        id: `st-auto-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        authorId: target.id,
        authorName: target.name,
        authorHandle: target.handle,
        authorAvatarUrl: target.avatarUrl,
        authorMonogram: target.monogram,
        authorAccent: target.accentColor,
        verified: target.verified,
        imageUrl: resolveSceneUrl(payload.story.sceneKey) || STORY_SCENES.backstage,
        caption: payload.story.caption.trim(),
        timestampLabel: 'just now',
        dayPosted: state.day,
        viewed: false,
      };
      nextStories = [story, ...nextStories].slice(0, 24);
    }
  }

  if (payload.feedPost && payload.feedPost.content?.trim()) {
    const target = npcMap.get(payload.feedPost.npcId) || state.npcs[0];
    if (target) {
      const post: PostItem = {
        id: `post-auto-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        authorId: target.id,
        authorName: target.name,
        authorHandle: target.handle,
        authorAvatarUrl: target.avatarUrl,
        authorMonogram: target.monogram,
        authorAccent: target.accentColor,
        verified: target.verified,
        content: payload.feedPost.content.trim(),
        imageUrl: resolveSceneUrl(payload.feedPost.sceneKey),
        likes: Math.max(150, Number(payload.feedPost.likes) || 1200),
        reposts: Math.max(15, Number(payload.feedPost.reposts) || 140),
        likedByPlayer: false,
        repostedByPlayer: false,
        dayPosted: state.day,
        timestampLabel: 'just now',
        comments: [],
      };
      nextPosts = [post, ...nextPosts].slice(0, 40);
    }
  }

  if (payload.newsPost && payload.newsPost.content?.trim()) {
    nextPosts = [createNewsPostItem(payload.newsPost, state.day), ...nextPosts].slice(0, 60);
  }

  return {
    dmNpcName,
    nextState: {
      ...state,
      npcs: nextNpcs,
      threads: nextThreads,
      stories: nextStories,
      posts: nextPosts,
    },
  };
}
