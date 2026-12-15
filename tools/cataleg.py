"""Recrea les dades del catàleg a partir de Wikidata (CC0). Python 3, curl i cap clau."""
import csv
import gzip
import hashlib
import json
import re
import subprocess
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parents[1]
CACHE = Path(sys.argv[1])
CACHE.mkdir(parents=True, exist_ok=True)
PREFIX = """PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX wikibase: <http://wikiba.se/ontology#>
"""

def consulta(nom, query):
    desti = CACHE / (nom + '.csv')
    if not desti.exists():
        print('Wikidata', nom, flush=True)
        url = 'https://qlever.dev/api/wikidata?' + urlencode({'query': PREFIX + query})
        tmp = desti.with_suffix('.partial')
        subprocess.run(['curl', '-fsSL', '--retry', '2', '--max-time', '180',
                        '-A', 'FilmCat/1.0 (https://github.com/themovieupc/themoviebot)',
                        '-H', 'Accept: text/csv', '-o', str(tmp), url], check=True)
        with tmp.open(encoding='utf8') as f:
            if not f.readline().startswith('id,'):
                raise ValueError('Resposta incompleta de Wikidata')
        tmp.replace(desti)
    with desti.open(encoding='utf8', newline='') as f:
        rows = csv.reader(f)
        next(rows)
        yield from rows

def font():
    tipus = 'VALUES ?classe { wd:Q11424 wd:Q202866 wd:Q20650540 wd:Q93204 wd:Q24869 } ?id wdt:P31 ?classe . '
    yield 'fitxes', """SELECT ?id ?title ?mul ?ca ?es (MIN(YEAR(?date)) AS ?any) ?n ?classe WHERE {
      """ + tipus + """
      ?id wdt:P577 ?date ; wikibase:sitelinks ?n .
      OPTIONAL { ?id rdfs:label ?title . FILTER(lang(?title)="en") }
      OPTIONAL { ?id rdfs:label ?mul . FILTER(lang(?mul)="mul") }
      OPTIONAL { ?id rdfs:label ?ca . FILTER(lang(?ca)="ca") }
      OPTIONAL { ?id rdfs:label ?es . FILTER(lang(?es)="es") }
    } GROUP BY ?id ?title ?mul ?ca ?es ?n ?classe"""
    for nom, prop in [('generes', 'P136'), ('paisos', 'P495'), ('direccio', 'P57'), ('idiomes', 'P364')]:
        yield nom + '_tots', f"""SELECT DISTINCT ?id ?v ?en ?ca ?mul WHERE {{
          {tipus} ?id wdt:{prop} ?v .
          OPTIONAL {{ ?v rdfs:label ?en . FILTER(lang(?en)="en") }}
          OPTIONAL {{ ?v rdfs:label ?mul . FILTER(lang(?mul)="mul") }}
          OPTIONAL {{ ?v rdfs:label ?ca . FILTER(lang(?ca)="ca") }}
        }}"""
    yield 'minuts', """SELECT DISTINCT ?id ?durada WHERE { """ + tipus + """
      ?id <http://www.wikidata.org/prop/P2047>/<http://www.wikidata.org/prop/statement/value/P2047> ?d .
      ?d wikibase:quantityUnit wd:Q7727 ; wikibase:quantityAmount ?durada . }"""

def net(text):
    return ' '.join(text.replace('|', ' ').replace('\x00', '').split())

def clau(text):
    return ''.join(c for c in unicodedata.normalize('NFD', text.lower()) if c.isalnum())

def lot(text):
    h = 0
    for c in clau(text):
        h = (31*h + ord(c)) % 16
    return h

def qid(url):
    return url.rsplit('/', 1)[-1]

GENRES = {
    'drama': 'drama|tragedy', 'comèdia': 'comed|parody|satire|slapstick',
    'documental': 'documentary|docufiction', 'mut': 'silent film', 'acció': 'action|martial arts|kung fu',
    'romanç': 'roman(ce|tic)|love story', 'thriller': 'thriller|suspense', 'policíac': 'crime|detective|gangster|police',
    'terror': 'horror|slasher|splatter|zombie|vampire|ghost film', 'musical': 'musical|concert film',
    'aventures': 'adventure|swashbuckler|pirate film', 'biografia': 'biograph|biopic',
    'ciència-ficció': 'science fiction|sci-fi|cyberpunk|space opera|post-apocalyptic|dystopian',
    'fantasia': 'fantasy|fairy tale|magical realism', 'bèl·lic': 'war film|war drama|anti-war',
    'western': 'western', 'LGBTIQ+': 'lgbt|queer|lesbian|gay film',
    'misteri': 'mystery|whodunit', 'històric': 'history|historical|period drama',
    'familiar': 'family film|children', 'animació': 'animation|animated|anime|stop motion',
    'anime': 'anime', 'esport': 'sport|boxing|football|basketball', 'independent': 'independent',
    'juvenil': 'teen film|coming-of-age', 'arts marcials': 'martial art|kung fu|wuxia',
    'espies': 'spy film|espionage', 'Nadal': 'christmas', 'negre': 'noir',
    'experimental': 'experimental|avant-garde', 'atracaments': 'heist', 'zombis': 'zombie',
    'vampirs': 'vampire', 'superherois': 'superhero', 'carretera': 'road movie',
    'distopia': 'dystop|post-apocalyp', 'satíric': 'satir|parody|black comedy',
    'psicològic': 'psychological', 'monstres': 'monster|kaiju', 'ciberpunk': 'cyberpunk',
    'curt': 'short film|short documentary', 'polític': 'political', 'música': 'music film|rockumentary',
}

def construir():
    fonts = dict(font())
    def files(nom):
        return consulta(nom, fonts[nom])
    atributs = defaultdict(lambda: [set(), set(), set(), set()])
    for idx, nom in enumerate(('generes_tots', 'paisos_tots', 'direccio_tots', 'idiomes_tots')):
        for id_, valor, en, ca, mul in files(nom):
            nom_valor = net((en or mul or ca) if not idx else (ca or en or mul))
            if nom_valor and len(nom_valor) < 80:
                atributs[qid(id_)][idx].add(nom_valor)
    temps = {}
    for id_, durada in files('minuts'):
        if durada and 5 <= float(durada) <= 480:
            temps[qid(id_)] = max(temps.get(qid(id_), 0), round(float(durada)))
    fitxes = {}
    for id_, en, mul, ca, es, any_, n, classe in files('fitxes'):
        id_ = qid(id_)
        if not any_.isdigit() or not 1888 <= int(any_) <= 2026 or not n.isdigit():
            continue
        titols = {}
        for titol in (en, mul, ca, es):
            titol = net(re.sub(r' \((?:film|pel·lícula|película)(?: de \d+)?\)$', '', titol))
            if clau(titol) and len(titol) < 150 and not re.fullmatch(r'Q\d+', titol):
                titols.setdefault(clau(titol), titol)
        if not titols or not re.fullmatch('Q[0-9]+', id_):
            continue
        g, pais, direccio, idiomes = atributs[id_]
        classe_genere = {'Q202866': 'animated film', 'Q20650540': 'anime', 'Q93204': 'documentary'}
        if qid(classe) in classe_genere:
            g.add(classe_genere[qid(classe)])
        fitxes[id_] = (list(titols.values()), any_, int(n))
    lots = [[] for _ in range(16)]
    comptador = Counter()
    reserva = []
    patrons = [(nom, re.compile(patro)) for nom, patro in GENRES.items()]
    for id_, (titols, any_, n) in sorted(fitxes.items()):
        g, pais, direccio, idiomes = atributs[id_]
        text = ', '.join(sorted(g)).lower()
        if re.search(r'pornograph|sexploitation|pink film|adult film', text) or not (g or direccio or n >= 3):
            continue
        etiquetes = [nom for nom, patro in patrons if patro.search(text)]
        if id_ in temps and temps[id_] < 40 and 'curt' not in etiquetes:
            etiquetes.append('curt')
        camps = [id_, any_, '|'.join(titols), '|'.join(etiquetes), '|'.join(sorted(pais)[:4]),
                 '|'.join(sorted(direccio)[:3]), str(temps.get(id_, '')), str(n), '|'.join(sorted(idiomes)[:6])]
        linia = '\t'.join(camps)
        principal = lot(titols[0])
        for l in sorted(set(map(lot, titols))):
            lots[l].append(('' if l == principal else '*') + linia)
        comptador.update(etiquetes)
        reserva.append((n, linia))
    desti = ROOT / 'cataleg'
    desti.mkdir(exist_ok=True)
    signatures = []
    for i, linies in enumerate(lots):
        dades = gzip.compress('\n'.join(linies).encode(), compresslevel=9, mtime=0)
        signatures.append(hashlib.sha256(dades).hexdigest())
        (desti / f'{i:02}.tsv.gz').write_bytes(dades)
    # Una selecció per si el catàleg no està accessible, també amb cinema menys conegut.
    millors = sorted(reserva, reverse=True)
    seleccio = {linia for _, linia in millors[:425]}
    for genere in GENRES:
        seleccio.update([linia for _, linia in millors if genere in linia.split('\t')[3].split('|')][:6])
    dades = 'const SIGNATURES_CATALEG = ' + json.dumps(signatures, indent=2) + ';\n'
    dades += "const RESERVA_CATALEG = " + json.dumps(sorted(seleccio), ensure_ascii=False, indent=2) + ".join('\\n');"
    codi = ROOT / 'Cumpleanos.gs'
    inicial = codi.read_text(encoding='utf8').split('// Dades compactes del catàleg.')[0].rstrip()
    codi.write_text(inicial + '\n\n// Dades compactes del catàleg. Regenera-les amb tools/cataleg.py.\n' + dades + '\n', encoding='utf8')
    print(len(reserva), 'films,', len(seleccio), 'locals,', comptador)

if __name__ == '__main__':
    construir()
