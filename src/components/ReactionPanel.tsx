import { useState, type FormEvent } from 'react';
import { ExternalLink, Loader2, Search, Upload, Video } from 'lucide-react';
import { RenderDeliveryCard } from './RenderDeliveryCard';
import type { ProductionJob, ReactionResearchResult } from '../types';

interface ReactionPanelProps {
  activeJob: ProductionJob | null;
  onJobStarted: (job: ProductionJob) => void;
  onResetJob: () => void;
}

export function ReactionPanel({ activeJob, onJobStarted, onResetJob }: ReactionPanelProps) {
  const [topicOrUrl, setTopicOrUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [research, setResearch] = useState<ReactionResearchResult | null>(null);
  const [researching, setResearching] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [directVideoUrl, setDirectVideoUrl] = useState('');
  const [producing, setProducing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleResearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!topicOrUrl.trim()) {
      setError('Enter the drama name, viral topic, or video link to research first.');
      return;
    }
    setError(null);
    setResearching(true);
    try {
      const res = await fetch('/api/reaction/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topicOrUrl: topicOrUrl.trim(), notes: notes.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Research failed.');
      setResearch(data.research as ReactionResearchResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Research failed.');
    } finally {
      setResearching(false);
    }
  };

  const handleProduce = async () => {
    if (!file && !directVideoUrl.trim()) {
      setError('Upload the reaction video clip or paste a direct MP4/WebM link.');
      return;
    }
    setError(null);
    setProducing(true);
    try {
      const fd = new FormData();
      if (file) fd.append('video', file);
      if (directVideoUrl.trim()) fd.append('videoUrl', directVideoUrl.trim());
      fd.append('topicOrUrl', topicOrUrl.trim());
      if (research) fd.append('research', JSON.stringify(research));

      const res = await fetch('/api/reaction/produce', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start reaction production.');
      onJobStarted(data.job as ProductionJob);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reaction production failed.');
    } finally {
      setProducing(false);
    }
  };

  if (activeJob && activeJob.mode === 'reaction') {
    return <RenderDeliveryCard job={activeJob} onReset={onResetJob} />;
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-800 bg-[#111722] p-6 space-y-5">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:items-center">
          <div className="lg:col-span-2">
            <h2 className="text-2xl font-semibold text-white">
              Pro Research & Reaction Mode
            </h2>
            <p className="mt-1.5 text-sm text-slate-400">
              Deep story & public comment research first, spoiler-free human intro, luxury RGB YouTube studio with lip-sync host seated behind desk & mic, 75-85% uninterrupted playback, corner logo blur, and 1-by-1 animated comment cards.
            </p>
          </div>
          <div className="overflow-hidden rounded-lg border border-slate-800">
            <img
              src="/src/assets/images/studio_rgb_backdrop_1794999510566.jpg"
              alt="Luxury RGB YouTube Studio Setup"
              referrerPolicy="no-referrer"
              className="aspect-video w-full object-cover"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-900/70 bg-red-950/30 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleResearch} className="space-y-4 border-t border-slate-800 pt-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Drama / Viral Video Title or Link
              </label>
              <input
                type="text"
                value={topicOrUrl}
                onChange={(e) => setTopicOrUrl(e.target.value)}
                placeholder="e.g., Kabhi Main Kabhi Tum Episode 18 or viral clip link"
                className="mt-2 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-red-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Extra Focus Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Focus on Mustafa & Sharjeena twist + public comments"
                className="mt-2 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-red-500 focus:outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={researching}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-60 transition-colors"
          >
            {researching ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Researching Story & Public Comments...</span>
              </>
            ) : (
              <>
                <Search className="h-3.5 w-3.5" />
                <span>01. Research Story & Top Comments</span>
              </>
            )}
          </button>
        </form>
      </section>

      {research && (
        <section className="rounded-xl border border-slate-800 bg-[#111722] p-6 space-y-5">
          <div>
            <h3 className="text-lg font-semibold text-white">{research.topicTitle}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{research.storySummary}</p>
            {research.keyCharacters.length > 0 && (
              <p className="mt-2 text-xs text-slate-400">
                Key Figures: {research.keyCharacters.join(' · ')}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {research.audienceComments.map((c, idx) => (
              <div key={idx} className="rounded-lg border border-slate-800 bg-[#0B0F17] p-4">
                <div className="text-xs font-semibold text-white">
                  {c.author} <span className="font-normal text-slate-400">{c.handle} · {c.likes}</span>
                </div>
                <p className="mt-2 text-xs text-slate-300 leading-relaxed">"{c.commentText}"</p>
                <p className="mt-2 text-xs text-amber-400">Host Reply: {c.hostReaction}</p>
              </div>
            ))}
          </div>

          {research.sources.length > 0 && (
            <div className="flex flex-wrap gap-4 border-t border-slate-800 pt-3 text-xs text-slate-400">
              {research.sources.map((s, idx) => (
                <a
                  key={idx}
                  href={s.uri}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-white transition-colors"
                >
                  <ExternalLink className="h-3 w-3" />
                  <span className="truncate max-w-[200px]">{s.title}</span>
                </a>
              ))}
            </div>
          )}
        </section>
      )}

      {/* STEP 2: UPLOAD CLIP & PRODUCE */}
      <section className="rounded-xl border border-slate-800 bg-[#111722] p-6 space-y-5">
        <h3 className="text-lg font-semibold text-white">02. Attach Source Clip & Render Studio Reaction</h3>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-700 bg-[#0B0F17] px-4 py-6 text-center hover:border-slate-500 transition-colors">
            <Upload className="h-5 w-5 text-slate-400" />
            <span className="mt-2 text-xs font-medium text-slate-200">
              {file ? file.name : 'Upload Clip (MP4 / WebM / MOV)'}
            </span>
            <input
              type="file"
              accept="video/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="hidden"
            />
          </label>
          <div>
            <label className="block text-xs font-medium text-slate-300">
              Or Direct Video Clip URL (MP4 / WebM)
            </label>
            <input
              type="url"
              value={directVideoUrl}
              onChange={(e) => setDirectVideoUrl(e.target.value)}
              placeholder="https://example.com/viral-clip.mp4"
              className="mt-2 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-red-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={producing}
            onClick={handleProduce}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-6 py-3 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60 transition-colors"
          >
            {producing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Starting Reaction Studio Render...</span>
              </>
            ) : (
              <>
                <Video className="h-4 w-4" />
                <span>Produce Pro Reaction Video</span>
              </>
            )}
          </button>
        </div>
      </section>
    </div>
  );
}
