import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCharacterToState,
  addCustomActivityToState,
  addStoryToState,
  advanceDayState,
  advanceStoryActInState,
  applyPostOutcome,
  clampAura,
  clampReputation,
  createInitialGameState,
  evaluateOutcome,
  formatFollowers,
  getCareerTier,
  getRelationshipProgress,
  getRelationshipStage,
  getReputationLabel,
  getStoryContextSummary,
  markActQuestTypeCompleted,
  markStoryViewedInState,
  receiveAutonomousNpcEvent,
  removeCharacterFromState,
  updateCharacterInState,
  updatePlayerInState,
} from './rules';
import { SCENARIOS } from './scenarios';

test('formatFollowers formats thousands and millions cleanly', () => {
  assert.equal(formatFollowers(850), '850');
  assert.equal(formatFollowers(14800), '14.8K');
  assert.equal(formatFollowers(1_000_000), '1M');
  assert.equal(formatFollowers(1_250_000), '1.25M');
});

test('clampReputation and getReputationLabel return accurate English states', () => {
  assert.equal(clampReputation(125), 100);
  assert.equal(clampReputation(-10), 0);
  assert.equal(getReputationLabel(0).tier, 'cancelled');
  assert.equal(getReputationLabel(0).label, 'Cancelled');
  assert.equal(getReputationLabel(20).tier, 'danger');
  assert.equal(getReputationLabel(45).tier, 'mixed');
  assert.equal(getReputationLabel(72).tier, 'liked');
  assert.equal(getReputationLabel(95).tier, 'beloved');
});

test('getRelationshipStage and getRelationshipProgress expose exact level thresholds', () => {
  assert.equal(getRelationshipStage(-80), 'Arch-Nemesis');
  assert.equal(getRelationshipStage(-30), 'Rival');
  assert.equal(getRelationshipStage(10), 'Acquaintance');
  assert.equal(getRelationshipStage(40), 'Ally');
  assert.equal(getRelationshipStage(70), 'Bestie');
  assert.equal(getRelationshipStage(95), 'Crush / Partner');

  const p1 = getRelationshipProgress(10);
  assert.equal(p1.stage, 'Acquaintance');
  assert.equal(p1.nextThreshold, 20);
  assert.equal(p1.nextLabel, 'Ally');
  assert.equal(p1.pointsToNext, 10);

  const p2 = getRelationshipProgress(90);
  assert.equal(p2.stage, 'Crush / Partner');
  assert.equal(p2.nextThreshold, null);
  assert.equal(p2.pointsToNext, null);
});

test('platform includes Celebrity, Harry Potter, and Twilight universes with free actions and initial stories', () => {
  const titles = SCENARIOS.map((s) => s.title);
  assert.ok(titles.includes('Celebrity Universe'));
  assert.ok(titles.includes('Harry Potter Universe'));
  assert.ok(titles.includes('Twilight Universe'));
  for (const s of SCENARIOS) {
    assert.ok(s.activities.length >= 3);
    assert.ok(s.npcs.length >= 3);
    assert.ok((s.initialStories?.length || 0) >= 1);
  }
});

test('getCareerTier tracks progression toward 1M milestone', () => {
  const start = getCareerTier(4800);
  assert.equal(start.title, 'Unknown Profile');
  assert.equal(start.nextThreshold, 15000);

  const mid = getCareerTier(200_000);
  assert.equal(mid.title, 'Mainstream Star');
  assert.equal(mid.nextThreshold, 500_000);

  const max = getCareerTier(1_200_000);
  assert.equal(max.title, 'Global Icon');
  assert.equal(max.progressPct, 100);
});

test('applyPostOutcome updates followers, relationships, and detects victory/cancel in goal mode', () => {
  const scenario = SCENARIOS[0];
  const initial = createInitialGameState(scenario, undefined, 'playing', undefined, 'goal');

  const afterPost = applyPostOutcome(
    initial,
    'Dropping my first midnight single tonight!',
    'hype',
    {
      comments: [
        {
          authorId: 'nova',
          authorName: 'Elena "Nova" King',
          authorHandle: '@novaking',
          verified: true,
          text: 'Send the link.',
          likes: 500,
        },
      ],
      followerDelta: 12000,
      reputationDelta: 6,
      auraDelta: 25,
      relationshipChanges: [{ npcId: 'nova', delta: 15, newMood: 'Intrigued' }],
      trendingTag: '#MidnightDrop',
      newsPost: {
        authorName: 'DeuxMoi Pulse [ANON]',
        authorHandle: '@deuxmoi_pulse',
        content: 'Spotted: @mattywolf just shook the charts with a surprise midnight drop.',
      },
      tabloid: {
        headline: 'Matty Wolf shakes up the timeline!',
        summary: 'New track draws immediate buzz.',
      },
    }
  );

  assert.equal(afterPost.player.followers, initial.player.followers + 12000);
  assert.equal(afterPost.player.reputation, 74);
  assert.equal(afterPost.player.aura, 125);
  assert.equal(clampAura(-40), 0);
  assert.equal(afterPost.posts[0].isAnonymousNews, true);
  assert.equal(afterPost.posts[1].comments.length, 1);
  assert.equal(afterPost.posts[1].auraImpact, 25);
  assert.equal(afterPost.npcs.find((n) => n.id === 'nova')?.relationship, 25);
  assert.equal(afterPost.phase, 'playing');

  const cancelled = applyPostOutcome(afterPost, 'Disastrous rant', 'shade', {
    comments: [],
    followerDelta: -5000,
    reputationDelta: -100,
    relationshipChanges: [],
  });
  assert.equal(cancelled.player.reputation, 0);
  assert.equal(cancelled.phase, 'gameover');
  assert.equal(cancelled.outcome, 'cancelled');

  const victory = applyPostOutcome(afterPost, 'Sold out arena!', 'promo', {
    comments: [],
    followerDelta: 1_000_000,
    reputationDelta: 10,
    relationshipChanges: [],
  });
  assert.equal(victory.phase, 'gameover');
  assert.equal(victory.outcome, 'victory');
});

test('sandbox mode never triggers victory or cancelled gameover', () => {
  assert.equal(evaluateOutcome(2_500_000, 90, 1_000_000, 'sandbox'), null);
  assert.equal(evaluateOutcome(500, 0, 1_000_000, 'sandbox'), null);

  const sandboxState = createInitialGameState(SCENARIOS[0], undefined, 'playing', undefined, 'sandbox');
  const afterHugeDrop = applyPostOutcome(sandboxState, 'Chaos in sandbox', 'shade', {
    comments: [],
    followerDelta: 2_000_000,
    reputationDelta: -100,
    relationshipChanges: [],
  });
  assert.equal(afterHugeDrop.phase, 'playing');
  assert.equal(afterHugeDrop.outcome, null);
});

test('stories, autonomous NPC DMs/stories/posts, custom activities, and avatar updates work cleanly', () => {
  const initial = createInitialGameState(SCENARIOS[0], undefined, 'playing');

  const withPlayerStory = addStoryToState(initial, {
    authorId: 'player',
    caption: 'Backstage soundcheck!',
    imageUrl: 'https://example.com/photo.jpg',
  });
  assert.equal(withPlayerStory.stories[0].authorId, 'player');
  assert.equal(withPlayerStory.stories[0].imageUrl, 'https://example.com/photo.jpg');

  const unseenId = withPlayerStory.stories[1].id;
  const afterView = markStoryViewedInState(withPlayerStory, unseenId);
  assert.equal(afterView.stories.find((s) => s.id === unseenId)?.viewed, true);

  const { nextState: afterAuto, dmNpcName } = receiveAutonomousNpcEvent(afterView, {
    dm: {
      npcId: 'krystof',
      text: 'Yo, pull up to the studio tonight.',
      newMood: 'Inspired',
      relationshipDelta: 4,
    },
    story: {
      npcId: 'nova',
      caption: 'Late-night VIP vibes.',
      sceneKey: 'backstage',
    },
    feedPost: {
      npcId: 'nova',
      content: 'Unforgettable night ahead.',
      sceneKey: 'studio',
      likes: 4200,
      reposts: 310,
    },
  });
  assert.equal(dmNpcName, 'Kai "KRY" Mercer');
  assert.equal(afterAuto.threads.krystof.unread, true);
  assert.equal(afterAuto.threads.krystof.messages.at(-1)?.text, 'Yo, pull up to the studio tonight.');
  assert.equal(afterAuto.stories[0].authorId, 'nova');
  assert.ok(afterAuto.posts[0].imageUrl);

  const { nextState: withCustomAct, createdActivity } = addCustomActivityToState(afterAuto, {
    title: 'Private Listening Session',
    description: 'Preview unreleased tracks with close friends.',
    scheduledTime: 'Tonight · 11:00 PM',
    attendeeIds: ['nova', 'krystof'],
  });
  assert.equal(withCustomAct.activities[0].id, createdActivity.id);
  assert.deepEqual(createdActivity.attendeeIds, ['nova', 'krystof']);
  assert.equal(createdActivity.scheduledTime, 'Tonight · 11:00 PM');

  const updatedPlayer = updatePlayerInState(withCustomAct, {
    avatarUrl: 'https://example.com/new-player.jpg',
  });
  assert.equal(updatedPlayer.player.avatarUrl, 'https://example.com/new-player.jpg');
  assert.equal(
    updatedPlayer.stories.find((s) => s.authorId === 'player')?.authorAvatarUrl,
    'https://example.com/new-player.jpg'
  );
});

test('advanceDayState increments day and appends NPC posts and stories', () => {
  const initial = createInitialGameState(SCENARIOS[0], undefined, 'playing');
  const next = advanceDayState(
    initial,
    [{ authorId: 'krystof', content: 'Early morning in the booth.', likes: 900, reposts: 80, sceneKey: 'studio' }],
    { headline: 'A New Day on the Scene', summary: 'Everyone is waiting for the next move.' },
    1500,
    [{ authorId: 'nova', caption: 'Coffee before press interviews.', sceneKey: 'backstage' }]
  );

  assert.equal(next.day, 2);
  assert.equal(next.player.followers, initial.player.followers + 1500);
  assert.equal(next.posts[0].authorId, 'krystof');
  assert.ok(next.posts[0].imageUrl);
  assert.equal(next.stories[0].authorId, 'nova');
  assert.equal(next.lastDaySummary?.day, 2);
});

test('character editing, special dynamic role, creation, and deletion update cast cleanly', () => {
  const initial = createInitialGameState(SCENARIOS[0], undefined, 'playing');

  const updated = updateCharacterInState(initial, 'nova', {
    name: 'Nova Royale',
    handle: 'novaroyale',
    avatarUrl: 'https://example.com/nova-new.jpg',
    personality: 'Warm mentor who secretly plots a surprise duet.',
    relationshipRole: 'Lovers',
    relationship: 88,
  });
  const editedNova = updated.npcs.find((n) => n.id === 'nova');
  assert.equal(editedNova?.name, 'Nova Royale');
  assert.equal(editedNova?.handle, '@novaroyale');
  assert.equal(editedNova?.avatarUrl, 'https://example.com/nova-new.jpg');
  assert.equal(editedNova?.relationshipRole, 'Lovers');
  assert.equal(editedNova?.relationship, 88);
  assert.equal(updated.posts[1].authorName, 'Nova Royale');
  assert.equal(updated.stories.find((s) => s.authorId === 'nova')?.authorAvatarUrl, 'https://example.com/nova-new.jpg');

  const { nextState: withNew, createdNpc } = addCharacterToState(updated, {
    name: 'Zara Blade',
    handle: '@zarablade',
    role: 'Music Video Director',
    bio: 'Neon visuals and one-take legends.',
    personality: 'Eccentric perfectionist who speaks in film metaphors.',
    relationshipRole: 'Enemies',
    avatarUrl: null,
    accentColor: '#10B981',
    verified: true,
    followers: 185000,
    relationship: -45,
    mood: 'Editing',
  });
  assert.equal(withNew.npcs.length, initial.npcs.length + 1);
  assert.ok(withNew.threads[createdNpc.id]);
  assert.equal(createdNpc.monogram, 'ZB');
  assert.equal(createdNpc.relationshipRole, 'Enemies');

  const afterRemove = removeCharacterFromState(withNew, createdNpc.id);
  assert.equal(afterRemove.npcs.length, initial.npcs.length);
  assert.equal(afterRemove.threads[createdNpc.id], undefined);
});

test('Harry Potter universe initializes 30-Act Boiohaemum storyArc, 4-quest gating, 21 NPCs, and anonymous news', () => {
  const hpScenario = SCENARIOS.find((s) => s.id === 'harry-potter');
  assert.ok(hpScenario);
  assert.ok(hpScenario.storyArc);
  assert.equal(hpScenario.storyArc.acts.length, 30);
  assert.equal(hpScenario.storyArc.loreEntries.length, 2);
  assert.ok(hpScenario.npcs.length >= 20, `Expected 20+ NPCs, got ${hpScenario.npcs.length}`);
  assert.ok(hpScenario.initialPosts.some((p) => p.isAnonymousNews));
  assert.ok(hpScenario.initialPosts[0].comments.length >= 5);

  const npcNames = hpScenario.npcs.map((n) => n.name);
  for (const expected of [
    'Remus Lupin',
    'Evelyn Vance',
    'Albus Dumbledore',
    'Gellert Grindelwald',
    'Cassian Vane',
    'Harry Potter',
    'Hermione Granger',
    'Draco Malfoy',
    'Luna Lovegood',
    'Ron Weasley',
    'Ginny Weasley',
    'Theodore Nott',
    'Soren Kael',
  ]) {
    assert.ok(npcNames.includes(expected), `Expected ${expected} in Harry Potter cast`);
  }
  for (const npc of hpScenario.npcs) {
    assert.ok(npc.aestheticVibe && npc.aestheticVibe.includes('Pinterest:'), `Expected Pinterest aesthetic for ${npc.name}`);
  }
  for (const act of hpScenario.storyArc.acts) {
    assert.equal(act.quests?.length, 4, `Expected 4 quests on Act ${act.actNumber}`);
  }

  const goalState = createInitialGameState(hpScenario, undefined, 'playing', undefined, 'goal');
  assert.equal(goalState.storyAct, 1);
  assert.equal(goalState.activeActQuests.length, 4);
  assert.equal(goalState.player.aura, 100);
  const ctx = getStoryContextSummary(goalState);
  assert.ok(ctx?.includes('Act 1:'));
  assert.ok(ctx?.includes('Star-Iron and Moldavite'));

  // Cannot advance until all 4 quests of Act 1 are finished
  const blocked = advanceStoryActInState(goalState, false);
  assert.equal(blocked.storyAct, 1);

  let afterQuests = goalState;
  for (const q of goalState.activeActQuests) {
    afterQuests = markActQuestTypeCompleted(afterQuests, q.type).nextState;
  }
  assert.ok(afterQuests.activeActQuests.every((q) => q.completed));

  const act2State = advanceStoryActInState(afterQuests, false);
  assert.equal(act2State.storyAct, 2);
  assert.equal(act2State.activeActQuests.length, 4);
  assert.ok(act2State.activeActQuests.every((q) => !q.completed));

  const sandboxState = createInitialGameState(hpScenario, undefined, 'playing', undefined, 'sandbox');
  assert.equal(getStoryContextSummary(sandboxState), undefined);
  const unchangedSandbox = advanceStoryActInState(sandboxState, true);
  assert.equal(unchangedSandbox.storyAct, 1);
  assert.equal(unchangedSandbox.phase, 'playing');

  let progressed = act2State;
  for (let step = 2; step < 30; step++) {
    progressed = advanceStoryActInState(progressed, true);
    assert.equal(progressed.storyAct, step + 1);
    assert.equal(progressed.phase, 'playing');
  }
  progressed = advanceStoryActInState(progressed, true);
  assert.equal(progressed.storyAct, 31);
  assert.equal(progressed.outcome, 'victory');
  assert.equal(progressed.phase, 'gameover');
  assert.ok(progressed.achievements.includes('Broke the Sovereign Council Strings'));
});
