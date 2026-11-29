"""Content check: run before every commit.  python tools/check.py"""
import json, sys, difflib, collections, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'data'
load = lambda n: json.loads((ROOT / f'{n}.json').read_text(encoding='utf-8'))
errors, warns = [], []

def check_mc(items, kind, need_blank=False):
    for q in items:
        o = q['o']
        if len(o) != 4: errors.append(f"{q.get('id')}: needs 4 options")
        if len(set(x.lower() for x in o)) != len(o): errors.append(f"{q.get('id')}: duplicate options")
        if not 0 <= q['a'] < len(o): errors.append(f"{q.get('id')}: answer out of range")
        if need_blank and q['q'].count('____') != 1: errors.append(f"{q['id']}: needs exactly one ____")
        if not q.get('ex'): warns.append(f"{q.get('id')}: no explanation")

ids = collections.Counter()
sc, rs, rc, exp, vocab = load('sc'), load('rs'), load('rc'), load('exp'), load('vocab')
for lst in (sc, rs, rc, exp['grammar'], exp['wordform'], exp['writing']):
    ids.update(x['id'] for x in lst)
errors += [f'duplicate id {i}' for i, c in ids.items() if c > 1]

check_mc(sc, 'sc', True); check_mc(rs, 'rs'); check_mc(exp['grammar'], 'gr', True)
for p in rc:
    if len(p['qs']) != 5: errors.append(f"{p['id']}: needs 5 questions")
    check_mc([dict(q, id=f"{p['id']}.{i}") for i, q in enumerate(p['qs'])], 'rc')

# near-duplicate stems
for name, lst in (('sc', sc), ('rs', rs)):
    for i, a in enumerate(lst):
        for b in lst[i + 1:]:
            r = difflib.SequenceMatcher(None, a['q'].lower(), b['q'].lower()).ratio()
            if r > .75: warns.append(f"{a['id']} ~ {b['id']} similar stems ({r:.2f})")

# the same correct word used too often
right = collections.Counter(q['o'][q['a']].lower() for q in sc)
warns += [f"SC answer '{w}' used {c} times" for w, c in right.items() if c > 2]

words = collections.Counter(w['w'].lower() for w in vocab['words'])
errors += [f"vocab duplicate '{w}'" for w, c in words.items() if c > 1]
groups = {g['id'] for g in vocab['groups']}
errors += [f"vocab '{w['w']}' bad group" for w in vocab['words'] if w['g'] not in groups]

def table(lst, name):
    c = collections.Counter((q['pool'], q['lvl']) for q in lst)
    return f"{name}: " + ', '.join(f"{p}/L{l}={n}" for (p, l), n in sorted(c.items()))
print(table(sc, 'SC')); print(table(rs, 'RS')); print(table(rc, 'RC (passages)'))
print(f"vocab: {len(vocab['words'])} words, " + ', '.join(f"{g}={n}" for g, n in collections.Counter(w['g'] for w in vocab['words']).items()))
ex = lambda t: sum(1 for q in t if q['pool'] == 'exam')
print(f"fresh exams: {min(ex(sc) // 12, ex(rs) // 6, ex(rc))}")
for w in warns: print('WARN', w)
for e in errors: print('ERROR', e)
sys.exit(1 if errors else 0)
