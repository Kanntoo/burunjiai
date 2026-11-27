import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Plus,
  Send,
  X,
} from 'lucide-react';
import { GameState, StoryItem } from '../game/types';
import { STORY_SCENES } from '../game/scenarios';
import { makeMonogram } from '../game/rules';
import { resizeImageFileToDataUrl } from '../utils/imageUpload';
import { Avatar } from './Avatar';

interface StoriesBarProps {
  state: GameState;
  onAddPlayerStory: (input: {
    caption: string;
    imageUrl: string | null;
    bgGradient?: string;
  }) => void;
  onViewStory: (storyId: string) => void;
  onReplyToStory: (npcId: string, storyCaption: string, replyText: string) => Promise<void>;
  onOpenProfile: (characterId: string) => void;
}

const SCENE_PRESETS: Array<{ label: string; url: string | null }> = [
  { label: 'Backstage', url: STORY_SCENES.backstage },
  { label: 'Studio', url: STORY_SCENES.studio },
  { label: 'Magic Hall', url: STORY_SCENES.magic },
  { label: 'Forest Night', url: STORY_SCENES.forest },
  { label: 'Text Card', url: null },
];

export function StoriesBar({
  state,
  onAddPlayerStory,
  onViewStory,
  onReplyToStory,
  onOpenProfile,
}: StoriesBarProps) {
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);

  const [caption, setCaption] = useState('');
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(STORY_SCENES.backstage);
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [storyReply, setStoryReply] = useState('');
  const [isReplying, setIsReplying] = useState(false);

  const stories = state.stories;
  const activeStory: StoryItem | null =
    viewerIndex !== null && stories[viewerIndex] ? stories[viewerIndex] : null;

  const openStoryAt = (idx: number) => {
    const st = stories[idx];
    if (!st) return;
    setViewerIndex(idx);
    setStoryReply('');
    if (!st.viewed) {
      onViewStory(st.id);
    }
  };

  const goNext = () => {
    if (viewerIndex === null) return;
    if (viewerIndex + 1 < stories.length) {
      openStoryAt(viewerIndex + 1);
    } else {
      setViewerIndex(null);
    }
  };

  const goPrev = () => {
    if (viewerIndex === null) return;
    if (viewerIndex > 0) {
      openStoryAt(viewerIndex - 1);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 900);
      setSelectedImageUrl(dataUrl);
      setCustomUrlInput('');
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'Failed to load image.');
    }
  };

  const handlePublishStory = (e: React.FormEvent) => {
    e.preventDefault();
    const finalImg = customUrlInput.trim() || selectedImageUrl;
    if (!caption.trim() && !finalImg) return;
    onAddPlayerStory({
      caption: caption.trim() || 'Live on the timeline',
      imageUrl: finalImg,
      bgGradient: finalImg ? undefined : 'linear-gradient(135deg, #271222 0%, #111625 100%)',
    });
    setCaption('');
    setCustomUrlInput('');
    setUploadError(null);
    setComposerOpen(false);
  };

  const handleSendStoryReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStory || activeStory.authorId === 'player') return;
    const txt = storyReply.trim();
    if (!txt || isReplying) return;
    setIsReplying(true);
    try {
      await onReplyToStory(activeStory.authorId, activeStory.caption, txt);
      setStoryReply('');
      setViewerIndex(null);
    } finally {
      setIsReplying(false);
    }
  };

  return (
    <>
      {/* Horizontal Instagram-style Stories Strip */}
      <section
        aria-label="Stories"
        className="bg-[#12151E] border border-white/10 rounded-2xl px-4 py-3.5"
      >
        <div className="flex items-center gap-4 overflow-x-auto pb-1">
          {/* Player + Your Story Trigger */}
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="flex flex-col items-center gap-1.5 shrink-0 group cursor-pointer"
          >
            <div className="relative p-[2.5px] rounded-full border-2 border-dashed border-white/30 group-hover:border-[#FF3B5C] transition-colors">
              <Avatar
                src={state.player.avatarUrl}
                name={state.player.name}
                monogram={makeMonogram(state.player.name)}
                size="md"
              />
              <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#FF3B5C] border-2 border-[#12151E] flex items-center justify-center text-white">
                <Plus className="w-3 h-3" aria-hidden="true" />
              </span>
            </div>
            <span className="text-[11px] font-medium text-[#D1D5DB] group-hover:text-white max-w-[68px] truncate">
              Your Story
            </span>
          </button>

          {/* Active Stories */}
          {stories.map((st, idx) => (
            <button
              key={st.id}
              type="button"
              onClick={() => openStoryAt(idx)}
              aria-label={`View story by ${st.authorName}`}
              className="flex flex-col items-center gap-1.5 shrink-0 group cursor-pointer"
            >
              <div
                className={`p-[2.5px] rounded-full transition-transform group-hover:scale-105 ${
                  st.viewed
                    ? 'bg-white/20'
                    : 'bg-gradient-to-tr from-[#FF3B5C] via-[#F59E0B] to-[#EC4899]'
                }`}
              >
                <div className="p-[2px] rounded-full bg-[#12151E]">
                  <Avatar
                    src={st.authorAvatarUrl}
                    name={st.authorName}
                    monogram={st.authorMonogram}
                    accentColor={st.authorAccent}
                    size="md"
                  />
                </div>
              </div>
              <span className="text-[11px] font-medium text-[#E5E7EB] max-w-[70px] truncate">
                {st.authorId === 'player' ? 'You' : st.authorName.split(' ')[0]}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Story Viewer Modal */}
      {activeStory && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Story by ${activeStory.authorName}`}
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
        >
          <div className="relative w-full max-w-md h-[82vh] max-h-[720px] rounded-2xl overflow-hidden bg-[#0E1119] border border-white/15 flex flex-col justify-between shadow-2xl">
            {/* Background Media */}
            {activeStory.imageUrl ? (
              <img
                src={activeStory.imageUrl}
                alt={activeStory.caption}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div
                style={{
                  background:
                    activeStory.bgGradient ||
                    'linear-gradient(135deg, #271222 0%, #111625 100%)',
                }}
                className="absolute inset-0"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/15 to-black/85 pointer-events-none" />

            {/* Top Progress + Author */}
            <div className="relative z-10 p-4 space-y-3">
              <div className="flex items-center gap-1.5">
                {stories.map((st, idx) => (
                  <div
                    key={st.id}
                    className="h-1 flex-1 rounded-full bg-white/25 overflow-hidden"
                  >
                    <div
                      className={`h-full transition-all ${
                        idx <= (viewerIndex ?? 0) ? 'bg-white w-full' : 'w-0'
                      }`}
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3">
                <div
                  onClick={() => {
                    onOpenProfile(activeStory.authorId);
                    setViewerIndex(null);
                  }}
                  className="flex items-center gap-2.5 min-w-0 cursor-pointer group"
                >
                  <Avatar
                    src={activeStory.authorAvatarUrl}
                    name={activeStory.authorName}
                    monogram={activeStory.authorMonogram}
                    accentColor={activeStory.authorAccent}
                    size="sm"
                    verified={activeStory.verified}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate group-hover:text-[#FF3B5C] transition-colors">
                      {activeStory.authorName}
                    </div>
                    <div className="text-[11px] text-white/75 truncate">
                      {activeStory.authorHandle} · {activeStory.timestampLabel}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewerIndex(null)}
                  aria-label="Close story viewer"
                  className="w-8 h-8 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Prev / Next Navigation Controls */}
            <div className="relative z-10 flex items-center justify-between px-3 pointer-events-none">
              <button
                type="button"
                onClick={goPrev}
                disabled={viewerIndex === 0}
                aria-label="Previous story"
                className="pointer-events-auto w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center disabled:opacity-20 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next story"
                className="pointer-events-auto w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Caption + Quick DM Reply */}
            <div className="relative z-10 p-4 space-y-3">
              <p className="text-base font-medium text-white leading-snug drop-shadow">
                {activeStory.caption}
              </p>

              {activeStory.authorId !== 'player' && (
                <form onSubmit={handleSendStoryReply} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={storyReply}
                    onChange={(e) => setStoryReply(e.target.value)}
                    placeholder={`Reply to ${activeStory.authorName.split(' ')[0]}'s story...`}
                    aria-label="Reply to story"
                    className="flex-1 bg-black/60 border border-white/25 rounded-full px-4 py-2 text-sm text-white placeholder:text-white/60 focus:outline-none focus:border-[#FF3B5C]"
                  />
                  <button
                    type="submit"
                    disabled={!storyReply.trim() || isReplying}
                    aria-label="Send story reply"
                    className="w-10 h-10 rounded-full bg-[#FF3B5C] hover:bg-[#E12D4B] disabled:opacity-45 text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Share Player Story Modal */}
      {composerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="story-composer-title"
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="w-full max-w-lg bg-[#12151E] border border-white/15 rounded-2xl p-6 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 id="story-composer-title" className="font-display font-extrabold text-lg text-white">
                Share an Instagram-Style Story
              </h2>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="Close story composer"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePublishStory} className="space-y-4">
              {/* Preview */}
              <div className="relative h-48 rounded-xl overflow-hidden border border-white/10 bg-[#0B0D13] flex items-end p-4">
                {(customUrlInput.trim() || selectedImageUrl) ? (
                  <img
                    src={customUrlInput.trim() || selectedImageUrl || ''}
                    alt="Story preview"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <div
                    style={{ background: 'linear-gradient(135deg, #271222 0%, #111625 100%)' }}
                    className="absolute inset-0"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30" />
                <p className="relative z-10 text-sm font-medium text-white">
                  {caption.trim() || 'Your story caption preview...'}
                </p>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#9CA3AF]">
                  Choose Photo Scene, Upload Image, or Paste URL
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {SCENE_PRESETS.map((preset) => {
                    const active = !customUrlInput.trim() && selectedImageUrl === preset.url;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setSelectedImageUrl(preset.url);
                          setCustomUrlInput('');
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                          active
                            ? 'bg-[#FF3B5C] text-white'
                            : 'bg-[#0B0D13] border border-white/10 text-[#D1D5DB] hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                  <label className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#1E2333] hover:bg-[#2A3147] text-white inline-flex items-center gap-1.5 cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5 text-[#FF3B5C]" aria-hidden="true" />
                    <span>Upload Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>
                </div>

                <input
                  type="url"
                  value={customUrlInput}
                  onChange={(e) => setCustomUrlInput(e.target.value)}
                  placeholder="Or paste custom image URL (https://...)"
                  className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2 text-xs text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#FF3B5C]"
                />
                {uploadError && <p className="text-xs text-[#FCA5A5]">{uploadError}</p>}
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#9CA3AF]">Story Caption</span>
                <input
                  type="text"
                  maxLength={140}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Spotted backstage before midnight..."
                  className="w-full rounded-lg bg-[#0B0D13] border border-white/15 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF3B5C]"
                />
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1B202E] text-[#D1D5DB] text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 py-2 rounded-xl bg-[#FF3B5C] hover:bg-[#E12D4B] text-white font-bold text-sm cursor-pointer"
                >
                  Share Story
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
