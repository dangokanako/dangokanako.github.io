'use strict';

const searchDialog = document.querySelector('.nexmoe-local-search');
const searchInput = searchDialog.querySelector('.search-input');
const searchStatus = searchDialog.querySelector('.search-status');
const searchResults = searchDialog.querySelector('.search-results');
const searchIndexUrl = new URL(searchDialog.dataset.indexUrl, document.baseURI);

let indexRequest;
let searchPosts;
let searchTimer;

function normalizeSearchText(text) {
    return text.normalize('NFKC').toLowerCase();
}

async function fetchSearchIndex() {
    const response = await fetch(searchIndexUrl);
    if (!response.ok) throw new Error('Search index could not be loaded');

    const entries = await response.json();
    return entries.map(post => ({
        title: post.title,
        url: new URL(post.path, searchIndexUrl),
        text: post.text,
        normalizedTitle: normalizeSearchText(post.title),
        normalizedText: normalizeSearchText(post.text)
    }));
}

function searchSnippet(post, bodyPosition) {
    // Normalization can change the length of the text before a hit.
    let position = bodyPosition;
    if (position > 0 && post.text.length !== post.normalizedText.length) {
        let start = 0;
        let end = post.text.length;
        while (start < end) {
            const middle = Math.floor((start + end) / 2);
            if (normalizeSearchText(post.text.slice(0, middle)).length < position) {
                start = middle + 1;
            } else {
                end = middle;
            }
        }
        position = start;
    }

    const start = Math.max(0, position - 32);
    const end = start + 112;
    return `${start > 0 ? '…' : ''}${post.text.slice(start, end).trim()}${end < post.text.length ? '…' : ''}`;
}

function renderSearchResults() {
    if (!searchPosts) return;

    const query = normalizeSearchText(searchInput.value).trim();
    searchResults.replaceChildren();
    if (!query) {
        searchStatus.textContent = '';
        return;
    }

    const terms = [...new Set(query.split(/\s+/))];
    const matches = [];
    for (const post of searchPosts) {
        const positions = terms.map(term => ({
            title: post.normalizedTitle.indexOf(term),
            body: post.normalizedText.indexOf(term)
        }));
        if (positions.some(match => match.title < 0 && match.body < 0)) continue;

        const titleMatches = positions.filter(match => match.title >= 0).length;
        const bodyMatches = positions.filter(match => match.body >= 0).map(match => match.body);
        matches.push({
            post,
            score: post.normalizedTitle.includes(query) ? terms.length + 1 : titleMatches,
            bodyPosition: bodyMatches.length ? Math.min(...bodyMatches) : 0
        });
    }

    matches.sort((first, second) => second.score - first.score);
    searchStatus.textContent = matches.length ? `找到 ${matches.length} 篇文章` : '没有找到文章';

    const items = document.createDocumentFragment();
    for (const { post, bodyPosition } of matches) {
        const item = document.createElement('li');
        const link = document.createElement('a');
        const title = document.createElement('strong');
        const snippet = document.createElement('span');
        link.href = post.url;
        title.textContent = post.title;
        snippet.textContent = searchSnippet(post, bodyPosition);
        link.append(title, snippet);
        item.appendChild(link);
        items.appendChild(item);
    }
    searchResults.appendChild(items);
}

async function openSiteSearch() {
    searchDialog.showModal();
    searchInput.focus();

    if (!searchPosts) {
        searchStatus.textContent = '正在加载文章索引…';
        indexRequest ||= fetchSearchIndex();
        try {
            searchPosts = await indexRequest;
        } catch {
            indexRequest = undefined;
            searchStatus.textContent = '加载文章索引失败，请关闭搜索后重试。';
            return;
        }
    }

    renderSearchResults();
}

function scheduleSearch() {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(renderSearchResults, 100);
}

for (const trigger of document.querySelectorAll('.nexmoe-search-trigger')) {
    trigger.addEventListener('click', openSiteSearch);
}

searchInput.addEventListener('input', event => {
    if (!event.isComposing) scheduleSearch();
});
searchInput.addEventListener('compositionend', scheduleSearch);

searchDialog.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.isComposing) return;
    event.preventDefault();
    searchDialog.close();
});

searchDialog.addEventListener('click', event => {
    if (event.target === searchDialog) searchDialog.close();
});
