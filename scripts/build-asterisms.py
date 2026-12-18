# Builds src/app/data/asterisms.json (Reveal screen star patterns) from the HYG star database.
# Usage: python3 scripts/build-asterisms.py <hygdata_v41.csv> src/app/data/asterisms.json
# HYG v4.1 (CC BY-SA 4.0): https://github.com/astronexus/HYG-Database (hyg/CURRENT/hygdata_v41.csv)
import csv, json, sys
rows = list(csv.DictReader(open(sys.argv[1], encoding='utf-8')))
def find(con, key):
    c = []
    for r in rows:
        if r['con'] != con: continue
        b = r['bayer']
        if key.isdigit():
            ok = r['flam'] == key and not b
            ok = ok or r['flam'] == key
        else:
            ok = b == key or (('-' not in key) and b.split('-')[0] == key)
        if ok: c.append(r)
    if not c: raise SystemExit(f'missing {con} {key}')
    r = min(c, key=lambda r: float(r['mag']))
    return r
GREEK = {'Alp':'α','Bet':'β','Gam':'γ','Del':'δ','Eps':'ε','Zet':'ζ','Eta':'η','The':'θ','Iot':'ι','Kap':'κ','Lam':'λ','Mu':'μ','Nu':'ν','Pi':'π','Rho':'ρ','Sig':'σ','Tau':'τ','Ups':'υ','Phi':'φ'}
SUP = {'1':'¹','2':'²'}
def label(r, con):
    b = r['bayer']
    if b:
        base, _, n = b.partition('-')
        return GREEK.get(base, base) + (SUP.get(n, '') if n else '') + ' ' + con
    return r['flam'] + ' ' + con
# id, stars [(con,key)], polylines (index lists), note
D = [
 (1, [('Ari','Bet'),('Ari','Gam')], [[0,1]], None),
 (2, [('Ari','35'),('Ari','39'),('Ari','41')], [[0,1,2,0]], None),
 (3, [('Tau','Eta'),('Tau','27'),('Tau','17'),('Tau','20'),('Tau','23'),('Tau','19')], [], 'The Pleiades: the six brightest members, drawn as a cluster without lines.'),
 (4, [('Tau','Alp'),('Tau','The-2'),('Tau','Gam'),('Tau','Del-1'),('Tau','Eps')], [[0,1,2,3,4]], 'Source lists Aldebaran; drawn as the Hyades "cart" of five stars, as on the Design 2.0 Reveal board.'),
 (5, [('Ori','Lam'),('Ori','Phi-1'),('Ori','Phi-2')], [[0,1,2,0]], None),
 (6, [('Ori','Alp')], [], None),
 (7, [('Gem','Alp'),('Gem','Bet')], [[0,1]], None),
 (8, [('Cnc','Gam'),('Cnc','Del'),('Cnc','The')], [[0,1,2]], None),
 (9, [('Hya','Del'),('Hya','Eps'),('Hya','Rho'),('Hya','Eta'),('Hya','Sig')], [[0,1,2,3,4,0]], None),
 (10, [('Leo','Alp'),('Leo','Eta'),('Leo','Gam-1'),('Leo','Zet'),('Leo','Mu'),('Leo','Eps')], [[0,1,2,3,4,5]], 'Source lists Regulus; drawn as the Sickle of Leo around it (Magha is traditionally a figure of several stars).'),
 (11, [('Leo','Del'),('Leo','The')], [[0,1]], None),
 (12, [('Leo','Bet'),('Leo','93')], [[0,1]], 'Source lists Denebola; 93 Leonis is added as the second star of the traditional pair.'),
 (13, [('Crv','Gam'),('Crv','Del'),('Crv','Bet'),('Crv','Eps'),('Crv','Alp')], [[0,1,2,3,0],[3,4]], None),
 (14, [('Vir','Alp')], [], None),
 (15, [('Boo','Alp')], [], None),
 (16, [('Lib','Iot-1'),('Lib','Alp-2'),('Lib','Bet'),('Lib','Gam')], [[0,1,2,3]], None),
 (17, [('Sco','Bet-1'),('Sco','Del'),('Sco','Pi')], [[0,1,2]], None),
 (18, [('Sco','Sig'),('Sco','Alp'),('Sco','Tau')], [[0,1,2]], None),
 (19, [('Sco','Eps'),('Sco','Mu-1'),('Sco','Zet-2'),('Sco','Eta'),('Sco','The'),('Sco','Iot-1'),('Sco','Kap'),('Sco','Lam')], [[0,1,2,3,4,5,6,7]], 'Source also lists ν Sco (Jabbah, in the head of Scorpius); only the tail is drawn.'),
 (20, [('Sgr','Del'),('Sgr','Eps')], [[0,1]], None),
 (21, [('Sgr','Zet'),('Sgr','Sig')], [[0,1]], None),
 (22, [('Aql','Gam'),('Aql','Alp'),('Aql','Bet')], [[0,1,2]], None),
 (23, [('Del','Bet'),('Del','Alp'),('Del','Gam'),('Del','Del')], [[0,1,2,3,0]], None),
 (24, [('Aqr','Gam')], [], 'Some sources give λ Aquarii instead.'),
 (25, [('Peg','Alp'),('Peg','Bet')], [[0,1]], None),
 (26, [('Peg','Gam'),('And','Alp')], [[0,1]], None),
 (27, [('Psc','Zet')], [], None),
]
out = []
for nid, specs, lines, note in D:
    stars = []
    for con, key in specs:
        r = find(con, key)
        s = {'id': label(r, con), 'ra': round(float(r['ra']) * 15, 4), 'dec': round(float(r['dec']), 4), 'mag': round(float(r['mag']), 2)}
        if r['proper']: s['name'] = r['proper']
        if r['ci']: s['ci'] = round(float(r['ci']), 2)
        if r['hip']: s['hip'] = int(r['hip'])
        stars.append(s)
    e = {'nakshatra': nid, 'stars': stars, 'lines': lines}
    if note: e['note'] = note
    out.append(e)
doc = {
  'source': 'Member stars: Wikipedia, "List of Nakshatras" (Western star names column), read 2026-12-17. Positions (J2000 RA/Dec in degrees), visual magnitude and B–V colour index: HYG database v4.1 (astronexus, CC BY-SA 4.0), matched by Bayer or Flamsteed designation (the brightest component of a multiple star); Hipparcos numbers are kept for checking.',
  'version': '2026-12-17',
  'notes': 'Display data for the Reveal screen only (not used by any rule). Star identifications differ between sources; per-nakshatra notes say where this table adds to or leaves out a listed star. Lines are a drawing aid in the style of the Design 2.0 board, not part of the tradition. Not reviewed by a person.',
  'asterisms': out,
}
json.dump(doc, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for e in out: print(e['nakshatra'], [ (s['id'], s.get('name',''), s['mag']) for s in e['stars']])
