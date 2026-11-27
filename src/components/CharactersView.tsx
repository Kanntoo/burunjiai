import { useState } from 'react';
import { ExternalLink, MessageCircle, Pencil, UserPlus } from 'lucide-react';
import { GameState, NPCCharacter } from '../game/types';
import {
  formatFollowers,
  formatSignedScore,
  getRelationshipProgress,
} from '../game/rules';
import { Avatar } from './Avatar';
import { CharacterDraft, CharacterModal } from './CharacterModal';

interface CharactersViewProps {
  state: GameState;
  onMessageNpc: (npcId: string) => void;
  onUpdateNpc: (npcId: string, draft: CharacterDraft) => void;
  onAddNpc: (draft: CharacterDraft) => void;
  onRemoveNpc: (npcId: string) => void;
  onOpenProfile: (characterId: string) => void;
}

const THRESHOLD_TICKS = [-60, -20, 20, 55, 85];

export function CharactersView({
  state,
  onMessageNpc,
  onUpdateNpc,
  onAddNpc,
  onRemoveNpc,
  onOpenProfile,
}: CharactersViewProps) {
  const [editingNpc, setEditingNpc] = useState<NPCCharacter | null>(null);
  const [creatingNpc, setCreatingNpc] = useState(false);

  return (
    <div className="space-y-4">
      <div className="bg-[#12151E] border border-white/10 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-lg text-white">Cast, Roles &amp; Relationships</h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Customize personalities, assign special roles (Enemies, Friends, Lovers), and track level thresholds.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreatingNpc(true)}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FF3B5C] hover:bg-[#E12D4B] text-white text-sm font-display font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" aria-hidden="true" />
          <span>New Character</span>
        </button>
      </div>

      {/* Relationship Scale Reference */}
      <div className="bg-[#12151E] border border-white/10 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9CA3AF]">
        <span className="font-semibold text-[#E5E7EB]">Relationship Level Thresholds:</span>
        <span className="font-mono-nums tabular-nums">
          -100 Arch-Nemesis · -59 Rival · -19 Acquaintance · +20 Ally · +55 Bestie · +85 Crush / Partner
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {state.npcs.map((npc) => {
          const pct = Math.round(((npc.relationship + 100) / 200) * 100);
          const rel = getRelationshipProgress(npc.relationship);
          const barColor =
            npc.relationship >= 20
              ? 'bg-[#10B981]'
              : npc.relationship <= -20
              ? 'bg-[#EF4444]'
              : 'bg-[#F59E0B]';

          return (
            <div
              key={npc.id}
              className="bg-[#12151E] border border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div
                    onClick={() => onOpenProfile(npc.id)}
                    className="flex items-center gap-3 min-w-0 cursor-pointer group"
                  >
                    <Avatar
                      src={npc.avatarUrl}
                      name={npc.name}
                      monogram={npc.monogram}
                      accentColor={npc.accentColor}
                      size="lg"
                      verified={npc.verified}
                    />
                    <div className="min-w-0">
                      <div className="font-display font-bold text-base text-white truncate group-hover:text-[#FF3B5C] transition-colors">
                        {npc.name}
                      </div>
                      <div className="text-xs text-[#9CA3AF] truncate">
                        {npc.handle} · {formatFollowers(npc.followers)} followers
                      </div>
                      <div className="text-xs text-[#D1D5DB] mt-0.5">
                        {npc.role} · Mood: {npc.mood}
                      </div>
                      {npc.relationshipRole && npc.relationshipRole !== 'Neutral' && (
                        <div className="text-xs font-semibold text-[#FF3B5C] mt-0.5">
                          Dynamic with you: {npc.relationshipRole}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <p className="text-sm text-[#D1D5DB] leading-relaxed">{npc.bio}</p>

                <div className="bg-[#0B0D13] border border-white/10 rounded-xl px-3.5 py-2.5 space-y-2">
                  <div>
                    <div className="text-[11px] font-medium text-[#9CA3AF]">Personality</div>
                    <p className="text-xs text-[#E5E7EB] mt-0.5 leading-relaxed">{npc.personality}</p>
                  </div>
                  {npc.aestheticVibe && (
                    <div className="pt-2 border-t border-white/10 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-[#F59E0B]">Pinterest Aesthetic</div>
                        <p className="text-[11px] text-[#D1D5DB] mt-0.5 leading-snug">
                          {npc.aestheticVibe}
                        </p>
                      </div>
                      <a
                        href={`https://www.pinterest.com/search/pins/?q=${encodeURIComponent(npc.name)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Search ${npc.name} on Pinterest`}
                        className="px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 text-[11px] text-[#E5E7EB] inline-flex items-center gap-1 shrink-0"
                      >
                        <span>Pins</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-[#E5E7EB] font-medium">Status: {rel.stage}</span>
                    <span className="font-mono-nums text-white font-semibold tabular-nums">
                      {formatSignedScore(npc.relationship)} / +100
                    </span>
                  </div>
                  <div className="relative h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div className={`h-full ${barColor} transition-all`} style={{ width: `${pct}%` }} />
                    {THRESHOLD_TICKS.map((tick) => {
                      const leftPct = ((tick + 100) / 200) * 100;
                      return (
                        <span
                          key={tick}
                          aria-hidden="true"
                          style={{ left: `${leftPct}%` }}
                          className="absolute top-0 bottom-0 w-px bg-[#0B0D13]/90"
                        />
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[#9CA3AF] font-mono-nums tabular-nums">
                    <span className="whitespace-nowrap">
                      {rel.nextThreshold !== null && rel.nextLabel
                        ? `Next: ${rel.nextLabel} (${formatSignedScore(rel.nextThreshold)})`
                        : 'Max relationship level'}
                    </span>
                    <span className="whitespace-nowrap">
                      {rel.pointsToNext !== null
                        ? `${rel.pointsToNext} ${rel.pointsToNext === 1 ? 'pt' : 'pts'} to go`
                        : `Floor ${formatSignedScore(rel.currentMin)}`}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onMessageNpc(npc.id)}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#1B202E] hover:bg-[#252C3F] border border-white/10 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 text-[#FF3B5C]" aria-hidden="true" />
                  <span>Message</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingNpc(npc)}
                  aria-label={`Edit ${npc.name}`}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#0B0D13] hover:bg-[#171B26] border border-white/10 text-[#E5E7EB] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 text-[#9CA3AF]" aria-hidden="true" />
                  <span>Edit Character</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {(editingNpc || creatingNpc) && (
        <CharacterModal
          mode={editingNpc ? 'edit' : 'create'}
          initialCharacter={editingNpc || undefined}
          scenarioTitle={state.scenarioTitle}
          existingNames={state.npcs.map((n) => n.name)}
          canDelete={state.npcs.length > 1}
          onSave={(draft) => {
            if (editingNpc) {
              onUpdateNpc(editingNpc.id, draft);
              setEditingNpc(null);
            } else {
              onAddNpc(draft);
              setCreatingNpc(false);
            }
          }}
          onDelete={
            editingNpc
              ? () => {
                  onRemoveNpc(editingNpc.id);
                  setEditingNpc(null);
                }
              : undefined
          }
          onClose={() => {
            setEditingNpc(null);
            setCreatingNpc(false);
          }}
        />
      )}
    </div>
  );
}
