import os
import json
import random
import re
import html
import sys
import argparse
from collections import defaultdict

if sys.stdout.encoding and sys.stdout.encoding.lower() != 'utf-8':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
if sys.stderr.encoding and sys.stderr.encoding.lower() != 'utf-8':
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')

SCRIPT_DIR  = os.path.dirname(os.path.abspath(__file__))
SERVER_ROOT = os.path.dirname(SCRIPT_DIR)

METADATA_CACHE_FILE = os.path.join(SERVER_ROOT, "metadata_cache.json")
VERSIONS_FILE       = os.path.join(SERVER_ROOT, "metadata_cache_versions.json")

OUTPUT_DIR     = os.path.join(SERVER_ROOT, "channel-home-previews")
META_CACHE_DIR = os.path.join(SERVER_ROOT, "channel-home-meta-cache")
MANIFEST_FILE  = os.path.join(SERVER_ROOT, "channel-home-preview-manifest.json")


def parse_eu_date(date_str):
    """Parse a DD.MM.YYYY date string into a sortable tuple."""
    if not date_str:
        return (0, 0, 0)
    try:
        parts = date_str.strip().split('.')
        if len(parts) == 3:
            return (int(parts[2]), int(parts[1]), int(parts[0]))
    except (ValueError, IndexError):
        pass
    return (0, 0, 0)


def parse_description_for_html(desc_text):
    if not desc_text:
        return None
    processed = html.escape(desc_text)
    url_regex = r'(https?:\/\/[^\s<]+)'
    processed = re.sub(url_regex, r'<a href="\1" target="_blank" style="color: #3ea6ff; text-decoration: none;">\1</a>', processed)
    timestamp_regex = r'(\b\d{1,2}:\d{2}(?::\d{2})?\b)'
    processed = re.sub(timestamp_regex, r'<span style="color: #3ea6ff;">\1</span>', processed)
    return processed.replace('\n', '<br>')


def strip_extension(filename):
    return re.sub(r'\.(mp4|mp3|mkv|avi|mov|wmv|flv|webm)$', '', filename, flags=re.IGNORECASE)


def load_metadata_cache_as_video_list():
    """Load metadata_cache.json and normalise to a video_cache-like list.

    Each item gets a 'path' field (extension-less, matching metadata_cache.json keys)
    plus displayName, fileDate, etc. — the exact subset this script consumes.
    """
    if not os.path.exists(METADATA_CACHE_FILE):
        return None
    with open(METADATA_CACHE_FILE, 'r', encoding='utf-8') as f:
        md = json.load(f)

    out = []
    for path, meta in md.get("videos", {}).items():
        if path.startswith('._'):
            continue
        entry = dict(meta)
        entry["path"] = path
        out.append(entry)
    return out


def generate_meta_cache(channel, all_channel_videos, playlists, force_overwrite):
    """Generates metadata cache for ALL videos and playlists in a channel."""
    os.makedirs(META_CACHE_DIR, exist_ok=True)

    meta_cache_file = os.path.join(META_CACHE_DIR, f"{channel}.json")

    if os.path.exists(meta_cache_file) and not force_overwrite:
        try:
            with open(meta_cache_file, 'r', encoding='utf-8') as f:
                meta_cache = json.load(f)
        except Exception:
            meta_cache = {}
    else:
        meta_cache = {}

    # Process all videos
    for v in all_channel_videos:
        path = v["path"]

        # Skip if we already have complete metadata
        if path in meta_cache and meta_cache[path].get("viewCount"):
            continue

        video_path_without_ext = strip_extension(path)
        filename = os.path.basename(video_path_without_ext)
        meta = meta_cache.get(path, {})
        meta["type"] = "video"

        # View count
        vc_path = os.path.join(SERVER_ROOT, "viewcounts", f"{video_path_without_ext}.txt")
        if not os.path.exists(vc_path):
            vc_path = os.path.join(SERVER_ROOT, "viewcounts", f"{video_path_without_ext}.txt".replace('/', os.sep))
        if os.path.exists(vc_path):
            with open(vc_path, 'r', encoding='utf-8') as f:
                meta["viewCount"] = f.read().strip() or "0"

        # Video Length
        vl_path = os.path.join(SERVER_ROOT, "videolengths", channel, f"{filename}.txt")
        if os.path.exists(vl_path):
            with open(vl_path, 'r', encoding='utf-8') as f:
                meta["videoLength"] = f.read().strip()

        # Original Filename (used as displayName)
        fn_path = os.path.join(SERVER_ROOT, "filenames", f"{video_path_without_ext}.txt")
        if not os.path.exists(fn_path):
            fn_path = os.path.join(SERVER_ROOT, "filenames", f"{video_path_without_ext}.txt".replace('/', os.sep))
        if os.path.exists(fn_path):
            with open(fn_path, 'r', encoding='utf-8') as f:
                meta["displayName"] = f.read().strip()

        # FileDate
        fd_path = os.path.join(SERVER_ROOT, "filedates", f"{video_path_without_ext}.txt")
        if not os.path.exists(fd_path):
            fd_path = os.path.join(SERVER_ROOT, "filedates", f"{video_path_without_ext}.txt".replace('/', os.sep))
        if os.path.exists(fd_path):
            with open(fd_path, 'r', encoding='utf-8') as f:
                meta["fileDate"] = f.read().strip()

        # Description
        desc_path = os.path.join(SERVER_ROOT, "descriptions", channel, f"{filename}.txt")
        if os.path.exists(desc_path):
            with open(desc_path, 'r', encoding='utf-8') as f:
                meta["descriptionHtml"] = parse_description_for_html(f.read())

        meta_cache[path] = meta

    # Process all playlists
    channel_playlists = [pl_path for (ch, pl_path) in playlists.keys() if ch == channel]
    for pl_path in channel_playlists:
        if (pl_path in meta_cache
                and meta_cache[pl_path].get("videoCount")
                and meta_cache[pl_path].get("thumbnail") is not None
                and meta_cache[pl_path].get("firstVideoName") is not None):
            continue

        pl_meta_path = os.path.join(SERVER_ROOT, "playlist-meta", f"{pl_path}.json")
        pl_videos = playlists.get((channel, pl_path), [])
        meta = meta_cache.get(pl_path, {})
        meta["type"] = "playlist"

        meta["videoCount"] = 0
        meta["thumbnail"] = None
        meta["firstVideoName"] = None
        meta["secondVideoName"] = None

        if os.path.exists(pl_meta_path):
            try:
                with open(pl_meta_path, 'r', encoding='utf-8') as f:
                    pl_data = json.load(f)
                    meta["videoCount"] = pl_data.get("videoCount", 0)
                    meta["thumbnail"] = pl_data.get("thumbnail")
            except Exception:
                pass

        if not meta["thumbnail"] or meta["firstVideoName"] is None:
            if pl_videos:
                if meta["videoCount"] == 0:
                    meta["videoCount"] = len(pl_videos)

                if not meta["thumbnail"]:
                    v1_path = pl_videos[0].get("path", "")
                    if v1_path:
                        v1_path_without_ext = strip_extension(v1_path)
                        thumb_path = os.path.join(SERVER_ROOT, "thumbnails", f"{v1_path_without_ext}.jpg")
                        if not os.path.exists(thumb_path):
                            thumb_path = os.path.join(SERVER_ROOT, "thumbnails", f"{v1_path_without_ext}.jpg".replace('/', os.sep))
                        if os.path.exists(thumb_path):
                            meta["thumbnail"] = f"/thumbnails/{v1_path_without_ext}.jpg"

                if meta["firstVideoName"] is None:
                    v1_path = pl_videos[0].get("path", "")
                    if v1_path:
                        v1_path_without_ext = strip_extension(v1_path)
                        fn1_path = os.path.join(SERVER_ROOT, "filenames", f"{v1_path_without_ext}.txt")
                        if not os.path.exists(fn1_path):
                            fn1_path = os.path.join(SERVER_ROOT, "filenames", f"{v1_path_without_ext}.txt".replace('/', os.sep))
                        if os.path.exists(fn1_path):
                            with open(fn1_path, 'r', encoding='utf-8') as f1:
                                meta["firstVideoName"] = f1.read().strip()

                if meta["secondVideoName"] is None and len(pl_videos) > 1:
                    v2_path = pl_videos[1].get("path", "")
                    if v2_path:
                        v2_path_without_ext = strip_extension(v2_path)
                        fn2_path = os.path.join(SERVER_ROOT, "filenames", f"{v2_path_without_ext}.txt")
                        if not os.path.exists(fn2_path):
                            fn2_path = os.path.join(SERVER_ROOT, "filenames", f"{v2_path_without_ext}.txt".replace('/', os.sep))
                        if os.path.exists(fn2_path):
                            with open(fn2_path, 'r', encoding='utf-8') as f2:
                                meta["secondVideoName"] = f2.read().strip()

        meta_cache[pl_path] = meta

    valid_paths = set(v["path"] for v in all_channel_videos) | set(channel_playlists)
    for k in [k for k in meta_cache.keys() if k not in valid_paths]:
        del meta_cache[k]

    with open(meta_cache_file, 'w', encoding='utf-8') as f:
        json.dump(meta_cache, f, indent=2, ensure_ascii=False)


def generate_preview_rows(channel, playlists, standalone_videos, all_channel_videos):
    """Generate preview data: 5 recent videos, up to 6 playlists, up to 20 other videos."""
    rows = []
    recent_paths = set()

    all_sorted = sorted(all_channel_videos, key=lambda v: parse_eu_date(v.get("fileDate")), reverse=True)
    for v in all_sorted[:5]:
        rows.append({
            "type": "video",
            "path": v["path"],
            "displayName": v.get("displayName", ""),
            "fileDate": v.get("fileDate", "")
        })
        recent_paths.add(v["path"])

    channel_playlists = [pl_path for (ch, pl_path) in playlists.keys() if ch == channel]
    playlists_to_use = random.sample(channel_playlists, min(6, len(channel_playlists)))

    for pl_path in playlists_to_use:
        playlist_name = pl_path.split('/')[-1]
        rows.append({
            "type": "playlist",
            "path": pl_path,
            "displayName": playlist_name
        })

    remaining_videos = [v for v in all_channel_videos if v["path"] not in recent_paths]
    if remaining_videos:
        random.shuffle(remaining_videos)
        for v in remaining_videos[:21]:
            rows.append({
                "type": "video",
                "path": v["path"],
                "displayName": v.get("displayName", ""),
                "fileDate": v.get("fileDate", "")
            })

    return rows


def main():
    parser = argparse.ArgumentParser(description="Generate Home tab preview and meta cache files for LocalYT channels.")
    parser.add_argument("-c", "--channel", type=str, help="Process only a specific channel (e.g., 'TWD98').")
    parser.add_argument("-o", "--overwrite", action="store_true", help="Force rebuild of the per-video meta cache for the processed channels (without -o, entries that already have a viewCount are skipped). Channel selection is always incremental: only channels whose fingerprint changed since the last run are processed, unless -c names one explicitly.")
    args = parser.parse_args()

    # ---- 1. Load fresh metadata from metadata_cache.json (written moments ago by generate_metadata_cache.py)
    video_cache = load_metadata_cache_as_video_list()
    if video_cache is None:
        print(f"Error: {METADATA_CACHE_FILE} not found.")
        print("       Run generate_metadata_cache.py first.")
        return

    os.makedirs(OUTPUT_DIR, exist_ok=True)
    os.makedirs(META_CACHE_DIR, exist_ok=True)

    # ---- 2. Load versions (from generate_metadata_cache.py) and our own manifest
    versions = None
    if os.path.exists(VERSIONS_FILE):
        try:
            with open(VERSIONS_FILE, 'r', encoding='utf-8') as f:
                versions = json.load(f)
        except Exception as e:
            print(f"  [warn] could not read {VERSIONS_FILE}: {e}")
            versions = None

    manifest = {}
    if os.path.exists(MANIFEST_FILE):
        try:
            with open(MANIFEST_FILE, 'r', encoding='utf-8') as f:
                manifest = json.load(f)
        except Exception:
            manifest = {}

    # One-shot migration from legacy {channel: int} format
    if any(isinstance(v, int) for v in manifest.values()):
        print("  Legacy manifest format detected, regenerating...")
        manifest = {}

    # ---- 3. Group videos by channel
    playlists         = defaultdict(list)
    standalone_videos = defaultdict(list)
    all_channel_videos = defaultdict(list)

    for video in video_cache:
        path_parts = video["path"].split('/')
        channel = path_parts[0]
        if channel.startswith('._'):
            continue

        all_channel_videos[channel].append(video)

        if len(path_parts) > 2:
            playlist_path = "/".join(path_parts[1:-1])
            playlists[(channel, playlist_path)].append(video)
        else:
            standalone_videos[channel].append(video)

    all_channels_in_cache = set(all_channel_videos.keys())

    # ---- 4. Decide what to process
    # Channels are picked by comparing our manifest against the fingerprints in
    # metadata_cache_versions.json (written by generate_metadata_cache.py). A
    # mismatch means the channel's videos or metadata changed since the last
    # preview generation. -o no longer forces ALL channels — it only forces the
    # per-video meta cache of the selected channels to be rebuilt.
    if args.channel:
        if args.channel not in all_channels_in_cache:
            print(f"Error: Channel '{args.channel}' not found in metadata_cache.json.")
            sys.exit(1)
        to_process = [args.channel]
        removed = []
    elif versions is None:
        print("  [warn] metadata_cache_versions.json missing — rescanning all channels.")
        to_process = list(all_channels_in_cache)
        removed = [ch for ch in manifest if ch not in all_channels_in_cache]
    else:
        to_process = [
            ch for ch in all_channels_in_cache
            if manifest.get(ch) != versions.get(ch)
        ]
        removed = [ch for ch in manifest if ch not in all_channels_in_cache]

    stats = {"created": 0, "updated": 0, "skipped": 0, "removed": 0}

    # ---- 5. Delete stale output for removed channels
    for ch in removed:
        for p in (os.path.join(OUTPUT_DIR,      f"{ch}.json"),
                  os.path.join(META_CACHE_DIR, f"{ch}.json")):
            try:
                os.remove(p)
            except FileNotFoundError:
                pass
        manifest.pop(ch, None)
        stats["removed"] += 1

    # ---- 6. Process
    for channel in to_process:
        out_file = os.path.join(OUTPUT_DIR, f"{channel}.json")

        sys.stdout.write(f'\rProcessing: {channel:<50}')
        sys.stdout.flush()

        preview_data = generate_preview_rows(channel, playlists, standalone_videos, all_channel_videos[channel])
        if not preview_data:
            stats["skipped"] += 1
            continue

        is_update = os.path.exists(out_file)

        with open(out_file, 'w', encoding='utf-8') as f:
            json.dump(preview_data, f, indent=2, ensure_ascii=False)

        generate_meta_cache(channel, all_channel_videos[channel], playlists, args.overwrite)

        if versions is not None and channel in versions:
            manifest[channel] = versions[channel]

        if is_update:
            stats["updated"] += 1
        else:
            stats["created"] += 1

    sys.stdout.write('\r' + ' ' * 60 + '\r')
    sys.stdout.flush()

    # ---- 7. Persist manifest (drop channels that no longer exist)
    manifest = {ch: v for ch, v in manifest.items() if ch in all_channels_in_cache}
    # Skip the write when nothing changed (keeps mtime/ETag stable)
    old_manifest = None
    if os.path.exists(MANIFEST_FILE):
        try:
            with open(MANIFEST_FILE, 'r', encoding='utf-8') as f:
                old_manifest = json.load(f)
        except Exception:
            old_manifest = None
    if old_manifest != manifest:
        with open(MANIFEST_FILE, 'w', encoding='utf-8') as f:
            json.dump(manifest, f, indent=2, ensure_ascii=False)

    print(f"Done! Created: {stats['created']}, Updated: {stats['updated']}, "
          f"Skipped: {stats['skipped']}, Removed: {stats['removed']}")


if __name__ == "__main__":
    main()