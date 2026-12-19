function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (ch) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
}

function createHomeCard(item) {
    const article = document.createElement("article");
    article.className = "card";

    let tagClass = "image-tag ";

    let displayTag;
    if (item.type === "textbook") {
        if (item.condition === "like_new") {
            displayTag = "Like New";
            tagClass += "tag-like-new";
        } else if (item.condition === "brand_new") {
            displayTag = "Brand New";
            tagClass += "tag-brand-new";
        } else {
            displayTag = "Used";
            tagClass += "used";
        }
    } else {
        if (item.format === "handwritten") {
            displayTag = "Handwritten";
            tagClass += "tag-handwritten";
        } else if (item.format === "printed") {
            displayTag = "Printed";
            tagClass += "tag-printed";
        } else {
            displayTag = "Digital";
            tagClass += "tag-digital";
        }
    }

    const fallbackImage = "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80";
    const imageUrl = item.image_path ? item.image_path : fallbackImage;

    article.innerHTML = `
        <div class="card-img">
            <img src="${escapeHTML(imageUrl)}" alt="${escapeHTML(item.title)}">
            <span class="${tagClass}">${escapeHTML(displayTag)}</span>
        </div>
        <div class="card-content">
            <p class="course-code">${escapeHTML(item.course_code || "")}</p>
            <h3 class="card-title">${escapeHTML(item.title || "")}</h3>
            <p class="price">HK$${Number(item.price) || 0}</p>
        </div>
    `;

    article.style.cursor = "pointer";
    article.addEventListener("click", () => {
        const currentSearch = encodeURIComponent(window.location.search);
        window.location.href = `item_details.html?id=${item.id}&from=${currentSearch}`;
    });

    return article;
}

// ── Pagination state ───────────────────────────────────────────
const PAGE_SIZE = 24;
let currentPage = 1;
let totalAvailable = 0;
let loadedCount = 0;
let loadingHomeProducts = false;

async function loadHomeProducts({ reset = false } = {}) {
    const grid = document.querySelector("#home-card-grid");
    const loadMoreWrap = document.getElementById("load-more-wrap");
    const loadMoreBtn = document.getElementById("load-more-btn");
    const endOfList = document.getElementById("end-of-list");
    if (!grid || loadingHomeProducts) return;

    loadingHomeProducts = true;

    if (reset) {
        currentPage = 1;
        loadedCount = 0;
        totalAvailable = 0;
        grid.innerHTML = "";
    }

    if (loadMoreBtn) {
        loadMoreBtn.disabled = true;
        loadMoreBtn.textContent = "Loading...";
    }

    try {
        const data = await API.get(
            `/listings?status=available&sort=newest&page=${currentPage}&page_size=${PAGE_SIZE}`
        );

        const items = data.items || [];
        totalAvailable = Number(data.total) || 0;

        if (reset) grid.innerHTML = "";

        items.forEach(item => {
            grid.append(createHomeCard(item));
        });

        loadedCount += items.length;

        // ── Footer states ──────────────────────────────────────
        if (loadedCount === 0) {
            grid.innerHTML = "<p>No items available right now.</p>";
            if (loadMoreWrap) loadMoreWrap.hidden = true;
            return;
        }

        const hasMore = loadedCount < totalAvailable && items.length > 0;

        if (loadMoreWrap && loadMoreBtn && endOfList) {
            loadMoreWrap.hidden = false;

            if (hasMore) {
                loadMoreBtn.hidden = false;
                loadMoreBtn.disabled = false;
                loadMoreBtn.textContent = `Load More (${totalAvailable - loadedCount} left)`;
                endOfList.hidden = true;
            } else {
                loadMoreBtn.hidden = true;
                loadMoreBtn.disabled = true;
                endOfList.hidden = false;
            }
        }
    } catch (err) {
        console.error("Failed to load home items:", err);
        if (reset && grid.children.length === 0) {
            grid.innerHTML = "<p>Failed to load items. Please refresh.</p>";
        }
        if (loadMoreBtn) {
            loadMoreBtn.disabled = false;
            loadMoreBtn.textContent = "Load More";
        }
    } finally {
        loadingHomeProducts = false;
    }
}

// ── Page initialization ────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    loadHomeProducts({ reset: true });

    const loadMoreBtn = document.getElementById("load-more-btn");
    if (loadMoreBtn) {
        loadMoreBtn.addEventListener("click", () => {
            if (loadingHomeProducts) return;
            currentPage += 1;
            loadHomeProducts({ reset: false });
        });
    }

    const searchBtn = document.getElementById('search-btn');
    const searchInput = document.getElementById('search-input');

    if (searchBtn && searchInput) {
        const searchError = document.getElementById('search-error');
        const searchBarContainer = document.querySelector('.search-bar');

        searchInput.addEventListener('input', () => {
            if (searchError) searchError.style.display = 'none';
            if (searchBarContainer) searchBarContainer.classList.remove('error');
        });

        searchBtn.addEventListener('click', (e) => {
            e.preventDefault();
            const keyword = searchInput.value.trim();

            if (!keyword) {
                if (searchError) searchError.style.display = 'block';
                if (searchBarContainer) searchBarContainer.classList.add('error');

                setTimeout(() => {
                    if (searchBarContainer) searchBarContainer.classList.remove('error');
                }, 3000);

                return;
            }

            window.location.href = `browse.html?q=${encodeURIComponent(keyword)}`;
        });
    }

    if (localStorage.getItem('just_logged_in') === 'true') {
        const user = API.user();
        if (user) {
            const banner = document.getElementById('welcome-banner');
            const bannerText = document.getElementById('banner-text');
            const closeBtn = document.getElementById('banner-close');

            bannerText.innerHTML = `Welcome back, <strong>${escapeHTML(user.name)}</strong>! 👋`;

            setTimeout(() => banner.classList.add('show'), 100);
            closeBtn.addEventListener('click', () => banner.classList.remove('show'));
            setTimeout(() => banner.classList.remove('show'), 5000);
        }
        localStorage.removeItem('just_logged_in');
    }
});