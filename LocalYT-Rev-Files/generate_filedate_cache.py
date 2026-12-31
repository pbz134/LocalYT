import os
import json
import sys

from dbstate import changed_channel_set, pending_removed

# Get the directory where this script is located (LocalYT-Rev-Files)
script_dir = os.path.dirname(os.path.abspath(__file__))
# The parent directory is where the 'filedates' folder and the root files are located
root_dir = os.path.dirname(script_dir)

filedates_dir = os.path.join(root_dir, 'filedates')
output_file = os.path.join(root_dir, 'video_date_cache.json')

FORCE = '--force' in sys.argv or '-f' in sys.argv

date_cache = {}


def scan_channel(channel_name):
    """Scan one channel folder in filedates/ (channel/<video>.txt layout,
    exactly like the original full scan)."""
    entries = {}
    channel_dir = os.path.join(filedates_dir, channel_name)
    if not os.path.isdir(channel_dir):
        return entries
    for sub_entry in os.scandir(channel_dir):
        # Ignore hidden macOS resource fork files
        if sub_entry.name.startswith('._'):
            continue
        if sub_entry.is_file(follow_symlinks=False) and sub_entry.name.endswith('.txt'):
            # Split the name and extension, and ONLY take the name.
            # This safely removes BOTH .txt AND the hidden .mp4, resulting in just "Video Name"
            video_name = os.path.splitext(sub_entry.name)[0]
            video_path = f"{channel_name}/{video_name}"
            try:
                with open(sub_entry.path, 'r', encoding='utf-8') as f:
                    date_str = f.read().strip()
                    if date_str:
                        entries[video_path] = date_str
            except Exception:
                pass
    return entries


def scan_root_files():
    """Scan .txt files sitting directly in filedates/ (legacy layout, no channel)."""
    entries = {}
    for entry in os.scandir(filedates_dir):
        if entry.name.startswith('._'):
            continue
        if entry.is_file(follow_symlinks=False) and entry.name.endswith('.txt'):
            video_name = os.path.splitext(entry.name)[0]
            try:
                with open(entry.path, 'r', encoding='utf-8') as f:
                    date_str = f.read().strip()
                    if date_str:
                        entries[video_name] = date_str
            except Exception:
                pass
    return entries


if not os.path.isdir(filedates_dir):
    print(f"Error: Could not find the filedates directory at {filedates_dir}")
    raise SystemExit(1)

# ---- Incremental update ----
# video_date_cache.json holds the state of the last run. Only channels flagged
# as changed by dbstate are re-scanned; all other entries are kept as-is.

cache_existed = os.path.exists(output_file) and not FORCE
if cache_existed:
    try:
        with open(output_file, 'r', encoding='utf-8') as f:
            date_cache = json.load(f)
    except Exception as e:
        print(f"[warn] Could not read existing {output_file} ({e}) — full rebuild")
        date_cache = {}
        cache_existed = False

changed = changed_channel_set()

if cache_existed and changed is not None:
    # 1. Drop entries of changed channels, keep the rest untouched
    prefixes = tuple(c + '/' for c in changed)
    date_cache = {k: v for k, v in date_cache.items() if not k.startswith(prefixes)}
    removed = pending_removed()
    removed_prefixes = tuple(c + '/' for c in removed)
    if removed_prefixes:
        date_cache = {k: v for k, v in date_cache.items() if not k.startswith(removed_prefixes)}

    # 2. Re-scan only the changed channels
    print(f"dbstate: re-scanning {len(changed)} changed channel(s) instead of the whole database...", end="", flush=True)
    for channel in sorted(changed):
        date_cache.update(scan_channel(channel))
        print(".", end="", flush=True)
    print()

    # 3. Root-level (legacy) files are few — rebuild them every run so stale
    #    keys disappear
    for k in [k for k in date_cache if '/' not in k]:
        del date_cache[k]
    date_cache.update(scan_root_files())

    count = len(date_cache)
    print(f"Incrementally updated {output_file} with {count} entries "
          f"({len(changed)} channel(s) re-scanned).")
else:
    # Full scan (first run, --force, or no change set available)
    print("Scanning filedates directory...", end="", flush=True)
    count = 0

    for entry in os.scandir(filedates_dir):
        # Ignore hidden macOS resource fork files
        if entry.name.startswith('._'):
            continue

        if entry.is_dir(follow_symlinks=False):
            channel_entries = scan_channel(entry.name)
            date_cache.update(channel_entries)
            count += len(channel_entries)
            print(f"\rScanning filedates directory... ({count} files processed)", end="", flush=True)

        elif entry.is_file(follow_symlinks=False) and entry.name.endswith('.txt'):
            video_name = os.path.splitext(entry.name)[0]
            try:
                with open(entry, 'r', encoding='utf-8') as f:
                    date_str = f.read().strip()
                    if date_str:
                        date_cache[video_name] = date_str
                        count += 1
                        print(f"\rScanning filedates directory... ({count} files processed)", end="", flush=True)
            except Exception:
                pass

    print()  # Move to a new line after scanning finishes

try:
    # Skip the write entirely when nothing changed (keeps mtime/ETag stable)
    if cache_existed:
        try:
            with open(output_file, 'r', encoding='utf-8') as f:
                old_cache = json.load(f)
            if old_cache == date_cache:
                print(f"{output_file} unchanged ({len(date_cache)} entries) — nothing written.")
                raise SystemExit(0)
        except SystemExit:
            raise
        except Exception:
            pass
    with open(output_file, 'w', encoding='utf-8') as f:
        json.dump(date_cache, f, indent=4)
    print(f"Successfully generated {output_file} with {len(date_cache)} entries.")
except Exception as e:
    print(f"Error writing output file: {e}")
