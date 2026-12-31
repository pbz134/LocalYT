/**
 * lyt-live-captions.js — real-time (live) captions for the LYT player, powered by
 * tinyasr running on your server (see lyt-asr.js on the Node side).
 *
 * Load this AFTER lyt-player.js on the video page:
 *
 *   <script src="lyt-player.js"></script>
 *   <script src="/LocalYT-Rev-Files/tinyasr/web/lyt-live-captions.js"></script>
 *
 * How it works:
 *   - captures the <video> element's audio (playback is untouched),
 *   - resamples it to 16 kHz mono PCM and streams it to /asr/live/* on the server,
 *   - tinyasr streams words back and they appear through the player's normal
 *     subtitle system (a "Live Captions (ASR)" track in the subtitles menu).
 *
 * Capture strategy (automatic):
 *   1. captureStream() — zero interference with playback and the equalizer;
 *   2. if that yields silence while the video is audibly playing (some setups
 *      without a real audio output device do this), it re-taps the element audio
 *      through Web Audio: through the player's own equalizer graph when that
 *      exists, otherwise with its own AudioContext.
 *
 * Configuration (optional, set before this script runs):
 *   window.LYT_ASR = { server: '/asr', lang: 'en', autoEnable: false };
 *
 * Transcription is strictly opt-in: nothing is sent to /asr and no server-side
 * transcription is triggered until the user selects the "Live Captions (ASR)"
 * track in the subtitle menu (or via the subtitle button / C key). Selecting
 * another track or "Off" stops the session again. autoEnable only exists as a
 * legacy opt-out-free mode for embeds; it never overrides a manual choice.
 */
(function (global) {
    'use strict';

    var CFG = Object.assign(
        // lang 'auto': subtitle generation hears the language and picks the right
        // model (de/ja/zh/…); live captions start in English and switch as soon
        // as the language is known. Set window.LYT_ASR.lang to force one.
        { server: '/asr', lang: 'auto', autoEnable: false, chunkMs: 700, prefetch: true },
        global.LYT_ASR || {}
    );

    var TARGET_RATE = 16000;          // tinyasr wants 16 kHz mono
    var SENTINEL = '__lytAsrPatched'; // guard against double-patching the factory
    var hadFactoryAtLoad = typeof global.LYTPlayer === 'function';

    // ------------------------------------------------------------------
    // Capture the player instance: wrap the LYTPlayer factory so we can
    // add our live track to the player's own subtitles menu.
    // ------------------------------------------------------------------
    var origLYTPlayer = global.LYTPlayer;
    if (origLYTPlayer && !global[SENTINEL]) {
        global[SENTINEL] = true;
        global.LYTPlayer = function () {
            var inst = origLYTPlayer.apply(this, arguments);
            try {
                var video = inst && inst.video;
                if (video) attach(video, inst);
            } catch (e) { console.warn('[lyt-asr]', e); }
            return inst;
        };
        // copy statics, if any
        for (var k in origLYTPlayer) {
            try { global.LYTPlayer[k] = origLYTPlayer[k]; } catch (_) {}
        }
    }

    function esc(t) {
        return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function attach(video, player) {
        if (!video) return;

        // Upgrade path: if a fallback attach (no player) happened first and the
        // player instance is available now, just bind it — do not start a 2nd session.
        var prev = video.__lytAsr;
        if (prev) {
            if (player && !prev.player) {
                prev.player = player;
                prev.refreshMenu();
            }
            return;
        }

        var st = {
            player: player || null,
            audioCtx: null,      // our AudioContext (stream / element modes)
            mode: null,          // 'stream' | 'tap' | 'element'
            graph: [],           // nodes to disconnect on teardown
            session: null,       // { sid, startVT, rate, fed }
            pending: [],         // buffered Float32 chunks not yet sent
            pendingLen: 0,
            lastRms: 0,
            sending: false,
            track: null,
            partialCue: null,
            enabled: false,      // user deliberately selected the ASR track
            userTouched: false,  // user has used the subtitle controls at least once
            failed: false,
            lastVT: 0,
            menuBuilt: false,
            fallbackTried: false,
        };
        var origSetTrack = null; // unpatched player.setSubtitleTrack (for our own calls)
        video.__lytAsr = st;
        video.dataset.lytAsr = '1';


        // ---------- user selection drives everything ----------
        // The player's subtitle menu / button / C key all funnel through
        // player.setSubtitleTrack. Patch it once so selecting the ASR track
        // starts transcription and selecting another track (or Off) stops it.
        // Nothing is transcribed until the user picks the ASR track.

        function ourIndex() {
            var t = (!st.removed && st.track) ? st.track : null;
            if (!t) return -1;
            return Array.prototype.indexOf.call(video.textTracks, t);
        }

        function onTrackSelected(idx) {
            if (st.removed) return;
            st.userTouched = true;
            var t = idx >= 0 ? video.textTracks[idx] : null;
            if (t && isOurTrack(t)) {
                st.enabled = true;
                st.failed = false; // allow a fresh session after an earlier error
                startPrefetch();   // exact captions ahead of playback (user asked for it)
                if (!st.session && !video.paused && video.currentTime > 0) startSession();
            } else if (st.enabled) {
                // another track or "Off": stop transcribing immediately
                st.enabled = false;
                clearPartial();
                stopSession(true);
            }
        }

        if (st.player) {
            // An empty programmatic track reports no cues, so the player would
            // hide it in the menu and refuse to select it. The ASR track is
            // always selectable — it fills up once transcription runs.
            if (typeof st.player.hasTrackContent === 'function' && !st.player.__lytAsrHc) {
                st.player.__lytAsrHc = true;
                var origHc = st.player.hasTrackContent.bind(st.player);
                st.player.hasTrackContent = function (t) {
                    if (t && t.__lytAsrTrack && !st.removed) return true;
                    return origHc(t);
                };
            }
            if (typeof st.player.setSubtitleTrack === 'function' && !st.player.__lytAsrSt) {
                st.player.__lytAsrSt = true;
                origSetTrack = st.player.setSubtitleTrack.bind(st.player);
                st.player.setSubtitleTrack = function (idx) {
                    var res = origSetTrack(idx);
                    try { onTrackSelected(idx); } catch (e) { console.warn('[lyt-asr]', e); }
                    return res;
                };
            }
        }

        // ---------- transport ----------

        function api(path, opts) {
            return fetch(CFG.server + path, opts).then(function (r) {
                if (!r.ok) return r.json().then(function (j) { throw new Error(j.error || ('HTTP ' + r.status)); });
                return r.json();
            });
        }

        function ensureTrack() {
            if (st.removed) return null;
            if (st.track) return st.track;
            for (var i = 0; i < video.textTracks.length; i++) {
                if (video.textTracks[i].label === 'Live Captions (ASR)') { st.track = video.textTracks[i]; return st.track; }
            }
            // kind 'metadata' like the player's own tracks: the LYT player renders
            // the selected track's cues in its own overlay AND setSubtitleTrack()
            // puts the selected track in mode 'showing' — a captions/subtitles
            // track would be drawn by the browser as well, i.e. every caption
            // twice. Metadata tracks are never rendered by the browser, only by
            // the player's overlay. (Without the player, 'captions' + browser.)
            var kind = (st.player && typeof st.player.setSubtitleTrack === 'function') ? 'metadata' : 'captions';
            st.track = video.addTextTrack(kind, 'Live Captions (ASR)', 'asr-live');
            st.track.__lytAsrTrack = true;
            st.track.mode = 'hidden';
            return st.track;
        }

        // ---------- native subtitles: never caption twice ----------
        // The player adds its own <track> elements for .vtt files that exist on
        // the server (our generated ones included, from the next visit on). When
        // a native subtitle track appears we remove ours entirely — the player's
        // track wins, no doubled captions.

        function isOurTrack(t) {
            return t && (t.__lytAsrTrack || t.label === 'Live Captions (ASR)');
        }

        function isNativeSubsTrack(t) {
            if (!t || isOurTrack(t)) return false;
            if (t.kind !== 'subtitles' && t.kind !== 'captions' && t.kind !== 'metadata') return false;
            // If the track can be matched to a <track> element, only /subtitles/
            // srcs count. If it cannot be matched (element not wired up yet, or a
            // programmatic track), treat it as a native subtitle track anyway —
            // in LocalYT foreign tracks on the video are always subtitle tracks.
            var els = video.querySelectorAll('track');
            for (var i = 0; i < els.length; i++) {
                if (els[i].track === t) return /\/subtitles\//i.test(els[i].getAttribute('src') || '');
            }
            return true;
        }

        function removeOurTrack() {
            if (st.removed) return;
            st.removed = true;
            try { stopSession(true); } catch (_) {}
            clearPartial();
            if (st.track) {
                // empty the track: without cues (and disabled where removal
                // fails) the player's menu skips it and nothing renders — no
                // doubled captions once the player's own subtitles exist
                if (st.track.cues) {
                    var all = [];
                    for (var i = 0; i < st.track.cues.length; i++) all.push(st.track.cues[i]);
                    for (var j = 0; j < all.length; j++) { try { st.track.removeCue(all[j]); } catch (_) {} }
                }
                var removed = false;
                try { video.textTracks.removeTrack(st.track); removed = true; } catch (_) {}
                if (!removed) { try { st.track.mode = 'disabled'; } catch (_) {} }
            }
            st.track = null;
            st.menuBuilt = false;
            st.refreshMenu();
            console.info('[lyt-asr] this video already has subtitles — live captions track removed');
        }

        function onTrackAdded(e) {
            if (isNativeSubsTrack(e.track)) removeOurTrack();
        }
        if (video.textTracks.addEventListener) {
            video.textTracks.addEventListener('addtrack', onTrackAdded);
        }

        // Rebuild the player's subtitle menu so the live track is listed there.
        st.refreshMenu = function () {
            if (st.menuBuilt) return;
            if (st.player && typeof st.player.buildSubtitlesMenu === 'function') {
                try { st.player.buildSubtitlesMenu(); st.menuBuilt = true; } catch (e) {}
            }
        };

        // Create the (initially empty, hidden) ASR track up front so it shows
        // up in the subtitle menu and can be opted into at any time — even
        // before a single cue exists. The native-track scan further down
        // removes it again when the video already ships its own subtitles.
        ensureTrack();
        st.refreshMenu();

        function maybeEnable() {
            if (st.removed) return;
            var track = ensureTrack();
            if (!track) return;
            st.refreshMenu(); // keep the track visible/selectable in the menu either way
            if (!st.enabled) {
                // Legacy autoEnable: auto-select once, but never fight the user —
                // as soon as they touch the subtitle controls, their choice wins.
                if (!CFG.autoEnable || st.userTouched) return;
                st.enabled = true;
            }
            if (st.player && typeof origSetTrack === 'function') {
                var idx = ourIndex();
                if (idx < 0 || st.player.currentTrackIndex === idx) return;
                origSetTrack(idx); // bypass our wrapper: not a user action
            } else if (track.mode !== 'showing') {
                track.mode = 'showing';
            }
        }

        // ---------- caption prefetch (precise, ahead of playback) ----------
        // The server has the media file, so it can transcribe the whole video
        // faster than real time. When the precise VTT is ready we swap it into
        // the live track: from then on captions appear exactly when words are
        // spoken, instead of trailing a couple of seconds behind.

        function parseVtt(text) {
            var out = [];
            var lines = String(text).replace(/\r/g, '').split('\n');
            function ts(s) {
                var m = s.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{3})/);
                if (!m) return null;
                return (m[1] ? +m[1] * 3600 : 0) + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 1000;
            }
            for (var i = 0; i < lines.length; i++) {
                var t = lines[i].split('-->');
                if (t.length !== 2) continue;
                var start = ts(t[0]), end = ts(t[1]); // ts() trims and ignores trailing settings
                if (start === null || end === null) continue;
                var payload = [];
                for (i = i + 1; i < lines.length && lines[i] !== ''; i++) {
                    if (!payload.length && /^\d+$/.test(lines[i].trim())) continue; // cue id line
                    payload.push(lines[i]);
                }
                if (payload.length) out.push({ start: start, end: end, text: payload.join('\n') });
            }
            return out;
        }

        function applyCues(vttText, partial) {
            var cues = parseVtt(vttText);
            if (!cues.length) return;
            var track = ensureTrack();
            if (!track) return; // track removed (native subtitles exist)
            clearPartial();
            // when layering a partial transcript over the live stream, keep the
            // live cues past the covered range, drop the ones it replaces
            var cutoff = partial ? Math.max.apply(null, cues.map(function (c) { return c.end; }).concat([0])) + 0.5 : null;
            var existing = [];
            for (var i = 0; i < track.cues.length; i++) existing.push(track.cues[i]);
            for (var j = 0; j < existing.length; j++) {
                var c = existing[j];
                if (!partial || c.startTime < cutoff) { try { track.removeCue(c); } catch (_) {} }
            }
            for (var k = 0; k < cues.length; k++) {
                try { track.addCue(new VTTCue(cues[k].start, cues[k].end, esc(cues[k].text))); } catch (_) {}
            }
            st.menuBuilt = false;
            st.refreshMenu();
            maybeEnable();
            if (partial) {
                st.partialApplied = true;
                console.info('[lyt-asr] exact captions for the first minutes applied; transcribing the rest in the background');
            } else {
                st.prefetched = true;
                stopSession();
                console.info('[lyt-asr] exact captions ready (' + cues.length + ' cues) — live stream replaced');
            }
        }

        function pollStatus() {
            if (st.removed || st.prefetched || !st.prefetchUrl) return;
            fetch(CFG.server + '/generate-status?url=' + encodeURIComponent(st.prefetchUrl))
                .then(function (v) { return v.json(); })
                .then(function (r) {
                    if (st.removed || st.prefetched) return;
                    if (!r.started) { setTimeout(pollStatus, 5000); return; }
                    if (r.error) throw new Error(r.error);
                    if (r.done && r.url) {
                        return fetch(r.url).then(function (v) {
                            if (!v.ok) throw new Error('vtt fetch failed: HTTP ' + v.status);
                            return v.text();
                        }).then(function (t) { applyCues(t, false); });
                    }
                    setTimeout(pollStatus, 8000);
                })
                .catch(function (e) {
                    console.info('[lyt-asr] caption generation:', e.message);
                    if (!st.removed && !st.prefetched) setTimeout(pollStatus, 15000);
                });
        }

        // when captioning with 'auto' and the server heard a different language,
        // restart the live stream in that language (English guesses are useless)
        function maybeSwitchLiveLang() {
            if (st.removed || !st.detectedLang || !st.session || st.session.lang === liveLang()) return;
            console.info('[lyt-asr] heard ' + st.detectedLang + ' — live captions switch to that language');
            stopSession(true);
            st.pending = [];
            st.pendingLen = 0;
            st.failed = false;
            startSession();
        }

        function startPrefetch() {
            if (st.removed || st.prefetchTried || CFG.prefetch === false) return;
            var src = video.currentSrc || video.src || '';
            if (!src || /^(blob|data):/i.test(src)) return; // metadata not ready — retried on 'playing'
            var u;
            try { u = new URL(src, location.href); } catch (e) { return; }
            if (u.origin !== location.origin || !/^\/videos\//i.test(u.pathname)) {
                st.prefetchTried = true; // never a LocalYT video — don't retry
                return;
            }
            if (!(video.duration > 0) || !isFinite(video.duration)) return; // metadata not ready / live stream
            st.prefetchTried = true;
            st.prefetchUrl = u.pathname;
            api('/generate-subtitles', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: u.pathname, lang: CFG.lang }),
            })
                .then(function (r) {
                    if (st.removed) return;
                    if (r.lang) st.detectedLang = r.lang;
                    maybeSwitchLiveLang();
                    return fetch(r.url).then(function (v) {
                        if (!v.ok) throw new Error('vtt fetch failed: HTTP ' + v.status);
                        return v.text();
                    }).then(function (t) { applyCues(t, r.partial === true); });
                })
                .then(function () {
                    if (st.partialApplied && !st.removed && !st.prefetched) pollStatus();
                })
                .catch(function (e) {
                    console.info('[lyt-asr] caption prefetch skipped:', e.message);
                });
        }

        // ---------- session ----------

        function vtOf(t) {
            // audio seconds (since session start) -> video time
            var s = st.session || { startVT: st.lastStartVT || 0, rate: st.lastRate || 1 };
            return s.startVT + t / (s.rate || 1);
        }

        function stopSession(silent) {
            if (!st.session) return;
            var sess = st.session;
            st.lastStartVT = sess.startVT;
            st.lastRate = sess.rate;
            st.session = null;
            clearPartial();
            api('/live/finish/' + encodeURIComponent(sid_(sess)), { method: 'POST' }).then(function (res) {
                // the final full-context pass may commit the open sentence here
                if (st.prefetched || silent || st.removed) return;
                var evs = res.events || [];
                for (var i = 0; i < evs.length; i++) {
                    if (evs[i].type === 'commit' && evs[i].words && evs[i].words.length) addCommitCues(evs[i].words);
                }
                maybeEnable();
            }).catch(function () {});
        }

        function sid_(sess) { return encodeURIComponent(sess.sid); }

        // Which language to caption live with: the forced one, or — with 'auto' —
        // the language the server heard, defaulting to English until then.
        function liveLang() {
            var l = String(CFG.lang || '').toLowerCase();
            if (l && l !== 'auto') return l;
            return st.detectedLang || 'en';
        }

        function startSession() {
            if (st.session || st.failed || st.removed || st.prefetched) return Promise.resolve(null);
            var lang = liveLang();
            return api('/live/start?lang=' + encodeURIComponent(lang), { method: 'POST' })
                .then(function (r) {
                    st.session = { sid: r.sid, startVT: video.currentTime, rate: video.playbackRate || 1, fed: 0, lang: lang };
                    st.lastVT = video.currentTime;
                    return r.sid;
                })
                .catch(function (e) {
                    console.warn('[lyt-asr] live captions unavailable:', e.message);
                    st.failed = true;
                    return null;
                });
        }

        // ---------- audio capture ----------

        function teardownGraph() {
            for (var i = 0; i < st.graph.length; i++) {
                try { st.graph[i].disconnect(); } catch (_) {}
            }
            st.graph = [];
            st.mode = null;
        }

        function makeProcessor(ctx, onAudio) {
            var proc = ctx.createScriptProcessor(4096, 1, 1);
            proc.onaudioprocess = onAudio;
            return proc;
        }

        function connectSilent(ctx, proc) {
            // ScriptProcessor only runs when it reaches a destination; mute it so
            // the tapped audio is never echoed to the speakers.
            var mute = ctx.createGain();
            mute.gain.value = 0;
            proc.connect(mute);
            mute.connect(ctx.destination);
            st.graph.push(mute);
        }

        function handleAudio(ev) {
            if (st.removed || st.prefetched || !st.enabled) return;
            if (!st.session && !st.failed) {
                // lazy start once playback is underway (opted in via the menu)
                if (!video.paused && video.currentTime > 0) startSession();
            }
            if (!st.session || st.sending) return;
            if (video.paused || video.seeking || video.ended) return;
            var data = ev.inputBuffer.getChannelData(0);
            st.pending.push(new Float32Array(data));
            st.pendingLen += data.length;
            var need = Math.round(TARGET_RATE * CFG.chunkMs / 1000);
            if (st.pendingLen >= need) {
                var merged = new Float32Array(st.pendingLen);
                var off = 0, sum = 0;
                for (var i = 0; i < st.pending.length; i++) {
                    merged.set(st.pending[i], off);
                    off += st.pending[i].length;
                }
                for (var j = 0; j < merged.length; j++) sum += merged[j] * merged[j];
                st.lastRms = Math.sqrt(sum / (merged.length || 1));
                st.pending = [];
                st.pendingLen = 0;
                sendChunk(resample16k(merged, st.audioCtx ? st.audioCtx.sampleRate : 44100));
            }
        }

        function capture() {
            if (st.mode) return;
            var stream = null;
            try {
                stream = video.captureStream ? video.captureStream() : (video.mozCaptureStream && video.mozCaptureStream());
            } catch (e) { /* Firefox may refuse before playback */ }
            if (!stream) return;
            var atrack = stream.getAudioTracks()[0];
            if (!atrack) return; // try again on 'playing'

            var Ctx = global.AudioContext || global.webkitAudioContext;
            var ctx = new Ctx();
            st.audioCtx = ctx;
            if (ctx.state === 'suspended') ctx.resume();
            var src = ctx.createMediaStreamSource(stream);
            var proc = makeProcessor(ctx, handleAudio);
            src.connect(proc);
            connectSilent(ctx, proc);
            st.graph.push(src, proc);
            st.mode = 'stream';
        }

        // Silence watchdog: captureStream can be empty on setups without a real
        // audio output device. When we are clearly getting nothing while the video
        // is audibly playing, re-tap the element audio through Web Audio.
        function tryFallbackCapture() {
            st.fallbackTried = true;
            teardownGraph();
            try {
                // Prefer the player's own graph when the equalizer already created it.
                var p = st.player;
                if (p && p._audioContext && p._sourceNode) {
                    if (p._audioContext.state === 'suspended') p._audioContext.resume();
                    var proc = makeProcessor(p._audioContext, handleAudio);
                    p._sourceNode.connect(proc);
                    connectSilent(p._audioContext, proc);
                    st.graph.push(proc);
                    st.audioCtx = p._audioContext;
                    st.mode = 'tap';
                    console.info('[lyt-asr] captureStream was silent; now tapping the player audio graph');
                    return;
                }
                var Ctx = global.AudioContext || global.webkitAudioContext;
                var ctx = st.audioCtx || new Ctx();
                st.audioCtx = ctx;
                if (ctx.state === 'suspended') ctx.resume();
                var src = ctx.createMediaElementSource(video);
                // keep playback audible: route the element audio to the speakers
                var out = ctx.createGain();
                out.gain.value = 1;
                src.connect(out);
                out.connect(ctx.destination);
                var proc = makeProcessor(ctx, handleAudio);
                src.connect(proc);
                connectSilent(ctx, proc);
                st.graph.push(src, out, proc);
                st.mode = 'element';
                console.info('[lyt-asr] captureStream was silent; now capturing via Web Audio element source');
            } catch (e) {
                console.warn('[lyt-asr] audio fallback failed:', e);
            }
        }

        function maybeFallback() {
            if (st.fallbackTried || !st.session || st.mode !== 'stream') return;
            if (st.session.fed < 1.5) return;
            if (st.lastRms > 0.0001) return;
            if (video.muted || (video.volume || 0) < 0.05) return;
            console.warn('[lyt-asr] captured audio is silent while the video plays — switching capture method');
            tryFallbackCapture();
        }

        function resample16k(f32, fromRate) {
            if (fromRate === TARGET_RATE) return f32;
            var n = Math.round(f32.length * TARGET_RATE / fromRate);
            var out = new Float32Array(n);
            var step = fromRate / TARGET_RATE;
            for (var i = 0; i < n; i++) {
                var x = i * step;
                var i0 = Math.floor(x);
                var frac = x - i0;
                var a = f32[i0] || 0;
                var b = f32[i0 + 1] || a;
                out[i] = a + (b - a) * frac;
            }
            return out;
        }

        function f32ToS16(f32) {
            var out = new Uint8Array(f32.length * 2);
            var dv = new DataView(out.buffer);
            for (var i = 0; i < f32.length; i++) {
                var s = Math.max(-1, Math.min(1, f32[i]));
                dv.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
            }
            return out;
        }

        // ---------- captions ----------

        function clearPartial() {
            if (st.partialCue && st.track) {
                try { st.track.removeCue(st.partialCue); } catch (_) {}
                st.partialCue = null;
            }
        }

        function addCommitCues(words) {
            if (st.removed) return;
            var track = ensureTrack();
            if (!track) return;
            var cur = [], curW = 0, MAXW = 84;
            function width(s) {
                var w = 0;
                for (var i = 0; i < s.length; i++) {
                    var c = s.charCodeAt(i);
                    w += (c >= 0x1100 && c <= 0x9FFF) || (c >= 0xAC00 && c <= 0xD7A3) || (c >= 0xFF00 && c <= 0xFF60) || (c >= 0xFFE0 && c <= 0xFFE6) ? 2 : 1;
                }
                return w;
            }
            function flush() {
                if (!cur.length) return;
                var start = vtOf(cur[0].start), end = vtOf(cur[cur.length - 1].end);
                end = Math.max(end, start + 0.8);
                var text = '';
                for (var i = 0; i < cur.length; i++) {
                    var w = cur[i];
                    if (i > 0 && !w.join) text += ' ';
                    text += w.text;
                }
                try { track.addCue(new VTTCue(start, end, esc(text))); } catch (e) {}
                cur = []; curW = 0;
            }
            for (var i = 0; i < words.length; i++) {
                var w = words[i];
                var t = w.text.replace(/\n/g, '');
                if (!t) continue;
                if (cur.length && (curW + width(t) > MAXW || w.start - cur[cur.length - 1].end > 0.8)) flush();
                cur.push(w);
                curW += width(t);
                if (/[.,!?;。！？…]$/.test(t)) flush();
            }
            flush();
        }

        function updatePartial(text) {
            if (st.removed) return;
            var track = ensureTrack();
            if (!track) return;
            clearPartial();
            if (!text) return;
            var start = vtOf(st.session ? st.session.fed : 0);
            try {
                st.partialCue = new VTTCue(Math.max(0, start - 0.2), start + 2.5, esc(text));
                track.addCue(st.partialCue);
            } catch (e) {}
        }

        // ---------- chunk pipeline ----------

        function sendChunk(pcm16k) {
            if (!st.session || !pcm16k.length) return;
            maybeFallback();
            if (!st.session) return; // switched over; the next chunks come from the new graph
            st.sending = true;
            var dur = pcm16k.length / TARGET_RATE;
            st.session.fed += dur;
            var sid = st.session.sid;
            var body = f32ToS16(pcm16k);
            api('/live/push/' + encodeURIComponent(sid), {
                method: 'POST',
                headers: { 'Content-Type': 'application/octet-stream' },
                body: body.buffer,
            })
                .then(function (res) {
                    st.sending = false;
                    var events = res.events || [];
                    var committedSomething = false;
                    for (var i = 0; i < events.length; i++) {
                        var ev = events[i];
                        if (ev.type === 'commit' && ev.words && ev.words.length) {
                            clearPartial();
                            addCommitCues(ev.words);
                            committedSomething = true;
                            maybeEnable();
                        } else if (ev.type === 'replace' && ev.words) {
                            committedSomething = true;
                        }
                    }
                    if (res.partial) {
                        updatePartial(res.partial);
                        maybeEnable(); // continuous speech may never produce a commit until a pause
                    } else if (committedSomething) clearPartial();
                })
                .catch(function (e) {
                    st.sending = false;
                    console.warn('[lyt-asr] push failed, disabling live captions:', e.message);
                    st.failed = true;
                    stopSession();
                });
        }

        // ---------- video event hooks ----------

        function onPlaying() {
            if (st.removed) return;
            st.failed = false;
            capture();
            // Only fetch exact captions when the user actually enabled the ASR
            // track — opening a video must not trigger server transcription.
            if (st.enabled) startPrefetch();
        }

        function onSeeking() {
            if (st.session && Math.abs(video.currentTime - st.lastVT) > 1.5) {
                stopSession();
                st.pending = [];
                st.pendingLen = 0;
                startSession();
            }
        }

        function onRateChange() {
            if (st.session && Math.abs((video.playbackRate || 1) - st.session.rate) > 0.01) {
                stopSession();
                startSession();
            }
        }

        video.addEventListener('playing', onPlaying);
        video.addEventListener('seeking', onSeeking);
        video.addEventListener('ratechange', onRateChange);
        // commit the open sentence when the video ends (else it stays partial forever)
        video.addEventListener('ended', function () {
            stopSession();
            capture();
        });
        // If playback already started, hook the audio immediately.
        capture();

        // Native subtitle <track>s may already be in the DOM (late attach) —
        // scan once now; afterwards the 'addtrack' listener keeps watch.
        for (var tt = 0; tt < video.textTracks.length; tt++) {
            if (isNativeSubsTrack(video.textTracks[tt])) { removeOurTrack(); break; }
        }
        // and keep scanning briefly, in case tracks were added between page load
        // and attach, or an engine skips the addtrack event
        var scansLeft = 12;
        st.scanTimer = setInterval(function () {
            if (st.removed || scansLeft-- <= 0) { clearInterval(st.scanTimer); return; }
            for (var i = 0; i < video.textTracks.length; i++) {
                if (isNativeSubsTrack(video.textTracks[i])) { removeOurTrack(); break; }
            }
        }, 1000);

        // Re-expose a manual API in case the page swaps videos or wants control.
        global.LYTLiveCaptions = {
            attach: attach,
            setLang: function (lang) {
                CFG.lang = lang;
                stopSession();
            },
            stop: stopSession,
        };
    }

    // Fallback attach ONLY when the LYT factory was not available at load time
    // (wrong script order). When the factory exists, the wrapper above attaches
    // us to the player the moment it is created — attaching earlier here would
    // bind us without the player and block the integrated attach.
    function lateAttach() {
        var v = document.getElementById('videoPlayer') || document.querySelector('video');
        if (v) attach(v, null);
    }
    if (!hadFactoryAtLoad) {
        if (document.readyState === 'complete') lateAttach();
        else document.addEventListener('DOMContentLoaded', lateAttach);
    }
})(window);
