import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Eye,
  History,
  Play,
  ShieldAlert,
} from 'lucide-react';
import { GameState, QuestActionType, StoryActDef } from '../game/types';

interface StoryArcPanelProps {
  state: GameState;
  runningActivityId: string | null;
  onPlayStoryChapter: (act: StoryActDef) => Promise<void>;
  onAdvanceStoryAct: () => void;
}

const QUEST_TYPE_BADGE: Record<QuestActionType, string> = {
  post: 'POST',
  reply: 'REPLY',
  dm: 'DM',
  activity: 'ACTIVITY',
  story: 'STORY',
  like: 'LIKE',
};

export function StoryArcPanel({
  state,
  runningActivityId,
  onPlayStoryChapter,
  onAdvanceStoryAct,
}: StoryArcPanelProps) {
  const [showLore, setShowLore] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  if (state.playMode !== 'goal' || !state.storyArc) return null;
  const { storyArc, storyAct, activeActQuests } = state;
  if (storyAct < 1 || storyAct > storyArc.acts.length) return null;

  const activeAct = storyArc.acts.find((a) => a.actNumber === storyAct) || storyArc.acts[0];
  const completedActs = storyArc.acts.filter((a) => a.actNumber < storyAct);
  const isRunningThis = runningActivityId === `story-act-${activeAct.actNumber}`;
  const isBusy = Boolean(runningActivityId);

  const completedQuestsCount = activeActQuests.filter((q) => q.completed).length;
  const totalQuestsCount = activeActQuests.length;
  const allQuestsDone = totalQuestsCount === 0 || completedQuestsCount >= totalQuestsCount;
  const progressPct = Math.round(((storyAct - 1) / storyArc.acts.length) * 100);
  const isFinalAct = storyAct >= storyArc.acts.length;

  return (
    <section
      aria-label="Active Story Goal"
      data-testid="story-arc-panel"
      className="bg-[#12151E] border border-[#FF3B5C]/30 rounded-2xl p-4 sm:p-5 space-y-4"
    >
      {/* Header & Smooth 30-Act Progress Bar */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#FF3B5C]">
            <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Act {activeAct.actNumber} of {storyArc.acts.length}
              {activeAct.phaseLabel ? ` · ${activeAct.phaseLabel}` : ''}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {completedActs.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHistory((prev) => !prev)}
                aria-expanded={showHistory}
                className="px-2.5 py-1 rounded-lg bg-[#0B0D13] hover:bg-[#191E2B] border border-white/10 text-xs font-medium text-[#D1D5DB] hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <History className="w-3.5 h-3.5 text-[#10B981]" aria-hidden="true" />
                <span>Unlocked ({completedActs.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowLore((prev) => !prev)}
              aria-expanded={showLore}
              className="px-2.5 py-1 rounded-lg bg-[#0B0D13] hover:bg-[#191E2B] border border-white/10 text-xs font-medium text-[#D1D5DB] hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#F59E0B]" aria-hidden="true" />
              <span>{storyArc.loreTitle}</span>
              {showLore ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden" aria-label="Story progress">
            <div
              className="h-full bg-gradient-to-r from-[#FF3B5C] to-[#10B981] transition-all duration-300"
              style={{ width: `${Math.max(4, progressPct)}%` }}
            />
          </div>
          <span className="text-[11px] font-mono-nums text-[#9CA3AF] tabular-nums shrink-0">
            {progressPct}%
          </span>
        </div>
      </div>

      {/* Unlocked Story So Far (Completed Acts Only — No Spoilers) */}
      {showHistory && completedActs.length > 0 && (
        <div className="bg-[#0B0D13] border border-white/10 rounded-xl p-3.5 space-y-2.5 max-h-56 overflow-y-auto">
          <div className="text-xs font-bold text-[#10B981]">Story Unlocked So Far</div>
          {completedActs.map((past) => (
            <div key={past.actNumber} className="space-y-0.5 pt-2 first:pt-0 border-t first:border-t-0 border-white/10">
              <div className="text-xs font-semibold text-white">{past.title}</div>
              <p className="text-xs text-[#9CA3AF] leading-relaxed">{past.summary}</p>
            </div>
          ))}
        </div>
      )}

      {/* Expandable Mythology Codex */}
      {showLore && (
        <div
          data-testid="mythology-codex"
          className="bg-[#0B0D13] border border-white/10 rounded-xl p-3.5 space-y-3"
        >
          {storyArc.loreEntries.map((entry) => (
            <div key={entry.title} className="space-y-1">
              <div className="text-xs font-bold text-[#F59E0B]">{entry.title}</div>
              <p className="text-xs text-[#D1D5DB] leading-relaxed">{entry.body}</p>
            </div>
          ))}
        </div>
      )}

      {/* Active Act Details */}
      <div className="space-y-2">
        <div>
          <h2 className="font-display font-bold text-base sm:text-lg text-white leading-snug">
            {activeAct.title}
          </h2>
          <div className="text-xs text-[#9CA3AF] mt-0.5">{activeAct.subtitle}</div>
        </div>

        <p className="text-sm text-[#E5E7EB] leading-relaxed">{activeAct.summary}</p>

        {activeAct.motherPovNote && (
          <div className="bg-[#0B0D13] border border-[#EC4899]/30 rounded-xl p-3 space-y-1">
            <div className="text-xs font-semibold text-[#EC4899] flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Obsidian Citadel Interlude</span>
            </div>
            <p className="text-xs text-[#D1D5DB] leading-relaxed">{activeAct.motherPovNote}</p>
          </div>
        )}
      </div>

      {/* 4 Milestone Quests Checklist */}
      {activeActQuests.length > 0 && (
        <div
          data-testid="act-quests-panel"
          className="bg-[#0B0D13] border border-white/10 rounded-xl p-3.5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-white">
              Act {activeAct.actNumber} Milestone Quests
            </span>
            <span
              data-testid="act-quests-count"
              className={`text-xs font-mono-nums font-bold tabular-nums ${
                allQuestsDone ? 'text-[#10B981]' : 'text-[#F59E0B]'
              }`}
            >
              {completedQuestsCount}/{totalQuestsCount} Complete
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {activeActQuests.map((quest) => (
              <div
                key={quest.id}
                className={`flex items-start gap-2 rounded-lg px-2.5 py-2 border text-xs ${
                  quest.completed
                    ? 'bg-[#10B981]/10 border-[#10B981]/30 text-[#D1FAE5]'
                    : 'bg-[#12151E] border-white/10 text-[#D1D5DB]'
                }`}
              >
                {quest.completed ? (
                  <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <Circle className="w-4 h-4 text-[#6B7280] shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div className="min-w-0 flex-1">
                  <span className={quest.completed ? 'line-through opacity-80' : ''}>{quest.label}</span>
                </div>
                <span className="text-[10px] font-mono-nums font-bold px-1.5 py-0.5 rounded bg-white/5 text-[#9CA3AF] shrink-0">
                  {QUEST_TYPE_BADGE[quest.type]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Objective + Chapter Trigger / Move to Next Act */}
      <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs text-[#9CA3AF] min-w-0">
          <span className="text-[#F59E0B] font-semibold">Objective: </span>
          <span className="text-[#E5E7EB]">{activeAct.objectiveLabel}</span>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onPlayStoryChapter(activeAct)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1E2333] hover:bg-[#2A3147] border border-white/15 disabled:opacity-50 text-white text-xs font-display font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current text-[#FF3B5C]" aria-hidden="true" />
            <span>{isRunningThis ? 'Playing Scene...' : activeAct.actionTitle}</span>
          </button>

          <button
            type="button"
            data-testid="advance-act-btn"
            disabled={!allQuestsDone || isBusy}
            onClick={onAdvanceStoryAct}
            title={
              allQuestsDone
                ? 'All 4 milestone quests complete! Advance to the next part of the story.'
                : `Complete all ${totalQuestsCount} quests (${completedQuestsCount}/${totalQuestsCount}) to unlock the next Act.`
            }
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-display font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              allQuestsDone
                ? 'bg-[#10B981] hover:bg-[#059669] text-[#051B14] cursor-pointer'
                : 'bg-white/5 border border-white/10 text-[#6B7280] cursor-not-allowed'
            }`}
          >
            <span>
              {allQuestsDone
                ? isFinalAct
                  ? 'Complete Finale'
                  : `Move to Act ${activeAct.actNumber + 1}`
                : `Finish ${totalQuestsCount - completedQuestsCount} more quest${
                    totalQuestsCount - completedQuestsCount === 1 ? '' : 's'
                  }`}
            </span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
