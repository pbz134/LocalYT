import os
import json
import shutil
import sys
from pathlib import Path

def get_progress_bar(current, total, width=20):
    """Generate a simple progress bar string."""
    if total == 0:
        return "[" + " " * width + "]"
    
    filled = int((current / total) * width)
    bar = "=" * filled + " " * (width - filled)
    return f"[{bar}]"

def organize_files():
    # 1. Dynamic Path Calculation
    script_location = os.path.dirname(os.path.abspath(__file__))
    root_folder = os.path.join(os.path.dirname(script_location), "channelposts")

    if not os.path.isdir(root_folder):
        print(f"Error: The directory '{root_folder}' does not exist.")
        return

    # 2. Pre-scan to count JSON files for progress
    sys.stdout.write("Scanning for JSON files...".ljust(70) + "\r")
    sys.stdout.flush()
    
    json_files = []
    for current_root, dirs, files in os.walk(root_folder):
        for file in files:
            if file.endswith(".json"):
                json_files.append(os.path.join(current_root, file))
    
    total_files = len(json_files)
    
    if total_files == 0:
        print("No JSON files found.                                        ")
        return

    valid_chars = (" ", "_", "-", "(", ")", ".", ",", "'", "!", "@", "#", "$", "%", "^", "&", "+", "=", "[", "]", "{", "}")

    def find_file_fuzzy(target_filename, search_dir):
        exact_path = os.path.join(search_dir, target_filename)
        if os.path.exists(exact_path):
            return exact_path
        
        base_name, ext = os.path.splitext(target_filename)
        if os.path.isdir(search_dir):
            for f in os.listdir(search_dir):
                if f.startswith(base_name) and f.endswith(ext):
                    return os.path.join(search_dir, f)
        return None

    # Stats tracking
    organized_count = 0
    skipped_count = 0
    error_count = 0

    # 3. Process files
    for i, json_path in enumerate(json_files, 1):
        
        # Build status message with progress bar
        progress_bar = get_progress_bar(i, total_files)
        status_msg = f"{progress_bar} {i}/{total_files} (Organized: {organized_count} | Skipped: {skipped_count})"
        sys.stdout.write(status_msg.ljust(70) + "\r")
        sys.stdout.flush()
        
        try:
            # Skip files that are already organized inside an author folder —
            # re-running the script only needs to handle NEW posts still sitting
            # in the channelposts root (or in unexpected places).
            parent_dir = os.path.dirname(json_path)
            if (os.path.abspath(parent_dir) != os.path.abspath(root_folder)
                    and os.path.basename(json_path).startswith("Community_Posts")):
                skipped_count += 1
                continue

            with open(json_path, 'r', encoding='utf-8') as f:
                data = json.load(f)

            # --- EXTRACT AUTHOR ---
            uploader_name = None
            if isinstance(data, list) and len(data) > 0:
                uploader_name = data[0].get("author") or data[0].get("uploader")
            elif isinstance(data, dict):
                uploader_name = data.get("author") or data.get("uploader")
            
            if not uploader_name:
                skipped_count += 1
                continue

            safe_uploader_name = "".join(c if c.isalnum() or c in valid_chars else "_" for c in uploader_name)
            dest_folder = os.path.join(root_folder, safe_uploader_name)
            os.makedirs(dest_folder, exist_ok=True)

            # --- A. HANDLE JSON ---
            dest_json_path = os.path.join(dest_folder, "Community_Posts.json")

            if os.path.abspath(json_path) != os.path.abspath(dest_json_path):
                if os.path.exists(dest_json_path):
                    base, ext = os.path.splitext("Community_Posts.json")
                    counter = 1
                    while os.path.exists(dest_json_path):
                        dest_json_path = os.path.join(dest_folder, f"{base}_{counter}{ext}")
                        counter += 1
                shutil.move(json_path, dest_json_path)

            # --- B. HANDLE IMAGES (Silent Mode) ---
            current_root = os.path.dirname(json_path)
            items_to_scan = data if isinstance(data, list) else [data]
            
            for item in items_to_scan:
                images = item.get("images", [])
                if not isinstance(images, list): 
                    continue

                for img in images:
                    filename = img.get("file_name")
                    if not filename:
                        lp = img.get("local_path")
                        if lp: filename = os.path.basename(lp)
                    
                    if not filename: continue

                    final_dest_path = os.path.join(dest_folder, filename)
                    
                    # Skip if already exists with correct name
                    if os.path.exists(final_dest_path):
                        continue

                    source_file_path = None
                    
                    # 1. Fuzzy Search Current Folder
                    found = find_file_fuzzy(filename, current_root)
                    if found: source_file_path = found

                    # 2. Deep Search
                    elif filename.lower().endswith(('.png', '.jpg', '.jpeg', '.webp', '.gif')):
                        for r, d, fs in os.walk(root_folder):
                            found_in_sub = find_file_fuzzy(filename, r)
                            if found_in_sub:
                                source_file_path = found_in_sub
                                break 

                    # Execute Move
                    if source_file_path and os.path.exists(source_file_path):
                        safe_dest = final_dest_path
                        counter = 1
                        while os.path.exists(safe_dest):
                             base, ext = os.path.splitext(filename)
                             safe_dest = os.path.join(dest_folder, f"{base}_{counter}{ext}")
                             counter += 1
                        shutil.move(source_file_path, safe_dest)

            organized_count += 1

        except Exception as e:
            error_count += 1
            print(f"\n[Error] Failed to process {os.path.basename(json_path)}: {e}")
            sys.stdout.write(status_msg.ljust(70) + "\r")
            sys.stdout.flush()

    # Clear status line and print final summary
    sys.stdout.write(" " * 70 + "\r")
    sys.stdout.flush()
    
    print(f"Channel Posts Organization Complete:")
    print(f"  Total Files Scanned:   {total_files}")
    print(f"  Successfully Organized:{organized_count}")
    print(f"  Skipped (No Author):   {skipped_count}")
    
    if error_count > 0:
        print(f"  Errors:                 {error_count} (Check warnings above)")


if __name__ == "__main__":
    organize_files()