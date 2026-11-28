#!/usr/bin/env python3
"""
patch_playlist_shortlinks.py

Converts playlist_shortlinks.json from the old (ambiguous) format to the new
channel-aware format, keeping every existing short code so that no short-link
URL changes.

  OLD: { "Playlist": "code" }                        collides across channels
  NEW: { "Channel/Playlist": "code" }                nested: "Channel/Sub/Sub2"

How it works
------------
1. Loads the existing playlist_shortlinks.json.
2. Recursively scans the videos directory. Every directory below a channel
   folder (depth >= 1 below the channel) is a playlist; its key is its path
   relative to the videos directory, e.g. "LocalYT-Misc/Andere".
3. Maps every existing entry to its channel by matching the old bare key
   against the on-disk paths (old key == path below the channel folder):
     - exactly one matching directory  -> key becomes "Channel/<old key>",
       the SAME code is kept (URL unchanged).
     - several matching directories (the duplicate-name bug, e.g. two
       channels both having "Andere") -> the existing code is assigned to
       ONE channel (see --assign / deterministic default below); every other
       channel gets a freshly generated code (these links were broken/skipped
       before, so nothing is lost).
     - no matching directory (playlist deleted from disk) -> the entry is
       kept under its old bare key so the code is not lost.
4. Playlists found on disk that have no entry yet get a new code (this is
   what the old server.js skipped once a name collision existed).
5. Writes the file back (with a .bak backup) and prints a full report.
"""

import argparse
import json
import os
import random
import sys

SHORT_CODE_CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
SHORT_CODE_LEN = 7  # same length as generatePlaylistShortCode() in server.js


def generate_code(used_codes, rng):
    for _ in range(100000):
        code = ''.join(rng.choice(SHORT_CODE_CHARS) for _ in range(SHORT_CODE_LEN))
        if code not in used_codes:
            used_codes.add(code)
            return code
    raise RuntimeError('Could not generate a unique short code (space exhausted)')


def scan_playlists(videos_dir):
    """Return {relpath_with_channel: set(bare_path_below_channel)} for every
    directory at depth >= 1 below the videos root."""
    playlists = {}
    for dirpath, dirnames, filenames in os.walk(videos_dir):
        dirnames.sort()  # deterministic walk order
        rel = os.path.relpath(dirpath, videos_dir)
        parts = [p for p in rel.split(os.sep) if p and p != '.']
        if len(parts) >= 2:  # depth 0 = videos root, depth 1 = channel dir
            key = '/'.join(parts)              # "Channel/Playlist(/Sub...)"
            bare = '/'.join(parts[1:])         # "Playlist(/Sub...)" == old JSON key
            playlists[key] = bare
    return playlists


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--videos', default='./videos',
                    help='path to the videos directory (default: ./videos)')
    ap.add_argument('--json', default='./playlist_shortlinks.json',
                    help='path to playlist_shortlinks.json (default: ./playlist_shortlinks.json)')
    ap.add_argument('--assign', action='append', default=[], metavar='NAME=CHANNEL',
                    help='for duplicated playlist names: channel that keeps the existing code (repeatable)')
    ap.add_argument('--dry-run', action='store_true',
                    help='print the report and the new file content without writing anything')
    args = ap.parse_args()

    videos_dir = os.path.abspath(args.videos)
    json_path = os.path.abspath(args.json)

    if not os.path.isdir(videos_dir):
        sys.exit(f'ERROR: videos directory not found: {videos_dir}')
    if not os.path.isfile(json_path):
        sys.exit(f'ERROR: playlist_shortlinks.json not found: {json_path}')

    with open(json_path, 'r', encoding='utf-8') as f:
        try:
            old_entries = json.load(f)
        except json.JSONDecodeError as e:
            sys.exit(f'ERROR: could not parse {json_path}: {e}')

    playlists = scan_playlists(videos_dir)  # key -> bare
    bare_to_keys = {}
    for key, bare in playlists.items():
        bare_to_keys.setdefault(bare, []).append(key)
    channels = {key.split('/', 1)[0] for key in playlists}

    rng = random.Random()
    used_codes = set(old_entries.values())

    # --assign overrides: bare playlist name -> channel that keeps the code
    pin_channel = {}
    for item in args.assign:
        if '=' not in item:
            sys.exit(f'ERROR: --assign must be NAME=CHANNEL, got: {item}')
        name, channel = item.split('=', 1)
        pin_channel[name] = channel

    new_entries = {}
    migrated, duplicated, orphaned, fresh = [], [], [], []

    def adopt(old_key, code, new_key, note):
        new_entries[new_key] = code
        migrated.append((old_key, new_key, code, note))

    # 1) Map every existing entry to its channel.
    for old_key, code in old_entries.items():
        matches = sorted(bare_to_keys.get(old_key, []))
        if not matches:
            # Rescue interpretation: if the old key's first segment is a
            # channel directory on disk and the rest exists as a playlist
            # below it, treat the key as "Channel/Playlist" (this happens
            # when the old key already looks channel-prefixed, e.g.
            # "Dokus/37 Grad/Schicksal" with an existing channel "Dokus").
            rescued = None
            if '/' in old_key:
                first_seg, rest = old_key.split('/', 1)
                if first_seg in channels and old_key in playlists and old_key not in new_entries:
                    rescued = old_key
            if rescued:
                adopt(old_key, code, rescued, 'rescued: first segment is an existing channel dir')
            else:
                # Playlist no longer on disk: keep the code under the old
                # bare key instead of dropping it.
                new_entries[old_key] = code
                orphaned.append((old_key, code))
        elif len(matches) == 1:
            adopt(old_key, code, matches[0], 'unique match')
        else:
            # The duplicate-name bug: several channels share this playlist
            # name. Existing code goes to the pinned channel if given,
            # otherwise to the alphabetically first channel.
            if old_key in pin_channel:
                pinned = [k for k in matches if k.split('/')[0] == pin_channel[old_key]]
                if not pinned:
                    sys.exit(f'ERROR: --assign {old_key}={pin_channel[old_key]}: '
                             f'no on-disk playlist for that channel (found: {matches})')
                matches = pinned + [k for k in matches if k not in pinned]
            keeper = matches[0]
            adopt(old_key, code, keeper, f'duplicate: kept code ({len(matches)} channels share this name)')
            for other in matches[1:]:
                new_code = generate_code(used_codes, rng)
                new_entries[other] = new_code
                duplicated.append((other, new_code,
                                   f'new code for duplicate of "{old_key}" (was skipped before)'))

    # 2) Add playlists on disk that have no entry at all yet.
    for key in sorted(playlists):
        if key not in new_entries:
            new_code = generate_code(used_codes, rng)
            new_entries[key] = new_code
            fresh.append((key, new_code))

    # Report
    print(f'Videos dir : {videos_dir}')
    print(f'JSON file  : {json_path}')
    print(f'On-disk playlists : {len(playlists)}')
    print(f'Old entries       : {len(old_entries)}')
    print(f'New entries       : {len(new_entries)}')
    print()
    print(f'--- Migrated with SAME code (URL unchanged): {len(migrated)}')
    for old_key, new_key, code, note in migrated:
        print(f'  {old_key!r} -> {new_key!r} : {code}  [{note}]')
    if orphaned:
        print(f'--- Orphaned (playlist not found on disk, code kept under old key): {len(orphaned)}')
        for old_key, code in orphaned:
            print(f'  {old_key!r} : {code}')
    if duplicated:
        print(f'--- NEW codes for previously-skipped duplicates: {len(duplicated)}')
        for key, code, note in duplicated:
            print(f'  {key!r} : {code}  [{note}]')
    if fresh:
        print(f'--- NEW codes for playlists without an entry yet: {len(fresh)}')
        for key, code in fresh:
            print(f'  {key!r} : {code}')

    # Sanity check: no duplicate codes, no duplicate keys
    codes = list(new_entries.values())
    if len(codes) != len(set(codes)):
        sys.exit('INTERNAL ERROR: duplicate short codes generated')
    if len(new_entries) != len(set(new_entries)):
        sys.exit('INTERNAL ERROR: duplicate keys generated')

    if args.dry_run:
        print('\nDRY RUN - nothing written. New file content:')
        print(json.dumps(new_entries, indent=2, ensure_ascii=False))
        return

    backup_path = json_path + '.bak'
    if os.path.exists(backup_path):
        print(f'\nExisting backup kept (original of the first run): {backup_path}')
    else:
        with open(json_path, 'r', encoding='utf-8') as f:
            original = f.read()
        with open(backup_path, 'w', encoding='utf-8') as f:
            f.write(original)
        print(f'\nBackup written to: {backup_path}')
    with open(json_path, 'w', encoding='utf-8') as f:
        json.dump(new_entries, f, indent=2, ensure_ascii=False)
        f.write('\n')
    print(f'\nBackup written to: {backup_path}')
    print(f'Patched file written to: {json_path}')
    print('Now restart the server with the updated server.js so it reads the new format.')


if __name__ == '__main__':
    main()
