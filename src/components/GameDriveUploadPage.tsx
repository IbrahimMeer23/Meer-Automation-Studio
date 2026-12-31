import { useEffect, useState } from 'react';
import { CheckCircle2, Download, ExternalLink, FolderUp, Loader2, LogOut, ShieldCheck } from 'lucide-react';
import {
  clearGoogleDriveAccessToken,
  getGoogleDriveAccessToken,
  googleDriveLogout,
  googleDriveSignIn,
  initGoogleDriveAuth,
} from '../lib/googleDrive';

interface UploadedDriveResult {
  id: string;
  name: string;
  webViewLink: string;
  webContentLink: string;
  folderName: string;
  userEmail: string;
}

export function GameDriveUploadPage() {
  const [needsAuth, setNeedsAuth] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState<UploadedDriveResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = initGoogleDriveAuth(
      (user) => {
        setNeedsAuth(false);
        setUserEmail(user.email || user.displayName || 'Connected Google Account');
      },
      (user) => {
        setNeedsAuth(true);
        setUserEmail(user?.email || null);
      }
    );
    return () => unsub();
  }, []);

  const handleGoogleSignIn = async () => {
    setError(null);
    setSigningIn(true);
    try {
      const res = await googleDriveSignIn();
      setNeedsAuth(false);
      setUserEmail(res.user.email || res.user.displayName || 'Connected Google Account');
      setConfirmOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed. Please try again.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await googleDriveLogout();
    setNeedsAuth(true);
    setUserEmail(null);
    setConfirmOpen(false);
    setUploaded(null);
  };

  const handleConfirmUpload = async () => {
    const token = getGoogleDriveAccessToken();
    if (!token) {
      setNeedsAuth(true);
      setConfirmOpen(false);
      setError('Please sign in with Google first.');
      return;
    }

    setConfirmOpen(false);
    setUploading(true);
    setError(null);

    try {
      const res = await fetch('/api/drive/upload-game', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const data = (await res.json()) as { uploaded?: UploadedDriveResult; error?: string };
      if (res.status === 401) {
        clearGoogleDriveAccessToken();
        setNeedsAuth(true);
        throw new Error(data.error || 'Google Drive session expired. Please sign in again.');
      }
      if (!res.ok || !data.uploaded) {
        throw new Error(data.error || 'Failed to upload file to Google Drive.');
      }
      setUploaded(data.uploaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl border border-amber-500/35 bg-[#0E1525] p-6 shadow-2xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            Modi: Mumbai Streets 3D — Definitive Edition
          </span>
          <a
            href="/download/modi-game"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>1-Click Download (.html)</span>
          </a>
        </div>

        <div>
          <h1 className="text-xl font-bold text-white">Save Game to Your Google Drive</h1>
          <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
            Sign in with your Google account to save <span className="font-mono text-amber-300">modi-mumbai-streets-3d-definitive.html</span> (188 KB single-file 3D game) directly into your Google Drive folder <span className="font-semibold text-white">Modi Mumbai Streets 3D</span>.
          </p>
        </div>

        {needsAuth ? (
          <div className="rounded-xl border border-slate-800 bg-[#090E1A] p-4 space-y-3">
            <div className="text-xs text-slate-300">
              Google permission is required so the file can be saved to your own Google Drive.
            </div>
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="gsi-material-button inline-flex items-center gap-3 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow hover:bg-slate-100 disabled:opacity-60"
            >
              <span className="gsi-material-button-icon w-5 h-5 block">
                <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  <path fill="none" d="M0 0h48v48H0z" />
                </svg>
              </span>
              <span>{signingIn ? 'Connecting Google Account...' : 'Sign in with Google'}</span>
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-medium text-emerald-200">
                Signed in as <span className="font-bold text-white">{userEmail}</span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
              >
                <LogOut className="h-3 w-3" />
                <span>Sign Out</span>
              </button>
            </div>

            {!confirmOpen && !uploaded && (
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                disabled={uploading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Uploading to Google Drive...</span>
                  </>
                ) : (
                  <>
                    <FolderUp className="h-4 w-4" />
                    <span>Upload Game HTML to My Google Drive</span>
                  </>
                )}
              </button>
            )}

            {confirmOpen && (
              <div className="rounded-lg border border-amber-400/50 bg-[#0B111E] p-3.5 space-y-3">
                <div className="flex items-start gap-2 text-xs text-slate-200">
                  <ShieldCheck className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    Confirm creating <strong className="text-white">modi-mumbai-streets-3d-definitive.html</strong> inside folder <strong className="text-white">Modi Mumbai Streets 3D</strong> in <strong className="text-amber-200">{userEmail}</strong>?
                  </span>
                </div>
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(false)}
                    className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmUpload}
                    className="rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    Confirm &amp; Upload
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {uploaded && (
          <div className="rounded-xl border border-emerald-500/45 bg-emerald-500/15 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-200">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span>Uploaded to Google Drive ({uploaded.folderName})</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={uploaded.webViewLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Open in Google Drive</span>
              </a>
              <a
                href={uploaded.webContentLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Drive Direct Download</span>
              </a>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        <div className="pt-2 border-t border-slate-800 flex flex-wrap justify-between gap-2 text-xs text-slate-400">
          <a href="/outputs/modi-mumbai-streets-3d-definitive.html" target="_blank" rel="noreferrer" className="text-amber-300 hover:underline">
            Play Game in Browser
          </a>
          <a href="/" className="hover:text-white">
            Back to Studio
          </a>
        </div>
      </div>
    </div>
  );
}
