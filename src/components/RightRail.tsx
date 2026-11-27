import { TrendingUp, Newspaper, Target, Infinity as InfinityIcon } from 'lucide-react';
import { GameState } from '../game/types';
import { formatFollowers, getCareerTier } from '../game/rules';

interface RightRailProps {
  state: GameState;
  onSelectTrendTag: (tag: string) => void;
}

export function RightRail({ state, onSelectTrendTag }: RightRailProps) {
  const career = getCareerTier(state.player.followers);
  const latestHeadline = state.headlines[0];
  const isSandbox = state.playMode === 'sandbox';
  const hasStoryArc = !isSandbox && Boolean(state.storyArc) && state.storyAct >= 1;
  const totalActs = state.storyArc?.acts.length || 0;
  const activeAct = hasStoryArc
    ? state.storyArc?.acts.find((a) => a.actNumber === state.storyAct)
    : undefined;
  const storyProgressPct =
    totalActs > 0
      ? Math.min(100, Math.round(((Math.max(1, state.storyAct) - 1) / totalActs) * 100))
      : 0;

  return (
    <aside className="hidden xl:flex flex-col w-[320px] shrink-0 sticky top-0 h-screen py-6 pl-6 border-l border-white/10 gap-5 overflow-y-auto">
      {/* Active Career Goal, Story Act Goal, or Sandbox Mode */}
      <section className="bg-[#12151E] border border-white/10 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-display font-bold text-white flex items-center gap-2">
            {isSandbox ? (
              <InfinityIcon className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
            ) : (
              <Target className="w-4 h-4 text-[#FF3B5C]" aria-hidden="true" />
            )}
            <span>
              {isSandbox ? 'Free Sandbox' : hasStoryArc ? 'Story Goal' : 'Career Goal'}
            </span>
          </h2>
          <span className="text-xs font-mono-nums text-[#9CA3AF] tabular-nums">
            {isSandbox
              ? 'No Goal'
              : hasStoryArc
              ? `Act ${Math.min(state.storyAct, totalActs)}/${totalActs}`
              : `${career.progressPct}%`}
          </span>
        </div>
        {hasStoryArc && activeAct ? (
          <div className="space-y-1">
            <div className="text-sm font-semibold text-white leading-snug">{activeAct.title}</div>
            <div className="text-xs text-[#9CA3AF] leading-snug">{activeAct.objectiveLabel}</div>
            <div className="text-[11px] text-[#6B7280] tabular-nums pt-0.5">
              Quests: {state.activeActQuests.filter((q) => q.completed).length}/
              {state.activeActQuests.length || 4} · Aura {state.player.aura} ·{' '}
              {formatFollowers(state.player.followers)} followers
            </div>
          </div>
        ) : (
          <div>
            <div className="text-sm font-semibold text-white">{career.title}</div>
            <div className="text-xs text-[#9CA3AF] mt-0.5 tabular-nums">
              {isSandbox
                ? 'Enjoying the universe freely without win/loss limits'
                : `Next tier: ${formatFollowers(career.nextThreshold)} followers · Goal 1M`}
            </div>
          </div>
        )}
        {!isSandbox && (
          <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#FF3B5C] transition-all duration-300"
              style={{ width: `${hasStoryArc ? storyProgressPct : career.progressPct}%` }}
            />
          </div>
        )}
      </section>

      {/* Breaking Tabloid Headline */}
      {latestHeadline && (
        <section className="bg-[#12151E] border border-white/10 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-[#F59E0B] font-semibold">
            <span className="flex items-center gap-1.5">
              <Newspaper className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{latestHeadline.source}</span>
            </span>
            <span className="text-[#9CA3AF] font-normal">Day {latestHeadline.day}</span>
          </div>
          <h3 className="font-display font-bold text-sm text-white leading-snug">
            {latestHeadline.headline}
          </h3>
          <p className="text-xs text-[#9CA3AF] leading-relaxed">{latestHeadline.summary}</p>
        </section>
      )}

      {/* Trending Hashtags */}
      <section className="bg-[#12151E] border border-white/10 rounded-2xl p-4 space-y-3">
        <h2 className="text-sm font-display font-bold text-white flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
          <span>Trending Now</span>
        </h2>
        <div className="divide-y divide-white/10">
          {state.trends.map((trend) => (
            <button
              key={trend.tag}
              type="button"
              onClick={() => onSelectTrendTag(trend.tag)}
              className="w-full text-left py-2.5 first:pt-0 last:pb-0 hover:opacity-80 transition-opacity cursor-pointer"
            >
              <div className="text-xs text-[#9CA3AF] tabular-nums">
                {trend.category} · {formatFollowers(trend.postsCount)} posts
              </div>
              <div className="text-sm font-semibold text-white mt-0.5">{trend.tag}</div>
            </button>
          ))}
        </div>
      </section>
    </aside>
  );
}
