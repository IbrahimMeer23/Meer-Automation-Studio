import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import type { CategoryConfig, ProbeResult, ReactionCommentCard } from './types.ts';

const execFileAsync = promisify(execFile);

export async function runCmd(
  cmd: string,
  args: string[],
  timeoutMs = 180000
): Promise<{ stdout: string; stderr: string }> {
  return execFileAsync(cmd, args, {
    timeout: timeoutMs,
    maxBuffer: 20 * 1024 * 1024,
  });
}

export async function probeMedia(filePath: string): Promise<ProbeResult> {
  const { stdout } = await runCmd('ffprobe', [
    '-v',
    'quiet',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    filePath,
  ]);
  const info = JSON.parse(stdout) as {
    format?: { duration?: string; size?: string };
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
    }>;
  };
  const vStream = info.streams?.find((s) => s.codec_type === 'video');
  const aStream = info.streams?.find((s) => s.codec_type === 'audio');
  return {
    durationSec: Number(info.format?.duration ?? 0),
    width: vStream?.width ?? 0,
    height: vStream?.height ?? 0,
    videoCodec: vStream?.codec_name ?? 'unknown',
    audioCodec: aStream?.codec_name ?? 'none',
    fileSizeBytes: Number(info.format?.size ?? 0),
  };
}

export async function fetchStockVideoUrls(query: string, limit = 4): Promise<string[]> {
  const urls: string[] = [];
  const cleanQuery = query.replace(/[^\w\s-]/g, ' ').trim() || 'earth space';
  const slugQuery = cleanQuery.toLowerCase().split(/\s+/).slice(0, 3).join('-');

  // 0. Mixkit Free HD Stock Videos (720p MP4 — strong for cars, petrol, cities, tech, business, factories)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const mkRes = await fetch(`https://mixkit.co/free-stock-video/${encodeURIComponent(slugQuery)}/`, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    clearTimeout(timer);
    if (mkRes.ok) {
      const mkHtml = await mkRes.text();
      const rawMatches = [...mkHtml.matchAll(/https:\/\/assets\.mixkit\.co\/videos\/[^"'\s<>]+-\d+\.mp4/g)].map(
        (m) => m[0]
      );
      const uniqueBase = Array.from(new Set(rawMatches));
      for (const u of uniqueBase) {
        if (urls.length >= limit) break;
        const hd = u.replace(/-(?:360|480|540)\.mp4$/i, '-720.mp4');
        urls.push(hd);
      }
    }
  } catch {
    // Mixkit fallback
  }

  // 1. NASA Video Archive
  if (urls.length < limit) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const nasaUrl = `https://images-api.nasa.gov/search?q=${encodeURIComponent(cleanQuery)}&media_type=video`;
    const res = await fetch(nasaUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as {
        collection?: { items?: Array<{ href?: string }> };
      };
      const items = json.collection?.items?.slice(0, 4) ?? [];
      for (const item of items) {
        if (!item.href || urls.length >= limit) break;
        try {
          const c2 = new AbortController();
          const t2 = setTimeout(() => c2.abort(), 6000);
          const colRes = await fetch(item.href, { signal: c2.signal });
          clearTimeout(t2);
          if (colRes.ok) {
            const mediaList = (await colRes.json()) as string[];
            const mp4 =
              mediaList.find((u) => /~medium\.mp4$/i.test(u)) ||
              mediaList.find((u) => /~mobile\.mp4$/i.test(u)) ||
              mediaList.find((u) => /\.mp4$/i.test(u) && !/orig\.mp4$/i.test(u)) ||
              mediaList.find((u) => /\.mp4$/i.test(u));
            if (mp4) urls.push(mp4.replace(/^http:/, 'https:'));
          }
        } catch {
          // skip individual collection failure
        }
      }
      }
    } catch {
      // NASA timeout/fallback
    }
  }

  // 2. Wikimedia Commons Video Search
  if (urls.length < limit) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const wikiSearch = `https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6&srsearch=${encodeURIComponent(
        `${cleanQuery} filetype:video`
      )}&format=json&srlimit=6`;
      const res = await fetch(wikiSearch, {
        signal: controller.signal,
        headers: { 'User-Agent': 'MrMeerzStudio/1.0 (contact@mrmeerz.local)' },
      });
      clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as {
          query?: { search?: Array<{ title?: string }> };
        };
        const titles = (data.query?.search ?? [])
          .map((s) => s.title)
          .filter((t): t is string => Boolean(t));
        if (titles.length > 0) {
          const infoUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
            titles.join('|')
          )}&prop=imageinfo&iiprop=url|size|mime&format=json`;
          const infoRes = await fetch(infoUrl, {
            headers: { 'User-Agent': 'MrMeerzStudio/1.0 (contact@mrmeerz.local)' },
          });
          if (infoRes.ok) {
            const infoJson = (await infoRes.json()) as {
              query?: {
                pages?: Record<
                  string,
                  {
                    imageinfo?: Array<{ url?: string; size?: number; mime?: string }>;
                  }
                >;
              };
            };
            const pages = Object.values(infoJson.query?.pages ?? {});
            for (const p of pages) {
              const ii = p.imageinfo?.[0];
              if (
                ii?.url &&
                ii.mime &&
                /video\/(webm|mp4|ogg)/i.test(ii.mime) &&
                (ii.size ?? 0) < 25 * 1024 * 1024
              ) {
                urls.push(ii.url);
                if (urls.length >= limit) break;
              }
            }
          }
        }
      }
    } catch {
      // Wikimedia fallback
    }
  }

  return Array.from(new Set(urls)).slice(0, limit);
}

export async function fetchStockPhotoUrls(query: string, limit = 2): Promise<string[]> {
  const urls: string[] = [];
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const wikiSearch = `https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6&srsearch=${encodeURIComponent(
      `${query} filetype:bitmap`
    )}&format=json&srlimit=4`;
    const res = await fetch(wikiSearch, {
      signal: controller.signal,
      headers: { 'User-Agent': 'MrMeerzStudio/1.0' },
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as { query?: { search?: Array<{ title?: string }> } };
      const titles = (data.query?.search ?? [])
        .map((s) => s.title)
        .filter((t): t is string => Boolean(t));
      if (titles.length > 0) {
        const infoRes = await fetch(
          `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
            titles.join('|')
          )}&prop=imageinfo&iiprop=url|size|mime&format=json`,
          { headers: { 'User-Agent': 'MrMeerzStudio/1.0' } }
        );
        if (infoRes.ok) {
          const infoJson = (await infoRes.json()) as {
            query?: {
              pages?: Record<
                string,
                { imageinfo?: Array<{ url?: string; size?: number; mime?: string }> }
              >;
            };
          };
          for (const p of Object.values(infoJson.query?.pages ?? {})) {
            const ii = p.imageinfo?.[0];
            if (
              ii?.url &&
              ii.mime &&
              /image\/(jpeg|png)/i.test(ii.mime) &&
              (ii.size ?? 0) < 8 * 1024 * 1024
            ) {
              urls.push(ii.url);
              if (urls.length >= limit) break;
            }
          }
        }
      }
    }
  } catch {
    // ignore
  }

  // Pinterest visual fallback when Wikimedia bitmap has sparse matches
  if (urls.length < limit) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      const ddg = await fetch(
        `https://www.bing.com/images/search?q=${encodeURIComponent('site:pinterest.com ' + query)}&first=1`,
        {
          signal: controller.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          },
        }
      );
      clearTimeout(timer);
      if (ddg.ok) {
        const html = (await ddg.text()).replace(/&quot;/g, '"').replace(/\\\//g, '/');
        const matches = [
          ...html.matchAll(/https:\/\/i\.pinimg\.com\/(?:originals|736x|564x)\/[a-zA-Z0-9/_.-]+\.(?:jpg|jpeg|png)/g),
        ].map((m) => m[0]);
        for (const m of matches) {
          if (!urls.includes(m)) urls.push(m);
          if (urls.length >= limit) break;
        }
      }
    } catch {
      // ignore pinterest lookup failure
    }
  }
  return urls;
}

export async function downloadFile(
  url: string,
  outPath: string,
  maxBytes = 30 * 1024 * 1024,
  options?: { minBytes?: number; timeoutMs?: number }
): Promise<boolean> {
  const controller = new AbortController();
  const timeoutMs = options?.timeoutMs ?? 35000;
  const minBytes = options?.minBytes ?? 256;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'MrMeerzStudio/1.0' },
    });
    if (!res.ok) return false;
    const contentLength = Number(res.headers.get('content-length') ?? 0);
    if (contentLength > maxBytes) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < minBytes || buf.length > maxBytes) return false;
    await fs.writeFile(outPath, buf);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function normalizeVideoClip(
  inputPath: string,
  outputPath: string,
  durationSec: number,
  w: number,
  h: number,
  startOffsetSec = 0,
  fairUseTransform = false
): Promise<boolean> {
  try {
    const probe = await probeMedia(inputPath);
    if (probe.durationSec <= 0.4 || probe.width <= 0) return false;

    const safeStart = Math.min(startOffsetSec, Math.max(0, probe.durationSec - durationSec - 0.2));
    const scaleFactor = fairUseTransform ? 1.12 : 1.05;
    const cropFilter = `scale=${Math.round(w * scaleFactor)}:${Math.round(
      h * scaleFactor
    )}:force_original_aspect_ratio=increase,crop=${w}:${h},setsar=1,fps=30`;
    const colorGrade = fairUseTransform
      ? ',eq=contrast=1.07:saturation=1.18:brightness=0.06:gamma=1.10'
      : ',eq=contrast=1.06:saturation=1.16:brightness=0.05:gamma=1.09';

    const args = ['-y'];
    if (probe.durationSec < durationSec + 0.5) {
      args.push('-stream_loop', '-1');
    } else if (safeStart > 0) {
      args.push('-ss', safeStart.toFixed(2));
    }
    args.push(
      '-i',
      inputPath,
      '-t',
      durationSec.toFixed(2),
      '-vf',
      `${cropFilter}${colorGrade},format=yuv420p`,
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '22',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-color_range',
      'tv',
      outputPath
    );
    await runCmd('ffmpeg', args, 90000);
    return true;
  } catch {
    return false;
  }
}

export async function createKenBurnsClip(
  imagePath: string,
  outputPath: string,
  durationSec: number,
  w: number,
  h: number
): Promise<void> {
  const frames = Math.max(30, Math.round(durationSec * 30));
  await runCmd(
    'ffmpeg',
    [
      '-y',
      '-loop',
      '1',
      '-i',
      imagePath,
      '-vf',
      `scale=${w * 2}:${h * 2}:force_original_aspect_ratio=increase,crop=${w * 2}:${h * 2},zoompan=z='min(zoom+0.0012,1.25)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${w}x${h}:fps=30,eq=contrast=1.06:saturation=1.16:brightness=0.05:gamma=1.08,format=yuv420p`,
      '-t',
      durationSec.toFixed(2),
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '22',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-color_range',
      'tv',
      outputPath,
    ],
    90000
  );
}

export async function createAtmosphericMotionClip(
  outputPath: string,
  durationSec: number,
  w: number,
  h: number,
  mood: CategoryConfig['musicMood'],
  seed = 1
): Promise<void> {
  const bg = path.resolve(
    process.cwd(),
    mood === 'horror'
      ? 'src/assets/images/studio_rgb_backdrop_1794999510566.jpg'
      : 'src/assets/images/channel_intro_cosmos_1794999510834.jpg'
  );
  const frames = Math.max(30, Math.round(durationSec * 30));
  const hueShift = mood === 'horror' ? 'hue=h=345:s=0.7,eq=brightness=-0.16:contrast=1.25' : `hue=h=${(seed * 25) % 360}:s=1.05`;
  await runCmd(
    'ffmpeg',
    [
      '-y',
      '-loop',
      '1',
      '-i',
      bg,
      '-vf',
      `scale=${w * 2}:${h * 2}:force_original_aspect_ratio=increase,crop=${w * 2}:${h * 2},zoompan=z='1.05+0.15*on/${frames}':x='iw/2-(iw/zoom/2)+sin(on/25)*30':y='ih/2-(ih/zoom/2)':d=${frames}:s=${w}x${h}:fps=30,${hueShift},format=yuv420p`,
      '-t',
      durationSec.toFixed(2),
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '22',
      outputPath,
    ],
    60000
  );
}

export async function createMemeReactionCut(
  label: string,
  workDir: string,
  w: number,
  h: number,
  idx: number
): Promise<string> {
  const pngPath = path.join(workDir, `meme_plate_${idx}.png`);
  const mp4Path = path.join(workDir, `meme_cut_${idx}.mp4`);
  const cleanLabel = (label || 'WAIT WHAT?!').toUpperCase().slice(0, 26);
  const cx = Math.round(w / 2);
  const cy = Math.round(h / 2);
  const r = Math.round(Math.min(w, h) * 0.36);

  await runCmd('convert', [
    '-size',
    `${w}x${h}`,
    'radial-gradient:#1E293B-#020617',
    '-fill',
    'none',
    '-stroke',
    '#F59E0B',
    '-strokewidth',
    '5',
    '-draw',
    `circle ${cx},${cy} ${cx},${cy - r}`,
    '-fill',
    '#DC2626',
    '-stroke',
    '#FFFFFF',
    '-strokewidth',
    '5',
    '-draw',
    `roundrectangle ${Math.round(w * 0.14)},${Math.round(h * 0.38)} ${Math.round(
      w * 0.86
    )},${Math.round(h * 0.62)} 18,18`,
    '-stroke',
    'none',
    '-fill',
    '#FFFFFF',
    '-font',
    'DejaVu-Sans-Bold',
    '-pointsize',
    String(Math.round(w * 0.048)),
    '-gravity',
    'Center',
    '-annotate',
    '+0+0',
    escapeImText(cleanLabel),
    pngPath,
  ]);

  const dur = 1.6;
  const frames = Math.round(dur * 30);
  await runCmd('ffmpeg', [
    '-y',
    '-loop',
    '1',
    '-i',
    pngPath,
    '-vf',
    `scale=${w * 2}:${h * 2},zoompan=z='1.0+0.18*sin(on*0.35)':x='iw/2-(iw/zoom/2)+sin(on*1.8)*22':y='ih/2-(ih/zoom/2)+cos(on*2.1)*14':d=${frames}:s=${w}x${h}:fps=30,format=yuv420p`,
    '-t',
    dur.toFixed(2),
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '22',
    mp4Path,
  ]);
  return mp4Path;
}

export async function renderIntroOverlayPng(
  headline: string,
  w: number,
  h: number,
  outPath: string
): Promise<void> {
  const title = headline.slice(0, 40);
  await runCmd('convert', [
    '-size',
    `${w}x${h}`,
    'xc:none',
    '-fill',
    'rgba(11,15,23,0.90)',
    '-stroke',
    '#DC2626',
    '-strokewidth',
    '3',
    '-draw',
    `roundrectangle ${Math.round(w * 0.1)},${Math.round(h * 0.055)} ${Math.round(
      w * 0.9
    )},${Math.round(h * 0.185)} 12,12`,
    '-stroke',
    'none',
    '-fill',
    '#F59E0B',
    '-font',
    'DejaVu-Sans-Bold',
    '-pointsize',
    String(Math.round(Math.min(w, h) * 0.042)),
    '-gravity',
    'North',
    '-annotate',
    `+0+${Math.round(h * 0.072)}`,
    'MR MEERZ OFFICIAL',
    '-fill',
    '#FFFFFF',
    '-pointsize',
    String(Math.round(Math.min(w, h) * 0.036)),
    '-annotate',
    `+0+${Math.round(h * 0.125)}`,
    escapeImText(title),
    outPath,
  ]);
}

export async function renderTransitionCardVideo(
  prefix: string,
  indexNum: number,
  headline: string,
  accentHex: string,
  w: number,
  h: number,
  outMp4: string
): Promise<void> {
  const pngPath = outMp4.replace(/\.mp4$/, '.png');
  const numStr = String(indexNum).padStart(2, '0');
  const label = `${prefix} ${numStr}`;
  const lines = wrapText(headline, w > h ? 28 : 18, 2);
  const cx = Math.round(w / 2);
  const cy = Math.round(h / 2);
  const cr = Math.round(Math.min(w, h) * 0.36);

  const args = [
    '-size',
    `${w}x${h}`,
    'radial-gradient:#111827-#05070B',
    '-fill',
    'none',
    '-stroke',
    accentHex,
    '-strokewidth',
    '3',
    '-draw',
    `circle ${cx},${cy} ${cx},${cy - cr}`,
    '-fill',
    accentHex,
    '-stroke',
    'none',
    '-draw',
    `rectangle ${Math.round(w * 0.12)},${Math.round(h * 0.28)} ${Math.round(w * 0.88)},${Math.round(h * 0.28) + 4}`,
    '-draw',
    `rectangle ${Math.round(w * 0.12)},${Math.round(h * 0.72)} ${Math.round(w * 0.88)},${Math.round(h * 0.72) + 4}`,
    '-font',
    'DejaVu-Sans-Bold',
    '-gravity',
    'North',
    '-fill',
    accentHex,
    '-pointsize',
    String(Math.round(Math.min(w, h) * 0.092)),
    '-annotate',
    `+0+${Math.round(h * 0.33)}`,
    escapeImText(label),
    '-fill',
    '#FFFFFF',
    '-pointsize',
    String(Math.round(Math.min(w, h) * 0.055)),
    '-annotate',
    `+0+${Math.round(h * 0.49)}`,
    escapeImText(lines[0] || ' '),
  ];

  if (lines[1]) {
    args.push('-fill', '#E2E8F0', '-annotate', `+0+${Math.round(h * 0.58)}`, escapeImText(lines[1]));
  }

  args.push(
    '-fill',
    '#94A3B8',
    '-pointsize',
    String(Math.round(Math.min(w, h) * 0.026)),
    '-annotate',
    `+0+${Math.round(h * 0.80)}`,
    'MR MEER OFFICIAL',
    pngPath
  );

  await runCmd('convert', args);

  const dur = 1.6;
  const frames = Math.round(dur * 30);
  await runCmd('ffmpeg', [
    '-y',
    '-loop',
    '1',
    '-i',
    pngPath,
    '-vf',
    `scale=${w * 2}:${h * 2},zoompan=z='1.0+0.08*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${w}x${h}:fps=30,fade=t=in:st=0:d=0.2,fade=t=out:st=1.35:d=0.25,format=yuv420p`,
    '-t',
    dur.toFixed(2),
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '22',
    outMp4,
  ]);
}

export async function renderOutroOverlayPng(
  accentHex: string,
  w: number,
  h: number,
  outPath: string
): Promise<void> {
  await runCmd('convert', [
    '-size',
    `${w}x${h}`,
    'xc:rgba(5,8,15,0.52)',
    '-fill',
    'rgba(15,23,42,0.90)',
    '-stroke',
    accentHex,
    '-strokewidth',
    '4',
    '-draw',
    `roundrectangle ${Math.round(w * 0.14)},${Math.round(h * 0.24)} ${Math.round(
      w * 0.86
    )},${Math.round(h * 0.76)} 20,20`,
    '-stroke',
    'none',
    '-fill',
    '#DC2626',
    '-draw',
    `roundrectangle ${Math.round(w * 0.28)},${Math.round(h * 0.57)} ${Math.round(
      w * 0.72
    )},${Math.round(h * 0.68)} 12,12`,
    '-font',
    'DejaVu-Sans-Bold',
    '-gravity',
    'North',
    '-fill',
    '#FFFFFF',
    '-pointsize',
    String(Math.round(Math.min(w, h) * (w < h ? 0.062 : 0.068))),
    '-annotate',
    `+0+${Math.round(h * 0.31)}`,
    'MR MEER OFFICIAL',
    '-fill',
    '#F59E0B',
    '-pointsize',
    String(Math.round(Math.min(w, h) * (w < h ? 0.025 : 0.036))),
    '-annotate',
    `+0+${Math.round(h * 0.45)}`,
    'APNI RAYE COMMENTS MEIN ZAROOR BATAIN',
    '-fill',
    '#FFFFFF',
    '-pointsize',
    String(Math.round(Math.min(w, h) * (w < h ? 0.026 : 0.036))),
    '-annotate',
    `+0+${Math.round(h * 0.60)}`,
    'LIKE  ·  SHARE  ·  SUBSCRIBE',
    outPath,
  ]);
}

export async function renderCommentCardPng(
  card: ReactionCommentCard,
  w: number,
  h: number,
  outPath: string
): Promise<void> {
  const cardW = Math.round(w * 0.58);
  const cardH = Math.round(h * 0.24);
  const lines = wrapText(card.commentText, 46, 3);
  const initial = (card.author || 'U').slice(0, 1).toUpperCase();

  const args = [
    '-size',
    `${cardW}x${cardH}`,
    'xc:none',
    '-fill',
    'rgba(15,23,42,0.96)',
    '-stroke',
    '#334155',
    '-strokewidth',
    '2',
    '-draw',
    `roundrectangle 0,0 ${cardW - 1},${cardH - 1} 16,16`,
    '-stroke',
    'none',
    '-fill',
    '#DC2626',
    '-draw',
    'circle 48,48 48,24',
    '-font',
    'DejaVu-Sans-Bold',
    '-gravity',
    'NorthWest',
    '-fill',
    '#FFFFFF',
    '-pointsize',
    '22',
    '-annotate',
    '+40+35',
    escapeImText(initial),
    '-fill',
    '#F8FAFC',
    '-pointsize',
    '18',
    '-annotate',
    '+88+26',
    escapeImText(`${card.author}  ·  ${card.handle}`),
    '-fill',
    '#F59E0B',
    '-pointsize',
    '14',
    '-annotate',
    '+88+52',
    escapeImText(`YouTube Top Comment  ·  ${card.likes} likes`),
    '-font',
    'DejaVu-Sans',
    '-fill',
    '#E2E8F0',
    '-pointsize',
    '18',
    '-annotate',
    '+28+92',
    escapeImText(lines[0] || ' '),
  ];

  if (lines[1]) {
    args.push('-annotate', '+28+118', escapeImText(lines[1]));
  }
  if (lines[2]) {
    args.push('-annotate', '+28+144', escapeImText(lines[2]));
  }
  args.push(outPath);
  await runCmd('convert', args);
}

export async function renderThumbnailJpg(params: {
  bgImagePath: string;
  headline: string;
  subline: string;
  accentHex: string;
  outPath: string;
  highlightWords?: string;
}): Promise<void> {
  const w = 1280;
  const h = 720;
  const overlayPng = params.outPath.replace(/\.jpg$/, '_overlay.png');
  const leftHostAsset = path.resolve(
    process.cwd(),
    'src/assets/images/yt_cinematic_thumb_left_host_1796803892650.jpg'
  );

  let hasLeftHost = false;
  try {
    const st = await fs.stat(leftHostAsset);
    hasLeftHost = st.size > 10_000;
  } catch {
    hasLeftHost = false;
  }

  const fullHeadline = (params.headline || 'ASAL HAQEEQAT KYA HAI?').trim().toUpperCase();
  const lines = wrapText(fullHeadline, hasLeftHost ? 18 : 28, 2);

  if (hasLeftHost) {
    // Photorealistic Cinematic Left-Host Composition (Dhruv Rathee / Exposé style):
    // Left half = Masked Anonymous Host with smooth alpha feather; Right half = Topic scene + dark scrim + crisp 2-line hook
    const args = [
      '-size',
      `${w}x${h}`,
      'xc:none',
      // Subtle atmospheric dark right-lower scrim for guaranteed typography contrast
      '-fill',
      'rgba(4,7,14,0.72)',
      '-draw',
      `roundrectangle ${Math.round(w * 0.45)},${Math.round(h * 0.56)} ${w - 28},${h - 24} 18,18`,
      '-fill',
      params.accentHex || '#FACC15',
      '-draw',
      `rectangle ${Math.round(w * 0.47)},${Math.round(h * 0.56)} ${w - 48},${Math.round(h * 0.56) + 5}`,
      '-font',
      'DejaVu-Sans-Bold',
      '-gravity',
      'NorthWest',
      '-fill',
      '#FFFFFF',
      '-stroke',
      '#000000',
      '-strokewidth',
      '3',
      '-pointsize',
      lines.length > 1 ? '44' : '52',
      '-annotate',
      `+${Math.round(w * 0.48)}+${Math.round(h * 0.61)}`,
      escapeImText(lines[0] || 'EXPOSED'),
    ];

    if (lines[1]) {
      args.push(
        '-fill',
        '#FACC15',
        '-pointsize',
        '46',
        '-annotate',
        `+${Math.round(w * 0.48)}+${Math.round(h * 0.72)}`,
        escapeImText(lines[1])
      );
    }

    args.push(
      '-stroke',
      'none',
      '-fill',
      '#E2E8F0',
      '-pointsize',
      '18',
      '-annotate',
      `+${Math.round(w * 0.48)}+${h - 56}`,
      escapeImText(`MR MEER OFFICIAL  ·  ${(params.subline || 'DOCUMENTARY').slice(0, 32).toUpperCase()}`),
      overlayPng
    );

    await runCmd('convert', args);
    await runCmd('ffmpeg', [
      '-y',
      '-i',
      params.bgImagePath,
      '-i',
      leftHostAsset,
      '-i',
      overlayPng,
      '-filter_complex',
      `[0:v]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},eq=contrast=1.15:saturation=1.22:brightness=-0.04[right_bg];[1:v]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='clip(255*(1-(X-0.36*W)/(0.22*W)),0,255)'[left_host];[right_bg][left_host]overlay=0:0,vignette=PI/6[scene];[scene][2:v]overlay=0:0`,
      '-frames:v',
      '1',
      '-q:v',
      '2',
      params.outPath,
    ]);
    await fs.unlink(overlayPng).catch(() => {});
    return;
  }

  // Fallback gradient overlay (zero solid black header block)
  const args = [
    '-size',
    `${w}x${h}`,
    'xc:none',
    '-fill',
    'rgba(5,8,15,0.82)',
    '-draw',
    `roundrectangle 32,${h - 196} ${w - 32},${h - 24} 18,18`,
    '-fill',
    params.accentHex || '#FACC15',
    '-draw',
    `rectangle 56,${h - 196} ${w - 56},${h - 190}`,
    '-font',
    'DejaVu-Sans-Bold',
    '-gravity',
    'North',
    '-fill',
    '#FFFFFF',
    '-pointsize',
    lines.length > 1 ? '44' : '52',
    '-annotate',
    lines.length > 1 ? `+0+${h - 172}` : `+0+${h - 148}`,
    escapeImText(lines[0] || 'MR MEER OFFICIAL'),
  ];

  if (lines[1]) {
    args.push('-fill', '#FACC15', '-pointsize', '46', '-annotate', `+0+${h - 114}`, escapeImText(lines[1]));
  }

  args.push(
    '-gravity',
    'NorthWest',
    '-fill',
    'rgba(11,15,23,0.9)',
    '-stroke',
    '#DC2626',
    '-strokewidth',
    '2',
    '-draw',
    'roundrectangle 28,24 310,64 8,8',
    '-stroke',
    'none',
    '-fill',
    '#FACC15',
    '-pointsize',
    '20',
    '-annotate',
    '+46+34',
    'MR MEER OFFICIAL',
    overlayPng
  );

  await runCmd('convert', args);
  await runCmd('ffmpeg', [
    '-y',
    '-i',
    params.bgImagePath,
    '-i',
    overlayPng,
    '-filter_complex',
    `[0:v]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},eq=contrast=1.14:saturation=1.22,vignette=PI/6[scene];[scene][1:v]overlay=0:0`,
    '-frames:v',
    '1',
    '-q:v',
    '2',
    params.outPath,
  ]);
  await fs.unlink(overlayPng).catch(() => {});
}

export async function renderPortraitThumbnailJpg(params: {
  bgImagePath: string;
  topLine: string;
  highlightLine: string;
  bottomHook: string;
  accentHex: string;
  outPath: string;
}): Promise<void> {
  const w = 1080;
  const h = 1920;
  const topBannerH = 380;
  const botBannerH = 310;
  const sceneH = h - topBannerH - botBannerH;
  const overlayPng = params.outPath.replace(/\.jpg$/, '_portrait_overlay.png');
  const accent = params.accentHex || '#FB7185';

  const args = [
    '-size',
    `${w}x${h}`,
    'xc:none',
    // Top obsidian contrast header
    '-fill',
    'rgba(5,7,13,0.96)',
    '-draw',
    `rectangle 0,0 ${w},${topBannerH}`,
    '-fill',
    accent,
    '-draw',
    `rectangle 0,${topBannerH - 8} ${w},${topBannerH}`,
    // Bottom punchy curiosity bar
    '-fill',
    'rgba(5,7,13,0.94)',
    '-draw',
    `rectangle 0,${h - botBannerH} ${w},${h}`,
    '-fill',
    '#FACC15',
    '-draw',
    `rectangle 0,${h - botBannerH} ${w},${h - botBannerH + 8}`,
    // Headline text
    '-font',
    'DejaVu-Sans-Bold',
    '-gravity',
    'North',
    '-fill',
    '#FFFFFF',
    '-pointsize',
    '74',
    '-annotate',
    '+0+95',
    escapeImText(params.topLine.toUpperCase()),
    '-fill',
    accent,
    '-pointsize',
    '82',
    '-annotate',
    '+0+205',
    escapeImText(params.highlightLine.toUpperCase()),
    // Bottom shock hook + Brand
    '-fill',
    '#FACC15',
    '-pointsize',
    '60',
    '-annotate',
    `+0+${h - botBannerH + 62}`,
    escapeImText(params.bottomHook.toUpperCase()),
    '-fill',
    '#E2E8F0',
    '-pointsize',
    '34',
    '-annotate',
    `+0+${h - 108}`,
    'MR MEER OFFICIAL  ·  SUBSCRIBE',
    overlayPng,
  ];

  await runCmd('convert', args);
  await runCmd('ffmpeg', [
    '-y',
    '-i',
    params.bgImagePath,
    '-i',
    overlayPng,
    '-filter_complex',
    `color=c=black:s=${w}x${h}[canvas];[0:v]scale=${w}:${sceneH}:force_original_aspect_ratio=increase,crop=${w}:${sceneH},eq=contrast=1.18:saturation=1.28:brightness=0.02[scene];[canvas][scene]overlay=0:${topBannerH}[base];[base][1:v]overlay=0:0`,
    '-frames:v',
    '1',
    '-q:v',
    '2',
    params.outPath,
  ]);
}

export async function renderStudioHostStates(workDir: string, w: number, h: number): Promise<string[]> {
  const paths: string[] = [];
  const mouthRadii = [2, 6, 10, 14, 11];
  const browOffsets = [0, -2, -4, -6, -3];

  for (let i = 0; i < 5; i++) {
    const pngPath = path.join(workDir, `host_state_${i}.png`);
    const mr = mouthRadii[i];
    const bo = browOffsets[i];
    const cx = Math.round(w / 2);

    const args = [
      '-size',
      `${w}x${h}`,
      'xc:none',
      // Gaming Chair Backrest
      '-fill',
      '#18181B',
      '-stroke',
      '#DC2626',
      '-strokewidth',
      '5',
      '-draw',
      `roundrectangle ${cx - 118},${Math.round(h * 0.18)} ${cx + 118},${Math.round(h * 0.88)} 28,28`,
      // Headrest pillow
      '-fill',
      '#27272A',
      '-stroke',
      '#EF4444',
      '-strokewidth',
      '2',
      '-draw',
      `roundrectangle ${cx - 66},${Math.round(h * 0.21)} ${cx + 66},${Math.round(h * 0.29)} 12,12`,
      // Hoodie Torso
      '-fill',
      '#1E293B',
      '-stroke',
      '#334155',
      '-strokewidth',
      '3',
      '-draw',
      `roundrectangle ${cx - 110},${Math.round(h * 0.54)} ${cx + 110},${Math.round(h * 0.86)} 46,46`,
      // Neck
      '-stroke',
      'none',
      '-fill',
      '#D99B72',
      '-draw',
      `roundrectangle ${cx - 22},${Math.round(h * 0.44)} ${cx + 22},${Math.round(h * 0.57)} 12,12`,
      // Headphone Cups
      '-fill',
      '#DC2626',
      '-draw',
      `roundrectangle ${cx - 84},${Math.round(h * 0.28)} ${cx - 60},${Math.round(h * 0.40)} 10,10`,
      '-draw',
      `roundrectangle ${cx + 60},${Math.round(h * 0.28)} ${cx + 84},${Math.round(h * 0.40)} 10,10`,
      // Head
      '-fill',
      '#E3AA82',
      '-draw',
      `ellipse ${cx},${Math.round(h * 0.34)} 64,76 0,360`,
      // Hair cap
      '-fill',
      '#0F172A',
      '-draw',
      `ellipse ${cx},${Math.round(h * 0.23)} 64,34 180,360`,
      // Eyebrows
      '-stroke',
      '#0F172A',
      '-strokewidth',
      '5',
      '-draw',
      `line ${cx - 42},${Math.round(h * 0.30 + bo)} ${cx - 10},${Math.round(h * 0.29 + bo)}`,
      '-draw',
      `line ${cx + 10},${Math.round(h * 0.29 + bo)} ${cx + 42},${Math.round(h * 0.30 + bo)}`,
      // Eyes
      '-stroke',
      'none',
      '-fill',
      '#FFFFFF',
      '-draw',
      `ellipse ${cx - 25},${Math.round(h * 0.33)} 10,7 0,360`,
      '-draw',
      `ellipse ${cx + 25},${Math.round(h * 0.33)} 10,7 0,360`,
      '-fill',
      '#0F172A',
      '-draw',
      `circle ${cx - 25},${Math.round(h * 0.33)} ${cx - 25},${Math.round(h * 0.33) - 4}`,
      '-draw',
      `circle ${cx + 25},${Math.round(h * 0.33)} ${cx + 25},${Math.round(h * 0.33) - 4}`,
      // Mouth
      ...(mr <= 2
        ? [
            '-stroke',
            '#451A03',
            '-strokewidth',
            '4',
            '-draw',
            `line ${cx - 16},${Math.round(h * 0.415)} ${cx + 16},${Math.round(h * 0.415)}`,
          ]
        : [
            '-fill',
            '#450A0A',
            '-stroke',
            '#7F1D1D',
            '-strokewidth',
            '2',
            '-draw',
            `ellipse ${cx},${Math.round(h * 0.415)} 18,${mr} 0,360`,
          ]),
      // Desk & Broadcast Mic in front
      '-stroke',
      'none',
      '-fill',
      '#090D16',
      '-draw',
      `rectangle 0,${Math.round(h * 0.78)} ${w},${h}`,
      '-fill',
      '#DC2626',
      '-draw',
      `rectangle 0,${Math.round(h * 0.78)} ${w},${Math.round(h * 0.78) + 4}`,
      '-stroke',
      '#475569',
      '-strokewidth',
      '7',
      '-draw',
      `line ${cx - 140},${Math.round(h * 0.80)} ${cx - 55},${Math.round(h * 0.54)}`,
      '-fill',
      '#0F172A',
      '-stroke',
      '#94A3B8',
      '-strokewidth',
      '2',
      '-draw',
      `roundrectangle ${cx - 70},${Math.round(h * 0.48)} ${cx - 38},${Math.round(h * 0.60)} 10,10`,
      pngPath,
    ];

    await runCmd('convert', args);
    paths.push(pngPath);
  }
  return paths;
}

export function computeWavAmplitudeEnvelope(wavBuffer: Buffer, fps = 10): number[] {
  // Parse 16-bit PCM WAV after 44-byte header (find 'data' chunk safely)
  let dataOffset = 44;
  for (let i = 12; i < Math.min(wavBuffer.length - 8, 256); i++) {
    if (
      wavBuffer[i] === 0x64 &&
      wavBuffer[i + 1] === 0x61 &&
      wavBuffer[i + 2] === 0x74 &&
      wavBuffer[i + 3] === 0x61
    ) {
      dataOffset = i + 8;
      break;
    }
  }
  const sampleRate = wavBuffer.length >= 28 ? wavBuffer.readUInt32LE(24) || 24000 : 24000;
  const samplesPerWindow = Math.max(200, Math.floor(sampleRate / fps));
  const totalSamples = Math.floor((wavBuffer.length - dataOffset) / 2);
  const levels: number[] = [];

  for (let start = 0; start < totalSamples; start += samplesPerWindow) {
    let sumSq = 0;
    let count = 0;
    const end = Math.min(totalSamples, start + samplesPerWindow);
    for (let s = start; s < end; s++) {
      const sample = wavBuffer.readInt16LE(dataOffset + s * 2) / 32768;
      sumSq += sample * sample;
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    const state = rms < 0.018 ? 0 : rms < 0.05 ? 1 : rms < 0.11 ? 2 : rms < 0.19 ? 3 : 4;
    levels.push(state);
  }
  return levels;
}

export async function generateCategoryMusicWav(
  mood: CategoryConfig['musicMood'],
  durationSec: number,
  outPath: string
): Promise<void> {
  const sampleRate = 22050;
  const totalSamples = Math.max(sampleRate, Math.ceil(durationSec * sampleRate));
  const pcm = Buffer.alloc(totalSamples * 2);

  const chordFreqs: Record<CategoryConfig['musicMood'], number[][]> = {
    pulse: [
      [110, 164.81, 220],
      [98, 146.83, 196],
      [87.31, 130.81, 174.61],
      [98, 146.83, 196],
    ],
    piano: [
      [220, 261.63, 329.63],
      [174.61, 220, 261.63],
      [130.81, 196, 261.63],
      [196, 246.94, 293.66],
    ],
    strings: [
      [146.83, 220, 261.63],
      [130.81, 196, 246.94],
      [116.54, 174.61, 220],
      [110, 164.81, 220],
    ],
    cosmic: [
      [130.81, 196, 293.66],
      [146.83, 220, 329.63],
      [164.81, 246.94, 392.0],
      [130.81, 196, 293.66],
    ],
    uplifting: [
      [261.63, 329.63, 392.0],
      [196, 246.94, 293.66],
      [220, 261.63, 329.63],
      [174.61, 220, 261.63],
    ],
    horror: [
      [65.41, 98.0, 138.59],
      [61.74, 92.5, 130.81],
      [58.27, 87.31, 123.47],
      [65.41, 98.0, 138.59],
    ],
  };

  const chords = chordFreqs[mood];

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const bar = Math.floor(t / 2.0) % chords.length;
    const chord = chords[bar];
    const barFrac = (t % 2.0) / 2.0;

    let sample = 0;
    if (mood === 'pulse' || mood === 'cosmic') {
      const pulseEnv = 0.5 + 0.5 * Math.sin(2 * Math.PI * 2.0 * t);
      sample += Math.sin(2 * Math.PI * chord[0] * 0.5 * t) * 0.22 * pulseEnv;
      sample += Math.sin(2 * Math.PI * chord[1] * t) * 0.12;
      const arpNote = chord[Math.floor(t * 4) % chord.length] * 2;
      const arpEnv = Math.exp(-((t * 4) % 1) * 5);
      sample += Math.sin(2 * Math.PI * arpNote * t) * 0.1 * arpEnv;
    } else if (mood === 'horror') {
      sample += Math.sin(2 * Math.PI * chord[0] * t) * 0.28;
      sample += Math.sin(2 * Math.PI * (chord[1] + Math.sin(t * 0.7) * 2.5) * t) * 0.14;
      sample += Math.sin(2 * Math.PI * chord[2] * 2 * t) * 0.06 * (0.5 + 0.5 * Math.sin(t * 1.4));
    } else {
      const env = Math.sin(Math.PI * barFrac);
      const decay = Math.exp(-((t % 1.0) * 2.4));
      sample += Math.sin(2 * Math.PI * chord[0] * t) * 0.2 * (0.4 + 0.6 * decay);
      sample += Math.sin(2 * Math.PI * chord[1] * t) * 0.14 * env;
      sample += Math.sin(2 * Math.PI * chord[2] * t) * 0.1 * decay;
    }

    const fadeOut = durationSec - t < 1.5 ? Math.max(0, (durationSec - t) / 1.5) : 1;
    const val = Math.max(-1, Math.min(1, sample * 0.75 * fadeOut));
    pcm.writeInt16LE(Math.round(val * 32767), i * 2);
  }

  await writeMonoWav(outPath, pcm, sampleRate);
}

export async function generateSfxWav(
  type: 'whoosh' | 'chime' | 'pop' | 'riser',
  outPath: string
): Promise<void> {
  const sampleRate = 22050;
  const dur = type === 'riser' ? 1.4 : type === 'whoosh' ? 0.65 : type === 'chime' ? 0.85 : 0.25;
  const totalSamples = Math.ceil(dur * sampleRate);
  const pcm = Buffer.alloc(totalSamples * 2);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const u = t / dur;
    let s = 0;
    if (type === 'whoosh') {
      const noise = Math.random() * 2 - 1;
      const env = Math.sin(Math.PI * u);
      const sweep = Math.sin(2 * Math.PI * (140 + 520 * u) * t);
      s = (noise * 0.35 + sweep * 0.25) * env;
    } else if (type === 'riser') {
      const env = Math.pow(u, 1.8) * (1 - Math.max(0, (u - 0.9) * 10));
      s = Math.sin(2 * Math.PI * (120 + 680 * u * u) * t) * 0.4 * env;
    } else if (type === 'chime') {
      const env = Math.exp(-t * 5.2);
      s = (Math.sin(2 * Math.PI * 880 * t) * 0.35 + Math.sin(2 * Math.PI * 1318.5 * t) * 0.2) * env;
    } else {
      const env = Math.exp(-t * 18);
      s = Math.sin(2 * Math.PI * (420 + 480 * u) * t) * 0.45 * env;
    }
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2);
  }

  await writeMonoWav(outPath, pcm, sampleRate);
}

async function writeMonoWav(outPath: string, pcm: Buffer, sampleRate: number): Promise<void> {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  await fs.writeFile(outPath, Buffer.concat([header, pcm]));
}

export function generateAssSubtitles(
  entries: Array<{ startSec: number; endSec: number; text: string }>,
  w: number,
  h: number
): string {
  const fontSize = w >= 1800 && w > h ? 62 : w > h ? 44 : 52;
  const marginV = w >= 1800 && w > h ? 66 : w > h ? 52 : 160;
  // BorderStyle=1: crisp outline + soft drop shadow, ZERO dark background rectangle box!
  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: ${w}
PlayResY: ${h}
WrapStyle: 1

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,DejaVu Sans,${fontSize},&H00FFFFFF,&H0000FFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,3.5,2,2,40,40,${marginV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const lines: string[] = [];
  for (const entry of entries) {
    const words = entry.text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    if (words.length === 0) continue;
    const chunkSize = w > h ? 6 : 4;
    const chunks: string[][] = [];
    for (let i = 0; i < words.length; i += chunkSize) {
      chunks.push(words.slice(i, i + chunkSize));
    }
    const totalDur = Math.max(0.3, entry.endSec - entry.startSec);
    const chunkDur = totalDur / chunks.length;

    chunks.forEach((chunkWords, cIdx) => {
      const cStart = entry.startSec + cIdx * chunkDur;
      const cEnd = cStart + chunkDur;
      const wordDurCs = Math.max(8, Math.round((chunkDur * 100) / chunkWords.length));
      // Word-by-word karaoke highlight using ASS \kf tag (yellow highlight -> crisp white) with BorderStyle=1
      const assLine = chunkWords
        .map((wd) => `{\\kf${wordDurCs}}${escapeAss(wd)}`)
        .join(' ');
      lines.push(
        `Dialogue: 0,${formatAssTime(cStart)},${formatAssTime(cEnd)},Default,,0,0,0,,{\\1c&H00FFFF&\\2c&HFFFFFF&}${assLine}`
      );
    });
  }

  return header + lines.join('\n') + '\n';
}

function formatAssTime(sec: number): string {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${rem.toFixed(2).padStart(5, '0')}`;
}

function escapeAss(s: string): string {
  return s.replace(/[{}\\]/g, '');
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeImText(s: string): string {
  const cleaned = s.replace(/[\r\n]+/g, ' ').replace(/%/g, '%%').replace(/^@/, '\\@').trim();
  return cleaned || ' ';
}

function wrapText(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/);
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length <= maxChars) {
      cur = (cur + ' ' + w).trim();
    } else {
      if (cur) out.push(cur);
      cur = w;
      if (out.length >= maxLines) break;
    }
  }
  if (cur && out.length < maxLines) out.push(cur);
  return out;
}
