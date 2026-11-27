import { X } from 'lucide-react';
import { GameState } from '../game/types';
import { formatFollowers } from '../game/rules';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export function PauseModal({ onResume, onRestart, onReturnTitle }: PauseModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-[#12151E] border border-white/15 rounded-2xl p-6 space-y-5">
        <div>
          <h2 id="pause-title" className="font-display font-extrabold text-2xl text-white">
            Game Paused
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Your progress is automatically saved in your browser.
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="min-h-[46px] w-full rounded-xl bg-[#FF3B5C] hover:bg-[#E12D4B] text-white font-display font-bold text-sm transition-colors cursor-pointer"
          >
            Resume Game
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="min-h-[46px] w-full rounded-xl bg-[#1B202E] hover:bg-[#252C3F] border border-white/10 text-white font-medium text-sm transition-colors cursor-pointer"
          >
            Restart This Universe
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="min-h-[46px] w-full rounded-xl bg-transparent hover:bg-white/5 border border-white/10 text-[#D1D5DB] font-medium text-sm transition-colors cursor-pointer"
          >
            Back to Title Screen
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  state: GameState;
  onPlayAgain: () => void;
  onContinueEndless?: () => void;
}

export function GameOverModal({ state, onPlayAgain, onContinueEndless }: GameOverModalProps) {
  const isVictory = state.outcome === 'victory';
  const hasStoryArc = Boolean(state.storyArc);

  const badgeLabel = isVictory
    ? hasStoryArc
      ? 'Story Resolution'
      : 'Season Victory'
    : hasStoryArc
    ? 'Story Ended'
    : 'Career Ended';

  const heading = isVictory
    ? hasStoryArc
      ? state.storyArc!.resolutionTitle
      : 'Global Icon!'
    : hasStoryArc
    ? 'Captured by the Sovereign Council'
    : 'Cancelled Online';

  const body = isVictory
    ? hasStoryArc
      ? state.storyArc!.resolutionSummary
      : `You did it! ${state.player.name} crossed 1,000,000 followers and conquered the entire scene.`
    : hasStoryArc
    ? `${state.player.name} lost all standing at 0% reputation, allowing the Sovereign Council and Ministry operatives to close the net.`
    : `${state.player.handle} hit 0% reputation. Sponsors pulled out and the timeline moved on.`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg bg-[#12151E] border border-white/15 rounded-2xl p-6 space-y-5">
        <div>
          <span
            className={`text-xs font-semibold ${
              isVictory ? 'text-[#10B981]' : 'text-[#EF4444]'
            }`}
          >
            {badgeLabel}
          </span>
          <h2 id="gameover-title" className="font-display font-extrabold text-2xl sm:text-3xl text-white mt-1 leading-tight">
            {heading}
          </h2>
          <p className="text-sm text-[#D1D5DB] mt-2 leading-relaxed">{body}</p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="bg-[#0B0D13] rounded-xl p-3 border border-white/10">
            <div className="text-[11px] text-[#9CA3AF]">Followers</div>
            <div className="font-mono-nums font-bold text-base text-white tabular-nums mt-0.5">
              {formatFollowers(state.player.followers)}
            </div>
          </div>
          <div className="bg-[#0B0D13] rounded-xl p-3 border border-white/10">
            <div className="text-[11px] text-[#9CA3AF]">Days Survived</div>
            <div className="font-mono-nums font-bold text-base text-white tabular-nums mt-0.5">
              Day {state.day}
            </div>
          </div>
          <div className="bg-[#0B0D13] rounded-xl p-3 border border-white/10">
            <div className="text-[11px] text-[#9CA3AF]">Peak Likes</div>
            <div className="font-mono-nums font-bold text-base text-white tabular-nums mt-0.5">
              {formatFollowers(state.peakPostLikes)}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex-1 min-h-[46px] rounded-xl bg-[#FF3B5C] hover:bg-[#E12D4B] text-white font-display font-bold text-sm transition-colors cursor-pointer"
          >
            Play Again
          </button>
          {isVictory && onContinueEndless && (
            <button
              type="button"
              onClick={onContinueEndless}
              className="flex-1 min-h-[46px] rounded-xl bg-[#1B202E] hover:bg-[#252C3F] border border-white/10 text-white font-medium text-sm transition-colors cursor-pointer"
            >
              Keep Playing Endless
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface ToastBannerProps {
  message: string;
  tone: 'info' | 'error';
  onDismiss: () => void;
}

export function ToastBanner({ message, tone, onDismiss }: ToastBannerProps) {
  return (
    <div
      role="status"
      className={`fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-40 max-w-md rounded-xl border px-4 py-3 flex items-start gap-3 shadow-lg ${
        tone === 'error'
          ? 'bg-[#1F1216] border-[#EF4444]/50 text-[#FCA5A5]'
          : 'bg-[#151A26] border-white/15 text-[#F3F4F6]'
      }`}
    >
      <p className="text-sm leading-snug flex-1">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="text-current opacity-70 hover:opacity-100 p-0.5 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
