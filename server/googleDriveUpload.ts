import fs from 'node:fs/promises';
import path from 'node:path';

export interface DriveUploadStatus {
  uploadId: string;
  jobId: string;
  status: 'running' | 'completed' | 'failed';
  progress: number;
  stage: string;
  bytesUploaded: number;
  totalBytes: number;
  folderName: string;
  userEmail?: string;
  driveVideoId?: string;
  driveVideoUrl?: string;
  driveVideoDownloadUrl?: string;
  driveThumbId?: string;
  driveThumbUrl?: string;
  error?: string;
}

const CHUNK_SIZE = 8 * 1024 * 1024; // Exact multiple of 256 KiB required by Google Drive Resumable Upload API

export async function verifyGoogleDriveBearerToken(
  bearerHeaderOrToken: string
): Promise<{ accessToken: string; email: string; displayName: string }> {
  const accessToken = bearerHeaderOrToken.replace(/^Bearer\s+/i, '').trim();
  if (!accessToken) {
    throw new Error('Missing Google Drive access token.');
  }

  const res = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName)', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401 || res.status === 403) {
    throw new Error('Google Drive session expired or unauthorized. Please sign in with Google again.');
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google Drive verification failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    user?: { emailAddress?: string; displayName?: string };
  };

  return {
    accessToken,
    email: data.user?.emailAddress || 'Connected Account',
    displayName: data.user?.displayName || 'Google User',
  };
}

async function findOrCreateFolder(accessToken: string, folderName: string): Promise<string> {
  const query = `name = '${folderName.replace(/'/g, "\\'")}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)&spaces=drive`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (searchRes.ok) {
    const searchJson = (await searchRes.json()) as { files?: Array<{ id?: string; name?: string }> };
    const existing = searchJson.files?.[0]?.id;
    if (existing) return existing;
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => '');
    throw new Error(`Could not create Drive folder (${createRes.status}): ${errText.slice(0, 200)}`);
  }
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

async function resumableUploadFile(params: {
  accessToken: string;
  localPath: string;
  driveFileName: string;
  mimeType: string;
  folderId: string;
  onChunkProgress: (bytesUploaded: number, totalBytes: number) => void;
}): Promise<{ id: string; name: string; webViewLink: string; webContentLink: string }> {
  const stat = await fs.stat(params.localPath);
  const totalBytes = stat.size;
  if (totalBytes <= 0) {
    throw new Error(`File ${path.basename(params.localPath)} is empty.`);
  }

  const initRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,webViewLink,webContentLink,size',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': params.mimeType,
        'X-Upload-Content-Length': String(totalBytes),
      },
      body: JSON.stringify({
        name: params.driveFileName,
        parents: [params.folderId],
      }),
    }
  );

  if (!initRes.ok) {
    const errText = await initRes.text().catch(() => '');
    if (initRes.status === 401 || initRes.status === 403) {
      throw new Error('Google Drive authorization expired or missing Drive permission. Please sign in again.');
    }
    throw new Error(`Failed to initiate Google Drive upload (${initRes.status}): ${errText.slice(0, 220)}`);
  }

  const sessionUri = initRes.headers.get('location');
  if (!sessionUri) {
    throw new Error('Google Drive did not return a resumable upload session URI.');
  }

  const handle = await fs.open(params.localPath, 'r');
  try {
    let offset = 0;
    while (offset < totalBytes) {
      const length = Math.min(CHUNK_SIZE, totalBytes - offset);
      const buf = Buffer.allocUnsafe(length);
      const { bytesRead } = await handle.read(buf, 0, length, offset);
      const slice = bytesRead === length ? buf : buf.subarray(0, bytesRead);
      const end = offset + slice.length - 1;

      const putRes = await fetch(sessionUri, {
        method: 'PUT',
        headers: {
          'Content-Length': String(slice.length),
          'Content-Type': params.mimeType,
          'Content-Range': `bytes ${offset}-${end}/${totalBytes}`,
        },
        body: new Uint8Array(slice),
      });

      if (putRes.status === 308) {
        const rangeHdr = putRes.headers.get('range');
        if (rangeHdr) {
          const match = rangeHdr.match(/bytes=0-(\d+)/i);
          offset = match ? Number(match[1]) + 1 : offset + slice.length;
        } else {
          offset += slice.length;
        }
        params.onChunkProgress(offset, totalBytes);
        continue;
      }

      if (putRes.status === 200 || putRes.status === 201) {
        const fileData = (await putRes.json()) as {
          id: string;
          name?: string;
          webViewLink?: string;
          webContentLink?: string;
        };
        params.onChunkProgress(totalBytes, totalBytes);
        return {
          id: fileData.id,
          name: fileData.name || params.driveFileName,
          webViewLink: fileData.webViewLink || `https://drive.google.com/file/d/${fileData.id}/view`,
          webContentLink:
            fileData.webContentLink || `https://drive.google.com/uc?export=download&id=${fileData.id}`,
        };
      }

      const errBody = await putRes.text().catch(() => '');
      throw new Error(`Google Drive chunk upload failed (${putRes.status}): ${errBody.slice(0, 220)}`);
    }

    throw new Error('Google Drive upload ended before receiving completion confirmation.');
  } finally {
    await handle.close();
  }
}

export async function uploadRenderArtifactsToDrive(params: {
  accessToken: string;
  userEmail: string;
  videoPath: string;
  thumbPath?: string;
  driveTitle: string;
  jobId: string;
  onProgress: (patch: Partial<DriveUploadStatus>) => void;
}): Promise<{
  driveVideoId: string;
  driveVideoUrl: string;
  driveVideoDownloadUrl: string;
  driveThumbId?: string;
  driveThumbUrl?: string;
}> {
  const folderName = 'Mr Meerz Official Videos';
  const safeBase =
    params.driveTitle
      .replace(/[^\w\s-]+/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 56) || `Mr-Meerz-${params.jobId}`;

  params.onProgress({
    stage: 'Creating Mr Meerz Official Videos folder in Google Drive...',
    progress: 3,
    userEmail: params.userEmail,
    folderName,
  });

  const folderId = await findOrCreateFolder(params.accessToken, folderName);

  const videoStat = await fs.stat(params.videoPath);
  const thumbExists = params.thumbPath
    ? await fs
        .stat(params.thumbPath)
        .then((s) => s.size > 0)
        .catch(() => false)
    : false;
  const thumbStat = thumbExists && params.thumbPath ? await fs.stat(params.thumbPath) : null;
  const totalBytes = videoStat.size + (thumbStat?.size ?? 0);

  let driveThumbId: string | undefined;
  let driveThumbUrl: string | undefined;

  if (thumbExists && params.thumbPath && thumbStat) {
    params.onProgress({
      stage: 'Uploading High-CTR Thumbnail (.jpg) to Google Drive...',
      progress: 6,
      totalBytes,
    });
    const thumbUploaded = await resumableUploadFile({
      accessToken: params.accessToken,
      localPath: params.thumbPath,
      driveFileName: `${safeBase}-${params.jobId}-thumbnail.jpg`,
      mimeType: 'image/jpeg',
      folderId,
      onChunkProgress: (uploaded) => {
        params.onProgress({
          bytesUploaded: uploaded,
          totalBytes,
          progress: Math.max(6, Math.round((uploaded / totalBytes) * 100)),
        });
      },
    });
    driveThumbId = thumbUploaded.id;
    driveThumbUrl = thumbUploaded.webViewLink;
  }

  const baseOffset = thumbStat?.size ?? 0;
  params.onProgress({
    stage: `Streaming MP4 (${(videoStat.size / (1024 * 1024)).toFixed(1)} MB) to Google Drive...`,
    totalBytes,
  });

  const videoUploaded = await resumableUploadFile({
    accessToken: params.accessToken,
    localPath: params.videoPath,
    driveFileName: `${safeBase}-${params.jobId}.mp4`,
    mimeType: 'video/mp4',
    folderId,
    onChunkProgress: (uploaded) => {
      const combined = baseOffset + uploaded;
      params.onProgress({
        bytesUploaded: combined,
        totalBytes,
        progress: Math.min(99, Math.max(8, Math.round((combined / totalBytes) * 100))),
        stage: `Uploading MP4 to Google Drive (${(uploaded / (1024 * 1024)).toFixed(1)} / ${(
          videoStat.size /
          (1024 * 1024)
        ).toFixed(1)} MB)...`,
      });
    },
  });

  return {
    driveVideoId: videoUploaded.id,
    driveVideoUrl: videoUploaded.webViewLink,
    driveVideoDownloadUrl: videoUploaded.webContentLink,
    driveThumbId,
    driveThumbUrl,
  };
}

export async function uploadGameFileToDrive(params: {
  accessToken: string;
  userEmail: string;
  localPath: string;
  driveFileName: string;
  folderName?: string;
}): Promise<{
  id: string;
  name: string;
  webViewLink: string;
  webContentLink: string;
  folderName: string;
  userEmail: string;
}> {
  const folderName = params.folderName || 'Modi Mumbai Streets 3D';
  const folderId = await findOrCreateFolder(params.accessToken, folderName);
  const uploaded = await resumableUploadFile({
    accessToken: params.accessToken,
    localPath: params.localPath,
    driveFileName: params.driveFileName,
    mimeType: 'text/html',
    folderId,
    onChunkProgress: () => {},
  });
  return {
    ...uploaded,
    folderName,
    userEmail: params.userEmail,
  };
}
