import { Download, Mic, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatClock } from '../lib/timer';
import { Notice, cx } from './ui';

/** In-memory store so recordings survive tab switches within the session (they are never uploaded). */
const recordings = new Map<string, { url: string; seconds: number; type: string }>();

export const recorderSupported = () => typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

function pickMime(): string | undefined {
  const opts = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  return opts.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported?.(m));
}

export function Recorder({ id, maxSec, autoStart = false, onDone, compact = false }: { id: string; maxSec: number; autoStart?: boolean; onDone?: (sec: number) => void; compact?: boolean }) {
  const [state, setStateR] = useState<'idle' | 'recording' | 'done' | 'error'>(recordings.has(id) ? 'done' : 'idle');
  const [sec, setSec] = useState(recordings.get(id)?.seconds ?? 0);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAt = useRef(0);

  const cleanup = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };
  useEffect(() => () => { if (recRef.current?.state === 'recording') recRef.current.stop(); cleanup(); }, []);
  useEffect(() => { if (autoStart && state === 'idle') void start();   }, [autoStart]);

  async function start() {
    setError(null);
    if (!recorderSupported()) { setStateR('error'); setError('Trình duyệt không hỗ trợ ghi âm (MediaRecorder). Hãy dùng Chrome, Edge, Firefox hoặc Safari bản mới qua HTTPS.'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = pickMime();
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        const seconds = Math.round((Date.now() - startedAt.current) / 1000);
        const type = rec.mimeType || 'audio/webm';
        const old = recordings.get(id);
        if (old) URL.revokeObjectURL(old.url);
        recordings.set(id, { url: URL.createObjectURL(new Blob(chunks, { type })), seconds, type });
        setSec(seconds);
        setStateR('done');
        cleanup();
        onDone?.(seconds);
      };
      recRef.current = rec;
      startedAt.current = Date.now();
      rec.start();
      setSec(0);
      setStateR('recording');
      timerRef.current = setInterval(() => {
        const s = Math.floor((Date.now() - startedAt.current) / 1000);
        setSec(s);
        if (s >= maxSec && rec.state === 'recording') rec.stop();
      }, 250);
    } catch (e) {
      cleanup();
      setStateR('error');
      const name = e instanceof DOMException ? e.name : '';
      setError(name === 'NotAllowedError' || name === 'SecurityError'
        ? 'Bạn chưa cho phép dùng micro. Bấm biểu tượng ổ khoá trên thanh địa chỉ → cho phép Micro, rồi thử lại. Bạn vẫn có thể luyện nói to theo câu hỏi mà không ghi âm.'
        : name === 'NotFoundError' ? 'Không tìm thấy micro trên thiết bị.' : `Không ghi âm được: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  const stop = () => { if (recRef.current?.state === 'recording') recRef.current.stop(); };
  const rec = recordings.get(id);
  return (
    <div className={cx('flex flex-wrap items-center gap-2', compact ? '' : 'mt-2')}>
      {state === 'recording' ? (
        <button className="btn bg-rose-600 text-white hover:bg-rose-700" onClick={stop}><Square className="h-4 w-4 fill-current" />Dừng · {formatClock(sec)} / {formatClock(maxSec)}</button>
      ) : (
        <button className="btn btn-outline" onClick={() => void start()}><Mic className="h-4 w-4" />{state === 'done' ? 'Ghi lại' : 'Ghi âm'}</button>
      )}
      {state === 'recording' && <span className="h-2.5 w-2.5 rounded-full bg-rose-600" aria-label="đang ghi" />}
      {state === 'done' && rec && (
        <>
          <audio controls src={rec.url} className="h-9 max-w-full" />
          <span className="text-xs text-slate-500">{rec.seconds}s</span>
          <a className="btn btn-ghost px-2" href={rec.url} download={`${id}.${rec.type.includes('mp4') ? 'm4a' : 'webm'}`} title="Tải bản ghi về máy"><Download className="h-4 w-4" /></a>
        </>
      )}
      {error && <Notice tone="warn" className="w-full">{error}</Notice>}
    </div>
  );
}
