import 'dotenv/config';
import crypto from 'node:crypto';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import {
  buildColabNotebookJson,
  generateColabStoryPlan,
  generateTenIdeas,
  researchTopicForReaction,
} from './server/gemini.ts';
import {
  type DriveUploadStatus,
  uploadGameFileToDrive,
  uploadRenderArtifactsToDrive,
  verifyGoogleDriveBearerToken,
} from './server/googleDriveUpload.ts';
import { downloadFile, probeMedia } from './server/media.ts';
import { uploadFilesToGofile } from './server/mirrorHost.ts';
import {
  produceAutoDubVideo,
  produceColabStoryFromClips,
  produceFacelessVideo,
  produceReactionVideo,
} from './server/renderer.ts';
import { produceKnuckleArthritisShort } from './server/premiumShortRenderer.ts';
import { produceAnimalRainShort } from './server/animalRainRenderer.ts';
import { produceAirparkShort } from './server/airparkRenderer.ts';
import { produceAntimatterLandscape } from './server/antimatterRenderer.ts';
import { produceDeepfakeLandscape } from './server/deepfakeRenderer.ts';
import { produceYoutubeAlgoLandscape, YOUTUBE_ALGO_SEO_PACK } from './server/youtubeAlgoRenderer.ts';
import { produceFakeGuruLandscape, FAKE_GURU_SEO_PACK } from './server/fakeGuruRenderer.ts';
import { produceFakeGuruHookShort, FAKE_GURU_SHORT_SEO_PACK } from './server/fakeGuruShortRenderer.ts';
import { produceSheediBalochistanLandscape, SHEEDI_BALOCHISTAN_SEO_PACK } from './server/sheediBalochistanRenderer.ts';
import { produceBmwM5MayankShort, BMW_M5_SHORT_SEO_PACK } from './server/bmwM5ShortRenderer.ts';
import { produceSoapBubblePinterestShort, SOAP_BUBBLE_SHORT_SEO_PACK } from './server/soapBubbleShortRenderer.ts';
import { produceMrMeerJourneyShort, MR_MEER_JOURNEY_SEO_PACK } from './server/mrMeerJourneyRenderer.ts';
import { produceBulletproofGlassShort, BULLETPROOF_GLASS_SEO_PACK } from './server/bulletproofGlassRenderer.ts';
import { readStudioCheckpoint, saveProjectCheckpoint } from './server/checkpointStore.ts';
import {
  CATEGORIES,
  type ColabStoryPlan,
  type FacelessScriptPlan,
  type OutlineIdea,
  type ProductionJob,
  type ReactionResearchResult,
  type VideoFormat,
} from './server/types.ts';
import { registerCloudBrowserRoutes } from './server/cloudBrowser.ts';
import { registerKaliOperatorRoutes } from './server/kaliOperator.ts';
import { registerTorBrowserRoutes } from './server/torBrowser.ts';
import { registerVirtualPhoneRoutes } from './server/virtualPhone.ts';
import { registerHorrorMultiplayer } from './server/horrorMultiplayer.ts';

const portFlagIdx = process.argv.indexOf('--port');
const cliPort = portFlagIdx >= 0 ? Number(process.argv[portFlagIdx + 1]) : NaN;
const envPort = Number(process.env.PORT || 0);
const nginxPort = Number(process.env.NGINX_PORT || 8080);
const PORT =
  Number.isFinite(cliPort) && cliPort > 0
    ? cliPort
    : envPort > 0 && envPort !== nginxPort
    ? envPort
    : Number(process.env.DEFAULT_APP_PORT || 3000);
const OUTPUT_DIR = path.resolve(process.cwd(), 'outputs');
const WORK_ROOT = path.resolve(process.cwd(), '.work');
const UPLOAD_DIR = path.resolve(process.cwd(), '.uploads');

await fs.mkdir(OUTPUT_DIR, { recursive: true });
await fs.mkdir(WORK_ROOT, { recursive: true });
await fs.mkdir(UPLOAD_DIR, { recursive: true });

const upload = multer({
  dest: UPLOAD_DIR,
  limits: { fileSize: 250 * 1024 * 1024 },
});

const JOBS_DB_PATH = path.join(OUTPUT_DIR, '.jobs.json');
const jobs = new Map<string, ProductionJob>();

const mirrorInFlight = new Map<string, Promise<string | null>>();

async function writeJobMetaFileOnly(job: ProductionJob) {
  if (!job.videoUrl) return;
  try {
    const metaPath = path.join(OUTPUT_DIR, `${path.basename(job.videoUrl, '.mp4')}.meta.json`);
    await fs.writeFile(metaPath, JSON.stringify(job, null, 2), 'utf8');
  } catch {
    // ignore sidecar write error
  }
}

async function ensureJobMirror(job: ProductionJob): Promise<string | null> {
  if (!job.videoUrl || job.status !== 'completed') return null;
  if (job.mirrorPageUrl) return job.mirrorPageUrl;
  const existing = mirrorInFlight.get(job.id);
  if (existing) return existing;

  const task = (async () => {
    try {
      const mp4Path = path.join(OUTPUT_DIR, path.basename(job.videoUrl!));
      const files = [mp4Path];
      if (job.thumbnailUrl) {
        files.push(path.join(OUTPUT_DIR, path.basename(job.thumbnailUrl)));
      }
      const res = await uploadFilesToGofile(files);
      job.mirrorPageUrl = res.folderUrl;
      job.mirrorHostName = res.hostName;
      await writeJobMetaFileOnly(job);
      await saveJobsToDisk();
      return res.folderUrl;
    } catch (err) {
      console.error(`Mirror upload failed for job ${job.id}:`, err instanceof Error ? err.message : err);
      return null;
    } finally {
      mirrorInFlight.delete(job.id);
    }
  })();

  mirrorInFlight.set(job.id, task);
  return task;
}

async function saveJobMetaSidecar(job: ProductionJob) {
  await writeJobMetaFileOnly(job);
  if (job.status === 'completed' && job.videoUrl && !job.mirrorPageUrl) {
    void ensureJobMirror(job);
  }
}

async function pruneOldVideoRenders(keepJobId: string, alsoKeepJobId?: string) {
  try {
    const files = await fs.readdir(OUTPUT_DIR);
    for (const f of files) {
      if (!f.startsWith('mr-meer')) continue;
      if (keepJobId && f.includes(keepJobId)) continue;
      if (alsoKeepJobId && f.includes(alsoKeepJobId)) continue;
      await fs.unlink(path.join(OUTPUT_DIR, f)).catch(() => {});
    }
  } catch {
    // ignore disk prune error
  }
  for (const [id, j] of jobs.entries()) {
    if (id === keepJobId || (alsoKeepJobId && id === alsoKeepJobId)) continue;
    if (j.status !== 'running' && j.status !== 'queued') {
      jobs.delete(id);
    }
  }
}

async function recoverJobFromOutputFile(jobId: string): Promise<ProductionJob | null> {
  const safeId = jobId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) return null;
  const candidates = [
    `mr-meer-official-landscape-${safeId}`,
    `mr-meer-official-short-${safeId}`,
  ];
  for (const baseSlug of candidates) {
    const mp4Name = `${baseSlug}.mp4`;
    const mp4Path = path.join(OUTPUT_DIR, mp4Name);
    try {
      const stat = await fs.stat(mp4Path);
      if (stat.size < 100_000) continue;
      const metaPath = path.join(OUTPUT_DIR, `${baseSlug}.meta.json`);
      try {
        const rawMeta = await fs.readFile(metaPath, 'utf8');
        const parsed = JSON.parse(rawMeta) as ProductionJob;
        if (parsed?.id === safeId && parsed.videoUrl) {
          return parsed;
        }
      } catch {
        // build metadata from probe + file timestamp
      }
      const probe = await probeMedia(mp4Path);
      const thumbName = `${baseSlug}-thumb.jpg`;
      const hasThumb = fsSync.existsSync(path.join(OUTPUT_DIR, thumbName));
      const isLandscape = baseSlug.includes('landscape') || probe.width > probe.height;
      const isAnimalRain = safeId === 'eceb3d6b' || (!isLandscape && probe.durationSec > 38);
      const archiveTime = isLandscape ? stat.mtime.toISOString() : '2026-12-01T00:00:00.000Z';
      const recovered: ProductionJob = {
        id: safeId,
        mode: 'faceless',
        title: isLandscape
          ? 'Antimatter — 62 Trillion Dollar Per Gram: Sona, Heera Aur Platinum Sab Bekar!'
          : isAnimalRain
          ? 'Aisi Barish Jisme Aasman Se Machliyan Aur Mendak Girte Hain — Aur Yeh Sach Mein Hota Hai!'
          : 'Kya Ungliyan Chatkhane Se Sach Mein Gathiya (Arthritis) Hota Hai?',
        categoryName: isLandscape
          ? 'Science, Space & Tech · ZemTV Documentary'
          : isAnimalRain
          ? 'Facts & Mysteries · Cinema Short'
          : 'Facts & Mysteries · 3D Short',
        format: probe.height > probe.width ? '9:16' : '16:9',
        status: 'completed',
        progress: 100,
        stage: 'Verified & Ready',
        logs: [`[${stat.mtime.toLocaleTimeString()}] Recovered verified ${probe.durationSec.toFixed(1)}s MP4 from disk.`],
        createdAt: archiveTime,
        completedAt: archiveTime,
        videoUrl: `/outputs/${mp4Name}`,
        thumbnailUrl: hasThumb ? `/outputs/${thumbName}` : undefined,
        downloadName: mp4Name,
        probe,
      };
      return recovered;
    } catch {
      // try next candidate
    }
  }
  return null;
}

async function loadJobsFromDisk() {
  try {
    const raw = await fs.readFile(JOBS_DB_PATH, 'utf8');
    const arr = JSON.parse(raw) as ProductionJob[];
    for (const j of arr) {
      if (j?.id) {
        if (j.status === 'running' || j.status === 'queued' || (j.status === 'failed' && j.error === 'Server restarted during render.')) {
          continue; // never leave stale interrupted placeholders blocking Studio preview
        } else if (j.status === 'completed' && j.videoUrl) {
          const mp4OnDisk = path.join(OUTPUT_DIR, path.basename(j.videoUrl));
          if (!fsSync.existsSync(mp4OnDisk) || fsSync.statSync(mp4OnDisk).size < 100_000) {
            continue; // skip stale record whose MP4 no longer exists on disk
          }
        }
        jobs.set(j.id, j);
      }
    }
  } catch {
    // fresh store
  }

  try {
    const outFiles = await fs.readdir(OUTPUT_DIR);
    for (const f of outFiles) {
      const m = f.match(/^mr-meer-official-(?:short|landscape)-([a-zA-Z0-9_-]+)\.mp4$/);
      if (!m) continue;
      const id = m[1];
      if (jobs.has(id) && jobs.get(id)?.status === 'completed') continue;
      const rec = await recoverJobFromOutputFile(id);
      if (rec) {
        jobs.set(id, rec);
      }
    }
  } catch {
    // ignore scan error
  }
}

async function saveJobsToDisk() {
  try {
    const list = Array.from(jobs.values())
      .sort((a, b) => (b.completedAt || b.createdAt).localeCompare(a.completedAt || a.createdAt))
      .slice(0, 30);
    await fs.writeFile(JOBS_DB_PATH, JSON.stringify(list, null, 2), 'utf8');
  } catch {
    // ignore write error
  }
}

await loadJobsFromDisk();
await saveJobsToDisk();

function createJobRecord(
  mode: ProductionJob['mode'],
  title: string,
  categoryName: string,
  format: VideoFormat
): ProductionJob {
  const id = crypto.randomBytes(4).toString('hex');
  const job: ProductionJob = {
    id,
    mode,
    title,
    categoryName,
    format,
    status: 'running',
    progress: 4,
    stage: 'Initializing',
    logs: [`[${new Date().toLocaleTimeString()}] Job ${id} started (${mode})`],
    createdAt: new Date().toISOString(),
  };
  jobs.set(id, job);
  void saveJobsToDisk();
  return job;
}

function makeUpdater(job: ProductionJob) {
  return (progress: number, stage: string, message?: string) => {
    job.progress = Math.max(job.progress, Math.min(100, progress));
    job.stage = stage;
    if (message) {
      job.logs = [...job.logs.slice(-40), `[${new Date().toLocaleTimeString()}] ${message}`];
    }
  };
}

async function resolveInputVideo(
  file: Express.Multer.File | undefined,
  videoUrl: string | undefined,
  workDir: string
): Promise<string> {
  if (file?.path) {
    const ext = path.extname(file.originalname || '') || '.mp4';
    const dest = path.join(workDir, `source_upload${ext}`);
    await fs.rename(file.path, dest);
    return dest;
  }
  if (videoUrl && /^https?:\/\//i.test(videoUrl.trim())) {
    const cleanUrl = videoUrl.trim();
    const dest = path.join(workDir, 'source_url.mp4');
    const ok = await downloadFile(cleanUrl, dest, 120 * 1024 * 1024);
    if (ok) {
      return dest;
    }
    throw new Error(
      'Direct video download from that link was blocked or is an HTML page. Please upload the MP4/WebM clip file directly.'
    );
  }
  throw new Error('Please upload a video clip or provide a direct downloadable MP4/WebM URL.');
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  app.use(express.json({ limit: '10mb' }));

  registerVirtualPhoneRoutes(app, {
    outputDir: OUTPUT_DIR,
    workRoot: WORK_ROOT,
    uploadDir: UPLOAD_DIR,
  });

  registerCloudBrowserRoutes(app, server, {
    workRoot: WORK_ROOT,
  });

  registerKaliOperatorRoutes(app, {
    workRoot: WORK_ROOT,
  });

  registerTorBrowserRoutes(app, server, {
    workRoot: WORK_ROOT,
  });

  registerHorrorMultiplayer(server);

  const driveUploads = new Map<string, DriveUploadStatus>();

  app.get('/outputs/:filename', async (req, res) => {
    const safeName = path.basename(req.params.filename);
    const fullPath = path.join(OUTPUT_DIR, safeName);
    try {
      const stat = await fs.stat(fullPath);
      const fileSize = stat.size;
      const ext = path.extname(safeName).toLowerCase();
      const contentType =
        ext === '.mp4'
          ? 'video/mp4'
          : ext === '.apk'
          ? 'application/vnd.android.package-archive'
          : ext === '.jpg' || ext === '.jpeg'
          ? 'image/jpeg'
          : ext === '.png'
          ? 'image/png'
          : ext === '.html'
          ? 'text/html; charset=utf-8'
          : 'application/octet-stream';

      const isDownload = req.query.download === '1';
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Type', isDownload ? 'application/octet-stream' : contentType);
      if (isDownload) {
        res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'no-store');
      }

      if (req.method === 'HEAD') {
        res.setHeader('Content-Length', String(fileSize));
        res.status(200).end();
        return;
      }

      const rangeHeader = req.headers.range;
      if (rangeHeader) {
        const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
        if (!match) {
          res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
          return;
        }
        const start = match[1] ? Number(match[1]) : 0;
        const maxChunk = 12 * 1024 * 1024;
        const requestedEnd = match[2] ? Number(match[2]) : Math.min(fileSize - 1, start + maxChunk - 1);
        const end = Math.min(fileSize - 1, requestedEnd);
        if (start >= fileSize || start > end) {
          res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
          return;
        }
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
        res.setHeader('Content-Length', String(end - start + 1));
        fsSync.createReadStream(fullPath, { start, end }).pipe(res);
        return;
      }

      res.setHeader('Content-Length', String(fileSize));
      fsSync.createReadStream(fullPath).pipe(res);
    } catch {
      res.status(404).json({ error: 'Output file not found.' });
    }
  });

  app.post('/api/drive/upload', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const verified = await verifyGoogleDriveBearerToken(authHeader);

      const { jobId } = req.body as { jobId?: string };
      if (!jobId) {
        res.status(400).json({ error: 'jobId is required.' });
        return;
      }

      const job = jobs.get(jobId);
      if (!job || !job.videoUrl) {
        res.status(404).json({ error: 'Completed render job not found.' });
        return;
      }

      const videoPath = path.join(OUTPUT_DIR, path.basename(job.videoUrl));
      await fs.access(videoPath);
      const videoStat = await fs.stat(videoPath);
      const thumbPath = job.thumbnailUrl ? path.join(OUTPUT_DIR, path.basename(job.thumbnailUrl)) : undefined;

      const uploadId = crypto.randomBytes(4).toString('hex');
      const uploadRecord: DriveUploadStatus = {
        uploadId,
        jobId: job.id,
        status: 'running',
        progress: 1,
        stage: 'Authenticating with Google Drive...',
        bytesUploaded: 0,
        totalBytes: videoStat.size,
        folderName: 'Mr Meerz Official Videos',
        userEmail: verified.email,
      };
      driveUploads.set(uploadId, uploadRecord);
      res.json({ upload: uploadRecord });

      (async () => {
        try {
          const result = await uploadRenderArtifactsToDrive({
            accessToken: verified.accessToken,
            userEmail: verified.email,
            videoPath,
            thumbPath,
            driveTitle: job.title,
            jobId: job.id,
            onProgress: (patch) => {
              Object.assign(uploadRecord, patch);
            },
          });
          uploadRecord.status = 'completed';
          uploadRecord.progress = 100;
          uploadRecord.stage = 'Uploaded to Google Drive';
          uploadRecord.driveVideoId = result.driveVideoId;
          uploadRecord.driveVideoUrl = result.driveVideoUrl;
          uploadRecord.driveVideoDownloadUrl = result.driveVideoDownloadUrl;
          uploadRecord.driveThumbId = result.driveThumbId;
          uploadRecord.driveThumbUrl = result.driveThumbUrl;

          job.driveVideoUrl = result.driveVideoUrl;
          job.driveVideoDownloadUrl = result.driveVideoDownloadUrl;
          job.driveThumbUrl = result.driveThumbUrl;
          await saveJobsToDisk();
        } catch (err) {
          uploadRecord.status = 'failed';
          uploadRecord.stage = 'Upload Failed';
          uploadRecord.error = err instanceof Error ? err.message : String(err);
        }
      })();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Drive upload authorization failed.';
      const code = /expired|unauthorized|missing/i.test(msg) ? 401 : 500;
      res.status(code).json({ error: msg });
    }
  });

  app.get('/api/drive/upload/:uploadId', (req, res) => {
    const record = driveUploads.get(req.params.uploadId);
    if (!record) {
      res.status(404).json({ error: 'Drive upload task not found.' });
      return;
    }
    res.json({ upload: record });
  });

  app.post('/api/drive/upload-game', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const verified = await verifyGoogleDriveBearerToken(authHeader);
      const safeName = 'modi-mumbai-streets-3d-definitive.html';
      const localPath = path.join(OUTPUT_DIR, safeName);
      await fs.access(localPath);
      const uploaded = await uploadGameFileToDrive({
        accessToken: verified.accessToken,
        userEmail: verified.email,
        localPath,
        driveFileName: safeName,
        folderName: 'Modi Mumbai Streets 3D',
      });
      res.json({ uploaded });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Drive upload failed.';
      const code = /expired|unauthorized|missing/i.test(msg) ? 401 : 500;
      res.status(code).json({ error: msg });
    }
  });

  app.get('/api/categories', (_req, res) => {
    res.json({ categories: CATEGORIES });
  });

  app.get('/api/checkpoint', async (_req, res) => {
    const checkpoint = await readStudioCheckpoint();
    res.json({ checkpoint });
  });

  app.post('/api/checkpoint/resume', async (_req, res) => {
    try {
      const checkpoint = await readStudioCheckpoint();
      const proj = checkpoint.activeProject;
      if (!proj) {
        res.status(404).json({ error: 'No saved project checkpoint found to resume.' });
        return;
      }
      if (proj.status === 'completed' && proj.videoUrl) {
        res.json({ resumed: false, alreadyCompleted: true, checkpoint });
        return;
      }
      if (proj.routeEndpoint === '/api/render-knuckle-short') {
        const job = createJobRecord('faceless', proj.topic, proj.categoryName, proj.format);
        const workDir = path.join(WORK_ROOT, job.id);
        await fs.mkdir(workDir, { recursive: true });
        res.json({ resumed: true, job, fromCheckpoint: proj.jobId });
        void (async () => {
          const update = makeUpdater(job);
          try {
            const result = await produceKnuckleArthritisShort({ job, outputDir: OUTPUT_DIR, workDir, updateJob: update });
            job.status = 'completed'; job.progress = 100; job.completedAt = new Date().toISOString();
            job.videoUrl = result.videoUrl; job.thumbnailUrl = result.thumbnailUrl; job.downloadName = result.downloadName; job.probe = result.probe;
            await saveJobMetaSidecar(job); await pruneOldVideoRenders(job.id); await saveJobsToDisk();
          } catch (err) {
            job.status = 'failed'; job.stage = 'Failed'; job.error = err instanceof Error ? err.message : String(err);
            await saveJobsToDisk();
          }
        })();
        return;
      }
      if (proj.routeEndpoint === '/api/render-airpark-short') {
        const job = createJobRecord('faceless', proj.topic, proj.categoryName, proj.format);
        const workDir = path.join(WORK_ROOT, job.id);
        await fs.mkdir(workDir, { recursive: true });
        res.json({ resumed: true, job, fromCheckpoint: proj.jobId });
        void (async () => {
          const update = makeUpdater(job);
          try {
            const result = await produceAirparkShort({ job, outputDir: OUTPUT_DIR, workDir, updateJob: update });
            job.status = 'completed'; job.progress = 100; job.completedAt = new Date().toISOString();
            job.videoUrl = result.videoUrl; job.thumbnailUrl = result.thumbnailUrl; job.downloadName = result.downloadName; job.probe = result.probe;
            await saveJobMetaSidecar(job); await pruneOldVideoRenders(job.id); await saveJobsToDisk();
          } catch (err) {
            job.status = 'failed'; job.stage = 'Failed'; job.error = err instanceof Error ? err.message : String(err);
            await saveJobsToDisk();
          }
        })();
        return;
      }
      if (proj.routeEndpoint === '/api/render-antimatter-landscape') {
        const job = createJobRecord('faceless', proj.topic, proj.categoryName, proj.format);
        const workDir = path.join(WORK_ROOT, job.id);
        await fs.mkdir(workDir, { recursive: true });
        res.json({ resumed: true, job, fromCheckpoint: proj.jobId });
        void (async () => {
          const update = makeUpdater(job);
          try {
            const result = await produceAntimatterLandscape({ job, outputDir: OUTPUT_DIR, workDir, updateJob: update });
            job.status = 'completed'; job.progress = 100; job.completedAt = new Date().toISOString();
            job.videoUrl = result.videoUrl; job.thumbnailUrl = result.thumbnailUrl; job.downloadName = result.downloadName; job.probe = result.probe;
            await saveJobMetaSidecar(job); await pruneOldVideoRenders(job.id); await saveJobsToDisk();
          } catch (err) {
            job.status = 'failed'; job.stage = 'Failed'; job.error = err instanceof Error ? err.message : String(err);
            await saveJobsToDisk();
          }
        })();
        return;
      }
      if (proj.routeEndpoint === '/api/render-deepfake-landscape') {
        const job = createJobRecord('faceless', proj.topic, proj.categoryName, proj.format);
        const workDir = path.join(WORK_ROOT, job.id);
        await fs.mkdir(workDir, { recursive: true });
        res.json({ resumed: true, job, fromCheckpoint: proj.jobId });
        void (async () => {
          const update = makeUpdater(job);
          try {
            const result = await produceDeepfakeLandscape({ job, outputDir: OUTPUT_DIR, workDir, updateJob: update });
            job.status = 'completed'; job.progress = 100; job.completedAt = new Date().toISOString();
            job.videoUrl = result.videoUrl; job.thumbnailUrl = result.thumbnailUrl; job.downloadName = result.downloadName; job.probe = result.probe;
            await saveJobMetaSidecar(job); await pruneOldVideoRenders(job.id); await saveJobsToDisk();
          } catch (err) {
            job.status = 'failed'; job.stage = 'Failed'; job.error = err instanceof Error ? err.message : String(err);
            await saveJobsToDisk();
          }
        })();
        return;
      }
      if (proj.routeEndpoint === '/api/render-fake-guru-short') {
        const existingRunning = Array.from(jobs.values()).find(
          (j) => j.status === 'running' && j.format === '9:16' && j.title.includes('Full Video Channel Par Upload Hai')
        );
        if (existingRunning) {
          res.json({ resumed: true, job: existingRunning, fromCheckpoint: proj.jobId });
          return;
        }
        const job = createJobRecord('faceless', proj.topic, proj.categoryName, '9:16');
        const workDir = path.join(WORK_ROOT, job.id);
        await fs.mkdir(workDir, { recursive: true });
        res.json({ resumed: true, job, fromCheckpoint: proj.jobId });
        void (async () => {
          const update = makeUpdater(job);
          try {
            const result = await produceFakeGuruHookShort({ job, outputDir: OUTPUT_DIR, workDir, updateJob: update });
            job.status = 'completed'; job.progress = 100; job.completedAt = new Date().toISOString();
            job.videoUrl = result.videoUrl; job.thumbnailUrl = result.thumbnailUrl; job.downloadName = result.downloadName; job.probe = result.probe;
            await saveJobMetaSidecar(job); await pruneOldVideoRenders(job.id, '293b10f8'); await saveJobsToDisk();
          } catch (err) {
            job.status = 'failed'; job.stage = 'Failed'; job.error = err instanceof Error ? err.message : String(err);
            await saveJobsToDisk();
          }
        })();
        return;
      }
      if (proj.routeEndpoint === '/api/render-fake-guru-landscape') {
        const existingRunning = Array.from(jobs.values()).find(
          (j) => j.status === 'running' && j.title.includes('Fake Online Wealth Gurus')
        );
        if (existingRunning) {
          res.json({ resumed: true, job: existingRunning, fromCheckpoint: proj.jobId });
          return;
        }
        const job = createJobRecord('faceless', proj.topic, proj.categoryName, proj.format);
        const workDir = path.join(WORK_ROOT, job.id);
        await fs.mkdir(workDir, { recursive: true });
        res.json({ resumed: true, job, fromCheckpoint: proj.jobId });
        void (async () => {
          const update = makeUpdater(job);
          try {
            const result = await produceFakeGuruLandscape({ job, outputDir: OUTPUT_DIR, workDir, updateJob: update });
            job.status = 'completed'; job.progress = 100; job.completedAt = new Date().toISOString();
            job.videoUrl = result.videoUrl; job.thumbnailUrl = result.thumbnailUrl; job.downloadName = result.downloadName; job.probe = result.probe;
            await saveJobMetaSidecar(job); await pruneOldVideoRenders(job.id); await saveJobsToDisk();
          } catch (err) {
            job.status = 'failed'; job.stage = 'Failed'; job.error = err instanceof Error ? err.message : String(err);
            await saveJobsToDisk();
          }
        })();
        return;
      }
      if (proj.routeEndpoint === '/api/render-sheedi-balochistan-landscape') {
        const existingRunning = Array.from(jobs.values()).find(
          (j) => j.status === 'running' && j.title.includes('African Log Balochistan')
        );
        if (existingRunning) {
          res.json({ resumed: true, job: existingRunning, fromCheckpoint: proj.jobId });
          return;
        }
        const job = createJobRecord('faceless', proj.topic, proj.categoryName, proj.format);
        const workDir = path.join(WORK_ROOT, job.id);
        await fs.mkdir(workDir, { recursive: true });
        res.json({ resumed: true, job, fromCheckpoint: proj.jobId });
        void (async () => {
          const update = makeUpdater(job);
          try {
            const result = await produceSheediBalochistanLandscape({ job, outputDir: OUTPUT_DIR, workDir, updateJob: update });
            job.status = 'completed'; job.progress = 100; job.completedAt = new Date().toISOString();
            job.videoUrl = result.videoUrl; job.thumbnailUrl = result.thumbnailUrl; job.downloadName = result.downloadName; job.probe = result.probe;
            await saveJobMetaSidecar(job); await pruneOldVideoRenders(job.id); await saveJobsToDisk();
          } catch (err) {
            job.status = 'failed'; job.stage = 'Failed'; job.error = err instanceof Error ? err.message : String(err);
            await saveJobsToDisk();
          }
        })();
        return;
      }
      if (proj.routeEndpoint === '/api/render-youtube-algo-landscape') {
        const existingRunning = Array.from(jobs.values()).find(
          (j) => j.status === 'running' && j.title.includes('Watch Time')
        );
        if (existingRunning) {
          res.json({ resumed: true, job: existingRunning, fromCheckpoint: proj.jobId });
          return;
        }
        const job = createJobRecord('faceless', proj.topic, proj.categoryName, proj.format);
        const workDir = path.join(WORK_ROOT, job.id);
        await fs.mkdir(workDir, { recursive: true });
        res.json({ resumed: true, job, fromCheckpoint: proj.jobId });
        void (async () => {
          const update = makeUpdater(job);
          try {
            const result = await produceYoutubeAlgoLandscape({ job, outputDir: OUTPUT_DIR, workDir, updateJob: update });
            job.status = 'completed'; job.progress = 100; job.completedAt = new Date().toISOString();
            job.videoUrl = result.videoUrl; job.thumbnailUrl = result.thumbnailUrl; job.downloadName = result.downloadName; job.probe = result.probe;
            await saveJobMetaSidecar(job); await pruneOldVideoRenders(job.id); await saveJobsToDisk();
          } catch (err) {
            job.status = 'failed'; job.stage = 'Failed'; job.error = err instanceof Error ? err.message : String(err);
            await saveJobsToDisk();
          }
        })();
        return;
      }
      if (proj.routeEndpoint === '/api/render-bulletproof-glass-short') {
        const job = createJobRecord('faceless', proj.topic, proj.categoryName, '9:16');
        const workDir = path.join(WORK_ROOT, job.id);
        await fs.mkdir(workDir, { recursive: true });
        res.json({ resumed: true, job, fromCheckpoint: proj.jobId });
        void (async () => {
          const update = makeUpdater(job);
          try {
            const result = await produceBulletproofGlassShort({ job, outputDir: OUTPUT_DIR, workDir, updateJob: update });
            job.status = 'completed'; job.progress = 100; job.completedAt = new Date().toISOString();
            job.videoUrl = result.videoUrl; job.thumbnailUrl = result.thumbnailUrl; job.downloadName = result.downloadName; job.probe = result.probe;
            await saveJobMetaSidecar(job); await pruneOldVideoRenders(job.id); await saveJobsToDisk();
          } catch (err) {
            job.status = 'failed'; job.stage = 'Failed'; job.error = err instanceof Error ? err.message : String(err);
            await saveJobsToDisk();
          }
        })();
        return;
      }
      // Default resume to Animal Rain / Cinema Short pipeline reusing .tts_cached + cached real clips
      const job = createJobRecord('faceless', proj.topic, proj.categoryName, proj.format);
      const workDir = path.join(WORK_ROOT, job.id);
      await fs.mkdir(workDir, { recursive: true });
      res.json({ resumed: true, job, fromCheckpoint: proj.jobId });
      void (async () => {
        const update = makeUpdater(job);
        try {
          const result = await produceAnimalRainShort({ job, outputDir: OUTPUT_DIR, workDir, updateJob: update });
          job.status = 'completed'; job.progress = 100; job.completedAt = new Date().toISOString();
          job.videoUrl = result.videoUrl; job.thumbnailUrl = result.thumbnailUrl; job.downloadName = result.downloadName; job.probe = result.probe;
          await saveJobMetaSidecar(job); await pruneOldVideoRenders(job.id); await saveJobsToDisk();
        } catch (err) {
          job.status = 'failed'; job.stage = 'Failed'; job.error = err instanceof Error ? err.message : String(err);
          await saveJobsToDisk();
        }
      })();
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to resume checkpoint.' });
    }
  });

  app.get('/api/jobs', (_req, res) => {
    const list = Array.from(jobs.values())
      .filter((j) => {
        if (j.status !== 'completed') return true;
        if (!j.videoUrl) return false;
        const p = path.join(OUTPUT_DIR, path.basename(j.videoUrl));
        return fsSync.existsSync(p) && fsSync.statSync(p).size >= 100_000;
      })
      .sort((a, b) => {
        const aActive = a.status === 'running' || a.status === 'queued' ? 1 : 0;
        const bActive = b.status === 'running' || b.status === 'queued' ? 1 : 0;
        if (aActive !== bActive) return bActive - aActive;
        return (b.completedAt || b.createdAt).localeCompare(a.completedAt || a.createdAt);
      });
    res.json({ jobs: list });
  });

  app.get('/api/jobs/:id', (req, res) => {
    const job = jobs.get(req.params.id);
    if (!job) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }
    res.json({ job });
  });

  app.post('/api/jobs/:id/mirror', async (req, res) => {
    const job = jobs.get(req.params.id);
    if (!job) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }
    if (job.status !== 'completed' || !job.videoUrl) {
      res.status(400).json({ error: 'Video must finish rendering before mirroring.' });
      return;
    }
    const url = await ensureJobMirror(job);
    if (!url) {
      res.status(502).json({ error: 'Mirror host temporarily unavailable. Please try again.' });
      return;
    }
    res.json({ job, mirrorPageUrl: url, mirrorHostName: job.mirrorHostName });
  });

  app.post('/api/ideas', async (req, res) => {
    try {
      const { categoryId, customCategoryName, topic, durationTarget, excludeHeadlines } =
        req.body as {
          categoryId?: number;
          customCategoryName?: string;
          topic?: string;
          durationTarget?: string;
          excludeHeadlines?: string[];
        };

      if (!topic || !topic.trim()) {
        res.status(400).json({ error: 'Video topic is required.' });
        return;
      }

      const category = CATEGORIES.find((c) => c.id === Number(categoryId || 1)) ?? CATEGORIES[0];
      const ideas = await generateTenIdeas({
        category,
        customCategoryName,
        topic: topic.trim(),
        durationTarget: (durationTarget || '90 seconds').trim(),
        excludeHeadlines: Array.isArray(excludeHeadlines) ? excludeHeadlines : [],
      });
      res.json({ ideas, category });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate ideas.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/produce', async (req, res) => {
    try {
      const {
        categoryId,
        customCategoryName,
        topic,
        format,
        durationTarget,
        selectedIdeas,
        thumbAssetName,
        scriptOverride,
      } = req.body as {
        categoryId?: number;
        customCategoryName?: string;
        topic?: string;
        format?: VideoFormat;
        durationTarget?: string;
        selectedIdeas?: OutlineIdea[];
        thumbAssetName?: string;
        scriptOverride?: FacelessScriptPlan;
      };

      if (!topic?.trim() || !Array.isArray(selectedIdeas) || selectedIdeas.length === 0) {
        res.status(400).json({ error: 'Topic and at least one selected outline item are required.' });
        return;
      }

      const category = CATEGORIES.find((c) => c.id === Number(categoryId || 1)) ?? CATEGORIES[0];
      const effectiveCatName =
        category.id === 7 && customCategoryName?.trim()
          ? customCategoryName.trim()
          : category.name;
      const vidFormat: VideoFormat = format === '9:16' ? '9:16' : '16:9';
      const job = createJobRecord('faceless', topic.trim(), effectiveCatName, vidFormat);
      const workDir = path.join(WORK_ROOT, job.id);
      await fs.mkdir(workDir, { recursive: true });

      let thumbBgOverride: string | undefined;
      if (typeof thumbAssetName === 'string' && thumbAssetName.trim()) {
        const assetsDir = path.resolve(process.cwd(), 'src', 'assets', 'images');
        const cand = path.resolve(assetsDir, path.basename(thumbAssetName.trim()));
        if (cand.startsWith(assetsDir + path.sep)) {
          await fs.access(cand).then(() => { thumbBgOverride = cand; }).catch(() => {});
        }
      }

      res.json({ job });

      // Run full FFmpeg + TTS + Stock pipeline asynchronously while client polls live progress
      (async () => {
        const update = makeUpdater(job);
        try {
          const result = await produceFacelessVideo({
            job,
            category,
            customCategoryName,
            topic: topic.trim(),
            format: vidFormat,
            durationTarget: (durationTarget || '90 seconds').trim(),
            selectedIdeas,
            outputDir: OUTPUT_DIR,
            workDir,
            updateJob: update,
            thumbBgOverride,
            scriptOverride,
          });
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = new Date().toISOString();
          job.videoUrl = result.videoUrl;
          job.thumbnailUrl = result.thumbnailUrl;
          job.downloadName = result.downloadName;
          job.probe = result.probe;
          await saveJobMetaSidecar(job);
          await pruneOldVideoRenders(job.id);
          await saveJobsToDisk();
        } catch (err) {
          job.status = 'failed';
          job.stage = 'Failed';
          job.error = err instanceof Error ? err.message : String(err);
          job.logs = [...job.logs, `ERROR: ${job.error}`];
          await saveJobsToDisk();
        }
      })();
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start job.' });
    }
  });

  app.post('/api/render-knuckle-short', async (_req, res) => {
    try {
      const job = createJobRecord(
        'faceless',
        'Kya Ungliyan Chatkhane Se Sach Mein Gathiya (Arthritis) Hota Hai?',
        'Facts & Mysteries · 3D Short',
        '9:16'
      );
      const workDir = path.join(WORK_ROOT, job.id);
      await fs.mkdir(workDir, { recursive: true });
      res.json({ job });

      (async () => {
        const update = makeUpdater(job);
        try {
          const result = await produceKnuckleArthritisShort({
            job,
            outputDir: OUTPUT_DIR,
            workDir,
            updateJob: update,
          });
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = new Date().toISOString();
          job.videoUrl = result.videoUrl;
          job.thumbnailUrl = result.thumbnailUrl;
          job.downloadName = result.downloadName;
          job.probe = result.probe;
          await saveJobMetaSidecar(job);
          await pruneOldVideoRenders(job.id);
          await saveJobsToDisk();
        } catch (err) {
          job.status = 'failed';
          job.stage = 'Failed';
          job.error = err instanceof Error ? err.message : String(err);
          job.logs = [...job.logs, `ERROR: ${job.error}`];
          await saveJobsToDisk();
        }
      })();
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start 3D Short render.' });
    }
  });

  app.post('/api/render-animal-rain-short', async (_req, res) => {
    try {
      const job = createJobRecord(
        'faceless',
        'Aisi Barish Jisme Aasman Se Machliyan Aur Mendak Girte Hain — Aur Yeh Sach Mein Hota Hai!',
        'Facts & Mysteries · Cinema Short',
        '9:16'
      );
      const workDir = path.join(WORK_ROOT, job.id);
      await fs.mkdir(workDir, { recursive: true });
      res.json({ job });

      (async () => {
        const update = makeUpdater(job);
        try {
          const result = await produceAnimalRainShort({
            job,
            outputDir: OUTPUT_DIR,
            workDir,
            updateJob: update,
          });
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = new Date().toISOString();
          job.videoUrl = result.videoUrl;
          job.thumbnailUrl = result.thumbnailUrl;
          job.downloadName = result.downloadName;
          job.probe = result.probe;
          await saveJobMetaSidecar(job);
          await pruneOldVideoRenders(job.id);
          await saveJobsToDisk();
        } catch (err) {
          job.status = 'failed';
          job.stage = 'Failed';
          job.error = err instanceof Error ? err.message : String(err);
          job.logs = [...job.logs, `ERROR: ${job.error}`];
          await saveProjectCheckpoint({
            jobId: job.id,
            topic: job.title,
            categoryName: job.categoryName,
            format: '9:16',
            targetDurationLabel: '40–60s',
            routeEndpoint: '/api/render-animal-rain-short',
            status: 'failed',
            progress: job.progress,
            stage: job.stage,
            completedSteps: [],
            nextStep: 'Resume on "continue video making" (cached voice beats & HD clips preserved)',
            beatCount: 7,
            completedBeats: [],
            workDir,
            error: job.error,
            updatedAt: new Date().toISOString(),
          });
          await saveJobsToDisk();
        }
      })();
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start Animal Rain Short render.' });
    }
  });

  app.post('/api/render-airpark-short', async (_req, res) => {
    try {
      const job = createJobRecord(
        'faceless',
        'Ek Aisa Gaon Jahan Har Ghar Ke Saath Apna Private Airplane Hota Hai — Sadkon Par Gaadi Nahi Jahaz Chalte Hain!',
        'Facts & Mysteries · Cinema Short',
        '9:16'
      );
      const workDir = path.join(WORK_ROOT, job.id);
      await fs.mkdir(workDir, { recursive: true });
      res.json({ job });

      (async () => {
        const update = makeUpdater(job);
        try {
          const result = await produceAirparkShort({
            job,
            outputDir: OUTPUT_DIR,
            workDir,
            updateJob: update,
          });
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = new Date().toISOString();
          job.videoUrl = result.videoUrl;
          job.thumbnailUrl = result.thumbnailUrl;
          job.downloadName = result.downloadName;
          job.probe = result.probe;
          await saveJobMetaSidecar(job);
          await pruneOldVideoRenders(job.id);
          await saveJobsToDisk();
        } catch (err) {
          job.status = 'failed';
          job.stage = 'Failed';
          job.error = err instanceof Error ? err.message : String(err);
          job.logs = [...job.logs, `ERROR: ${job.error}`];
          await saveProjectCheckpoint({
            jobId: job.id,
            topic: job.title,
            categoryName: job.categoryName,
            format: '9:16',
            targetDurationLabel: '44–54s',
            routeEndpoint: '/api/render-airpark-short',
            status: 'failed',
            progress: job.progress,
            stage: job.stage,
            completedSteps: [],
            nextStep: 'Resume on "continue video making" (cached HD clips & progress preserved)',
            beatCount: 7,
            completedBeats: [],
            workDir,
            error: job.error,
            updatedAt: new Date().toISOString(),
          });
          await saveJobsToDisk();
        }
      })();
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start Cameron Airpark Short render.' });
    }
  });

  app.post('/api/render-antimatter-landscape', async (_req, res) => {
    try {
      const job = createJobRecord(
        'faceless',
        'Antimatter — 62 Trillion Dollar Per Gram: Sona, Heera Aur Platinum Sab Bekar!',
        'Science, Space & Tech · ZemTV Documentary',
        '16:9'
      );
      const workDir = path.join(WORK_ROOT, job.id);
      await fs.mkdir(workDir, { recursive: true });
      res.json({ job });

      (async () => {
        const update = makeUpdater(job);
        try {
          const result = await produceAntimatterLandscape({
            job,
            outputDir: OUTPUT_DIR,
            workDir,
            updateJob: update,
          });
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = new Date().toISOString();
          job.videoUrl = result.videoUrl;
          job.thumbnailUrl = result.thumbnailUrl;
          job.downloadName = result.downloadName;
          job.probe = result.probe;
          await saveJobMetaSidecar(job);
          await pruneOldVideoRenders(job.id);
          await saveJobsToDisk();
        } catch (err) {
          job.status = 'failed';
          job.stage = 'Failed';
          job.error = err instanceof Error ? err.message : String(err);
          job.logs = [...job.logs, `ERROR: ${job.error}`];
          await saveProjectCheckpoint({
            jobId: job.id,
            topic: job.title,
            categoryName: job.categoryName,
            format: '16:9',
            targetDurationLabel: '8–9 minutes',
            routeEndpoint: '/api/render-antimatter-landscape',
            status: 'failed',
            progress: job.progress,
            stage: job.stage,
            completedSteps: [],
            nextStep: 'Resume on "continue video making" (cached voice beats & HD clips preserved)',
            beatCount: 25,
            completedBeats: [],
            workDir,
            error: job.error,
            updatedAt: new Date().toISOString(),
          });
          await saveJobsToDisk();
        }
      })();
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start Antimatter Landscape render.' });
    }
  });

  app.post('/api/render-deepfake-landscape', async (_req, res) => {
    try {
      const job = createJobRecord(
        'faceless',
        'AI Aur Deepfakes Ka Agla Khatra — 2027 Tak Kya Aap Apni Hi Aawaz Par Yaqeen Nahi Kar Payenge?',
        'Science, Space & Tech · Dhruv Style Documentary',
        '16:9'
      );
      const workDir = path.join(WORK_ROOT, job.id);
      await fs.mkdir(workDir, { recursive: true });
      res.json({ job });

      (async () => {
        const update = makeUpdater(job);
        try {
          const result = await produceDeepfakeLandscape({
            job,
            outputDir: OUTPUT_DIR,
            workDir,
            updateJob: update,
          });
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = new Date().toISOString();
          job.videoUrl = result.videoUrl;
          job.thumbnailUrl = result.thumbnailUrl;
          job.downloadName = result.downloadName;
          job.probe = result.probe;
          await saveJobMetaSidecar(job);
          await pruneOldVideoRenders(job.id);
          await saveJobsToDisk();
        } catch (err) {
          job.status = 'failed';
          job.stage = 'Failed';
          job.error = err instanceof Error ? err.message : String(err);
          job.logs = [...job.logs, `ERROR: ${job.error}`];
          await saveProjectCheckpoint({
            jobId: job.id,
            topic: job.title,
            categoryName: job.categoryName,
            format: '16:9',
            targetDurationLabel: '8–10 minutes',
            routeEndpoint: '/api/render-deepfake-landscape',
            status: 'failed',
            progress: job.progress,
            stage: job.stage,
            completedSteps: [],
            nextStep: 'Resume on "continue video making" (cached voice beats & HD clips preserved)',
            beatCount: 28,
            completedBeats: [],
            workDir,
            error: job.error,
            updatedAt: new Date().toISOString(),
          });
          await saveJobsToDisk();
        }
      })();
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start Deepfake Landscape render.' });
    }
  });

  app.post('/api/render-youtube-algo-landscape', async (_req, res) => {
    try {
      const existingRunning = Array.from(jobs.values()).find(
        (j) => j.status === 'running' && j.title.includes('Watch Time')
      );
      if (existingRunning) {
        res.json({ job: existingRunning });
        return;
      }
      const job = createJobRecord(
        'faceless',
        'YouTube Algorithm Exposé: Watch Time Kyun Badhaya? — Dark Secrets Jo Chupaye Jate Hain!',
        'YouTube & Tech Exposé · Dhruv Documentary',
        '16:9'
      );
      const workDir = path.join(WORK_ROOT, job.id);
      await fs.mkdir(workDir, { recursive: true });
      res.json({ job });

      (async () => {
        const update = makeUpdater(job);
        try {
          const result = await produceYoutubeAlgoLandscape({
            job,
            outputDir: OUTPUT_DIR,
            workDir,
            updateJob: update,
          });
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = new Date().toISOString();
          job.videoUrl = result.videoUrl;
          job.thumbnailUrl = result.thumbnailUrl;
          job.downloadName = result.downloadName;
          job.probe = result.probe;
          await saveJobMetaSidecar(job);
          await pruneOldVideoRenders(job.id);
          await saveJobsToDisk();
        } catch (err) {
          job.status = 'failed';
          job.stage = 'Failed';
          job.error = err instanceof Error ? err.message : String(err);
          job.logs = [...job.logs, `ERROR: ${job.error}`];
          await saveProjectCheckpoint({
            jobId: job.id,
            topic: job.title,
            categoryName: job.categoryName,
            format: '16:9',
            targetDurationLabel: '8–9.5 minutes',
            routeEndpoint: '/api/render-youtube-algo-landscape',
            status: 'failed',
            progress: job.progress,
            stage: job.stage,
            completedSteps: [],
            nextStep: 'Resume on "continue video making" (cached voice beats, AE cache & HD clips preserved)',
            beatCount: 26,
            completedBeats: [],
            workDir,
            seoPack: YOUTUBE_ALGO_SEO_PACK,
            error: job.error,
            updatedAt: new Date().toISOString(),
          });
          await saveJobsToDisk();
        }
      })();
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start YouTube Algo Landscape render.' });
    }
  });

  app.post('/api/render-fake-guru-landscape', async (_req, res) => {
    try {
      const existingRunning = Array.from(jobs.values()).find(
        (j) => j.status === 'running' && j.title.includes('Fake Online Wealth Gurus')
      );
      if (existingRunning) {
        res.json({ job: existingRunning });
        return;
      }
      const job = createJobRecord(
        'faceless',
        'Fake Online Wealth Gurus Exposé: "Course Becho, Crorepati Bano?" — Internet Ke Jhoote Millionaires Ka Asli Business Model!',
        'Scam & Economy Exposé · Dhruv Documentary',
        '16:9'
      );
      const workDir = path.join(WORK_ROOT, job.id);
      await fs.mkdir(workDir, { recursive: true });
      res.json({ job });

      (async () => {
        const update = makeUpdater(job);
        try {
          const result = await produceFakeGuruLandscape({
            job,
            outputDir: OUTPUT_DIR,
            workDir,
            updateJob: update,
          });
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = new Date().toISOString();
          job.videoUrl = result.videoUrl;
          job.thumbnailUrl = result.thumbnailUrl;
          job.downloadName = result.downloadName;
          job.probe = result.probe;
          await saveJobMetaSidecar(job);
          await pruneOldVideoRenders(job.id);
          await saveJobsToDisk();
        } catch (err) {
          job.status = 'failed';
          job.stage = 'Failed';
          job.error = err instanceof Error ? err.message : String(err);
          job.logs = [...job.logs, `ERROR: ${job.error}`];
          await saveProjectCheckpoint({
            jobId: job.id,
            topic: job.title,
            categoryName: job.categoryName,
            format: '16:9',
            targetDurationLabel: '8–9.5 minutes',
            routeEndpoint: '/api/render-fake-guru-landscape',
            status: 'failed',
            progress: job.progress,
            stage: job.stage,
            completedSteps: [],
            nextStep: 'Resume on "continue video making" (cached voice beats, AE cache & HD clips preserved)',
            beatCount: 26,
            completedBeats: [],
            workDir,
            seoPack: FAKE_GURU_SEO_PACK,
            error: job.error,
            updatedAt: new Date().toISOString(),
          });
          await saveJobsToDisk();
        }
      })();
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start Fake Guru Landscape render.' });
    }
  });

  app.post('/api/render-fake-guru-short', async (_req, res) => {
    try {
      const existingRunning = Array.from(jobs.values()).find(
        (j) => j.status === 'running' && j.format === '9:16' && j.title.includes('Full Video Channel Par Upload Hai')
      );
      if (existingRunning) {
        res.json({ job: existingRunning });
        return;
      }
      const job = createJobRecord(
        'faceless',
        'Fake Wealth Gurus Hook Short: Lamborghini & $50K Profit Ka Asli Sach! (Full Video Channel Par Upload Hai)',
        'Scam & Economy Exposé · YouTube Shorts',
        '9:16'
      );
      const workDir = path.join(WORK_ROOT, job.id);
      await fs.mkdir(workDir, { recursive: true });
      res.json({ job });

      (async () => {
        const update = makeUpdater(job);
        try {
          const result = await produceFakeGuruHookShort({
            job,
            outputDir: OUTPUT_DIR,
            workDir,
            updateJob: update,
          });
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = new Date().toISOString();
          job.videoUrl = result.videoUrl;
          job.thumbnailUrl = result.thumbnailUrl;
          job.downloadName = result.downloadName;
          job.probe = result.probe;
          await saveJobMetaSidecar(job);
          await pruneOldVideoRenders(job.id, '293b10f8');
          await saveJobsToDisk();
        } catch (err) {
          job.status = 'failed';
          job.stage = 'Failed';
          job.error = err instanceof Error ? err.message : String(err);
          job.logs = [...job.logs, `ERROR: ${job.error}`];
          await saveProjectCheckpoint({
            jobId: job.id,
            topic: job.title,
            categoryName: job.categoryName,
            format: '9:16',
            targetDurationLabel: '20–30 seconds',
            routeEndpoint: '/api/render-fake-guru-short',
            status: 'failed',
            progress: job.progress,
            stage: job.stage,
            completedSteps: [],
            nextStep: 'Resume on "continue video making" (cached voice beats & HD clips preserved)',
            beatCount: 3,
            completedBeats: [],
            workDir,
            seoPack: FAKE_GURU_SHORT_SEO_PACK,
            error: job.error,
            updatedAt: new Date().toISOString(),
          });
          await saveJobsToDisk();
        }
      })();
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start Fake Guru Short render.' });
    }
  });

  app.post('/api/render-sheedi-balochistan-landscape', async (_req, res) => {
    try {
      const existingRunning = Array.from(jobs.values()).find(
        (j) => j.status === 'running' && j.title.includes('African Log Balochistan')
      );
      if (existingRunning) {
        res.json({ job: existingRunning });
        return;
      }
      const job = createJobRecord(
        'faceless',
        'African Log Balochistan Kaise Pahunche? — Sheedi & Makrani History, DNA Proof & 1783 Secret!',
        'History & Documentary · Mr Meer Official',
        '16:9'
      );
      const workDir = path.join(WORK_ROOT, job.id);
      await fs.mkdir(workDir, { recursive: true });
      res.json({ job });

      (async () => {
        const update = makeUpdater(job);
        try {
          const result = await produceSheediBalochistanLandscape({
            job,
            outputDir: OUTPUT_DIR,
            workDir,
            updateJob: update,
          });
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = new Date().toISOString();
          job.videoUrl = result.videoUrl;
          job.thumbnailUrl = result.thumbnailUrl;
          job.downloadName = result.downloadName;
          job.probe = result.probe;
          await saveJobMetaSidecar(job);
          await pruneOldVideoRenders(job.id);
          await saveJobsToDisk();
        } catch (err) {
          job.status = 'failed';
          job.stage = 'Failed';
          job.error = err instanceof Error ? err.message : String(err);
          job.logs = [...job.logs, `ERROR: ${job.error}`];
          await saveProjectCheckpoint({
            jobId: job.id,
            topic: job.title,
            categoryName: job.categoryName,
            format: '16:9',
            targetDurationLabel: '8–12 minutes',
            routeEndpoint: '/api/render-sheedi-balochistan-landscape',
            status: 'failed',
            progress: job.progress,
            stage: job.stage,
            completedSteps: [],
            nextStep: 'Resume on "continue video making" (cached voice beats, AE cache & HD clips preserved)',
            beatCount: 26,
            completedBeats: [],
            workDir,
            seoPack: SHEEDI_BALOCHISTAN_SEO_PACK,
            error: job.error,
            updatedAt: new Date().toISOString(),
          });
          await saveJobsToDisk();
        }
      })();
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start Sheedi Balochistan documentary render.' });
    }
  });

  app.post('/api/render-bmw-m5-short', async (_req, res) => {
    try {
      const existingRunning = Array.from(jobs.values()).find(
        (j) => j.status === 'running' && j.format === '9:16' && j.title.includes('BMW M5')
      );
      if (existingRunning) {
        res.json({ job: existingRunning });
        return;
      }
      const job = createJobRecord(
        'faceless',
        'BMW M5: 8 Ghante Nonstop Drift, Mid-Drift Refuel & F1 V10 vs 727 HP G90!',
        'Cars & Engineering Facts · Tactile Shorts',
        '9:16'
      );
      const workDir = path.join(WORK_ROOT, job.id);
      await fs.mkdir(workDir, { recursive: true });
      res.json({ job });

      (async () => {
        const update = makeUpdater(job);
        try {
          const result = await produceBmwM5MayankShort({
            job,
            outputDir: OUTPUT_DIR,
            workDir,
            updateJob: update,
          });
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = new Date().toISOString();
          job.videoUrl = result.videoUrl;
          job.thumbnailUrl = result.thumbnailUrl;
          job.downloadName = result.downloadName;
          job.probe = result.probe;
          await saveJobMetaSidecar(job);
          await pruneOldVideoRenders(job.id, '4a74cdb2');
          await saveJobsToDisk();
        } catch (err) {
          job.status = 'failed';
          job.stage = 'Failed';
          job.error = err instanceof Error ? err.message : String(err);
          job.logs = [...job.logs, `ERROR: ${job.error}`];
          await saveProjectCheckpoint({
            jobId: job.id,
            topic: job.title,
            categoryName: job.categoryName,
            format: '9:16',
            targetDurationLabel: '40–48 seconds',
            routeEndpoint: '/api/render-bmw-m5-short',
            status: 'failed',
            progress: job.progress,
            stage: job.stage,
            completedSteps: [],
            nextStep: 'Resume on "continue video making"',
            beatCount: 5,
            completedBeats: [],
            workDir,
            seoPack: BMW_M5_SHORT_SEO_PACK,
            error: job.error,
            updatedAt: new Date().toISOString(),
          });
          await saveJobsToDisk();
        }
      })();
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start BMW M5 Short render.' });
    }
  });

  app.post('/api/render-soap-bubble-short', async (_req, res) => {
    try {
      const existingRunning = Array.from(jobs.values()).find(
        (j) => j.status === 'running' && j.format === '9:16' && j.title.includes('Sabun Ka Bulbula')
      );
      if (existingRunning) {
        res.json({ job: existingRunning });
        return;
      }
      const job = createJobRecord(
        'faceless',
        'Sabun Ka Bulbula: Bina Rang Ke Rainbow Kaise Banta Hai? (Thin-Film Interference)',
        'Science & Physics · Motion Graphics Shorts',
        '9:16'
      );
      const workDir = path.join(WORK_ROOT, job.id);
      await fs.mkdir(workDir, { recursive: true });
      res.json({ job });

      (async () => {
        const update = makeUpdater(job);
        try {
          const result = await produceSoapBubblePinterestShort({
            job,
            outputDir: OUTPUT_DIR,
            workDir,
            updateJob: update,
          });
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = new Date().toISOString();
          job.videoUrl = result.videoUrl;
          job.thumbnailUrl = result.thumbnailUrl;
          job.downloadName = result.downloadName;
          job.probe = result.probe;
          await saveJobMetaSidecar(job);
          await pruneOldVideoRenders(job.id, '5c24d6dd');
          await saveJobsToDisk();
        } catch (err) {
          job.status = 'failed';
          job.stage = 'Failed';
          job.error = err instanceof Error ? err.message : String(err);
          job.logs = [...job.logs, `ERROR: ${job.error}`];
          await saveProjectCheckpoint({
            jobId: job.id,
            topic: job.title,
            categoryName: job.categoryName,
            format: '9:16',
            targetDurationLabel: '42–50 seconds',
            routeEndpoint: '/api/render-soap-bubble-short',
            status: 'failed',
            progress: job.progress,
            stage: job.stage,
            completedSteps: [],
            nextStep: 'Resume on "continue video making"',
            beatCount: 6,
            completedBeats: [],
            workDir,
            seoPack: SOAP_BUBBLE_SHORT_SEO_PACK,
            error: job.error,
            updatedAt: new Date().toISOString(),
          });
          await saveJobsToDisk();
        }
      })();
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start Soap Bubble Short render.' });
    }
  });

  app.post('/api/render-mr-meer-journey-short', async (_req, res) => {
    try {
      const existingRunning = Array.from(jobs.values()).find(
        (j) => j.status === 'running' && j.format === '9:16' && j.title.includes('Mr Meer —')
      );
      if (existingRunning) {
        res.json({ job: existingRunning });
        return;
      }
      const job = createJobRecord(
        'faceless',
        'Main Hoon Mr Meer — Ek Chhote Creator Ka Bada Sapna! (Meer Automation)',
        'Creator Story & Motivation · Premiere Shorts',
        '9:16'
      );
      const workDir = path.join(WORK_ROOT, job.id);
      await fs.mkdir(workDir, { recursive: true });
      res.json({ job });

      (async () => {
        const update = makeUpdater(job);
        try {
          const result = await produceMrMeerJourneyShort({
            job,
            outputDir: OUTPUT_DIR,
            workDir,
            updateJob: update,
          });
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = new Date().toISOString();
          job.videoUrl = result.videoUrl;
          job.thumbnailUrl = result.thumbnailUrl;
          job.downloadName = result.downloadName;
          job.probe = result.probe;
          await saveJobMetaSidecar(job);
          await pruneOldVideoRenders(job.id);
          await saveJobsToDisk();
        } catch (err) {
          job.status = 'failed';
          job.stage = 'Failed';
          job.error = err instanceof Error ? err.message : String(err);
          job.logs = [...job.logs, `ERROR: ${job.error}`];
          await saveProjectCheckpoint({
            jobId: job.id,
            topic: job.title,
            categoryName: job.categoryName,
            format: '9:16',
            targetDurationLabel: '52–58 seconds',
            routeEndpoint: '/api/render-mr-meer-journey-short',
            status: 'failed',
            progress: job.progress,
            stage: job.stage,
            completedSteps: [],
            nextStep: 'Resume on "continue video making"',
            beatCount: 6,
            completedBeats: [],
            workDir,
            seoPack: MR_MEER_JOURNEY_SEO_PACK,
            error: job.error,
            updatedAt: new Date().toISOString(),
          });
          await saveJobsToDisk();
        }
      })();
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start Mr Meer Journey Short render.' });
    }
  });

  app.post('/api/render-bulletproof-glass-short', async (_req, res) => {
    try {
      const existingRunning = Array.from(jobs.values()).find(
        (j) => j.status === 'running' && j.format === '9:16' && j.title.includes('Bulletproof Glass')
      );
      if (existingRunning) {
        res.json({ job: existingRunning });
        return;
      }
      const job = createJobRecord(
        'faceless',
        'Bulletproof Glass Layers Mystery — Ek Patla Sheesha AK-47 Ki Goli Kaise Rok Leta Hai?',
        'Science & Engineering · BehindIt 3D Short',
        '9:16'
      );
      const workDir = path.join(WORK_ROOT, job.id);
      await fs.mkdir(workDir, { recursive: true });
      res.json({ job });

      (async () => {
        const update = makeUpdater(job);
        try {
          const result = await produceBulletproofGlassShort({
            job,
            outputDir: OUTPUT_DIR,
            workDir,
            updateJob: update,
          });
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = new Date().toISOString();
          job.videoUrl = result.videoUrl;
          job.thumbnailUrl = result.thumbnailUrl;
          job.downloadName = result.downloadName;
          job.probe = result.probe;
          await saveJobMetaSidecar(job);
          await pruneOldVideoRenders(job.id);
          await saveJobsToDisk();
        } catch (err) {
          job.status = 'failed';
          job.stage = 'Failed';
          job.error = err instanceof Error ? err.message : String(err);
          job.logs = [...job.logs, `ERROR: ${job.error}`];
          await saveProjectCheckpoint({
            jobId: job.id,
            topic: job.title,
            categoryName: job.categoryName,
            format: '9:16',
            targetDurationLabel: '42–50 seconds',
            routeEndpoint: '/api/render-bulletproof-glass-short',
            status: 'failed',
            progress: job.progress,
            stage: job.stage,
            completedSteps: [],
            nextStep: 'Resume on "continue video making"',
            beatCount: 6,
            completedBeats: [],
            workDir,
            seoPack: BULLETPROOF_GLASS_SEO_PACK,
            error: job.error,
            updatedAt: new Date().toISOString(),
          });
          await saveJobsToDisk();
        }
      })();
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start Bulletproof Glass 3D Short render.' });
    }
  });

  app.post('/api/auto-dub', upload.single('video'), async (req, res) => {
    try {
      const videoUrl = typeof req.body?.videoUrl === 'string' ? req.body.videoUrl : undefined;
      const title =
        typeof req.body?.title === 'string' && req.body.title.trim()
          ? req.body.title.trim()
          : req.file?.originalname || 'Auto-Dub Video';

      const job = createJobRecord('autodub', title, 'Auto-Dub Override', '16:9');
      const workDir = path.join(WORK_ROOT, job.id);
      await fs.mkdir(workDir, { recursive: true });

      const sourcePath = await resolveInputVideo(req.file, videoUrl, workDir);
      res.json({ job });

      (async () => {
        const update = makeUpdater(job);
        try {
          const result = await produceAutoDubVideo({
            job,
            sourceVideoPath: sourcePath,
            outputDir: OUTPUT_DIR,
            workDir,
            updateJob: update,
          });
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = new Date().toISOString();
          job.videoUrl = result.videoUrl;
          job.thumbnailUrl = result.thumbnailUrl;
          job.downloadName = result.downloadName;
          job.probe = result.probe;
          await saveJobsToDisk();
        } catch (err) {
          job.status = 'failed';
          job.stage = 'Failed';
          job.error = err instanceof Error ? err.message : String(err);
          job.logs = [...job.logs, `ERROR: ${job.error}`];
          await saveJobsToDisk();
        }
      })();
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid Auto-Dub input.' });
    }
  });

  app.post('/api/reaction/research', async (req, res) => {
    try {
      const { topicOrUrl, notes } = req.body as { topicOrUrl?: string; notes?: string };
      if (!topicOrUrl?.trim()) {
        res.status(400).json({ error: 'Topic, drama name, or video link is required for research.' });
        return;
      }
      const research = await researchTopicForReaction({
        topicOrUrl: topicOrUrl.trim(),
        notes: notes?.trim(),
      });
      res.json({ research });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Research failed.' });
    }
  });

  app.post('/api/reaction/produce', upload.single('video'), async (req, res) => {
    try {
      const videoUrl = typeof req.body?.videoUrl === 'string' ? req.body.videoUrl : undefined;
      const researchRaw = req.body?.research;
      const topicOrUrl =
        typeof req.body?.topicOrUrl === 'string' ? req.body.topicOrUrl : 'Viral Reaction Video';

      let research: ReactionResearchResult;
      if (typeof researchRaw === 'string' && researchRaw.trim()) {
        research = JSON.parse(researchRaw) as ReactionResearchResult;
      } else {
        research = await researchTopicForReaction({ topicOrUrl });
      }

      const job = createJobRecord(
        'reaction',
        research.topicTitle || topicOrUrl,
        'Pro Reaction Mode',
        '16:9'
      );
      job.research = research;
      const workDir = path.join(WORK_ROOT, job.id);
      await fs.mkdir(workDir, { recursive: true });

      const sourcePath = await resolveInputVideo(req.file, videoUrl, workDir);
      res.json({ job });

      (async () => {
        const update = makeUpdater(job);
        try {
          const result = await produceReactionVideo({
            job,
            sourceVideoPath: sourcePath,
            research,
            outputDir: OUTPUT_DIR,
            workDir,
            updateJob: update,
          });
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = new Date().toISOString();
          job.videoUrl = result.videoUrl;
          job.thumbnailUrl = result.thumbnailUrl;
          job.downloadName = result.downloadName;
          job.probe = result.probe;
          await saveJobsToDisk();
        } catch (err) {
          job.status = 'failed';
          job.stage = 'Failed';
          job.error = err instanceof Error ? err.message : String(err);
          job.logs = [...job.logs, `ERROR: ${job.error}`];
          await saveJobsToDisk();
        }
      })();
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Reaction production failed.' });
    }
  });

  app.post('/api/colab/story-plan', async (req, res) => {
    try {
      const { topic, genre, sceneCount, format } = req.body as {
        topic?: string;
        genre?: string;
        sceneCount?: number;
        format?: VideoFormat;
      };
      if (!topic?.trim()) {
        res.status(400).json({ error: 'Story topic is required.' });
        return;
      }
      const vidFormat: VideoFormat = format === '9:16' ? '9:16' : '16:9';
      const plan = await generateColabStoryPlan({
        topic: topic.trim(),
        genre: (genre || 'Emotional / True Kahani').trim(),
        sceneCount: Number(sceneCount || 8),
        format: vidFormat,
      });
      const notebookJson = buildColabNotebookJson(plan, vidFormat);
      const slug = topic
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32);
      res.json({
        plan,
        notebookFilename: `mr-meerz-colab-${slug || 'story'}.ipynb`,
        notebookJson,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to build Colab story plan.' });
    }
  });

  app.post('/api/colab/stitch', upload.array('clips', 40), async (req, res) => {
    try {
      const files = (req.files as Express.Multer.File[]) || [];
      if (files.length === 0) {
        res.status(400).json({ error: 'Please upload at least one AI-generated .mp4/.webm clip from Google Colab.' });
        return;
      }
      const topic = typeof req.body?.topic === 'string' && req.body.topic.trim()
        ? req.body.topic.trim()
        : 'AI Animated Urdu Story';
      const categoryId = Number(req.body?.categoryId || 2);
      const category = CATEGORIES.find((c) => c.id === categoryId) ?? CATEGORIES[1];
      const vidFormat: VideoFormat = req.body?.format === '9:16' ? '9:16' : '16:9';

      let parsedPlan: ColabStoryPlan | undefined;
      if (typeof req.body?.planJson === 'string' && req.body.planJson.trim()) {
        parsedPlan = JSON.parse(req.body.planJson) as ColabStoryPlan;
      }

      const job = createJobRecord('colabstory', topic, `${category.name} · AI Colab`, vidFormat);
      const workDir = path.join(WORK_ROOT, job.id);
      await fs.mkdir(workDir, { recursive: true });

      // Sort uploaded clips deterministically by original filename so scene_01, scene_02 stay in order
      const sortedFiles = [...files].sort((a, b) =>
        (a.originalname || '').localeCompare(b.originalname || '', undefined, { numeric: true })
      );
      const clipPaths: string[] = [];
      for (let i = 0; i < sortedFiles.length; i++) {
        const f = sortedFiles[i];
        const ext = path.extname(f.originalname || '') || '.mp4';
        const dest = path.join(workDir, `uploaded_clip_${String(i).padStart(2, '0')}${ext}`);
        await fs.rename(f.path, dest);
        clipPaths.push(dest);
      }

      res.json({ job });

      (async () => {
        const update = makeUpdater(job);
        try {
          const result = await produceColabStoryFromClips({
            job,
            category,
            topic,
            format: vidFormat,
            clipPaths,
            plan: parsedPlan,
            outputDir: OUTPUT_DIR,
            workDir,
            updateJob: update,
          });
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = new Date().toISOString();
          job.videoUrl = result.videoUrl;
          job.thumbnailUrl = result.thumbnailUrl;
          job.downloadName = result.downloadName;
          job.probe = result.probe;
          await saveJobsToDisk();
        } catch (err) {
          job.status = 'failed';
          job.stage = 'Failed';
          job.error = err instanceof Error ? err.message : String(err);
          job.logs = [...job.logs, `ERROR: ${job.error}`];
          await saveJobsToDisk();
        }
      })();
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Colab story stitching failed.' });
    }
  });

  // Lightweight standalone /download page (instant MP4 & Thumbnail playback + Blob + Direct link)
  app.get('/download', async (req, res) => {
    const requestedId = typeof req.query.job === 'string' ? req.query.job.trim() : '';
    if (requestedId && !jobs.has(requestedId)) {
      const recovered = await recoverJobFromOutputFile(requestedId);
      if (recovered) {
        jobs.set(requestedId, recovered);
        void saveJobsToDisk();
      }
    }
    const allCompleted = Array.from(jobs.values())
      .filter((j) => {
        if (j.status !== 'completed' || !j.videoUrl) return false;
        const p = path.join(OUTPUT_DIR, path.basename(j.videoUrl));
        return fsSync.existsSync(p) && fsSync.statSync(p).size >= 100_000;
      })
      .sort((a, b) => (b.completedAt || b.createdAt).localeCompare(a.completedAt || a.createdAt));

    const runningJob = Array.from(jobs.values()).find(
      (j) => j.status === 'running' || j.status === 'queued'
    );
    const requestedJob = requestedId ? jobs.get(requestedId) : undefined;
    const requestedHasVideo = Boolean(
      requestedJob?.status === 'completed' &&
      requestedJob.videoUrl &&
      fsSync.existsSync(path.join(OUTPUT_DIR, path.basename(requestedJob.videoUrl)))
    );
    const activeRunningJob =
      requestedJob && (requestedJob.status === 'running' || requestedJob.status === 'queued')
        ? requestedJob
        : !requestedId
        ? runningJob
        : undefined;
    const requestedIsActive = Boolean(activeRunningJob);
    const activeJob = requestedHasVideo
      ? requestedJob!
      : requestedIsActive
      ? null
      : allCompleted[0] ?? null;

    const checkpoint = await readStudioCheckpoint();
    const cpProj = checkpoint.activeProject;
    const seoHtml =
      cpProj?.seoPack && activeJob && cpProj.jobId === activeJob.id
        ? `<div class="card">
            <strong>YouTube SEO Pack (Auto-Saved)</strong>
            <div class="meta" style="margin-top:8px;color:#E2E8F0;"><b>Title:</b> ${escapeHtml(cpProj.seoPack.titles[0] || '')}</div>
            <div class="meta" style="margin-top:6px;"><b>Tags:</b> ${escapeHtml(cpProj.seoPack.tags)}</div>
          </div>`
        : '';

    const checkpointBannerHtml = cpProj
      ? `<div class="card" style="border-color:#1E3A8A;background:#0F172A;">
          <div class="row">
            <div>
              <strong>Auto-Save Checkpoint: ${escapeHtml(cpProj.status.toUpperCase())} (${cpProj.progress}%)</strong>
              <div class="meta">Topic: ${escapeHtml(cpProj.topic)} · Stage: ${escapeHtml(cpProj.stage)} · Resume command: <code>continue video making</code></div>
            </div>
            ${
              cpProj.status !== 'completed'
                ? `<button class="btn" onclick="fetch('/api/checkpoint/resume',{method:'POST'}).then(()=>location.reload())">Resume Checkpoint</button>`
                : `<span class="meta" style="color:#34D399;font-weight:700;">Saved & Locked</span>`
            }
          </div>
        </div>`
      : '';

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="theme-color" content="#0B0F17" />
<title>Mr Meer Official — Mobile & Desktop Downloads</title>
<style>
  * { box-sizing:border-box; }
  body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:#0B0F17; color:#F1F5F9; padding:24px 16px; overflow-x:hidden; }
  .wrap { max-width:920px; margin:0 auto; }
  header { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px; border-bottom:1px solid #1E293B; padding-bottom:14px; margin-bottom:20px; }
  a.back { color:#93C5FD; text-decoration:none; font-size:13px; font-weight:600; background:#1E293B; border:1px solid #334155; padding:7px 12px; border-radius:7px; }
  a.back:hover { color:#FFFFFF; border-color:#60A5FA; }
  h1 { margin:0; font-size:20px; }
  .card { background:#111827; border:1px solid #1F2937; border-radius:10px; padding:16px; margin-bottom:16px; overflow-wrap:anywhere; word-break:break-word; }
  .row { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px; }
  .meta { font-size:13px; color:#94A3B8; margin-top:4px; line-height:1.45; }
  .actions { display:flex; gap:10px; flex-wrap:wrap; }
  .btn { background:#DC2626; color:#fff; border:none; padding:10px 15px; border-radius:8px; text-decoration:none; font-size:13px; font-weight:600; cursor:pointer; text-align:center; display:inline-flex; align-items:center; justify-content:center; }
  .btn.secondary { background:#1E293B; color:#E2E8F0; border:1px solid #334155; }
  video, img.thumb { width:100%; border-radius:8px; background:#000; margin-top:12px; max-height:460px; object-fit:contain; }
  .grid { display:grid; grid-template-columns:2fr 1fr; gap:16px; margin-top:12px; }
  details.prev-tab summary { cursor:pointer; font-size:15px; font-weight:700; color:#E2E8F0; padding:12px 16px; background:#111827; border:1px solid #1F2937; border-radius:10px; list-style:none; display:flex; justify-content:space-between; align-items:center; }
  details.prev-tab[open] summary { border-bottom-left-radius:0; border-bottom-right-radius:0; border-bottom-color:#334155; }
  .prev-body { border:1px solid #1F2937; border-top:none; border-bottom-left-radius:10px; border-bottom-right-radius:10px; padding:14px; background:#0D1320; }
  @media(max-width:740px){
    body { padding:14px 12px; }
    h1 { font-size:17px; }
    .card { padding:14px; }
    .grid { grid-template-columns:1fr; gap:12px; }
    video, img.thumb { max-height:280px; margin-top:8px; }
    .actions .btn { flex:1 1 100%; }
  }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>Mr Meer Official — Mobile &amp; Direct Delivery</h1>
    <a class="back" href="/studio">Open Mobile Studio</a>
  </header>
  ${checkpointBannerHtml}
  ${
    requestedIsActive && activeRunningJob
      ? `<div class="card">
          <strong>Rendering Latest Video: ${escapeHtml(activeRunningJob.title)}</strong>
          <div class="meta">${escapeHtml(activeRunningJob.stage)} · ${activeRunningJob.progress}% — Auto-refreshing preview...</div>
          <script>setTimeout(()=>location.reload(), 4000);</script>
        </div>`
      : activeJob && activeJob.videoUrl
      ? `<div class="card">
          <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;color:#34D399;text-transform:uppercase;margin-bottom:6px;">Latest Video Preview</div>
          <strong>${escapeHtml(activeJob.title)}</strong>
          <div class="meta">${escapeHtml(activeJob.categoryName)} · ${
          activeJob.probe
            ? `${activeJob.probe.durationSec.toFixed(1)}s · ${activeJob.probe.width}x${activeJob.probe.height} · ${activeJob.probe.videoCodec.toUpperCase()} + ${activeJob.probe.audioCodec.toUpperCase()}`
            : ''
        }</div>
          <div class="grid">
            <video controls playsinline webkit-playsinline="true" preload="metadata" ${
              activeJob.thumbnailUrl ? `poster="${escapeHtml(activeJob.thumbnailUrl)}"` : ''
            } src="${escapeHtml(activeJob.videoUrl)}"></video>
            ${
              activeJob.thumbnailUrl
                ? `<div><img class="thumb" src="${escapeHtml(activeJob.thumbnailUrl)}" alt="Thumbnail" /></div>`
                : ''
            }
          </div>
          <div class="actions" style="margin-top:16px;">
            <a class="btn" href="${escapeHtml(activeJob.videoUrl)}?download=1" download="${escapeHtml(
          activeJob.downloadName || 'video.mp4'
        )}">Direct MP4 Download</a>
            <button class="btn secondary" onclick="blobDownload('${escapeHtml(
              activeJob.videoUrl
            )}', '${escapeHtml(activeJob.downloadName || 'video.mp4')}')">Instant Blob Download</button>
            ${
              activeJob.thumbnailUrl
                ? `<a class="btn secondary" href="${escapeHtml(activeJob.thumbnailUrl)}?download=1" download>Download Thumbnail (.jpg)</a>`
                : ''
            }
            ${
              activeJob.mirrorPageUrl
                ? `<a class="btn" style="background:#059669;" href="${escapeHtml(
                    activeJob.mirrorPageUrl
                  )}" target="_blank" rel="noreferrer">Open Gofile Mobile Link (No Login)</a>`
                : `<button class="btn" style="background:#059669;" onclick="createMirror('${escapeHtml(
                    activeJob.id
                  )}', this)">Create Gofile Mobile Link (No Login)</button>`
            }
          </div>
        </div>`
      : `<div class="card">No completed renders yet in this session. Start a production in the Studio Preview to render your first H.264 + AAC MP4.</div>`
  }
  ${seoHtml}
</div>
<script>
async function blobDownload(url, filename) {
  const head = await fetch(url, { method: 'HEAD' });
  const total = Number(head.headers.get('content-length') || '0');
  const mime = head.headers.get('content-type') || 'video/mp4';
  let blob;
  if (total > 16 * 1024 * 1024) {
    const chunk = 8 * 1024 * 1024;
    const parts = [];
    for (let s = 0; s < total; s += chunk) {
      const e = Math.min(total - 1, s + chunk - 1);
      const r = await fetch(url, { headers: { Range: 'bytes=' + s + '-' + e } });
      if (!r.ok) throw new Error('Chunk download failed');
      parts.push(await r.blob());
    }
    blob = new Blob(parts, { type: mime });
  } else {
    const res = await fetch(url);
    blob = await res.blob();
  }
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objUrl), 6000);
}
async function createMirror(jobId, btn) {
  if (btn) { btn.disabled = true; btn.textContent = 'Uploading to Gofile...'; }
  try {
    const r = await fetch('/api/jobs/' + encodeURIComponent(jobId) + '/mirror', { method: 'POST' });
    const d = await r.json();
    if (d.mirrorPageUrl) { location.reload(); return; }
    if (btn) { btn.disabled = false; btn.textContent = d.error || 'Retry Gofile Link'; }
  } catch {
    if (btn) { btn.disabled = false; btn.textContent = 'Retry Gofile Link'; }
  }
}
</script>
</body>
</html>`);
  });

  app.get('/download/apk', (_req, res) => {
    res.redirect('/outputs/mumbai-modi-3d-demo.apk?download=1');
  });

  app.get('/download/modi-game', async (_req, res) => {
    const filePath = path.join(OUTPUT_DIR, 'modi-mumbai-streets-3d-definitive.html');
    try {
      const stat = await fs.stat(filePath);
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', 'attachment; filename="modi-mumbai-streets-3d-definitive.html"');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Length', String(stat.size));
      fsSync.createReadStream(filePath).pipe(res);
    } catch {
      res.status(404).send('Game file not found');
    }
  });

  const VICE_ASSET_SOURCES: Record<string, string> = {
    'models/ferrari.glb': 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/ferrari.glb',
    'models/ferrari_ao.png': 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/ferrari_ao.png',
    'models/sportbike.glb': 'https://raw.githubusercontent.com/Kirilbt/bike-demo-threejs/main/public/models/bike-model.glb',
    'models/city.glb': 'https://raw.githubusercontent.com/nihaldhiman150-alt/city_map.glb/main/ccity_building_set_1.glb',
    'models/soldier.glb': 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Soldier.glb',
    'models/xbot.glb': 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Xbot.glb',
    'env/venice_sunset_1k.hdr': 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/equirectangular/venice_sunset_1k.hdr',
    'draco/draco_decoder.js': 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/libs/draco/gltf/draco_decoder.js',
    'draco/draco_decoder.wasm': 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/libs/draco/gltf/draco_decoder.wasm',
    'draco/draco_wasm_wrapper.js': 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js',
    'audio/meme_wah_modi.mp3': 'https://www.myinstants.com/media/sounds/modi-ji-wah.mp3',
    'audio/meme_mitron.mp3': 'https://www.myinstants.com/media/sounds/mere-sath-anyay.mp3',
    'audio/meme_aayein.mp3': 'https://www.myinstants.com/media/sounds/aayein-meme.mp3',
    'audio/meme_tata_bye.mp3': 'https://www.myinstants.com/media/sounds/rahul-gandhi-khatam-tata-good-bye.mp3',
    'audio/meme_moye_moye.mp3': 'https://www.myinstants.com/media/sounds/moye-moye.mp3',
    'audio/meme_systumm.mp3': 'https://www.myinstants.com/media/sounds/elvish-bhai.mp3',
    'audio/meme_chai.mp3': 'https://www.myinstants.com/media/sounds/baad-me-chai-thandi-ho-jati-hai.mp3',
    'audio/meme_kya_kar_raha.mp3': 'https://www.myinstants.com/media/sounds/kya-kar-raha-hai-tu.mp3',
    'audio/meme_maza_aaya.mp3': 'https://www.myinstants.com/media/sounds/bhupender-jogi.mp3',
    'audio/meme_baburao.mp3': 'https://www.myinstants.com/media/sounds/phirherapheri.mp3',
    'audio/aura_phonk.mp3': 'https://www.myinstants.com/media/sounds/aura-phonk.mp3',
    'audio/horn_indian.mp3': 'https://www.myinstants.com/media/sounds/indian-bus-horn.mp3',
    'audio/siren_vip.mp3': 'https://www.myinstants.com/media/sounds/police-sirenss.mp3',
    'audio/horn_car.mp3': 'https://www.myinstants.com/media/sounds/car-horn-twice.mp3',
    'audio/horn_bike.mp3': 'https://www.myinstants.com/media/sounds/bike-horn-soundbible.mp3',
  };

  const GAME_ASSET_CACHE_DIR = path.resolve(process.cwd(), '.cache', 'vice_assets');
  const inFlightAssetDownloads = new Map<string, Promise<string | null>>();

  async function ensureViceAsset(relKey: string): Promise<string | null> {
    const sourceUrl = VICE_ASSET_SOURCES[relKey];
    if (!sourceUrl) return null;
    const localPath = path.join(GAME_ASSET_CACHE_DIR, relKey);
    try {
      const st = await fs.stat(localPath);
      if (st.size >= 128) return localPath;
    } catch {
      // not cached yet
    }
    let pending = inFlightAssetDownloads.get(relKey);
    if (!pending) {
      pending = (async () => {
        try {
          await fs.mkdir(path.dirname(localPath), { recursive: true });
          const tmpPath = `${localPath}.${process.pid}.tmp`;
          const ok = await downloadFile(sourceUrl, tmpPath, 50 * 1024 * 1024, {
            minBytes: 128,
            timeoutMs: 45000,
          });
          if (!ok) {
            await fs.unlink(tmpPath).catch(() => {});
            return null;
          }
          await fs.rename(tmpPath, localPath);
          return localPath;
        } catch {
          return null;
        } finally {
          inFlightAssetDownloads.delete(relKey);
        }
      })();
      inFlightAssetDownloads.set(relKey, pending);
    }
    return pending;
  }

  function prewarmCoreGameAssets() {
    const keys = Object.keys(VICE_ASSET_SOURCES);
    void (async () => {
      for (const k of keys) {
        await ensureViceAsset(k);
      }
    })();
  }

  app.get('/assets/:folder/:file', async (req, res, next) => {
    const folder = path.basename(req.params.folder || '');
    const file = path.basename(req.params.file || '');
    if (!['models', 'env', 'draco', 'audio'].includes(folder)) {
      next();
      return;
    }
    const relKey = `${folder}/${file}`;
    const localPath = await ensureViceAsset(relKey);
    if (!localPath) {
      next();
      return;
    }
    const ext = path.extname(file).toLowerCase();
    const mime =
      ext === '.glb'
        ? 'model/gltf-binary'
        : ext === '.wasm'
        ? 'application/wasm'
        : ext === '.js'
        ? 'application/javascript'
        : ext === '.png'
        ? 'image/png'
        : ext === '.mp3'
        ? 'audio/mpeg'
        : 'application/octet-stream';
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(localPath);
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  const distAssetsDir = path.join(distDir, 'assets');

  // Serve pre-built dist/assets/* (compiled JS/CSS bundles) before Vite middleware
  app.use('/assets', (req, res, next) => {
    const rel = req.path.replace(/^\/+/, '');
    if (!rel || rel.includes('..')) {
      next();
      return;
    }
    const candidate = path.join(distAssetsDir, rel);
    if (fsSync.existsSync(candidate) && fsSync.statSync(candidate).isFile()) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.sendFile(candidate);
      return;
    }
    next();
  });

  if (process.env.NODE_ENV !== 'production') {
    const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: {
          middlewareMode: true,
          hmr: false,
          watch: null,
        },
        appType: 'spa',
      })
    );

    app.get(['/vice-city.html', '/mumbai-3d.html', '/mumbai', '/upload-drive', '/horror', '/horror.html', '/studio', '/mobile-studio', '/m'], async (req, res, next) => {
      try {
        const distHtmlPath = path.join(distDir, 'index.html');
        if (fsSync.existsSync(distHtmlPath)) {
          res.setHeader('Cache-Control', 'no-store');
          res.sendFile(distHtmlPath);
          return;
        }
        const vite = await vitePromise;
        const rawHtml = await fs.readFile(path.resolve(process.cwd(), 'index.html'), 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').end(transformed);
      } catch (err) {
        next(err);
      }
    });

    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    app.get(['/vice-city.html', '/mumbai-3d.html', '/mumbai', '/upload-drive', '/horror', '/horror.html', '/studio', '/mobile-studio', '/m'], (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.sendFile(path.join(distDir, 'index.html'));
    });
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Mr Meer Official Video Producer Studio running on http://0.0.0.0:${PORT}`);
    prewarmCoreGameAssets();
    void (async () => {
      for (const j of jobs.values()) {
        if (j.status === 'completed' && j.videoUrl && !j.mirrorPageUrl) {
          const p = path.join(OUTPUT_DIR, path.basename(j.videoUrl));
          if (fsSync.existsSync(p) && fsSync.statSync(p).size >= 100_000) {
            await ensureJobMirror(j);
          }
        }
      }
    })();

    // Startup auto-heal disabled to preserve rendered outputs across server restarts.
  });
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

startServer();
