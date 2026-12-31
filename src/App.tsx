import { Component, type ReactNode, Suspense, lazy, useEffect, useState } from 'react';
import { ExternalLink, Film, Plus } from 'lucide-react';
import { AutoDubPanel } from './components/AutoDubPanel';
import { ColabStoryPanel } from './components/ColabStoryPanel';
import { FacelessWizard } from './components/FacelessWizard';
import { ReactionPanel } from './components/ReactionPanel';
import { RenderDeliveryCard } from './components/RenderDeliveryCard';
import type { CategoryConfig, ProductionJob, StudioTab } from './types';

const GameDriveUploadPage = lazy(() =>
  import('./components/GameDriveUploadPage').then((m) => ({ default: m.GameDriveUploadPage }))
);
const HorrorGame3D = lazy(() =>
  import('./components/HorrorGame3D').then((m) => ({ default: m.HorrorGame3D }))
);
const MumbaiModiGame3D = lazy(() =>
  import('./components/MumbaiModiGame3D').then((m) => ({ default: m.MumbaiModiGame3D }))
);
const RacingGame3D = lazy(() =>
  import('./components/RacingGame3D').then((m) => ({ default: m.RacingGame3D }))
);
const WorldDriveGame = lazy(() =>
  import('./components/WorldDriveGame').then((m) => ({ default: m.WorldDriveGame }))
);

class GameErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(err: Error) {
    return { error: err?.message || '3D Engine Error' };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#050811] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md rounded-2xl border border-rose-500/40 bg-slate-900/90 p-6 text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-rose-400">3D ENGINE ERROR</div>
            <div className="mt-2 text-lg font-bold text-white">Graphics Init Error</div>
            <div className="mt-2 text-sm text-slate-300">{this.state.error}</div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  if (typeof window !== 'undefined') {
    const p = window.location.pathname;
    const g = new URLSearchParams(window.location.search).get('game');
    if (p === '/mumbai-3d.html' || p === '/mumbai' || g === 'mumbai') {
      return (
        <GameErrorBoundary>
          <Suspense fallback={<div className="min-h-screen bg-[#050811]" />}>
            <MumbaiModiGame3D />
          </Suspense>
        </GameErrorBoundary>
      );
    }
    if (p === '/vice-city.html' || p === '/race' || g === 'race') {
      return (
        <GameErrorBoundary>
          <Suspense fallback={<div className="min-h-screen bg-[#050811]" />}>
            <RacingGame3D />
          </Suspense>
        </GameErrorBoundary>
      );
    }
    if (p === '/upload-drive' || g === 'upload-drive') {
      return (
        <Suspense fallback={<div className="min-h-screen bg-[#050811]" />}>
          <GameDriveUploadPage />
        </Suspense>
      );
    }
    if (p === '/horror' || g === 'horror') {
      return (
        <GameErrorBoundary>
          <Suspense fallback={<div className="min-h-screen bg-[#070B12]" />}>
            <HorrorGame3D />
          </Suspense>
        </GameErrorBoundary>
      );
    }
    if (p === '/studio' || p === '/mobile-studio' || p === '/m') {
      return <StudioApp />;
    }
  }
  return (
    <GameErrorBoundary>
      <Suspense fallback={<div className="min-h-screen bg-[#070B12]" />}>
        <WorldDriveGame />
      </Suspense>
    </GameErrorBoundary>
  );
}

function StudioApp() {
  const [activeTab, setActiveTab] = useState<StudioTab>('faceless');
  const [categories, setCategories] = useState<CategoryConfig[]>([]);
  const [jobs, setJobs] = useState<ProductionJob[]>([]);
  const [activeJob, setActiveJob] = useState<ProductionJob | null>(null);
  const [wizardKey, setWizardKey] = useState(0);
  const [wizardOpen, setWizardOpen] = useState(false);

  useEffect(() => {
    fetch('/api/categories')
      .then((r) => r.json())
      .then((d) => setCategories(d.categories ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const syncJobs = () => {
      fetch('/api/jobs')
        .then((r) => r.json())
        .then((d) => {
          const list = (d.jobs ?? []) as ProductionJob[];
          setJobs(list);
          if (!wizardOpen && list.length > 0) {
            const newest =
              list.find((j) => j.status === 'running' || j.status === 'queued') ??
              list.find((j) => j.status === 'completed' && Boolean(j.videoUrl)) ??
              list[0];
            if (newest) {
              setActiveJob((prev) => {
                if (!prev) return newest;
                // Automatically promote newer render to the main preview
                const prevTime = prev.completedAt || prev.createdAt;
                const newTime = newest.completedAt || newest.createdAt;
                if (newest.id !== prev.id && newTime > prevTime) {
                  return newest;
                }
                const refreshed = list.find((j) => j.id === prev.id);
                return refreshed ?? newest;
              });
            }
          }
        })
        .catch(() => {});
    };
    syncJobs();
    const timer = setInterval(syncJobs, 4000);
    return () => clearInterval(timer);
  }, [activeTab, wizardOpen]);

  // Poll active running job synchronously until completed or failed
  useEffect(() => {
    if (!activeJob || (activeJob.status !== 'running' && activeJob.status !== 'queued')) {
      return;
    }
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/jobs/${activeJob.id}`);
        if (!res.ok) return;
        const data = await res.json();
        const updated = data.job as ProductionJob;
        setActiveJob(updated);
        setJobs((prev) => {
          const exists = prev.some((j) => j.id === updated.id);
          return exists ? prev.map((j) => (j.id === updated.id ? updated : j)) : [updated, ...prev];
        });
      } catch {
        // retry on next tick
      }
    }, 1800);
    return () => clearInterval(timer);
  }, [activeJob]);

  const handleJobStarted = (job: ProductionJob) => {
    setWizardOpen(false);
    setActiveJob(job);
    setJobs((prev) => [job, ...prev.filter((j) => j.id !== job.id)]);
  };

  const handleNewProduction = () => {
    setWizardOpen(true);
    setActiveJob(null);
    setWizardKey((k) => k + 1);
    setActiveTab('faceless');
  };

  const completedJobs = jobs.filter((j) => j.status === 'completed' && Boolean(j.videoUrl));
  const latestFeaturedJob =
    activeJob ??
    jobs.find((j) => j.status === 'running' || j.status === 'queued') ??
    completedJobs[0] ??
    null;

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col">
      {/* Responsive Top Bar */}
      <header className="border-b border-slate-800/80 bg-[#0B0F17]/95 backdrop-blur sticky top-0 z-30">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4">
          <a
            href="/studio"
            className="font-display text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Mr Meer Official
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
            {(
              [
                { id: 'faceless', label: 'Faceless Producer' },
                { id: 'colab', label: 'AI Story Colab' },
                { id: 'autodub', label: 'Auto-Dub' },
                { id: 'reaction', label: 'Reaction Studio' },
                { id: 'downloads', label: 'Downloads' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                  activeTab === item.id
                    ? 'text-white border-b border-red-500'
                    : 'hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/download"
              className="md:hidden inline-flex items-center rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100"
            >
              Downloads
            </a>
            <button
              type="button"
              onClick={handleNewProduction}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 sm:px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Video</span>
            </button>
          </div>
        </div>

        {/* Mobile Tab Strip (Wrap-safe, zero horizontal clipping) */}
        <div className="flex md:hidden flex-wrap border-t border-slate-800/70 px-4 gap-x-4 gap-y-2 py-2.5 text-xs font-medium text-slate-400">
          {(
            [
              { id: 'faceless', label: 'Producer' },
              { id: 'colab', label: 'AI Colab' },
              { id: 'autodub', label: 'Auto-Dub' },
              { id: 'reaction', label: 'Reaction' },
              { id: 'downloads', label: 'Preview & Download' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`whitespace-nowrap pb-0.5 ${
                activeTab === item.id
                  ? 'text-white font-semibold border-b-2 border-red-500'
                  : 'text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-4 sm:py-8 space-y-5 sm:space-y-8">
        {/* Clean Mobile-Compact Hero Summary Strip */}
        <section className="grid grid-cols-1 gap-4 sm:gap-6 rounded-xl border border-slate-800 bg-[#111722] p-4 sm:p-6 lg:grid-cols-3 lg:items-stretch">
          <div className="lg:col-span-2 flex flex-col justify-between gap-3">
            <div>
              <p className="text-[11px] sm:text-xs font-medium text-amber-400">
                <span>Automated YouTube Video Producer</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>Pakistani Roman Urdu</span>
              </p>
              <h1 className="mt-1.5 font-display text-xl sm:text-3xl font-bold tracking-tight text-white text-balance">
                Broadcast-Grade Documentary &amp; Shorts Studio
              </h1>
              <p className="hidden sm:block mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
                Produce H.264 + AAC MP4 videos with bright editorial grading, real moving stock B-roll, natural Pakistani voiceover, sidechain music ducking, clean outline captions, and High-CTR thumbnails.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-slate-400 pt-2 border-t border-slate-800/80">
              <span className="tabular-nums">{categories.length || 7} Categories</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{completedJobs.length} Ready Renders</span>
              <span aria-hidden="true">·</span>
              <a
                href="/download"
                className="inline-flex items-center gap-1 font-semibold text-emerald-300 hover:text-emerald-200 transition-colors"
              >
                <span>Fast Mobile /download Page</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          <div className="hidden lg:flex items-center justify-center overflow-hidden rounded-lg border border-slate-800 bg-gradient-to-br from-slate-900 via-[#151e30] to-amber-950/40 p-6 text-center">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-amber-400">Broadcast Engine</div>
              <div className="mt-1 font-display text-xl font-bold text-white">Mr Meer Official</div>
            </div>
          </div>
        </section>

        {/* Active Workspace Mode */}
        {activeTab === 'faceless' && (
          <div className="space-y-6">
            <FacelessWizard
              key={wizardKey}
              categories={categories}
              activeJob={wizardOpen ? null : latestFeaturedJob}
              onJobStarted={handleJobStarted}
              onResetJob={handleNewProduction}
            />
          </div>
        )}

        {activeTab === 'colab' && (
          <ColabStoryPanel
            categories={categories}
            activeJob={activeJob}
            onJobStarted={handleJobStarted}
            onResetJob={() => setActiveJob(null)}
          />
        )}

        {activeTab === 'autodub' && (
          <AutoDubPanel
            activeJob={activeJob}
            onJobStarted={handleJobStarted}
            onResetJob={() => setActiveJob(null)}
          />
        )}

        {activeTab === 'reaction' && (
          <ReactionPanel
            activeJob={activeJob}
            onJobStarted={handleJobStarted}
            onResetJob={() => setActiveJob(null)}
          />
        )}

        {activeTab === 'downloads' && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold text-white">Latest Video Preview</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Studio preview ONLY keeps and displays your newest rendered video.
                </p>
              </div>
              <a
                href="/download"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700 transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Open Standalone /download</span>
              </a>
            </div>

            {!latestFeaturedJob ? (
              <div className="rounded-xl border border-slate-800 bg-[#111722] p-10 text-center">
                <Film className="mx-auto h-8 w-8 text-slate-500" />
                <h3 className="mt-3 text-base font-semibold text-white">No Videos Rendered Yet</h3>
                <p className="mt-1 text-sm text-slate-400">
                  Start your first video in Faceless Producer, Auto-Dub, or Reaction Studio.
                </p>
                <button
                  type="button"
                  onClick={handleNewProduction}
                  className="mt-5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 transition-colors"
                >
                  Start First Production
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                <RenderDeliveryCard key={latestFeaturedJob.id} job={latestFeaturedJob} />
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="border-t border-slate-800/80 py-5 text-center text-xs text-slate-500">
        Mr Meer Official Production Studio · H.264 + AAC Verified Pipeline
      </footer>
    </div>
  );
}
