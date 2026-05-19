// ========================================
// LusGame Static - API Utilities
// ========================================

const CONFIG = {
    API_BASE: 'https://fun4time.com',
    GAME_SOURCE: 'https://22game.net',
    // !!! IMPORTANT: Update this to your actual game icon CDN domain !!!
    // Example: 'https://cdn.22game.net' or 'https://fun4time.com'
    ICON_DOMAIN: 'https://fun4time.com',
    GQL_ENDPOINT: 'https://fun4time.com/gql',
    LOGIN_EMAIL: '343526124@qq.com',
    LOGIN_PASSWORD: 'Lb119955',
    STATIC_PATH: '.'
};

let _token = localStorage.getItem('lusgame_token') || null;

// ========================================
// Auth
// ========================================
async function login() {
    if (_token) return _token;
    try {
        const res = await fetch(`${CONFIG.API_BASE}/api/h5/game/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({ email: CONFIG.LOGIN_EMAIL, password: CONFIG.LOGIN_PASSWORD })
        });
        const json = await res.json();
        if (json.code === 200 && json.token) {
            _token = json.token;
            localStorage.setItem('lusgame_token', _token);
        }
    } catch (err) {
        console.warn('Login failed:', err.message);
    }
    return _token;
}

function getAuthHeaders() {
    const headers = {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
    };
    if (_token) headers['Authorization'] = 'Bearer ' + _token;
    return headers;
}

// ========================================
// GraphQL
// ========================================
async function gql(query) {
    const token = await login();
    const headers = getAuthHeaders();
    try {
        const res = await fetch(CONFIG.GQL_ENDPOINT, {
            method: 'POST',
            headers,
            body: JSON.stringify({ query })
        });
        const json = await res.json();
        if (json.errors) {
            console.warn('GraphQL errors:', json.errors);
        }
        return json.data || null;
    } catch (err) {
        console.warn('GraphQL fetch failed:', err.message);
        return null;
    }
}

// ========================================
// Game Queries
// ========================================
async function fetchBestGames(limit = 300) {
    const data = await gql(`query { Games(query: { params: { is_show: true, page: 1, limit: ${limit}, order_by: "clicks", order_direction: "desc" } }) { data { id name url icon_image_id category { id name } image { file_path } } } }`);
    return data?.Games?.data || [];
}

async function fetchNewGames(limit = 120) {
    const data = await gql(`query { Games(query: { params: { is_show: true, page: 1, limit: ${limit}, order_by: "id", order_direction: "desc" } }) { data { id name url icon_image_id category { id name } image { file_path } } } }`);
    return data?.Games?.data || [];
}

async function fetchCategoryGames(categoryId, limit = 28, page = 1) {
    const data = await gql(`query { Games(query: { params: { game_category: ${categoryId}, is_show: true, limit: ${limit}, page: ${page}, order_by: "clicks", order_direction: "desc" } }) { data { id name url icon_image_id category { name } image { file_path } } } }`);
    return data?.Games?.data || [];
}

async function fetchGameDetail(gameUrl) {
    const data = await gql(`query { Games(query: { params: { url: "${gameUrl}", is_show: true } }) { data { id name url description short_desc category { id name } image { file_path } big_image { file_path } is_vertical_screen play_type engine_type } } }`);
    return data?.Games?.data?.[0] || null;
}

async function fetchDiscover(excludeIds = [], limit = 12) {
    const excludeStr = excludeIds.length ? `exclude_ids: [${excludeIds.join(',')}]` : '';
    const data = await gql(`query { Games(query: { params: { is_show: true, limit: ${limit}, ${excludeStr} } }) { data { id name url icon_image_id image { file_path } } } }`);
    return data?.Games?.data || [];
}

// ========================================
// Utilities
// ========================================
function getIconUrl(game) {
    if (!game || !game.image || !game.image.file_path) return '';
    return CONFIG.ICON_DOMAIN + game.image.file_path;
}

function getBigImageUrl(game) {
    if (!game || !game.big_image || !game.big_image.file_path) return getIconUrl(game);
    return CONFIG.ICON_DOMAIN + game.big_image.file_path;
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function gameCardHtml(game, opts = {}) {
    const iconUrl = getIconUrl(game);
    const slug = game.url;
    const playUrl = 'game.html?game=' + encodeURIComponent(slug);
    const delay = opts.delay || 0;
    const small = opts.small ? 'candy-card--small' : '';
    const cls = opts.cls || '';

    return `<a href="${playUrl}" class="candy-card ${small} ${cls}" title="${escapeHtml(game.name)}" style="animation-delay:${delay}s">
        <div class="content-games-item-img">
            <img src="${iconUrl}" alt="${escapeHtml(game.name)}" loading="lazy" width="300" height="300" onerror="this.style.opacity=0.5">
            <div class="content-games-item-overlay">
                <span class="content-games-item-title">${escapeHtml(game.name)}</span>
            </div>
        </div>
    </a>`;
}

function renderGameGrid(games, containerId, opts = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;
    if (!games || games.length === 0) {
        container.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:60px;color:#999;">No games found.</div>';
        return;
    }
    const html = games.map((game, idx) => gameCardHtml(game, {
        delay: idx * 0.05,
        small: opts.small,
        cls: opts.cls
    })).join('');
    container.innerHTML = html;
}

function renderGameScroll(games, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    if (!games || games.length === 0) {
        container.innerHTML = '';
        return;
    }
    const html = games.slice(0, 20).map((game, idx) => gameCardHtml(game, {
        delay: idx * 0.03,
        small: true
    })).join('');
    container.innerHTML = html;
}

function extractCategories(games) {
    const map = new Map();
    games.forEach(g => {
        if (g.category && g.category.id) {
            map.set(g.category.id, g.category);
        }
    });
    return Array.from(map.values());
}

function buildCategoryBar(categories, activeId, onClickFn) {
    let html = `<button class="candy-category-pill ${!activeId ? 'active' : ''}" data-cid="" onclick="${onClickFn}(null)">All</button>`;
    categories.forEach(cat => {
        const active = activeId == cat.id ? 'active' : '';
        html += `<button class="candy-category-pill ${active}" data-cid="${cat.id}" onclick="${onClickFn}(${cat.id}, '${escapeHtml(cat.name)}')">${escapeHtml(cat.name)}</button>`;
    });
    return html;
}

function getUrlParam(name) {
    return new URLSearchParams(window.location.search).get(name) || '';
}

function buildQueryParams() {
    return window.location.search || '';
}
