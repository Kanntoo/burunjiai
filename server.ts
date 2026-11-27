import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseJsonSafe<T>(raw: string | undefined, fallbackMsg: string): T {
  if (!raw) {
    throw new Error(fallbackMsg);
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error(fallbackMsg);
  }
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429') || msg.includes('high demand');
}

function formatApiError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand')) {
    return 'AI server is experiencing high demand right now. Please try again in a few seconds.';
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return 'Missing or invalid Gemini API key in Settings > Secrets.';
  }
  return 'Could not reach the AI engine. Please try again.';
}

async function generateWithRetry(
  ai: GoogleGenAI,
  contents: string,
  responseSchema: Record<string, unknown>
) {
  const attempts: Array<{ model: string; thinkingLevel: ThinkingLevel; delayMs: number }> = [
    { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 0 },
    { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 700 },
    { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, delayMs: 500 },
  ];

  let lastErr: unknown;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, attempt.delayMs));
    }
    try {
      return await ai.models.generateContent({
        model: attempt.model,
        contents,
        config: {
          thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema,
        },
      });
    } catch (err) {
      lastErr = err;
      if (!isTransientError(err)) {
        throw err;
      }
    }
  }
  throw lastErr;
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
  });

function getAnonNewsHint(scenarioTitle: string): string {
  const lower = (scenarioTitle || '').toLowerCase();
  if (lower.includes('harry') || lower.includes('hogwarts')) {
    return 'Pick an anonymous wizarding gossip/news handle such as "Hogwarts Tea [ANON]" (@hogwarts.tea.anon), "Prophet Leaks [ANON]" (@prophet.leaks), or "OwlPost Breaking [ANON]" (@owlpost.breaking).';
  }
  if (lower.includes('twilight') || lower.includes('forks')) {
    return 'Pick an anonymous town gossip/news handle such as "Forks Whisper [ANON]" (@forks_whisper) or "Olympic Spotting [ANON]" (@olympic_anon).';
  }
  return 'Pick an anonymous gossip/breaking-news handle such as "DeuxMoi Pulse [ANON]" (@deuxmoi_pulse) or "Pulse Leaks [ANON]" (@pulse_leaks).';
}

  // 1. React to player status post
  app.post('/api/react-post', async (req, res) => {
    try {
      const { scenarioTitle, player, npcs, postText, mood, recentHeadlines, day, storyContext } = req.body;
      if (!postText || typeof postText !== 'string') {
        return res.status(400).json({ error: 'Post text cannot be empty.' });
      }

      const ai = getAIClient();
      const npcSummary = (npcs || [])
        .map(
          (n: {
            id: string;
            name: string;
            handle: string;
            role: string;
            personality: string;
            aestheticVibe?: string;
            relationshipRole?: string;
            relationship: number;
          }) =>
            `- id="${n.id}" | ${n.name} (${n.handle}), role: ${n.role}, dynamic: ${n.relationshipRole || 'Neutral'}, personality: ${n.personality}${n.aestheticVibe ? `, vibe: ${n.aestheticVibe}` : ''}, affinity: ${n.relationship}/100`
        )
        .join('\n');

      const storySection =
        typeof storyContext === 'string' && storyContext.trim()
          ? `\nActive Story Context:\n${storyContext.trim()}\nStay faithful to this plot, characters, and lore.\n`
          : '';

      const prompt = `You are the simulation engine for the English social media RPG STATUS: PULSE set in "${scenarioTitle}".
Current day: ${day}.
Player: ${player.name} (${player.handle}), role: ${player.role}, followers: ${player.followers}, reputation: ${player.reputation}/100, aura: ${player.aura ?? 100}.
Recent headlines: ${(recentHeadlines || []).slice(0, 2).map((h: { headline: string }) => h.headline).join(' | ')}
${storySection}
Cast on the network (use their exact id when they comment, and strictly follow their custom personality, special dynamic with the player, and voice—Gen-Z student characters MUST write in authentic casual Gen-Z lowercase/slang matching their Pinterest vibe; mentors and villains keep their distinct mature cadence):
${npcSummary}

The player just posted a status (mood: ${mood || 'chill'}):
"${postText}"

Generate authentic, lively, funny, or dramatic social media reactions in English—the comments section should feel SWARMED with active cast members and campus/stan chatter!
Scoring rules:
- followerDelta: realistic gain or loss proportional to current followers (${player.followers}) and post impact (e.g. +300 to +35000 for viral hits, or -1500 to -20000 for PR disasters).
- reputationDelta: from -25 (major scandal/insult) to +15 (bold, authentic, or winning move).
- auraDelta: from -20 (cringe/embarrassing L) to +35 (legendary W / iconic aura).
- comments: 5 to 8 swarming replies! Mix 4–6 distinct cast NPCs above (using their exact ids) plus 1–2 student/burner/stan accounts (e.g. id="anon_student_1" or "stan_account").
- relationshipChanges: 2 to 4 cast NPCs impacted by this post (delta -20 to +20).
- trendingTag: punchy hashtag without spaces (e.g. #MidnightDrop).
- npcStories: optional array (0 to 1 item) if a cast NPC posts an immediate Instagram Story reacting to this (with authorId, caption max 110 chars, sceneKey one of "backstage", "magic", "forest", "studio").
- newsPost: optional anonymous news account feed post if this post sparked gossip/tea (otherwise null). ${getAnonNewsHint(scenarioTitle)}
- tabloid: optional breaking tabloid headline if the post sparked buzz or drama (otherwise null).`;

      const response = await generateWithRetry(ai, prompt, {
        type: Type.OBJECT,
        properties: {
          comments: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                authorId: { type: Type.STRING },
                authorName: { type: Type.STRING },
                authorHandle: { type: Type.STRING },
                verified: { type: Type.BOOLEAN },
                text: { type: Type.STRING },
                likes: { type: Type.INTEGER },
              },
              required: ['authorId', 'authorName', 'authorHandle', 'verified', 'text', 'likes'],
            },
          },
          followerDelta: { type: Type.INTEGER },
          reputationDelta: { type: Type.INTEGER },
          auraDelta: { type: Type.INTEGER },
          relationshipChanges: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                npcId: { type: Type.STRING },
                delta: { type: Type.INTEGER },
                newMood: { type: Type.STRING },
              },
              required: ['npcId', 'delta'],
            },
          },
          trendingTag: { type: Type.STRING },
          npcStories: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                authorId: { type: Type.STRING },
                caption: { type: Type.STRING },
                sceneKey: { type: Type.STRING },
              },
              required: ['authorId', 'caption', 'sceneKey'],
            },
          },
          newsPost: {
            type: Type.OBJECT,
            nullable: true,
            properties: {
              authorName: { type: Type.STRING },
              authorHandle: { type: Type.STRING },
              content: { type: Type.STRING },
              likes: { type: Type.INTEGER },
              reposts: { type: Type.INTEGER },
            },
            required: ['authorName', 'authorHandle', 'content'],
          },
          tabloid: {
            type: Type.OBJECT,
            nullable: true,
            properties: {
              headline: { type: Type.STRING },
              summary: { type: Type.STRING },
            },
            required: ['headline', 'summary'],
          },
        },
        required: ['comments', 'followerDelta', 'reputationDelta', 'auraDelta', 'relationshipChanges', 'trendingTag'],
      });

      const data = parseJsonSafe(response.text, 'Could not parse AI reaction.');
      res.json(data);
    } catch (err: unknown) {
      console.error('[/api/react-post]', err);
      res.status(500).json({ error: formatApiError(err) });
    }
  });

  // 2. Reply to an existing post comment thread
  app.post('/api/reply-comment', async (req, res) => {
    try {
      const { scenarioTitle, player, postAuthor, postContent, replyText, npcs, storyContext } = req.body;
      if (!replyText) {
        return res.status(400).json({ error: 'Reply cannot be empty.' });
      }

      const ai = getAIClient();
      const targetNpc = (npcs || []).find((n: { id: string }) => n.id === postAuthor.id);
      const storySection =
        typeof storyContext === 'string' && storyContext.trim()
          ? `\nActive Story Context:\n${storyContext.trim()}\nStay faithful to this plot, characters, and lore.\n`
          : '';

      const prompt = `You are the simulation engine for STATUS: PULSE (${scenarioTitle}) in English.
Player ${player.name} (${player.handle}) just replied to a post by ${postAuthor.name} (${postAuthor.handle}).
Original post: "${postContent}"
Player reply: "${replyText}"
${targetNpc ? `Post author's personality: ${targetNpc.personality}. Special dynamic with player: ${targetNpc.relationshipRole || 'Neutral'}. Current affinity: ${targetNpc.relationship}/100.` : ''}
${storySection}
Generate an immediate 1-2 sentence reply in English matching their personality and dynamic with the player, plus relationshipDelta (-15 to +15), followerDelta (-1000 to +6000), and reputationDelta (-8 to +8).`;

      const response = await generateWithRetry(ai, prompt, {
        type: Type.OBJECT,
        properties: {
          npcReply: { type: Type.STRING },
          relationshipDelta: { type: Type.INTEGER },
          followerDelta: { type: Type.INTEGER },
          reputationDelta: { type: Type.INTEGER },
        },
        required: ['npcReply', 'relationshipDelta', 'followerDelta', 'reputationDelta'],
      });

      const data = parseJsonSafe(response.text, 'Could not generate comment reply.');
      res.json(data);
    } catch (err: unknown) {
      console.error('[/api/reply-comment]', err);
      res.status(500).json({ error: formatApiError(err) });
    }
  });

  // 3. Direct Message (DM) chat with an NPC
  app.post('/api/dm', async (req, res) => {
    try {
      const { scenarioTitle, player, npc, history, messageText, storyContext } = req.body;
      if (!messageText || !npc) {
        return res.status(400).json({ error: 'Missing message text or recipient.' });
      }

      const ai = getAIClient();
      const recentHistory = (history || [])
        .slice(-8)
        .map((m: { sender: string; text: string }) => `${m.sender === 'player' ? player.name : npc.name}: ${m.text}`)
        .join('\n');
      const storySection =
        typeof storyContext === 'string' && storyContext.trim()
          ? `\nActive Story Context:\n${storyContext.trim()}\nStay faithful to this plot, your role in it, and the lore.\n`
          : '';

      const prompt = `You are roleplaying as ${npc.name} (${npc.handle}), ${npc.role} in "${scenarioTitle}".
Your personality & character: ${npc.personality}
${npc.aestheticVibe ? `Your Pinterest aesthetic & moodboard vibe: ${npc.aestheticVibe}` : ''}
Your special dynamic with the player: ${npc.relationshipRole || 'Neutral'} (let this deeply shape your tone—e.g. Enemies clash sharply, Lovers are intimate/romantic, Best Friends banter warmly, Exes carry tension; if you are a Gen-Z student character, text like a real Gen-Z peer with natural lowercase/slang).
Your current mood: ${npc.mood}
Your affinity with the player (${player.name}, ${player.followers} followers, reputation ${player.reputation}/100): ${npc.relationship}/100.
${storySection}
Recent DM conversation:
${recentHistory || '(start of conversation)'}

New DM from player: "${messageText}"

Reply naturally in English like a real private DM (1 to 3 punchy, human sentences matching your exact personality, special dynamic, and affinity score). Also return relationshipDelta (-12 to +15) and newMood (1-2 words).`;

      const response = await generateWithRetry(ai, prompt, {
        type: Type.OBJECT,
        properties: {
          reply: { type: Type.STRING },
          relationshipDelta: { type: Type.INTEGER },
          newMood: { type: Type.STRING },
        },
        required: ['reply', 'relationshipDelta', 'newMood'],
      });

      const data = parseJsonSafe(response.text, 'Could not generate DM reply.');
      res.json(data);
    } catch (err: unknown) {
      console.error('[/api/dm]', err);
      res.status(500).json({ error: formatApiError(err) });
    }
  });

  // 3b. Interactive Activity Story Generator & Player Alteration Engine
  app.post('/api/activity-story', async (req, res) => {
    try {
      const {
        scenarioTitle,
        player,
        npcs,
        activityTitle,
        description,
        scheduledTime,
        attendeeIds,
        existingSegments,
        playerAlteration,
        storyContext,
      } = req.body;

      if (!description && !activityTitle && !playerAlteration) {
        return res.status(400).json({ error: 'Describe the activity first.' });
      }

      const ai = getAIClient();
      const attendees = (npcs || []).filter((n: { id: string }) =>
        Array.isArray(attendeeIds) ? attendeeIds.includes(n.id) : false
      );
      const attendeeSummary =
        attendees.length > 0
          ? attendees
              .map(
                (n: { id: string; name: string; role: string; relationshipRole?: string; personality: string }) =>
                  `${n.name} (${n.role}, dynamic with player: ${n.relationshipRole || 'Neutral'}, ${n.personality})`
              )
              .join('\n')
          : 'Whoever happens to cross the player’s path in this scene.';

      const storySection =
        typeof storyContext === 'string' && storyContext.trim()
          ? `\nActive Story Context:\n${storyContext.trim()}\nStay faithful to this plot, characters, and lore.\n`
          : '';

      const priorHistory = Array.isArray(existingSegments) && existingSegments.length > 0
        ? existingSegments
            .map((seg: { author: string; text: string }) =>
              seg.author === 'player' ? `[PLAYER ALTERATION]: ${seg.text}` : seg.text
            )
            .join('\n\n')
        : '';

      const prompt = playerAlteration && priorHistory
        ? `You are the interactive story director for STATUS: PULSE (${scenarioTitle}).
Player: ${player.name} (${player.handle}), ${player.role}.
Activity: "${activityTitle || 'Custom Meetup'}" at ${scheduledTime || 'Tonight'}
Premise: ${description}
Attendees:
${attendeeSummary}
${storySection}
Story so far:
${priorHistory}

The player just ALTERED the story with this direction/twist:
"${playerAlteration}"

Write the next 3-5 vivid, atmospheric sentences continuing/adapting the scene to honor the player's alteration while keeping every character completely in voice (including Gen-Z dialogue if students are present).
CRITICAL FORMATTING RULES:
1. Always format character spoken lines strictly as:
Speaker Name: "Spoken line..."
2. Put blank empty lines (double newlines \\n\\n) between EVERY spoken dialogue line and narrative paragraph so the player can read the text with clear spacing.
3. Keep spoken dialogue distinct from scene narration.
Also provide 3 short, exciting suggestedTwists (under 10 words each) the player could click next to steer the scene further.`
        : `You are the interactive story director for STATUS: PULSE (${scenarioTitle}).
Player: ${player.name} (${player.handle}), ${player.role}.
Activity: "${activityTitle || 'Custom Meetup'}"
Scheduled time: ${scheduledTime || 'Tonight'}
Player description: "${description}"
Invited attendees:
${attendeeSummary}
${storySection}
Write an engaging opening scene (3-5 vivid sentences in English) setting the atmosphere at ${scheduledTime || 'the chosen time'}, showing the invited attendees arriving and reacting in character (matching their special dynamic with the player and Gen-Z voice if students). End on a moment of tension, chemistry, or opportunity.
CRITICAL FORMATTING RULES:
1. Always format character spoken lines strictly as:
Speaker Name: "Spoken line..."
2. Put blank empty lines (double newlines \\n\\n) between EVERY spoken dialogue line and narrative paragraph so the player can read the text with clear spacing.
3. Keep spoken dialogue distinct from scene narration.
Also provide 3 short, exciting suggestedTwists (under 10 words each) the player can use to alter how the story unfolds.`;

      const response = await generateWithRetry(ai, prompt, {
        type: Type.OBJECT,
        properties: {
          storySegment: { type: Type.STRING },
          suggestedTwists: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['storySegment', 'suggestedTwists'],
      });

      const data = parseJsonSafe(response.text, 'Could not generate interactive activity story.');
      res.json(data);
    } catch (err: unknown) {
      console.error('[/api/activity-story]', err);
      res.status(500).json({ error: formatApiError(err) });
    }
  });

  // 4. Special / Interactive Activity Outcome (grants Aura, Rep, Likeness & Anonymous News report)
  app.post('/api/activity', async (req, res) => {
    try {
      const { scenarioTitle, player, npcs, activity, storySegments, day, storyContext } = req.body;
      if (!activity) {
        return res.status(400).json({ error: 'Missing selected activity.' });
      }

      const ai = getAIClient();
      const attendeeIds: string[] = Array.isArray(activity.attendeeIds) ? activity.attendeeIds : [];
      const attendees = (npcs || []).filter((n: { id: string }) => attendeeIds.includes(n.id));
      const attendeeSummary =
        attendees.length > 0
          ? attendees
              .map(
                (n: { id: string; name: string; handle: string; relationshipRole?: string }) =>
                  `${n.name} (${n.handle}, id="${n.id}", dynamic: ${n.relationshipRole || 'Neutral'})`
              )
              .join(', ')
          : 'Open scene / any relevant cast members';

      const npcSummary = (npcs || [])
        .map((n: { id: string; name: string; handle: string; role: string; personality: string; relationshipRole?: string }) =>
          `${n.id}: ${n.name} (${n.handle}, ${n.role}, dynamic: ${n.relationshipRole || 'Neutral'} — ${n.personality})`
        )
        .join(' | ');

      const storySection =
        typeof storyContext === 'string' && storyContext.trim()
          ? `\nActive Story Context:\n${storyContext.trim()}\nStay faithful to this plot, characters, and lore.\n`
          : '';
      const playedStorySection =
        Array.isArray(storySegments) && storySegments.length > 0
          ? `\nInteractive Story That Unfolded (including player alterations — base the outcome, Aura, Likeness, and News report directly on THIS exact sequence!):\n${storySegments
              .map((s: { author: string; text: string }) => `${s.author === 'player' ? '[PLAYER TWIST]' : '[SCENE]'}: ${s.text}`)
              .join('\n')}\n`
          : '';
      const chapterNote = activity.isStoryChapter
        ? `\nCRITICAL STORY MILESTONE (Act ${activity.storyActNumber || ''}): Narrate this pivotal story chapter with high dramatic stakes, spotlighting the listed attendees and delivering a strong narrative payoff!\n`
        : '';

      const prompt = `You are the simulation engine for STATUS: PULSE (${scenarioTitle}), Day ${day}, in English.
Player ${player.name} (${player.handle}), followers: ${player.followers}, reputation: ${player.reputation}/100, aura: ${player.aura ?? 100}.
Cast on the scene: ${npcSummary}.
${storySection}${playedStorySection}${chapterNote}
The player just completed this activity: "${activity.title}" — ${activity.description}
Scheduled time: ${activity.scheduledTime || 'Now / Flexible'}
Invited attendees: ${attendeeSummary}
(Category: ${activity.category || 'vztahy'}, risk: ${activity.riskLabel || 'Medium risk'}).

CRITICAL RULES:
1. ONLY the anonymous news account can leak what happened at the activity ('newsPost'), NOT the player's account automatically (do not post or generate a player status post).
2. The NPC comments must actively react to the scandalous news, debate, and reply to each other in the thread. The number of comments (6 to 12) depends on author followers and popularity.
3. followerDelta must be realistic (+85 to +1850 max, never thousands or +8200).

Generate the complete aftermath in English:
- outcomeSummary: short 1-2 sentence toast summary highlighting Aura, Reputation, and Relationship fallout.
- imageSceneKey: pick the best matching visual scene for the recap photo from: "backstage", "magic", "forest", "studio", or "none".
- comments: 6 to 12 swarming comments reacting to the scandalous news, with NPCs replying to and debating each other!
- followerDelta: realistic gain (+85 to +1850).
- reputationDelta: -10 to +15.
- auraDelta: -15 to +35.
- relationshipChanges: 1 to 4 cast NPCs whose likeness/affinity changed (deltas -20 to +25).
- npcStories: 0 to 2 Instagram Stories posted by attending NPCs about this event (authorId, caption, sceneKey).
- trendingTag: sharp event hashtag.
- newsPost: REQUIRED anonymous news account post reporting on what just happened at this activity! ${getAnonNewsHint(scenarioTitle)}
- tabloid: punchy tabloid headline and summary.`;

      const response = await generateWithRetry(ai, prompt, {
        type: Type.OBJECT,
        properties: {
          outcomeSummary: { type: Type.STRING },
          imageSceneKey: { type: Type.STRING },
          comments: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                authorId: { type: Type.STRING },
                authorName: { type: Type.STRING },
                authorHandle: { type: Type.STRING },
                verified: { type: Type.BOOLEAN },
                text: { type: Type.STRING },
                likes: { type: Type.INTEGER },
              },
              required: ['authorId', 'authorName', 'authorHandle', 'verified', 'text', 'likes'],
            },
          },
          followerDelta: { type: Type.INTEGER },
          reputationDelta: { type: Type.INTEGER },
          auraDelta: { type: Type.INTEGER },
          relationshipChanges: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                npcId: { type: Type.STRING },
                delta: { type: Type.INTEGER },
                newMood: { type: Type.STRING },
              },
              required: ['npcId', 'delta'],
            },
          },
          npcStories: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                authorId: { type: Type.STRING },
                caption: { type: Type.STRING },
                sceneKey: { type: Type.STRING },
              },
              required: ['authorId', 'caption', 'sceneKey'],
            },
          },
          trendingTag: { type: Type.STRING },
          newsPost: {
            type: Type.OBJECT,
            properties: {
              authorName: { type: Type.STRING },
              authorHandle: { type: Type.STRING },
              content: { type: Type.STRING },
              likes: { type: Type.INTEGER },
              reposts: { type: Type.INTEGER },
            },
            required: ['authorName', 'authorHandle', 'content'],
          },
          tabloid: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              summary: { type: Type.STRING },
            },
            required: ['headline', 'summary'],
          },
        },
        required: [
          'outcomeSummary',
          'imageSceneKey',
          'comments',
          'followerDelta',
          'reputationDelta',
          'auraDelta',
          'relationshipChanges',
          'trendingTag',
          'newsPost',
          'tabloid',
        ],
      });

      const data = parseJsonSafe(response.text, 'Could not process career activity.');
      res.json(data);
    } catch (err: unknown) {
      console.error('[/api/activity]', err);
      res.status(500).json({ error: formatApiError(err) });
    }
  });

  // 5. Advance to Next Day (includes NPC picture posts, Stories & Anonymous News)
  app.post('/api/next-day', async (req, res) => {
    try {
      const { scenarioTitle, player, npcs, day, storyContext } = req.body;
      const ai = getAIClient();
      const npcList = (npcs || [])
        .map(
          (n: { id: string; name: string; role: string; personality: string; relationshipRole?: string; relationship: number }) =>
            `${n.id} (${n.name}, ${n.role}, dynamic: ${n.relationshipRole || 'Neutral'}, personality: ${n.personality}, affinity ${n.relationship})`
        )
        .join('; ');
      const storySection =
        typeof storyContext === 'string' && storyContext.trim()
          ? `\nActive Story Context:\n${storyContext.trim()}\nStay faithful to this plot, characters, and lore.\n`
          : '';

      const prompt = `You are the simulation engine for STATUS: PULSE (${scenarioTitle}) in English. Day ${day + 1} is starting.
Player: ${player.name} (${player.handle}), ${player.followers} followers, reputation ${player.reputation}/100.
Cast: ${npcList}.
${storySection}
Generate morning updates in English (keep Gen-Z students in authentic casual Gen-Z voice matching their Pinterest vibes):
- npcPosts: 2 autonomous posts from different cast NPCs (using their exact id and matching their personality), advancing drama, collabs, or rivalries (can mention the player). For each post set sceneKey to one of "backstage", "magic", "forest", "studio", or "none" (at least 1 post should include a photo scene!).
- npcStories: 1 to 2 fresh Instagram Stories from cast NPCs (authorId, caption max 110 chars, sceneKey one of "backstage", "magic", "forest", "studio").
- newsPost: REQUIRED anonymous news account morning blind item / breaking report summarizing overnight rumors! ${getAnonNewsHint(scenarioTitle)}
- morningHeadline: morning tabloid headline and short summary.
- passiveFollowerGain: overnight follower change (-1000 to +8000 based on reputation).`;

      const response = await generateWithRetry(ai, prompt, {
        type: Type.OBJECT,
        properties: {
          npcPosts: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                authorId: { type: Type.STRING },
                content: { type: Type.STRING },
                likes: { type: Type.INTEGER },
                reposts: { type: Type.INTEGER },
                sceneKey: { type: Type.STRING },
              },
              required: ['authorId', 'content', 'likes', 'reposts', 'sceneKey'],
            },
          },
          npcStories: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                authorId: { type: Type.STRING },
                caption: { type: Type.STRING },
                sceneKey: { type: Type.STRING },
              },
              required: ['authorId', 'caption', 'sceneKey'],
            },
          },
          newsPost: {
            type: Type.OBJECT,
            properties: {
              authorName: { type: Type.STRING },
              authorHandle: { type: Type.STRING },
              content: { type: Type.STRING },
              likes: { type: Type.INTEGER },
              reposts: { type: Type.INTEGER },
            },
            required: ['authorName', 'authorHandle', 'content'],
          },
          morningHeadline: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              summary: { type: Type.STRING },
            },
            required: ['headline', 'summary'],
          },
          passiveFollowerGain: { type: Type.INTEGER },
        },
        required: ['npcPosts', 'npcStories', 'newsPost', 'morningHeadline', 'passiveFollowerGain'],
      });

      const data = parseJsonSafe(response.text, 'Could not advance to next day.');
      res.json(data);
    } catch (err: unknown) {
      console.error('[/api/next-day]', err);
      res.status(500).json({ error: formatApiError(err) });
    }
  });

  // 5b. Autonomous NPC Initiative (Proactive NPC DMs, Stories, Picture Posts & Anonymous News)
  app.post('/api/npc-autonomy', async (req, res) => {
    try {
      const { scenarioTitle, player, npcs, recentPosts, recentHeadlines, day, storyContext } = req.body;
      if (!Array.isArray(npcs) || npcs.length === 0) {
        return res.status(400).json({ error: 'No cast characters available.' });
      }

      const ai = getAIClient();
      const npcSummary = npcs
        .map(
          (n: {
            id: string;
            name: string;
            handle: string;
            role: string;
            personality: string;
            relationshipRole?: string;
            relationship: number;
            mood: string;
          }) =>
            `- id="${n.id}" | ${n.name} (${n.handle}), ${n.role}, dynamic: ${n.relationshipRole || 'Neutral'}, affinity: ${n.relationship}, mood: ${n.mood}, personality: ${n.personality}`
        )
        .join('\n');

      const recentContext = (recentPosts || [])
        .slice(0, 3)
        .map((p: { authorName: string; content: string }) => `${p.authorName}: "${p.content}"`)
        .join(' | ');
      const storySection =
        typeof storyContext === 'string' && storyContext.trim()
          ? `\nActive Story Context:\n${storyContext.trim()}\nStay faithful to this plot, characters, and lore.\n`
          : '';

      const prompt = `You are the autonomous character simulation engine for STATUS: PULSE (${scenarioTitle}) on Day ${day}.
Player: ${player.name} (${player.handle}), role: ${player.role}, followers: ${player.followers}, reputation: ${player.reputation}/100.
Recent timeline buzz: ${recentContext || 'Quiet moment on the feed'}
Headlines: ${(recentHeadlines || []).slice(0, 2).map((h: { headline: string }) => h.headline).join(' | ')}
${storySection}
Cast:
${npcSummary}

Right now, characters and anonymous gossip/news pages are acting on their own initiative without waiting for the player!
Generate:
1. dm: REQUIRED. Pick one character (using their exact npcId) who decides to text/DM the player out of the blue (e.g. a confession from a Lover/Secret Crush, a warning/taunt from an Enemy/Rival, an invitation or inside scoop from a Best Friend/Ally). Write 1-2 natural, punchy sentences in English matching their personality and dynamic, plus newMood and small relationshipDelta (-4 to +6).
2. story: OPTIONAL (include ~70% of the time, or null). A character shares a new Instagram Story (npcId, caption max 100 chars, sceneKey one of "backstage", "magic", "forest", "studio").
3. feedPost: OPTIONAL (include ~50% of the time, or null). A character posts a new photo/status update on the main feed (npcId, content, sceneKey one of "backstage", "magic", "forest", "studio", "none", likes integer 300..18000, reposts integer 30..2500).
4. newsPost: OPTIONAL (include ~45% of the time, or null). An anonymous news/tea account drops breaking gossip or live world news! ${getAnonNewsHint(scenarioTitle)}`;

      const response = await generateWithRetry(ai, prompt, {
        type: Type.OBJECT,
        properties: {
          dm: {
            type: Type.OBJECT,
            properties: {
              npcId: { type: Type.STRING },
              text: { type: Type.STRING },
              newMood: { type: Type.STRING },
              relationshipDelta: { type: Type.INTEGER },
            },
            required: ['npcId', 'text', 'newMood', 'relationshipDelta'],
          },
          story: {
            type: Type.OBJECT,
            nullable: true,
            properties: {
              npcId: { type: Type.STRING },
              caption: { type: Type.STRING },
              sceneKey: { type: Type.STRING },
            },
            required: ['npcId', 'caption', 'sceneKey'],
          },
          feedPost: {
            type: Type.OBJECT,
            nullable: true,
            properties: {
              npcId: { type: Type.STRING },
              content: { type: Type.STRING },
              sceneKey: { type: Type.STRING },
              likes: { type: Type.INTEGER },
              reposts: { type: Type.INTEGER },
            },
            required: ['npcId', 'content', 'sceneKey', 'likes', 'reposts'],
          },
          newsPost: {
            type: Type.OBJECT,
            nullable: true,
            properties: {
              authorName: { type: Type.STRING },
              authorHandle: { type: Type.STRING },
              content: { type: Type.STRING },
              likes: { type: Type.INTEGER },
              reposts: { type: Type.INTEGER },
            },
            required: ['authorName', 'authorHandle', 'content'],
          },
        },
        required: ['dm'],
      });

      const data = parseJsonSafe(response.text, 'Could not run autonomous NPC pulse.');
      res.json(data);
    } catch (err: unknown) {
      console.error('[/api/npc-autonomy]', err);
      res.status(500).json({ error: formatApiError(err) });
    }
  });

  // 6. Generate or Invent a New / Remixed Character with AI
  app.post('/api/generate-character', async (req, res) => {
    try {
      const { scenarioTitle, existingNames, concept } = req.body;
      const ai = getAIClient();

      const prompt = `You are a character designer for the English social media RPG STATUS: PULSE set in "${scenarioTitle}".
Existing cast names to avoid duplicating: ${(existingNames || []).join(', ') || 'none'}.
User concept/prompt: "${(concept || '').trim() || 'Invent an unforgettable, dramatic new celebrity, rival, ally, or insider who fits this world'}"

Create a vivid, original character in English:
- name: memorable full name or character name (chosen so a Pinterest search of their name suits their aesthetic!)
- handle: social handle starting with @ (lowercase letters/underscores, no spaces)
- role: short 2-4 word role/title (if student, make them Gen Z!)
- bio: snappy 1-sentence social bio (max 110 chars)
- personality: rich 2-sentence behavioral & speaking guide describing how they react in comments and DMs (Gen-Z voice if student)
- aestheticVibe: concise Pinterest moodboard vibe (e.g. 'Pinterest: "Name" — dark academia, silver rings & rainy stone')
- relationshipRole: pick the best special dynamic with the main character from: "Neutral", "Enemies", "Rivals", "Friends", "Best Friends", "Lovers", "Secret Crush", "Exes", "Frenemies", "Mentor"
- mood: 1-2 word current mood (e.g. "Plotting", "Hyped", "Unbothered")
- followers: realistic follower count (between 15000 and 950000)
- relationship: starting relationship score with player (-70 to +85 matching the relationshipRole)
- verified: boolean`;

      const response = await generateWithRetry(ai, prompt, {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          handle: { type: Type.STRING },
          role: { type: Type.STRING },
          bio: { type: Type.STRING },
          personality: { type: Type.STRING },
          aestheticVibe: { type: Type.STRING },
          relationshipRole: { type: Type.STRING },
          mood: { type: Type.STRING },
          followers: { type: Type.INTEGER },
          relationship: { type: Type.INTEGER },
          verified: { type: Type.BOOLEAN },
        },
        required: [
          'name',
          'handle',
          'role',
          'bio',
          'personality',
          'aestheticVibe',
          'relationshipRole',
          'mood',
          'followers',
          'relationship',
          'verified',
        ],
      });

      const data = parseJsonSafe(response.text, 'Could not generate character.');
      res.json(data);
    } catch (err: unknown) {
      console.error('[/api/generate-character]', err);
      res.status(500).json({ error: formatApiError(err) });
    }
  });

  // 7. Generate a Full Custom Universe for the Platform
  app.post('/api/generate-universe', async (req, res) => {
    try {
      const { concept } = req.body;
      const ai = getAIClient();

      const prompt = `You are a worldbuilder for STATUS: PULSE, a multi-universe social media & relationship simulation platform (like STATUS AI) in English.
Create a complete, vivid, playable universe based on this user prompt:
"${(concept || '').trim() || 'Dark Academia Secret Society University'}"

Return JSON in English with:
- title: Universe name (e.g. "Cyberpunk Night City", "Bridgerton High Society", "Marvel Avengers Tower")
- subtitle: short 5-8 word hook
- settingDescription: 2-sentence world premise
- defaultPlayer: { name, handle (starts with @), role, bio }
- npcs: array of 4 iconic characters from this world, each with:
  - name, handle (starts with @), role, bio, personality (2 sentences), relationshipRole (one of "Enemies", "Rivals", "Friends", "Best Friends", "Lovers", "Secret Crush", "Exes", "Frenemies", "Mentor", "Neutral"), mood (1-2 words), followers (integer 25000..900000), relationship (integer -65..85 matching relationshipRole), verified (boolean), accentColor (one of "#FF3B5C", "#F59E0B", "#10B981", "#6366F1", "#EC4899", "#38BDF8")
- starterPost: { authorIndex (0..3), content (vivid first feed post), likes (integer 2000..30000), reposts (integer 200..4000) }
- trends: array of 3 { tag (starts with #), category, postsCount (integer 3000..45000) }
- headline: { source (press name in caps), headline, summary }
- activities: array of 4 free career/world actions, each with { title, description, riskLabel ("Low risk" | "Medium risk" | "High risk"), potentialLabel, category ("tvorba" | "media" | "drama" | "vztahy") }`;

      const response = await generateWithRetry(ai, prompt, {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          subtitle: { type: Type.STRING },
          settingDescription: { type: Type.STRING },
          defaultPlayer: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              handle: { type: Type.STRING },
              role: { type: Type.STRING },
              bio: { type: Type.STRING },
            },
            required: ['name', 'handle', 'role', 'bio'],
          },
          npcs: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                handle: { type: Type.STRING },
                role: { type: Type.STRING },
                bio: { type: Type.STRING },
                personality: { type: Type.STRING },
                relationshipRole: { type: Type.STRING },
                mood: { type: Type.STRING },
                followers: { type: Type.INTEGER },
                relationship: { type: Type.INTEGER },
                verified: { type: Type.BOOLEAN },
                accentColor: { type: Type.STRING },
              },
              required: [
                'name',
                'handle',
                'role',
                'bio',
                'personality',
                'relationshipRole',
                'mood',
                'followers',
                'relationship',
                'verified',
                'accentColor',
              ],
            },
          },
          starterPost: {
            type: Type.OBJECT,
            properties: {
              authorIndex: { type: Type.INTEGER },
              content: { type: Type.STRING },
              likes: { type: Type.INTEGER },
              reposts: { type: Type.INTEGER },
            },
            required: ['authorIndex', 'content', 'likes', 'reposts'],
          },
          trends: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                tag: { type: Type.STRING },
                category: { type: Type.STRING },
                postsCount: { type: Type.INTEGER },
              },
              required: ['tag', 'category', 'postsCount'],
            },
          },
          headline: {
            type: Type.OBJECT,
            properties: {
              source: { type: Type.STRING },
              headline: { type: Type.STRING },
              summary: { type: Type.STRING },
            },
            required: ['source', 'headline', 'summary'],
          },
          activities: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                riskLabel: { type: Type.STRING },
                potentialLabel: { type: Type.STRING },
                category: { type: Type.STRING },
              },
              required: ['title', 'description', 'riskLabel', 'potentialLabel', 'category'],
            },
          },
        },
        required: [
          'title',
          'subtitle',
          'settingDescription',
          'defaultPlayer',
          'npcs',
          'starterPost',
          'trends',
          'headline',
          'activities',
        ],
      });

      const data = parseJsonSafe(response.text, 'Could not generate universe.');
      res.json(data);
    } catch (err: unknown) {
      console.error('[/api/generate-universe]', err);
      res.status(500).json({ error: formatApiError(err) });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`STATUS: PULSE server listening on http://localhost:${PORT}`);
  });
}

createApp();
