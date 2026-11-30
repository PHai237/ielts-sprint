"""Spoken-form normalisation applied ONLY to the text sent to the TTS engine.
The transcript shown in the app is never changed. Every rule is deliberately small and listed here."""
import re

ONES = ['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen']
TENS = ['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety']

def words(n: int) -> str:
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10] + ('-' + ONES[n % 10] if n % 10 else '')
    if n < 1000: return ONES[n // 100] + ' hundred' + (' and ' + words(n % 100) if n % 100 else '')
    return str(n)

def clock(h: int, m: int) -> str:
    if m == 0: return words(h) + " o'clock"
    if m < 10: return f"{words(h)} oh {words(m)}"
    return f"{words(h)} {words(m)}"

def year(y: int) -> str:
    if 2000 <= y <= 2009: return 'two thousand' + (' and ' + words(y - 2000) if y > 2000 else '')
    return f"{words(y // 100)} {words(y % 100)}" if y % 100 else f"{words(y // 100)} hundred"

LETTER = {'A': 'ay', 'B': 'bee', 'C': 'see', 'D': 'dee', 'E': 'ee', 'F': 'eff', 'G': 'jee', 'H': 'aitch', 'I': 'eye', 'J': 'jay', 'K': 'kay',
          'L': 'el', 'M': 'em', 'N': 'en', 'O': 'oh', 'P': 'pee', 'Q': 'cue', 'R': 'ar', 'S': 'ess', 'T': 'tee', 'U': 'you', 'V': 'vee',
          'W': 'double you', 'X': 'ex', 'Y': 'why', 'Z': 'zed'}
SPELLED = re.compile(r'(?<![A-Za-z])((?:[A-Z]\.\s*){2,})')

def spell_letters(text: str, accent: str) -> str:
    """"O. K. A. F." is read as letter names ("oh, kay, ay, eff"), never as the word OK."""
    names = dict(LETTER, Z='zee' if accent == 'us' else 'zed')
    def repl(m):
        letters = re.findall(r'[A-Z]', m.group(1))
        tail = m.group(1)[len(m.group(1).rstrip()):]
        return ', '.join(names[c] for c in letters) + '.' + tail
    return SPELLED.sub(repl, text)

RULES = [
    # 6.45  ->  six forty-five   (only H.MM with a plausible clock value)
    (re.compile(r'(?<![\d.])(\d{1,2})\.([0-5]\d)(?![\d])'), lambda m: clock(int(m.group(1)), int(m.group(2))) if int(m.group(1)) <= 24 else m.group(0)),
    # years 1900-2099
    (re.compile(r'\b(19\d\d|20\d\d)\b'), lambda m: year(int(m.group(1)))),
    # 4B -> four B
    (re.compile(r'\b(\d{1,2})([A-Z])\b'), lambda m: f"{words(int(m.group(1)))} {m.group(2)}"),
    # plain integers up to 999
    (re.compile(r'(?<![\d.])(?<!\d,)(\d{1,3})(?![\d.]|,\d)'), lambda m: words(int(m.group(1)))),
    (re.compile(r'\bGP\b'), lambda m: 'G P'),
    (re.compile(r'\bID\b'), lambda m: 'I D'),
]

def spoken(text: str, accent: str = 'uk') -> str:
    out = spell_letters(text, accent)
    for rx, fn in RULES:
        out = rx.sub(fn, out)
    return out
