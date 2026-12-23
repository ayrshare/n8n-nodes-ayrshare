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


def added_text(diff):
    """Yields (file number, text) for each changed file's name and added line.

    Files are numbered in the order the pull request lists them, because a name
    can itself hold an internal detail and the log is public.
    """
    number = 0
    in_hunk = False
    for line in diff.split('\n'):
        if line.startswith('diff --git '):
            number += 1
            in_hunk = False
            yield number, line
        elif line.startswith('@@'):
            in_hunk = True
        elif in_hunk and line.startswith('+'):
            yield number, line[1:]


def commit_messages(base):
    """Yields (short sha, message) for every commit GitHub lists (250 at most)."""
    page = 1
    while True:
        commits = json.loads(gh(f'{base}/commits?per_page=100&page={page}'))
        for commit in commits:
            yield commit['sha'][:7], commit['commit']['message']
        if len(commits) < 100:
            return
        page += 1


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
    for sha, message in commit_messages(base):
        yield f'message of commit {sha}', message
    for number, text in added_text(gh(base, 'application/vnd.github.diff')):
        yield f'changed file {number}', text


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
