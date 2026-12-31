/**
 * LYT Player (LocalYT Player)
 * A lightweight, custom video player built on top of Fluid Player.
 * Compatible with the LocalYT CSS framework.
 */

(function(global) {
    'use strict';

    // Helper: Pad numbers (00:00)
    function pad(num) {
        return ('0' + num).slice(-2);
    }

    // Helper: Format seconds to HH:MM:SS or MM:SS
    function formatTime(seconds) {
        if (!seconds || isNaN(seconds)) return '0:00';
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);
        if (h > 0) {
            return `${h}:${pad(m)}:${pad(s)}`;
        }
        return `${m}:${pad(s)}`;
    }

    // Helper: Throttle function
    function throttle(func, limit) {
        let lastFunc;
        let lastRan;
        return function() {
            const context = this;
            const args = arguments;
            if (!lastRan) {
                func.apply(context, args);
                lastRan = Date.now();
            } else {
                clearTimeout(lastFunc);
                lastFunc = setTimeout(function() {
                    if ((Date.now() - lastRan) >= limit) {
                        func.apply(context, args);
                        lastRan = Date.now();
                    }
                }, limit - (Date.now() - lastRan));
            }
        };
    }

    // SVG Icons
    const SVG = {
        play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
        pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>',
        skipNext: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 18h2V6h-2zM6 18l8.5-6L6 6v12z"/></svg>', 
        volumeHigh: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>',
        volumeMedium: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM5 9v6h4l5 5V4L9 9H5z"/></svg>',
        volumeLow: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 9v6h4l5 5V4l-5 5H7z"/></svg>',
        volumeMute: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>',
        subtitles: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 14H4V6h16v12zM6 10h2v2H6v-2zm0 4h8v2H6v-2zm10 0h2v2h-2v-2zm-6-4h8v2h-8v-2z"/></svg>',
        speed: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.14 12.94c.04-.31.06-.63.06-.94 0-.31-.02-.63-.06-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>',
        settings: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.14 12.94c.04-.31.06-.63.06-.94 0-.31-.02-.63-.06-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>',
        fullscreen: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>',
        fullscreenExit: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"/></svg>',
        back: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>',
        speedClock: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/></svg>',
                classicSettings: '<svg viewBox="0 0 100 100" fill="currentColor"><g><rect x="44.5" y="18" width="11" height="13" transform="rotate(0 50 50)" /><rect x="44.5" y="18" width="11" height="13" transform="rotate(45 50 50)" /><rect x="44.5" y="18" width="11" height="13" transform="rotate(90 50 50)" /><rect x="44.5" y="18" width="11" height="13" transform="rotate(135 50 50)" /><rect x="44.5" y="18" width="11" height="13" transform="rotate(180 50 50)" /><rect x="44.5" y="18" width="11" height="13" transform="rotate(225 50 50)" /><rect x="44.5" y="18" width="11" height="13" transform="rotate(270 50 50)" /><rect x="44.5" y="18" width="11" height="13" transform="rotate(315 50 50)" /><circle cx="50" cy="50" r="24.5" /></g><circle cx="50" cy="50" r="12" fill="#1b1b1b" /></svg>'
    };

    class LYTPlayer {
        constructor(videoId, options) {
            this.video = document.getElementById(videoId);
            if (!this.video) throw new Error(`Video element #${videoId} not found.`);
            
            this.options = options || {};
            this.id = videoId;
            
            // State
            this.isCurrentlyPlayingAd = false;
            this.timelinePreviewData = [];
            this.hlsPlayer = null;
            this.dashPlayer = null;
            this.isFullScreen = false;
            this.isTheatre = false;
            this.isMiniPlayer = false;
            this.isMuted = false;
            this.currentSpeed = 1;
            this.subtitlesEnabled = false;
            this.currentTrackIndex = -1;
            this.lastSelectedTrackIndex = -1;
            this._lastVolume = 0.5;
            this._hideTimer = null;
            this._seeking = false;
            this._statsInterval = null;
            this._fpsFrameId = null;
            this._hasPlayedOnce = false;
            this._thumbWidth = 160;
            this._thumbHeight = 90;
            this._spritePreloaded = false;
            
            // UI Scaling State
            this._uiScale = 1;
            this._uiScaleStep = 0.1;
            this._uiScaleMin = 0.5;
            this._uiScaleMax = 2.0;
           
            // Chapters State
            this.chapters = [];
 
            // Recommendation system state
            this._recTriggered = false;
            this._recShownCount = 0;
            this._recMaxShows = 2;
            this._recLastDismissTime = 0;
            this._recData = null;
            this._recDismissTimer = null;
            this._recThumbVisible = false;
            this._recTriggerTimes = [30, 180];
            this._recHistory = [];
            this._recHistoryOpen = false;
            this._endScreenData = null;
            this._endScreenShown = false;
            
            // Preferred quality (live transcoding) — read from localStorage/server
            this._preferredQuality = 0;
            this._preferenceApplied = false;

            // Live-transcode seek offset. 0 = fresh stream from start of video
            // (or cache-backed). >0 = stream that starts mid-video via ?start=N.
            this._transcodeOffset = 0;

            // Loop state
            this.isLooping = false;

            // Equalizer state
            this._asmr = false;
            this._equalizerSettings = {
                sub: 0,
                low: 0,
                mid: 0,
                high: 0,
                compression: false
            };
            this._equalizerEnabled = false;
            this._audioContext = null;
            this._sourceNode = null;
            this._filters = {};
            this._compressor = null;
            this._equalizerInitialized = false;
            this._eqSaveTimer = null; // for debouncing server saves

            // Current LYT Player version
            this.version = 'v3.1.0'; // Current LYT Player version
            
            // Speed options
            this.speedOptions = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];
            
            // --- Language & Translations ---
            this._lang = localStorage.getItem('language') || 'en';
            this._translations = {
                en: {
                    speed: 'Speed',
                    quality: 'Quality',
                    subtitles: 'Subtitles/CC',
                    reset: 'Reset',
                    compression: 'Compression',
                    on: 'On',
                    off: 'Off',
                    copyUrl: 'Copy video URL',
                    copyUrlTime: 'Copy video URL at current time',
                    loop: 'Loop',
                    loopOn: 'Loop ON',
                    loopOff: 'Loop OFF',
                    stats: 'Stats for nerds',
                    linkCopied: 'Link Copied!',
                    ambient: 'Ambient Mode'
                },
                de: {
                    speed: 'Geschwindigkeit',
                    quality: 'Qualität',
                    subtitles: 'Untertitel/CC',
                    reset: 'Zurücksetzen',
                    compression: 'Kompression',
                    on: 'An',
                    off: 'Aus',
                    copyUrl: 'Video-URL kopieren',
                    copyUrlTime: 'Video-URL mit Zeitstempel kopieren',
                    loop: 'Wiederholen',
                    loopOn: 'Wiederholung aktiviert',
                    loopOff: 'Wiederholung deaktiviert',
                    stats: 'Statistiken für Nerds',
                    linkCopied: 'Link kopiert!',
                    ambient: 'Umgebungslicht'
                }
            };

            // --- Endcards state ---
            this._endcardsEnabled = true; // default
            this._endcardsData = [];
            this._endcardsShown = false;
            this._endcardsFetched = false;

            // --- End grid setting ---
            this._showEndScreenGrid = true;

            // --- Recommendation popups setting ---
            this._showRecommendationPopups = true;

            // --- Fullscreen availability (per-instance override via layoutControls.allowFullscreen) ---
            this._allowFullscreen = !(this.options && this.options.layoutControls && this.options.layoutControls.allowFullscreen === false);

            // --- LocalYT logo  ---
            this._showLocalYTLogo = true;

            // --- Player visual style ---
            // 'standard' = current look, 'classic' = legacy look (styling TBD)
            this._playerStyle = 'standard';

            // --- Ambient light state ---
            this._ambientEnabled = false;
            this._ambientDisplay = null;
            this._ambientDisplayCtx = null;
            this._ambientInterval = null;

            this.init();
        }

        // ----- Translation helper -----
        _t(key) {
            const dict = this._translations[this._lang] || this._translations.en;
            return dict[key] || key;
        }

        init() {
            // Determine if video title contains "ASMR" (case-insensitive)
            const title = this.options.layoutControls?.title || '';
            this._asmr = true;

            this.setupWrapper();
            
            // --- RESTORE VOLUME FROM PREVIOUS SESSION ---
            // Must happen BEFORE setupControls() so the UI renders with the correct values
            try {
                const savedVolData = localStorage.getItem('lyt_player_volume');
                if (savedVolData) {
                    const volData = JSON.parse(savedVolData);
                    if (typeof volData.volume === 'number' && volData.volume >= 0 && volData.volume <= 1) {
                        this.video.volume = volData.volume;
                        if (volData.volume > 0) {
                            this._lastVolume = volData.volume;
                        }
                    }
                    if (typeof volData.muted === 'boolean') {
                        this.video.muted = volData.muted;
                        this.isMuted = volData.muted;
                    }
                }
            } catch (e) {
                console.warn('Could not restore volume from localStorage', e);
            }

            this.setupControls();
            this.bindEvents();
            this.loadTimelinePreview();
            this.loadPlayerUIScale();
            this.loadPreferredQuality();
            this.loadRoundedCornersSetting();
            this.loadLocalYTLogoSetting();
            this.loadPlayerStyleSetting();
            this.loadRecommendationPopupsSetting();

            // Set initial volume display
            this.updateVolumeIcon();
            // Initialize volume bar width based on state
            if(this.dom.volumeBar) {
                const vol = this.video.muted ? 0 : this.video.volume;
                this.dom.volumeFill.style.width = `${vol * 100}%`;
            }
            
            // Apply subtitles on by default if option is set
            const layout = this.options.layoutControls || {};
            if (layout.subtitlesOnByDefault) {
                setTimeout(() => {
                    if (this.video.textTracks.length > 0) {
                        this.setSubtitleTrack(0);
                    }
                }, 500);
            }
            
            // Initial subtitle button opacity
            this.dom.subtitlesBtn.style.opacity = '0.6';
            
            // Set title text if provided
            if (layout.title && this.dom.titleDisplay) {
                this.dom.titleDisplay.textContent = layout.title;
            }

            // Setup Channel Profile Picture if provided in options
            if (layout.channelProfilePic && this.dom.channelProfilePic) {
                this.dom.channelProfilePic.src = layout.channelProfilePic;
                this.dom.channelProfilePic.classList.add('lyt_visible');
            }
            
            // Trigger user callback
            if (layout.playerInitCallback) {
                layout.playerInitCallback();
            }

            // Setup equalizer UI if ASMR, then load persisted settings
            if (this._asmr) {
                this._setupEqualizerUI();
                // Load saved EQ settings (async, will apply when loaded)
                this.loadEqualizerSettings();
            } else {
                // For non-ASMR, we still create the UI but disabled, and load settings (but won't apply)
                // We'll still create the menu so it's consistent, but greyed out.
                this._setupEqualizerUI();
                // Load settings but they won't be applied because _asmr is false.
                this.loadEqualizerSettings();
            }

            // Load endcards and end grid settings
            this.loadEndcardsSettings();
            this.loadEndScreenGridSetting();

            // Ambient lighting
            this._setupAmbientLight();
            this.loadAmbientLightSetting();

            // Fetch endcards data when video metadata loaded
            this.video.addEventListener('loadedmetadata', () => {
                this.fetchEndcardsData();
            });
        }

        loadRoundedCornersSetting() {
            const setting = JSON.parse(localStorage.getItem('roundedCorners') || '{}');
            const enabled = setting.enabled || false;
            if (enabled) {
                this.wrapper.classList.add('rounded-corners');
            } else {
                this.wrapper.classList.remove('rounded-corners');
            }
            
            // Also listen for changes
            window.addEventListener('storage', (e) => {
                if (e.key === 'roundedCorners') {
                    try {
                        const newSetting = JSON.parse(e.newValue || '{}');
                        if (newSetting.enabled) {
                            this.wrapper.classList.add('rounded-corners');
                        } else {
                            this.wrapper.classList.remove('rounded-corners');
                        }
                    } catch (err) {}
                }
            });
        }

        /**
         * Load the recommendation popups setting from localStorage and server.
         */
        loadRecommendationPopupsSetting() {
            // Per-instance override: layoutControls.showRecommendationPopups === false wins
            if (this.options && this.options.layoutControls && this.options.layoutControls.showRecommendationPopups === false) {
                this._showRecommendationPopups = false;
                return;
            }

            // Default to true
            this._showRecommendationPopups = true;
        
            // 1. Load from localStorage
            try {
                const local = JSON.parse(localStorage.getItem('showRecommendationPopups') || '{}');
                if (local.enabled !== undefined) {
                    this._showRecommendationPopups = local.enabled;
                }
            } catch (e) {}
        
            // 2. Override with server settings if available
            fetch('/user-settings')
                .then(res => {
                    if (!res.ok) throw new Error('Not authenticated');
                    return res.json();
                })
                .then(settings => {
                    if (settings.showRecommendationPopups !== undefined) {
                        this._showRecommendationPopups = settings.showRecommendationPopups;
                        localStorage.setItem('showRecommendationPopups', JSON.stringify({ enabled: this._showRecommendationPopups }));
                    }
                })
                .catch(() => {});
        
            // 3. Listen for storage changes from other tabs
            window.addEventListener('storage', (e) => {
                if (e.key === 'showRecommendationPopups') {
                    try {
                        const newVal = JSON.parse(e.newValue || '{}');
                        this._showRecommendationPopups = newVal.enabled !== undefined ? newVal.enabled : true;
                    } catch (err) {}
                }
            });
        }

        // ===== AMBIENT LIGHT =====

        /**
         * Create the ambient-light canvas and insert it behind the video.
         */
        _setupAmbientLight() {
            const videoStage = this.wrapper.closest('.video-stage') || this.wrapper.parentElement;
            if (!videoStage) return;

            // Avoid duplicates if init runs twice
            if (videoStage.querySelector('.lyt_ambient_light')) return;

            const canvas = document.createElement('canvas');
            canvas.className = 'lyt_ambient_light';
            canvas.width = 64;
            canvas.height = 36;
            canvas.setAttribute('aria-hidden', 'true');

            // Insert as first child of .video-stage (behind everything)
            videoStage.insertBefore(canvas, videoStage.firstChild);

            this._ambientDisplay = canvas;
            this._ambientDisplayCtx = canvas.getContext('2d');
        }

        /**
         * Load the ambient-light preference from localStorage + server.
         */
        loadAmbientLightSetting() {
            // 1. Instant local preference (default: off)
            try {
                const local = JSON.parse(localStorage.getItem('ambientLight') || '{}');
                if (local.enabled !== undefined) {
                    this.setAmbientLight(local.enabled, false);
                }
            } catch (e) {}

            // 2. Server preference overrides if available
            fetch('/user-settings')
                .then(res => res.ok ? res.json() : null)
                .then(settings => {
                    if (settings && settings.ambientLight !== undefined) {
                        this.setAmbientLight(settings.ambientLight, false);
                        try {
                            localStorage.setItem('ambientLight', JSON.stringify({
                                enabled: settings.ambientLight
                            }));
                        } catch (e) {}
                    }
                })
                .catch(() => {});

            // 3. Cross-tab sync
            window.addEventListener('storage', (e) => {
                if (e.key === 'ambientLight') {
                    try {
                        const newVal = JSON.parse(e.newValue || '{}');
                        if (newVal.enabled !== undefined) {
                            this.setAmbientLight(newVal.enabled, false);
                        }
                    } catch (err) {}
                }
            });
        }

        /**
         * Load the "Show LocalYT logo" preference from localStorage + server.
         */
        loadLocalYTLogoSetting() {
            // 1. Instant local preference (default: on)
            try {
                const local = JSON.parse(localStorage.getItem('showLocalYTLogo') || '{}');
                if (local.enabled !== undefined) {
                    this._showLocalYTLogo = local.enabled;
                }
            } catch (e) {}

            // Apply immediately so there's no flicker
            this.applyLocalYTLogoVisibility();

            // 2. Server preference overrides if available
            fetch('/user-settings')
                .then(res => res.ok ? res.json() : null)
                .then(settings => {
                    if (settings && settings.showLocalYTLogo !== undefined) {
                        this._showLocalYTLogo = settings.showLocalYTLogo;
                        try {
                            localStorage.setItem('showLocalYTLogo', JSON.stringify({
                                enabled: this._showLocalYTLogo
                            }));
                        } catch (e) {}
                        this.applyLocalYTLogoVisibility();
                    }
                })
                .catch(() => {});

            // 3. Cross-tab sync
            window.addEventListener('storage', (e) => {
                if (e.key === 'showLocalYTLogo') {
                    try {
                        const newVal = JSON.parse(e.newValue || '{}');
                        if (newVal.enabled !== undefined) {
                            this._showLocalYTLogo = newVal.enabled;
                            this.applyLocalYTLogoVisibility();
                        }
                    } catch (err) {}
                }
            });
        }

        /**
         * Show or hide the brand logo in the controls row.
         */
        applyLocalYTLogoVisibility() {
            const logo = this.wrapper.querySelector('.lyt_brand_logo');
            if (logo) {
                logo.style.display = this._showLocalYTLogo ? '' : 'none';
            }
        }

        /**
         * Load the "LYT Player style" preference from localStorage + server.
         */
        loadPlayerStyleSetting() {
            // 1. Instant local preference (default: standard)
            try {
                const local = JSON.parse(localStorage.getItem('playerStyle') || '{}');
                if (local.style === 'standard' || local.style === 'classic') {
                    this._playerStyle = local.style;
                }
            } catch (e) {}

            this.applyPlayerStyle();

            // 2. Server preference overrides if available
            fetch('/user-settings')
                .then(res => res.ok ? res.json() : null)
                .then(settings => {
                    if (settings && (settings.playerStyle === 'standard' || settings.playerStyle === 'classic')) {
                        this._playerStyle = settings.playerStyle;
                        try {
                            localStorage.setItem('playerStyle', JSON.stringify({
                                style: this._playerStyle
                            }));
                        } catch (e) {}
                        this.applyPlayerStyle();
                    }
                })
                .catch(() => {});

            // 3. Cross-tab sync
            window.addEventListener('storage', (e) => {
                if (e.key === 'playerStyle') {
                    try {
                        const newVal = JSON.parse(e.newValue || '{}');
                        if (newVal.style === 'standard' || newVal.style === 'classic') {
                            this._playerStyle = newVal.style;
                            this.applyPlayerStyle();
                        }
                    } catch (err) {}
                }
            });
        }

        /**
         * Apply the chosen style to the player wrapper.
         */
        applyPlayerStyle() {
            if (!this.wrapper) return;
            const isClassic = this._playerStyle === 'classic';
            this.wrapper.classList.toggle('lyt_style_classic', isClassic);
            this.wrapper.classList.toggle('lyt_style_standard', !isClassic);

            // Update logo source based on style
            const logo = this.wrapper.querySelector('.lyt_brand_logo');
            if (logo) {
                if (isClassic) {
                    logo.src = 'Logo_Textonly_Classic.svg';
                } else {
                    logo.src = 'Logo_Textonly.svg';
                }
            }
        }

        /**
         * Enable or disable ambient lighting.
         * @param {boolean} enabled
         * @param {boolean} save - Persist to localStorage + server
         */
        setAmbientLight(enabled, save = true) {
            this._ambientEnabled = enabled;

            // Update menu checkmark
            if (this.dom.ambientOption) {
                this.dom.ambientOption.classList.toggle('lyt_active', enabled);
            }
            this.updateMainMenuValues();

            // Allow glow to overflow the wrapper
            const videoWrapper = this.wrapper.closest('.video-wrapper');
            if (videoWrapper) {
                videoWrapper.classList.toggle('lyt_ambient_parent', enabled);
            }

            if (enabled) {
                // Draw immediately if possible
                this._updateAmbientLight();
                // Keep updating while playing
                if (!this.video.paused) this._startAmbientLoop();
            } else {
                this._stopAmbientLoop();
                if (this._ambientDisplay) {
                    this._ambientDisplay.classList.remove('lyt_ambient_active');
                }
            }

            if (save) {
                try {
                    localStorage.setItem('ambientLight', JSON.stringify({ enabled }));
                } catch (e) {}
                this._saveAmbientLightToServer(enabled);
            }
        }

        _startAmbientLoop() {
            if (this._ambientInterval) return;
            this._ambientInterval = setInterval(() => this._updateAmbientLight(), 100);
        }

        _stopAmbientLoop() {
            if (this._ambientInterval) {
                clearInterval(this._ambientInterval);
                this._ambientInterval = null;
            }
        }

        /**
         * Draw the current video frame into the tiny canvas.
         * The CSS blur turns this into a soft glow around the player.
         */
        _updateAmbientLight() {
            if (!this._ambientEnabled) return;
            if (!this.video.videoWidth || !this.video.videoHeight) return;
            if (!this._ambientDisplay || !this._ambientDisplayCtx) return;

            try {
                this._ambientDisplayCtx.drawImage(
                    this.video,
                    0, 0,
                    this._ambientDisplay.width,
                    this._ambientDisplay.height
                );
            } catch (e) {
                return; // cross-origin or decode failure — silently skip
            }

            // Fade the glow in on the first successful draw
            if (!this._ambientDisplay.classList.contains('lyt_ambient_active')) {
                this._ambientDisplay.classList.add('lyt_ambient_active');
            }
        }

        async _saveAmbientLightToServer(enabled) {
            try {
                const response = await fetch('/user-settings');
                if (!response.ok) return;
                const settings = await response.json();
                settings.ambientLight = enabled;
                await fetch('/user-settings', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ settings })
                });
            } catch (e) {}
        }

        // ===== END AMBIENT LIGHT =====

        // ----- Endcards Settings -----
        loadEndcardsSettings() {
            // Load from localStorage
            const local = JSON.parse(localStorage.getItem('showEndcards') || '{}');
            this._endcardsEnabled = local.enabled !== undefined ? local.enabled : true;

            // Override with server settings if available
            fetch('/user-settings')
                .then(res => {
                    if (!res.ok) throw new Error('Not authenticated');
                    return res.json();
                })
                .then(settings => {
                    if (settings && settings.showEndcards !== undefined) {
                        this._endcardsEnabled = settings.showEndcards;
                        localStorage.setItem('showEndcards', JSON.stringify({ enabled: this._endcardsEnabled }));
                    }
                })
                .catch(() => {});
        }

        loadEndScreenGridSetting() {
            const local = JSON.parse(localStorage.getItem('showEndScreenGrid') || '{}');
            this._showEndScreenGrid = local.enabled !== undefined ? local.enabled : true;

            fetch('/user-settings')
                .then(res => {
                    if (!res.ok) throw new Error('Not authenticated');
                    return res.json();
                })
                .then(settings => {
                    if (settings && settings.showEndScreenGrid !== undefined) {
                        this._showEndScreenGrid = settings.showEndScreenGrid;
                        localStorage.setItem('showEndScreenGrid', JSON.stringify({ enabled: this._showEndScreenGrid }));
                    }
                })
                .catch(() => {});
        }

        // ----- Fetch endcards recommendations (two videos from same channel or random) -----
        async fetchEndcardsData(retries = 3) {
            if (this._endcardsFetched && this._endcardsData.length > 0) return;
            const currentPath = this.getCurrentVideoPath();
            const currentChannel = this.getCurrentChannel();
            if (!currentPath || !currentChannel) return;
        
            try {
                // Fetch up to 5 random videos from the same channel (excluding current)
                const response = await fetch(`/channel-random-videos/${encodeURIComponent(currentChannel)}?limit=5`);
                if (response.ok) {
                    let videos = await response.json();
                    // Filter out the current video
                    videos = videos.filter(v => v.path !== currentPath);
                    // Pick up to 2 random ones
                    if (videos.length > 0) {
                        // Shuffle and take first 2
                        const shuffled = videos.sort(() => 0.5 - Math.random());
                        this._endcardsData = shuffled.slice(0, 2);
                        this._endcardsFetched = true;
                        console.log('[LYT] Endcards fetched from channel:', this._endcardsData.length);
                        return;
                    }
                }
                // Fallback: if channel has <2 other videos, try generic recommendations
                console.log('[LYT] Not enough videos in channel, falling back to recommendations.');
                const fallbackRes = await fetch(`/sidebar-recommendations?video=${encodeURIComponent(currentPath)}&limit=2`);
                if (fallbackRes.ok) {
                    const videos = await fallbackRes.json();
                    if (videos && videos.length > 0) {
                        this._endcardsData = videos.slice(0, 2);
                        this._endcardsFetched = true;
                        return;
                    }
                }
                // If still empty, retry
                if (retries > 0) {
                    console.log(`[LYT] Endcards fetch empty, retrying (${retries} left)...`);
                    setTimeout(() => this.fetchEndcardsData(retries - 1), 1000);
                } else {
                    console.warn('[LYT] No endcards data after retries.');
                    this._endcardsFetched = true;
                }
            } catch (e) {
                console.warn('[LYT] Error fetching endcards:', e);
                if (retries > 0) {
                    setTimeout(() => this.fetchEndcardsData(retries - 1), 1000);
                } else {
                    this._endcardsFetched = true;
                }
            }
        }

        // ----- Endcards UI -----
        showEndcards() {
            if (!this._endcardsEnabled) {
                console.log('[LYT] Endcards disabled by setting.');
                return;
            }
            if (this._endcardsShown) {
                return;
            }
            if (this._endcardsData.length === 0) {
                console.log('[LYT] No endcards data available.');
                return;
            }
        
            // Build container if not exists
            if (!this.dom.endcardsContainer) {
                this.dom.endcardsContainer = document.createElement('div');
                this.dom.endcardsContainer.className = 'lyt_endcards_container';
                this.dom.endcardsContainer.innerHTML = `
                    <div class="lyt_endcard lyt_endcard_left">
                        <img class="lyt_endcard_thumb" src="" alt="">
                        <div class="lyt_endcard_title"></div>
                    </div>
                    <div class="lyt_endcard_center">
                        <img class="lyt_endcard_channel_pic" src="" alt="Channel">
                    </div>
                    <div class="lyt_endcard lyt_endcard_right">
                        <img class="lyt_endcard_thumb" src="" alt="">
                        <div class="lyt_endcard_title"></div>
                    </div>
                `;
                this.wrapper.appendChild(this.dom.endcardsContainer);
                // Bind click events
                const left = this.dom.endcardsContainer.querySelector('.lyt_endcard_left');
                const right = this.dom.endcardsContainer.querySelector('.lyt_endcard_right');
                const center = this.dom.endcardsContainer.querySelector('.lyt_endcard_center');
        
                left.addEventListener('click', () => {
                    if (this._endcardsData[0]) {
                        window.location.href = `video.html?src=${encodeURIComponent(this._endcardsData[0].path)}`;
                    }
                });
                right.addEventListener('click', () => {
                    if (this._endcardsData[1]) {
                        window.location.href = `video.html?src=${encodeURIComponent(this._endcardsData[1].path)}`;
                    }
                });
                center.addEventListener('click', () => {
                    const channel = this.getCurrentChannel();
                    if (channel) {
                        window.location.href = `channel.html?channel=${encodeURIComponent(channel)}`;
                    }
                });
            }
        
            // Populate data
            const thumbs = this.dom.endcardsContainer.querySelectorAll('.lyt_endcard_thumb');
            const titles = this.dom.endcardsContainer.querySelectorAll('.lyt_endcard_title');
            const channelPic = this.dom.endcardsContainer.querySelector('.lyt_endcard_channel_pic');
        
            if (thumbs.length >= 2) {
                thumbs[0].src = this.buildThumbnailUrl(this._endcardsData[0].path);
                thumbs[1].src = this.buildThumbnailUrl(this._endcardsData[1].path);
            }
            if (titles.length >= 2) {
                titles[0].textContent = this._endcardsData[0].displayName || '';
                titles[1].textContent = this._endcardsData[1].displayName || '';
            }
            // Channel pic: use the existing channel profile pic from options or fetch
            const layout = this.options.layoutControls || {};
            if (layout.channelProfilePic) {
                channelPic.src = layout.channelProfilePic;
            } else {
                const channel = this.getCurrentChannel();
                if (channel) {
                    channelPic.src = `/channelpic/${encodeURIComponent(channel)}.jpg`;
                }
            }
        
            this.dom.endcardsContainer.classList.add('lyt_endcards_show');
            this._endcardsShown = true;
            console.log('[LYT] Endcards shown.');
        }

        hideEndcards() {
            if (this.dom.endcardsContainer) {
                this.dom.endcardsContainer.classList.remove('lyt_endcards_show');
            }
            this._endcardsShown = false;
        }

        // ----- End Screen Grid (modified to respect setting) -----
        async showEndScreen() {
            if (!this._showEndScreenGrid) return;
            // Check if autoplay is enabled - if so, do not show grid (autoplay will handle)
            const autoplaySettings = JSON.parse(localStorage.getItem('autoplaySettings') || '{}');
            if (autoplaySettings.enabled) {
                // Autoplay is on, so we shouldn't show the grid
                return;
            }

            // Otherwise proceed
            const videos = await this.fetchEndScreenRecommendations();
            if (!videos || videos.length === 0) return;
        
            this._endScreenData = videos;
        
            let html = '';
            videos.forEach((video, index) => {
                const thumbUrl = this.buildThumbnailUrl(video.path);
                html += `
                    <div class="lyt_end_item" data-index="${index}">
                        <img src="${thumbUrl}" alt="" loading="lazy">
                        <div class="lyt_end_item_title">${video.displayName || ''}</div>
                    </div>
                `;
            });
        
            this.dom.endGrid.innerHTML = html;
            this.dom.endScreen.classList.add('lyt_end_show');
            // Black out the video behind the grid
            this.video.style.backgroundColor = '#000000';
        
            // Staggered animation
            const items = this.dom.endGrid.querySelectorAll('.lyt_end_item');
            const cols = 4;
            items.forEach((item, index) => {
                const row = Math.floor(index / cols);
                const col = index % cols;
                const delay = (row + col) * 0.08;
                item.style.animationDelay = `${delay}s`;
            });
        }

        hideEndScreen() {
            this.dom.endScreen.classList.remove('lyt_end_show');
            // Reset so the grid can be triggered again after a replay
            this._endScreenShown = false;
        }

        // ----- Override ended event to handle endcards and grid -----
        // We'll bind the event in bindEvents but we'll modify the listener.

        setupWrapper() {
            let wrapper = this.video.parentElement;
            if (!wrapper.classList.contains('fluid_video_wrapper')) {
                wrapper = document.createElement('div');
                wrapper.className = 'fluid_video_wrapper fluid_player_layout_default';
                this.video.parentNode.insertBefore(wrapper, this.video);
                wrapper.appendChild(this.video);
            }
            this.wrapper = wrapper;

            if (this.options.layoutControls && this.options.layoutControls.posterImage) {
                this.video.poster = this.options.layoutControls.posterImage;
            }
        }

        setupControls() {
            const layout = this.options.layoutControls || {};
            const primaryColor = layout.primaryColor || 'red';
            const posterImage = layout.posterImage || '';
        
            const posterStyle = posterImage ? "background-image: url('" + posterImage.replace(/'/g, "\'") + "');" : '';
        
            // Detect touch device
            const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
        
            // Only include center play button on touch devices
            const centerPlayButtonHtml = isTouchDevice ? `
                <!-- ===== CENTER PLAY/PAUSE BUTTON (touch devices only) ===== -->
                <div class="lyt_center_play_btn">
                    <div class="lyt_center_play_bg"></div>
                    <div class="lyt_center_play_icon">${SVG.play}</div>
                </div>
            ` : '';
        
            const controlsHtml = `
                <style>
                /* Hide center play button by default (non-touch devices) */
                .lyt_center_play_btn {
                    display: none;
                }

                /* Show only on touch devices when controls are visible */
                .touch-device .lyt_center_play_btn {
                    display: none; /* still hidden initially */
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%);
                    z-index: 11;
                    cursor: pointer;
                    opacity: 0;
                    transition: none;
                    pointer-events: none;
                }

                .touch-device .fluid_video_wrapper.lyt_active .lyt_center_play_btn {
                    display: block; /* show when active and on touch */
                    opacity: 1;
                    pointer-events: auto;
                }
                /* ===== BOTTOM DARKEN OVERLAY ===== */
                .lyt_bottom_darken {
                    position: absolute;
                    bottom: 0;
                    left: 0;
                    right: 0;
                    height: 8%;
                    background: linear-gradient(to top, rgba(0,0,0,0.4) 0%, transparent 100%);
                    pointer-events: none;
                    z-index: 3;
                    opacity: 0;
                    transition: opacity 0.3s ease;
                }

                .fluid_video_wrapper.lyt_active .lyt_bottom_darken {
                    opacity: 1;
                }
                    /* HD Badge */
                    .lyt_btn_settings {
                        position: relative;
                    }
                /* Center Play/Pause Button – visible only on touch devices when controls are showing */
                .touch-device .lyt_center_play_btn {
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%);
                    z-index: 11; /* above video, below controls */
                    cursor: pointer;
                    display: none;
                    opacity: 0;
                    transition: none;
                    pointer-events: none;
                }
                .touch-device .fluid_video_wrapper.lyt_active .lyt_center_play_btn {
                    display: block;
                    opacity: 1;
                    pointer-events: auto;
                }
                .touch-device .lyt_center_play_bg {
                    width: 64px;
                    height: 64px;
                    background: rgba(0, 0, 0, 0.5);
                    border-radius: 50%;
                    transition: transform 0.2s ease, background 0.2s ease;
                }
                .touch-device .lyt_center_play_btn:hover .lyt_center_play_bg {
                    transform: scale(1.05);
                    background: rgba(0, 0, 0, 0.7);
                }
                .touch-device .lyt_center_play_icon {
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%);
                    color: #fff;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                .touch-device .lyt_center_play_icon svg {
                    width: 32px;
                    height: 32px;
                    fill: #fff;
                    filter: drop-shadow(0 2px 4px rgba(0,0,0,0.5));
                }
                    .lyt_hd_badge {
                        position: absolute;
                        top: 9px;
                        right: 3px;
                        background-color: red;
                        color: white;
                        font-size: 8px;;
                        font-weight: bold;
                        font-family: 'Roboto', 'Arial', sans-serif;
                        padding: 0px 2px;
                        line-height: 1.4;
                        pointer-events: none;
                        z-index: 12;
                        display: none;
                    }
                    .lyt_hd_badge.lyt_visible {
                        display: block;
                    }
            
                    /* ===== SETTINGS BUTTON ROTATION ==== */       
                    .lyt_btn_settings svg {
                        transition: transform 0.2s cubic-bezier(0.4, 0, 0.2, 1);
                        transform-origin: center;
                    }

                    /* Classic gear has 8 teeth — rotate a full tooth (45°) so it lands cleanly */
                    .fluid_video_wrapper.lyt_style_classic .lyt_settings_menu.lyt_show ~ .lyt_btn_settings .lyt_icon_classic svg,
                    .fluid_video_wrapper.lyt_style_classic .lyt_btn_settings.lyt_open .lyt_icon_classic svg {
                        transform: rotate(45deg);
                    }

                    .lyt_settings_menu.lyt_show ~ .lyt_btn_settings svg,
                    .lyt_btn_settings.lyt_open svg {
                        transform: rotate(30deg);
                    }

                    /* ===== CHANNEL PROFILE PIC OVERLAY ===== */
                    .lyt_channel_profile_pic {
                        position: absolute;
                        bottom: 10px; 
                        right: 10px;
                        width: 45px;
                        height: 45px;
                        z-index: 9;
                        pointer-events: none;
                        object-fit: cover;
                        opacity: 0;
                        display: none;
                        
                        transition: 
                            bottom 0.3s ease, 
                            opacity 0.3s ease, 
                            transform 0.2s ease;
                    }

                    .lyt_channel_profile_pic.lyt_visible {
                        opacity: 1;
                        display: block;
                    }

                    .fluid_video_wrapper.lyt_active .lyt_channel_profile_pic.lyt_visible,
                    .lyt_controls_container.lyt_controls_visible ~ .lyt_channel_profile_pic.lyt_visible {
                        bottom: 65px;
                    }

                    .fluid_video_wrapper:not(.lyt_active) .lyt_channel_profile_pic.lyt_visible {
                        bottom: 10px;
                    }

                    /* ===== RECOMMENDATION POPUP ===== */
                    .lyt_recommendation_popup {
                        position: absolute;
                        top: 12px;
                        right: -400px;
                        background: rgba(255, 255, 255, 0.95);
                        color: #000;
                        padding: 7px 10px;
                        font-family: 'Roboto', 'Arial', sans-serif;
                        font-size: 13px;
                        display: flex;
                        align-items: center;
                        gap: 8px;
                        z-index: 25;
                        box-shadow: 0 2px 8px rgba(0,0,0,0.4);
                        transition: right 0.35s cubic-bezier(0.4, 0, 0.2, 1);
                        white-space: nowrap;
                        max-width: 340px;
                        pointer-events: auto;
                        cursor: default;
                    }

                    .lyt_recommendation_popup.lyt_rec_slide_in {
                        right: 12px;
                    }

                    .lyt_rec_text {
                        overflow: hidden;
                        text-overflow: ellipsis;
                        flex: 1;
                    }

                    .lyt_rec_prefix {
                        color: #888;
                        font-size: 11px;
                    }

                    .lyt_rec_title {
                        color: #000;
                        font-weight: 500;
                        cursor: pointer;
                    }

                    .lyt_rec_title:hover {
                        color: #065fd4;
                    }

                    .lyt_info_btn {
                        width: 20px;
                        height: 20px;
                        border-radius: 50%;
                        border: 1.5px solid #666;
                        background: transparent;
                        color: #666;
                        font-size: 12px;
                        font-style: italic;
                        font-family: 'Times New Roman', serif;
                        cursor: pointer;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        flex-shrink: 0;
                        transition: all 0.15s;
                        padding: 0;
                        line-height: 1;
                    }

                    .lyt_info_btn:hover {
                        border-color: #000;
                        color: #000;
                        background: rgba(0,0,0,0.05);
                    }

                    .lyt_recommendation_thumbnail {
                        position: absolute;
                        top: 44px;
                        right: 12px;
                        background: #1a1a1a;
                        border-radius: 4px;
                        overflow: hidden;
                        z-index: 26;
                        box-shadow: 0 4px 16px rgba(0,0,0,0.6);
                        width: 200px;
                        opacity: 0;
                        visibility: hidden;
                        transform: translateY(-8px) scale(0.97);
                        transition: opacity 0.2s ease, transform 0.2s ease, visibility 0.2s ease;
                        pointer-events: none;
                        cursor: default;
                    }

                    .lyt_recommendation_thumbnail.lyt_rec_thumb_show {
                        opacity: 1;
                        visibility: visible;
                        transform: translateY(0) scale(1);
                        pointer-events: auto;
                    }

                    .lyt_thumb_img {
                        width: 200px;
                        height: 112px;
                        object-fit: cover;
                        cursor: pointer;
                        display: block;
                    }

                    .lyt_thumb_close {
                        position: absolute;
                        top: 4px;
                        right: 4px;
                        width: 20px;
                        height: 20px;
                        background: rgba(0,0,0,0.7);
                        color: #fff;
                        border: none;
                        border-radius: 50%;
                        font-size: 13px;
                        cursor: pointer;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        transition: background 0.15s;
                        line-height: 1;
                        padding: 0;
                    }

                    .lyt_thumb_close:hover {
                        background: rgba(200,0,0,0.8);
                    }

                    .lyt_thumb_title {
                        padding: 8px;
                        color: #fff;
                        font-size: 11px;
                        font-family: 'Roboto', 'Arial', sans-serif;
                        cursor: pointer;
                        line-height: 1.3;
                        white-space: nowrap;
                        overflow: hidden;
                        text-overflow: ellipsis;
                    }

                    .lyt_thumb_title:hover {
                        color: #3ea6ff;
                    }

                    /* ===== RECOMMENDATION HISTORY ===== */
                    .lyt_rec_history_btn {
                        position: absolute;
                        top: 12px;
                        right: 12px;
                        width: 23px;
                        height: 23px;
                        border-radius: 50%;
                        border: 1.5px solid rgba(255, 255, 255, 0.8);
                        background: rgba(0, 0, 0, 0.55);
                        color: #fff;
                        font-size: 13px;
                        font-style: italic;
                        font-family: 'Times New Roman', serif;
                        cursor: pointer;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        line-height: 1;
                        padding: 0;
                        z-index: 24;
                        opacity: 0;
                        visibility: hidden;
                        pointer-events: none;
                        transition: opacity 0.2s ease, visibility 0.2s ease, background 0.15s, transform 0.15s;
                    }

                    .lyt_rec_history_btn:hover {
                        background: rgba(0, 0, 0, 0.8);
                        transform: scale(1.08);
                    }

                    /* Only visible once at least one popup has collapsed AND the player UI is shown */
                    .fluid_video_wrapper.lyt_active .lyt_rec_history_btn.lyt_has_history {
                        opacity: 1;
                        visibility: visible;
                        pointer-events: auto;
                    }

                    .lyt_rec_history_panel {
                        position: absolute;
                        top: 43px;
                        right: 12px;
                        display: flex;
                        flex-direction: column;
                        gap: 8px;
                        align-items: stretch;
                        width: 340px;
                        max-width: calc(100% - 24px);
                        max-height: calc(100% - 60px);
                        overflow-x: hidden;
                        overflow-y: auto;
                        padding: 2px;
                        z-index: 24;
                        opacity: 0;
                        visibility: hidden;
                        transform: translateY(-8px);
                        pointer-events: none;
                        transition: opacity 0.2s ease, transform 0.2s ease, visibility 0.2s ease;
                    }

                    .lyt_rec_history_panel.lyt_rec_history_show {
                        opacity: 1;
                        visibility: visible;
                        transform: translateY(0);
                        pointer-events: auto;
                    }

                    /* Panel hides together with the rest of the player UI */
                    .fluid_video_wrapper:not(.lyt_active) .lyt_rec_history_panel {
                        opacity: 0;
                        visibility: hidden;
                        pointer-events: none;
                    }

                    .lyt_rec_history_item {
                        display: flex;
                        align-items: center;
                        gap: 8px;
                        background: rgba(255, 255, 255, 0.95);
                        color: #000;
                        padding: 6px 10px 6px 6px;
                        font-family: 'Roboto', 'Arial', sans-serif;
                        font-size: 12px;
                        box-shadow: 0 2px 8px rgba(0,0,0,0.4);
                        border-radius: 2px;
                        cursor: pointer;
                        width: 100%;
                        box-sizing: border-box;
                    }

                    .lyt_rec_history_item:hover {
                        background: #ffffff;
                    }

                    .lyt_rec_history_item img {
                        width: 64px;
                        height: 36px;
                        object-fit: cover;
                        flex-shrink: 0;
                        border-radius: 2px;
                        display: block;
                    }

                    .lyt_rec_history_item_text {
                        overflow: hidden;
                        text-overflow: ellipsis;
                        white-space: nowrap;
                        flex: 1;
                        min-width: 0;
                    }

                    .lyt_rec_history_item_text .lyt_rec_prefix {
                        color: #888;
                        font-size: 10px;
                    }

                    .lyt_rec_history_item_text .lyt_rec_title {
                        color: #000;
                        font-weight: 500;
                    }

                    .lyt_rec_history_item:hover .lyt_rec_title {
                        color: #065fd4;
                    }
                    
                    /* ===== END SCREEN GRID ===== */
                    .lyt_end_screen {
                        position: absolute;
                        top: 0; left: 0; right: 0; bottom: 0;
                        /* Fully opaque so the frozen last video frame cannot bleed through */
                        background: #000000;
                        z-index: 15;
                        display: none;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        padding: 20px;
                        box-sizing: border-box;
                        opacity: 0;
                        transition: opacity 0.4s ease;
                    }
                    .lyt_end_screen.lyt_end_show {
                        display: flex;
                        opacity: 1;
                    }
                    .lyt_end_grid {
                        display: grid;
                        grid-template-columns: repeat(4, 1fr);
                        gap: 8px;
                        width: 100%;
                        max-width: 900px;
                        max-height: 100%;
                    }
                    .lyt_end_item {
                        position: relative;
                        overflow: hidden;
                        border-radius: 4px;
                        cursor: pointer;
                        background: #111;
                        aspect-ratio: 16 / 9;
                        opacity: 0;
                        transform: scale(0.8);
                        animation: lyt-end-pop 0.4s ease forwards;
                    }
                    .lyt_end_item img {
                        width: 100%;
                        height: 100%;
                        object-fit: cover;
                        display: block;
                    }
                    .lyt_end_item_title {
                        position: absolute;
                        bottom: 0;
                        left: 0;
                        right: 0;
                        background: linear-gradient(transparent, rgba(0,0,0,0.85));
                        color: #fff;
                        font-size: 11px;
                        font-family: 'Roboto', 'Arial', sans-serif;
                        padding: 12px 6px 4px 6px;
                        line-height: 1.2;
                        white-space: nowrap;
                        overflow: hidden;
                        text-overflow: ellipsis;
                    }
                    @keyframes lyt-end-pop {
                        0% { opacity: 0; transform: scale(0.8); }
                        100% { opacity: 1; transform: scale(1); }
                    }
                    .lyt_end_close {
                        position: absolute;
                        top: 12px;
                        right: 12px;
                        background: rgba(0,0,0,0.6);
                        border: 1px solid rgba(255,255,255,0.3);
                        color: #fff;
                        padding: 6px 16px;
                        font-size: 13px;
                        font-family: 'Roboto', 'Arial', sans-serif;
                        font-weight: 500;
                        border-radius: 3px;
                        cursor: pointer;
                        z-index: 2;
                        transition: background 0.15s;
                    }
                    .lyt_end_close:hover {
                        background: rgba(255,255,255,0.15);
                    }
                    /* Close button fades in after the grid items */
                    .lyt_end_screen.lyt_end_show .lyt_end_close {
                        opacity: 0;
                        animation: lyt-end-fade 0.4s ease 0.5s both;
                    }
                    @keyframes lyt-end-fade {
                        from { opacity: 0; }
                        to { opacity: 1; }
                    }

                    /* ===== ENDCARDS ===== */
                    .lyt_endcards_container {
                        position: absolute;
                        top: 0;
                        left: 0;
                        right: 0;
                        bottom: 0;
                        display: none;
                        justify-content: space-between;
                        align-items: center;
                        padding: 8%;
                        z-index: 14;
                        pointer-events: none;
                        opacity: 0;
                        transition: opacity 0.3s ease;
                    }
                    .lyt_endcards_container.lyt_endcards_show {
                        display: flex;
                        opacity: 1;
                    }
                    .lyt_endcard {
                        width: 32%;
                        aspect-ratio: 16 / 9;
                        cursor: pointer;
                        position: relative;
                        border-radius: 4px;
                        overflow: hidden;
                        background: #111;
                        box-shadow: 0 4px 12px rgba(0,0,0,0.6);
                        pointer-events: auto;
                        transition: none;
                    }
                    /* Apply rounded corners if setting is enabled */
                    .fluid_video_wrapper.rounded-corners .lyt_endcard {
                        border-radius: 10px;
                    }
                    .lyt_endcard img {
                        width: 100%;
                        height: 100%;
                        object-fit: cover;
                        display: block;
                    }
                    .lyt_endcard_title {
                        position: absolute;
                        top: 0;
                        left: 0;
                        right: 0;
                        background: linear-gradient(rgba(0,0,0,0.7) 0%, transparent 100%);
                        color: #fff;
                        font-size: 14px;
                        font-family: 'Roboto', 'Arial', sans-serif;
                        padding: 8px 10px 20px 10px;
                        text-align: left;
                        white-space: nowrap;
                        overflow: hidden;
                        text-overflow: ellipsis;
                        line-height: 1.3;
                        text-shadow: none;
                    }

                    .lyt_endcard_center {
                        width: 100px;
                        height: 100px;
                        border-radius: 50%;
                        border: 3px solid rgba(255,255,255,0.8);
                        overflow: hidden;
                        cursor: pointer;
                        pointer-events: auto;
                        box-shadow: 0 2px 8px rgba(0,0,0,0.5);
                        transition: none;
                        flex-shrink: 0;
                        background: #333;
                    }
                    .lyt_endcard_center img {
                        width: 100%;
                        height: 100%;
                        object-fit: cover;
                        display: block;
                    }
                    .lyt_endcards_container .lyt_endcard,
                    .lyt_endcards_container .lyt_endcard_center {
                        pointer-events: auto;
                    }

                    /* ===== LYT PLAYER CONTROLS ===== */
                    .fluid_video_wrapper {
                        position: relative !important;
                        overflow: hidden;
                        background: #000;
                        
                        /* UI Scale Variables */
                        --lyt-ui-scale: 1;
                        --lyt-btn-size: 24px;
                        --lyt-btn-play-size: 26px;
                        --lyt-controls-row-height: 36px;
                        --lyt-time-font-size: 13px;
                        --lyt-popup-font-size: 13px;
                        --lyt-popup-min-width: 90px;
                        --lyt-subtitle-font-size: 16px;
                        --lyt-title-font-size: 16px;
                    }
                    .fluid_video_wrapper video {
                        display: block;
                        width: 100%;
                        max-height: 70vh;
                        object-fit: contain;
                        /* Prevents browser double-tap zoom */
                        touch-action: manipulation;
                    }
                    
                    /* Poster / Thumbnail Overlay */
                    .lyt_poster_overlay {
                        position: absolute;
                        top: 0; left: 0; right: 0; bottom: 0;
                        background-size: cover;
                        background-position: center;
                        background-repeat: no-repeat;
                        z-index: 1;
                        cursor: pointer;
                        transition: opacity 0.2s ease;
                        background-color: #000;
                    }

                    .fluid_video_wrapper video[poster] {
                        object-fit: fill;
                    }

                    .video-stage .logo-overlay {
                        position: absolute;
                        z-index: 6;
                        pointer-events: none;
                    }

                    .lyt_poster_overlay.lyt_hidden {
                        opacity: 0;
                        pointer-events: none;
                    }
                    
                    /* Title Display (Top Left) */
                    .lyt_title_display {
                        position: absolute;
                        top: 12px;
                        left: 12px;
                        color: #fff;
                        font-size: calc(var(--lyt-title-font-size) * var(--lyt-ui-scale));
                        font-family: 'Roboto', 'Arial', sans-serif;
                        font-weight: 500;
                        text-shadow: 0 1px 2px rgba(0,0,0,0.8), 0 0 8px rgba(0,0,0,0.6);
                        pointer-events: none;
                        opacity: 0;
                        transition: opacity 0.3s ease;
                        z-index: 15;
                        max-width: calc(100% - 120px);
                        white-space: nowrap;
                        overflow: hidden;
                        text-overflow: ellipsis;
                        line-height: 1.2;
                    }
                    
                    .lyt_controls_container {
                        position: absolute;
                        bottom: 0;
                        left: 0;
                        right: 0;
                        background: transparent;
                        padding: 22px 12px 4px 12px;
                        opacity: 0;
                        transition: opacity 0.3s ease;
                        z-index: 10;
                        user-select: none;
                        pointer-events: none;
                    }
                    
                    .fluid_video_wrapper.lyt_active .lyt_title_display {
                        opacity: 1;
                    }
                    
                    .lyt_controls_container.lyt_controls_visible {
                        opacity: 1;
                        pointer-events: auto;
                    }
                    
                    .fluid_video_wrapper:not(.lyt_active) {
                        cursor: none;
                    }
                    
                    /* Progress Bar */
                    .lyt_progress_container {
                        width: 100%;
                        height: calc(4px * var(--lyt-ui-scale));
                        background: rgba(255,255,255,0.2);
                        cursor: pointer;
                        position: relative;

                        transition: height 0.15s ease;
                    }
                    .lyt_progress_container:hover {
                        height: calc(5px * var(--lyt-ui-scale));
                    }
                    .lyt_progress_container:hover .lyt_progress_dot {
                        opacity: 1;
                        transform: translateY(-50%) scale(1);
                    }
                    .lyt_chapter_marker {
                        position: absolute;
                        top: 0;
                        bottom: 0;
                        width: 2px;
                        background: rgba(0, 0, 0, 0.5);
                        pointer-events: none;
                        z-index: 1;
                    }
                    .lyt_progress_buffered {
                        position: absolute;
                        top: 0; left: 0;
                        height: 100%;
                        background: rgba(255,255,255,0.4);
                        pointer-events: none;
                        width: 0%;
                    }
                    .lyt_progress_played {
                        position: absolute;
                        top: 0; left: 0;
                        height: 100%;
                        background: ${primaryColor};
                        pointer-events: none;
                        width: 0%;
                        display: flex;
                        align-items: center;
                        justify-content: flex-end;
                    }
                    .lyt_progress_dot {
                        width: calc(12px * var(--lyt-ui-scale));
                        height: calc(12px * var(--lyt-ui-scale));
                        background: ${primaryColor};
                        border-radius: 50%;
                        position: absolute;
                        right: calc(-5.5px * var(--lyt-ui-scale));
                        top: 50%;
                        opacity: 0;
                        transform: translateY(-50%) scale(0.8); /* Start slightly smaller */
                        transition: opacity 0.15s ease, transform 0.15s ease; /* Smooth fade & grow */
                        pointer-events: none;
                        box-shadow: 0 0 4px rgba(0,0,0,0.5);
                        z-index: 2;
                    }
                    
                    /* Bottom controls row */
                    .lyt_controls_row {
                        display: flex;
                        align-items: center;
                        justify-content: space-between;
                        height: calc(var(--lyt-controls-row-height) * var(--lyt-ui-scale));
                    }
                    .lyt_controls_left {
                        display: flex;
                        align-items: center;
                        gap: 4px;
                    }
                    .lyt_controls_right {
                        display: flex;
                        align-items: center;
                        gap: 2px;
                    }
                    
                    /* Control buttons */
                    .lyt_btn {
                        background: none;
                        border: none;
                        color: #fff;
                        cursor: pointer;
                        padding: 6px;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        border-radius: 3px;
                        transition: background 0.15s;
                        outline: none;
                        position: relative;
                        line-height: 0;
                    }
                    .lyt_btn:hover {
                        background: rgba(255,255,255,0.1);
                    }
                    .lyt_btn svg {
                        width: calc(var(--lyt-btn-size) * var(--lyt-ui-scale));
                        height: calc(var(--lyt-btn-size) * var(--lyt-ui-scale));
                        display: block;
                        pointer-events: none;
                    }
                    .lyt_btn_play svg {
                        width: calc(var(--lyt-btn-play-size) * var(--lyt-ui-scale));
                        height: calc(var(--lyt-btn-play-size) * var(--lyt-ui-scale));
                    }
                    
                    /* Brand logo in bottom-right controls row */
                    .lyt_brand_logo {
                        height: calc(17px * var(--lyt-ui-scale));
                        width: auto;
                        display: block;
                        margin: 0 6px;
                        opacity: 1;
                        pointer-events: none;
                        user-select: none;
                    }

                    /* Volume group */
                    .lyt_volume_group {
                        display: flex;
                        align-items: center;
                        gap: 0;
                    }
                    .lyt_volume_slider_wrap {
                        width: 0;
                        overflow: hidden;
                        transition: width 0.2s ease, opacity 0.2s ease;
                        opacity: 0;
                        display: flex;
                        align-items: center;
                        height: calc(24px * var(--lyt-ui-scale)); 
                    }
                    .lyt_volume_group:hover .lyt_volume_slider_wrap,
                    .lyt_volume_slider_wrap.lyt_slider_visible {
                        width: calc(70px * var(--lyt-ui-scale));
                        opacity: 1;
                    }
                    
                    .lyt_volume_bar {
                        width: calc(60px * var(--lyt-ui-scale));
                        height: calc(4px * var(--lyt-ui-scale));
                        background: rgba(255,255,255,0.3);
                        cursor: pointer;
                        position: relative;
                        margin: 0 6px 0 4px;
                        overflow: visible; 
                    }
                    .lyt_volume_fill {
                        position: absolute;
                        top: 0; left: 0;
                        height: 100%;
                        background: #fff;
                        pointer-events: none;
                        width: 100%;
                        display: flex;
                        align-items: center;
                        justify-content: flex-end;
                        overflow: visible; 
                    }
                    .lyt_volume_bar::before {
                        content: '';
                        position: absolute;
                        top:    calc(-10px * var(--lyt-ui-scale));
                        left: 0;
                        right: 0;
                        bottom: calc(-10px * var(--lyt-ui-scale));
                        cursor: pointer;
                    }
                    .lyt_volume_dot {
                        width:  calc(12px * var(--lyt-ui-scale));
                        height: calc(12px * var(--lyt-ui-scale));
                        background: #fff;
                        border-radius: 50%;
                        position: absolute;
                        right: calc(-6px * var(--lyt-ui-scale));
                        top: 50%;
                        transform: translateY(-50%);
                        box-shadow: 0 0 4px rgba(0,0,0,0.5);
                        z-index: 2;
                        pointer-events: none;
                    }
                    
                    /* Time display */
                    .lyt_time {
                        color: #fff;
                        font-size: calc(var(--lyt-time-font-size) * var(--lyt-ui-scale));
                        font-family: 'Roboto', 'Arial', sans-serif;
                        white-space: nowrap;
                        user-select: none;
                        padding: 0 8px 0 4px;
                        letter-spacing: 0.3px;
                        cursor: default;
                    }
                    
                    /* Chapter title display - updated to be clickable */
                    .lyt_chapter_title {
                        color: rgba(255, 255, 255, 0.9);
                        font-size: calc(var(--lyt-time-font-size) * var(--lyt-ui-scale));
                        font-family: 'Roboto', 'Arial', sans-serif;
                        white-space: nowrap;
                        user-select: none;
                        padding: 0 4px 0 0;
                        letter-spacing: 0.3px;
                        cursor: default;
                        overflow: hidden;
                        text-overflow: ellipsis;
                        min-width: 0;
                        flex: 0 1 auto;
                        transition: color 0.15s ease;
                    }
                    .lyt_chapter_title:not(:empty)::before {
                        content: '•';
                        margin-right: 6px;
                        opacity: 0.5;
                    }

                    
                    /* Popup menus */
                    .lyt_popup_menu {
                        position: absolute;
                        bottom: calc(54px * var(--lyt-ui-scale));
                        right: 60px;
                        background: rgba(28,28,28,0.97);
                        padding: 0;
                        min-width: calc(var(--lyt-popup-min-width) * var(--lyt-ui-scale));
                        display: none;
                        z-index: 20;
                        box-sizing: border-box;
                    }
                    
                    .lyt_popup_menu.lyt_show {
                        display: flex;
                        flex-direction: column;
                    }
                    
                    /* ===== SETTINGS MENU SPECIFIC ===== */
                    .lyt_settings_menu {
                        min-width: 290px;
                        width: max-content;
                    }
                    
                    .lyt_settings_menu > .lyt_menu_content > .lyt_menu_option {
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        padding: 10px 16px;
                        box-sizing: border-box;
                        width: 100%;
                    }
                    
                    .lyt_settings_menu > .lyt_menu_content > .lyt_menu_option.lyt_active::before {
                        content: none !important;
                    }
                    
                    /* Grey text for selected option value */
                    .lyt_menu_value {
                        color: #aaa;
                        font-size: calc(12px * var(--lyt-ui-scale));
                        margin-left: 12px;
                        font-family: 'Roboto', 'Arial', sans-serif;
                        white-space: nowrap;
                    }
                    
                    /* Custom Toggle Switch */
                    .lyt_toggle_switch {
                        width: 30px;
                        height: 16px;
                        background: rgba(255, 255, 255, 0.2);
                        border-radius: 10px;
                        position: relative;
                        transition: background 0.2s;
                        flex-shrink: 0;
                        margin-left: 12px;
                    }
                    .lyt_toggle_switch::after {
                        content: '';
                        position: absolute;
                        width: 12px;
                        height: 12px;
                        background: #fff;
                        border-radius: 50%;
                        top: 2px;
                        left: 2px;
                        transition: left 0.2s;
                    }
                    .lyt_toggle_switch.lyt_on {
                        background: #3ea6ff; /* Blue active color */
                    }
                    .lyt_toggle_switch.lyt_on::after {
                        left: 16px;
                    }

                    /* Main menu content and submenu content wrappers */
                    .lyt_menu_content {
                        padding: 4px 0;
                    }
                    
                    /* ===== EQUALIZER MENU STYLES ===== */
                    .lyt_equalizer_menu {
                        min-width: 220px;
                    }
                    .lyt_equalizer_menu .lyt_eq_band {
                        display: flex;
                        align-items: center;
                        gap: 8px;
                        padding: 4px 12px;
                    }
                    .lyt_equalizer_menu .lyt_eq_band label {
                        flex: 0 0 90px;
                        font-size: calc(12px * var(--lyt-ui-scale));
                        color: #ddd;
                    }
                    .lyt_equalizer_menu .lyt_eq_band input[type="range"] {
                        flex: 1;
                        height: 4px;
                        -webkit-appearance: none;
                        appearance: none;
                        background: rgba(255,255,255,0.2);
                        border-radius: 2px;
                        outline: none;
                        transition: background 0.2s;
                    }
                    /* Slider track (WebKit) */
                    .lyt_equalizer_menu .lyt_eq_band input[type="range"]::-webkit-slider-runnable-track {
                        height: 4px;
                        background: rgba(255,255,255,0.2);
                        border-radius: 2px;
                    }
                    .lyt_equalizer_menu .lyt_eq_band input[type="range"]::-webkit-slider-thumb {
                        -webkit-appearance: none;
                        appearance: none;
                        width: 14px;
                        height: 14px;
                        background: red;
                        border-radius: 50%;
                        margin-top: -5px;
                        box-shadow: 0 0 8px rgba(255,0,0,0.4);
                        cursor: pointer;
                        transition: transform 0.15s;
                    }
                    .lyt_equalizer_menu .lyt_eq_band input[type="range"]::-webkit-slider-thumb:hover {
                        transform: scale(1.15);
                    }
                    /* Slider track (Firefox) */
                    .lyt_equalizer_menu .lyt_eq_band input[type="range"]::-moz-range-track {
                        height: 4px;
                        background: rgba(255,255,255,0.2);
                        border-radius: 2px;
                        border: none;
                    }
                    .lyt_equalizer_menu .lyt_eq_band input[type="range"]::-moz-range-thumb {
                        width: 14px;
                        height: 14px;
                        background: red;
                        border: none;
                        border-radius: 50%;
                        box-shadow: 0 0 8px rgba(255,0,0,0.4);
                        cursor: pointer;
                    }
                    .lyt_equalizer_menu .lyt_eq_value {
                        flex: 0 0 100px;
                        width: 100px;
                        min-width: 100px;
                        text-align: right;
                        font-family: 'Courier New', monospace;
                        font-size: calc(12px * var(--lyt-ui-scale));
                        color: #eee;

                        white-space: nowrap;
                    }
                    .lyt_equalizer_menu .lyt_eq_compression {
                        justify-content: space-between;
                    }
                    .lyt_equalizer_menu .lyt_eq_compression input[type="checkbox"] {
                        accent-color: red;
                        width: 18px;
                        height: 18px;
                        cursor: pointer;
                    }
                    .lyt_eq_reset {
                        text-align: center;
                        padding: 8px 0;
                    }
                    .lyt_eq_reset_btn {
                        background: rgba(255,255,255,0.1);
                        border: 1px solid rgba(255,255,255,0.2);
                        color: #eee;
                        padding: 4px 16px;
                        border-radius: 3px;
                        cursor: pointer;
                        font-size: calc(12px * var(--lyt-ui-scale));
                        transition: background 0.15s;
                    }
                    .lyt_eq_reset_btn:hover {
                        background: rgba(255,255,255,0.2);
                    }
                    /* Disabled state (non-ASMR) */
                    .lyt_opt_equalizer.lyt_disabled {
                        opacity: 0.5;
                        pointer-events: none;
                    }
                    .lyt_eq_disabled_msg {
                        color: #888;
                        padding: 10px 16px;
                        font-size: 13px;
                        text-align: center;
                    }

                    .lyt_menu_option {
                        display: block;
                        width: 100%;
                        background: none;
                        border: none;
                        color: #eee;
                        font-size: calc(var(--lyt-popup-font-size) * var(--lyt-ui-scale));
                        padding: 6px 16px;
                        cursor: pointer;
                        text-align: left;
                        font-family: 'Roboto', 'Arial', sans-serif;
                        transition: background 0.1s;
                        white-space: nowrap;
                    }
                    .lyt_menu_option:hover {
                        background: rgba(255,255,255,0.1);
                        color: #fff;
                    }
                    .lyt_menu_option.lyt_active {
                        color: ${primaryColor};
                    }
                    .lyt_menu_option.lyt_active::before {
                        content: '\\2713  ';
                    }

                    /* Submenu specific styles */
                    .lyt_popup_submenu {
                        display: none;
                        background: rgba(28,28,28,0.97);
                        padding: 0;
                        min-width: calc(120px * var(--lyt-ui-scale));
                        z-index: 30;
                        flex: 1 1 auto;
                    }
                    .lyt_popup_submenu.lyt_show {
                        display: flex;
                        flex-direction: column;
                    }
                    
                    .lyt_submenu_back {
                        display: flex;
                        align-items: center;
                        width: 100%;
                        background: none;
                        border: none;
                        border-bottom: 1px solid rgba(255,255,255,0.15);
                        color: #eee;
                        font-size: calc(var(--lyt-popup-font-size) * var(--lyt-ui-scale));
                        padding: 8px 12px;
                        cursor: pointer;
                        text-align: left;
                        font-family: 'Roboto', 'Arial', sans-serif;
                        transition: background 0.1s;
                        white-space: nowrap;
                        gap: 8px;
                        box-sizing: border-box;
                    }
                    .lyt_submenu_back:hover {
                        background: rgba(255,255,255,0.1);
                        color: #fff;
                    }
                    .lyt_submenu_back svg {
                        width: 16px;
                        height: 16px;
                        flex-shrink: 0;
                        pointer-events: none;
                    }

                    /* Seek Animation (Rewind/Forward) */
                    .lyt_seek_anim {
                        position: absolute;
                        top: 0;
                        width: 50%;
                        height: 100%;
                        display: flex;
                        align-items: center;
                        pointer-events: none;
                        z-index: 20;
                        opacity: 0;
                    }
                    .lyt_seek_left { left: 0; justify-content: flex-start; padding-left: 11%; }
                    .lyt_seek_right { right: 0; justify-content: flex-end; padding-right: 11%; }
                    .lyt_seek_anim.lyt_seek_show {
                        animation: lyt-seek-fade 0.6s ease-out forwards;
                    }
                    .lyt_seek_icon {
                        position: relative;
                        z-index: 2;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        width: 52px;
                        height: 52px;
                        background: rgba(0, 0, 0, 0.45);
                        border-radius: 50%;
                    }
                    .lyt_seek_icon svg {
                        width: 32px;
                        height: 32px;
                        color: #fff;
                        filter: drop-shadow(0 1px 4px rgba(0,0,0,0.5));
                    }
                    .lyt_seek_ripple {
                        position: absolute;
                        width: 52px;
                        height: 52px;
                        border-radius: 50%;
                        background: rgba(255, 255, 255, 0.15);
                        z-index: 1;
                    }
                    .lyt_seek_left .lyt_seek_ripple { left: 18%; }
                    .lyt_seek_right .lyt_seek_ripple { right: 18%; }
                    .lyt_seek_anim.lyt_seek_show .lyt_seek_ripple_1 {
                        animation: lyt-ripple-out 0.55s ease-out forwards;
                    }
                    .lyt_seek_anim.lyt_seek_show .lyt_seek_ripple_2 {
                        animation: lyt-ripple-out 0.55s 0.08s ease-out forwards;
                    }
                    @keyframes lyt-seek-fade {
                        0%   { opacity: 0; }
                        12%  { opacity: 1; }
                        65%  { opacity: 1; }
                        100% { opacity: 0; }
                    }
                    @keyframes lyt-ripple-out {
                        0%   { transform: scale(1); opacity: 0.5; }
                        100% { transform: scale(2.4); opacity: 0; }
                    }

                    /* Context Menu */
                    .lyt_context_menu {
                        position: absolute;
                        background: rgba(50, 50, 50, 0.8);
                        border-radius: 4px;
                        padding: 4px 0;
                        min-width: 200px;
                        z-index: 30;
                        display: none;
                        box-shadow: 0 4px 16px rgba(0,0,0,0.6);
                        font-family: 'Roboto', 'Arial', sans-serif;
                    }
                    .lyt_context_menu.lyt_show {
                        display: block;
                    }
                    .lyt_ctx_item {
                        display: block;
                        width: 100%;
                        background: none;
                        border: none;
                        color: #eee;
                        font-size: 13px;
                        padding: 8px 16px;
                        cursor: pointer;
                        text-align: left;
                        font-family: inherit;
                        transition: background 0.1s;
                        white-space: nowrap;
                    }
                    .lyt_ctx_item:hover {
                        background: rgba(255,255,255,0.1);
                        color: #fff;
                    }
                    .lyt_ctx_item.lyt_ctx_version {
                        color: #999;
                        font-size: 11px;
                        cursor: default;
                        margin-top: 4px;
                        border-top: 1px solid rgba(255,255,255,0.1);
                        padding-top: 8px;
                    }
                    .lyt_ctx_item.lyt_ctx_version:hover {
                        background: none;
                        color: #999;
                    }

                    /* Subtitles display */
                    .lyt_subtitles_display {
                        position: absolute;
                        left: 50%;
                        bottom: 70px;
                        transform: translateX(-50%);
                        text-align: center;
                        pointer-events: none;
                        z-index: 8;
                        width: 80%;
                        max-width: 700px;
                    }
                    .lyt_sub_text {
                        display: inline-block;
                        background: rgba(0,0,0,0.75);
                        color: #fff;
                        font-size: calc(var(--lyt-subtitle-font-size) * var(--lyt-ui-scale));
                        font-family: 'Roboto', 'Arial', sans-serif;
                        padding: 3px 10px;
                        border-radius: 3px;
                        line-height: 1.5;
                        white-space: pre-wrap;
                        word-wrap: break-word;
                    }
                    
                    /* Timeline preview (scrubbing thumbnails) */
                    .lyt_timeline_preview {
                        display: none;
                        position: absolute;
                        bottom: 22px;
                        pointer-events: none;
                        z-index: 15;
                        width: 160px;
                        height: 90px;
                        background-color: #000;
                        background-repeat: no-repeat;
                        background-position: center;
                        background-size: cover;
                        border-radius: 3px;
                        border: 1px solid rgba(255,255,255,0.2);
                        overflow: hidden;
                        box-shadow: 0 2px 8px rgba(0,0,0,0.6);
                    }
                    .lyt_preview_time {
                        position: absolute;
                        bottom: 0;
                        left: 50%;
                        transform: translateX(-50%);
                        background: rgba(0,0,0,0.8);
                        color: #fff;
                        font-size: 11px;
                        font-family: 'Roboto', 'Arial', sans-serif;
                        text-align: center;
                        padding: 2px 6px;
                        letter-spacing: 0.3px;
                        border-radius: 2px 2px 0 0;
                        white-space: nowrap;
                    }

                    /* Loading spinner */
                    .vast_video_loading {
                        position: absolute;
                        top: 0; left: 0; right: 0; bottom: 0;
                        display: none;
                        align-items: center;
                        justify-content: center;
                        z-index: 5;
                        background: rgba(0,0,0,0.2);
                        pointer-events: none;
                    }
                    .lyt-spinner {
                        display: inline-block;
                        width: 64px;
                        height: 64px;
                    }
                    .lyt-spinner svg {
                        animation: lyt-rotate 2s linear infinite;
                        width: 100%;
                        height: 100%;
                    }
                    .lyt-spinner circle {
                        stroke: #fff;
                        stroke-width: 4;
                        stroke-linecap: round;
                        fill: none;
                        stroke-dasharray: 80, 200;
                        stroke-dashoffset: 0;
                        animation: lyt-dash 1.5s ease-in-out infinite;
                    }
                    @keyframes lyt-rotate {
                        100% { transform: rotate(360deg); }
                    }
                    @keyframes lyt-dash {
                        0% { stroke-dasharray: 1, 200; stroke-dashoffset: 0; }
                        50% { stroke-dasharray: 90, 200; stroke-dashoffset: -35px; }
                        100% { stroke-dasharray: 90, 200; stroke-dashoffset: -125px; }
                    }
                    
                    /* Fullscreen pseudo fallback */
                    .fluid_video_wrapper.pseudo_fullscreen {
                        position: fixed !important;
                        top: 0 !important;
                        left: 0 !important;
                        width: 100vw !important;
                        height: 100vh !important;
                        z-index: 9999 !important;
                        background: #000;
                    }

                    /* Stats for Nerds Overlay */
                    .lyt_stats_overlay {
                        position: absolute;
                        top: 10px;
                        right: 10px;
                        background: rgba(0, 0, 0, 0.85);
                        color: #fff;
                        padding: 12px;
                        border-radius: 4px;
                        font-family: 'Courier New', Courier, monospace;
                        font-size: 12px;
                        z-index: 99;
                        pointer-events: none;
                        line-height: 1.6;
                        width: 280px;
                        user-select: text;
                        box-shadow: 0 4px 10px rgba(0,0,0,0.5);
                    }
                    .lyt_stats_overlay div { 
                        white-space: nowrap; 
                        overflow: hidden; 
                        text-overflow: ellipsis; 
                        border-bottom: 1px solid rgba(255,255,255,0.1);
                    }
                    .lyt_stats_overlay div:last-child { border-bottom: none; }
                    .lyt_stat_label { color: #aaa; }
                    .lyt_stat_value { color: #fff; float: right; }

                    /* Toast Notification */
                    .lyt_copy_toast {
                        position: absolute;
                        top: 50%;
                        left: 50%;
                        transform: translate(-50%, -50%);
                        background: rgba(255, 255, 255, 0.9);
                        color: #000;
                        padding: 8px 16px;
                        border-radius: 4px;
                        font-family: sans-serif;
                        font-size: 14px;
                        z-index: 100;
                        pointer-events: none;
                        opacity: 0;
                        transition: opacity 0.3s ease;
                    }
                    .lyt_copy_toast.show { opacity: 1; }

                    /* Center Play/Pause Animation */
                    .lyt_center_anim {
                        position: absolute;
                        top: 50%;
                        left: 50%;
                        transform: translate(-50%, -50%);
                        z-index: 20;
                        pointer-events: none;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        opacity: 0;
                        transition: opacity 0.3s ease, transform 0.3s ease;
                    }
                    
                    .lyt_center_anim.lyt_show {
                        opacity: 1;
                        animation: lyt-center-pop 0.4s ease-out forwards;
                    }
                    
                    .lyt_center_bg {
                        position: absolute;
                        width: 80px;
                        height: 80px;
                        background-color: rgba(0, 0, 0, 0.5);
                        border-radius: 50%;
                        z-index: -1;
                    }
                    
                    .lyt_center_icon {
                        color: #fff;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                    }
                    
                    .lyt_center_icon svg {
                        width: 40px;
                        height: 40px;
                        filter: drop-shadow(0 2px 4px rgba(0,0,0,0.5));
                    }

                    @keyframes lyt-center-pop {
                        0% { transform: translate(-50%, -50%) scale(0.5); opacity: 0; }
                        20% { opacity: 1; }
                        100% { transform: translate(-50%, -50%) scale(1.1); opacity: 0; }
                    }

                    /* Chapter Skip Overlay */
                    .lyt_chapter_skip_overlay {
                        position: absolute;
                        top: 50%;
                        transform: translateY(-50%);
                        background: rgba(0, 0, 0, 0.7);
                        color: #fff;
                        font-family: 'Roboto', 'Arial', sans-serif;
                        font-size: calc(var(--lyt-title-font-size) * var(--lyt-ui-scale));
                        padding: 8px 16px;
                        border-radius: 4px;
                        z-index: 20;
                        opacity: 0;
                        visibility: hidden;
                        transition: opacity 0.2s ease, visibility 0.2s ease;
                        pointer-events: none;
                        max-width: 40%;
                        overflow: hidden;
                        text-overflow: ellipsis;
                        white-space: nowrap;
                    }
                    .lyt_chapter_skip_overlay.lyt_chapter_skip_show {
                        opacity: 1;
                        visibility: visible;
                    }
                    .lyt_chapter_skip_right {
                        right: 12px;
                        text-align: right;
                    }
                    .lyt_chapter_skip_left {
                        left: 12px;
                        text-align: left;
                    }

                    /* ===== AMBIENT LIGHT ===== */
                    .lyt_ambient_light {
                        position: absolute;
                        top: -40px;
                        left: -40px;
                        width: calc(100% + 80px);
                        height: calc(100% + 80px);
                        filter: blur(50px) saturate(1.5) brightness(1.05);
                        z-index: 0;
                        pointer-events: none;
                        opacity: 0;
                        visibility: hidden;
                        transition: opacity 0.6s ease, visibility 0.6s ease;
                        background: transparent;
                    }

                    .lyt_ambient_light.lyt_ambient_active {
                        opacity: 0.40;
                        visibility: visible;
                    }

                    /* Prevent .video-wrapper from clipping the glow */
                    .video-wrapper.lyt_ambient_parent {
                        overflow: visible;
                    }
                    /* ===== END AMBIENT LIGHT ===== */

                    /* ===== CLASSIC STYLE OVERRIDES ===== */
                    .fluid_video_wrapper.lyt_style_classic .lyt_controls_container {
                        background: #1b1b1b !important;
                        padding: 0 0 4px 0 !important; /* Removes side padding so the progress bar spans fully */
                    }

                    .fluid_video_wrapper.lyt_style_classic .lyt_controls_row {
                        padding: 0 12px; /* Adds the side padding back to the buttons/time row */
                    }

                    .fluid_video_wrapper.lyt_style_classic .lyt_btn,
                    .fluid_video_wrapper.lyt_style_classic .lyt_time,
                    .fluid_video_wrapper.lyt_style_classic .lyt_chapter_title {
                        color: #757575 !important;
                    }

                    .fluid_video_wrapper.lyt_style_classic .lyt_btn:hover {
                        color: #fff !important;
                        background: none !important;
                    }

                    .fluid_video_wrapper.lyt_style_classic .lyt_title_display {
                        text-shadow: none;
                    }

                    .fluid_video_wrapper.lyt_style_classic .lyt_bottom_darken {
                        display: none !important;
                    }

                    .fluid_video_wrapper.lyt_style_classic .lyt_progress_played {
                        background: #e62117 !important;
                    }

                    /* Larger cog icon */
                    .fluid_video_wrapper.lyt_style_classic .lyt_icon_classic svg {
                        width: calc(32px * var(--lyt-ui-scale)) !important;
                        height: calc(32px * var(--lyt-ui-scale)) !important;
                    }

                    /* Thicker progress bar */
                    .fluid_video_wrapper.lyt_style_classic .lyt_progress_container {
                        height: calc(10px * var(--lyt-ui-scale)) !important;
                        transition: none !important;
                    }
                    .fluid_video_wrapper.lyt_style_classic .lyt_progress_container:hover {
                        height: calc(10px * var(--lyt-ui-scale)) !important;
                    }

                    /* Scaled up progress dot to match the thicker bar */
                    .fluid_video_wrapper.lyt_style_classic .lyt_progress_dot {
                        opacity: 1 !important;
                        transform: translateY(-50%) scale(1) !important;
                        background: #eaeaea !important;
                        box-shadow: none !important;
                        width: calc(18px * var(--lyt-ui-scale)) !important;
                        height: calc(18px * var(--lyt-ui-scale)) !important;
                        right: calc(-8px * var(--lyt-ui-scale)) !important;
                        transition: none !important;
                    }

                    .fluid_video_wrapper.lyt_style_classic .lyt_progress_dot::before {
                        content: '';
                        position: absolute;
                        top: 50%; left: 50%;
                        transform: translate(-50%, -50%);
                        width: calc(6px * var(--lyt-ui-scale));
                        height: calc(6px * var(--lyt-ui-scale));
                        background: #adadad;
                        border-radius: 50%;
                    }

                    .lyt_btn_speed {
                        display: none !important;
                    }
                    .fluid_video_wrapper.lyt_style_classic .lyt_btn_speed {
                        display: flex !important;
                    }

                    .lyt_icon_classic {
                        display: none !important;
                    }
                    .fluid_video_wrapper.lyt_style_classic .lyt_icon_classic {
                        display: block !important;
                    }
                    .fluid_video_wrapper.lyt_style_classic .lyt_icon_standard {
                        display: none !important;
                    }

                    /* ===== CLASSIC LOADING SPINNER ===== */
                    .lyt-classic-spinner {
                        display: none;
                    }

                    .fluid_video_wrapper.lyt_style_classic .lyt-spinner svg {
                        display: none !important;
                    }

                    .fluid_video_wrapper.lyt_style_classic .lyt-spinner {
                        position: relative;
                        width: 50px;
                        height: 50px;
                    }

                    .fluid_video_wrapper.lyt_style_classic .lyt-classic-spinner {
                        display: block !important;
                        position: absolute;
                        top: 0; left: 0; right: 0; bottom: 0;
                        animation: lyt-classic-spin 0.8s steps(8) infinite;
                    }

                    .lyt-spinner-dot {
                        position: absolute;
                        top: 50%;
                        left: 50%;
                        width: 14px;
                        height: 14px;
                        margin: -7px 0 0 -7px;
                        background: #ccc;
                        border-radius: 50%;
                    }

                    /* Harsher falloff to simulate older, stepped animations */
                    .lyt-spinner-dot:nth-child(1) { opacity: 0; }    /* 0deg */
                    .lyt-spinner-dot:nth-child(2) { opacity: 0.05; } /* 45deg */
                    .lyt-spinner-dot:nth-child(3) { opacity: 0.15; } /* 90deg */
                    .lyt-spinner-dot:nth-child(4) { opacity: 0.3; }  /* 135deg */
                    .lyt-spinner-dot:nth-child(5) { opacity: 0.5; }  /* 180deg */
                    .lyt-spinner-dot:nth-child(6) { opacity: 0.7; }  /* 225deg */
                    .lyt-spinner-dot:nth-child(7) { opacity: 0.9; }  /* 270deg */
                    .lyt-spinner-dot:nth-child(8) { opacity: 1.0; }  /* 315deg - Brightest */

                    @keyframes lyt-classic-spin {
                        0% { transform: rotate(0deg); }
                        100% { transform: rotate(360deg); }
                    }

                    /* ===== CLASSIC TIME DISPLAY ===== */
                    .fluid_video_wrapper.lyt_style_classic .lyt-time-current {
                        color: #fff !important;
                    }

                    /* ===== CLASSIC VOLUME SLIDER ===== */
                    .fluid_video_wrapper.lyt_style_classic .lyt_volume_bar {
                        height: calc(6px * var(--lyt-ui-scale)) !important;
                        background: rgba(255, 255, 255, 0.15) !important; /* Dark track */
                    }

                    .fluid_video_wrapper.lyt_style_classic .lyt_volume_fill {
                        background: linear-gradient(to bottom, #c90000, #9b1b1b) !important; 
                        box-shadow: 0 calc(2px * var(--lyt-ui-scale)) 0 rgba(255, 255, 255, 0.4) !important; 
                    }

                    .fluid_video_wrapper.lyt_style_classic .lyt_volume_dot {
                        width: calc(6px * var(--lyt-ui-scale)) !important;
                        height: calc(16px * var(--lyt-ui-scale)) !important;
                        background: linear-gradient(to bottom, #eaeaea, #999999) !important; 
                        box-shadow: 0 calc(2px * var(--lyt-ui-scale)) 0 rgba(255, 255, 255, 0.4) !important; 
                        border-radius: 3px !important; 
                        right: calc(-3px * var(--lyt-ui-scale)) !important; 
                    }
                </style>

                <!-- Poster/Thumbnail Overlay -->
                <div class="lyt_poster_overlay" style="${posterStyle}"></div>

                <!-- Bottom darkening gradient -->
                <div class="lyt_bottom_darken"></div>

                <!-- ===== CENTER PLAY/PAUSE BUTTON (touch devices only) ===== -->
                <div class="lyt_center_play_btn">
                    <div class="lyt_center_play_bg"></div>
                    <div class="lyt_center_play_icon">${SVG.play}</div>
                </div>

                <!-- Title Display -->
                <div class="lyt_title_display"></div>

                <!-- Subtitles Overlay -->
                <div class="lyt_subtitles_display"></div>

                <!-- Context Menu -->
                <div class="lyt_context_menu">
                    <button class="lyt_ctx_item" data-action="copy-url">${this._t('copyUrl')}</button>
                    <button class="lyt_ctx_item" data-action="copy-url-time">${this._t('copyUrlTime')}</button>
                    <button class="lyt_ctx_item" data-action="loop">${this._t('loop')}</button>
                    <button class="lyt_ctx_item" data-action="stats">${this._t('stats')}</button>
                    <div class="lyt_ctx_item lyt_ctx_version">LYT Player ${this.version}</div>
                </div>

                <!-- Recommendation Popup -->
                <div class="lyt_recommendation_popup">
                    <span class="lyt_rec_text"><span class="lyt_rec_prefix">Recommended: </span><span class="lyt_rec_title"></span></span>
                    <button class="lyt_info_btn" title="Show thumbnail">i</button>
                </div>
                <div class="lyt_recommendation_thumbnail">
                    <button class="lyt_thumb_close">&times;</button>
                    <img class="lyt_thumb_img" src="" alt="">
                    <div class="lyt_thumb_title"></div>
                </div>

                <!-- Recommendation History (appears after a popup has collapsed) -->
                <button class="lyt_rec_history_btn" title="Recommendation history">i</button>
                <div class="lyt_rec_history_panel"></div>

                <div class="lyt_controls_container">
                    <!-- Progress Bar -->
                    <div class="lyt_progress_container">
                        <div class="lyt_progress_buffered"></div>
                        <div class="lyt_progress_played">
                            <div class="lyt_progress_dot"></div>
                        </div>
                        <div class="lyt_timeline_preview">
                            <div class="lyt_preview_time"></div>
                        </div>
                    </div>

                    <!-- Bottom Row -->
                    <div class="lyt_controls_row">
                        <!-- Left Controls -->
                        <div class="lyt_controls_left">
                            <button class="lyt_btn lyt_btn_play" aria-label="Play">${SVG.play}</button>
                            
                            <!-- Skip Button (Added) -->
                            <button class="lyt_btn lyt_btn_skip" aria-label="Skip to next video">${SVG.skipNext}</button>
                            
                            <div class="lyt_volume_group">
                                <button class="lyt_btn lyt_btn_volume" aria-label="Volume">${SVG.volumeHigh}</button>
                                <div class="lyt_volume_slider_wrap">
                                    <div class="lyt_volume_bar">
                                        <div class="lyt_volume_fill">
                                            <div class="lyt_volume_dot"></div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            
                            <span class="lyt_time">0:00 / 0:00</span>
                            <span class="lyt_chapter_title"></span>
                        </div>

                        <!-- Right Controls -->
                        <div class="lyt_controls_right">
                            <button class="lyt_btn lyt_btn_subtitles" aria-label="Subtitles">${SVG.subtitles}</button>
                            
                            <!-- Classic Speed Button (hidden by default) -->
                            <button class="lyt_btn lyt_btn_speed" aria-label="Speed">${SVG.speedClock}</button>

                            <!-- Settings Button (swaps icons in classic mode) -->
                            <button class="lyt_btn lyt_btn_settings" aria-label="Settings">
                                <span class="lyt_icon_standard">${SVG.settings}</span>
                                <span class="lyt_icon_classic">${SVG.classicSettings}</span>
                            </button>
                            <div class="lyt_popup_menu lyt_settings_menu">
                                <div class="lyt_menu_content">
                                    <!-- Equalizer option will be inserted here by JavaScript -->
                                    <div class="lyt_menu_option lyt_opt_ambient">${this._t('ambient')} <div class="lyt_toggle_switch"></div></div>
                                    <div class="lyt_menu_option lyt_opt_speed" data-submenu="speed">${this._t('speed')} <span class="lyt_menu_value"></span></div>
                                    <div class="lyt_menu_option lyt_opt_subs" data-submenu="subtitles">${this._t('subtitles')} <span class="lyt_menu_value"></span></div>
                                    <div class="lyt_menu_option lyt_opt_quality" data-submenu="quality">${this._t('quality')} <span class="lyt_menu_value"></span></div>
                                </div>

                                <div class="lyt_popup_submenu lyt_speed_menu">
                                    <button class="lyt_submenu_back" data-back="main"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg> ${this._t('speed')}</button>
                                    <div class="lyt_menu_content"></div>
                                </div>
                                
                                <div class="lyt_popup_submenu lyt_subtitles_menu">
                                    <button class="lyt_submenu_back" data-back="main"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg> ${this._t('subtitles')}</button>
                                    <div class="lyt_menu_content"></div>
                                </div>
                                
                                <div class="lyt_popup_submenu lyt_quality_menu">
                                    <button class="lyt_submenu_back" data-back="main"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg> ${this._t('quality')}</button>
                                    <div class="lyt_menu_content"></div>
                                </div>

                                <!-- Equalizer submenu will be inserted here by JavaScript -->
                            </div>

                            <!-- Brand Logo (bottom-right, below the seek bar) -->
                            <img class="lyt_brand_logo" src="Logo_Textonly.svg" alt="LocalYT" draggable="false">

                            <button class="lyt_btn lyt_btn_fullscreen" aria-label="Fullscreen">${SVG.fullscreen}</button>
                        </div>
                    </div>
                </div>
                
                <!-- Loading Spinner -->
                <div class="vast_video_loading">
                    <div class="lyt-spinner">
                        <svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="20"></circle></svg>
                        <!-- Classic Spinner Dots -->
                        <div class="lyt-classic-spinner">
                            <div class="lyt-spinner-dot" style="transform: rotate(0deg) translateY(-22px);"></div>
                            <div class="lyt-spinner-dot" style="transform: rotate(45deg) translateY(-22px);"></div>
                            <div class="lyt-spinner-dot" style="transform: rotate(90deg) translateY(-22px);"></div>
                            <div class="lyt-spinner-dot" style="transform: rotate(135deg) translateY(-22px);"></div>
                            <div class="lyt-spinner-dot" style="transform: rotate(180deg) translateY(-22px);"></div>
                            <div class="lyt-spinner-dot" style="transform: rotate(225deg) translateY(-22px);"></div>
                            <div class="lyt-spinner-dot" style="transform: rotate(270deg) translateY(-22px);"></div>
                            <div class="lyt-spinner-dot" style="transform: rotate(315deg) translateY(-22px);"></div>
                        </div>
                    </div>
                </div>

                <!-- Channel Profile Picture Overlay -->
                <img class="lyt_channel_profile_pic" src="" alt="Channel Profile">

                <!-- End Screen Grid -->
                <div class="lyt_end_screen">
                    <button class="lyt_end_close">Close</button>
                    <div class="lyt_end_grid"></div>
                </div>
            `;

            this.wrapper.insertAdjacentHTML('beforeend', controlsHtml);

            // Cache DOM Elements
            this.dom = {
                controls: this.wrapper.querySelector('.lyt_controls_container'),
                progressContainer: this.wrapper.querySelector('.lyt_progress_container'),
                progressPlayed: this.wrapper.querySelector('.lyt_progress_played'),
                progressDot: this.wrapper.querySelector('.lyt_progress_dot'),
                bufferBar: this.wrapper.querySelector('.lyt_progress_buffered'),
                playBtn: this.wrapper.querySelector('.lyt_btn_play'),
                skipBtn: this.wrapper.querySelector('.lyt_btn_skip'),
                volumeBtn: this.wrapper.querySelector('.lyt_btn_volume'),
                volumeBar: this.wrapper.querySelector('.lyt_volume_bar'),       
                volumeFill: this.wrapper.querySelector('.lyt_volume_fill'),   
                volumeDot: this.wrapper.querySelector('.lyt_volume_dot'),     
                volumeSliderWrap: this.wrapper.querySelector('.lyt_volume_slider_wrap'),
                timeDisplay: this.wrapper.querySelector('.lyt_time'),
                chapterTitle: this.wrapper.querySelector('.lyt_chapter_title'),
                subtitlesBtn: this.wrapper.querySelector('.lyt_btn_subtitles'),
                subtitlesMenu: this.wrapper.querySelector('.lyt_subtitles_menu'),
                subtitlesDisplay: this.wrapper.querySelector('.lyt_subtitles_display'),
                
                // End screen
                endScreen: this.wrapper.querySelector('.lyt_end_screen'),
                endGrid: this.wrapper.querySelector('.lyt_end_grid'),
                endClose: this.wrapper.querySelector('.lyt_end_close'),

                // Settings & Menus
                settingsBtn: this.wrapper.querySelector('.lyt_btn_settings'),
                settingsMenu: this.wrapper.querySelector('.lyt_settings_menu'),
                speedMenu: this.wrapper.querySelector('.lyt_speed_menu'),
                qualityMenu: this.wrapper.querySelector('.lyt_quality_menu'),
                mainMenuContent: this.wrapper.querySelector('.lyt_settings_menu > .lyt_menu_content'),

                fullscreenBtn: this.wrapper.querySelector('.lyt_btn_fullscreen'),
                loading: this.wrapper.querySelector('.vast_video_loading'),
                preview: this.wrapper.querySelector('.lyt_timeline_preview'),
                previewTime: this.wrapper.querySelector('.lyt_preview_time'),
                contextMenu: this.wrapper.querySelector('.lyt_context_menu'),
                posterOverlay: this.wrapper.querySelector('.lyt_poster_overlay'),
                titleDisplay: this.wrapper.querySelector('.lyt_title_display'),
                centerPlayBtn: this.wrapper.querySelector('.lyt_center_play_btn'),
                
                // Channel Profile Pic
                channelProfilePic: this.wrapper.querySelector('.lyt_channel_profile_pic'),

                // Recommendation popup
                recPopup: this.wrapper.querySelector('.lyt_recommendation_popup'),
                recTitle: this.wrapper.querySelector('.lyt_rec_title'),
                recInfoBtn: this.wrapper.querySelector('.lyt_info_btn'),
                recThumbnail: this.wrapper.querySelector('.lyt_recommendation_thumbnail'),
                recThumbImg: this.wrapper.querySelector('.lyt_thumb_img'),
                recThumbTitle: this.wrapper.querySelector('.lyt_thumb_title'),
                recThumbClose: this.wrapper.querySelector('.lyt_thumb_close'),

                // Recommendation history
                recHistoryBtn: this.wrapper.querySelector('.lyt_rec_history_btn'),
                recHistoryPanel: this.wrapper.querySelector('.lyt_rec_history_panel')
            };
            
            this.buildSpeedMenu();
            this.buildSubtitlesMenu();
            this.buildQualityMenu();
            this.updateMainMenuValues();
        }
        
        // ----- Equalizer UI Setup -----
        _setupEqualizerUI() {
            // Insert Equalizer option above Speed in main menu
            const mainMenu = this.dom.mainMenuContent;
            const speedOption = mainMenu.querySelector('.lyt_opt_speed');
            if (!speedOption) return;
        
            const eqOption = document.createElement('div');
            eqOption.className = 'lyt_menu_option lyt_opt_equalizer';
            eqOption.dataset.submenu = 'equalizer';
            eqOption.innerHTML = `Equalizer <span class="lyt_menu_value"></span>`;
        
            if (!this._asmr) {
                eqOption.classList.add('lyt_disabled');
            }
        
            mainMenu.insertBefore(eqOption, speedOption);
        
            // Build Equalizer submenu
            const eqSubmenu = document.createElement('div');
            eqSubmenu.className = 'lyt_popup_submenu lyt_equalizer_menu';
            eqSubmenu.innerHTML = `
                <button class="lyt_submenu_back" data-back="main">${SVG.back} Equalizer</button>
                <div class="lyt_menu_content lyt_equalizer_content">
                    <div class="lyt_eq_band">
                        <label>Sub (60 Hz)</label>
                        <input type="range" min="-12" max="12" step="0.5" value="0" data-band="sub">
                        <span class="lyt_eq_value">0 dB</span>
                    </div>
                    <div class="lyt_eq_band">
                        <label>Low (250 Hz)</label>
                        <input type="range" min="-12" max="12" step="0.5" value="0" data-band="low">
                        <span class="lyt_eq_value">0 dB</span>
                    </div>
                    <div class="lyt_eq_band">
                        <label>Mid (1 kHz)</label>
                        <input type="range" min="-12" max="12" step="0.5" value="0" data-band="mid">
                        <span class="lyt_eq_value">0 dB</span>
                    </div>
                    <div class="lyt_eq_band">
                        <label>High (4 kHz)</label>
                        <input type="range" min="-12" max="12" step="0.5" value="0" data-band="high">
                        <span class="lyt_eq_value">0 dB</span>
                    </div>
                    <div class="lyt_eq_band lyt_eq_compression">
                        <label>${this._t('compression')}</label>
                        <input type="checkbox" data-band="compression">
                        <span class="lyt_eq_value">${this._t('off')}</span>
                    </div>
                    <div class="lyt_eq_reset">
                        <button class="lyt_eq_reset_btn">${this._t('reset')}</button>
                    </div>
                </div>
            `;
        
            // Insert after quality submenu
            const qualityMenu = this.dom.qualityMenu;
            qualityMenu.parentNode.insertBefore(eqSubmenu, qualityMenu.nextSibling);
        
            this.dom.equalizerMenu = eqSubmenu;
            this.dom.equalizerOption = eqOption;
        
            // If not ASMR, disable all controls in submenu
            if (!this._asmr) {
                eqSubmenu.querySelectorAll('input, button').forEach(el => {
                    el.disabled = true;
                    el.style.opacity = '0.4';
                    el.style.pointerEvents = 'none';
                });
                // Add a message
                const msg = document.createElement('div');
                msg.className = 'lyt_eq_disabled_msg';
                msg.textContent = 'Equalizer only available for ASMR videos.';
                eqSubmenu.querySelector('.lyt_equalizer_content').prepend(msg);
            }
        
            // Bind events for equalizer (sliders, checkbox, reset)
            this._bindEqualizerEvents();
        
            // Update UI with current settings (if any)
            this._updateEqualizerUI();
        }

        _updateEqualizerUI() {
            const eqMenu = this.dom.equalizerMenu;
            if (!eqMenu) return;

            // Update sliders
            eqMenu.querySelectorAll('input[type="range"]').forEach(input => {
                const band = input.dataset.band;
                if (this._equalizerSettings[band] !== undefined) {
                    input.value = this._equalizerSettings[band];
                    const label = input.closest('.lyt_eq_band').querySelector('.lyt_eq_value');
                    if (label) label.textContent = this._equalizerSettings[band] + ' dB';
                }
            });

            // Update compression checkbox
            const compInput = eqMenu.querySelector('input[type="checkbox"]');
            if (compInput) {
                compInput.checked = this._equalizerSettings.compression || false;
                const label = compInput.closest('.lyt_eq_band').querySelector('.lyt_eq_value');
                if (label) label.textContent = compInput.checked ? this._t('on') : this._t('off');
            }
        }

        _bindEqualizerEvents() {
            const eqMenu = this.dom.equalizerMenu;
            if (!eqMenu) return;

            // Sliders
            eqMenu.querySelectorAll('input[type="range"]').forEach(input => {
                input.addEventListener('input', (e) => {
                    const band = input.dataset.band;
                    const val = parseFloat(input.value);
                    const label = input.closest('.lyt_eq_band').querySelector('.lyt_eq_value');
                    if (label) label.textContent = val + ' dB';
                    this._equalizerSettings[band] = val;
                    this._applyEqualizer();
                    this._saveEqualizerSettings();
                });
            });

            // Compression checkbox
            const compInput = eqMenu.querySelector('input[type="checkbox"]');
            if (compInput) {
                compInput.addEventListener('change', () => {
                    const enabled = compInput.checked;
                    const label = compInput.closest('.lyt_eq_band').querySelector('.lyt_eq_value');
                    if (label) label.textContent = enabled ? this._t('on') : this._t('off');
                    this._equalizerSettings.compression = enabled;
                    this._applyEqualizer();
                    this._saveEqualizerSettings();
                });
            }

            // Reset button
            const resetBtn = eqMenu.querySelector('.lyt_eq_reset_btn');
            if (resetBtn) {
                resetBtn.addEventListener('click', () => {
                    // Reset sliders to 0
                    eqMenu.querySelectorAll('input[type="range"]').forEach(input => {
                        input.value = 0;
                        const label = input.closest('.lyt_eq_band').querySelector('.lyt_eq_value');
                        if (label) label.textContent = '0 dB';
                        const band = input.dataset.band;
                        this._equalizerSettings[band] = 0;
                    });
                    // Uncheck compression
                    if (compInput) {
                        compInput.checked = false;
                        const label = compInput.closest('.lyt_eq_band').querySelector('.lyt_eq_value');
                        if (label) label.textContent = this._t('off');
                        this._equalizerSettings.compression = false;
                    }
                    this._applyEqualizer();
                    this._saveEqualizerSettings();
                });
            }

            // Also, when any slider/checkbox is interacted, ensure audio context is initialized
            eqMenu.addEventListener('input', () => {
                this._ensureEqualizerAudio();
            });
            eqMenu.addEventListener('change', () => {
                this._ensureEqualizerAudio();
            });
        }

        // ----- Equalizer Audio Processing -----
        _ensureEqualizerAudio() {
            if (!this._equalizerInitialized && this._asmr) {
                this._initEqualizerAudio();
            }
        }

        _initEqualizerAudio() {
            if (this._equalizerInitialized || !this._asmr) return;

            try {
                // Create AudioContext
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                this._audioContext = new AudioCtx();

                // Resume context if suspended (user gesture will resume)
                if (this._audioContext.state === 'suspended') {
                    this._audioContext.resume();
                }

                // Create source from video element
                this._sourceNode = this._audioContext.createMediaElementSource(this.video);

                // Create filters: sub, low, mid, high (peaking)
                const bands = [
                    { name: 'sub', freq: 60, Q: 1.4 },
                    { name: 'low', freq: 250, Q: 1 },
                    { name: 'mid', freq: 1000, Q: 1 },
                    { name: 'high', freq: 4000, Q: 1 }
                ];

                let prevNode = this._sourceNode;
                bands.forEach(band => {
                    const filter = this._audioContext.createBiquadFilter();
                    filter.type = 'peaking';
                    filter.frequency.value = band.freq;
                    filter.Q.value = band.Q;
                    filter.gain.value = 0; // will be set by apply
                    prevNode.connect(filter);
                    this._filters[band.name] = filter;
                    prevNode = filter;
                });

                // Compression
                const compressor = this._audioContext.createDynamicsCompressor();
                compressor.threshold.value = -24;
                compressor.ratio.value = 4;
                compressor.knee.value = 6;
                compressor.attack.value = 0.003;
                compressor.release.value = 0.25;
                this._compressor = compressor;

                // Connect filters to compressor (or directly to destination if compression off)
                // We'll manage routing in _applyEqualizer
                // Initially, connect filters directly to destination, and compressor not in chain
                prevNode.connect(this._audioContext.destination);

                this._equalizerInitialized = true;

                // Apply current settings
                this._applyEqualizer();

                this.video.addEventListener('loadstart', () => {
                    this._resetEqualizerAudio();
                });

            } catch (e) {
                console.error('Failed to initialize equalizer audio:', e);
                this._equalizerInitialized = false;
            }
        }

        _resetEqualizerAudio() {
            // Disconnect everything and re-init on next interaction
            if (this._sourceNode) {
                try {
                    this._sourceNode.disconnect();
                } catch (e) {}
            }
            Object.values(this._filters).forEach(f => {
                try { f.disconnect(); } catch (e) {}
            });
            if (this._compressor) {
                try { this._compressor.disconnect(); } catch (e) {}
            }
            this._sourceNode = null;
            this._filters = {};
            this._compressor = null;
            this._equalizerInitialized = false;
            if (this._audioContext) {
                this._audioContext.close().catch(() => {});
                this._audioContext = null;
            }
        }

        _applyEqualizer() {
            // Only apply if this is an ASMR video
            if (!this._asmr) return;
            if (!this._equalizerInitialized) return;

            // Update filter gains
            const bands = ['sub', 'low', 'mid', 'high'];
            bands.forEach(band => {
                const filter = this._filters[band];
                if (filter) {
                    filter.gain.value = this._equalizerSettings[band] || 0;
                }
            });

            // Re-route audio based on compression state
            const compression = this._equalizerSettings.compression || false;

            // Disconnect existing connections from last filter to destination/compressor
            const lastFilter = this._filters['high'];
            if (!lastFilter) return;

            try {
                // Disconnect from all destinations
                lastFilter.disconnect();
            } catch (e) {}

            if (compression) {
                // Connect last filter -> compressor -> destination
                lastFilter.connect(this._compressor);
                this._compressor.connect(this._audioContext.destination);
            } else {
                // Connect last filter -> destination
                lastFilter.connect(this._audioContext.destination);
            }
        }

        // ----- Save/Load Equalizer Settings -----
        _saveEqualizerSettings() {
            // Always save to localStorage for quick load
            try {
                localStorage.setItem('lyt_eq_settings', JSON.stringify(this._equalizerSettings));
            } catch (e) {}

            // Debounced server save (only if logged in)
            clearTimeout(this._eqSaveTimer);
            this._eqSaveTimer = setTimeout(() => {
                this._saveEqualizerToServer();
            }, 500);
        }

        async _saveEqualizerToServer() {
            try {
                // Fetch current user settings, update equalizer part, and POST back
                const response = await fetch('/user-settings');
                if (!response.ok) return;

                const currentSettings = await response.json();
                currentSettings.equalizer = this._equalizerSettings;

                await fetch('/user-settings', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ settings: currentSettings })
                });
            } catch (e) {
                // Silently fail - settings will still be in localStorage
            }
        }

        async loadEqualizerSettings() {
            // 1. Load from localStorage first (immediate)
            try {
                const local = JSON.parse(localStorage.getItem('lyt_eq_settings'));
                if (local) {
                    Object.assign(this._equalizerSettings, local);
                }
            } catch (e) {}

            // 2. Override with server settings (if user is logged in)
            try {
                const response = await fetch('/user-settings');
                if (response.ok) {
                    const settings = await response.json();
                    if (settings.equalizer) {
                        Object.assign(this._equalizerSettings, settings.equalizer);
                        // Update localStorage to match
                        localStorage.setItem('lyt_eq_settings', JSON.stringify(this._equalizerSettings));
                    }
                }
            } catch (e) {}

            // 3. If ASMR, update UI and apply
            if (this._asmr) {
                this._updateEqualizerUI();
                this._applyEqualizer();
            }
        }

        // ---- End Equalizer ----

        buildSpeedMenu() {
            let html = '';
            this.speedOptions.forEach(speed => {
                const label = speed === 1 ? 'Normal' : speed + 'x';
                const activeClass = speed === 1 ? ' lyt_active' : '';
                html += `<button class="lyt_menu_option lyt_speed_option${activeClass}" data-speed="${speed}">${label}</button>`;
            });
            this.dom.speedMenu.querySelector('.lyt_menu_content').innerHTML = html;
        }
        
        buildSubtitlesMenu() {
            const tracks = this.video.textTracks;
            let html = `<button class="lyt_menu_option lyt_sub_option${this.currentTrackIndex === -1 ? ' lyt_active' : ''}" data-track="-1">Off</button>`;
            
            if (tracks && tracks.length > 0) {
                for (let i = 0; i < tracks.length; i++) {
                    const track = tracks[i];
                    
                    // Safely skip Fluid Player tracks without skipping LYT Player tracks.
                    if (track.kind === 'metadata') {
                        const trackEl = this.video.querySelectorAll('track')[i];
                        if (trackEl && trackEl.src && trackEl.src.includes('/videos/')) {
                            continue; 
                        }
                    }
                    
                    // Skip tracks that have no actual content
                    if (!this.hasTrackContent(track)) {
                        continue;
                    }
                    
                    const activeClass = this.currentTrackIndex === i ? ' lyt_active' : '';
                    const label = track.label || track.language || ('Track ' + (i + 1));
                    html += `<button class="lyt_menu_option lyt_sub_option${activeClass}" data-track="${i}">${label}</button>`;
                }
            }
            
            this.dom.subtitlesMenu.querySelector('.lyt_menu_content').innerHTML = html;
        }

        /**
         * Find the best available subtitle track based on language preference.
         * Priority: 'en' > 'en-US' > 'de' > first available
         */
        getPreferredSubtitleTrack() {
            const tracks = this.video.textTracks;
            if (!tracks || tracks.length === 0) return -1;
            
            let enIndex = -1;
            let enUsIndex = -1;
            let deIndex = -1;
            let firstValidIndex = -1;
            
            for (let i = 0; i < tracks.length; i++) {
                if (tracks[i].kind === 'metadata') {
                    const trackEl = this.video.querySelectorAll('track')[i];
                    if (trackEl && trackEl.src && trackEl.src.includes('/videos/')) {
                        continue; 
                    }
                }
                
                // The browser normalizes srclang internally, so "en" stays "en", but "en-US" might become "en-us"
                const lang = (tracks[i].language || '').toLowerCase();
                
                if (firstValidIndex === -1) firstValidIndex = i;
                if (lang === 'en' && enIndex === -1) enIndex = i;
                if (lang === 'en-us' && enUsIndex === -1) enUsIndex = i;
                if (lang === 'de' && deIndex === -1) deIndex = i;
            }
            
            // Return based on priority: 'en' > 'en-us' > 'de' > first available
            if (enIndex !== -1) return enIndex;
            if (enUsIndex !== -1) return enUsIndex;
            if (deIndex !== -1) return deIndex;
            return firstValidIndex;
        }

        buildQualityMenu() {
            if (!this._originalVideoSrc) {
                this._originalVideoSrc = this.video.currentSrc || this.video.src;
            }
            if (!this._originalVideoHeight && !this._activeTranscodeHeight && this.video.videoHeight > 0) {
                this._originalVideoHeight = this.video.videoHeight;
            }
        
            const isAudio =
                (this.video.dataset && this.video.dataset.mediaType === 'audio') ||
                (this.video.videoWidth === 0 && this.video.videoHeight === 0);
        
            const qualityRow = this.dom.mainMenuContent.querySelector('.lyt_opt_quality');
            if (isAudio) {
                if (qualityRow) qualityRow.style.display = 'none';
                if (this.dom.qualityMenu) this.dom.qualityMenu.style.display = 'none';
                return;
            }
        
            if (qualityRow) qualityRow.style.display = '';
            if (this.dom.qualityMenu) this.dom.qualityMenu.style.display = '';
        
            const h = this._originalVideoHeight || this.video.videoHeight || 0;
            let originalLabel = 'Auto';
            if (h >= 2160) originalLabel = '2160p (4K)';
            else if (h >= 1440) originalLabel = '1440p (2K)';
            else if (h >= 1080) originalLabel = '1080p (HD)';
            else if (h >= 720)  originalLabel = '720p (HD)';
            else if (h >= 480)  originalLabel = '480p';
            else if (h > 0)     originalLabel = h + 'p';
        
            const activeHeight = this._activeTranscodeHeight || null;
            const autoActive = activeHeight === null ? ' lyt_active' : '';
            const initialHtml =
                `<button class="lyt_menu_option lyt_quality_option${autoActive}" data-quality="0">${originalLabel}</button>`;
        
            this.dom.qualityMenu.querySelector('.lyt_menu_content').innerHTML = initialHtml;
            this._ensureQualityInfoUI(originalLabel);
            this._refreshTranscodeQualities(originalLabel);
            this.updateMainMenuValues();
        }

        _ensureQualityInfoUI() {
            if (!this.dom.qualityMenu || this.dom.qualityMenu.querySelector('.lyt_quality_info_btn')) return;
        
            const backBtn = this.dom.qualityMenu.querySelector('.lyt_submenu_back');
            if (backBtn) {
                backBtn.style.display = 'flex';
                backBtn.style.alignItems = 'center';
                backBtn.style.justifyContent = 'space-between';
        
                const infoBtn = document.createElement('span');
                infoBtn.className = 'lyt_info_btn lyt_quality_info_btn';
                infoBtn.title = this._lang === 'de' ? 'Info zu Transcoding' : 'Transcoding info';
                infoBtn.textContent = 'i';
                infoBtn.style.marginLeft = '12px';
        
                const infoBox = document.createElement('div');
                infoBox.className = 'lyt_quality_info_box';
                infoBox.style.cssText =
                    'display:none; padding:10px 14px; font-size:12px; line-height:1.45; color:#ccc; ' +
                    'background:rgba(0,0,0,0.35); border-top:1px solid rgba(255,255,255,0.12); white-space:normal; max-width:260px;';
                infoBox.textContent = this._lang === 'de'
                    ? 'Transcodierte Auflösungen werden live per FFmpeg neu berechnet (höhere CPU-Last, ggf. verzögertes Spulen). Die Originaldatei nutzt die unveränderte Quelle.'
                    : 'Transcoded resolutions are encoded live via FFmpeg (higher CPU usage, seeking may restart stream). Original plays the source file directly.';
        
                infoBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    infoBox.style.display = infoBox.style.display === 'none' ? 'block' : 'none';
                });
        
                backBtn.appendChild(infoBtn);
                backBtn.insertAdjacentElement('afterend', infoBox);
            }
        }

        async _refreshTranscodeQualities(originalLabel) {
            try {
                const currentPath = this.getCurrentVideoPath();
                if (!currentPath) return;
                const r = await fetch(`/api/transcode/qualities?video=${encodeURIComponent(currentPath)}`);
                if (!r.ok) return;
                const data = await r.json();
                if (!data.enabled || !data.qualities || data.qualities.length === 0) return;

                // Server knows the real duration from ffprobe — store it so the
                // time display survives when we're on a transcoded stream.
                if (data.durationSec && isFinite(data.durationSec)) {
                    this._knownDuration = data.durationSec;
                    // If we're already on an fMP4 stream, refresh the display now
                    if (!isFinite(this.video.duration)) {
                        this.updateTime();
                    }
                }

                const activeHeight = this._activeTranscodeHeight || null;
                let html =
                    `<button class="lyt_menu_option lyt_quality_option${activeHeight === null ? ' lyt_active' : ''}" data-quality="0">${originalLabel}</button>`;

                for (const q of data.qualities) {
                    const cls = activeHeight === q.height ? ' lyt_active' : '';
                    const transcodedLabel = `${q.label} (Transcoded)`;
                    html += `<button class="lyt_menu_option lyt_quality_option${cls}" data-quality="${q.height}">${transcodedLabel}</button>`;
                }
                this.dom.qualityMenu.querySelector('.lyt_menu_content').innerHTML = html;
                // Auto-apply the user's preferred quality on the first render.
                // Only fires once per page load, and only if the preference
                // is present in this video's available qualities.
                if (!this._preferenceApplied) {
                    this._preferenceApplied = true;
                    if (this._preferredQuality > 0) {
                        const available = data.qualities.find(
                            q => q.height === this._preferredQuality
                        );
                        if (available) {
                            // Defer so the menu is fully painted before we tear it down
                            setTimeout(() => {
                                if (!this._activeTranscodeHeight) {
                                    this.switchQuality(this._preferredQuality);
                                }
                            }, 100);
                        }
                    }
                }
            } catch (e) { /* silent */ }
        }

        // ----- setDescription method - ADD THIS -----
        setDescription(descriptionText) {
            console.log('===== setDescription CALLED =====');
            console.log('Description text length:', descriptionText ? descriptionText.length : 0);
            console.log('First 300 chars:', descriptionText ? descriptionText.substring(0, 300) : 'null');
            console.log('Full description:', descriptionText);
            
            this.parseChapters(descriptionText);
            this.renderChapterMarkers();
        }

        bindEvents() {
            // Video Events
            this.video.addEventListener('play', () => {
                this.updatePlayPauseBtn(true);
                this.updateCenterPlayBtn(true);
                this.hidePoster();
                this.showCenterAnimation('pause');
                if (this._ambientEnabled) this._startAmbientLoop();
            });
            this.video.addEventListener('pause', () => {
                this.updatePlayPauseBtn(false);
                this.updateCenterPlayBtn(false);
                this.showCenterAnimation('play');
                this._stopAmbientLoop();
            });
            // Refresh the ambient frame after seeking or once the first frame is ready
            this.video.addEventListener('seeked', () => {
                if (this._ambientEnabled) this._updateAmbientLight();
            });
            this.video.addEventListener('loadeddata', () => {
                if (this._ambientEnabled) this._updateAmbientLight();
            });
            this.video.addEventListener('pause', () => this.updatePlayPauseBtn(false));
            this.video.addEventListener('timeupdate', () => {
                this.updateTime();
                this.updateChapterTitle();
                // --- Endcards logic ---
                this.handleEndcards();
            });
            this.video.addEventListener('progress', () => this.updateBuffer());
            this.video.addEventListener('waiting', () => this.showLoader(true));
            this.video.addEventListener('playing', () => this.showLoader(false));
            this.video.addEventListener('volumechange', () => this.updateVolumeIcon());
            this.video.addEventListener('loadedmetadata', () => {
                if (this.video.videoWidth === 0 && this.video.videoHeight === 0) {
                    const qualityRow = this.dom.mainMenuContent.querySelector('.lyt_opt_quality');
                    if (qualityRow) qualityRow.style.display = 'none';
                    if (this.dom.qualityMenu) this.dom.qualityMenu.style.display = 'none';
                } else if (!this._activeTranscodeHeight && this.video.videoHeight > 0) {
                    this._originalVideoHeight = this.video.videoHeight;
                }

                this.buildSubtitlesMenu();
                this.buildQualityMenu();

                // Restore state after a quality switch
                if (this._pendingSeekTime !== undefined) {
                    try { this.video.currentTime = this._pendingSeekTime; } catch {}
                    this._pendingSeekTime = undefined;
                }
                if (this._pendingVolume !== undefined) { this.video.volume = this._pendingVolume; this._pendingVolume = undefined; }
                if (this._pendingMuted  !== undefined) { this.video.muted  = this._pendingMuted;  this._pendingMuted  = undefined; }
                if (this._pendingSpeed  !== undefined) { this.video.playbackRate = this._pendingSpeed; this._pendingSpeed = undefined; }
                if (this._pendingPlay)  { this.video.play().catch(() => {}); this._pendingPlay = false; }
                this.showLoader(false);

                // Cache-backed sources report a finite seekable range covering
                // the whole video. If so, reset offset — native seeking applies.
                setTimeout(() => {
                    if (this._isCacheBacked() && this._transcodeOffset > 0) {
                        // Snap logical time to actual: we're playing the original
                        // video-time directly again.
                        this._transcodeOffset = 0;
                        this.updateTime();
                    }
                }, 500);
            });
        
            // Play/Pause button
            this.dom.playBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.video.paused ? this.video.play() : this.video.pause();
            });
            
            // Center play/pause button (only if it exists)
            if (this.dom.centerPlayBtn) {
                this.dom.centerPlayBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.video.paused ? this.video.play() : this.video.pause();
            });
        }
        
            // Skip button
            this.dom.skipBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.video.dispatchEvent(new CustomEvent('lyt-skip'));
                this.video.pause(); 
            });
            
            // HD Badge Logic
            const updateHdBadge = () => {
                if (!this.dom.settingsBtn) return;
                
                let badge = this.wrapper.querySelector('.lyt_hd_badge');
                if (!badge) {
                    badge = document.createElement('div');
                    badge.className = 'lyt_hd_badge';
                    badge.textContent = 'HD';
                    this.dom.settingsBtn.appendChild(badge);
                }
        
                if (this.video.videoHeight >= 720) {
                    badge.classList.add('lyt_visible');
                } else {
                    badge.classList.remove('lyt_visible');
                }
            };
        
            this.video.addEventListener('loadedmetadata', updateHdBadge);
            
            if (this.video.readyState >= 1) {
                updateHdBadge();
            }
        
            // Double click on video to toggle fullscreen (desktop only)
            this.video.addEventListener('dblclick', (e) => {
                // Skip on touch devices — double-tap is used for seeking there
                if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
                    e.preventDefault();
                    return;
                }
                this.toggleFullScreen();
            });
            
            // Touch double-tap to seek 10s (mobile only)
            if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
                let lastTapTime = 0;
                let lastTapSide = null;
                const doubleTapDelay = 300;
                const seekAmount = 10;
            
                this.video.addEventListener('touchstart', (e) => {
                    // Only handle single-finger taps
                    if (e.touches.length !== 1) {
                        lastTapTime = 0;
                        lastTapSide = null;
                        return;
                    }
            
                    // Ignore taps that land on interactive overlays
                    if (e.target.closest && e.target.closest(
                        '.lyt_controls_container, .lyt_center_play_btn, .lyt_popup_menu, ' +
                        '.lyt_context_menu, .lyt_chapter_title, .lyt_end_screen, ' +
                        '.lyt_endcards_container, .lyt_settings_menu, .lyt_seek_anim'
                    )) {
                        return;
                    }
            
                    const touch = e.touches[0];
                    const rect = this.video.getBoundingClientRect();
                    const x = touch.clientX - rect.left;
            
                    // Only act within the video bounds
                    if (x < 0 || x > rect.width) return;
            
                    const side = x < rect.width / 2 ? 'left' : 'right';
                    const now = Date.now();
            
                    if (now - lastTapTime < doubleTapDelay && lastTapSide === side) {
                        // Double-tap detected on the same side
                        e.preventDefault();
                        e.stopPropagation();
            
                        if (side === 'left') {
                            this.video.currentTime = Math.max(0, this.video.currentTime - seekAmount);
                            this.showSeekAnimation('left');
                        } else {
                            let newTime = this.video.currentTime + seekAmount;
                            if (isFinite(this.video.duration)) {
                                newTime = Math.min(newTime, this.video.duration);
                            }
                            this.video.currentTime = newTime;
                            this.showSeekAnimation('right');
                        }
            
                        // Make sure the controls remain visible so the user sees the change
                        if (this._showControls) this._showControls();
            
                        lastTapTime = 0;
                        lastTapSide = null;
                    } else {
                        lastTapTime = now;
                        lastTapSide = side;
                    }
                }, { passive: false });
            }
        
            // Volume button (mute/unmute)
            this.dom.volumeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleMute();
            });
            
            // Save volume to localStorage
            this.video.addEventListener('volumechange', () => {
                try {
                    localStorage.setItem('lyt_player_volume', JSON.stringify({
                        volume: this.video.volume,
                        muted: this.video.muted
                    }));
                } catch (e) {}
            });
            
            // Volume Bar Events
            this.dom.volumeBar.addEventListener('mousedown', (e) => this.handleVolumeDrag(e));
            this.dom.volumeBar.addEventListener('touchstart', (e) => this.handleVolumeDrag(e), { passive: false });
            
            this.dom.volumeBar.addEventListener('mousedown', () => {
                this.dom.volumeSliderWrap.classList.add('lyt_slider_visible');
            });
        
            // Progress Bar seeking
            this.dom.progressContainer.addEventListener('mousedown', (e) => this.handleSeekDrag(e));
            this.dom.progressContainer.addEventListener('touchstart', (e) => this.handleSeekDrag(e), { passive: false });
            
            // Fullscreen
            if (this._allowFullscreen) {
                this.dom.fullscreenBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.toggleFullScreen();
                });
            } else {
                // Fullscreen disabled for this instance: hide the fullscreen button
                this.dom.fullscreenBtn.style.display = 'none';
            }
            
            // Settings Button Logic
            this.dom.settingsBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleMenu(this.dom.settingsMenu);
            });

            // Classic Speed Button Logic
            this.dom.speedBtn = this.wrapper.querySelector('.lyt_btn_speed');
            if (this.dom.speedBtn) {
                this.dom.speedBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const isOpen = this.dom.settingsMenu.classList.contains('lyt_show');
                    this.toggleMenu(this.dom.settingsMenu);
                    // If we just opened it, jump straight to the speed submenu
                    if (!isOpen) {
                        this.hideAllSubmenus();
                        this.hideMainMenu();
                        this.dom.speedMenu.classList.add('lyt_show');
                    }
                });
            }

            // Quality submenu — switch between original and transcoded resolutions
            this.dom.qualityMenu.addEventListener('click', (e) => {
                const option = e.target.closest('.lyt_quality_option');
                if (!option || option.disabled) return;
                const height = parseInt(option.dataset.quality, 10);
                if (isNaN(height)) return;
                this.switchQuality(height);
                this.closeAllMenus();
            });

            // Detect seeks beyond the buffered range on a live transcode stream.
            // Restart ffmpeg at the seek position so the user doesn't wait for
            // the linear stream to catch up. (Cache-backed seeks work natively.)
            this.video.addEventListener('seeking', () => {
                if (this._isCacheBacked()) return;
                const buf = this.video.buffered;
                if (buf.length === 0) return;
                const streamTime = this.video.currentTime;
                const bufStart = buf.start(0);
                const bufEnd = buf.end(buf.length - 1);
                if (streamTime > bufEnd + 0.5) {
                    const absoluteTarget = this._transcodeOffset + streamTime;
                    this._restartTranscodeAt(absoluteTarget);
                }
                // Backward seek before offset lands here too: streamTime will
                // be clamped to 0, which is inside [bufStart..bufEnd], so no
                // restart. Users seeking backward past the offset use the
                // progress bar (which calls _seekToAbsolute directly).
            });

            // If a transcode stream errors out (killed, queue full, ffmpeg crash),
            // fall back to the original source so the player never stays broken.
            this.video.addEventListener('error', () => {
                if (this._activeTranscodeHeight !== null) {
                    console.warn('[LYT] Transcode stream failed — falling back to original');
                    this._activeTranscodeHeight = null;
                    this._cachedCodec = null;
                    const sourceEl = this.video.querySelector('source');
                    if (sourceEl) sourceEl.src = this._originalVideoSrc;
                    else this.video.src = this._originalVideoSrc;
                    this.showLoader(true);
                    this.video.load();
                    this.buildQualityMenu();
                    this.showToast('Transcode unavailable — using original');
                }
            });

            // Ambient light toggle in settings menu
            this.dom.ambientOption = this.wrapper.querySelector('.lyt_opt_ambient');
            if (this.dom.ambientOption) {
                this.dom.ambientOption.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.setAmbientLight(!this._ambientEnabled);
                });
            }
        
            // ========== FIX: Settings menu events ==========
            // Main menu options: data-submenu
            this.dom.settingsMenu.addEventListener('click', (e) => {
                const menuItem = e.target.closest('[data-submenu]');
                if (menuItem) {
                    const targetId = menuItem.dataset.submenu;
                    const submenu = this.dom.settingsMenu.querySelector(`.lyt_${targetId}_menu`);
                    if (submenu) {
                        this.hideMainMenu();
                        submenu.classList.add('lyt_show');
                        if (targetId === 'subtitles') this.buildSubtitlesMenu();
                        if (targetId === 'quality') this.buildQualityMenu();
                    }
                    e.stopPropagation();
                }
            });
        
            // Submenu back buttons: .lyt_submenu_back
            this.dom.settingsMenu.addEventListener('click', (e) => {
                const backBtn = e.target.closest('.lyt_submenu_back');
                if (backBtn) {
                    e.stopPropagation();
                    this.hideAllSubmenus();
                    this.showMainMenu();
                }
            });
        
            // ----- Speed Submenu Actions (FIX: removed e.stopPropagation()) -----
            this.dom.speedMenu.addEventListener('click', (e) => {
                // e.stopPropagation(); // <-- REMOVED to allow back button events to bubble
                const option = e.target.closest('.lyt_speed_option');
                if (!option) return;
                const speed = parseFloat(option.dataset.speed);
                this.setPlaybackSpeed(speed);
                this.closeAllMenus();
            });
            
            // ----- Subtitles Submenu Actions (FIX: removed e.stopPropagation()) -----
            this.dom.subtitlesMenu.addEventListener('click', (e) => {
                // e.stopPropagation(); // <-- REMOVED
                const option = e.target.closest('.lyt_sub_option');
                if (!option) return;
                const trackIndex = parseInt(option.dataset.track);
                this.setSubtitleTrack(trackIndex);
                this.closeAllMenus();
            });
        
            this.dom.subtitlesBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (this.video.textTracks.length === 0) return;
                if (this.currentTrackIndex >= 0) {
                    this.setSubtitleTrack(-1);
                } else {
                    const trackToEnable = this.lastSelectedTrackIndex >= 0 ? this.lastSelectedTrackIndex : this.getPreferredSubtitleTrack();
                    this.setSubtitleTrack(trackToEnable >= 0 ? trackToEnable : 0);
                }
            });
        
            // Context Menu
            this.wrapper.addEventListener('contextmenu', (e) => {
                if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
                    e.preventDefault();
                    return;
                }
                e.preventDefault();
                this.showContextMenu(e.clientX, e.clientY);
            });
        
            this.dom.contextMenu.addEventListener('click', (e) => {
                const item = e.target.closest('.lyt_ctx_item');
                if (!item) return;
                
                const action = item.dataset.action;
                if (action === 'copy-url') {
                    this.copyVideoUrl();
                } else if (action === 'copy-url-time') {
                    this.copyVideoUrlWithTime();
                } else if (action === 'loop') {
                    this.isLooping = !this.isLooping;
                    this.video.loop = this.isLooping;
                    const loopBtn = this.dom.contextMenu.querySelector('[data-action="loop"]');
                    if (loopBtn) {
                        loopBtn.textContent = this.isLooping ? `✓ ${this._t('loop')}` : this._t('loop');
                    }
                    this.showToast(this.isLooping ? this._t('loopOn') : this._t('loopOff'));
                    return;
                } else if (action === 'stats') {
                    this.toggleStatsOverlay();
                }
                this.closeContextMenu();
            });
        
            // Close menus on outside click
            document.addEventListener('click', (e) => {
                if (!this.wrapper.contains(e.target)) {
                    this.closeAllMenus();
                    this.closeContextMenu();
                }
            });
            
            // Video click for non‑touch devices
            if (!('ontouchstart' in window || navigator.maxTouchPoints > 0)) {
                this.video.addEventListener('click', () => {
                    this.video.paused ? this.video.play() : this.video.pause();
                });
            }
        
            // Close menus on video/progress interaction
            this.video.addEventListener('click', () => {
                this.closeAllMenus();
                this.closeContextMenu();
            });
            this.dom.progressContainer.addEventListener('mousedown', () => {
                this.closeAllMenus();
                this.closeContextMenu();
            });
            
            // Keyboard shortcuts
            document.addEventListener('keydown', (e) => this.handleKeyboard(e));
            
            // Fullscreen change event
            document.addEventListener('fullscreenchange', () => this.onFullScreenChange());
            
            // Auto-hide controls
            this.setupAutoHide();
            
            // Subtitle cue change listener
            this.video.textTracks.addEventListener('change', () => {
                this.updateSubtitlesDisplay();
            });
        
            // Continuously update subtitles as the video plays
            this.video.addEventListener('timeupdate', () => {
                this.updateSubtitlesDisplay();
            });
        
            // Poster click to play
            if (this.dom.posterOverlay) {
                this.dom.posterOverlay.addEventListener('click', () => {
                    this.video.play();
                    const logoOverlay = document.querySelector('.video-wrapper .logo-overlay');
                    if (logoOverlay) {
                        logoOverlay.style.display = 'none';
                    }
                });
            }

            // ===== RECOMMENDATION SYSTEM EVENT BINDINGS =====

            // Trigger recommendation after playback reaches threshold
            this.video.addEventListener('timeupdate', () => {
                // --- Check if popups are enabled ---
                if (!this._showRecommendationPopups) {
                    // If disabled, ensure any pending popup is hidden and reset state
                    if (this._recTriggered) {
                        this._recTriggered = false;
                        this.hideRecommendationPopup();
                    }
                    return;
                }

                if (this._recShownCount >= this._recMaxShows) return;
                if (this._recTriggered) return;
                // 45s cooldown after last dismissal
                if (this._recLastDismissTime && (Date.now() - this._recLastDismissTime < 45000)) return;

                const triggerTime = this._recTriggerTimes[Math.min(this._recShownCount, this._recTriggerTimes.length - 1)];
                if (this.video.currentTime >= triggerTime) {
                    this._recTriggered = true;
                    this.showRecommendationPopup();
                }
            });

            // Reset recommendation state on new source
            this.video.addEventListener('loadstart', () => {
                this._recTriggered = false;
                this._recShownCount = 0;
                this._recLastDismissTime = 0;
                this._recData = null;
                this._recThumbVisible = false;
                this.dom.recPopup.classList.remove('lyt_rec_slide_in');
                this.dom.recThumbnail.classList.remove('lyt_rec_thumb_show');
                // New source: clear the recommendation popup history
                this.hideRecHistoryPanel(true);
                this._endScreenShown = false;
                this.hideEndScreen();
                
                // If popups are disabled, make sure any existing popup is hidden
                if (!this._showRecommendationPopups) {
                    this.hideRecommendationPopup();
                    this._recTriggered = false;
                    this._recShownCount = 0;
                }
                
                // Reset endcards state
                this._endcardsFetched = false;
                this._endcardsData = [];
                this._endcardsShown = false;
                this.hideEndcards();
                // Fetch new endcards data
                this.fetchEndcardsData();
            });

            // Inside bindEvents(), in the 'ended' listener
            this.video.addEventListener('ended', () => {
                // Skip if looping is enabled
                if (this.isLooping) return;
                // Prevent multiple end-screen appearances
                if (this._endScreenShown) return;
                this._endScreenShown = true;

                this.hideRecommendationPopup();
                // Hide endcards if visible (they should have been hidden at end)
                this.hideEndcards();

                // Show end screen grid only if setting allows and autoplay is off
                const autoplaySettings = JSON.parse(localStorage.getItem('autoplaySettings') || '{}');
                if (!autoplaySettings.enabled && this._showEndScreenGrid) {
                    this.showEndScreen();
                }
            });

            // Hide the end screen grid when the video is replayed.
            // Replaying the same source (e.g. pressing Space after 'ended') does NOT
            // fire 'loadstart', so the grid would otherwise stay on screen.
            this.video.addEventListener('play', () => {
                if (this._endScreenShown) {
                    this.hideEndScreen();
                }
            });

            // Also hide it when the user seeks back into the video while it ended
            this.video.addEventListener('seeking', () => {
                if (this._endScreenShown && this.video.duration && this.video.currentTime < this.video.duration - 0.1) {
                    this.hideEndScreen();
                }
            });

            // Popup hover: pause dismiss timer
            this.dom.recPopup.addEventListener('mouseenter', () => {
                clearTimeout(this._recDismissTimer);
            });

            // Popup mouse leave: restart dismiss timer (only if thumbnail not visible)
            this.dom.recPopup.addEventListener('mouseleave', () => {
                if (!this._recThumbVisible) {
                    this.startRecDismissTimer();
                }
            });

            // Info button: toggle thumbnail
            this.dom.recInfoBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (this._recThumbVisible) {
                    this.hideRecommendationThumbnail();
                } else {
                    this.showRecommendationThumbnail();
                }
                this.startRecDismissTimer();
            });

            // Popup title click: open video
            this.dom.recTitle.addEventListener('click', (e) => {
                e.stopPropagation();
                if (this._recData) {
                    window.location.href = `video.html?src=${encodeURIComponent(this._recData.path)}`;
                }
            });

            // Thumbnail hover: pause dismiss timer
            this.dom.recThumbnail.addEventListener('mouseenter', () => {
                clearTimeout(this._recDismissTimer);
            });

            // Thumbnail mouse leave: restart dismiss timer
            this.dom.recThumbnail.addEventListener('mouseleave', () => {
                this.startRecDismissTimer();
            });

            // Thumbnail close button
            this.dom.recThumbClose.addEventListener('click', (e) => {
                e.stopPropagation();
                this.hideRecommendationThumbnail();
                this.startRecDismissTimer();
            });

            // Thumbnail image click: open video
            this.dom.recThumbImg.addEventListener('click', (e) => {
                e.stopPropagation();
                if (this._recData) {
                    window.location.href = `video.html?src=${encodeURIComponent(this._recData.path)}`;
                }
            });

            // Thumbnail title click: open video
            this.dom.recThumbTitle.addEventListener('click', (e) => {
                e.stopPropagation();
                if (this._recData) {
                    window.location.href = `video.html?src=${encodeURIComponent(this._recData.path)}`;
                }
            });

            // History button: toggle the horizontal panel of shown popups
            this.dom.recHistoryBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleRecHistoryPanel();
            });

            // History panel item click: open that recommended video
            this.dom.recHistoryPanel.addEventListener('click', (e) => {
                const item = e.target.closest('.lyt_rec_history_item');
                if (!item) return;
                e.stopPropagation();
                const path = decodeURIComponent(item.dataset.path || '');
                if (path) {
                    window.location.href = `video.html?src=${encodeURIComponent(path)}`;
                }
            });

            // ===== END SCREEN EVENT BINDINGS =====

            // End screen close button
            this.dom.endClose.addEventListener('click', (e) => {
                e.stopPropagation();
                this.hideEndScreen();
            });

            // End screen grid item click
            this.dom.endGrid.addEventListener('click', (e) => {
                const item = e.target.closest('.lyt_end_item');
                if (!item) return;
                e.stopPropagation();
                const index = parseInt(item.dataset.index);
                if (this._endScreenData && this._endScreenData[index]) {
                    window.location.href = `video.html?src=${encodeURIComponent(this._endScreenData[index].path)}`;
                }
            });
        }

        // ----- Endcards handler (called on timeupdate) -----
        handleEndcards() { // THIS IS LINE 3883
            const duration = this._getEffectiveDuration();
            if (!duration || !isFinite(duration) || duration < 20) {
                this.hideEndcards();
                return;
            }
        
            const current = this.video.currentTime;
            const isInWindow = current >= duration - 20 && current < duration;
        
            if (isInWindow) {
                // If we haven't shown yet, try to show
                if (!this._endcardsShown) {
                    // If data is not yet fetched, fetch it now (with retries)
                    if (!this._endcardsFetched || this._endcardsData.length === 0) {
                        console.log('[LYT] Endcards window entered, fetching data now...');
                        this.fetchEndcardsData(3);
                        // We'll try again on next timeupdate after fetch
                        return;
                    }
                    // Data is ready, show them
                    this.showEndcards();
                }
            } else {
                if (this._endcardsShown) {
                    this.hideEndcards();
                }
            }
        }

        // ===== RECOMMENDATION SYSTEM METHODS =====

        /**
         * Extract the current channel name from the video source URL.
         */
        getCurrentChannel() {
            const p = this.getCurrentVideoPath();
            if (!p) return null;
            return p.split('/')[0];
        }

        /**
         * Extract the full current video path from the video source URL.
         * Handles both direct /videos/ playback and /transcode/<h>/ streaming.
         */
        getCurrentVideoPath() {
            try {
                if (!this.video.currentSrc) return null;
                const url = new URL(this.video.currentSrc, window.location.origin);
                const p = decodeURIComponent(url.pathname);
                const m = p.match(/^\/transcode\/\d+\/(.+)$/);
                if (m) return m[1];
                return p.replace(/^\/videos\//, '');
            } catch (e) {
                return null;
            }
        }

        /**
         * Fetch a random video from the same channel (excluding the current video).
         */
        async fetchChannelRecommendation() {
            const channel = this.getCurrentChannel();
            if (!channel) return null;

            try {
                const response = await fetch(`/channel-random-videos/${encodeURIComponent(channel)}?limit=5`);
                if (!response.ok) return null;

                const videos = await response.json();
                const currentPath = this.getCurrentVideoPath();

                // Filter out the currently playing video
                const filtered = videos.filter(v => v.path !== currentPath);
                if (filtered.length === 0) return null;

                // Pick a random one
                return filtered[Math.floor(Math.random() * filtered.length)];
            } catch (e) {
                return null;
            }
        }

        /**
         * Build the thumbnail URL from a video path.
         */
        buildThumbnailUrl(videoPath) {
            const pathParts = videoPath.split('/');
            const channel = pathParts[0];

            if (pathParts.length > 2) {
                // Channel/Playlist/Video structure
                const playlist = pathParts[1];
                const videoName = pathParts[pathParts.length - 1].replace(/\.(mp4|mp3|mkv|avi|mov|wmv|flv|webm)$/i, '');
                return `/thumbnails/${encodeURIComponent(channel)}/${encodeURIComponent(playlist)}/${encodeURIComponent(videoName)}.jpg`;
            } else {
                // Channel/Video structure
                const videoName = pathParts[pathParts.length - 1].replace(/\.(mp4|mp3|mkv|avi|mov|wmv|flv|webm)$/i, '');
                return `/thumbnails/${encodeURIComponent(channel)}/${encodeURIComponent(videoName)}.jpg`;
            }
        }

        /**
         * Show the recommendation popup (slide in from right).
         */
        async showRecommendationPopup() {
            // If popups are disabled, do nothing
            if (!this._showRecommendationPopups) return;

            const video = await this.fetchChannelRecommendation();
            if (!video) {
                // Fetch failed or no other videos in channel — don't retry this trigger
                this._recTriggered = false;
                this._recShownCount++;
                return;
            }

            this._recData = video;

            // Set popup content
            this.dom.recTitle.textContent = video.displayName;

            // Set thumbnail data
            this.dom.recThumbImg.src = this.buildThumbnailUrl(video.path);
            this.dom.recThumbTitle.textContent = video.displayName;

            // Record this popup so it can be reopened from the history button
            this._recordRecommendation(video);

            // Slide in
            this.dom.recPopup.classList.add('lyt_rec_slide_in');

            // Start 8-second auto-dismiss timer
            this.startRecDismissTimer();
        }

        /**
         * Start (or restart) the 8-second auto-dismiss timer.
         */
        startRecDismissTimer() {
            clearTimeout(this._recDismissTimer);
            this._recDismissTimer = setTimeout(() => {
                this.hideRecommendationPopup();
            }, 8000);
        }

        /**
         * Hide the recommendation popup (slide out to right).
         */
        hideRecommendationPopup() {
            clearTimeout(this._recDismissTimer);
            this.dom.recPopup.classList.remove('lyt_rec_slide_in');
            this.hideRecommendationThumbnail();

            // Once a popup has collapsed, keep an encircled i button in the top
            // right (while the player UI is visible) to reopen the popup(s)
            if (this._recHistory.length > 0) {
                this.dom.recHistoryBtn.classList.add('lyt_has_history');
            }

            // Track dismissal and allow next recommendation
            this._recTriggered = false;
            this._recShownCount++;
            this._recLastDismissTime = Date.now();
        }

        /**
         * Show the thumbnail card below the popup bar.
         */
        showRecommendationThumbnail() {
            if (!this._recData) return;
            this._recThumbVisible = true;
            this.dom.recThumbnail.classList.add('lyt_rec_thumb_show');
        }

        /**
         * Hide the thumbnail card.
         */
        hideRecommendationThumbnail() {
            this._recThumbVisible = false;
            this.dom.recThumbnail.classList.remove('lyt_rec_thumb_show');
        }

        /**
         * Record a shown recommendation popup in the history (deduped by path)
         * and rebuild the history panel.
         */
        _recordRecommendation(video) {
            if (!video || !video.path) return;
            if (this._recHistory.some(item => item.path === video.path)) return;
            this._recHistory.push({
                path: video.path,
                title: video.displayName || video.path,
                thumbUrl: this.buildThumbnailUrl(video.path)
            });
            this._renderRecHistoryPanel();
        }

        /**
         * Rebuild the horizontal history panel from _recHistory.
         */
        _renderRecHistoryPanel() {
            const escapeHtml = (s) => String(s)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');

            this.dom.recHistoryPanel.innerHTML = this._recHistory.map(item => `
                <div class="lyt_rec_history_item" data-path="${encodeURIComponent(item.path)}" title="${escapeHtml(item.title)}">
                    <img src="${item.thumbUrl}" alt="">
                    <div class="lyt_rec_history_item_text">
                        <span class="lyt_rec_prefix">Recommended: </span><span class="lyt_rec_title">${escapeHtml(item.title)}</span>
                    </div>
                </div>
            `).join('');
        }

        /**
         * Show/hide the horizontal panel of previously shown popups.
         */
        toggleRecHistoryPanel() {
            if (this._recHistory.length === 0) return;
            this._recHistoryOpen = !this._recHistoryOpen;
            this.dom.recHistoryPanel.classList.toggle('lyt_rec_history_show', this._recHistoryOpen);
        }

        /**
         * Hide the history panel (and clear the history, used on new source).
         */
        hideRecHistoryPanel(clearHistory = false) {
            this._recHistoryOpen = false;
            this.dom.recHistoryPanel.classList.remove('lyt_rec_history_show');
            if (clearHistory) {
                this._recHistory = [];
                this.dom.recHistoryPanel.innerHTML = '';
                this.dom.recHistoryBtn.classList.remove('lyt_has_history');
            }
        }

        /**
         * Fetch 12 recommended videos for the end screen grid.
         * Uses a dedicated endpoint to ensure different results from the sidebar.
         */
        async fetchEndScreenRecommendations() {
            const currentPath = this.getCurrentVideoPath();
            try {
                const response = await fetch(`/endscreen-recommendations?video=${encodeURIComponent(currentPath || '')}&limit=12`);
                if (!response.ok) return null;
                const videos = await response.json();
                if (!videos || videos.length === 0) return null;
                return videos;
            } catch (e) {
                return null;
            }
        }

        /**
         * Show the 4x3 end screen grid overlay with staggered pop‑up animation.
         */
        async showEndScreen() {
            if (!this._showEndScreenGrid) return;
            // Check if autoplay is enabled - if so, do not show grid (autoplay will handle)
            const autoplaySettings = JSON.parse(localStorage.getItem('autoplaySettings') || '{}');
            if (autoplaySettings.enabled) {
                // Autoplay is on, so we shouldn't show the grid
                return;
            }

            const videos = await this.fetchEndScreenRecommendations();
            if (!videos || videos.length === 0) return;
        
            this._endScreenData = videos;
        
            let html = '';
            videos.forEach((video, index) => {
                const thumbUrl = this.buildThumbnailUrl(video.path);
                html += `
                    <div class="lyt_end_item" data-index="${index}">
                        <img src="${thumbUrl}" alt="" loading="lazy">
                        <div class="lyt_end_item_title">${video.displayName || ''}</div>
                    </div>
                `;
            });
        
            this.dom.endGrid.innerHTML = html;
            this.dom.endScreen.classList.add('lyt_end_show');
            // Black out the video behind the grid
            this.video.style.backgroundColor = '#000000';
        
            // Staggered animation: each item gets a delay based on row+col
            const items = this.dom.endGrid.querySelectorAll('.lyt_end_item');
            const cols = 4;
            items.forEach((item, index) => {
                const row = Math.floor(index / cols);
                const col = index % cols;
                const delay = (row + col) * 0.08; // seconds, adjust as desired
                item.style.animationDelay = `${delay}s`;
            });
        }

        /**
         * Hide the end screen grid overlay.
         */
        hideEndScreen() {
            this.dom.endScreen.classList.remove('lyt_end_show');
            // Reset so the grid can be triggered again after a replay
            this._endScreenShown = false;
        }

        // ===== END RECOMMENDATION SYSTEM =====

        hideAllSubmenus() {
            if(this.dom.speedMenu) this.dom.speedMenu.classList.remove('lyt_show');
            if(this.dom.subtitlesMenu) this.dom.subtitlesMenu.classList.remove('lyt_show');
            if(this.dom.qualityMenu) this.dom.qualityMenu.classList.remove('lyt_show');
            if(this.dom.equalizerMenu) this.dom.equalizerMenu.classList.remove('lyt_show');
        }
        
        hideMainMenu() {
            if(this.dom.mainMenuContent) this.dom.mainMenuContent.style.display = 'none';
        }
        
        showMainMenu() {
            if(this.dom.mainMenuContent) this.dom.mainMenuContent.style.display = '';
        }
        
        hidePoster() {
            if (!this._hasPlayedOnce && this.dom.posterOverlay) {
                this._hasPlayedOnce = true;
                this.dom.posterOverlay.classList.add('lyt_hidden');
            }
        }
        
        setupAutoHide() {
            const showControls = () => {
                this.wrapper.classList.add('lyt_active');
                this.dom.controls.classList.add('lyt_controls_visible');
                clearTimeout(this._hideTimer);
                if (!this.video.paused) {
                    this._hideTimer = setTimeout(() => {
                        this.wrapper.classList.remove('lyt_active');
                        this.dom.controls.classList.remove('lyt_controls_visible');
                    }, 3000);
                }
            };
            // Expose so keyboard shortcuts (seek/rewind) can trigger the UI, just like mouse movement.
            this._showControls = showControls;
            
            const hideControls = () => {
                if (!this.video.paused) {
                    clearTimeout(this._hideTimer);
                    this.wrapper.classList.remove('lyt_active');
                    this.dom.controls.classList.remove('lyt_controls_visible');
                }
            };

            const handleMouseMove = (e) => {
                if (this.isFullScreen && (e.clientX <= 10 || e.clientX >= window.innerWidth - 10)) {
                    hideControls();
                    return;
                }
                showControls();
            };
            
            this.wrapper.addEventListener('mousemove', handleMouseMove);
            this.wrapper.addEventListener('mouseenter', showControls);
            this.wrapper.addEventListener('mouseleave', hideControls);
            this.wrapper.addEventListener('touchstart', showControls);
            this.video.addEventListener('play', showControls);
            this.video.addEventListener('pause', showControls);

            // Keep UI visible before initial video play
            if (!this._hasPlayedOnce) {
                showControls();
                const onFirstPlay = () => {
                    this.video.removeEventListener('play', onFirstPlay);
                };
                this.video.addEventListener('play', onFirstPlay);
            }
        }
        
        toggleMenu(menu) {
            const isOpen = menu.classList.contains('lyt_show');
            this.closeAllMenus();
            if (!isOpen) {
                menu.classList.add('lyt_show');
                if(menu === this.dom.settingsMenu) {
                    this.dom.settingsBtn.classList.add('lyt_open');
                    this.showMainMenu(); // Always reset to main menu when opening settings
                }
            } else {
                 if(menu === this.dom.settingsMenu) {
                    this.dom.settingsBtn.classList.remove('lyt_open');
                }
            }
        }
        
        closeAllMenus() {
            this.dom.settingsMenu.classList.remove('lyt_show');
            this.dom.settingsBtn.classList.remove('lyt_open');
            this.hideAllSubmenus();
            this.showMainMenu();
        }

        showContextMenu(clientX, clientY) {
            this.closeContextMenu(); 
            
            const menu = this.dom.contextMenu;
            menu.classList.add('lyt_show');
            
            const wrapperRect = this.wrapper.getBoundingClientRect();
            const menuRect = menu.getBoundingClientRect();
            
            let x = clientX - wrapperRect.left;
            let y = clientY - wrapperRect.top;
            
            if (x + menuRect.width > wrapperRect.width) {
                x = wrapperRect.width - menuRect.width;
            }
            if (y + menuRect.height > wrapperRect.height) {
                y = wrapperRect.height - menuRect.height;
            }
            
            x = Math.max(0, x);
            y = Math.max(0, y);
            
            menu.style.left = `${x}px`;
            menu.style.top = `${y}px`;
        }

        closeContextMenu() {
            this.dom.contextMenu.classList.remove('lyt_show');
        }

        updatePlayPauseBtn(isPlaying) {
            this.dom.playBtn.innerHTML = isPlaying ? SVG.pause : SVG.play;
            this.dom.playBtn.setAttribute('aria-label', isPlaying ? 'Pause' : 'Play');
        }

        updateCenterPlayBtn(isPlaying) {
            if (!this.dom.centerPlayBtn) return;
            const icon = this.dom.centerPlayBtn.querySelector('.lyt_center_play_icon');
            if (icon) {
                icon.innerHTML = isPlaying ? SVG.pause : SVG.play;
            }
        }

        showCenterAnimation(type) {
            const existing = this.wrapper.querySelector('.lyt_center_anim');
            if (existing) existing.remove();

            const icon = type === 'play' ? SVG.play : SVG.pause;
            
            const anim = document.createElement('div');
            anim.className = 'lyt_center_anim';
            anim.innerHTML = `
                <div class="lyt_center_bg"></div>
                <div class="lyt_center_icon">${icon}</div>
            `;
            
            this.wrapper.appendChild(anim);

            void anim.offsetWidth;
            
            anim.classList.add('lyt_show');

            setTimeout(() => {
                anim.classList.remove('lyt_show');
                setTimeout(() => anim.remove(), 300); 
            }, 400);
        }

        showSeekAnimation(direction) {
            const existing = this.wrapper.querySelector('.lyt_seek_anim');
            if (existing) existing.remove();
        
            const rewindSvg = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 18V6l-8.5 6 8.5 6zm.5-6l8.5 6V6l-8.5 6z"/></svg>';
            const forwardSvg = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z"/></svg>';
        
            const icon = direction === 'left' ? rewindSvg : forwardSvg;
        
            const anim = document.createElement('div');
            anim.className = `lyt_seek_anim lyt_seek_${direction}`;
            anim.innerHTML = `
                <div class="lyt_seek_ripple lyt_seek_ripple_1"></div>
                <div class="lyt_seek_ripple lyt_seek_ripple_2"></div>
                <div class="lyt_seek_icon">${icon}</div>
            `;
        
            this.wrapper.appendChild(anim);
        
            void anim.offsetWidth;
            anim.classList.add('lyt_seek_show');
        
            setTimeout(() => {
                anim.remove();
            }, 650);
        }

        _getEffectiveDuration() {
            const d = this.video.duration;
            if (isFinite(d) && d > 0) return d;
            if (this._knownDuration && isFinite(this._knownDuration)) return this._knownDuration;
            return 0;
        }

        updateTime() {
            // Prevent the progress bar from fighting the user while they are actively dragging it
            if (this._seeking) return;

            let current = this.video.currentTime;
            let duration = this.video.duration;

            // Handle live-transcode offset
            if (this._transcodeOffset > 0 && !this._isCacheBacked()) {
                current += this._transcodeOffset;
                if (isFinite(duration)) {
                    duration += this._transcodeOffset;
                }
            }

            // Fallback to known duration if the stream reports Infinity/NaN (e.g., live transcodes)
            if (!isFinite(duration) || isNaN(duration)) {
                duration = this._knownDuration || 0;
            }

            // Update the time display text
            if (this.dom.timeDisplay) {
                // Wrapped the current time in a span so it can be targeted by CSS
                this.dom.timeDisplay.innerHTML = `<span class="lyt-time-current">${formatTime(current)}</span> / ${formatTime(duration)}`;
            }

            // Update the progress bar fill width
            if (duration > 0) {
                const percent = (current / duration) * 100;
                if (this.dom.progressPlayed) {
                    this.dom.progressPlayed.style.width = `${percent}%`;
                }
            }
        }

        updateBuffer() {
            if (this.video.buffered.length === 0) return;
            const streamEnd = this.video.buffered.end(this.video.buffered.length - 1);
            const absoluteEnd = this._transcodeOffset + streamEnd;
            const duration = this._getEffectiveDuration() || 1;
            this.dom.bufferBar.style.width = `${Math.min(100, (absoluteEnd / duration) * 100)}%`;
        }

        showLoader(show) {
            this.dom.loading.style.display = show ? 'flex' : 'none';
        }

        toggleMute() {
            if (this.video.muted || this.video.volume === 0) {
                this.video.muted = false;
                this.video.volume = this._lastVolume || 0.5;
                this.isMuted = false;
            } else {
                this._lastVolume = this.video.volume;
                this.video.muted = true;
                this.isMuted = true;
            }
            this.updateVolumeIcon();
        }

        // ----- NEW: Helper to get volume icon SVG based on volume level -----
        _getVolumeIcon(vol) {
            if (this.video.muted || vol === 0) return SVG.volumeMute;
            if (vol < 0.4) return SVG.volumeLow;
            if (vol < 0.7) return SVG.volumeMedium;
            return SVG.volumeHigh;
        }

        // ----- UPDATED: Use _getVolumeIcon -----
        updateVolumeIcon() {
            const vol = this.video.muted ? 0 : this.video.volume;
            this.dom.volumeBtn.innerHTML = this._getVolumeIcon(vol);
            const percent = vol * 100;
            if(this.dom.volumeFill) {
                this.dom.volumeFill.style.width = `${percent}%`;
            }
        }

        // ----- NEW: Show any icon in centre with dark grey circle -----
        showCenterIcon(iconHtml) {
            const existing = this.wrapper.querySelector('.lyt_center_anim');
            if (existing) existing.remove();

            const anim = document.createElement('div');
            anim.className = 'lyt_center_anim';
            anim.innerHTML = `
                <div class="lyt_center_bg"></div>
                <div class="lyt_center_icon">${iconHtml}</div>
            `;
            this.wrapper.appendChild(anim);
            void anim.offsetWidth;
            anim.classList.add('lyt_show');

            setTimeout(() => {
                anim.classList.remove('lyt_show');
                setTimeout(() => anim.remove(), 300);
            }, 400);
        }

        // ----- Show volume icon in centre -----
        showVolumeAnimation(vol) {
            const icon = this._getVolumeIcon(vol);
            this.showCenterIcon(icon);
        }
        
        setPlaybackSpeed(speed) {
            this.currentSpeed = speed;
            this.video.playbackRate = speed;
            this.dom.speedMenu.querySelectorAll('.lyt_speed_option').forEach(opt => {
                opt.classList.toggle('lyt_active', parseFloat(opt.dataset.speed) === speed);
            });
            this.updateMainMenuValues();
        }

        // ----- Live transcoding: switch between original and lower resolutions -----
        async switchQuality(targetHeight) {
            console.log('[LYT] switchQuality ->', targetHeight);

            const currentPath = this.getCurrentVideoPath();
            console.log('[LYT] currentPath =', currentPath);
            if (!currentPath) {
                console.warn('[LYT] switchQuality: currentPath null, aborting');
                return;
            }
            if (!this._originalVideoSrc) {
                this._originalVideoSrc = this.video.currentSrc || this.video.src;
            }

            // Capture known duration before we leave the original source —
            // the transcoded fMP4 stream won't report one.
            if (isFinite(this.video.duration) && this.video.duration > 0) {
                this._knownDuration = this.video.duration;
            }

            const currentTime = this.video.currentTime;
            const wasPlaying = !this.video.paused;

            this._pendingSeekTime = currentTime;
            this._pendingPlay     = wasPlaying;
            this._pendingVolume   = this.video.volume;
            this._pendingMuted    = this.video.muted;
            this._pendingSpeed    = this.video.playbackRate;
            this._cachedCodec     = null;

            let newSrc;
            if (targetHeight === 0) {
                newSrc = this._originalVideoSrc;
                this._activeTranscodeHeight = null;
                this._transcodeOffset = 0;
            } else {
                const encodedPath = currentPath.split('/').map(p => encodeURIComponent(p)).join('/');
                // Preserve mid-stream position when changing quality after a seek.
                const keepOffset = Math.floor(this._transcodeOffset);
                const query = keepOffset > 0 ? `?start=${keepOffset}` : '';
                newSrc = `/transcode/${targetHeight}/${encodedPath}${query}`;
                this._activeTranscodeHeight = targetHeight;
                // this._transcodeOffset stays as-is
            }
            console.log('[LYT] switching source to:', newSrc);

            const sourceEl = this.video.querySelector('source');
            if (sourceEl) sourceEl.src = newSrc;
            else this.video.src = newSrc;

            this.showLoader(true);
            this.video.load();
            this.buildQualityMenu();
        }

        /**
         * True if the current source supports native seeking
         * (original file, or a cache-served transcode with Range support).
         * False while live-streaming an uncached transcode.
         */
        _isCacheBacked() {
            if (this._activeTranscodeHeight === null) return true;
            const dur = this._getEffectiveDuration();
            if (dur <= 0) return false;
            const seekable = this.video.seekable;
            if (!seekable || seekable.length === 0) return false;
            return seekable.end(seekable.length - 1) >= dur - 1;
        }

        /**
         * Seek to an absolute position in the video timeline.
         * Uses native seek when possible; otherwise restarts the transcode
         * at that position (streaming-only, no cache write).
         */
        async _seekToAbsolute(absoluteTime) {
            const dur = this._getEffectiveDuration();
            if (dur > 0) absoluteTime = Math.max(0, Math.min(dur, absoluteTime));
            else absoluteTime = Math.max(0, absoluteTime);

            if (this._isCacheBacked()) {
                this.video.currentTime = absoluteTime;
                return;
            }

            const streamTime = absoluteTime - this._transcodeOffset;
            const buf = this.video.buffered;
            if (buf.length > 0) {
                const bufStart = buf.start(0);
                const bufEnd = buf.end(buf.length - 1);
                if (streamTime >= bufStart && streamTime <= bufEnd) {
                    this.video.currentTime = streamTime;
                    return;
                }
            }
            await this._restartTranscodeAt(absoluteTime);
        }

        /**
         * Kill the current transcode stream and restart ffmpeg at the given
         * absolute video position. Cache is not written for this stream.
         */
        async _restartTranscodeAt(absoluteTime) {
            if (this._activeTranscodeHeight === null) return;
            const currentPath = this.getCurrentVideoPath();
            if (!currentPath) return;

            const wasPlaying = !this.video.paused;
            this._pendingPlay = wasPlaying;
            this._pendingVolume = this.video.volume;
            this._pendingMuted = this.video.muted;
            this._pendingSpeed = this.video.playbackRate;
            this._pendingSeekTime = 0;  // start of new stream = absoluteTime

            const target = Math.floor(absoluteTime);
            this._transcodeOffset = target;

            const encodedPath = currentPath.split('/').map(p => encodeURIComponent(p)).join('/');
            const newSrc = `/transcode/${this._activeTranscodeHeight}/${encodedPath}?start=${target}`;

            const sourceEl = this.video.querySelector('source');
            if (sourceEl) sourceEl.src = newSrc;
            else this.video.src = newSrc;

            this.showLoader(true);
            this.video.load();
        }

        updateMainMenuValues() {
            if (!this.dom.mainMenuContent) return;

            // 1. Speed
            const speedVal = this.currentSpeed === 1 ? 'Normal' : this.currentSpeed + 'x';
            const speedEl = this.dom.mainMenuContent.querySelector('.lyt_opt_speed .lyt_menu_value');
            if (speedEl) speedEl.textContent = speedVal;

            // 2. Subtitles
            let subsVal = 'Off';
            if (this.currentTrackIndex >= 0) {
                const track = this.video.textTracks[this.currentTrackIndex];
                subsVal = track ? (track.label || track.language || 'On') : 'On';
            }
            const subsEl = this.dom.mainMenuContent.querySelector('.lyt_opt_subs .lyt_menu_value');
            if (subsEl) subsEl.textContent = subsVal;

            // 3. Quality
            let h = this.video.videoHeight || 0;
            let qualVal = 'Auto';
            if (h >= 2160) qualVal = '2160p';
            else if (h >= 1440) qualVal = '1440p';
            else if (h >= 1080) qualVal = '1080p';
            else if (h >= 720) qualVal = '720p';
            else if (h >= 480) qualVal = '480p';
            else if (h > 0) qualVal = h + 'p';
            const qualEl = this.dom.mainMenuContent.querySelector('.lyt_opt_quality .lyt_menu_value');
            if (qualEl) qualEl.textContent = qualVal;

            // 4. Ambient Switch
            const ambientSwitch = this.dom.mainMenuContent.querySelector('.lyt_opt_ambient .lyt_toggle_switch');
            if (ambientSwitch) {
                ambientSwitch.classList.toggle('lyt_on', this._ambientEnabled);
            }
        }

        setSubtitleTrack(trackIndex) {
            // Check if the selected track actually has content (not just an empty WEBVTT file)
            if (trackIndex >= 0) {
                const track = this.video.textTracks[trackIndex];
                if (!track || !this.hasTrackContent(track)) {
                    // Track exists but has no content - treat as if no subtitles available
                    this.currentTrackIndex = -1;
                    this.subtitlesEnabled = false;
                    this.dom.subtitlesBtn.style.opacity = '0.6';
                    this.dom.subtitlesMenu.querySelectorAll('.lyt_sub_option').forEach(opt => {
                        opt.classList.toggle('lyt_active', parseInt(opt.dataset.track) === -1);
                    });
                    this.updateMainMenuValues();
                    this.dom.subtitlesDisplay.innerHTML = '';
                    return;
                }
            }
        
            this.currentTrackIndex = trackIndex;
            const tracks = this.video.textTracks;
            
            for (let i = 0; i < tracks.length; i++) {
                if (i !== trackIndex) {
                    tracks[i].mode = 'hidden';
                }
            }
            
            if (trackIndex >= 0 && tracks[trackIndex]) {
                tracks[trackIndex].mode = 'hidden'; // LYT overlay only; no browser captions
                const trackElements = this.video.querySelectorAll('track');
                if (trackElements[trackIndex] && trackElements[trackIndex].kind === 'metadata') {
                    trackElements[trackIndex].kind = 'subtitles';
                }
                
                // Remember this track for the next time C is pressed!
                this.lastSelectedTrackIndex = trackIndex;
            }
            
            this.subtitlesEnabled = trackIndex >= 0;
            this.dom.subtitlesBtn.style.opacity = this.subtitlesEnabled ? '1' : '0.6';
            
            this.dom.subtitlesMenu.querySelectorAll('.lyt_sub_option').forEach(opt => {
                opt.classList.toggle('lyt_active', parseInt(opt.dataset.track) === trackIndex);
            });
            
            if (!this.subtitlesEnabled) {
                this.dom.subtitlesDisplay.innerHTML = '';
            } else {
                this.updateSubtitlesDisplay();
            }

            // Keep the gear-menu value in sync (was stuck on "Off" before).
            this.updateMainMenuValues();
        }

        /**
         * Check if a text track has actual subtitle content (cues).
         * Empty WEBVTT files will have no cues even after loading.
         */
        hasTrackContent(track) {
            // Check if the track has cues already loaded
            if (track.cues && track.cues.length > 0) {
                return true;
            }
            
            // Check the track element's readyState - 2 means cues are loaded
            if (track.readyState === 2 && track.cues && track.cues.length > 0) {
                return true;
            }
            
            // If readyState is 0 (NONE) or 1 (LOADING), we can't be sure yet
            // We'll assume it might have content and let the cues load event handle it
            if (track.readyState < 2) {
                return true; // Optimistically assume content exists
            }
            
            // Track is loaded but has no cues - it's empty
            return false;
        }
        
        updateSubtitlesDisplay() {
            if (!this.subtitlesEnabled || this.currentTrackIndex < 0) {
                if (this.dom.subtitlesDisplay.innerHTML !== '') {
                    this.dom.subtitlesDisplay.innerHTML = '';
                }
                return;
            }
            
            const track = this.video.textTracks[this.currentTrackIndex];
            if (!track) return;
            
            const activeCues = track.activeCues;
            let html = '';
            
            if (activeCues && activeCues.length > 0) {
                for (let i = 0; i < activeCues.length; i++) {
                    const cue = activeCues[i];
                    html += `<span class="lyt_sub_text">${cue.text}</span><br>`;
                }
            }
            
            const currentHtml = this.dom.subtitlesDisplay.innerHTML;
            if (currentHtml !== html) {
                this.dom.subtitlesDisplay.innerHTML = html;
            }
        }

        handleSeekDrag(e) {
            e.preventDefault();
            this._seeking = true;
            const rect = this.dom.progressContainer.getBoundingClientRect();
            
            const calcPercent = (clientX) => {
                let x = clientX - rect.left;
                let percent = x / rect.width;
                return Math.max(0, Math.min(1, percent));
            };
            
            const startX = e.touches ? e.touches[0].clientX : e.clientX;
            const percent = calcPercent(startX);
            this.dom.progressPlayed.style.width = `${percent * 100}%`;

            const moveHandler = (ev) => {
                ev.preventDefault(); // Prevent page scrolling while dragging
                const moveX = ev.touches ? ev.touches[0].clientX : ev.clientX;
                const p = calcPercent(moveX);
                this.dom.progressPlayed.style.width = `${p * 100}%`;
            };
            
            const upHandler = (ev) => {
                const upX = ev.changedTouches ? ev.changedTouches[0].clientX : ev.clientX;
                const p = calcPercent(upX);
                const dur = this._getEffectiveDuration();
                if (dur > 0) {
                    this._seekToAbsolute(p * dur);
                }
                document.removeEventListener('mousemove', moveHandler);
                document.removeEventListener('mouseup', upHandler);
                document.removeEventListener('touchmove', moveHandler);
                document.removeEventListener('touchend', upHandler);
                this._seeking = false;
            };
            
            document.addEventListener('mousemove', moveHandler);
            document.addEventListener('mouseup', upHandler);
            document.addEventListener('touchmove', moveHandler, { passive: false });
            document.addEventListener('touchend', upHandler);
        }

        handleVolumeDrag(e) {
            e.preventDefault();
            const rect = this.dom.volumeBar.getBoundingClientRect();
            this.dom.volumeSliderWrap.classList.add('lyt_slider_visible');
            
            const calcVol = (clientX) => {
                let x = clientX - rect.left;
                let vol = x / rect.width;
                return Math.max(0, Math.min(1, vol));
            };

            const setVolume = (vol) => {
                this.video.volume = vol;
                if (vol > 0) {
                    this.video.muted = false;
                    this._lastVolume = vol;
                    this.isMuted = false;
                } else {
                    this.video.muted = true;
                    this.isMuted = true;
                }
                this.updateVolumeIcon();
            };

            const startX = e.touches ? e.touches[0].clientX : e.clientX;
            const initialVol = calcVol(startX);
            setVolume(initialVol);

            const moveHandler = (ev) => {
                ev.preventDefault(); // Prevent page scrolling while dragging
                const moveX = ev.touches ? ev.touches[0].clientX : ev.clientX;
                const v = calcVol(moveX);
                setVolume(v);
            };
            
            const upHandler = (ev) => {
                document.removeEventListener('mousemove', moveHandler);
                document.removeEventListener('mouseup', upHandler);
                document.removeEventListener('touchmove', moveHandler);
                document.removeEventListener('touchend', upHandler);
                this.dom.volumeSliderWrap.classList.remove('lyt_slider_visible');
            };
            
            document.addEventListener('mousemove', moveHandler);
            document.addEventListener('mouseup', upHandler);
            document.addEventListener('touchmove', moveHandler, { passive: false });
            document.addEventListener('touchend', upHandler);
        }

        // ----- UPDATED: handleKeyboard to show volume animation on up/down -----
        handleKeyboard(e) {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
            if (e.target.isContentEditable) return;
        
            // Number keys 0-9: seek to 0%-90% of the video
            if (e.key >= '0' && e.key <= '9' && !e.ctrlKey && !e.altKey && !e.metaKey) {
                e.preventDefault();
                const percent = parseInt(e.key, 10) / 10;
                if (this.video.duration && isFinite(this.video.duration)) {
                    this.video.currentTime = this.video.duration * percent;
                }
                return;
            }

            switch (e.key.toLowerCase()) {
                case ' ':
                case 'k':
                    e.preventDefault();
                    this.video.paused ? this.video.play() : this.video.pause();
                    break;
                case 'arrowleft':
                    e.preventDefault();
                    if (this._showControls) this._showControls();
                    if (e.ctrlKey) {
                        this.jumpToPreviousChapter();
                        this.showChapterSkipOverlay('left');
                    } else if (!this._isCacheBacked() && this.video.currentTime < 5 && this._transcodeOffset > 0) {
                        // At start of an offset stream — go back relative to the offset
                        this._seekToAbsolute(Math.max(0, this._transcodeOffset - 5));
                        this.showSeekAnimation('left');
                    } else {
                        this.video.currentTime -= 5;
                        this.showSeekAnimation('left');
                    }
                    break;
                case 'arrowright':
                    e.preventDefault();
                    if (this._showControls) this._showControls();
                    if (e.ctrlKey) {
                        this.jumpToNextChapter();
                        this.showChapterSkipOverlay('right');
                    } else {
                        this.video.currentTime += 5;  // seeking handler restarts if beyond buffer
                        this.showSeekAnimation('right');
                    }
                    break;
                case 'arrowup':
                    e.preventDefault();
                    const newVolUp = Math.min(1, this.video.volume + 0.05);
                    this.video.volume = newVolUp;
                    this.updateVolumeIcon();
                    this.showVolumeAnimation(newVolUp);
                    break;
                case 'arrowdown':
                    e.preventDefault();
                    const newVolDown = Math.max(0, this.video.volume - 0.05);
                    this.video.volume = newVolDown;
                    this.updateVolumeIcon();
                    this.showVolumeAnimation(newVolDown);
                    break;
                case 'f':
                    if (!this._allowFullscreen) break;
                    e.preventDefault();
                    this.toggleFullScreen();
                    break;
                case 'm':
                    e.preventDefault();
                    this.toggleMute();
                    break;
                case 'c':
                    e.preventDefault();
                    if (this.video.textTracks.length === 0) return;
                    if (this.currentTrackIndex >= 0) {
                        this.setSubtitleTrack(-1);
                    } else {
                        // Re-enable the last manually selected track, OR fall back to preference
                        const trackToEnable = this.lastSelectedTrackIndex >= 0 ? this.lastSelectedTrackIndex : this.getPreferredSubtitleTrack();
                        this.setSubtitleTrack(trackToEnable >= 0 ? trackToEnable : 0);
                    }
                    break;
                case 'j':
                    e.preventDefault();
                    this.video.currentTime -= 5;
                    this.showSeekAnimation('left');
                    break;
                case 'l':
                    e.preventDefault();
                    this.video.currentTime += 5;
                    this.showSeekAnimation('right');
                    break;
                case 'n':
                    if (e.shiftKey) {
                        this.video.dispatchEvent(new CustomEvent('lyt-skip'));
                    }
                    break;
                case '+':
                case '=':
                    e.preventDefault();
                    this.setPlayerUIScale(this._uiScale + this._uiScaleStep);
                    break;
                case '-':
                case '_':
                    e.preventDefault();
                    this.setPlayerUIScale(this._uiScale - this._uiScaleStep);
                    break;
            }
        }
        
        /**
         * Display the chapter name on the right side of the video for two seconds.
         */
        showChapterSkipOverlay(direction) {
            if (this.chapters.length === 0) return;

            const currentTime = this.video.currentTime;
            let currentChapter = null;

            for (let i = this.chapters.length - 1; i >= 0; i--) {
                if (this.chapters[i].time <= currentTime + 0.5) {
                    currentChapter = this.chapters[i];
                    break;
                }
            }

            if (!currentChapter) return;

            let overlay = this.wrapper.querySelector('.lyt_chapter_skip_overlay');
            if (!overlay) {
                overlay = document.createElement('div');
                overlay.className = 'lyt_chapter_skip_overlay';
                this.wrapper.appendChild(overlay);
            }

            overlay.textContent = currentChapter.title;

            // Apply direction class
            overlay.classList.remove('lyt_chapter_skip_left', 'lyt_chapter_skip_right');
            overlay.classList.add(direction === 'left' ? 'lyt_chapter_skip_left' : 'lyt_chapter_skip_right');

            // Reset animation and visibility
            overlay.classList.remove('lyt_chapter_skip_show');
            void overlay.offsetWidth; // Trigger reflow
            overlay.classList.add('lyt_chapter_skip_show');

            clearTimeout(this._chapterSkipTimer);
            this._chapterSkipTimer = setTimeout(() => {
                overlay.classList.remove('lyt_chapter_skip_show');
            }, 2000);
        }

        async copyVideoUrl() {
            const url = this.video.currentSrc || this.video.src;
            await this.copyToClipboard(url);
        }

        async copyVideoUrlWithTime() {
            let url = this.video.currentSrc || this.video.src;
            const separator = url.indexOf('?') >= 0 ? '&' : '?';
            const t = Math.floor(this.video.currentTime);
            const timestampUrl = `${url}${separator}t=${t}`;
            await this.copyToClipboard(timestampUrl);
        }

        async copyToClipboard(text) {
            try {
                await navigator.clipboard.writeText(text);
                this.showToast(this._t('linkCopied'));
            } catch (err) {
                const textArea = document.createElement("textarea");
                textArea.value = text;
                document.body.appendChild(textArea);
                textArea.select();
                try {
                    document.execCommand('copy');
                    this.showToast(this._t('linkCopied'));
                } catch (e) { 
                    console.error('Failed to copy', e); 
                }
                document.body.removeChild(textArea);
            }
        }

        showToast(message) {
            const existingToast = this.wrapper.querySelector('.lyt_copy_toast');
            if (existingToast) existingToast.remove();

            const toast = document.createElement('div');
            toast.className = 'lyt_copy_toast';
            toast.innerText = message;
            this.wrapper.appendChild(toast);

            requestAnimationFrame(() => {
                toast.classList.add('show');
            });

            setTimeout(() => {
                toast.classList.remove('show');
                setTimeout(() => toast.remove(), 300); 
            }, 1500);
        }

        toggleStatsOverlay() {
            let overlay = this.wrapper.querySelector('.lyt_stats_overlay');
        
            if (overlay) {
                // Remove drag event listeners
                if (this._statsDragState) {
                    overlay.removeEventListener('mousedown', this._statsDragState.onMouseDown);
                    overlay.removeEventListener('touchstart', this._statsDragState.onTouchStart);
                    document.removeEventListener('mousemove', this._statsDragState.moveHandler);
                    document.removeEventListener('mouseup', this._statsDragState.upHandler);
                    document.removeEventListener('touchmove', this._statsDragState.touchMoveHandler);
                    document.removeEventListener('touchend', this._statsDragState.touchEndHandler);
                    this._statsDragState = null;
                }
                overlay.remove();
                if (this._statsInterval) clearInterval(this._statsInterval);
                if (this._fpsFrameId) cancelAnimationFrame(this._fpsFrameId);
                return;
            }
        
            overlay = document.createElement('div');
            overlay.className = 'lyt_stats_overlay';
            overlay.style.position = 'absolute';
            overlay.style.pointerEvents = 'auto';
            overlay.style.cursor = 'move';
            overlay.style.userSelect = 'none';
            overlay.style.width = '280px'; // fixed width
        
            // Set initial position percentages (default 2% from top-left)
            const leftPct = parseFloat(overlay.dataset.leftPct) || 0.02;
            const topPct = parseFloat(overlay.dataset.topPct) || 0.02;
            overlay.dataset.leftPct = leftPct;
            overlay.dataset.topPct = topPct;
        
            this.wrapper.appendChild(overlay);
        
            // Apply position based on current wrapper size
            const applyPosition = () => {
                const wrapperRect = this.wrapper.getBoundingClientRect();
                const overlayRect = overlay.getBoundingClientRect();
                const maxX = wrapperRect.width - overlayRect.width;
                const maxY = wrapperRect.height - overlayRect.height;
                const left = Math.max(0, Math.min(leftPct * wrapperRect.width, maxX));
                const top = Math.max(0, Math.min(topPct * wrapperRect.height, maxY));
                overlay.style.left = left + 'px';
                overlay.style.top = top + 'px';
            };
            applyPosition();
        
            // Drag state
            const dragState = {
                isDragging: false,
                offsetX: 0,
                offsetY: 0,
                moveHandler: null,
                upHandler: null,
                touchMoveHandler: null,
                touchEndHandler: null,
                onMouseDown: null,
                onTouchStart: null
            };
            this._statsDragState = dragState;
        
            const onMouseDown = (e) => {
                if (e.target.closest('.lyt_stats_overlay') !== overlay) return;
                e.preventDefault();
                const rect = overlay.getBoundingClientRect();
                dragState.offsetX = e.clientX - rect.left;
                dragState.offsetY = e.clientY - rect.top;
                dragState.isDragging = true;
                document.addEventListener('mousemove', dragState.moveHandler);
                document.addEventListener('mouseup', dragState.upHandler);
            };
        
            const onTouchStart = (e) => {
                if (e.target.closest('.lyt_stats_overlay') !== overlay) return;
                e.preventDefault();
                const touch = e.touches[0];
                const rect = overlay.getBoundingClientRect();
                dragState.offsetX = touch.clientX - rect.left;
                dragState.offsetY = touch.clientY - rect.top;
                dragState.isDragging = true;
                document.addEventListener('touchmove', dragState.touchMoveHandler, { passive: false });
                document.addEventListener('touchend', dragState.touchEndHandler);
            };
        
            dragState.moveHandler = (e) => {
                if (!dragState.isDragging) return;
                e.preventDefault();
                const wrapperRect = this.wrapper.getBoundingClientRect();
                const overlayRect = overlay.getBoundingClientRect();
                let left = e.clientX - wrapperRect.left - dragState.offsetX;
                let top = e.clientY - wrapperRect.top - dragState.offsetY;
                const maxX = wrapperRect.width - overlayRect.width;
                const maxY = wrapperRect.height - overlayRect.height;
                left = Math.max(0, Math.min(left, maxX));
                top = Math.max(0, Math.min(top, maxY));
                overlay.style.left = left + 'px';
                overlay.style.top = top + 'px';
                // Update percentage values
                const newLeftPct = wrapperRect.width > 0 ? left / wrapperRect.width : 0;
                const newTopPct = wrapperRect.height > 0 ? top / wrapperRect.height : 0;
                overlay.dataset.leftPct = newLeftPct;
                overlay.dataset.topPct = newTopPct;
            };
        
            dragState.upHandler = () => {
                dragState.isDragging = false;
                document.removeEventListener('mousemove', dragState.moveHandler);
                document.removeEventListener('mouseup', dragState.upHandler);
            };
        
            dragState.touchMoveHandler = (e) => {
                if (!dragState.isDragging) return;
                e.preventDefault();
                const touch = e.touches[0];
                const wrapperRect = this.wrapper.getBoundingClientRect();
                const overlayRect = overlay.getBoundingClientRect();
                let left = touch.clientX - wrapperRect.left - dragState.offsetX;
                let top = touch.clientY - wrapperRect.top - dragState.offsetY;
                const maxX = wrapperRect.width - overlayRect.width;
                const maxY = wrapperRect.height - overlayRect.height;
                left = Math.max(0, Math.min(left, maxX));
                top = Math.max(0, Math.min(top, maxY));
                overlay.style.left = left + 'px';
                overlay.style.top = top + 'px';
                const newLeftPct = wrapperRect.width > 0 ? left / wrapperRect.width : 0;
                const newTopPct = wrapperRect.height > 0 ? top / wrapperRect.height : 0;
                overlay.dataset.leftPct = newLeftPct;
                overlay.dataset.topPct = newTopPct;
            };
        
            dragState.touchEndHandler = () => {
                dragState.isDragging = false;
                document.removeEventListener('touchmove', dragState.touchMoveHandler);
                document.removeEventListener('touchend', dragState.touchEndHandler);
            };
        
            overlay.addEventListener('mousedown', onMouseDown);
            overlay.addEventListener('touchstart', onTouchStart, { passive: false });
        
            dragState.onMouseDown = onMouseDown;
            dragState.onTouchStart = onTouchStart;
        
            // Store the overlay for reapply on fullscreen change
            this._statsOverlay = overlay;
        
            // Stats update logic
            const video = this.video;
            let fpsFrames = 0;
            let fpsLastTime = performance.now();
            let fpsCurrentValue = '...';
        
            const fpsLoop = () => {
                if (!document.body.contains(overlay)) {
                    cancelAnimationFrame(this._fpsFrameId);
                    return;
                }
                fpsFrames++;
                const now = performance.now();
                if (now >= fpsLastTime + 500) {
                    fpsCurrentValue = Math.round((fpsFrames * 1000) / (now - fpsLastTime));
                    fpsFrames = 0;
                    fpsLastTime = now;
                }
                this._fpsFrameId = requestAnimationFrame(fpsLoop);
            };
            this._fpsFrameId = requestAnimationFrame(fpsLoop);
        
            const updateStats = async () => {
                if (!video || !document.body.contains(overlay)) {
                    clearInterval(this._statsInterval);
                    if (this._fpsFrameId) cancelAnimationFrame(this._fpsFrameId);
                    return;
                }
        
                let html = '';
                html += this.createStatRow('Resolution', `${video.videoWidth} x ${video.videoHeight}`);
                html += this.createStatRow('FPS (Current)', `${fpsCurrentValue}`);
                const codec = await this.getCodecInfo();
                html += this.createStatRow('Codec', codec);
                let volStr = Math.round(video.volume * 100) + '%';
                if (video.muted || video.volume === 0) volStr += ' (Muted)';
                html += this.createStatRow('Volume', volStr);
                let speedVal = video.playbackRate.toFixed(2);
                if (speedVal === '1.00') speedVal = '1';
                html += this.createStatRow('Speed', speedVal + 'x');
                if (video.buffered.length > 0) {
                    const buffered = video.buffered.end(video.buffered.length - 1) - video.currentTime;
                    html += this.createStatRow('Buffer', this.formatTimeStat(buffered));
                }
                html += this.createStatRow('Buffer Speed', this.calculateBitrate());
                if (video.mozDecodedFrames !== undefined) {
                    const dropped = video.mozParsedFrames - video.mozDecodedFrames;
                    html += this.createStatRow('Dropped Frames', dropped);
                }
                overlay.innerHTML = html;
            };
        
            updateStats();
            this._statsInterval = setInterval(updateStats, 1000);
        }

        createStatRow(label, value) {
            return `<div><span class="lyt_stat_label">${label}</span> <span class="lyt_stat_value">${value}</span></div>`;
        }

        formatTimeStat(s) {
            if (isNaN(s) || !isFinite(s)) return 'Live';
            const m = Math.floor(s / 60), sec = Math.floor(s % 60);
            return `${m < 10 ? '0' + m : m}:${sec < 10 ? '0' + sec : sec}`;
        }

        async getCodecInfo() {
            if (this._activeTranscodeHeight) {
                return `H.264 (transcoded ${this._activeTranscodeHeight}p)`;
            }
            const video = this.video;
            
            // 1. Check if we already have a cached codec
            if (this._cachedCodec) {
                return this._cachedCodec;
            }
            
            // 2. Try to fetch from the .txt file
            try {
                const src = video.currentSrc || video.src;
                if (!src) return 'Unknown';
                
                // Extract the base path from the video URL
                // Example: /videos/MVG/Xbox/video.mp4 -> MVG/Xbox/video
                const urlObj = new URL(src, window.location.origin);
                let pathname = urlObj.pathname;
                
                // Remove leading /videos/ if present
                if (pathname.startsWith('/videos/')) {
                    pathname = pathname.substring(8); // Remove '/videos/'
                }
                
                // Remove query parameters and hash
                pathname = pathname.split('?')[0].split('#')[0];
                
                // Remove file extension
                const basePath = pathname.replace(/\.[^.]+$/, '');
                
                // Construct the path to the .txt file
                const txtPath = `/videoresolutions/${basePath}.txt`;
                
                const response = await fetch(txtPath);
                if (response.ok) {
                    const text = await response.text();
                    const lines = text.split('\n').filter(line => line.trim() !== '');
                    
                    // Second line is the codec (if it exists)
                    if (lines.length >= 2) {
                        const codec = lines[1].trim();
                        this._cachedCodec = codec;
                        return codec;
                    }
                }
            } catch (error) {
                // Silent fail - will fall back to guessing
                console.debug('Could not fetch codec from file:', error);
            }
            
            // 3. Fallback: Guess from file extension
            const codec = this.guessCodecFromExtension();
            this._cachedCodec = codec;
            return codec;
        }
        
        /**
         * Fallback: Guess codec from file extension
         */
        guessCodecFromExtension() {
            const video = this.video;
            const src = video.currentSrc || video.src;
            if (!src) return 'Unknown';
            
            // Clean up the source URL
            const cleanSrc = src.split('?')[0].split('#')[0];
            const ext = cleanSrc.split('.').pop().toLowerCase();
            
            const codecMap = {
                'mp4': 'H.264 (guessed)',
                'm4v': 'H.264 (guessed)',
                'mov': 'H.264 (guessed)',
                'mkv': 'H.264/HEVC (guessed)',
                'webm': 'VP9/AV1 (guessed)',
                'ogg': 'Theora/Vorbis (guessed)',
                'ogv': 'Theora/Vorbis (guessed)',
                'avi': 'Unknown (guessed)',
                'wmv': 'WMV (guessed)',
                'flv': 'H.264 (guessed)'
            };
            
            return codecMap[ext] || 'Unknown (guessed)';
        }

        calculateBitrate() {
            const video = this.video;
            if (video.webkitVideoDecodingByteRate) {
                return (video.webkitVideoDecodingByteRate / 1000).toFixed(0) + ' kbps';
            }
            if (window.Hls && video.hlsPlayer) {
                if (video.hlsPlayer.stats && video.hlsPlayer.stats.total && video.hlsPlayer.stats.total.bwEstimate) {
                     return (video.hlsPlayer.stats.total.bwEstimate / 1000).toFixed(0) + ' kbps';
                }
                if (video.hlsPlayer.levels) {
                    const level = video.hlsPlayer.levels[video.hlsPlayer.currentLevel];
                    if (level && level.bitrate) return (level.bitrate / 1000).toFixed(0) + ' kbps';
                }
            }
            if (video.buffered.length > 0) {
                const now = Date.now();
                const currentBufferEnd = video.buffered.end(video.buffered.length - 1);
                
                if (!video._fp_bit_state) {
                    video._fp_bit_state = { lastTime: now, lastBuffer: currentBufferEnd, display: '...' };
                }

                const state = video._fp_bit_state;
                const timeDiff = (now - state.lastTime) / 1000;

                if (timeDiff >= 0.5) {
                    const bufferDiff = currentBufferEnd - state.lastBuffer;
                    
                    let ratio = 0;
                    if (timeDiff > 0) ratio = bufferDiff / timeDiff;
                    
                    if (ratio < 0) ratio = 0;
                    if (ratio > 100) ratio = 0;

                    if (ratio === 0) state.display = 'Stalled';
                    else if (ratio < 0.9) state.display = `Slow (${ratio.toFixed(1)}x)`;
                    else if (ratio > 1.5) state.display = `Fast (${ratio.toFixed(1)}x)`;
                    else state.display = `Optimal (${ratio.toFixed(1)}x)`;

                    state.lastTime = now;
                    state.lastBuffer = currentBufferEnd;
                }

                return state.display;
            }
            
            return 'Live';
        }

        toggleFullScreen(state) {
            // Fullscreen disabled for this instance (e.g. channel.html mini player)
            if (!this._allowFullscreen) return;

            if (typeof state === 'undefined') {
                state = !this.isFullScreen;
            }

            if (state) {
                const requestFn = this.wrapper.requestFullscreen || this.wrapper.webkitRequestFullscreen || this.wrapper.msRequestFullscreen;
                if (requestFn) {
                    requestFn.call(this.wrapper).catch(err => {
                        console.error(`Error attempting to enable full-screen mode: ${err.message}`);
                    });
                }
            } else {
                const exitFn = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
                if (exitFn) {
                    exitFn.call(document).catch(err => {
                        console.error(`Error attempting to disable full-screen mode: ${err.message}`);
                    });
                }
            }
        }
        
        onFullScreenChange() {
            this.isFullScreen = !!(document.fullscreenElement || document.webkitFullscreenElement);
            
            if (this.isFullScreen) {
                this.dom.fullscreenBtn.innerHTML = SVG.fullscreenExit;
                this.dom.fullscreenBtn.setAttribute('aria-label', 'Exit fullscreen');
                if (!document.fullscreenElement && !document.webkitFullscreenElement) {
                    this.wrapper.classList.add('pseudo_fullscreen');
                }
            } else {
                this.dom.fullscreenBtn.innerHTML = SVG.fullscreen;
                this.dom.fullscreenBtn.setAttribute('aria-label', 'Fullscreen');
                this.wrapper.classList.remove('pseudo_fullscreen');
            }
        
            // Reapply stats overlay position if it exists
            const overlay = this.wrapper.querySelector('.lyt_stats_overlay');
            if (overlay) {
                const leftPct = parseFloat(overlay.dataset.leftPct) || 0.02;
                const topPct = parseFloat(overlay.dataset.topPct) || 0.02;
                const wrapperRect = this.wrapper.getBoundingClientRect();
                const overlayRect = overlay.getBoundingClientRect();
                const maxX = wrapperRect.width - overlayRect.width;
                const maxY = wrapperRect.height - overlayRect.height;
                const left = Math.max(0, Math.min(leftPct * wrapperRect.width, maxX));
                const top = Math.max(0, Math.min(topPct * wrapperRect.height, maxY));
                overlay.style.left = left + 'px';
                overlay.style.top = top + 'px';
            }
        }

        toggleTheatre() {
            this.isTheatre = !this.isTheatre;
            this.wrapper.classList.toggle('fluid_theatre_mode', this.isTheatre);
        }

        toggleMiniPlayer() {
            this.isMiniPlayer = !this.isMiniPlayer;
            this.wrapper.classList.toggle('fluid_mini_player_mode', this.isMiniPlayer);
        }
        
        /**
         * Load and parse VTT timeline preview file for scrubbing thumbnails.
         */
        async loadTimelinePreview() {
            // Respect the "Show seek bar previews" setting (localStorage is authoritative here —
            // the settings page always syncs it before the user reloads a video page).
            try {
                const seekBarPreviewsSetting = JSON.parse(localStorage.getItem('showSeekBarPreviews') || '{}');
                if (seekBarPreviewsSetting.enabled === false) return;
            } catch (e) {}

            const vtt = this.options.layoutControls && this.options.layoutControls.timelinePreview && this.options.layoutControls.timelinePreview.file;
            if (!vtt) return;

            try {
                const resp = await fetch(vtt);
                if (!resp.ok) {
                    console.log('Timeline preview VTT not found:', resp.status);
                    return;
                }
                const text = await resp.text();
                const lines = text.split('\n');
                let timeStart, timeEnd;
                
                const vttBaseUrl = vtt.substring(0, vtt.lastIndexOf('/') + 1);
                
                lines.forEach(line => {
                    if (line.includes('-->')) {
                        const times = line.split('-->');
                        timeStart = this.parseTimeCode(times[0]);
                        timeEnd = this.parseTimeCode(times[1]);
                    } else if (timeStart !== undefined && line.trim() !== '' && !line.startsWith('WEBVTT')) {
                        let imgRef = line.trim();
                        
                        if (!imgRef.startsWith('http://') && !imgRef.startsWith('https://') && !imgRef.startsWith('/')) {
                            let imgPath = imgRef;
                            let fragment = '';
                            
                            const hashIndex = imgPath.indexOf('#xywh=');
                            if (hashIndex !== -1) {
                                fragment = imgPath.substring(hashIndex);
                                imgPath = imgPath.substring(0, hashIndex);
                            }
                            
                            const encodedPath = imgPath.split('/').map(part => encodeURIComponent(part)).join('/');
                            imgRef = vttBaseUrl + encodedPath + fragment;
                        }
                        
                        if (imgRef.includes('#xywh=')) {
                            const coordsStr = imgRef.split('#xywh=')[1];
                            const coords = coordsStr.split(',').map(Number);
                            if (coords.length === 4 && (coords[2] !== this._thumbWidth || coords[3] !== this._thumbHeight)) {
                                this._thumbWidth = coords[2];
                                this._thumbHeight = coords[3];
                            }
                        }
                        
                        this.timelinePreviewData.push({
                            start: timeStart,
                            end: timeEnd,
                            img: imgRef
                        });
                    }
                });

                const spriteUrl = this.options.layoutControls.timelinePreview.sprite;
                if (spriteUrl) {
                    const preloadImg = new Image();
                    preloadImg.src = spriteUrl;
                    preloadImg.onload = () => { this._spritePreloaded = true; };
                }

                this.dom.progressContainer.addEventListener('mousemove', throttle((e) => {
                    const rect = this.dom.progressContainer.getBoundingClientRect();
                    const percent = (e.clientX - rect.left) / rect.width;
                    const duration = this._getEffectiveDuration();
                    if (!duration || !isFinite(duration)) return;
                    const time = percent * duration;
                    
                    const preview = this.timelinePreviewData.find(p => time >= p.start && time <= p.end);
                    if (preview) {
                        this.dom.preview.style.display = 'block';
                        let imgUrl = preview.img;
                        let bgPos = 'center';
                        let bgSize = 'cover';
                        let previewW = this._thumbWidth;
                        let previewH = this._thumbHeight;
                        
                        if (imgUrl.includes('#xywh=')) {
                            const parts = imgUrl.split('#xywh=');
                            imgUrl = parts[0];
                            const coords = parts[1].split(',').map(Number);
                            if (coords.length === 4) {
                                bgPos = `-${coords[0]}px -${coords[1]}px`;
                                bgSize = 'auto';
                                previewW = coords[2];
                                previewH = coords[3];
                            }
                        }
                        
                        this.dom.preview.style.backgroundImage = `url("${imgUrl}")`;
                        this.dom.preview.style.backgroundPosition = bgPos;
                        this.dom.preview.style.backgroundSize = bgSize;
                        this.dom.preview.style.width = `${previewW}px`;
                        this.dom.preview.style.height = `${previewH}px`;
                        
                        if (this.dom.previewTime) {
                            this.dom.previewTime.textContent = formatTime(time);
                        }
                        
                        let left = e.clientX - rect.left - (previewW / 2);
                        left = Math.max(0, Math.min(left, rect.width - previewW));
                        this.dom.preview.style.left = `${left}px`;
                    } else {
                        this.dom.preview.style.display = 'none';
                    }
                }, 50));
                
                this.dom.progressContainer.addEventListener('mouseleave', () => {
                    this.dom.preview.style.display = 'none';
                });

            } catch (err) {
                console.log("Could not load timeline preview VTT", err);
            }
        }

        parseTimeCode(timeString) {
            const parts = timeString.trim().split(':');
            const seconds = parts[2] ? parseFloat(parts[2]) : 0;
            const minutes = parts[1] ? parseInt(parts[1]) : 0;
            const hours = parts[0] ? parseInt(parts[0]) : 0;
            return (hours * 3600) + (minutes * 60) + seconds;
        }

        onVideoEnded() {
            // If looping is enabled, let the browser's native loop handle it
            if (this.isLooping) return;

            this.wrapper.classList.add('lyt_active');
            this.dom.controls.classList.add('lyt_controls_visible');
            this.updatePlayPauseBtn(false);

            // Dispatch ended event for video.html autoplay logic
            this.video.dispatchEvent(new Event('ended'));
        }

        play() { this.video.play(); }
        pause() { this.video.pause(); }
        skipTo(time) { this.video.currentTime = time; }
        
        setVolume(vol) { 
            this.video.volume = vol; 
            this.updateVolumeIcon();
        }
        
        on(event, callback) {
            this.video.addEventListener(event, callback);
        }

        // ===== PLAYER UI SCALING SYSTEM =====
        
        /**
         * Load player UI scale from userSettings (via localStorage first for instant apply).
         */
        async loadPlayerUIScale() {
            // 1. Instantly apply local preference to avoid flickering
            const savedLocal = JSON.parse(localStorage.getItem('playerUIScale') || '{}');
            if (savedLocal.scale !== undefined) {
                this._uiScale = savedLocal.scale;
                this.applyPlayerUIScale();
            }
            
            // 2. Then sync from server to ensure consistency across devices
            try {
                const response = await fetch('/user-settings');
                if (response.ok) {
                    const serverSettings = await response.json();
                    if (serverSettings.playerUIScale !== undefined) {
                        this._uiScale = serverSettings.playerUIScale;
                        localStorage.setItem('playerUIScale', JSON.stringify({ scale: this._uiScale }));
                        this.applyPlayerUIScale();
                    }
                }
            } catch (err) {
                // Not logged in or error - local preference already applied
            }
        }
        
        /**
         * Load the user's preferred transcode quality from localStorage and server.
         * "0" (or missing) means "Original" — no auto-switch.
         */
        loadPreferredQuality() {
            try {
                const saved = JSON.parse(localStorage.getItem('preferredQuality') || '{}');
                if (saved.height !== undefined) {
                    this._preferredQuality = parseInt(saved.height, 10) || 0;
                }
            } catch (e) {}

            fetch('/user-settings')
                .then(res => res.ok ? res.json() : null)
                .then(settings => {
                    if (settings && settings.preferredQuality !== undefined) {
                        this._preferredQuality = parseInt(settings.preferredQuality, 10) || 0;
                        try {
                            localStorage.setItem('preferredQuality',
                                JSON.stringify({ height: this._preferredQuality }));
                        } catch (e) {}
                    }
                })
                .catch(() => {});
        }

        /**
         * Set the player UI scale.
         * @param {number} scale - The new scale factor (0.5 - 2.0).
         */
        setPlayerUIScale(scale) {
            // Clamp to bounds
            scale = Math.round(scale * 10) / 10; // Round to 1 decimal
            scale = Math.max(this._uiScaleMin, Math.min(this._uiScaleMax, scale));
            
            if (this._uiScale === scale) return;
            
            this._uiScale = scale;
            this.applyPlayerUIScale();
            
            // Show toast feedback
            this.showToast(`Player UI: ${Math.round(scale * 100)}%`);
            
            // Save to localStorage immediately
            localStorage.setItem('playerUIScale', JSON.stringify({ scale: scale }));
            
            // Save to server in background
            this.savePlayerUIScale(scale);
        }
        
        /**
         * Apply the current UI scale to the player wrapper.
         */
        applyPlayerUIScale() {
            this.wrapper.style.setProperty('--lyt-ui-scale', this._uiScale);
        }
        
        /**
         * Save the player UI scale to userSettings.json via the server.
         */
        async savePlayerUIScale(scale) {
            try {
                const response = await fetch('/user-settings');
                if (!response.ok) return;
                
                const currentSettings = await response.json();
                currentSettings.playerUIScale = scale;
                
                await fetch('/user-settings', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ settings: currentSettings })
                });
            } catch (err) {
                // Silently fail - local preference is already saved
            }
        }
        
        // ===== END PLAYER UI SCALING SYSTEM =====

        // ===== CHAPTER SYSTEM =====
        
        /**
         * Set the video description to parse chapters from.
         * @param {string} descriptionText - The raw video description text.
         */
        setDescription(descriptionText) {
            console.log('===== setDescription CALLED =====');
            console.log('Description text length:', descriptionText ? descriptionText.length : 0);
            console.log('First 300 chars:', descriptionText ? descriptionText.substring(0, 300) : 'null');
            console.log('Full description:', descriptionText);
            
            this.parseChapters(descriptionText);
            this.renderChapterMarkers();
        }
        
        /**
         * Parse chapters from the video description.
         * Supports both "TEXT TIMESTAMP" and "TIMESTAMP TEXT" formats.
         * Ignores timestamps that have text on both sides in the same line.
         */
        parseChapters(descriptionText) {
            console.log('===== PARSE CHAPTERS CALLED =====');
            console.log('Description text length:', descriptionText ? descriptionText.length : 0);
            
            this.chapters = [];
            if (!descriptionText || typeof descriptionText !== 'string') {
                console.log('No description text provided');
                return;
            }

            const timestampRegex = /(\d{1,2}:\d{2}(?::\d{2})?)/g;
            const lines = descriptionText.split('\n');
            console.log('Total lines:', lines.length);
            console.log('First 10 lines:', lines.slice(0, 10));

            let lineNumber = 0;
            let timestampFound = 0;
            let chaptersAdded = 0;

            for (const line of lines) {
                lineNumber++;
                const trimmedLine = line.trim();
                if (!trimmedLine) continue;

                console.log(`\n--- Line ${lineNumber}: "${trimmedLine}" ---`);

                // Collect all timestamp matches with their positions
                const matches = [];
                let match;
                while ((match = timestampRegex.exec(trimmedLine)) !== null) {
                    matches.push({ ts: match[0], index: match.index, endIndex: match.index + match[0].length });
                }

                if (matches.length === 0) {
                    console.log('  No timestamp found');
                    continue;
                }

                console.log(`  Found ${matches.length} timestamp(s):`, matches.map(m => m.ts));

                for (const m of matches) {
                    timestampFound++;
                    const beforeText = trimmedLine.substring(0, m.index).trim();
                    const afterText = trimmedLine.substring(m.endIndex).trim();
                    const hasTextBefore = beforeText.length > 0;
                    const hasTextAfter = afterText.length > 0;

                    console.log(`  Timestamp: "${m.ts}" at position ${m.index}`);
                    console.log(`    before: "${beforeText}" (${hasTextBefore ? 'has text' : 'empty'})`);
                    console.log(`    after:  "${afterText}" (${hasTextAfter ? 'has text' : 'empty'})`);

                    // Check for separators before the timestamp
                    const hasSeparatorBefore = /[–—\-:]\s*$/.test(beforeText);
                    const timestampAtStart = m.index === 0;
                    const timestampAtEnd = !hasTextAfter;

                    console.log(`    hasSeparatorBefore: ${hasSeparatorBefore}`);
                    console.log(`    timestampAtStart: ${timestampAtStart}`);
                    console.log(`    timestampAtEnd: ${timestampAtEnd}`);

                    let title = '';
                    let shouldInclude = false;
                    let reason = '';

                    // CASE 1: Timestamp at end of line (most common for chapters)
                    if (timestampAtEnd) {
                        title = beforeText;
                        shouldInclude = true;
                        reason = 'timestamp at end of line';
                    }
                    // CASE 2: Timestamp at start of line (format: "00:00 Title")
                    else if (timestampAtStart && hasTextAfter) {
                        title = afterText;
                        shouldInclude = true;
                        reason = 'timestamp at start of line';
                    }
                    // CASE 3: Title before timestamp with separator (format: "Title - 00:00")
                    else if (hasTextBefore && hasSeparatorBefore) {
                        title = beforeText.replace(/[–—\-:]\s*$/, '').trim();
                        shouldInclude = true;
                        reason = 'separator before timestamp';
                    }
                    // CASE 4: Title before timestamp (format: "Title 00:00")
                    else if (hasTextBefore && !hasTextAfter) {
                        title = beforeText;
                        shouldInclude = true;
                        reason = 'text before timestamp only';
                    }
                    // CASE 5: Timestamp in middle of sentence - SKIP
                    else if (hasTextBefore && hasTextAfter) {
                        shouldInclude = false;
                        reason = 'SKIPPED: timestamp in middle of sentence (text on both sides)';
                    }

                    console.log(`    Result: ${shouldInclude ? '✅ INCLUDE' : '❌ SKIP'} - ${reason}`);

                    if (!shouldInclude) continue;

                    // Clean up the title
                    // Remove number prefixes like "#01.", "01.", "1-"
                    const cleanedTitle = title.replace(/^[#]?\d+[\.\-\)]\s*/, '').trim();
                    if (cleanedTitle !== title) {
                        console.log(`    Title cleaned: "${title}" -> "${cleanedTitle}"`);
                        title = cleanedTitle;
                    }

                    // Remove trailing separators
                    title = title.replace(/[–—\-:]\s*$/, '').trim();
                    if (!title) title = m.ts;

                    const seconds = this.parseTimestamp(m.ts);
                    console.log(`    Parsed time: ${m.ts} -> ${seconds} seconds`);
                    
                    if (isNaN(seconds) || seconds < 0) {
                        console.log(`    ❌ Invalid time, skipping`);
                        continue;
                    }

                    // Check for duplicate timestamps
                    if (this.chapters.some(ch => ch.time === seconds)) {
                        console.log(`    ⚠️ Duplicate timestamp ${seconds}s, skipping`);
                        continue;
                    }

                    chaptersAdded++;
                    console.log(`    ✅ CHAPTER ${chaptersAdded}: ${seconds}s - "${title}"`);
                    this.chapters.push({ time: seconds, title: title });
                }
            }

            console.log('\n===== CHAPTER PARSING COMPLETE =====');
            console.log(`Total lines processed: ${lineNumber}`);
            console.log(`Total timestamps found: ${timestampFound}`);
            console.log(`Total chapters added: ${chaptersAdded}`);
            console.log('Final chapters:', this.chapters);

            // Sort chapters by time
            this.chapters.sort((a, b) => a.time - b.time);
        }

        /**
         * Parse a timestamp string (HH:MM:SS or MM:SS) into seconds.
         */
        parseTimestamp(ts) {
            const parts = ts.split(':').map(Number);
            if (parts.some(isNaN)) return NaN;
            if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
            if (parts.length === 2) return parts[0] * 60 + parts[1];
            return NaN;
        }

        /**
         * Render chapter markers on the progress bar.
         */
        renderChapterMarkers() {
            // Remove existing markers
            this.dom.progressContainer.querySelectorAll('.lyt_chapter_marker').forEach(el => el.remove());

            const duration = this._getEffectiveDuration();
            if (!duration || !isFinite(duration) || this.chapters.length === 0) return;

            for (const chapter of this.chapters) {
                // Skip the 0:00 chapter (no marker needed at the start)
                if (chapter.time <= 0) continue;

                const percent = (chapter.time / duration) * 100;
                const marker = document.createElement('div');
                marker.className = 'lyt_chapter_marker';
                marker.style.left = `${percent}%`;
                marker.title = chapter.title;
                this.dom.progressContainer.appendChild(marker);
            }
        }

        /**
         * Jump to the next chapter from the current playback position.
         */
        jumpToNextChapter() {
            if (this.chapters.length === 0) return;
            const currentTime = this.video.currentTime;
            const nextChapter = this.chapters.find(ch => ch.time > currentTime + 0.5);
            if (nextChapter) {
                this.video.currentTime = nextChapter.time;
            }
        }

        jumpToPreviousChapter() {
            if (this.chapters.length === 0) return;
            const currentTime = this.video.currentTime;
            
            // Find the current chapter index
            let currentIndex = -1;
            for (let i = this.chapters.length - 1; i >= 0; i--) {
                if (this.chapters[i].time <= currentTime + 0.5) {
                    currentIndex = i;
                    break;
                }
            }

            if (currentIndex === -1) return;

            // If more than 3 seconds into the current chapter, restart it
            if (currentTime - this.chapters[currentIndex].time > 3) {
                this.video.currentTime = this.chapters[currentIndex].time;
            } else if (currentIndex > 0) {
                // Jump to the previous chapter
                this.video.currentTime = this.chapters[currentIndex - 1].time;
            }
        }
        
         /**
         * Update the chapter title display based on current playback position.
         * Also makes the chapter title clickable to toggle the chapter manager.
         */
        updateChapterTitle() {
            if (this.chapters.length === 0) {
                this.dom.chapterTitle.textContent = '';
                this.dom.chapterTitle.style.cursor = 'default';
                this.dom.chapterTitle.style.pointerEvents = 'none';
                return;
            }
        
            const currentTime = this.video.currentTime;
            let currentChapter = null;
            let currentIndex = -1;
        
            // Find the chapter we're currently in
            for (let i = this.chapters.length - 1; i >= 0; i--) {
                if (this.chapters[i].time <= currentTime + 0.5) {
                    currentChapter = this.chapters[i];
                    currentIndex = i;
                    break;
                }
            }
        
            if (currentChapter) {
                this.dom.chapterTitle.textContent = currentChapter.title;
                this.dom.chapterTitle.style.cursor = 'pointer';
                this.dom.chapterTitle.style.pointerEvents = 'auto';
                this.dom.chapterTitle.style.color = '#fff';
                
                // Store the current chapter data for the click handler
                this.dom.chapterTitle.dataset.chapterTitle = currentChapter.title;
                this.dom.chapterTitle.dataset.chapterTime = currentChapter.time;
                this.dom.chapterTitle.dataset.chapterIndex = currentIndex;
                
                // Ensure click handler is bound only once
                if (!this.dom.chapterTitle._clickBound) {
                    this.dom.chapterTitle._clickBound = true;
                    this.dom.chapterTitle.addEventListener('click', (e) => {
                        e.stopPropagation();
                        // Dispatch a custom event that video.html can listen for
                        const event = new CustomEvent('lyt-chapter-title-click', {
                            detail: {
                                chapters: this.chapters,
                                currentTime: this.video.currentTime,
                                currentChapter: this.dom.chapterTitle.dataset.chapterTitle,
                                currentIndex: parseInt(this.dom.chapterTitle.dataset.chapterIndex)
                            }
                        });
                        this.video.dispatchEvent(event);
                        // Also dispatch on the wrapper for broader listening
                        this.wrapper.dispatchEvent(event);
                    });
                }
            } else {
                this.dom.chapterTitle.textContent = '';
                this.dom.chapterTitle.style.cursor = 'default';
                this.dom.chapterTitle.style.pointerEvents = 'none';
            }
        }
        
        // ===== END CHAPTER SYSTEM =====
    }

    global.LYTPlayer = function(videoId, options) {
        return new LYTPlayer(videoId, options);
    };

})(window);