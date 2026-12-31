import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

interface GofileServerEntry {
  name: string;
  zone?: string;
}

interface GofileUploadResponse {
  status?: string;
  data?: {
    downloadPage?: string;
    parentFolder?: string;
    guestToken?: string;
    code?: string;
  };
}

export interface MirrorUploadResult {
  folderUrl: string;
  hostName: string;
}

async function fetchGofileServers(): Promise<string[]> {
  try {
    const res = await fetch('https://api.gofile.io/servers', {
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return ['upload'];
    const json = (await res.json()) as {
      status?: string;
      data?: { servers?: GofileServerEntry[]; serversAllZone?: GofileServerEntry[] };
    };
    const list = json?.data?.servers || json?.data?.serversAllZone || [];
    const names = list.map((s) => s?.name).filter((n): n is string => Boolean(n));
    return names.length > 0 ? names.slice(0, 4) : ['upload'];
  } catch {
    return ['upload'];
  }
}

async function curlGofileUpload(
  serverName: string,
  filePath: string,
  folderId?: string,
  guestToken?: string
): Promise<GofileUploadResponse> {
  const endpoint = `https://${serverName}.gofile.io/contents/uploadfile`;
  const args = ['-sS', '--max-time', '180', '-F', `file=@${filePath}`];
  if (folderId && guestToken) {
    args.push('-H', `Authorization: Bearer ${guestToken}`, '-F', `folderId=${folderId}`);
  }
  args.push(endpoint);

  const { stdout } = await execFileAsync('curl', args, {
    timeout: 185_000,
    maxBuffer: 2 * 1024 * 1024,
  });
  return JSON.parse(stdout) as GofileUploadResponse;
}

export async function uploadFilesToGofile(filePaths: string[]): Promise<MirrorUploadResult> {
  const existingPaths: string[] = [];
  for (const p of filePaths) {
    try {
      const st = await fs.stat(p);
      if (st.isFile() && st.size > 0) existingPaths.push(p);
    } catch {
      // skip missing file
    }
  }
  if (existingPaths.length === 0) {
    throw new Error('No output files available to upload to mobile mirror.');
  }

  const servers = await fetchGofileServers();
  let lastError: Error | null = null;

  for (const serverName of servers) {
    try {
      const firstResp = await curlGofileUpload(serverName, existingPaths[0]);
      if (firstResp.status !== 'ok' || !firstResp.data?.downloadPage) {
        throw new Error(`Gofile upload rejected by ${serverName}`);
      }
      const folderUrl = firstResp.data.downloadPage;
      const folderId = firstResp.data.parentFolder;
      const guestToken = firstResp.data.guestToken;

      for (let i = 1; i < existingPaths.length; i++) {
        if (folderId && guestToken) {
          await curlGofileUpload(serverName, existingPaths[i], folderId, guestToken).catch(() => null);
        }
      }

      return {
        folderUrl,
        hostName: 'Gofile (No-Login Mobile Link)',
      };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }

  throw lastError || new Error('Mobile mirror upload failed across Gofile servers.');
}
