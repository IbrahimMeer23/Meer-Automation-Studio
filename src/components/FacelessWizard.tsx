import { useState } from 'react';
import { ArrowRight, Check, ChevronLeft, Loader2, RefreshCw, Play } from 'lucide-react';
import { RenderDeliveryCard } from './RenderDeliveryCard';
import type { CategoryConfig, OutlineIdea, ProductionJob, VideoFormat } from '../types';

interface FacelessWizardProps {
  categories: CategoryConfig[];
  activeJob: ProductionJob | null;
  onJobStarted: (job: ProductionJob) => void;
  onResetJob: () => void;
}

const DURATION_PRESETS = ['60 seconds', '90 seconds', '2-3 minutes', '5-8 minutes'];

export function FacelessWizard({
  categories,
  activeJob,
  onJobStarted,
  onResetJob,
}: FacelessWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [categoryId, setCategoryId] = useState<number>(1);
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [topic, setTopic] = useState('');
  const [format, setFormat] = useState<VideoFormat>('16:9');
  const [durationTarget, setDurationTarget] = useState('90 seconds');

  const [ideas, setIdeas] = useState<OutlineIdea[]>([]);
  const [seenHeadlines, setSeenHeadlines] = useState<string[]>([]);
  const [selectedNumbers, setSelectedNumbers] = useState<number[]>([]);
  const [quickSelectInput, setQuickSelectInput] = useState('');
  const [loadingIdeas, setLoadingIdeas] = useState(false);
  const [startingRender, setStartingRender] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedCategory = categories.find((c) => c.id === categoryId) ?? categories[0];

  const handleFetchIdeas = async (isMoreLoop: boolean) => {
    if (!topic.trim()) {
      setError('Please enter a video topic first.');
      return;
    }
    setError(null);
    setLoadingIdeas(true);
    try {
      const res = await fetch('/api/ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categoryId,
          customCategoryName,
          topic: topic.trim(),
          durationTarget,
          excludeHeadlines: isMoreLoop ? seenHeadlines : [],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate 10-item outline.');
      const nextIdeas = (data.ideas ?? []) as OutlineIdea[];
      setIdeas(nextIdeas);
      setSeenHeadlines((prev) => [
        ...prev,
        ...nextIdeas.map((item) => item.headline),
      ]);
      setSelectedNumbers([1, 2, 3, 4]);
      setQuickSelectInput('1, 2, 3, 4');
      setStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate outline.');
    } finally {
      setLoadingIdeas(false);
    }
  };

  const applyQuickSelection = (value: string) => {
    setQuickSelectInput(value);
    const trimmed = value.trim().toLowerCase();
    if (trimmed === 'all') {
      setSelectedNumbers(ideas.map((i) => i.number));
      return;
    }
    const nums = trimmed
      .split(/[\s,]+/)
      .map((s) => Number(s))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= ideas.length);
    setSelectedNumbers(Array.from(new Set(nums)));
  };

  const toggleItem = (num: number) => {
    const next = selectedNumbers.includes(num)
      ? selectedNumbers.filter((n) => n !== num)
      : [...selectedNumbers, num].sort((a, b) => a - b);
    setSelectedNumbers(next);
    setQuickSelectInput(next.join(', '));
  };

  const handleStartProduction = async () => {
    const chosen = ideas.filter((item) => selectedNumbers.includes(item.number));
    if (chosen.length === 0) {
      setError('Select at least one item number or type "all" before starting render.');
      return;
    }
    setError(null);
    setStartingRender(true);
    try {
      const res = await fetch('/api/produce', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categoryId,
          customCategoryName,
          topic: topic.trim(),
          format,
          durationTarget,
          selectedIdeas: chosen,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start render pipeline.');
      onJobStarted(data.job as ProductionJob);
      setStep(5);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start production.');
    } finally {
      setStartingRender(false);
    }
  };

  const handleRestart = () => {
    onResetJob();
    setIdeas([]);
    setSeenHeadlines([]);
    setSelectedNumbers([]);
    setError(null);
    setStep(1);
  };

  if (activeJob && activeJob.mode === 'faceless') {
    return (
      <div className="space-y-6">
        <RenderDeliveryCard job={activeJob} onReset={handleRestart} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Stepper Indicator */}
      <nav aria-label="Production workflow steps" className="grid grid-cols-2 gap-3 border-b border-slate-800 pb-6 sm:grid-cols-5">
        {[
          { num: 1, label: 'Category' },
          { num: 2, label: 'Topic & Format' },
          { num: 3, label: 'Duration' },
          { num: 4, label: '10-Item Outline' },
          { num: 5, label: 'Render MP4' },
        ].map((s) => {
          const active = step === s.num;
          const done = step > s.num;
          return (
            <button
              key={s.num}
              type="button"
              onClick={() => {
                if (s.num < step && s.num <= 3) setStep(s.num as 1 | 2 | 3);
                if (s.num === 4 && ideas.length > 0) setStep(4);
              }}
              className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                active
                  ? 'border-red-600/70 bg-red-600/10 text-white'
                  : done
                    ? 'border-slate-800 bg-[#111722] text-slate-200 hover:border-slate-700'
                    : 'border-slate-800/60 bg-[#0D121C] text-slate-500'
              }`}
            >
              <span className="font-mono text-xs font-semibold tabular-nums text-amber-400">
                0{s.num}
              </span>
              <span className="truncate text-xs font-medium whitespace-nowrap">{s.label}</span>
            </button>
          );
        })}
      </nav>

      {error && (
        <div className="rounded-lg border border-red-900/70 bg-red-950/30 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* STEP 1: CATEGORY */}
      {step === 1 && (
        <section className="space-y-6">
          <div>
            <h2 className="text-2xl font-semibold text-white">
              01. Choose Video Category
            </h2>
            <p className="mt-1.5 text-sm text-slate-400">
              Assalam-o-Alaikum! Select your video category. Facts & Mysteries is selected by default if you skip ahead.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => {
              const isSelected = cat.id === categoryId;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryId(cat.id)}
                  className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-red-600 bg-[#161E2E]'
                      : 'border-slate-800 bg-[#111722] hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold tabular-nums text-amber-400">
                        0{cat.id}
                      </span>
                      {isSelected && <Check className="h-4 w-4 text-red-500" />}
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-white">
                      {cat.shortLabel}
                    </h3>
                  </div>
                  <p className="mt-3 text-xs text-slate-400">
                    <span>Voice: {cat.voiceName}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{cat.musicDescription}</span>
                  </p>
                </button>
              );
            })}
          </div>

          {categoryId === 7 && (
            <div className="max-w-lg">
              <label className="block text-xs font-medium text-slate-300">
                Custom Category Name
              </label>
              <input
                type="text"
                value={customCategoryName}
                onChange={(e) => setCustomCategoryName(e.target.value)}
                placeholder="e.g., Pakistani Cricket Legends, Tech Gadgets"
                className="mt-2 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-red-500 focus:outline-none"
              />
            </div>
          )}

          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-500 transition-colors whitespace-nowrap"
            >
              <span>Continue to Topic & Format</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 2: TOPIC & FORMAT */}
      {step === 2 && (
        <section className="space-y-6 rounded-xl border border-slate-800 bg-[#111722] p-6">
          <div>
            <h2 className="text-2xl font-semibold text-white">
              02. Video Topic & Format
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Category: {categoryId === 7 && customCategoryName ? customCategoryName : selectedCategory?.name}
            </p>
          </div>

          <div className="space-y-5">
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Video Topic (Roman Urdu or English)
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Mariana Trench ke khofnak raaz, or Agar Suraj 1 minute ke liye band ho jaye..."
                className="mt-2 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-red-500 focus:outline-none"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-300">Video Format</span>
              <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    {
                      id: '16:9',
                      title: '16:9 YouTube Landscape',
                      desc: '1280x720 HD Widescreen · Long-form Faceless',
                    },
                    {
                      id: '9:16',
                      title: '9:16 YouTube Shorts',
                      desc: '720x1280 Vertical · High-Retention Shorts',
                    },
                  ] as const
                ).map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setFormat(fmt.id)}
                    className={`rounded-lg border p-4 text-left transition-colors ${
                      format === fmt.id
                        ? 'border-red-600 bg-[#161E2E] text-white'
                        : 'border-slate-800 bg-[#0B0F17] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-sm font-semibold">{fmt.title}</div>
                    <div className="mt-1 text-xs text-slate-400">{fmt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!topic.trim()) {
                  setError('Please enter a video topic to continue.');
                  return;
                }
                setError(null);
                setStep(3);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-500 transition-colors"
            >
              <span>Continue to Duration</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 3: TARGET DURATION */}
      {step === 3 && (
        <section className="space-y-6 rounded-xl border border-slate-800 bg-[#111722] p-6">
          <div>
            <h2 className="text-2xl font-semibold text-white">03. Target Video Duration</h2>
            <p className="mt-1 text-sm text-slate-400">
              Topic: {topic} · Format: {format}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {DURATION_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDurationTarget(preset)}
                className={`rounded-lg border px-4 py-3 text-sm font-medium transition-colors tabular-nums ${
                  durationTarget === preset
                    ? 'border-red-600 bg-[#161E2E] text-white'
                    : 'border-slate-800 bg-[#0B0F17] text-slate-300 hover:border-slate-700'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">
              Or Custom Duration / Segment Target
            </label>
            <input
              type="text"
              value={durationTarget}
              onChange={(e) => setDurationTarget(e.target.value)}
              placeholder="e.g., 75 seconds or 5 chapters"
              className="mt-2 max-w-md w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-4 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <button
              type="button"
              disabled={loadingIdeas}
              onClick={() => handleFetchIdeas(false)}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60 transition-colors"
            >
              {loadingIdeas ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Generating 10 Roman Urdu Hooks...</span>
                </>
              ) : (
                <>
                  <span>Generate 10-Item Outline</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* STEP 4: 10-ITEM OUTLINE + MORE LOOP */}
      {step === 4 && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold text-white">
                04. Select Items to Produce ({selectedNumbers.length} selected)
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Click items below, enter numbers (e.g. 1, 2, 4, 7 or all), or generate 10 fresh ideas.
              </p>
            </div>
            <button
              type="button"
              disabled={loadingIdeas}
              onClick={() => handleFetchIdeas(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-slate-700 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {loadingIdeas ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>More (10 Fresh Ideas)</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-[#111722] p-4">
            <label className="text-xs font-medium text-slate-300 whitespace-nowrap">
              Quick Select:
            </label>
            <input
              type="text"
              value={quickSelectInput}
              onChange={(e) => applyQuickSelection(e.target.value)}
              placeholder='e.g. "1, 2, 4, 7" or "all"'
              className="flex-1 min-w-[180px] rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 font-mono text-xs text-white focus:border-red-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => applyQuickSelection('all')}
              className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Select All 10
            </button>
          </div>

          <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-[#111722]">
            {ideas.map((item) => {
              const checked = selectedNumbers.includes(item.number);
              return (
                <button
                  key={item.number}
                  type="button"
                  onClick={() => toggleItem(item.number)}
                  className={`flex w-full items-start gap-4 p-4 text-left transition-colors ${
                    checked ? 'bg-[#172030]' : 'hover:bg-[#141B29]'
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border font-mono text-xs font-semibold tabular-nums ${
                      checked
                        ? 'border-red-500 bg-red-600 text-white'
                        : 'border-slate-700 bg-[#0B0F17] text-slate-400'
                    }`}
                  >
                    {checked ? <Check className="h-3.5 w-3.5" /> : item.number}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-base font-semibold text-white">
                        {String(item.number).padStart(2, '0')}. {item.headline}
                      </h3>
                      <span className="text-xs text-slate-400">
                        {selectedCategory?.transitionPrefix} {String(item.number).padStart(2, '0')}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-200">{item.narrationHook}</p>
                    <p className="mt-1.5 text-xs text-slate-400">
                      <span>Scene: {item.visualScene}</span>
                      {item.memeCutNote && item.memeCutNote.toLowerCase() !== 'none' && (
                        <>
                          <span className="mx-2" aria-hidden="true">·</span>
                          <span className="text-amber-400">Meme Cut: {item.memeCutNote}</span>
                        </>
                      )}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Adjust Duration</span>
            </button>
            <button
              type="button"
              disabled={startingRender || selectedNumbers.length === 0}
              onClick={handleStartProduction}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-6 py-3 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {startingRender ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Starting Production Pipeline...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>Produce & Render Final MP4 ({selectedNumbers.length} Items)</span>
                </>
              )}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
