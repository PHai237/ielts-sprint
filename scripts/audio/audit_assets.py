"""Independent release audit. FFPROBE/FFMPEG may be absolute paths; tools are never shipped."""
import hashlib
import json
import os
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def main():
    import numpy as np
    import soundfile as sf
    manifest = json.loads((ROOT / 'public/audio/kokoro/manifest.json').read_text(encoding='utf8'))
    by_file = {entry['file']: entry for entry in manifest['parts'].values()}
    report = []
    for path in sorted((ROOT / 'public/audio').rglob('*.mp3')):
        rel = path.relative_to(ROOT / 'public').as_posix()
        result = subprocess.run([os.environ.get('FFPROBE', 'ffprobe'), '-v', 'error', '-show_format', '-show_streams', '-of', 'json', str(path)], capture_output=True, check=True, timeout=30)
        probe = json.loads(result.stdout)
        duration = float(probe['format']['duration'])
        assert path.stat().st_size > 1000 and duration > 10, rel
        subprocess.run([os.environ.get('FFMPEG', 'ffmpeg'), '-v', 'error', '-i', str(path), '-f', 'null', '-'], capture_output=True, check=True, timeout=60)
        row = {'file': rel, 'bytes': path.stat().st_size, 'duration': duration, 'decoded': True}
        if rel in by_file:
            entry = by_file[rel]
            assert hashlib.sha256(path.read_bytes()).hexdigest() == entry['mp3Sha256'], rel
            assert abs(duration - entry['durationSec']) < 0.3, rel
            audio, sr = sf.read(path, dtype='float32')
            assert audio.ndim == 1, rel
            for start, end in entry['lineTimes']:
                assert 0 <= start < end <= duration, rel
                assert float(np.sqrt(np.mean(audio[int(start*sr):int(end*sr)] ** 2))) > 0.0001, (rel, start, 'silent line')
            assert all(0 <= h['at'] < duration and h['ms'] > 0 for h in entry['holds']), rel
            row['nonSilentLines'] = len(entry['lineTimes'])
        report.append(row)
        print(rel, 'OK', round(duration, 2), 'seconds', flush=True)
    out = ROOT / 'docs/generated/final-audio-assets.json'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf8')


if __name__ == '__main__':
    main()
