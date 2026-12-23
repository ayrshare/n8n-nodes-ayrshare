"""Flags internal details in the text and changes people add to this public repo.

Reads the GitHub event and a private word list (one regex per line, any letter
case). The log is public too, so it says where a match is and never what it is.
"""

import json
import os
import re
import subprocess
import sys


def gh(path, accept='application/vnd.github+json'):
    result = subprocess.run(['gh', 'api', '-H', f'Accept: {accept}', path], capture_output=True, check=True)
    return result.stdout.decode('utf-8', 'replace')


def added_lines(diff):
    """Yields (file, text) for each added line, and for each changed file's name."""
    name = ''
    for line in diff.splitlines():
        if line.startswith('+++ '):
            name = line[6:]
            yield name, name
        elif line.startswith('+') and name != 'package-lock.json':
            yield name, line[1:]


def collect(event):
    """Yields (place, text) for everything the event made public."""
    pr = event.get('pull_request')
    for key, label in (('comment', 'comment'), ('review', 'review')):
        if key in event:
            yield f"{label} {event[key]['html_url']}", event[key].get('body') or ''
            return

    item = pr or event['issue']
    yield 'title', item['title']
    yield 'description', item.get('body') or ''
    if not pr:
        return

    base = f"repos/{event['repository']['full_name']}/pulls/{pr['number']}"
    yield 'branch name', pr['head']['ref']
    for commit in json.loads(gh(f'{base}/commits?per_page=100')):
        yield f"message of commit {commit['sha'][:7]}", commit['commit']['message']
    for name, text in added_lines(gh(base, 'application/vnd.github.diff')):
        yield f'file {name}', text


def main():
    terms = [t.strip() for t in os.environ.get('INTERNAL_TERMS', '').splitlines() if t.strip()]
    if not terms:
        # Pull requests from forks can't read secrets.
        print('::notice::No word list available, so this check was skipped.')
        return 0
    patterns = [re.compile(t, re.IGNORECASE) for t in terms]

    with open(os.environ['GITHUB_EVENT_PATH'], encoding='utf-8') as f:
        event = json.load(f)
    places = {place for place, text in collect(event) if any(p.search(text) for p in patterns)}
    for place in sorted(places):
        print(f'Possible internal detail in: {place}')
    if places:
        print('::error::This repo is public. Reword the text listed above, then delete the old version from its edit history.')
        return 1
    print('No internal details found.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
