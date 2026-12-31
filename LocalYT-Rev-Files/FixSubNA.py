import os
import sys
from pathlib import Path

# Configuration
SCRIPT_DIR = Path(__file__).resolve().parent
ROOT_DIR = SCRIPT_DIR.parent
SUBTITLES_DIR = ROOT_DIR / "subtitles"

from dbstate import changed_channel_set

TARGET_STRING = "_NA"

def remove_na_from_subtitles(subtitles_path, target_str):
    """
    Recursively scans the subtitles folder and removes the target string from file names.
    Overwrites existing files if the correctly-named file already exists.
    """
    
    # --- PRE-SCAN PHASE ---
    # Collect all subtitle files first to enable a progress bar
    # Incremental: only channels that changed since the last update run
    # (root-level .vtt files are always checked — there are only a few)
    files_to_process = []

    if not os.path.exists(subtitles_path):
        print(f"Error: Subtitles directory not found at: {subtitles_path}")
        return

    changed = changed_channel_set()

    for root, _, files in os.walk(subtitles_path):
        rel = os.path.relpath(root, subtitles_path)
        # Keep root-level files and files of changed channels only
        if rel != '.' and changed is not None and rel.split(os.sep)[0] not in changed:
            continue
        for file in files:
            files_to_process.append((root, file))

    total_files = len(files_to_process)
    
    if total_files == 0:
        print("No subtitle files found to process.")
        return

    # --- PROCESSING PHASE ---
    changes_made = 0
    overwritten = 0
    
    print(f"Scanning {total_files} subtitle files...", end="\r")

    for i, (root, file) in enumerate(files_to_process, 1):
        
        # Update live counter
        status_msg = f"Processing file #{i}/{total_files}... (Fixed: {changes_made})"
        sys.stdout.write(status_msg.ljust(70) + "\r")
        sys.stdout.flush()
        
        # Only proceed if the target string is in the filename
        if target_str in file:
            old_path = os.path.join(root, file)
            
            # Construct the desired new filename by replacing the target string
            new_filename = file.replace(target_str, "")
            new_path = os.path.join(root, new_filename)
            
            # Track if we are overwriting an existing file
            if os.path.exists(new_path):
                overwritten += 1
            
            # Overwrite if it exists (os.replace replaces existing files atomically)
            try:
                os.replace(old_path, new_path)
                changes_made += 1
            except OSError as e:
                # Silently handle errors to maintain clean output
                pass

    # Clear the status line
    sys.stdout.write(" " * 70 + "\r")
    sys.stdout.flush()
    
    # Print final summary
    print(f"Subtitle _NA Removal Complete:")
    print(f"  Total Files Scanned:  {total_files}")
    print(f"  Files Renamed:        {changes_made}")
    
    if overwritten > 0:
        print(f"  Files Overwritten:    {overwritten}")

if __name__ == "__main__":
    remove_na_from_subtitles(SUBTITLES_DIR, TARGET_STRING)