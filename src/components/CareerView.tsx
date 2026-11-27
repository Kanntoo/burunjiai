import { Award, BookOpen, CheckCircle2, Infinity as InfinityIcon, Target } from 'lucide-react';
import { GameState, PlayMode } from '../game/types';
import { formatFollowers, getCareerTier, getReputationLabel } from '../game/rules';

interface CareerViewProps {
  state: GameState;
  onChangePlayMode: (mode: PlayMode) => void;
}

const MILESTONES = [
  { count: 15_000, title: 'Rising Breakout', reward: 'Press starts tracking your mentions' },
  { count: 50_000, title: 'Verified Profile', reward: 'Unlock your official verified badge' },
  { count: 200_000, title: 'Mainstream Star', reward: 'Major festival slots & brand deals' },
  { count: 500_000, title: 'Festival Headliner', reward: 'Every post dominates the daily cycle' },
  { count: 1_000_000, title: 'Global Icon', reward: 'Season Victory — top of the world' },
];

export function CareerView({ state, onChangePlayMode }: CareerViewProps) {
  const career = getCareerTier(state.player.followers);
  const rep = getReputationLabel(state.player.reputation);
  const isSandbox = state.playMode === 'sandbox';
  const hasStoryArc = Boolean(state.storyArc);

  return (
    <div className="space-y-4">
      <div className="bg-[#12151E] border border-white/10 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg text-white">Career &amp; Story Mode</h2>
            <p className="text-sm text-[#9CA3AF]">
              Current tier: <span className="text-white font-semibold">{career.title}</span> ·{' '}
              <span className="text-white font-semibold">
                {isSandbox
                  ? 'Free Sandbox (No Goal)'
                  : hasStoryArc
                  ? `Story Goal (Act ${Math.min(state.storyAct, state.storyArc!.acts.length)} of ${state.storyArc!.acts.length})`
                  : 'Story Goal (1M Followers)'}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onChangePlayMode(isSandbox ? 'goal' : 'sandbox')}
              className="px-3 py-1.5 rounded-lg bg-[#1E2333] hover:bg-[#2A3147] border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isSandbox ? (
                <>
                  <Target className="w-3.5 h-3.5 text-[#FF3B5C]" aria-hidden="true" />
                  <span>{hasStoryArc ? 'Switch to Story Goal' : 'Switch to 1M Goal'}</span>
                </>
              ) : (
                <>
                  <InfinityIcon className="w-3.5 h-3.5 text-[#10B981]" aria-hidden="true" />
                  <span>Switch to Free Sandbox</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="text-xs font-mono-nums text-[#9CA3AF] tabular-nums">
          Reputation: {state.player.reputation}% ({rep.label}) · Aura: <span className="text-[#A855F7] font-semibold">{state.player.aura}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-white/10">
          <div className="bg-[#0B0D13] rounded-xl p-3 border border-white/5">
            <div className="text-xs text-[#9CA3AF]">Followers</div>
            <div className="font-mono-nums font-bold text-lg text-white tabular-nums mt-0.5">
              {formatFollowers(state.player.followers)}
            </div>
          </div>
          <div className="bg-[#0B0D13] rounded-xl p-3 border border-white/5">
            <div className="text-xs text-[#9CA3AF]">Aura</div>
            <div className="font-mono-nums font-bold text-lg text-[#A855F7] tabular-nums mt-0.5">
              {state.player.aura}
            </div>
          </div>
          <div className="bg-[#0B0D13] rounded-xl p-3 border border-white/5">
            <div className="text-xs text-[#9CA3AF]">Posts Published</div>
            <div className="font-mono-nums font-bold text-lg text-white tabular-nums mt-0.5">
              {state.totalPosts}
            </div>
          </div>
          <div className="bg-[#0B0D13] rounded-xl p-3 border border-white/5">
            <div className="text-xs text-[#9CA3AF]">Peak Post Likes</div>
            <div className="font-mono-nums font-bold text-lg text-white tabular-nums mt-0.5">
              {formatFollowers(state.peakPostLikes)}
            </div>
          </div>
          <div className="bg-[#0B0D13] rounded-xl p-3 border border-white/5">
            <div className="text-xs text-[#9CA3AF]">Biggest Surge</div>
            <div className="font-mono-nums font-bold text-lg text-[#10B981] tabular-nums mt-0.5">
              +{formatFollowers(state.bestSingleDelta)}
            </div>
          </div>
        </div>
      </div>

      {state.storyArc && (
        <div className="bg-[#12151E] border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display font-bold text-base text-white">
              {state.storyArc.acts.length}-Act Story Arc Timeline
            </h3>
            <span className="text-xs text-[#9CA3AF]">
              {isSandbox
                ? 'Paused in Sandbox'
                : `Active: Act ${Math.min(state.storyAct, state.storyArc.acts.length)} of ${state.storyArc.acts.length}`}
            </span>
          </div>

          <div className="divide-y divide-white/10">
            {state.storyArc.acts.map((act) => {
              const completed = state.storyAct > act.actNumber;
              const current = !isSandbox && state.storyAct === act.actNumber;
              const unlocked = completed || current;
              return (
                <div key={act.actNumber} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          completed
                            ? 'text-[#10B981]'
                            : current
                            ? 'text-[#FF3B5C]'
                            : 'text-white/20'
                        }`}
                        aria-hidden="true"
                      />
                      <span
                        className={`text-sm font-semibold truncate ${
                          unlocked ? 'text-white' : 'text-[#6B7280]'
                        }`}
                      >
                        {unlocked ? act.title : `Act ${act.actNumber}: Locked Chapter`}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-[#9CA3AF] shrink-0">
                      {completed ? 'Completed' : current ? 'Active' : 'Locked'}
                    </span>
                  </div>
                  <p className="text-xs text-[#D1D5DB] leading-relaxed pl-6">
                    {unlocked
                      ? act.summary
                      : 'Play through the active story Act to unlock this next part of the story step by step.'}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-white/10 space-y-2.5">
            <div className="text-xs font-bold text-[#F59E0B] flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{state.storyArc.loreTitle}</span>
            </div>
            {state.storyArc.loreEntries.map((entry) => (
              <div key={entry.title} className="bg-[#0B0D13] border border-white/10 rounded-xl p-3 space-y-1">
                <div className="text-xs font-semibold text-white">{entry.title}</div>
                <p className="text-xs text-[#9CA3AF] leading-relaxed">{entry.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-[#12151E] border border-white/10 rounded-2xl p-5 space-y-3">
        <h3 className="font-display font-bold text-base text-white">Road to 1M Milestones</h3>
        <div className="divide-y divide-white/10">
          {MILESTONES.map((m) => {
            const reached = state.player.followers >= m.count;
            return (
              <div key={m.count} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2
                    className={`w-5 h-5 shrink-0 ${reached ? 'text-[#10B981]' : 'text-white/20'}`}
                    aria-hidden="true"
                  />
                  <div>
                    <div className={`text-sm font-semibold ${reached ? 'text-white' : 'text-[#9CA3AF]'}`}>
                      {m.title}
                    </div>
                    <div className="text-xs text-[#6B7280]">{m.reward}</div>
                  </div>
                </div>
                <span className="font-mono-nums text-xs font-semibold text-[#D1D5DB] tabular-nums shrink-0">
                  {formatFollowers(m.count)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-[#12151E] border border-white/10 rounded-2xl p-5 space-y-3">
        <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
          <Award className="w-4 h-4 text-[#F59E0B]" aria-hidden="true" />
          <span>Unlocked Achievements</span>
        </h3>
        <div className="divide-y divide-white/10">
          {state.achievements.map((ach) => (
            <div key={ach} className="py-2 text-sm text-[#E5E7EB]">
              {ach}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
