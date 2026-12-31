import { useState, type FormEvent } from 'react';
import { Download, Film, Loader2, Sparkles, Upload } from 'lucide-react';
import { RenderDeliveryCard } from './RenderDeliveryCard';
import type { CategoryConfig, ColabStoryPlan, ProductionJob, VideoFormat } from '../types';

interface ColabStoryPanelProps {
  categories: CategoryConfig[];
  activeJob: ProductionJob | null;
  onJobStarted: (job: ProductionJob) => void;
  onResetJob: () => void;
}

export function ColabStoryPanel({
  categories,
  activeJob,
  onJobStarted,
  onResetJob,
}: ColabStoryPanelProps) {
  const [topic, setTopic] = useState('');
  const [genre, setGenre] = useState('Emotional Moral / True Kahani');
  const [categoryId, setCategoryId] = useState(2);
  const [sceneCount, setSceneCount] = useState(8);
  const [format, setFormat] = useState<VideoFormat>('16:9');
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [planData, setPlanData] = useState<{
    plan: ColabStoryPlan;
    notebookFilename: string;
    notebookJson: string;
  } | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [stitching, setStitching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (activeJob && activeJob.mode === 'colabstory') {
    return <RenderDeliveryCard job={activeJob} onReset={onResetJob} />;
  }

  const handleGeneratePlan = async (e: FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      setError('Enter a story topic in Roman Urdu or English.');
      return;
    }
    setError(null);
    setGeneratingPlan(true);
    try {
      const res = await fetch('/api/colab/story-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.trim(),
          genre,
          sceneCount,
          format,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate Colab notebook.');
      setPlanData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Notebook generation failed.');
    } finally {
      setGeneratingPlan(false);
    }
  };

  const handleDownloadNotebook = () => {
    if (!planData) return;
    const blob = new Blob([planData.notebookJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = planData.notebookFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleStitchClips = async (e: FormEvent) => {
    e.preventDefault();
    if (files.length === 0) {
      setError('Select the AI-generated scene MP4 clips downloaded from Google Colab.');
      return;
    }
    setError(null);
    setStitching(true);
    try {
      const fd = new FormData();
      files.forEach((f) => fd.append('clips', f));
      fd.append('topic', planData?.plan.videoTitle || topic.trim() || 'AI Animated Story');
      fd.append('categoryId', String(categoryId));
      fd.append('format', format);
      if (planData?.plan) {
        fd.append('planJson', JSON.stringify(planData.plan));
      }
      const res = await fetch('/api/colab/stitch', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to compile story.');
      onJobStarted(data.job as ProductionJob);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stitching error.');
    } finally {
      setStitching(false);
    }
  };

  const storyCategories = categories.filter((c) => [2, 3, 6, 5, 1].includes(c.id));

  return (
    <section className="space-y-6">
      <div className="rounded-xl border border-slate-800 bg-[#111722] p-6 space-y-6">
        <div>
          <h2 className="text-2xl font-semibold text-white">
            Google Colab AI Story Studio (Wan2.1 GPU + Urdu Narration)
          </h2>
          <p className="mt-1.5 text-sm text-slate-400">
            Generate a ready-to-run Google Colab T4 GPU notebook using open-source Wan2.1-T2V-1.3B for proper AI-animated scenes, then upload the rendered scene MP4 clips here for Pakistani Urdu voiceover, music, chapter cards, and BorderStyle=1 captions.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-900/70 bg-red-950/30 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleGeneratePlan} className="space-y-5">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Story Topic (Roman Urdu or English)
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Ek gareeb ladke ki mehnat aur raat ki purisrar haweli"
                className="mt-2 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-red-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">
                Story Genre / Style
              </label>
              <input
                type="text"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                placeholder="e.g., Horror Mystery, Emotional True Kahani, Sci-Fi"
                className="mt-2 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-red-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Narrator Voice & Music Mood
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(Number(e.target.value))}
                className="mt-2 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
              >
                {(storyCategories.length > 0 ? storyCategories : categories).map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} ({cat.voiceName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">
                Total AI Video Scenes
              </label>
              <select
                value={sceneCount}
                onChange={(e) => setSceneCount(Number(e.target.value))}
                className="mt-2 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
              >
                {[4, 6, 8, 10, 12, 16].map((n) => (
                  <option key={n} value={n}>
                    {n} AI Animated Scenes
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">
                Video Format
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {(['16:9', '9:16'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormat(fmt)}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      format === fmt
                        ? 'border-red-500 bg-red-600/20 text-white'
                        : 'border-slate-700 bg-[#0B0F17] text-slate-400 hover:text-white'
                    }`}
                  >
                    {fmt === '16:9' ? '16:9 YouTube' : '9:16 Shorts'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={generatingPlan}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-60 transition-colors"
            >
              {generatingPlan ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Generating Colab AI Notebook...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>1. Generate Story Script & Colab .ipynb</span>
                </>
              )}
            </button>
          </div>
        </form>

        {planData && (
          <div className="rounded-lg border border-slate-800 bg-[#0B0F17] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-semibold text-white">{planData.plan.videoTitle}</h3>
                <p className="mt-1 text-xs text-slate-400">
                  {planData.plan.scenes.length} Wan2.1 AI Video Prompts + Roman Urdu Narration Ready
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadNotebook}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download {planData.notebookFilename}</span>
              </button>
            </div>

            <div className="text-xs text-slate-300 leading-relaxed">
              <strong className="text-amber-400">Colab Instructions:</strong> Open{' '}
              <span className="font-mono text-white">colab.research.google.com</span>, upload{' '}
              <span className="font-mono text-white">{planData.notebookFilename}</span>, set{' '}
              <span className="font-mono text-white">Runtime -&gt; T4 GPU</span>, and click{' '}
              <span className="font-mono text-white">Run all</span>. Then upload the generated{' '}
              <span className="font-mono text-white">scene_01.mp4 ...</span> clips below.
            </div>

            <div className="max-h-56 overflow-y-auto space-y-2.5 pr-1">
              {planData.plan.scenes.map((sc) => (
                <div
                  key={sc.index}
                  className="rounded-lg border border-slate-800/80 bg-[#111722] p-3 text-xs space-y-1"
                >
                  <div className="font-semibold text-amber-400">
                    Scene {sc.index}: {sc.headline}
                  </div>
                  <div className="text-slate-200">{sc.romanUrduNarration}</div>
                  <div className="font-mono text-[11px] text-slate-400">
                    Wan2.1 Prompt: {sc.aiVideoPrompt}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={handleStitchClips}
        className="rounded-xl border border-slate-800 bg-[#111722] p-6 space-y-5"
      >
        <div>
          <h3 className="text-lg font-semibold text-white">
            2. Upload Colab AI Clips & Render Final Long Story MP4
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Select all generated scene MP4 clips (`scene_01.mp4`, `scene_02.mp4`, ...) from Colab or Google Drive. They will be sorted in order and combined with Pakistani Urdu narration, music, and clean captions.
          </p>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-700 bg-[#0B0F17] px-4 py-8 text-center hover:border-slate-500 transition-colors">
          <Upload className="h-5 w-5 text-slate-400" />
          <span className="mt-2 text-sm font-medium text-slate-200">
            {files.length > 0
              ? `${files.length} AI video clip(s) selected: ${files.map((f) => f.name).slice(0, 4).join(', ')}${files.length > 4 ? '...' : ''}`
              : 'Select multiple scene_XX.mp4 clips from Colab'}
          </span>
          <span className="mt-1 text-xs text-slate-500">
            MP4 / WebM clips · Automatically sorted scene_01 -&gt; scene_N
          </span>
          <input
            type="file"
            accept="video/*"
            multiple
            onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            className="hidden"
          />
        </label>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={stitching}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60 transition-colors"
          >
            {stitching ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Stitching Story Timeline...</span>
              </>
            ) : (
              <>
                <Film className="h-4 w-4" />
                <span>Compile Full Story Video (MP4)</span>
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
