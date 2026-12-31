#!/usr/bin/env python3
"""
dbstate.py — shared "what changed since last run" detection for all
LocalYT-Rev-Files scripts.

Idea:
  metadata_cache_versions.json holds a per-channel fingerprint of everything
  the pipeline reads or writes (the videos folder + every channel-scoped
  metadata tree + the channel-level meta files). It is written once at the END
  of a successful update run (dbstate.py --commit) and therefore represents
  the state of the database before the NEXT update.

  At the START of an update run (dbstate.py --detect) every channel is
  fingerprinted again (stat-only, no file reads) and compared against the
  stored fingerprints. The result is saved to db_changes.json:

      { "computed_at": ...,
        "changed": ["ChannelA", ...],   # changed or brand-new channels
        "removed": ["ChannelB", ...],   # channels whose videos/ folder is gone
        "snapshot": { ...full fingerprint set... } }

  Every create*/fix* script calls changed_channel_set() and only walks the
  channels in that set instead of rescanning the whole 10 TB database.

  At the END of the update run (dbstate.py --commit) the fingerprints are
  recomputed and written to metadata_cache_versions.json, and db_changes.json
  is deleted — so the next run starts clean.

Usage:
  python dbstate.py --detect     # start-of-run: diff vs last commit, save db_changes.json
  python dbstate.py --count      # print just the number of changed channels (for the .bat)
  python dbstate.py --commit     # end-of-run: save new fingerprints, drop db_changes.json
  python dbstate.py --status     # show pending changes without touching anything

Script API:
  from dbstate import changed_channel_set
  changed = changed_channel_set()   # None = process everything (no filter available
                                    # or --all passed); otherwise a set of channel names
  removed = pending_removed()       # channels that no longer have a videos/ folder

  Any script run with --all / --force-all on its command line skips filtering
  and processes the whole database (useful after manual edits outside the
  pipeline).
"""

import os
import sys
import json
import glob
import argparse
import datetime
from pathlib import Path

SCRIPT_DIR   = Path(__file__).resolve().parent
ROOT_DIR     = SCRIPT_DIR.parent
VIDEOS_DIR   = ROOT_DIR / "videos"

VERSIONS_FILE = ROOT_DIR / "metadata_cache_versions.json"
PENDING_FILE  = ROOT_DIR / "db_changes.json"

VIDEO_EXTENSIONS = ('.mp4', '.mkv', '.mp3', '.avi', '.mov', '.wmv', '.flv', '.webm')

# ---------------------------------------------------------------------------
# What a channel fingerprint covers.
#
# Channel-scoped metadata trees (ROOT/<tree>/<Channel>/...). Keep in sync with
# what the pipeline scripts read/write. Extending this list means the first
# run after the upgrade re-processes every channel once; after that commit
# stores the new shape and runs are incremental again.
# ---------------------------------------------------------------------------
SNAPSHOT_META_DIRS = (
    'filenames', 'filedates', 'viewcounts', 'videolengths',
    'videostats', 'videoresolutions', 'comments', 'livechats',
    'subtitles', 'thumbnails', 'thumbnails-small',
    'descriptions', 'spriteimages', 'playlist-orders',
)

# Channel-level (flat) meta files: ROOT/<path with {c} = channel name>.
CHANNEL_META_FILES = (
    'channelpic/{c}.jpg', 'channelbanner/{c}.jpg',
    'channeldesc/{c}.txt', 'channeltags/{c}.txt',
    'subcount/{c}.txt', 'subcount/fuzzy/{c}.txt',
    'channelstats/{c}.json',
)


def log(msg):
    sys.stdout.write(msg + "\n")
    sys.stdout.flush()


# ---------------------------------------------------------------------------
# Fingerprinting (stat-only, no file content reads)
# ---------------------------------------------------------------------------

def _snapshot_tree(dir_path):
    """Stat-only fingerprint of a subtree: {mtime: newest ns, size: bytes, count: files}.
    Returns None when the folder does not exist or is empty."""
    total_size = 0
    count = 0
    max_mtime = 0

    def walk(path):
        nonlocal total_size, count, max_mtime
        try:
            entries = list(os.scandir(path))
        except OSError:
            return
        for entry in entries:
            if entry.name.startswith('._'):
                continue
            try:
                if entry.is_dir(follow_symlinks=False):
                    walk(entry.path)
                else:
                    # On NTFS, entry.stat() is served from the readdir cache — free
                    st = entry.stat(follow_symlinks=False)
                    total_size += st.st_size
                    count += 1
                    if st.st_mtime_ns > max_mtime:
                        max_mtime = st.st_mtime_ns
            except OSError:
                pass

    walk(dir_path)
    if count == 0:
        return None
    return {'mtime': max_mtime, 'size': total_size, 'count': count}


def snapshot_channel(channel_dir):
    """Full fingerprint of one channel: videos folder + all metadata trees
    + channel-level meta files. Channels are equal iff nothing the pipeline
    reads or writes has changed."""
    try:
        st = channel_dir.stat()
    except OSError:
        return None
    if not channel_dir.name or channel_dir.name.startswith('.'):
        return None

    # videos/ — only video files count
    total_size = 0
    count = 0

    def walk_videos(dir_path):
        nonlocal total_size, count
        try:
            entries = list(os.scandir(dir_path))
        except OSError:
            return
        for entry in entries:
            if entry.name.startswith('._'):
                continue
            try:
                if entry.is_dir(follow_symlinks=False):
                    walk_videos(entry.path)
                elif entry.name.lower().endswith(VIDEO_EXTENSIONS):
                    total_size += entry.stat(follow_symlinks=False).st_size
                    count += 1
            except OSError:
                pass

    walk_videos(channel_dir)

    snap = {
        'videos': {'mtime': st.st_mtime_ns, 'size': total_size, 'count': count},
        'meta':   {},
        'chmeta': {},
    }

    base = ROOT_DIR
    for d in SNAPSHOT_META_DIRS:
        s = _snapshot_tree(base / d / channel_dir.name)
        if s is not None:
            snap['meta'][d] = s

    c = channel_dir.name
    for pattern in CHANNEL_META_FILES:
        p = base / pattern.format(c=c)
        try:
            fst = p.stat()
        except OSError:
            continue
        snap['chmeta'][pattern.format(c=c)] = [fst.st_mtime_ns, fst.st_size]

    return snap


def discover_channels():
    if not VIDEOS_DIR.exists():
        return []
    return sorted(
        d for d in VIDEOS_DIR.iterdir()
        if d.is_dir() and not d.name.startswith('.')
    )


def snapshot_all_channels():
    """Fingerprint every channel. Returns {} when videos/ is missing."""
    if not VIDEOS_DIR.exists():
        log(f"Error: {VIDEOS_DIR} does not exist")
        return {}
    snaps = {}
    channels = discover_channels()
    for i, ch_dir in enumerate(channels, 1):
        snap = snapshot_channel(ch_dir)
        if snap is not None:
            snaps[ch_dir.name] = snap
        if i % 100 == 0 or i == len(channels):
            sys.stdout.write(f"\r  Snapshotting {i}/{len(channels)}")
            sys.stdout.flush()
    sys.stdout.write("\r" + " " * 40 + "\r")
    sys.stdout.flush()
    return snaps


# ---------------------------------------------------------------------------
# Pending changes (db_changes.json)
# ---------------------------------------------------------------------------

def load_versions():
    if not VERSIONS_FILE.exists():
        return {}
    try:
        with open(VERSIONS_FILE, 'r', encoding='utf-8') as f:
            data = json.load(f)
        return data if isinstance(data, dict) else {}
    except Exception as e:
        log(f"  [warn] Could not read {VERSIONS_FILE.name}: {e} — treating as empty")
        return {}


def compute_changes():
    """Diff current filesystem state against the last commit."""
    versions = load_versions()
    current = snapshot_all_channels()
    changed = sorted(n for n, s in current.items() if versions.get(n) != s)
    removed = sorted(n for n in versions if n not in current)
    return {
        'computed_at': datetime.datetime.now().isoformat(timespec='seconds'),
        'changed': changed,
        'removed': removed,
        'snapshot': current,
    }


def pending_exists():
    return PENDING_FILE.exists()


def load_pending():
    if not PENDING_FILE.exists():
        return None
    try:
        with open(PENDING_FILE, 'r', encoding='utf-8') as f:
            data = json.load(f)
        if not isinstance(data, dict) or 'changed' not in data or 'removed' not in data:
            log(f"  [warn] {PENDING_FILE.name} has unexpected format — recomputing")
            return None
        data.setdefault('snapshot', {})
        return data
    except Exception as e:
        log(f"  [warn] Could not read {PENDING_FILE.name}: {e} — recomputing")
        return None


def save_pending(changes):
    tmp = PENDING_FILE.with_suffix('.json.tmp')
    try:
        with open(tmp, 'w', encoding='utf-8') as f:
            json.dump(changes, f, ensure_ascii=False)
        os.replace(tmp, PENDING_FILE)
    except Exception as e:
        log(f"  [warn] Could not write {PENDING_FILE.name}: {e}")


def get_changes():
    """Pending changes if available, otherwise compute a fresh diff on the fly.

    IMPORTANT: a fresh diff is NOT saved here. db_changes.json is only written
    by `dbstate.py --detect` (start of an update run) and deleted by
    `dbstate.py --commit` (end of run). If scripts saved it themselves, a
    manual run would freeze the change set and mask later filesystem changes.
    Manual single-script runs therefore always see an up-to-date diff (at the
    cost of one stat-only walk), while scripts inside a full update run reuse
    the fast pending set."""
    pending = load_pending()
    if pending is not None:
        return pending
    return compute_changes()


def _user_forced_all():
    return '--all' in sys.argv or '--force-all' in sys.argv


# Channel-level (flat) meta folders: files live directly in the folder and are
# named <Channel>.<ext>. Everything else in the pipeline is channel-scoped:
# ROOT/<folder>/<Channel>/...
FLAT_META_FOLDERS = {'channelbanner', 'channelpic', 'channelstats',
                     'channeldesc', 'subcount'}


def scan_roots_for_channels(base_dir, folder_name, channels):
    """Return the paths under base_dir/folder_name that belong to the given
    channels.

    - channels None  -> [base_dir/folder_name]  (no filtering: walk everything)
    - flat folder    -> the matching <Channel>.<ext> files (incl. subcount/fuzzy)
    - scoped tree    -> the matching <folder>/<Channel> subfolders

    Scripts walk each returned path instead of the whole folder, so unchanged
    channels are never touched."""
    folder_path = Path(base_dir) / folder_name
    if not folder_path.exists():
        return []
    if channels is None:
        return [folder_path]

    out = []
    if folder_name in FLAT_META_FOLDERS:
        bases = [folder_path]
        if folder_name == 'subcount':
            fuzzy = folder_path / 'fuzzy'
            if fuzzy.is_dir():
                bases.append(fuzzy)
        for channel in sorted(channels):
            for b in bases:
                out.extend(p for p in b.glob(glob.escape(channel) + '.*')
                           if p.is_file())
    else:
        for channel in sorted(channels):
            d = folder_path / channel
            if d.is_dir():
                out.append(d)
    return out


def changed_channel_set():
    """Set of channel names that changed since the last commit — or None when
    filtering should NOT be applied (no videos dir, --all passed, or the
    pending set is unusable). Scripts must treat None as "process everything"."""
    if _user_forced_all():
        return None
    if not VIDEOS_DIR.exists():
        return None
    try:
        changes = get_changes()
    except Exception as e:
        log(f"  [warn] dbstate change detection failed ({e}) — processing ALL channels")
        return None
    return set(changes.get('changed', []))


def pending_removed():
    """Channels whose videos/ folder disappeared since the last commit."""
    if _user_forced_all():
        return []
    pending = load_pending()
    if pending is None:
        return []
    return list(pending.get('removed', []))


def commit():
    """End-of-run: store the new fingerprints as the baseline for the next run."""
    if not VIDEOS_DIR.exists():
        log(f"Error: {VIDEOS_DIR} does not exist — nothing committed")
        sys.exit(1)
    log("Re-snapshotting all channels (stat-only)...")
    current = snapshot_all_channels()
    tmp = VERSIONS_FILE.with_suffix('.json.tmp')
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(current, f, ensure_ascii=False)
    os.replace(tmp, VERSIONS_FILE)
    try:
        PENDING_FILE.unlink()
    except FileNotFoundError:
        pass
    log(f"Committed fingerprints for {len(current)} channel(s) to {VERSIONS_FILE.name}")
    log(f"Removed {PENDING_FILE.name}")


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def main():
    ap = argparse.ArgumentParser(description="LocalYT database change detection")
    ap.add_argument('--detect', action='store_true',
                    help="Diff current state vs last commit, save db_changes.json")
    ap.add_argument('--count', action='store_true',
                    help="Print only the number of changed channels")
    ap.add_argument('--commit', action='store_true',
                    help="Store current state as the new baseline (end of run)")
    ap.add_argument('--status', action='store_true',
                    help="Show pending changes without recomputing")
    args = ap.parse_args()

    if args.commit:
        commit()
        return

    if args.status:
        pending = load_pending()
        if pending is None:
            log("No pending db_changes.json — run --detect first.")
        else:
            log(f"Computed at: {pending.get('computed_at')}")
            log(f"Changed channels: {len(pending.get('changed', []))}")
            for name in pending.get('changed', [])[:50]:
                log(f"  + {name}")
            if len(pending.get('changed', [])) > 50:
                log(f"  ... and {len(pending['changed']) - 50} more")
            log(f"Removed channels: {len(pending.get('removed', []))}")
            for name in pending.get('removed', [])[:50]:
                log(f"  - {name}")
        return

    if args.count:
        changes = get_changes()
        print(len(changes.get('changed', [])))
        return

    # default / --detect: ALWAYS compute a fresh diff (never reuse a stale
    # pending set from a crashed run) and save it for the scripts that follow
    changes = compute_changes()
    save_pending(changes)
    changed = changes.get('changed', [])
    removed = changes.get('removed', [])
    total = len(changes.get('snapshot', {}))
    log(f"Channels total:  {total}")
    log(f"Changed/new:     {len(changed)}")
    for name in changed[:50]:
        log(f"  + {name}")
    if len(changed) > 50:
        log(f"  ... and {len(changed) - 50} more")
    log(f"Removed:         {len(removed)}")
    for name in removed[:50]:
        log(f"  - {name}")
    log(f"Saved to {PENDING_FILE.name}")


if __name__ == '__main__':
    main()
