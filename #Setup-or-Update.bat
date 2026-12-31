@echo off
setlocal enabledelayedexpansion

:: Temporarily override PATH to use bundled ffmpeg on all scripts
set "BUNDLED_FFMPEG_DIR=%~dp0LocalYT-Rev-Files\FFmpeg"
set "FFMPEG_AVAILABLE=0"
set "FFPROBE_AVAILABLE=0"
set "MISSING_TOOLS="

:: Check for ffmpeg
where ffmpeg >nul 2>nul
if %errorlevel% equ 0 (
    echo Found ffmpeg in system PATH.
    set "FFMPEG_AVAILABLE=1"
) else (
    echo ffmpeg not found in system PATH.
    if exist "%BUNDLED_FFMPEG_DIR%\ffmpeg.exe" (
        echo Using bundled ffmpeg from %BUNDLED_FFMPEG_DIR%
        set "PATH=%BUNDLED_FFMPEG_DIR%;%PATH%"
        set "FFMPEG_AVAILABLE=1"
    )
)

:: Check for ffprobe
where ffprobe >nul 2>nul
if %errorlevel% equ 0 (
    echo Found ffprobe in system PATH.
    set "FFPROBE_AVAILABLE=1"
) else (
    echo ffprobe not found in system PATH.
    if exist "%BUNDLED_FFMPEG_DIR%\ffprobe.exe" (
        echo Using bundled ffprobe from %BUNDLED_FFMPEG_DIR%
        set "PATH=%BUNDLED_FFMPEG_DIR%;%PATH%"
        set "FFPROBE_AVAILABLE=1"
    )
)

:: Check if both are available
if !FFMPEG_AVAILABLE! equ 0 set "MISSING_TOOLS=ffmpeg"
if !FFPROBE_AVAILABLE! equ 0 (
    if defined MISSING_TOOLS (
        set "MISSING_TOOLS=!MISSING_TOOLS! and ffprobe"
    ) else (
        set "MISSING_TOOLS=ffprobe"
    )
)

if defined MISSING_TOOLS (
    echo.
    echo ================================================================================
    echo ERROR: Required tools are missing: !MISSING_TOOLS!
    echo ================================================================================
    echo.
    echo Neither system PATH nor bundled location contains the required tools:
    echo   System PATH: ffmpeg and ffprobe not found
    echo   Bundled location: %BUNDLED_FFMPEG_DIR%
    echo.
    if !FFMPEG_AVAILABLE! equ 0 echo   - ffmpeg.exe is missing
    if !FFPROBE_AVAILABLE! equ 0 echo   - ffprobe.exe is missing
    echo.
    echo Please ensure the following are available:
    echo   1. Install FFmpeg and add it to your system PATH, OR
    echo   2. Place both ffmpeg.exe and ffprobe.exe in: %BUNDLED_FFMPEG_DIR%
    echo.
    echo Many operations in this script require these tools to function properly.
    echo Press any key to exit...
    pause >nul
    exit /b 1
)

echo All required FFmpeg tools are available.
echo.

:: ============================================================
:: Detect changed channels (one stat-only scan of the database).
:: db_changes.json is consumed by every script below so they only
:: re-scan channels that changed since the last update run.
:: ============================================================
echo Detecting changed channels since last update...
"%~dp0venv\python.exe" "%~dp0LocalYT-Rev-Files\dbstate.py" --detect
for /f "usebackq delims=" %%i in (`"%~dp0venv\python.exe" "%~dp0LocalYT-Rev-Files\dbstate.py" --count`) do set "CHANGED_COUNT=%%i"
echo Changed/new channels: !CHANGED_COUNT!
echo.

:: Clear variables first, will be read from file or prompt
set "SEEKBAR_PREVIEWS="
set "SUBTITLES="
set "THUMBNAIL_MODE="
set "LAUNCH_BROWSER="
set "NEEDS_UPDATE=0"

:: Check if #Setup.env exists
if exist "#Setup.env" (
    echo Found #Setup.env, loading existing preferences...
    for /f "tokens=1,* delims==" %%a in (#Setup.env) do (
        if /i "%%a"=="SEEKBAR_PREVIEWS" set "SEEKBAR_PREVIEWS=%%b"
        if /i "%%a"=="SUBTITLES" set "SUBTITLES=%%b"
        if /i "%%a"=="THUMBNAIL_MODE" set "THUMBNAIL_MODE=%%b"
        if /i "%%a"=="LAUNCH_BROWSER" set "LAUNCH_BROWSER=%%b"
    )
    
    :: Check each variable, if any is missing, ask for it
    if not defined SUBTITLES goto ask_subtitles
    if not defined SEEKBAR_PREVIEWS goto ask_seekbar
    if not defined THUMBNAIL_MODE goto ask_thumbnail
    if not defined LAUNCH_BROWSER goto ask_browser
    
    :: All variables are present - proceed
    goto env_loaded
)

:: ============================================================
:: If file does NOT exist, ask for all from scratch
:: ============================================================
echo #Setup.env not found. Please configure your preferences:

:ask_subtitles_all
set /p "subtitles_choice=Do you want to add subtitles to your videos? (y/n): "
if /i "!subtitles_choice!"=="y" (
    set "SUBTITLES=yes"
) else if /i "!subtitles_choice!"=="n" (
    set "SUBTITLES=no"
) else (
    echo Please enter y or n.
    goto ask_subtitles_all
)

:ask_seekbar_all
set /p "seekbar_choice=Do you want to generate seek bar previews? (y/n): "
if /i "!seekbar_choice!"=="y" (
    set "SEEKBAR_PREVIEWS=yes"
) else if /i "!seekbar_choice!"=="n" (
    set "SEEKBAR_PREVIEWS=no"
) else (
    echo Please enter y or n.
    goto ask_seekbar_all
)

:ask_thumbnail_all
echo Choose an option to fix non-16:9 thumbnails
echo 1. Zoom in to 16:9 (not recommended)
echo 2. Add black borders
echo 3. Add colored borders (using most common color)
set /p "thumbnail_choice=Enter 1, 2, or 3: "
if "!thumbnail_choice!"=="1" (
    set "THUMBNAIL_MODE=zoom"
) else if "!thumbnail_choice!"=="2" (
    set "THUMBNAIL_MODE=black"
) else if "!thumbnail_choice!"=="3" (
    set "THUMBNAIL_MODE=color"
) else (
    echo Please enter 1, 2, or 3.
    goto ask_thumbnail_all
)

:ask_browser_all
set /p "browser_choice=Automatically launch browser when server is ready? (y/n): "
if /i "!browser_choice!"=="y" (
    set "LAUNCH_BROWSER=yes"
) else if /i "!browser_choice!"=="n" (
    set "LAUNCH_BROWSER=no"
) else (
    echo Please enter y or n.
    goto ask_browser_all
)

:: Write all to new file
(
    echo SUBTITLES=!SUBTITLES!
    echo SEEKBAR_PREVIEWS=!SEEKBAR_PREVIEWS!
    echo THUMBNAIL_MODE=!THUMBNAIL_MODE!
    echo LAUNCH_BROWSER=!LAUNCH_BROWSER!
) > "#Setup.env"

echo Preferences saved to #Setup.env. You won't be asked again.
echo.
goto env_loaded

:: ============================================================
:: Prompt for missing variables (when file exists but lacks some)
:: ============================================================
:ask_subtitles
echo Missing SUBTITLES in #Setup.env.
set /p "subtitles_choice=Do you want to add subtitles to your videos? (y/n): "
if /i "!subtitles_choice!"=="y" (
    set "SUBTITLES=yes"
) else if /i "!subtitles_choice!"=="n" (
    set "SUBTITLES=no"
) else (
    echo Please enter y or n.
    goto ask_subtitles
)
set "NEEDS_UPDATE=1"
goto ask_seekbar

:ask_seekbar
if not defined SEEKBAR_PREVIEWS (
    echo Missing SEEKBAR_PREVIEWS in #Setup.env.
    set /p "seekbar_choice=Do you want to generate seek bar previews? (y/n): "
    if /i "!seekbar_choice!"=="y" (
        set "SEEKBAR_PREVIEWS=yes"
    ) else if /i "!seekbar_choice!"=="n" (
        set "SEEKBAR_PREVIEWS=no"
    ) else (
        echo Please enter y or n.
        goto ask_seekbar
    )
    set "NEEDS_UPDATE=1"
)
goto ask_thumbnail

:ask_thumbnail
if not defined THUMBNAIL_MODE (
    echo Missing THUMBNAIL_MODE in #Setup.env.
    echo Choose an option to fix non-16:9 thumbnails
    echo 1. Zoom in to 16:9 (not recommended)
    echo 2. Add black borders
    echo 3. Add colored borders (using most common color)
    set /p "thumbnail_choice=Enter 1, 2, or 3: "
    if "!thumbnail_choice!"=="1" (
        set "THUMBNAIL_MODE=zoom"
    ) else if "!thumbnail_choice!"=="2" (
        set "THUMBNAIL_MODE=black"
    ) else if "!thumbnail_choice!"=="3" (
        set "THUMBNAIL_MODE=color"
    ) else (
        echo Please enter 1, 2, or 3.
        goto ask_thumbnail
    )
    set "NEEDS_UPDATE=1"
)
goto ask_browser

:ask_browser
if not defined LAUNCH_BROWSER (
    echo Missing LAUNCH_BROWSER in #Setup.env.
    set /p "browser_choice=Automatically launch browser when server is ready? (y/n): "
    if /i "!browser_choice!"=="y" (
        set "LAUNCH_BROWSER=yes"
    ) else if /i "!browser_choice!"=="n" (
        set "LAUNCH_BROWSER=no"
    ) else (
        echo Please enter y or n.
        goto ask_browser
    )
    set "NEEDS_UPDATE=1"
)

:: If any variables were missing, update the file
if "!NEEDS_UPDATE!"=="1" goto update_env
goto env_loaded

:update_env
:: Preserve existing file, update only the keys, keep other lines
echo Updating #Setup.env with your new preferences...
set "tempfile=%temp%\setup_env_temp.txt"
(
    for /f "usebackq delims=" %%i in ("#Setup.env") do (
        set "line=%%i"
        set "write=1"
        for %%k in (SUBTITLES SEEKBAR_PREVIEWS THUMBNAIL_MODE LAUNCH_BROWSER) do (
            if /i "!line:~0,%%k!"=="%%k=" set "write=0"
        )
        if !write! equ 1 echo !line!
    )
    echo SUBTITLES=!SUBTITLES!
    echo SEEKBAR_PREVIEWS=!SEEKBAR_PREVIEWS!
    echo THUMBNAIL_MODE=!THUMBNAIL_MODE!
    echo LAUNCH_BROWSER=!LAUNCH_BROWSER!
) > "%tempfile%"
move "%tempfile%" "#Setup.env" >nul
echo.
goto env_loaded

:env_loaded
:: Wrapper: run a python script and let user press 's' at any time to terminate it.
:: Absolute paths so it works from any cwd (including Algorithm\).
set PY_WRAP="%~dp0venv\python.exe" "%~dp0LocalYT-Rev-Files\run_with_skip.py" "%~dp0venv\python.exe"

echo Tip: Press 's' at any time during a script to skip it.
echo.

echo Generating missing channel pictures...
%PY_WRAP% .\LocalYT-Rev-Files\createChannelpics.py

echo Generating missing sub counts...
%PY_WRAP% .\LocalYT-Rev-Files\createChannelsubs.py

echo Randomizing last subcount digits...
%PY_WRAP% .\LocalYT-Rev-Files\createRandomSubcounts.py

echo Organizing Community posts...
%PY_WRAP% .\LocalYT-Rev-Files\FormatCommunityPosts.py

echo Fixing comment underscores...
%PY_WRAP% .\LocalYT-Rev-Files\FixCommentUnderscores.py

echo Fixing _NA in subtitle file names...
%PY_WRAP% .\LocalYT-Rev-Files\FixSubNA.py

echo Deduplicating general English and US English subtitles...
%PY_WRAP% .\LocalYT-Rev-Files\FixEnglishSubDupes.py

:: Subtitles Section
if /i "!SUBTITLES!"=="yes" (
    echo Generating subtitles...
    %PY_WRAP% .\LocalYT-Rev-Files\tinyasr\generatesubtitles.py
) else (
    echo Skipping subtitle generation...
)

echo Fixing auto-generated subtitle structuring...
%PY_WRAP% .\LocalYT-Rev-Files\srt_fixer_cli.py -idir subtitles -odir subtitles

echo Fixing umlauts before moving metadata...
%PY_WRAP% .\LocalYT-Rev-Files\FixUmlauts.py --apply

echo Cleaning up file names (making 4k Video Downloader file names compatible with yt-dlp file names)...
%PY_WRAP% .\LocalYT-Rev-Files\remove_special_characters.py

echo Removing emojis from file names...
%PY_WRAP% .\LocalYT-Rev-Files\remove_emojis.py

echo Generating thumbnails...
%PY_WRAP% .\LocalYT-Rev-Files\createThumbnails.py

echo Adjusting all thumbnails to 16:9...
%PY_WRAP% .\LocalYT-Rev-Files\CropThumbnails.py --mode !THUMBNAIL_MODE!

echo Generating videolengths...
%PY_WRAP% .\LocalYT-Rev-Files\createVideolengths.py
goto continue

:skipvideolengths
echo Skipping video length generation...
goto continue

:continue
echo Generating view counts...
%PY_WRAP% .\LocalYT-Rev-Files\createviews.py

echo Generating video stats...
%PY_WRAP% .\LocalYT-Rev-Files\createVideostats.py

echo Calculating total channel view counts and archived date...
%PY_WRAP% .\LocalYT-Rev-Files\createChannelstats.py

:: Video Tagging Section (embedding model)
:: Skipped entirely when no channel changed (nothing new to tag).
if "!CHANGED_COUNT!"=="0" (
    echo No channels changed - skipping Algorithm tagging...
    goto continue_after_algorithm
)
echo Running Algorithm setup...

REM Step 1: Run create-filename-list.py from Algorithm directory
cd Algorithm
%PY_WRAP% create-filename-list.py --untagged
if errorlevel 1 (
    echo Error running create-filename-list.py
    cd ..
    pause
    exit /b 1
)

REM Step 2: Start llama-server in the background
cd ..
echo Starting llama-server.exe...
start "LlamaServer" /D "Algorithm" "llama-b11469-vulkan-win-x64\llama-server.exe" -m "embeddinggemma-2-BF16.gguf" --port 8081 --embedding --ctx-size 2048

REM Step 3: Wait for the model to fully load by checking /health endpoint
echo Waiting for model to load...
echo Checking http://localhost:8081/health every 2 seconds...
set max_attempts=300
set attempt=1
set model_loaded=0

:check_model
echo Attempt !attempt! of !max_attempts!...

powershell -Command "try { $response = Invoke-WebRequest -Uri 'http://localhost:8081/health' -Method GET -TimeoutSec 5; if ($response.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }"

if %errorlevel%==0 (
    set model_loaded=1
    echo Model is loaded and ready!
    goto model_ready
)

if !attempt! geq !max_attempts! (
    echo Failed to detect model loading after !max_attempts! attempts.
    echo Killing llama-server process...
    taskkill /FI "WINDOWTITLE eq LlamaServer" /F >nul 2>&1
    pause
    exit /b 1
)

echo Model not ready yet, waiting 2 seconds...
timeout /t 2 /nobreak >nul
set /a attempt+=1
goto check_model

:model_ready

REM Step 4: Run analyze.py from Algorithm directory
cd Algorithm
%PY_WRAP% analyze.py
if errorlevel 1 (
    echo Error running analyze.py
    cd ..
    REM Continue with cleanup even if analyze.py fails
)

REM Step 5: Cleanup - kill llama-server
cd ..
echo Cleaning up...
taskkill /F /IM llama-server.exe >nul 2>&1

:continue_after_algorithm
echo Continuing with other tasks...

echo Organizing playlist metadata...
%PY_WRAP% .\LocalYT-Rev-Files\MovePlaylistMetadata.py

echo Generating filenames...
%PY_WRAP% .\LocalYT-Rev-Files\createFilenames.py

echo Fixing umlauts after metadata...
%PY_WRAP% .\LocalYT-Rev-Files\FixUmlauts.py

echo Generating filedates...
%PY_WRAP% .\LocalYT-Rev-Files\createFiledates.py

echo Generating playlist order files...
%PY_WRAP% .\LocalYT-Rev-Files\createPlaylistorders.py

echo Generating small thumbnails...
%PY_WRAP% .\LocalYT-Rev-Files\createSmallThumbnails.py

echo Generationg video resolution + codec files...
%PY_WRAP% .\LocalYT-Rev-Files\createVideoresolutions.py

echo Generating filedate cache...
%PY_WRAP% .\LocalYT-Rev-Files\generate_filedate_cache.py

echo Calculating most common channel tags...
%PY_WRAP% .\LocalYT-Rev-Files\createChanneltags.py

echo Caching all metadata...
%PY_WRAP% .\LocalYT-Rev-Files\generate_metadata_cache.py

echo Generating home previews...
%PY_WRAP% .\LocalYT-Rev-Files\generate_home_previews.py -o

:: Seek Bar Previews Section
if /i "!SEEKBAR_PREVIEWS!"=="yes" (
    echo Generating seek bar previews...
    %PY_WRAP% .\LocalYT-Rev-Files\createSpriteImages.py --workers 1
) else (
    echo Skipping seek bar previews...
)

echo.
:: ============================================================
:: Save the new database state so the NEXT run only processes
:: channels that changed since now.
:: ============================================================
echo Committing channel change state...
"%~dp0venv\python.exe" "%~dp0LocalYT-Rev-Files\dbstate.py" --commit
echo.
echo =============================================================================
echo All metadata, thumbnails and playlists generated. Server is ready for launch.
echo =============================================================================
echo.
pause