// ── Helpers ────────────────────────────────────────────────────
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (ch) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
}

function safeImageUrl(url, fallback) {
    if (!url) return fallback;
    const trimmed = String(url).trim();
    if (/^(https?:\/\/|\/|data:image\/)/i.test(trimmed)) return trimmed;
    return fallback;
}

// ── Multi-select dropdowns ─────────────────────────────────────
function initMultiSelect(containerId) {
    const root = document.getElementById(containerId);
    if (!root) return;
    const toggle = root.querySelector('.ms-toggle');
    const panel  = root.querySelector('.ms-panel');
    const summary= root.querySelector('.ms-summary');
    const boxes  = [...root.querySelectorAll('input[type="checkbox"]')];
    const PLACEHOLDER = summary.textContent.trim();

    function updateSummary() {
        const labels = boxes.filter(b => b.checked).map(b => b.parentElement.textContent.trim());
        if (labels.length === 0 || labels.length === boxes.length) {
            summary.textContent = PLACEHOLDER;
            return;
        }
        summary.textContent = labels.length <= 2
            ? labels.join(', ')
            : `${labels.slice(0, 2).join(', ')} +${labels.length - 2}`;
    }

    toggle.addEventListener('click', () => {
        panel.hidden = !panel.hidden;
        toggle.setAttribute('aria-expanded', !panel.hidden);
    });

    boxes.forEach(b => b.addEventListener('change', updateSummary));

    const clearBtn = root.querySelector('[data-action="clear"]');
    const allBtn = root.querySelector('[data-action="all"]');

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            boxes.forEach(b => b.checked = false);
            updateSummary();
        });
    }

    if (allBtn) {
        allBtn.addEventListener('click', () => {
            boxes.forEach(b => b.checked = true);
            updateSummary();
        });
    }

    document.addEventListener('click', e => {
        if (!root.contains(e.target) && !panel.hidden) {
            panel.hidden = true;
            toggle.setAttribute('aria-expanded', 'false');
        }
    });

    updateSummary();
}

initMultiSelect('condition-select');
initMultiSelect('format-select');
initMultiSelect('language-select');

// ── Search mode tabs ───────────────────────────────────────────
const modeRadios = document.querySelectorAll('input[name="searchMode"]');

modeRadios.forEach(radio => {
    radio.addEventListener('change', function () {
        const isExact = this.value === 'exact';

        document.getElementById('textbook-fields').style.display = isExact ? 'block' : 'none';
        document.getElementById('note-fields').style.display = isExact ? 'none' : 'block';

        document.querySelectorAll('.mode-tab').forEach(label => label.classList.remove('active'));
        this.closest('.mode-tab').classList.add('active');

        if (isExact) {
            document.querySelectorAll('#format-select input[type="checkbox"]').forEach(cb => {
                cb.checked = false;
                cb.dispatchEvent(new Event('change'));
            });
            document.querySelectorAll('#language-select input[type="checkbox"]').forEach(cb => {
                cb.checked = false;
                cb.dispatchEvent(new Event('change'));
            });
        } else {
            document.querySelectorAll('#condition-select input[type="checkbox"]').forEach(cb => {
                cb.checked = false;
                cb.dispatchEvent(new Event('change'));
            });
        }
    });
});

const initialChecked = document.querySelector('input[name="searchMode"]:checked');
if (initialChecked) {
    initialChecked.dispatchEvent(new Event('change'));
}

// ── Product card renderer ──────────────────────────────────────
function createProductCard(item) {
    const article = document.createElement("article");
    article.className = "product-card";

    let statusTagHtml = "";
    if (item.type === "textbook") {
        if (item.condition === "like_new") {
            statusTagHtml = `<span class="status-tag image-tag-like-new">Like New</span>`;
        } else if (item.condition === "brand_new") {
            statusTagHtml = `<span class="status-tag image-tag-brand-new">Brand New</span>`;
        } else {
            statusTagHtml = `<span class="status-tag tag-used">Used</span>`;
        }
    } else if (item.type === "notes") {
        if (item.format === "handwritten") {
            statusTagHtml = `<span class="status-tag image-tag-handwritten">Handwritten</span>`;
        } else if (item.format === "printed") {
            statusTagHtml = `<span class="status-tag tag-printed">Printed</span>`;
        } else {
            statusTagHtml = `<span class="status-tag tag-digital">Digital</span>`;
        }
    }

    const typeLabel = item.type === 'textbook' ? 'Textbook' : 'Study Notes';
    const typeClass = item.type === 'textbook' ? 'type-textbook' : 'type-notes';

    const fallbackImage = "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80";
    const imageUrl = safeImageUrl(item.image_path, fallbackImage);

    article.innerHTML = `
        <div class="card-image-wrapper">
            <img src="${escapeHTML(imageUrl)}" alt="${escapeHTML(item.title)}">
            ${statusTagHtml}
        </div>
        <div class="card-content">
            <div class="meta-row">
                <span class="course-code">${escapeHTML(item.course_code)}</span>
                <span class="type-badge ${typeClass}">${typeLabel}</span>
            </div>
            <h3 class="card-title">${escapeHTML(item.title)}</h3>
            <div class="card-footer">
                <span class="price">HK$${Number(item.price) || 0}</span>
                <span class="seller"><i class="fas fa-user"></i> ${escapeHTML(item.seller_name)}</span>
            </div>
        </div>
    `;

    article.style.cursor = "pointer";
    article.addEventListener("click", () => {
        const currentSearch = encodeURIComponent(window.location.search);
        window.location.href = `item_details.html?id=${item.id}&from=${currentSearch}`;
    });

    return article;
}

// ── Fetch and render products ──────────────────────────────────
async function fetchAndRenderProducts() {
    const grid = document.querySelector("#browse-product-grid");
    if (!grid) return;
    grid.innerHTML = "<p>Loading items...</p>";

    const urlParams = new URLSearchParams(window.location.search);
    const keyword = urlParams.get('q') || '';

    const apiParams = new URLSearchParams();
    apiParams.set('status', 'available');
    apiParams.set('page_size', '50');
    if (keyword) apiParams.set('q', keyword);

    const checkedRadio = document.querySelector('input[name="searchMode"]:checked');
    let activeMode = checkedRadio ? checkedRadio.value : 'exact';

    if (keyword.toLowerCase() === 'notes') {
        const fuzzyRadio = document.querySelector('input[name="searchMode"][value="fuzzy"]');
        if (fuzzyRadio && !fuzzyRadio.checked) {
            fuzzyRadio.checked = true;
            fuzzyRadio.dispatchEvent(new Event('change'));
        }
        activeMode = 'fuzzy';
        apiParams.set('type', 'notes');
    } else {
        apiParams.set('type', activeMode === 'exact' ? 'textbook' : 'notes');
    }

    let deptSelect;
    if (activeMode === 'exact') {
        deptSelect = document.getElementById('department-textbook');
    } else {
        deptSelect = document.getElementById('department');
    }

    const deptRaw = deptSelect ? deptSelect.value : '';
    if (deptRaw) {
        apiParams.set('department', deptRaw.toUpperCase());
    }

    if (activeMode === 'exact') {
        const conds = Array.from(document.querySelectorAll('#condition-select input:checked'))
            .map(cb => cb.value === 'new'
                ? 'brand_new'
                : (cb.value === 'like-new' ? 'like_new' : 'used'));
        if (conds.length > 0) apiParams.set('condition', conds.join(','));
    } else {
        const formats = Array.from(document.querySelectorAll('#format-select input:checked'))
            .map(cb => cb.value);
        if (formats.length > 0) apiParams.set('format', formats.join(','));

        const languages = Array.from(document.querySelectorAll('#language-select input:checked'))
            .map(cb => cb.value);
        if (languages.length > 0) {
            apiParams.set('language', languages.join(','));
        }
    }

    const sortSelect = document.getElementById('browse-sort');
    if (sortSelect && sortSelect.value) {
        apiParams.set('sort', sortSelect.value);
    }

    console.log("Request URL:", `/listings?${apiParams.toString()}`);

    try {
        const data = await API.get(`/listings?${apiParams.toString()}`);
        grid.innerHTML = "";

        const endOfListMsg = document.getElementById('end-of-list');

        if (data.items.length === 0) {
            grid.innerHTML = `<p style="color:#777; padding: 20px;">No items match your search.</p>`;
            if (endOfListMsg) endOfListMsg.style.display = 'none';
            return;
        }

        data.items.forEach(item => {
            grid.append(createProductCard(item));
        });

        if (endOfListMsg) {
            endOfListMsg.style.display = 'flex';
        }

    } catch (err) {
        console.error("Request failed:", err);
        grid.innerHTML = `<p style="color:red;">Error: ${escapeHTML(err.message)}</p>`;
    }
}

// ── Page initialization ────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const typeParam = urlParams.get('type');

    if (typeParam === 'textbook') {
        document.querySelector('input[name="searchMode"][value="exact"]').checked = true;
        document.getElementById('textbook-fields').style.display = 'block';
        document.getElementById('note-fields').style.display = 'none';
    } else if (typeParam === 'notes') {
        document.querySelector('input[name="searchMode"][value="fuzzy"]').checked = true;
        document.getElementById('textbook-fields').style.display = 'none';
        document.getElementById('note-fields').style.display = 'block';
    }

    fetchAndRenderProducts();

    // ── Sidebar open / close ───────────────────────────────────
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    const filterBtn = document.getElementById('filterToggleBtn');
    const closeBtn = document.getElementById('sidebarClose');

    function openSidebar() {
        sidebar.classList.add('open');
        overlay.classList.add('open');
        setTimeout(() => {
            const checkedRadio = document.querySelector('input[name="searchMode"]:checked');
            if (checkedRadio) checkedRadio.focus();
        }, 50);
    }

    function closeSidebar() {
        sidebar.classList.remove('open');
        overlay.classList.remove('open');
        filterBtn.focus();
    }

    filterBtn.addEventListener('click', openSidebar);
    closeBtn.addEventListener('click', closeSidebar);
    overlay.addEventListener('click', closeSidebar);

    // ── Filter form submission ─────────────────────────────────
    document.getElementById('searchForm').addEventListener('submit', function (e) {
        e.preventDefault();
        fetchAndRenderProducts();
        closeSidebar();
    });

    // ── Sort change ────────────────────────────────────────────
    const sortSelect = document.getElementById('browse-sort');
    if (sortSelect) {
        sortSelect.addEventListener('change', () => {
            fetchAndRenderProducts();
        });
    }

    // ── Inline search ──────────────────────────────────────────
    const browseSearchInput = document.getElementById('browse-search-input');
    const browseSearchBtn = document.getElementById('browse-search-btn');
    const searchError = document.getElementById('browse-search-error');
    const searchContainer = document.getElementById('browse-search-container');

    if (browseSearchInput && browseSearchBtn) {
        const initialQ = urlParams.get('q');
        if (initialQ) browseSearchInput.value = initialQ;

        browseSearchInput.addEventListener('input', () => {
            if (searchError) searchError.style.display = 'none';
            if (searchContainer) searchContainer.classList.remove('error');
        });

        const executeInlineSearch = () => {
            const keyword = browseSearchInput.value.trim();

            if (!keyword) {
                if (searchError) searchError.style.display = 'block';
                if (searchContainer) searchContainer.classList.add('error');
                setTimeout(() => {
                    if (searchContainer) searchContainer.classList.remove('error');
                }, 3000);
                return;
            }

            if (searchError) searchError.style.display = 'none';
            if (searchContainer) searchContainer.classList.remove('error');

            const newUrl = new URL(window.location);
            if (keyword) newUrl.searchParams.set('q', keyword);
            else newUrl.searchParams.delete('q');
            window.history.pushState({}, '', newUrl);

            fetchAndRenderProducts();
        };

        browseSearchBtn.addEventListener('click', executeInlineSearch);
        browseSearchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                executeInlineSearch();
            }
        });
    }
});

