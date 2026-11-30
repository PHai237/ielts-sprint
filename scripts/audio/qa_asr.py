#!/usr/bin/env python
"""Round-trip QA for rendered listening audio: transcribe each line of the MP3 with an open Whisper model
(faster-whisper, MIT; QA tool only, nothing is shipped) and compare with the script.

This measures intelligibility to a machine: missing / repeated / mangled words, numbers and names. It does NOT
replace a human listening review (accent, naturalness, speaker consistency).

  .venv-tts/Scripts/python.exe scripts/audio/qa_asr.py --manifest .tts-cache/pilot/manifest.json --dir .tts-cache/pilot --parts ls_t1_p1
"""
import argparse, difflib, json, os, re, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FFMPEG = os.environ.get('FFMPEG', 'ffmpeg')
NUM = {'oh': '0', 'zero': '0', 'one': '1', 'two': '2', 'three': '3', 'four': '4', 'five': '5', 'six': '6', 'seven': '7', 'eight': '8', 'nine': '9'}


def norm_words(text):
    t = text.lower().replace('£', ' pounds ').replace('-', ' ').replace('—', ' ')
    t = re.sub(r"[^a-z0-9' ]", ' ', t)
    return [w for w in t.split() if w]


def compact(words):
    # spelled letters ("o k a f o r") and digit strings are compared as one run so ASR spacing does not matter
    s = ' '.join(words)
    s = re.sub(r'\b(?:[a-z] ){2,}[a-z]\b', lambda m: m.group(0).replace(' ', ''), s)
    return s.split()


def digits_to_words(words):
    out = []
    for w in words:
        out.append({'0': 'zero', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine'}.get(w, w))
    return out


def similarity(ref, hyp):
    a, b = compact(norm_words(ref)), compact(norm_words(hyp))
    sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
    return sm.ratio(), a, b


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--manifest', required=True)
    ap.add_argument('--dir', required=True)
    ap.add_argument('--parts', nargs='*')
    ap.add_argument('--data', default=str(ROOT / 'public/data/listening.json'))
    ap.add_argument('--model', default='base.en')
    ap.add_argument('--report', default=None)
    ap.add_argument('--cpu-threads', type=int, default=2)
    ap.add_argument('--local-only', action='store_true')
    args = ap.parse_args()
    import soundfile as sf
    from faster_whisper import WhisperModel
    print('Loading ASR model', args.model, flush=True)
    model = WhisperModel(args.model, device='cpu', compute_type='int8', cpu_threads=args.cpu_threads, local_files_only=args.local_only)
    mf = json.loads(Path(args.manifest).read_text(encoding='utf8'))
    data = {p['id']: p for p in json.loads(Path(args.data).read_text(encoding='utf8'))['parts']}
    report = {}
    for pid in args.parts or list(mf['parts']):
        e = mf['parts'][pid]
        mp3 = Path(args.dir) / Path(e['file']).name
        part = data[pid]
        scores, bad = [], []
        for i, (line, (s, t)) in enumerate(zip(part['lines'], e['lineTimes'])):
            print(pid, 'line', i, flush=True)
            with tempfile.TemporaryDirectory() as td:
                wav = Path(td) / 'x.wav'
                subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-ss', str(max(0, s - 0.15)), '-t', str(t - s + 0.4), '-i', str(mp3), '-ar', '16000', '-ac', '1', str(wav)], check=True, timeout=30)
                audio, _sr = sf.read(str(wav), dtype='float32')
                segs, _ = model.transcribe(audio, language='en', beam_size=5, condition_on_previous_text=False)
                hyp = ' '.join(x.text for x in segs)
            ref = line['text']
            r, a, b = similarity(ref, hyp)
            # numbers: accept digits vs words
            r2, _, _ = similarity(' '.join(digits_to_words(norm_words(ref))), ' '.join(digits_to_words(norm_words(hyp))))
            r = max(r, r2)
            scores.append(r)
            if r < 0.85:
                bad.append({'line': i, 'ratio': round(r, 2), 'ref': ref[:140], 'asr': hyp.strip()[:140]})
        report[pid] = {'lines': len(scores), 'meanSimilarity': round(sum(scores) / len(scores), 3), 'linesBelow085': bad}
        print(pid, 'mean', report[pid]['meanSimilarity'], 'below .85:', len(bad), flush=True)
        for b in bad:
            print('  ', b, flush=True)
    if args.report:
        Path(args.report).write_text(json.dumps({'asrModel': args.model, 'parts': report}, indent=1, ensure_ascii=False), encoding='utf8')


if __name__ == '__main__':
    main()
