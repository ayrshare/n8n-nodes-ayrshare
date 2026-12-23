"""Flags internal details in a pull request to this public repo.

Checks the title, description and branch name, and every commit's message, new
file names and added lines. A detail that a later commit removes still counts,
because the earlier commit stays public.

The words to look for are a private list, one regex per line, any letter case.
The log is public, so it says where a match is and never what it is.
"""

import json
import os
import re
import subprocess
import sys
import warnings


# Read files marked as binary too, and for a merge commit only what the merge
# itself changed, not the text that came from the base branch.
SHOW = ('show', '--format=', '--no-color', '--no-ext-diff', '--no-textconv', '--text', '--diff-merges=remerge')


def git(*args):
    return subprocess.run(['git', *args], capture_output=True, check=True).stdout.decode('utf-8', 'replace')


def added_lines(diff):
    in_hunk = False
    for line in diff.split('\n'):
        if line.startswith('diff --git '):
            in_hunk = False
        elif line.startswith('@@'):
            in_hunk = True
        # Skip lines that are mostly undecodable: they are images, not text.
        elif in_hunk and line.startswith('+') and line.count('\ufffd') * 10 <= len(line):
            yield line[1:]


def pull_request_text(pr):
    """Yields (place, text) for everything the pull request makes public."""
    yield 'title', pr['title']
    yield 'description', pr.get('body') or ''
    yield 'branch name', pr['head']['ref']
    for sha in git('rev-list', f"origin/{pr['base']['ref']}..{pr['head']['sha']}").split():
        commit = f'commit {sha[:7]}'
        yield f'{commit}, message', git('show', '-s', '--format=%B', sha)
        for name in git(*SHOW, '--name-only', '--diff-filter=ACR', '-z', sha).split('\0'):
            yield f'{commit}, a new file name', name
        for line in added_lines(git(*SHOW, sha)):
            yield f'{commit}, an added line', line


def load_patterns(text):
    patterns = []
    for number, line in enumerate(text.splitlines(), 1):
        if not line.strip():
            continue
        try:
            with warnings.catch_warnings():
                warnings.simplefilter('ignore')
                patterns.append(re.compile(line.strip(), re.IGNORECASE))
        except re.error:
            # The error text can quote the pattern, so it must not be printed.
            sys.exit(f'::error::Line {number} of the word list is not a valid regex.')
    return patterns


def main():
    with open(os.environ['GITHUB_EVENT_PATH'], encoding='utf-8') as f:
        event = json.load(f)
    pr = event['pull_request']

    patterns = load_patterns(os.environ.get('INTERNAL_TERMS', ''))
    if not patterns:
        head_repo = (pr['head'].get('repo') or {}).get('full_name')
        if head_repo != event['repository']['full_name'] or os.environ.get('GITHUB_ACTOR') == 'dependabot[bot]':
            print('::notice::Skipped: pull requests from forks and Dependabot cannot read the word list.')
            return 0
        print('::error::The INTERNAL_TERMS secret is missing or empty, so nothing was checked.')
        return 1

    places = {place for place, text in pull_request_text(pr) if any(p.search(text) for p in patterns)}
    if not places:
        print('No internal details found.')
        return 0
    for place in sorted(places):
        print(f'Possible internal detail in: {place}')
    print('::error::This repo is public. Reword a title or description, then delete its old version from the edit '
          'history. For a commit or branch name, rewrite the branch. Replace any key that was exposed.')
    return 1


if __name__ == '__main__':
    sys.exit(main())
