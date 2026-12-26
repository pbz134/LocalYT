/**
 * LocalYT Broadcast Popup
 * =======================
 * One-time announcement popup broadcast from the debug tool.
 *
 * Behavior:
 *  - Fetches "LocalYT-Rev-Files/broadcast.json" (written by debug.py ->
 *    "Broadcast Message to Users").
 *  - The file contains: { "message", "broadcastAt", "expiryHours" }.
 *  - If the file is missing / unreadable / empty, NO popup is shown.
 *  - If more than "expiryHours" have passed since "broadcastAt", the message
 *    is expired and NO popup is shown.
 *  - Otherwise every visitor sees the popup once per browser (tracked in
 *    localStorage keyed to the broadcast time), on whatever page they visit.
 */
(function () {
    'use strict';

    /* ---------------------------- Config ---------------------------- */
    const BROADCAST_FILE   = 'LocalYT-Rev-Files/broadcast.json';
    const STORAGE_KEY      = 'lyt_broadcast_seen_v1';
    const POPUP_ID         = 'lyt-broadcast-popup';

    /* --------------------------- Utilities -------------------------- */
    function applyImportant(el, styles) {
        for (const key of Object.keys(styles)) {
            const prop = key.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
            try { el.style.setProperty(prop, String(styles[key]), 'important'); } catch (e) {}
        }
    }

    function getSeen() {
        try { return localStorage.getItem(STORAGE_KEY); } catch (e) { return null; }
    }

    function setSeen(id) {
        try { localStorage.setItem(STORAGE_KEY, id); } catch (e) {}
    }

    function formatExpiry(broadcastMs, expiryHours) {
        const d = new Date(broadcastMs + expiryHours * 3600 * 1000);
        try {
            return d.toLocaleString(undefined, {
                year: 'numeric', month: 'short', day: 'numeric',
                hour: '2-digit', minute: '2-digit'
            });
        } catch (e) { return d.toLocaleString(); }
    }

    /* ------------------------ Broadcast state ----------------------- */
    function getActiveBroadcast() {
        return fetch(BROADCAST_FILE + '?ts=' + Date.now(), { cache: 'no-store' })
            .then(res => (res.ok ? res.json() : null))
            .then(data => {
                if (!data || typeof data !== 'object') return null;
                const message = String(data.message || '').trim();
                if (!message) return null;
                const broadcastMs = Date.parse(data.broadcastAt);
                if (isNaN(broadcastMs)) return null;
                const expiryHours = parseFloat(data.expiryHours);
                if (!isFinite(expiryHours) || expiryHours <= 0) return null;
                // Expired: broadcast time + expiry already in the past
                if (Date.now() >= broadcastMs + expiryHours * 3600 * 1000) return null;
                return { message, broadcastMs, expiryHours };
            })
            .catch(() => null);
    }

    /* ----------------------- Popup management ----------------------- */
    function buildPopup(bc) {
        const prev = document.getElementById(POPUP_ID);
        if (prev) prev.remove();

        const overlay = document.createElement('div');
        overlay.id = POPUP_ID;
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        applyImportant(overlay, {
            position: 'fixed', top: '0', left: '0', right: '0', bottom: '0',
            background: 'rgba(0,0,0,0.7)', zIndex: '2147483646',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '20px', boxSizing: 'border-box', fontFamily: 'Arial,sans-serif',
        });

        const box = document.createElement('div');
        applyImportant(box, {
            background: '#1a1a1a', color: '#d2cfcf', border: '1px solid #333',
            borderRadius: '8px', width: '100%', maxWidth: '520px', maxHeight: '85vh',
            display: 'flex', flexDirection: 'column',
            boxShadow: '0 20px 60px rgba(0,0,0,0.8)', overflow: 'hidden',
            fontFamily: 'Arial,sans-serif', textAlign: 'left',
        });

        const header = document.createElement('div');
        applyImportant(header, { padding: '18px 24px', borderBottom: '1px solid #333', background: '#111' });
        const h1 = document.createElement('h1');
        applyImportant(h1, { margin: '0', fontSize: '20px', fontWeight: 'normal', color: '#fff', fontFamily: 'Arial,sans-serif' });
        h1.textContent = 'Announcement';
        const hp = document.createElement('p');
        applyImportant(hp, { margin: '6px 0 0 0', fontSize: '13px', color: '#888', fontFamily: 'Arial,sans-serif' });
        hp.textContent = 'A message from the LocalYT team.';
        header.appendChild(h1); header.appendChild(hp);

        const content = document.createElement('div');
        applyImportant(content, {
            padding: '20px 24px', overflowY: 'auto', flex: '1',
            whiteSpace: 'pre-wrap', fontSize: '14px', lineHeight: '1.7',
            color: '#d2cfcf', minHeight: '60px', fontFamily: 'Arial,sans-serif',
            wordBreak: 'break-word', userSelect: 'text',
        });
        content.textContent = bc.message;

        const footer = document.createElement('div');
        applyImportant(footer, {
            padding: '16px 24px', borderTop: '1px solid #333', background: '#111',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            gap: '16px', flexWrap: 'wrap',
        });

        const hint = document.createElement('span');
        applyImportant(hint, { fontSize: '12px', color: '#888', fontFamily: 'Arial,sans-serif' });
        hint.textContent = 'This message is shown once and expires ' + formatExpiry(bc.broadcastMs, bc.expiryHours) + '.';

        const btn = document.createElement('button');
        btn.id = 'lyt-broadcast-dismiss';
        btn.type = 'button';
        btn.textContent = 'Got it';
        applyImportant(btn, {
            padding: '10px 24px', background: '#c00', color: '#fff',
            border: 'none', borderRadius: '4px', fontSize: '14px',
            cursor: 'pointer', fontFamily: 'Arial,sans-serif', fontWeight: 'bold',
        });

        footer.appendChild(hint); footer.appendChild(btn);
        box.appendChild(header); box.appendChild(content); box.appendChild(footer);
        overlay.appendChild(box);

        (document.body || document.documentElement).appendChild(overlay);

        function dismiss() {
            setSeen(String(bc.broadcastMs));
            const el = document.getElementById(POPUP_ID);
            if (el) el.remove();
            document.removeEventListener('keydown', onKey);
        }
        function onKey(e) {
            if (e.key === 'Escape' || e.key === 'Enter') dismiss();
        }

        btn.addEventListener('click', dismiss);
        document.addEventListener('keydown', onKey);
    }

    /* --------------------------- Init ------------------------------- */
    function init() {
        if (!document.body && !document.documentElement) {
            setTimeout(init, 50);
            return;
        }
        getActiveBroadcast().then(bc => {
            if (!bc) return;
            if (getSeen() === String(bc.broadcastMs)) return; // already shown once
            buildPopup(bc);
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
