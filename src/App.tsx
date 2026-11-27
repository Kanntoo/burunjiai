import { useEffect, useRef, useState } from 'react';
import { SCENARIOS } from './game/scenarios';
import {
  ActivityOption,
  ActivitySession,
  AnonymousNewsPayload,
  AutonomousNpcPayload,
  CommentItem,
  GameState,
  GameTab,
  NPCCharacter,
  PlayMode,
  PostItem,
  PostMood,
  PostReactionPayload,
  ScenarioDefinition,
  StoryActDef,
  StorySceneKey,
} from './game/types';
import {
  addCharacterToState,
  addCustomActivityToState,
  addStoryToState,
  advanceDayState,
  advanceStoryActInState,
  applyPostOutcome,
  clampRelationship,
  clampReputation,
  createInitialGameState,
  evaluateOutcome,
  formatFollowers,
  getActQuestsForAct,
  getStoryContextSummary,
  makeMonogram,
  markActQuestTypeCompleted,
  markStoryViewedInState,
  receiveAutonomousNpcEvent,
  removeCharacterFromState,
  updateCharacterInState,
  updatePlayerInState,
} from './game/rules';
import { sound } from './utils/sound';
import { TitleScreen } from './components/TitleScreen';
import { Sidebar } from './components/Sidebar';
import { RightRail } from './components/RightRail';
import { FeedView } from './components/FeedView';
import { DMsView } from './components/DMsView';
import { CharactersView } from './components/CharactersView';
import { ActivitiesView } from './components/ActivitiesView';
import { CareerView } from './components/CareerView';
import { GameOverModal, PauseModal, ToastBanner } from './components/Modals';
import { CharacterDraft } from './components/CharacterModal';
import { ProfileModal } from './components/ProfileModal';
import { Avatar } from './components/Avatar';

const STORAGE_KEY = 'status_pulse_save_v4';
const CUSTOM_UNIVERSES_KEY = 'status_pulse_custom_universes_v1';

function loadSavedState(): GameState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('status_pulse_save_v3');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || !parsed.player || !Array.isArray(parsed.npcs)) return null;
    const matchedScenario = SCENARIOS.find((s) => s.id === parsed.scenarioId);
    const hydratedStoryArc = matchedScenario?.storyArc || parsed.storyArc;
    let hydratedStoryAct = hydratedStoryArc ? parsed.storyAct || 1 : parsed.storyAct || 0;
    if (
      hydratedStoryArc &&
      parsed.storyArc &&
      parsed.storyArc.acts.length < hydratedStoryArc.acts.length
    ) {
      const oldLen = Math.max(1, parsed.storyArc.acts.length);
      const ratio = (Math.max(1, hydratedStoryAct) - 1) / oldLen;
      hydratedStoryAct = Math.min(
        hydratedStoryArc.acts.length,
        Math.max(1, Math.floor(ratio * hydratedStoryArc.acts.length) + 1)
      );
    }
    const hydratedQuests =
      Array.isArray(parsed.activeActQuests) && parsed.activeActQuests.length > 0
        ? parsed.activeActQuests
        : getActQuestsForAct(hydratedStoryArc, hydratedStoryAct);

    return {
      ...parsed,
      playMode: parsed.playMode || 'goal',
      storyArc: hydratedStoryArc,
      storyAct: hydratedStoryAct,
      activeActQuests: hydratedQuests,
      player: {
        ...parsed.player,
        aura: typeof parsed.player.aura === 'number' && parsed.player.aura >= 10 ? parsed.player.aura : 100,
      },
      stories: Array.isArray(parsed.stories) ? parsed.stories : [],
      npcs: parsed.npcs.map((n) => ({
        ...n,
        relationshipRole: n.relationshipRole || 'Neutral',
      })),
    };
  } catch {
    return null;
  }
}

function loadCustomUniverses(): ScenarioDefinition[] {
  try {
    const raw = localStorage.getItem(CUSTOM_UNIVERSES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ScenarioDefinition[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [savedState] = useState<GameState | null>(() => loadSavedState());
  const [customUniverses, setCustomUniverses] = useState<ScenarioDefinition[]>(() =>
    loadCustomUniverses()
  );

  const allUniverses = [...SCENARIOS, ...customUniverses];

  const [state, setState] = useState<GameState>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      return createInitialGameState(SCENARIOS[0], undefined, 'playing');
    }
    if (savedState && savedState.phase !== 'title') {
      return { ...savedState, phase: 'playing' };
    }
    return createInitialGameState(SCENARIOS[0], undefined, 'title');
  });

  const [activeTab, setActiveTab] = useState<GameTab>('feed');
  const [selectedNpcId, setSelectedNpcId] = useState<string>(() => state.npcs[0]?.id || 'nova');
  const [draftText, setDraftText] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [replyingPostId, setReplyingPostId] = useState<string | null>(null);
  const [isSendingDm, setIsSendingDm] = useState(false);
  const [runningActivityId, setRunningActivityId] = useState<string | null>(null);
  const [activitySession, setActivitySession] = useState<ActivitySession | null>(null);
  const [isAdvancingDay, setIsAdvancingDay] = useState(false);
  const [muted, setMuted] = useState(false);
  const [viewingProfileId, setViewingProfileId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'error' } | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const selectedNpcIdRef = useRef(selectedNpcId);
  selectedNpcIdRef.current = selectedNpcId;
  const busyRef = useRef(false);
  busyRef.current = Boolean(isPosting || replyingPostId || isSendingDm || runningActivityId || isAdvancingDay);

  useEffect(() => {
    document.body.dataset.state = state.phase;
  }, [state.phase]);

  useEffect(() => {
    if (state.phase !== 'title') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_UNIVERSES_KEY, JSON.stringify(customUniverses));
    } catch {
      // Ignore storage quota errors
    }
  }, [customUniverses]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if (isTyping) return;

      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        if (state.phase === 'playing') {
          e.preventDefault();
          setState((prev) => ({ ...prev, phase: 'paused' }));
        } else if (state.phase === 'paused') {
          e.preventDefault();
          setState((prev) => ({ ...prev, phase: 'playing' }));
        }
      } else if (e.key.toLowerCase() === 'm' && state.phase !== 'title') {
        e.preventDefault();
        setMuted((prev) => {
          const next = !prev;
          sound.setMuted(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state.phase]);

  // Autonomous NPC DMs, Stories, and Picture Posts loop
  useEffect(() => {
    if (state.phase !== 'playing') return;
    let cancelled = false;

    const triggerAutonomousPulse = async () => {
      if (cancelled || busyRef.current) return;
      const snap = stateRef.current;
      if (snap.phase !== 'playing' || snap.npcs.length === 0) return;

      try {
        const res = await fetch('/api/npc-autonomy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scenarioTitle: snap.scenarioTitle,
            player: snap.player,
            npcs: snap.npcs,
            recentPosts: snap.posts.slice(0, 3).map((p) => ({
              authorName: p.authorName,
              content: p.content,
            })),
            recentHeadlines: snap.headlines.slice(0, 2),
            day: snap.day,
            storyContext: getStoryContextSummary(snap),
          }),
        });
        if (!res.ok || cancelled) return;
        const payload = (await res.json()) as AutonomousNpcPayload;
        if (cancelled) return;

        let notifiedName: string | null = null;
        setState((prev) => {
          const result = receiveAutonomousNpcEvent(
            prev,
            payload,
            selectedNpcIdRef.current,
            activeTabRef.current === 'dms'
          );
          notifiedName = result.dmNpcName;
          return result.nextState;
        });

        if (notifiedName) {
          sound.playMessageBlip();
          setToast({
            message: `New DM from ${notifiedName}${payload.story ? ' + fresh Story posted' : ''}!`,
            tone: 'info',
          });
        }
      } catch {
        // Silent background autonomy fallback so idle play never interrupts user
      }
    };

    const timerId = window.setInterval(triggerAutonomousPulse, 35_000);
    return () => {
      cancelled = true;
      window.clearInterval(timerId);
    };
  }, [state.phase]);

  const showToast = (message: string, tone: 'info' | 'error' = 'info') => {
    setToast({ message, tone });
  };

  const handleStartNew = (
    scenario: ScenarioDefinition,
    customPlayer: { name: string; handle: string; role: string; bio: string; avatarUrl: string },
    customNpcs: NPCCharacter[],
    playMode: PlayMode
  ) => {
    const fresh = createInitialGameState(scenario, customPlayer, 'playing', customNpcs, playMode);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    sound.playPostPop();
    setState(fresh);
    setSelectedNpcId(fresh.npcs[0]?.id || 'nova');
    setActiveTab('feed');
    setDraftText('');
    setToast(null);
  };

  const handleContinueSaved = () => {
    if (!savedState) return;
    setState({ ...savedState, phase: 'playing' });
    setSelectedNpcId(savedState.npcs[0]?.id || 'nova');
    setActiveTab('feed');
  };

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      sound.setMuted(next);
      return next;
    });
  };

  const handleRestartScenario = () => {
    const scenario = allUniverses.find((s) => s.id === state.scenarioId) || allUniverses[0];
    const fresh = createInitialGameState(
      scenario,
      {
        name: state.player.name,
        handle: state.player.handle,
        role: state.player.role,
        bio: state.player.bio,
        avatarUrl: state.player.avatarUrl,
      },
      'playing',
      undefined,
      state.playMode
    );
    setState(fresh);
    setSelectedNpcId(fresh.npcs[0]?.id || 'nova');
    setActiveTab('feed');
    setDraftText('');
  };

  const handlePublishPost = async (text: string, mood: PostMood, imageUrl?: string | null) => {
    setIsPosting(true);
    try {
      const res = await fetch('/api/react-post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioTitle: state.scenarioTitle,
          player: state.player,
          npcs: state.npcs,
          postText: text,
          mood,
          recentHeadlines: state.headlines,
          day: state.day,
          storyContext: getStoryContextSummary(state),
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'Could not generate reactions.');
      }

      const reaction = payload as PostReactionPayload;
      setState((prev) => {
        const afterPost = applyPostOutcome(prev, text, mood, reaction, imageUrl);
        return markActQuestTypeCompleted(afterPost, 'post').nextState;
      });
      setDraftText('');

      if (reaction.followerDelta >= 5000) {
        sound.playViralChime();
      } else if (reaction.reputationDelta < -5) {
        sound.playDramaAlert();
      } else {
        sound.playPostPop();
      }

      const deltaText =
        reaction.followerDelta >= 0
          ? `+${formatFollowers(reaction.followerDelta)}`
          : formatFollowers(reaction.followerDelta);
      const auraPart = reaction.auraDelta
        ? `, aura ${reaction.auraDelta >= 0 ? '+' : ''}${reaction.auraDelta}`
        : '';
      showToast(
        `Status posted (${deltaText} followers, rep ${reaction.reputationDelta >= 0 ? '+' : ''}${reaction.reputationDelta}%${auraPart}).`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to connect to the server.';
      showToast(msg, 'error');
    } finally {
      setIsPosting(false);
    }
  };

  const handleToggleLike = (postId: string) => {
    sound.playPostPop();
    setState((prev) => {
      let likedNow = false;
      const updated: GameState = {
        ...prev,
        posts: prev.posts.map((p) => {
          if (p.id !== postId) return p;
          const nextLiked = !p.likedByPlayer;
          likedNow = nextLiked;
          return {
            ...p,
            likedByPlayer: nextLiked,
            likes: p.likes + (nextLiked ? 1 : -1),
          };
        }),
      };
      return likedNow ? markActQuestTypeCompleted(updated, 'like').nextState : updated;
    });
  };

  const handleToggleRepost = (postId: string) => {
    sound.playPostPop();
    setState((prev) => ({
      ...prev,
      posts: prev.posts.map((p) => {
        if (p.id !== postId) return p;
        const nextReposted = !p.repostedByPlayer;
        return {
          ...p,
          repostedByPlayer: nextReposted,
          reposts: p.reposts + (nextReposted ? 1 : -1),
        };
      }),
    }));
  };

  const handleReplyToPost = async (post: PostItem, replyText: string) => {
    setReplyingPostId(post.id);
    try {
      const res = await fetch('/api/reply-comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioTitle: state.scenarioTitle,
          player: state.player,
          postAuthor: { id: post.authorId, name: post.authorName, handle: post.authorHandle },
          postContent: post.content,
          replyText,
          npcs: state.npcs,
          storyContext: getStoryContextSummary(state),
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'Could not generate comment reply.');
      }

      const { npcReply, relationshipDelta, followerDelta, reputationDelta } = payload as {
        npcReply: string;
        relationshipDelta: number;
        followerDelta: number;
        reputationDelta: number;
      };

      sound.playMessageBlip();
      setState((prev) => {
        const nextFollowers = Math.max(0, prev.player.followers + (followerDelta || 0));
        const nextRep = clampReputation(prev.player.reputation + (reputationDelta || 0));
        const outcome = evaluateOutcome(
          nextFollowers,
          nextRep,
          prev.targetFollowers,
          prev.playMode,
          prev.storyAct,
          prev.storyArc?.acts.length ?? 0
        );

        const targetNpc = prev.npcs.find((n) => n.id === post.authorId);
        const newComments: CommentItem[] = [
          {
            id: `cmt-p-${Date.now()}`,
            authorId: 'player',
            authorName: prev.player.name,
            authorHandle: prev.player.handle,
            authorAvatarUrl: prev.player.avatarUrl,
            authorMonogram: makeMonogram(prev.player.name),
            authorAccent: '#FF3B5C',
            verified: prev.player.followers >= 50_000,
            text: replyText,
            likes: 12,
            timestampLabel: 'just now',
          },
        ];

        if (npcReply) {
          newComments.push({
            id: `cmt-npc-${Date.now() + 1}`,
            authorId: post.authorId,
            authorName: targetNpc?.name || post.authorName,
            authorHandle: targetNpc?.handle || post.authorHandle,
            authorAvatarUrl: targetNpc?.avatarUrl ?? post.authorAvatarUrl,
            authorMonogram: targetNpc?.monogram || post.authorMonogram,
            authorAccent: targetNpc?.accentColor || post.authorAccent,
            verified: post.verified,
            text: npcReply,
            likes: 28,
            timestampLabel: 'just now',
          });
        }

        const updatedState: GameState = {
          ...prev,
          phase: outcome ? 'gameover' : prev.phase,
          outcome,
          player: {
            ...prev.player,
            followers: nextFollowers,
            reputation: nextRep,
          },
          npcs: prev.npcs.map((n) =>
            n.id === post.authorId
              ? { ...n, relationship: clampRelationship(n.relationship + (relationshipDelta || 0)) }
              : n
          ),
          posts: prev.posts.map((p) =>
            p.id === post.id ? { ...p, comments: [...p.comments, ...newComments] } : p
          ),
        };
        return markActQuestTypeCompleted(updatedState, 'reply').nextState;
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to connect to the server.';
      showToast(msg, 'error');
    } finally {
      setReplyingPostId(null);
    }
  };

  const handleSelectNpcDm = (npcId: string) => {
    setSelectedNpcId(npcId);
    setActiveTab('dms');
    setState((prev) => ({
      ...prev,
      threads: {
        ...prev.threads,
        [npcId]: {
          ...(prev.threads[npcId] || { npcId, messages: [] }),
          unread: false,
        },
      },
    }));
  };

  const handleSendDm = async (npcId: string, text: string) => {
    const npc = state.npcs.find((n) => n.id === npcId);
    if (!npc) return;

    const nowTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const playerMsgId = `dm-p-${Date.now()}`;

    setState((prev) => ({
      ...prev,
      threads: {
        ...prev.threads,
        [npcId]: {
          npcId,
          unread: false,
          messages: [
            ...(prev.threads[npcId]?.messages || []),
            { id: playerMsgId, sender: 'player', text, day: prev.day, timeLabel: nowTime },
          ],
        },
      },
    }));
    sound.playMessageBlip();
    setIsSendingDm(true);

    try {
      const history = [...(state.threads[npcId]?.messages || []), { sender: 'player', text }];
      const res = await fetch('/api/dm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioTitle: state.scenarioTitle,
          player: state.player,
          npc,
          history,
          messageText: text,
          storyContext: getStoryContextSummary(state),
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'Could not deliver DM.');
      }

      const { reply, relationshipDelta, newMood } = payload as {
        reply: string;
        relationshipDelta: number;
        newMood: string;
      };

      sound.playMessageBlip();
      setState((prev) => {
        const updatedState: GameState = {
          ...prev,
          npcs: prev.npcs.map((n) =>
            n.id === npcId
              ? {
                  ...n,
                  relationship: clampRelationship(n.relationship + (relationshipDelta || 0)),
                  mood: newMood || n.mood,
                }
              : n
          ),
          threads: {
            ...prev.threads,
            [npcId]: {
              npcId,
              unread: false,
              messages: [
                ...(prev.threads[npcId]?.messages || []),
                {
                  id: `dm-npc-${Date.now()}`,
                  sender: 'npc',
                  text: reply,
                  day: prev.day,
                  timeLabel: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
                },
              ],
            },
          },
        };
        return markActQuestTypeCompleted(updatedState, 'dm').nextState;
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'DM error.';
      showToast(msg, 'error');
    } finally {
      setIsSendingDm(false);
    }
  };

  const handleAddPlayerStory = (input: {
    caption: string;
    imageUrl: string | null;
    bgGradient?: string;
  }) => {
    setState((prev) => {
      const withStory = addStoryToState(prev, {
        authorId: 'player',
        caption: input.caption,
        imageUrl: input.imageUrl,
        bgGradient: input.bgGradient,
      });
      return markActQuestTypeCompleted(withStory, 'story').nextState;
    });
    sound.playPostPop();
    showToast('Your Story is now live!');
  };

  const handleViewStory = (storyId: string) => {
    setState((prev) => markStoryViewedInState(prev, storyId));
  };

  const handleReplyToStory = async (npcId: string, storyCaption: string, replyText: string) => {
    setSelectedNpcId(npcId);
    setActiveTab('dms');
    await handleSendDm(npcId, `[Replied to your Story "${storyCaption}"] ${replyText}`);
  };

  const handleRunActivity = async (
    activity: ActivityOption,
    storySegments?: Array<{ author: 'ai' | 'player'; text: string }>
  ) => {
    setRunningActivityId(activity.id);

    try {
      const res = await fetch('/api/activity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioTitle: state.scenarioTitle,
          player: state.player,
          npcs: state.npcs,
          activity,
          storySegments,
          day: state.day,
          storyContext: getStoryContextSummary(state),
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'Could not run career action.');
      }

      const data = payload as PostReactionPayload & {
        postText: string;
        outcomeSummary: string;
      };

      setState((prev) => {
        const afterOutcome = applyPostOutcome(prev, '', 'promo', data, undefined, true);
        return markActQuestTypeCompleted(afterOutcome, 'activity').nextState;
      });

      if (data.followerDelta >= 5000 || activity.isStoryChapter) {
        sound.playViralChime();
      } else {
        sound.playPostPop();
      }
      setActiveTab('feed');
      showToast(data.outcomeSummary || `Activity "${activity.title}" completed.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not run action.';
      showToast(msg, 'error');
    } finally {
      setRunningActivityId(null);
    }
  };

  const handleStartActivitySession = async (input: {
    title: string;
    description: string;
    scheduledTime: string;
    attendeeIds: string[];
  }) => {
    try {
      const res = await fetch('/api/activity-story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioTitle: state.scenarioTitle,
          player: state.player,
          npcs: state.npcs,
          activityTitle: input.title,
          description: input.description,
          scheduledTime: input.scheduledTime,
          attendeeIds: input.attendeeIds,
          storyContext: getStoryContextSummary(state),
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'Could not generate activity story.');
      }
      const { storySegment, suggestedTwists } = payload as {
        storySegment: string;
        suggestedTwists: string[];
      };
      setActivitySession({
        id: `session-${Date.now()}`,
        title: input.title,
        description: input.description,
        scheduledTime: input.scheduledTime,
        attendeeIds: input.attendeeIds,
        storySegments: [{ author: 'ai', text: storySegment }],
        suggestedTwists: Array.isArray(suggestedTwists) ? suggestedTwists : [],
        isUpdating: false,
      });
      sound.playPostPop();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not generate story.';
      showToast(msg, 'error');
    }
  };

  const handleAlterActivitySession = async (alterationText: string) => {
    if (!activitySession) return;
    const withPlayerTwist = [
      ...activitySession.storySegments,
      { author: 'player' as const, text: alterationText },
    ];
    setActivitySession((prev) =>
      prev ? { ...prev, storySegments: withPlayerTwist, isUpdating: true } : null
    );
    try {
      const res = await fetch('/api/activity-story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioTitle: state.scenarioTitle,
          player: state.player,
          npcs: state.npcs,
          activityTitle: activitySession.title,
          description: activitySession.description,
          scheduledTime: activitySession.scheduledTime,
          attendeeIds: activitySession.attendeeIds,
          existingSegments: activitySession.storySegments,
          playerAlteration: alterationText,
          storyContext: getStoryContextSummary(state),
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'Could not alter story.');
      }
      const { storySegment, suggestedTwists } = payload as {
        storySegment: string;
        suggestedTwists: string[];
      };
      setActivitySession((prev) =>
        prev
          ? {
              ...prev,
              storySegments: [...withPlayerTwist, { author: 'ai', text: storySegment }],
              suggestedTwists: Array.isArray(suggestedTwists) ? suggestedTwists : [],
              isUpdating: false,
            }
          : null
      );
      sound.playMessageBlip();
    } catch (err: unknown) {
      setActivitySession((prev) => (prev ? { ...prev, isUpdating: false } : null));
      const msg = err instanceof Error ? err.message : 'Could not alter story.';
      showToast(msg, 'error');
    }
  };

  const handleFinalizeActivitySession = async () => {
    if (!activitySession) return;
    const sessionSnap = activitySession;
    const customActivity: ActivityOption = {
      id: sessionSnap.id,
      title: sessionSnap.title,
      description: sessionSnap.description,
      riskLabel: 'Medium risk',
      potentialLabel: 'Aura, Rep, Likeness & News',
      category: 'vztahy',
      attendeeIds: sessionSnap.attendeeIds,
      scheduledTime: sessionSnap.scheduledTime,
      isCustom: true,
    };
    await handleRunActivity(customActivity, sessionSnap.storySegments);
    setActivitySession(null);
  };

  const handlePlayStoryChapter = async (act: StoryActDef) => {
    const chapterActivity: ActivityOption = {
      id: `story-act-${act.actNumber}`,
      title: act.title,
      description: act.actionDescription,
      riskLabel: 'High risk',
      potentialLabel: `Act ${act.actNumber} Milestone`,
      category: 'drama',
      attendeeIds: act.attendeeIds,
      scheduledTime: act.scheduledTime,
      isStoryChapter: true,
      storyActNumber: act.actNumber,
    };
    await handleRunActivity(chapterActivity);
  };

  const handleAdvanceStoryAct = () => {
    setState((prev) => advanceStoryActInState(prev, false));
    sound.playViralChime();
    showToast(`Unlocked Act ${Math.min((state.storyArc?.acts.length || 30), state.storyAct + 1)}!`);
  };

  const handleCreateCustomActivity = async (
    draft: {
      title: string;
      description: string;
      scheduledTime: string;
      attendeeIds: string[];
      category: ActivityOption['category'];
    },
    runImmediately: boolean
  ) => {
    const { nextState, createdActivity } = addCustomActivityToState(state, draft);
    setState(nextState);
    sound.playPostPop();
    if (runImmediately) {
      await handleRunActivity(createdActivity);
    } else {
      showToast(`Custom activity "${createdActivity.title}" added to your schedule!`);
    }
  };

  const handleNextDay = async () => {
    setIsAdvancingDay(true);
    try {
      const res = await fetch('/api/next-day', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioTitle: state.scenarioTitle,
          player: state.player,
          npcs: state.npcs,
          day: state.day,
          storyContext: getStoryContextSummary(state),
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'Could not advance day.');
      }

      const data = payload as {
        npcPosts: Array<{
          authorId: string;
          content: string;
          likes: number;
          reposts: number;
          sceneKey?: StorySceneKey;
        }>;
        npcStories?: Array<{
          authorId: string;
          caption: string;
          sceneKey?: StorySceneKey;
        }>;
        newsPost?: AnonymousNewsPayload | null;
        morningHeadline: { headline: string; summary: string };
        passiveFollowerGain: number;
      };

      sound.playDayTransition();
      setState((prev) =>
        advanceDayState(
          prev,
          data.npcPosts || [],
          data.morningHeadline,
          data.passiveFollowerGain || 0,
          data.npcStories || [],
          data.newsPost
        )
      );
      showToast(`Day ${state.day + 1} started: ${data.morningHeadline?.headline || 'Fresh timeline updates!'}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not advance to next day.';
      showToast(msg, 'error');
    } finally {
      setIsAdvancingDay(false);
    }
  };

  const handleUpdateNpc = (npcId: string, draft: CharacterDraft) => {
    setState((prev) => updateCharacterInState(prev, npcId, draft));
    sound.playPostPop();
    showToast(`Updated ${draft.name}'s profile & personality.`);
  };

  const handleAddNpc = (draft: CharacterDraft) => {
    setState((prev) => {
      const { nextState } = addCharacterToState(prev, draft);
      return nextState;
    });
    sound.playViralChime();
    showToast(`${draft.name} joined the cast!`);
  };

  const handleRemoveNpc = (npcId: string) => {
    setState((prev) => {
      const next = removeCharacterFromState(prev, npcId);
      if (selectedNpcId === npcId) {
        setSelectedNpcId(next.npcs[0]?.id || '');
      }
      return next;
    });
    showToast('Character removed from the cast.');
  };

  const handleUpdatePlayerAvatar = (avatarUrl: string) => {
    setState((prev) => updatePlayerInState(prev, { avatarUrl }));
    sound.playPostPop();
    showToast('Updated your profile picture!');
  };

  const handleChangePlayMode = (playMode: PlayMode) => {
    setState((prev) => ({
      ...prev,
      playMode,
      outcome: playMode === 'sandbox' ? null : prev.outcome,
    }));
    showToast(
      playMode === 'sandbox'
        ? 'Switched to Free Sandbox — enjoy the universe with no goal limits!'
        : state.storyArc
        ? `Switched to ${state.storyArc.acts.length}-Act Story Arc Goal!`
        : 'Switched to Story Goal (1M Followers).'
    );
  };

  const handleSaveCustomUniverse = (universe: ScenarioDefinition) => {
    setCustomUniverses((prev) => {
      const exists = prev.some((u) => u.id === universe.id);
      return exists ? prev.map((u) => (u.id === universe.id ? universe : u)) : [...prev, universe];
    });
    sound.playViralChime();
    showToast(`Universe "${universe.title}" saved to platform!`);
  };

  const handleDeleteCustomUniverse = (universeId: string) => {
    setCustomUniverses((prev) => prev.filter((u) => u.id !== universeId));
    showToast('Custom universe deleted.');
  };

  if (state.phase === 'title') {
    return (
      <TitleScreen
        universes={allUniverses}
        hasSavedGame={Boolean(savedState)}
        onStartNew={handleStartNew}
        onContinueSaved={handleContinueSaved}
        onSaveCustomUniverse={handleSaveCustomUniverse}
        onDeleteCustomUniverse={handleDeleteCustomUniverse}
      />
    );
  }

  const unreadDmsCount = Object.values(state.threads).filter((t) => t.unread).length;

  return (
    <div className="min-h-screen bg-[#0B0D13] text-[#F3F4F6]">
      <div className="max-w-[1380px] mx-auto px-0 sm:px-4 lg:px-6 flex flex-col lg:flex-row">
        <Sidebar
          state={state}
          activeTab={activeTab}
          unreadDmsCount={unreadDmsCount}
          isBusy={isAdvancingDay}
          muted={muted}
          onSelectTab={setActiveTab}
          onNextDay={handleNextDay}
          onToggleMute={handleToggleMute}
          onPause={() => setState((prev) => ({ ...prev, phase: 'paused' }))}
          onRestart={() => setState((prev) => ({ ...prev, phase: 'title' }))}
          onUpdatePlayerAvatar={handleUpdatePlayerAvatar}
          onOpenProfile={setViewingProfileId}
        />

        {/* Center Main Workspace */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 py-5 pb-24 lg:pb-10">
          {/* Top Header Menu Bar with Player Character Icon */}
          <header className="mb-4 bg-[#12151E] border border-white/10 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 shadow-md">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-display font-extrabold text-sm text-white tracking-tight truncate hidden sm:inline">
                {state.scenarioTitle}
              </span>
              <span className="text-xs text-[#9CA3AF] hidden md:inline">· Day {state.day}</span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-mono-nums font-semibold text-[#10B981] bg-[#10B981]/10 border border-[#10B981]/25 px-2 py-0.5 rounded-md tabular-nums">
                  {formatFollowers(state.player.followers)} followers
                </span>
                <span className="text-xs font-mono-nums font-semibold text-[#C084FC] bg-[#A855F7]/10 border border-[#A855F7]/25 px-2 py-0.5 rounded-md tabular-nums">
                  {state.player.aura} Aura
                </span>
              </div>
            </div>

            {/* Dedicated Player Character Menu Bar Button */}
            <button
              type="button"
              data-testid="top-menu-player-profile-btn"
              onClick={() => setViewingProfileId('player')}
              aria-label={`Open ${state.player.name}'s Account Page`}
              className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 hover:border-[#FF3B5C]/60 transition-all cursor-pointer group shrink-0"
            >
              <Avatar
                src={state.player.avatarUrl}
                name={state.player.name}
                monogram={makeMonogram(state.player.name)}
                size="sm"
                verified={state.player.followers >= 50_000}
              />
              <div className="text-left hidden xs:block sm:block min-w-0">
                <div className="text-xs font-bold text-white group-hover:text-[#FF3B5C] transition-colors truncate max-w-[130px]">
                  {state.player.name}
                </div>
                <div className="text-[10px] text-[#9CA3AF] truncate">
                  {state.player.handle}
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-[#FF3B5C] text-[11px] font-bold text-white shadow-sm shadow-[#FF3B5C]/30">
                Profile
              </span>
            </button>
          </header>

          {state.lastDaySummary && activeTab === 'feed' && (
            <div className="mb-4 bg-[#141824] border border-white/10 rounded-2xl px-4 py-3 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-xs text-[#F59E0B] font-semibold">
                  Morning Briefing · Day {state.lastDaySummary.day}
                </div>
                <div className="text-sm font-medium text-white truncate">
                  {state.lastDaySummary.headline}
                </div>
              </div>
              <span className="text-xs font-mono-nums font-semibold text-[#10B981] shrink-0 tabular-nums">
                {state.lastDaySummary.followerChange >= 0 ? '+' : ''}
                {formatFollowers(state.lastDaySummary.followerChange)}
              </span>
            </div>
          )}

          {activeTab === 'feed' && (
            <FeedView
              state={state}
              draftText={draftText}
              onChangeDraft={setDraftText}
              isPosting={isPosting}
              replyingPostId={replyingPostId}
              runningActivityId={runningActivityId}
              activitySession={activitySession}
              onPublishPost={handlePublishPost}
              onToggleLike={handleToggleLike}
              onToggleRepost={handleToggleRepost}
              onReplyToPost={handleReplyToPost}
              onAddPlayerStory={handleAddPlayerStory}
              onViewStory={handleViewStory}
              onReplyToStory={handleReplyToStory}
              onPlayStoryChapter={handlePlayStoryChapter}
              onAdvanceStoryAct={handleAdvanceStoryAct}
              onStartActivitySession={handleStartActivitySession}
              onAlterActivitySession={handleAlterActivitySession}
              onFinalizeActivitySession={handleFinalizeActivitySession}
              onCancelActivitySession={() => setActivitySession(null)}
              onOpenProfile={setViewingProfileId}
            />
          )}

          {activeTab === 'dms' && (
            <DMsView
              state={state}
              selectedNpcId={selectedNpcId}
              isSendingDm={isSendingDm}
              onSelectNpc={handleSelectNpcDm}
              onSendDm={handleSendDm}
              onOpenProfile={setViewingProfileId}
            />
          )}

          {activeTab === 'characters' && (
            <CharactersView
              state={state}
              onMessageNpc={handleSelectNpcDm}
              onUpdateNpc={handleUpdateNpc}
              onAddNpc={handleAddNpc}
              onRemoveNpc={handleRemoveNpc}
              onOpenProfile={setViewingProfileId}
            />
          )}

          {activeTab === 'activities' && (
            <ActivitiesView
              state={state}
              runningActivityId={runningActivityId}
              onRunActivity={handleRunActivity}
              onCreateCustomActivity={handleCreateCustomActivity}
            />
          )}

          {activeTab === 'career' && (
            <CareerView state={state} onChangePlayMode={handleChangePlayMode} />
          )}
        </main>

        <RightRail
          state={state}
          onSelectTrendTag={(tag) => {
            setActiveTab('feed');
            setDraftText((prev) => (prev.includes(tag) ? prev : `${prev}${prev ? ' ' : ''}${tag} `));
          }}
        />
      </div>

      {state.phase === 'paused' && (
        <PauseModal
          onResume={() => setState((prev) => ({ ...prev, phase: 'playing' }))}
          onRestart={handleRestartScenario}
          onReturnTitle={() => setState((prev) => ({ ...prev, phase: 'title' }))}
        />
      )}

      {state.phase === 'gameover' && (
        <GameOverModal
          state={state}
          onPlayAgain={handleRestartScenario}
          onContinueEndless={
            state.outcome === 'victory'
              ? () =>
                  setState((prev) => ({
                    ...prev,
                    phase: 'playing',
                    outcome: null,
                    playMode: 'sandbox',
                    targetFollowers: 10_000_000,
                  }))
              : undefined
          }
        />
      )}

      {viewingProfileId && (
        <ProfileModal
          state={state}
          characterId={viewingProfileId}
          onClose={() => setViewingProfileId(null)}
          onMessageNpc={(npcId) => {
            setViewingProfileId(null);
            handleSelectNpcDm(npcId);
          }}
          onUpdatePlayerAvatar={handleUpdatePlayerAvatar}
        />
      )}

      {toast && (
        <ToastBanner
          message={toast.message}
          tone={toast.tone}
          onDismiss={() => setToast(null)}
        />
      )}
    </div>
  );
}
