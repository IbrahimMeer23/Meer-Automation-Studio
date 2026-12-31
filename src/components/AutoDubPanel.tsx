import { useState, type FormEvent } from 'react';
import { Loader2, Upload, Languages } from 'lucide-react';
import { RenderDeliveryCard } from './RenderDeliveryCard';
import type { ProductionJob } from '../types';

interface AutoDubPanelProps {
  activeJob: ProductionJob | null;
  onJobStarted: (job: ProductionJob) => void;
  onResetJob: () => void;
}

export function AutoDubPanel({ activeJob, onJobStarted, onResetJob }: AutoDubPanelProps) {
  const [title, setTitle] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file && !videoUrl.trim()) {
      setError('Upload a video clip or provide a direct MP4/WebM URL.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const fd = new FormData();
      if (file) fd.append('video', file);
      if (videoUrl.trim()) fd.append('videoUrl', videoUrl.trim());
      if (title.trim()) fd.append('title', title.trim());

      const res = await fetch('/api/auto-dub', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start Auto-Dub.');
      onJobStarted(data.job as ProductionJob);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auto-Dub error.');
    } finally {
      setSubmitting(false);
    }
  };

  if (activeJob && activeJob.mode === 'autodub') {
    return <RenderDeliveryCard job={activeJob} onReset={onResetJob} />;
  }

  return (
    <section className="rounded-xl border border-slate-800 bg-[#111722] p-6 space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-white">Auto-Dub Override Mode</h2>
        <p className="mt-1.5 text-sm text-slate-400">
          Preserves 100% of original video visuals, mutes original audio to 0%, and dubs faithfully into Pakistani Roman Urdu with BorderStyle=1 captions and zero extra intros or CTAs.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-900/70 bg-red-950/30 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-xs font-medium text-slate-300">
            Clip Title (Optional)
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Documentary Clip — Roman Urdu Dub"
            className="mt-2 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-red-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-300">
              Upload Video Clip (MP4 / WebM / MOV)
            </label>
            <label className="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-700 bg-[#0B0F17] px-4 py-6 text-center hover:border-slate-500 transition-colors">
              <Upload className="h-5 w-5 text-slate-400" />
              <span className="mt-2 text-xs font-medium text-slate-200">
                {file ? file.name : 'Choose video file from device'}
              </span>
              <span className="mt-1 text-[11px] text-slate-500">
                Up to 250 MB · Original frames kept untouched
              </span>
              <input
                type="file"
                accept="video/*"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="hidden"
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">
              Or Direct Video URL (MP4 / WebM)
            </label>
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://example.com/clip.mp4"
              className="mt-2 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-red-500 focus:outline-none"
            />
            <p className="mt-2 text-xs text-slate-500">
              100% original video · 0% original audio · Faithful Pakistani Roman Urdu translation only.
            </p>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60 transition-colors"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Starting Auto-Dub Pipeline...</span>
              </>
            ) : (
              <>
                <Languages className="h-4 w-4" />
                <span>Dub & Render Roman Urdu MP4</span>
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
