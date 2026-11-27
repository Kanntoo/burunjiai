import { useState } from 'react';
import { Send } from 'lucide-react';
import { GameState } from '../game/types';
import {
  formatSignedScore,
  getRelationshipProgress,
  getRelationshipStage,
} from '../game/rules';
import { Avatar } from './Avatar';

interface DMsViewProps {
  state: GameState;
  selectedNpcId: string;
  isSendingDm: boolean;
  onSelectNpc: (npcId: string) => void;
  onSendDm: (npcId: string, text: string) => Promise<void>;
  onOpenProfile?: (characterId: string) => void;
}

const QUICK_PROMPTS = [
  'Hey, what are you up to right now?',
  'We need to talk about what happened earlier.',
  'Saw your last post—bold move.',
];

export function DMsView({
  state,
  selectedNpcId,
  isSendingDm,
  onSelectNpc,
  onSendDm,
  onOpenProfile,
}: DMsViewProps) {
  const [draft, setDraft] = useState('');
  const activeNpc = state.npcs.find((n) => n.id === selectedNpcId) || state.npcs[0];
  const thread = state.threads[activeNpc.id] || { npcId: activeNpc.id, unread: false, messages: [] };
  const rel = getRelationshipProgress(activeNpc.relationship);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const txt = draft.trim();
    if (!txt || isSendingDm) return;
    setDraft('');
    await onSendDm(activeNpc.id, txt);
  };

  return (
    <div className="bg-[#12151E] border border-white/10 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[560px]">
      {/* NPC Contacts List */}
      <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-white/10 divide-y divide-white/10">
        <div className="px-4 py-3.5">
          <h2 className="font-display font-bold text-base text-white">Direct Messages</h2>
          <p className="text-xs text-[#9CA3AF]">Secret deals, romance &amp; drama</p>
        </div>
        {state.npcs.map((npc) => {
          const t = state.threads[npc.id];
          const lastMsg = t?.messages[t.messages.length - 1];
          const isSelected = npc.id === activeNpc.id;
          return (
            <button
              key={npc.id}
              type="button"
              onClick={() => onSelectNpc(npc.id)}
              className={`w-full text-left px-4 py-3 flex items-center gap-3 transition-colors cursor-pointer ${
                isSelected ? 'bg-[#1A1E2B]' : 'hover:bg-white/5'
              }`}
            >
              <Avatar
                src={npc.avatarUrl}
                name={npc.name}
                monogram={npc.monogram}
                accentColor={npc.accentColor}
                size="sm"
                verified={npc.verified}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-white truncate">{npc.name}</span>
                  {t?.unread && (
                    <span className="w-2 h-2 rounded-full bg-[#FF3B5C] shrink-0" aria-label="Unread message" />
                  )}
                </div>
                <div className="text-xs text-[#9CA3AF] truncate">
                  {lastMsg
                    ? lastMsg.text
                    : `${npc.relationshipRole !== 'Neutral' ? `${npc.relationshipRole} · ` : ''}${getRelationshipStage(npc.relationship)}`}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Chat Thread */}
      <div className="md:col-span-8 flex flex-col justify-between bg-[#0E1119]">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 bg-[#12151E]">
          <div
            onClick={() => onOpenProfile?.(activeNpc.id)}
            className="flex items-center gap-3 min-w-0 cursor-pointer group"
          >
            <Avatar
              src={activeNpc.avatarUrl}
              name={activeNpc.name}
              monogram={activeNpc.monogram}
              accentColor={activeNpc.accentColor}
              size="md"
              verified={activeNpc.verified}
            />
            <div className="min-w-0">
              <div className="font-display font-bold text-sm text-white truncate group-hover:text-[#FF3B5C] transition-colors">
                {activeNpc.name}
                {activeNpc.relationshipRole && activeNpc.relationshipRole !== 'Neutral' && (
                  <span className="text-xs font-semibold text-[#FF3B5C] ml-2">
                    · {activeNpc.relationshipRole}
                  </span>
                )}
              </div>
              <div className="text-xs text-[#9CA3AF] truncate">
                {activeNpc.handle} · Mood: {activeNpc.mood}
              </div>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-xs font-semibold text-white">{rel.stage}</div>
            <div className="text-[11px] font-mono-nums text-[#9CA3AF] tabular-nums">
              {formatSignedScore(activeNpc.relationship)}
              {rel.nextThreshold !== null && rel.nextLabel
                ? ` · Next: ${rel.nextLabel} (${formatSignedScore(rel.nextThreshold)})`
                : ' · Max level'}
            </div>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[380px]">
          {thread.messages.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm text-[#9CA3AF]">
                No messages with {activeNpc.name} yet.
              </p>
              <p className="text-xs text-[#6B7280]">{activeNpc.bio}</p>
            </div>
          ) : (
            thread.messages.map((msg) => {
              const isPlayer = msg.sender === 'player';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isPlayer ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      isPlayer
                        ? 'bg-[#FF3B5C] text-white'
                        : 'bg-[#181C28] border border-white/10 text-[#F3F4F6]'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="text-[11px] text-[#6B7280] mt-1 px-1">
                    Day {msg.day} · {msg.timeLabel}
                  </span>
                </div>
              );
            })
          )}
          {isSendingDm && (
            <div className="flex items-start">
              <div className="bg-[#181C28] border border-white/10 rounded-2xl px-4 py-2.5 text-xs text-[#9CA3AF]">
                {activeNpc.name} is typing...
              </div>
            </div>
          )}
        </div>

        {/* Input & Quick Prompts */}
        <div className="p-4 border-t border-white/10 bg-[#12151E] space-y-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => setDraft(qp)}
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-[#D1D5DB] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                {qp}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <label htmlFor="dm-input" className="sr-only">
              Message {activeNpc.name}
            </label>
            <input
              id="dm-input"
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Message ${activeNpc.name}...`}
              className="flex-1 bg-[#0B0D13] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#FF3B5C]"
            />
            <button
              type="submit"
              disabled={!draft.trim() || isSendingDm}
              aria-label="Send direct message"
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FF3B5C] hover:bg-[#E12D4B] disabled:opacity-45 text-white text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
