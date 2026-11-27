import { useState } from 'react';
import { AlertTriangle, CalendarClock, Plus, Users, X, Zap } from 'lucide-react';
import { ActivityOption, GameState } from '../game/types';
import { Avatar } from './Avatar';

interface ActivitiesViewProps {
  state: GameState;
  runningActivityId: string | null;
  onRunActivity: (activity: ActivityOption) => Promise<void>;
  onCreateCustomActivity: (
    draft: {
      title: string;
      description: string;
      scheduledTime: string;
      attendeeIds: string[];
      category: ActivityOption['category'];
    },
    runImmediately: boolean
  ) => Promise<void>;
}

const TIME_PRESETS = [
  'Now · Spontaneous',
  'Tonight · 9:30 PM',
  'Midnight · After Hours',
  'Tomorrow · Morning',
];

export function ActivitiesView({
  state,
  runningActivityId,
  onRunActivity,
  onCreateCustomActivity,
}: ActivitiesViewProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [scheduledTime, setScheduledTime] = useState('Tonight · 9:30 PM');
  const [description, setDescription] = useState('');
  const [attendeeIds, setAttendeeIds] = useState<string[]>(() =>
    state.npcs[0] ? [state.npcs[0].id] : []
  );
  const [category, setCategory] = useState<ActivityOption['category']>('vztahy');

  const toggleAttendee = (npcId: string) => {
    setAttendeeIds((prev) =>
      prev.includes(npcId) ? prev.filter((id) => id !== npcId) : [...prev, npcId]
    );
  };

  const handleSubmitCustom = async (runImmediately: boolean) => {
    if (!title.trim()) return;
    await onCreateCustomActivity(
      {
        title: title.trim(),
        description:
          description.trim() ||
          `A custom meetup scheduled for ${scheduledTime.trim() || 'tonight'}.`,
        scheduledTime: scheduledTime.trim() || 'Tonight · 9:30 PM',
        attendeeIds,
        category,
      },
      runImmediately
    );
    setTitle('');
    setDescription('');
    setComposerOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="bg-[#12151E] border border-white/10 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-lg text-white">World Actions &amp; Custom Events</h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Trigger universe actions or organize your own custom activity with chosen guests and time—all free.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setComposerOpen((prev) => !prev)}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FF3B5C] hover:bg-[#E12D4B] text-white text-sm font-display font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {composerOpen ? <X className="w-4 h-4" aria-hidden="true" /> : <Plus className="w-4 h-4" aria-hidden="true" />}
          <span>{composerOpen ? 'Close Creator' : 'Create Activity'}</span>
        </button>
      </div>

      {/* Custom Player Activity Creator */}
      {composerOpen && (
        <div className="bg-[#12151E] border border-[#FF3B5C]/40 rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="font-display font-bold text-base text-white">
              Plan Custom Activity / Event
            </h3>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              Choose who is invited, set the time, and describe what happens.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#9CA3AF]">Activity Title</span>
              <input
                type="text"
                maxLength={60}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Secret Midnight Rooftop Hangout"
                className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FF3B5C]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#9CA3AF]">Time of Activity</span>
              <input
                type="text"
                maxLength={40}
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                placeholder="e.g. Tonight · 10:30 PM"
                className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FF3B5C]"
              />
            </label>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {TIME_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setScheduledTime(preset)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                  scheduledTime === preset
                    ? 'bg-[#1D2231] text-white border border-white/25'
                    : 'bg-[#0B0D13] text-[#9CA3AF] hover:text-white border border-white/10'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#9CA3AF]">
              Who Will Attend ({attendeeIds.length} selected)
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              {state.npcs.map((npc) => {
                const selected = attendeeIds.includes(npc.id);
                return (
                  <button
                    key={npc.id}
                    type="button"
                    onClick={() => toggleAttendee(npc.id)}
                    aria-pressed={selected}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#FF3B5C]/15 border-[#FF3B5C] text-white'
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
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
            <label className="sm:col-span-2 block space-y-1">
              <span className="text-xs font-medium text-[#9CA3AF]">Activity Description</span>
              <textarea
                rows={2}
                maxLength={220}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what you're planning, the vibe, or what drama/bonding happens..."
                className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FF3B5C] resize-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#9CA3AF]">Vibe / Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ActivityOption['category'])}
                className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF3B5C]"
              >
                <option value="vztahy">Hangout &amp; Bonding</option>
                <option value="tvorba">Creative &amp; Drop</option>
                <option value="media">Media &amp; Spotlight</option>
                <option value="drama">Confrontation &amp; Drama</option>
              </select>
            </label>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-white/10">
            <button
              type="button"
              disabled={!title.trim() || Boolean(runningActivityId)}
              onClick={() => handleSubmitCustom(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B202E] hover:bg-[#252C3F] disabled:opacity-45 text-white text-sm font-medium cursor-pointer"
            >
              Save to List
            </button>
            <button
              type="button"
              disabled={!title.trim() || Boolean(runningActivityId)}
              onClick={() => handleSubmitCustom(true)}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#FF3B5C] hover:bg-[#E12D4B] disabled:opacity-45 text-white text-sm font-display font-bold cursor-pointer"
            >
              Create &amp; Trigger Now
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {state.activities.map((act) => {
          const isRunning = runningActivityId === act.id;
          const isHighRisk = act.riskLabel === 'High risk';
          const attendees = (act.attendeeIds || [])
            .map((id) => state.npcs.find((n) => n.id === id))
            .filter((n): n is NonNullable<typeof n> => Boolean(n));

          return (
            <div
              key={act.id}
              className="bg-[#12151E] border border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display font-bold text-base text-white">{act.title}</h3>
                  <span className="text-xs font-semibold text-[#10B981] shrink-0">
                    Free
                  </span>
                </div>

                {(act.scheduledTime || attendees.length > 0) && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#E5E7EB]">
                    {act.scheduledTime && (
                      <span className="inline-flex items-center gap-1 text-[#F59E0B]">
                        <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{act.scheduledTime}</span>
                      </span>
                    )}
                    {attendees.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-[#D1D5DB]">
                        <Users className="w-3.5 h-3.5 text-[#FF3B5C]" aria-hidden="true" />
                        <span>With {attendees.map((a) => a.name.split(' ')[0]).join(', ')}</span>
                      </span>
                    )}
                  </div>
                )}

                <p className="text-sm text-[#D1D5DB] leading-relaxed">{act.description}</p>
                <div className="text-xs text-[#9CA3AF] flex items-center gap-2 flex-wrap pt-1">
                  <span className={isHighRisk ? 'text-[#F59E0B] font-medium inline-flex items-center gap-1' : ''}>
                    {isHighRisk && <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />}
                    {act.riskLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{act.potentialLabel}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={Boolean(runningActivityId)}
                onClick={() => onRunActivity(act)}
                className="min-h-[44px] w-full px-4 py-2.5 rounded-xl bg-[#FF3B5C] hover:bg-[#E12D4B] disabled:bg-[#1C202E] disabled:text-[#6B7280] text-white text-sm font-display font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Zap className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isRunning ? 'Event in progress...' : 'Trigger Action'}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
