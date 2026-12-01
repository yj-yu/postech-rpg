"""Check secret delivery and API authorization without exposing credentials."""
import json
import os
from pathlib import Path

NAMES = ('MAPILLARY_ACCESS_TOKEN', 'MAPILLARY_TOKEN')


def probe(environ, query, origin):
    report = {'checks': [], 'selected_secret': None}
    for name in NAMES:
        token = environ.get(name, '').strip()
        item = {'secret_name': name, 'status': 'missing'}
        report['checks'].append(item)
        if not token:
            continue
        if any(ch.isspace() or not 33 <= ord(ch) <= 126 for ch in token):
            item['status'] = 'invalid_format'
            continue
        try:
            rows = query(token, *origin)
            if not isinstance(rows, list):
                raise ValueError('invalid response')
        except Exception as exc:
            # Never serialize exception messages: they could contain credentials.
            known = {f'Mapillary HTTP {n}': f'http_{n}' for n in (400,401,403,429,500,502,503)}
            item['status'] = known.get(str(exc), 'request_failed')
            continue
        item['status'] = 'authorized'
        item['probe_candidates'] = len(rows)
        report['selected_secret'] = name
        break
    return report


def main():
    from mapillary_evidence import query
    origin = json.loads(Path('tools/site.json').read_text(encoding='utf-8'))['origin']
    report = probe(os.environ, query, origin)
    path = Path('evidence/preflight.json')
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(report, indent=2)+'\n', encoding='utf-8')
    print(json.dumps(report))
    selected = report['selected_secret']
    if not selected:
        raise SystemExit('Mapillary preflight failed; see sanitized evidence/preflight.json')
    if os.environ.get('GITHUB_ENV'):
        with open(os.environ['GITHUB_ENV'], 'a', encoding='utf-8') as f:
            f.write('MAPILLARY_PREFERRED_SECRET='+selected+'\n')


if __name__ == '__main__':
    main()
