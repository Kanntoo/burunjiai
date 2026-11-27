export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type GameTab = 'feed' | 'dms' | 'characters' | 'activities' | 'career';

export type PostMood = 'chill' | 'hype' | 'shade' | 'vulnerable' | 'promo';

export type OutcomeKind = 'victory' | 'cancelled' | null;

export type PlayMode = 'goal' | 'sandbox';

export type StorySceneKey = 'backstage' | 'magic' | 'forest' | 'studio' | 'none';

export type QuestActionType = 'post' | 'reply' | 'dm' | 'activity' | 'story' | 'like';

export const SPECIAL_DYNAMIC_PRESETS = [
  'Neutral',
  'Enemies',
  'Rivals',
  'Friends',
  'Best Friends',
  'Lovers',
  'Secret Crush',
  'Exes',
  'Frenemies',
  'Mentor',
] as const;

export interface PlayerProfile {
  name: string;
  handle: string;
  role: string;
  bio: string;
  avatarUrl: string;
  followers: number;
  reputation: number; // 0 to 100
  aura: number;
}

export interface NPCCharacter {
  id: string;
  name: string;
  handle: string;
  role: string;
  bio: string;
  personality: string;
  aestheticVibe?: string;
  relationshipRole: string; // e.g., 'Enemies', 'Friends', 'Lovers', 'Rivals', 'Exes', 'Neutral'
  avatarUrl: string | null;
  monogram: string;
  accentColor: string;
  verified: boolean;
  followers: number;
  relationship: number; // -100 to 100
  mood: string;
}

export interface CommentItem {
  id: string;
  authorId: string; // npc id or 'player' or 'stan'
  authorName: string;
  authorHandle: string;
  authorAvatarUrl: string | null;
  authorMonogram: string;
  authorAccent: string;
  verified: boolean;
  text: string;
  likes: number;
  timestampLabel: string;
}

export interface PostItem {
  id: string;
  authorId: string; // 'player', npc id, or 'anon_news'
  authorName: string;
  authorHandle: string;
  authorAvatarUrl: string | null;
  authorMonogram: string;
  authorAccent: string;
  verified: boolean;
  isAnonymousNews?: boolean;
  content: string;
  imageUrl?: string | null;
  mood?: PostMood;
  tag?: string;
  likes: number;
  reposts: number;
  likedByPlayer: boolean;
  repostedByPlayer: boolean;
  dayPosted: number;
  timestampLabel: string;
  comments: CommentItem[];
  followerImpact?: number;
  reputationImpact?: number;
  auraImpact?: number;
}

export interface StoryItem {
  id: string;
  authorId: string; // 'player' or npc id
  authorName: string;
  authorHandle: string;
  authorAvatarUrl: string | null;
  authorMonogram: string;
  authorAccent: string;
  verified: boolean;
  imageUrl: string | null;
  caption: string;
  bgGradient?: string;
  timestampLabel: string;
  dayPosted: number;
  viewed: boolean;
}

export interface DMMessage {
  id: string;
  sender: 'player' | 'npc';
  text: string;
  day: number;
  timeLabel: string;
}

export interface DMThread {
  npcId: string;
  unread: boolean;
  messages: DMMessage[];
}

export interface ActivityOption {
  id: string;
  title: string;
  description: string;
  riskLabel: 'Low risk' | 'Medium risk' | 'High risk';
  potentialLabel: string;
  category: 'tvorba' | 'media' | 'drama' | 'vztahy';
  attendeeIds?: string[];
  scheduledTime?: string;
  isCustom?: boolean;
  isStoryChapter?: boolean;
  storyActNumber?: number;
}

export interface ActivitySession {
  id: string;
  title: string;
  description: string;
  scheduledTime: string;
  attendeeIds: string[];
  storySegments: Array<{ author: 'ai' | 'player'; text: string }>;
  suggestedTwists: string[];
  isUpdating: boolean;
}

export interface ActQuestDef {
  id: string;
  label: string;
  type: QuestActionType;
}

export interface ActQuest extends ActQuestDef {
  completed: boolean;
}

export interface StoryActDef {
  actNumber: number;
  phaseLabel?: string;
  title: string;
  subtitle: string;
  summary: string;
  motherPovNote?: string;
  objectiveLabel: string;
  actionTitle: string;
  actionDescription: string;
  attendeeIds: string[];
  scheduledTime: string;
  quests?: ActQuestDef[];
}

export interface StoryArcDefinition {
  loreTitle: string;
  loreEntries: Array<{
    title: string;
    body: string;
  }>;
  acts: StoryActDef[];
  resolutionTitle: string;
  resolutionSummary: string;
}

export interface TrendTopic {
  tag: string;
  category: string;
  postsCount: number;
}

export interface TabloidHeadline {
  id: string;
  source: string;
  headline: string;
  summary: string;
  day: number;
}

export interface ScenarioDefinition {
  id: string;
  title: string;
  subtitle: string;
  settingDescription: string;
  isCustom?: boolean;
  startingFollowers: number;
  targetFollowers: number;
  defaultPlayer: {
    name: string;
    handle: string;
    role: string;
    bio: string;
    avatarUrl: string;
  };
  npcs: NPCCharacter[];
  initialPosts: PostItem[];
  initialStories?: StoryItem[];
  initialTrends: TrendTopic[];
  initialHeadline: TabloidHeadline;
  activities: ActivityOption[];
  storyArc?: StoryArcDefinition;
}

export interface GameState {
  phase: GamePhase;
  outcome: OutcomeKind;
  playMode: PlayMode;
  scenarioId: string;
  scenarioTitle: string;
  targetFollowers: number;
  storyAct: number; // 1..acts.length, acts.length+1 on resolution, 0 if no storyArc
  storyArc?: StoryArcDefinition;
  activeActQuests: ActQuest[];
  day: number;
  player: PlayerProfile;
  npcs: NPCCharacter[];
  posts: PostItem[];
  stories: StoryItem[];
  threads: Record<string, DMThread>;
  trends: TrendTopic[];
  headlines: TabloidHeadline[];
  activities: ActivityOption[];
  achievements: string[];
  peakPostLikes: number;
  totalPosts: number;
  bestSingleDelta: number;
  lastDaySummary: {
    day: number;
    headline: string;
    followerChange: number;
    note: string;
  } | null;
}

export interface AnonymousNewsPayload {
  authorName: string;
  authorHandle: string;
  content: string;
  likes?: number;
  reposts?: number;
}

export interface PostReactionPayload {
  comments: Array<{
    authorId: string;
    authorName: string;
    authorHandle: string;
    verified: boolean;
    text: string;
    likes: number;
  }>;
  followerDelta: number;
  reputationDelta: number;
  auraDelta?: number;
  relationshipChanges: Array<{
    npcId: string;
    delta: number;
    newMood?: string;
  }>;
  trendingTag?: string;
  imageSceneKey?: StorySceneKey;
  npcStories?: Array<{
    authorId: string;
    caption: string;
    sceneKey: StorySceneKey;
  }>;
  newsPost?: AnonymousNewsPayload | null;
  tabloid?: {
    headline: string;
    summary: string;
  } | null;
}

export interface AutonomousNpcPayload {
  dm?: {
    npcId: string;
    text: string;
    newMood?: string;
    relationshipDelta?: number;
  } | null;
  story?: {
    npcId: string;
    caption: string;
    sceneKey: StorySceneKey;
  } | null;
  feedPost?: {
    npcId: string;
    content: string;
    sceneKey: StorySceneKey;
    likes: number;
    reposts: number;
  } | null;
  newsPost?: AnonymousNewsPayload | null;
}
