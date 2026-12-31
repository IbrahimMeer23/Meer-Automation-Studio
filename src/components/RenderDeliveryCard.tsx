import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Loader2,
  LogOut,
  X,
} from 'lucide-react';
import {
  clearGoogleDriveAccessToken,
  getGoogleDriveAccessToken,
  googleDriveLogout,
  googleDriveSignIn,
  initGoogleDriveAuth,
} from '../lib/googleDrive';
import { triggerBlobDownload, type ProductionJob } from '../types';
import { GoogleSignInButton } from './GoogleSignInButton';

interface DriveUploadState {
  uploadId: string;
  jobId: string;
  status: 'running' | 'completed' | 'failed';
  progress: number;
  stage: string;
  bytesUploaded: number;
  totalBytes: number;
  folderName: string;
  userEmail?: string;
  driveVideoUrl?: string;
  driveVideoDownloadUrl?: string;
  driveThumbUrl?: string;
  error?: string;
}

interface RenderDeliveryCardProps {
  job: ProductionJob;
  onReset?: () => void;
}

export function RenderDeliveryCard({ job, onReset }: RenderDeliveryCardProps) {
  const [blobBusy, setBlobBusy] = useState(false);
  const [blobPct, setBlobPct] = useState(0);
  const [blobErr, setBlobErr] = useState<string | null>(null);

  const [needsAuth, setNeedsAuth] = useState(() => !getGoogleDriveAccessToken());
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [driveUpload, setDriveUpload] = useState<DriveUploadState | null>(null);
  const [driveErr, setDriveErr] = useState<string | null>(null);
  const [mirrorUrl, setMirrorUrl] = useState<string | null>(job.mirrorPageUrl || null);
  const [mirrorBusy, setMirrorBusy] = useState(false);
  const [mirrorErr, setMirrorErr] = useState<string | null>(null);

  useEffect(() => {
    if (job.mirrorPageUrl) {
      setMirrorUrl(job.mirrorPageUrl);
    }
  }, [job.mirrorPageUrl]);

  useEffect(() => {
    const unsub = initGoogleDriveAuth(
      (user) => {
        setGoogleEmail(user.email || user.displayName || 'Connected');
        setNeedsAuth(false);
      },
      (user) => {
        setGoogleEmail(user?.email || null);
        setNeedsAuth(true);
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!driveUpload || driveUpload.status !== 'running') return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/drive/upload/${driveUpload.uploadId}`);
        if (!res.ok) return;
        const data = (await res.json()) as { upload?: DriveUploadState };
        if (data.upload) {
          setDriveUpload(data.upload);
          if (data.upload.status === 'failed') {
            setDriveErr(data.upload.error || 'Google Drive upload failed.');
          }
        }
      } catch {
        // retry on next tick
      }
    }, 900);
    return () => clearInterval(timer);
  }, [driveUpload]);

  const handleBlob = async () => {
    if (!job.videoUrl) return;
    setBlobBusy(true);
    setBlobPct(0);
    setBlobErr(null);
    try {
      await triggerBlobDownload(job.videoUrl, job.downloadName || `mr-meerz-${job.id}.mp4`, (pct) =>
        setBlobPct(pct)
      );
    } catch (err) {
      setBlobErr(err instanceof Error ? err.message : 'Blob download failed.');
    } finally {
      setBlobBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setDriveErr(null);
    try {
      const { user } = await googleDriveSignIn();
      setGoogleEmail(user.email || user.displayName || 'Connected');
      setNeedsAuth(false);
    } catch (err) {
      setDriveErr(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleGoogleLogout = async () => {
    await googleDriveLogout();
    setGoogleEmail(null);
    setNeedsAuth(true);
    setDriveErr(null);
  };

  const handleStartDriveUpload = async () => {
    setConfirmOpen(false);
    setDriveErr(null);

    const token = getGoogleDriveAccessToken();
    if (!token) {
      setNeedsAuth(true);
      setDriveErr('Please sign in with Google first to upload to your Google Drive.');
      return;
    }

    try {
      const res = await fetch('/api/drive/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ jobId: job.id }),
      });

      const data = (await res.json()) as { upload?: DriveUploadState; error?: string };
      if (res.status === 401) {
        clearGoogleDriveAccessToken();
        setNeedsAuth(true);
        throw new Error(data.error || 'Google Drive session expired. Please sign in again.');
      }
      if (!res.ok || !data.upload) {
        throw new Error(data.error || 'Could not start Google Drive upload.');
      }
      setDriveUpload(data.upload);
    } catch (err) {
      setDriveErr(err instanceof Error ? err.message : 'Google Drive upload failed.');
    }
  };

  const handleCreateMirror = async () => {
    setMirrorBusy(true);
    setMirrorErr(null);
    try {
      const res = await fetch(`/api/jobs/${encodeURIComponent(job.id)}/mirror`, { method: 'POST' });
      const data = (await res.json()) as { mirrorPageUrl?: string; error?: string };
      if (!res.ok || !data.mirrorPageUrl) {
        throw new Error(data.error || 'Could not create Gofile mobile link.');
      }
      setMirrorUrl(data.mirrorPageUrl);
    } catch (err) {
      setMirrorErr(err instanceof Error ? err.message : 'Mobile mirror upload failed.');
    } finally {
      setMirrorBusy(false);
    }
  };

  if (job.status === 'running' || job.status === 'queued') {
    return (
      <section className="rounded-xl border border-slate-800 bg-[#111722] p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 border-b border-slate-800 pb-4">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-semibold text-white break-words">{job.title}</h3>
            <p className="mt-1 text-xs text-slate-400">
              <span>{job.categoryName}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="tabular-nums">{job.format}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>{job.stage}</span>
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-400 tabular-nums">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{job.progress}%</span>
          </div>
        </div>

        <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full bg-red-600 transition-all duration-300"
            style={{ width: `${Math.max(4, job.progress)}%` }}
          />
        </div>

        <div className="mt-5 max-h-48 overflow-y-auto rounded-lg border border-slate-800/80 bg-[#0B0F17] p-3 font-mono text-xs text-slate-300 space-y-1">
          {job.logs.map((line, idx) => (
            <div key={idx} className="leading-relaxed">
              {line}
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (job.status === 'failed') {
    return (
      <section className="rounded-xl border border-red-900/60 bg-[#141118] p-4 sm:p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-semibold text-white break-words">Production Error — {job.title}</h3>
            <p className="mt-1 text-sm text-red-300">{job.error || 'Rendering failed.'}</p>
            {onReset && (
              <button
                onClick={onReset}
                className="mt-4 rounded-lg bg-slate-800 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700 transition-colors"
              >
                Start Another Render
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  const effectiveDriveView = driveUpload?.driveVideoUrl || job.driveVideoUrl;
  const effectiveDriveDownload = driveUpload?.driveVideoDownloadUrl || job.driveVideoDownloadUrl;
  const effectiveDriveThumb = driveUpload?.driveThumbUrl || job.driveThumbUrl;
  const sizeMb = job.probe ? (job.probe.fileSizeBytes / (1024 * 1024)).toFixed(1) : null;

  return (
    <section className="rounded-xl border border-slate-800 bg-[#111722] p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 border-b border-slate-800 pb-4">
        <div className="min-w-0">
          <h3 className="text-lg sm:text-xl font-semibold text-white break-words">{job.title}</h3>
          <p className="mt-1 text-xs text-slate-400">
            <span>{job.categoryName}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span className="tabular-nums">{job.format}</span>
            {job.probe && (
              <>
                <span className="mx-2" aria-hidden="true">·</span>
                <span className="tabular-nums">{job.probe.durationSec.toFixed(1)}s</span>
                <span className="mx-2" aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {job.probe.width}x{job.probe.height}
                </span>
                <span className="mx-2" aria-hidden="true">·</span>
                <span>
                  {job.probe.videoCodec.toUpperCase()} + {job.probe.audioCodec.toUpperCase()}
                </span>
                <span className="mx-2" aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {(job.probe.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB
                </span>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/download?job=${job.id}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open /download</span>
          </a>
          {onReset && (
            <button
              onClick={onReset}
              className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Produce Next Video
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 sm:mt-6 grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3 lg:items-stretch">
        <div className="lg:col-span-2 overflow-hidden rounded-lg border border-slate-800 bg-black">
          {job.videoUrl ? (
            <video
              controls
              playsInline
              {...({ 'webkit-playsinline': 'true' } as Record<string, string>)}
              preload="metadata"
              poster={job.thumbnailUrl}
              src={job.videoUrl}
              className="h-full max-h-[280px] sm:max-h-[420px] w-full object-contain"
            />
          ) : (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500">
              Video output unavailable
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-lg border border-slate-800/80 bg-[#0B0F17] p-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
              <ImageIcon className="h-3.5 w-3.5" />
              <span>High-CTR Thumbnail (.jpg)</span>
            </div>
            {job.thumbnailUrl ? (
              <img
                src={job.thumbnailUrl}
                alt={`${job.title} thumbnail`}
                referrerPolicy="no-referrer"
                className="mt-3 aspect-video w-full rounded-md border border-slate-800 object-cover"
              />
            ) : (
              <div className="mt-3 flex aspect-video items-center justify-center rounded-md border border-slate-800 bg-slate-900 text-xs text-slate-500">
                No thumbnail
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            {job.videoUrl && (
              <>
                <button
                  onClick={handleBlob}
                  disabled={blobBusy}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  {blobBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Film className="h-4 w-4" />
                  )}
                  <span>
                    {blobBusy ? `Downloading (${blobPct}%)...` : 'Download MP4 (Chunked Safe)'}
                  </span>
                </button>

                <a
                  href={`${job.videoUrl}?download=1`}
                  download={job.downloadName || `mr-meerz-${job.id}.mp4`}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 transition-colors whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Direct Link (.mp4)</span>
                </a>
              </>
            )}

            {job.thumbnailUrl && (
              <a
                href={`${job.thumbnailUrl}?download=1`}
                download={`mr-meerz-${job.id}-thumb.jpg`}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-800 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>Download Thumbnail (.jpg)</span>
              </a>
            )}
            {mirrorUrl ? (
              <a
                href={mirrorUrl}
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Gofile Mobile Link (No Login)</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={handleCreateMirror}
                disabled={mirrorBusy}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-700/70 bg-emerald-950/50 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/60 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {mirrorBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ExternalLink className="h-3.5 w-3.5" />
                )}
                <span>{mirrorBusy ? 'Hosting on Gofile...' : 'Get Gofile Mobile Link'}</span>
              </button>
            )}
            {mirrorErr && <p className="text-xs text-red-400">{mirrorErr}</p>}
            {blobErr && <p className="text-xs text-red-400">{blobErr}</p>}
          </div>
        </div>
      </div>

      {/* Save to Google Drive Section */}
      {job.videoUrl && (
        <div className="mt-4 sm:mt-5 rounded-lg border border-slate-800 bg-[#0B0F17] p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <CloudUpload className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>Save Directly to Your Google Drive</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-400 break-words">
                {googleEmail && !needsAuth
                  ? `Signed in as ${googleEmail} · Uploads MP4${sizeMb ? ` (${sizeMb} MB)` : ''} & thumbnail to "Mr Meer Official Videos".`
                  : 'Connect your Google account to upload large videos directly to Google Drive without browser download timeouts.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {needsAuth ? (
                <GoogleSignInButton
                  onClick={handleGoogleSignIn}
                  disabled={signingIn}
                  label={signingIn ? 'Connecting Google...' : 'Sign in with Google'}
                />
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(true)}
                    disabled={driveUpload?.status === 'running'}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60 transition-colors whitespace-nowrap"
                  >
                    {driveUpload?.status === 'running' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CloudUpload className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {driveUpload?.status === 'running'
                        ? `Uploading ${driveUpload.progress}%`
                        : effectiveDriveView
                        ? 'Re-upload to Google Drive'
                        : 'Upload to Google Drive'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleGoogleLogout}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign out</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {driveUpload?.status === 'running' && (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>{driveUpload.stage}</span>
                <span className="tabular-nums font-semibold text-emerald-400">
                  {driveUpload.progress}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${Math.max(4, driveUpload.progress)}%` }}
                />
              </div>
            </div>
          )}

          {effectiveDriveView && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-900/50 bg-emerald-950/30 p-3">
              <div className="flex items-center gap-2 text-xs text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>Saved in your Google Drive ("Mr Meer Official Videos").</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={effectiveDriveView}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open Video in Drive</span>
                </a>
                {effectiveDriveDownload && (
                  <a
                    href={effectiveDriveDownload}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-emerald-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-slate-800 transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Drive Download</span>
                  </a>
                )}
                {effectiveDriveThumb && (
                  <a
                    href={effectiveDriveThumb}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>Thumbnail in Drive</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {driveErr && <p className="mt-3 text-xs text-red-400">{driveErr}</p>}
        </div>
      )}

      {/* Explicit User Confirmation Dialog before Uploading to Google Drive */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#111722] p-4 sm:p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CloudUpload className="h-5 w-5 text-emerald-400" />
                <h4 className="text-base font-semibold text-white">
                  Confirm Google Drive Upload
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Upload <span className="font-semibold text-white">{job.downloadName || `mr-meerz-${job.id}.mp4`}</span>
              {sizeMb ? ` (${sizeMb} MB)` : ''} and its thumbnail JPG into the folder{' '}
              <span className="font-semibold text-emerald-300">Mr Meer Official Videos</span> on{' '}
              <span className="font-medium text-white">{googleEmail || 'your Google Drive'}</span>?
            </p>

            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStartDriveUpload}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors"
              >
                Confirm & Upload
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
