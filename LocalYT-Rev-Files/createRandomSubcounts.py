import os
import random
import sys
from pathlib import Path

def generate_fuzzy_count(count_str: str) -> str:
    """
    Takes a subscriber count string and randomizes the trailing zeroes.
    Ensures the number does not decrease and preserves magnitude.
    """
    count_str = count_str.strip()
    
    if not count_str:
        return count_str
        
    clean_num = count_str.replace(",", "")
    
    try:
        num = int(clean_num)
    except ValueError:
        return count_str

    num_str = str(num)
    
    # Find where the trailing zeroes start
    first_zero_idx = None
    for i, char in enumerate(num_str):
        if char == '0':
            first_zero_idx = i
            break
            
    # If no trailing zeroes found, return original formatted
    if first_zero_idx is None:
        return f"{num:,}"
        
    # Split into Significant Part (non-zeros) and Zero Part (trailing zeros)
    significant_part = num_str[:first_zero_idx]
    zero_count = len(num_str) - first_zero_idx
    
    # Determine how many digits we MUST preserve to keep the number realistic
    sig_len = len(significant_part)
    
    digits_to_preserve = sig_len
    
    if num >= 1_000_000:
        digits_to_preserve = max(1, sig_len) 
    elif num >= 100_000:
        digits_to_preserve = max(2, sig_len)

    # --- Calculate Bounds ---
    prefix = significant_part[:digits_to_preserve]
    total_length = len(num_str)
    max_cap_str = prefix.ljust(total_length, '9')
    max_cap = int(max_cap_str)
    
    # Generate Random Number
    new_num = random.randint(num, max_cap)
    
    return f"{new_num:,}"

def get_progress_bar(current, total, width=20):
    """Generate a simple progress bar string."""
    if total == 0:
        return "[" + " " * width + "]"
    
    filled = int((current / total) * width)
    bar = "=" * filled + " " * (width - filled)
    return f"[{bar}]"

def main():
    script_dir = Path(__file__).resolve().parent
    subcount_dir = script_dir.parent / "subcount"
    fuzzy_dir = subcount_dir / "fuzzy"
    
    fuzzy_dir.mkdir(parents=True, exist_ok=True)
    
    if not subcount_dir.exists():
        print(f"Error: Source directory not found at {subcount_dir}")
        return

    txt_files = list(subcount_dir.glob("*.txt"))
    
    if not txt_files:
        print("No .txt files found in the subcount directory.")
        return

    total_files = len(txt_files)
    
    # Stats tracking
    created_count = 0
    skipped_count = 0
    error_count = 0
    
    for i, file_path in enumerate(txt_files, 1):
        output_path = fuzzy_dir / file_path.name
        
        # Build status message with progress bar
        progress_bar = get_progress_bar(i, total_files)
        status_msg = f"{progress_bar} {i}/{total_files} (Created: {created_count} | Skipped: {skipped_count})"
        sys.stdout.write(status_msg.ljust(70) + "\r")
        sys.stdout.flush()
        
        if output_path.exists():
            skipped_count += 1
            continue

        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                original_count = f.read()
                
            fuzzy_count = generate_fuzzy_count(original_count)
            
            with open(output_path, 'w', encoding='utf-8') as f:
                f.write(fuzzy_count)
                
            created_count += 1
            
        except Exception as e:
            error_count += 1
            print(f"\nError processing {file_path.name}: {e}")
            sys.stdout.write(status_msg.ljust(70) + "\r")
            sys.stdout.flush()

    # Clear status line and print final summary
    sys.stdout.write(" " * 70 + "\r")
    sys.stdout.flush()
    
    print(f"Fuzzy Count Generation Complete:")
    print(f"  Total Files Scanned:   {total_files}")
    print(f"  New Files Created:     {created_count}")
    print(f"  Skipped (Exist):       {skipped_count}")
    
    if error_count > 0:
        print(f"  Errors:                 {error_count} (Check warnings above)")

if __name__ == "__main__":
    main()