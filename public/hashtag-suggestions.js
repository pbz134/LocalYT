/**
 * hashtag-suggestions.js — search-bar behaviour for hashtag.html ONLY.
 *
 * While on hashtag.html, the search bar searches hashtags instead of videos:
 * - Typing shows instant hashtag suggestions (no debounce — the hashtag list
 *   comes from the small hashtags.json cache, so matching is local and fast).
 * - Every suggestion shows the hashtag and how many videos carry it.
 * - Click, Enter or the search icon navigates to hashtag.html?tag=<tag>.
 * - Arrow keys + Enter select a suggestion, Escape closes the list.
 */
(function () {
    'use strict';

    const searchInput = document.getElementById('searchInput');
    const searchIcon = document.getElementById('searchIcon');
    const suggestionsContainer = document.getElementById('searchSuggestions');
    if (!searchInput || !suggestionsContainer) return;

    const MAX_SUGGESTIONS = 8;
    let tags = null;          // [{key, display, count}] — from /hashtags.json
    let loading = false;
    let activeIndex = -1;     // keyboard selection
    let currentMatches = [];

    function getLang(en, de) {
        return localStorage.getItem('language') === 'de' ? de : en;
    }

    function loadTags() {
        if (tags || loading) return Promise.resolve();
        loading = true;
        return fetch('/hashtags.json')
            .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
            .then(data => {
                const map = (data && data.tags) || {};
                tags = Object.keys(map).map(key => ({
                    key: key,
                    display: map[key].display || key,
                    count: (map[key].videos || []).length
                })).sort((a, b) => a.key.localeCompare(b.key));
            })
            .catch(() => { tags = []; })
            .finally(() => { loading = false; });
    }

    function handleInput() {
        const raw = searchInput.value.trim().replace(/^#+/, '');
        if (!raw) {
            hideSuggestions();
            return;
        }
        if (!tags) {
            loadTags().then(() => handleInput());
            return;
        }

        const lower = raw.toLowerCase();
        // Prefix matches first, then substring matches — instant, local, no server round-trip
        const prefix = [];
        const contains = [];
        for (const t of tags) {
            if (t.key.indexOf(lower) === 0) prefix.push(t);
            else if (t.key.includes(lower)) contains.push(t);
        }
        renderSuggestions(prefix.concat(contains).slice(0, MAX_SUGGESTIONS));
    }

    function renderSuggestions(matches) {
        suggestionsContainer.innerHTML = '';
        currentMatches = matches;
        activeIndex = -1;

        if (matches.length === 0) {
            suggestionsContainer.style.display = 'none';
            return;
        }

        matches.forEach(tag => {
            const item = document.createElement('div');
            item.className = 'suggestion-item';

            const label = document.createElement('span');
            label.textContent = '#' + tag.display;
            label.style.fontWeight = 'bold';

            const count = document.createElement('span');
            count.textContent = getLang(
                ` · ${tag.count} ${tag.count === 1 ? 'video' : 'videos'}`,
                ` · ${tag.count} ${tag.count === 1 ? 'Video' : 'Videos'}`);
            count.style.color = '#888';
            count.style.fontSize = '13px';

            item.appendChild(label);
            item.appendChild(count);

            const url = `hashtag.html?tag=${encodeURIComponent(tag.key)}`;
            item.addEventListener('click', () => { window.location.href = url; });
            item.addEventListener('mouseup', (e) => {
                if (e.button === 1) { e.preventDefault(); window.open(url, '_blank'); }
            });
            item.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                window.open(url, '_blank');
            });

            suggestionsContainer.appendChild(item);
        });

        suggestionsContainer.style.display = 'block';
    }

    function hideSuggestions() {
        suggestionsContainer.innerHTML = '';
        suggestionsContainer.style.display = 'none';
        currentMatches = [];
        activeIndex = -1;
    }

    function goToTag(tagValue) {
        const tag = (tagValue || '').trim().replace(/^#+/, '');
        if (!tag) return;
        window.location.href = `hashtag.html?tag=${encodeURIComponent(tag)}`;
    }

    // Instant suggestions while typing
    searchInput.addEventListener('input', handleInput);
    searchInput.addEventListener('focus', () => {
        loadTags();
        if (searchInput.value.trim()) handleInput();
    });

    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            if (!currentMatches.length) return;
            e.preventDefault();
            const items = suggestionsContainer.querySelectorAll('.suggestion-item');
            activeIndex = e.key === 'ArrowDown'
                ? Math.min(activeIndex + 1, currentMatches.length - 1)
                : Math.max(activeIndex - 1, 0);
            items.forEach((el, i) => el.classList.toggle('active-suggestion', i === activeIndex));
            if (items[activeIndex]) {
                searchInput.value = '#' + currentMatches[activeIndex].display;
            }
        } else if (e.key === 'Enter') {
            const chosen = activeIndex >= 0 && currentMatches[activeIndex]
                ? currentMatches[activeIndex].key
                : searchInput.value;
            goToTag(chosen);
        } else if (e.key === 'Escape') {
            hideSuggestions();
            searchInput.blur();
        }
    });

    if (searchIcon) {
        searchIcon.addEventListener('click', () => goToTag(searchInput.value));
    }

    // Close suggestions on outside click
    document.addEventListener('click', (e) => {
        if (!searchInput.contains(e.target) && !suggestionsContainer.contains(e.target)) {
            hideSuggestions();
        }
    });
})();
