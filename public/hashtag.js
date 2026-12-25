/**
 * hashtag.js — makes hashtags in video titles, descriptions and comments
 * blue and clickable, regardless of any styling settings.
 *
 * How it works:
 * - Injects a stylesheet that forces .hashtag-link to YouTube's link blue
 *   (#3ea6ff) with !important, so it wins over the "blue titles" scheme,
 *   Retro/Classic themes or any other color setting.
 * - Watches the DOM (MutationObserver, debounced) and wraps every hashtag
 *   (#Word) found in the places where titles, descriptions and comments are
 *   rendered — .video-title, .current-video-title, .video-description and
 *   .comment-text — into a real <a class="hashtag-link"> pointing to
 *   hashtag.html?tag=<tag>.
 * - The wrap happens on text nodes only (never inside existing <a> links,
 *   scripts, etc.), so it is safe, idempotent and cannot touch escaped HTML.
 * - Click / middle click / right click on a hashtag open the hashtag page;
 *   the events are stopped from propagating so the surrounding video-card
 *   click handlers (navigate to the video) do not fire.
 *
 * Load this script on every page that shows titles, descriptions or comments
 * (it is passive and does nothing if none of those elements exist).
 */
(function () {
    'use strict';

    // --- Optional setting: "Highlight video hashtags" (Settings > Appearance >
    //     Visual Style), ON by default. When switched off, hashtag.js does not
    //     linkify anything on video.html. hashtag.html always renders (it
    //     needs its own titles/descriptions linkified). localStorage is
    //     checked synchronously at script load; the settings page writes this
    //     key whenever "Save Appearance Settings" is used.
    if (location.pathname.endsWith('/video.html')) {
        let highlightEnabled = true;
        try {
            const stored = JSON.parse(localStorage.getItem('highlightVideoHashtags') || '{}');
            if (stored && stored.enabled === false) highlightEnabled = false;
        } catch (e) { /* malformed value -> keep default (on) */ }
        if (!highlightEnabled) return;
    }

    // --- CSS: blue with !important wins over every styling setting ---------
    const style = document.createElement('style');
    style.id = 'hashtag-link-style';
    style.textContent = `
        a.hashtag-link, a.hashtag-link:link, a.hashtag-link:visited,
        a.hashtag-link:hover, a.hashtag-link:active {
            color: #3ea6ff !important;
            text-decoration: none;
        }
        a.hashtag-link:hover {
            text-decoration: underline;
        }
    `;
    document.head.appendChild(style);

    // Elements whose text may contain hashtags (titles, descriptions, comments)
    const TARGET_SELECTOR =
        '.video-title, .current-video-title, .video-description, .comment-text';

    // Never linkify inside these
    const SKIP_TAGS = { A: true, SCRIPT: true, STYLE: true, TEXTAREA: true, CODE: true, PRE: true };

    // Hashtag: '#' + at least one letter/digit/underscore (Unicode aware).
    const HASHTAG_REGEX = /#([\p{L}\p{N}_]+)/gu;

    function hashtagUrl(tag) {
        return 'hashtag.html?tag=' + encodeURIComponent(tag);
    }

    function openHashtag(url, newTab) {
        if (newTab) window.open(url, '_blank');
        else window.location.href = url;
    }

    function wireHashtagLink(a) {
        const url = a.getAttribute('href');
        // Left click: go to the hashtag page, but keep the surrounding video
        // card's click handler (navigate to the video) from firing.
        a.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openHashtag(url, e.ctrlKey || e.metaKey);
        });
        // Middle click / right click: open in a new tab (same behaviour the
        // site uses for titles), again without triggering the card handlers.
        const newTabHandler = (e) => {
            e.preventDefault();
            e.stopPropagation();
            openHashtag(url, true);
        };
        a.addEventListener('mouseup', (e) => { if (e.button === 1) newTabHandler(e); });
        a.addEventListener('auxclick', (e) => { if (e.button === 1) newTabHandler(e); });
        a.addEventListener('contextmenu', newTabHandler);
    }

    // Split one text node around hashtags and replace it with
    // [text, <a>, text, ...] so the surrounding element's styling applies to
    // the plain parts while every hashtag becomes its own link.
    function linkifyTextNode(node) {
        const text = node.nodeValue;
        if (!text || text.indexOf('#') === -1) return;

        HASHTAG_REGEX.lastIndex = 0;
        let match;
        const fragments = []; // {isTag, text}
        let last = 0;
        while ((match = HASHTAG_REGEX.exec(text)) !== null) {
            const tag = match[1];
            if (!tag) continue;
            // Require the character before '#' to be a separator (not a word
            // character), so URLs like example.com/page#anchor stay untouched.
            const before = match.index > 0 ? text[match.index - 1] : '';
            if (before && /[\p{L}\p{N}_]/u.test(before)) continue;
            if (match.index > last) fragments.push({ isTag: false, text: text.slice(last, match.index) });
            fragments.push({ isTag: true, text: match[0], tag: tag });
            last = match.index + match[0].length;
        }
        if (fragments.length === 0) return;
        if (last < text.length) fragments.push({ isTag: false, text: text.slice(last) });

        const frag = document.createDocumentFragment();
        for (const f of fragments) {
            if (f.isTag) {
                const a = document.createElement('a');
                a.className = 'hashtag-link';
                a.href = hashtagUrl(f.tag);
                a.textContent = f.text; // includes the '#'
                wireHashtagLink(a);
                frag.appendChild(a);
            } else {
                frag.appendChild(document.createTextNode(f.text));
            }
        }
        node.parentNode.replaceChild(frag, node);
    }

    function decorateElement(el) {
        if (!el || el.nodeType !== 1) return;
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
            acceptNode(node) {
                const p = node.parentNode;
                if (!p || SKIP_TAGS[p.nodeName]) return NodeFilter.FILTER_REJECT;
                return node.nodeValue && node.nodeValue.indexOf('#') !== -1
                    ? NodeFilter.FILTER_ACCEPT
                    : NodeFilter.FILTER_SKIP;
            }
        });
        // Collect first: mutating the tree while walking it is unsafe.
        const nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        for (const node of nodes) linkifyTextNode(node);
    }

    function decorate(root) {
        if (!root) return;
        if (root.nodeType === 1) {
            if (root.matches && root.matches(TARGET_SELECTOR)) decorateElement(root);
            if (root.querySelectorAll) {
                root.querySelectorAll(TARGET_SELECTOR).forEach(decorateElement);
            }
        }
    }

    // --- Watch the DOM so dynamically rendered cards/comments are covered --
    let rafPending = false;

    function scheduleDecorate() {
        if (rafPending) return;
        rafPending = true;
        requestAnimationFrame(() => {
            rafPending = false;
            decorate(document.body);
        });
    }

    // Ignore mutation records caused by our own inserted links, so the
    // observer does not loop on itself.
    function onlyOurOwnLinks(mutation) {
        for (const node of mutation.addedNodes) {
            if (node.nodeType === 1 && node.classList && node.classList.contains('hashtag-link')) continue;
            return false;
        }
        return mutation.removedNodes.length === 0 ||
            Array.from(mutation.removedNodes).every(n => n.nodeType === 1 && n.classList && n.classList.contains('hashtag-link'));
    }

    const observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
            if (onlyOurOwnLinks(m)) continue;
            scheduleDecorate();
            return;
        }
    });

    function start() {
        decorate(document.body);
        observer.observe(document.body, { childList: true, subtree: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
        start();
    }

    // Expose for pages that want to linkify manually (e.g. hashtag.html)
    window.LYTHashtags = { decorate, hashtagUrl };
})();
