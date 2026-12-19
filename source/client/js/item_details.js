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

function getSavedItemsKey() {
    const user = API.user();
    return `cb_saved_${user && user.id ? user.id : "guest"}`;
}

function getSavedItemIds() {
    try {
        const raw = localStorage.getItem(getSavedItemsKey());
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
}

function setSavedItemIds(ids) {
    localStorage.setItem(getSavedItemsKey(), JSON.stringify(ids));
}

// ── Item details page ──────────────────────────────────────────
document.addEventListener("DOMContentLoaded", async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const itemId = urlParams.get('id');

    if (!itemId) {
        alert("Item not found.");
        window.location.href = 'browse.html';
        return;
    }

    const dom = {
        title: document.getElementById("item-title"),
        course: document.getElementById("item-course"),
        tagsContainer: document.getElementById("item-tags"),
        price: document.getElementById("item-price"),
        image: document.getElementById("item-image"),
        seller: document.getElementById("item-seller"),
        dept: document.getElementById("item-dept"),
        email: document.getElementById("item-email"),
        desc: document.getElementById("item-desc"),
        orderBtn: document.getElementById("order-btn"),
        saveBtn: document.getElementById("save-btn")
    };

    const fallbackDetailImage = "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=800&q=80";

    dom.image.onerror = () => {
        dom.image.src = fallbackDetailImage;
    };

    let currentListing = null;

    // ── Load listing ───────────────────────────────────────────
    try {
        const data = await API.get(`/listings/${itemId}`);
        currentListing = data.listing;

        document.title = `${currentListing.title} - CampusBookHub`;
        dom.title.textContent = currentListing.title;
        dom.course.textContent = currentListing.course_code;
        dom.price.textContent = currentListing.price;
        dom.seller.textContent = currentListing.seller_name;
        dom.dept.textContent = currentListing.seller_department
            ? `Department of ${currentListing.seller_department}`
            : "PolyU Student";
        dom.desc.textContent = currentListing.description || "No description provided.";
        dom.email.textContent = currentListing.seller_email || "N/A";

        const imageUrl = safeImageUrl(currentListing.image_path, fallbackDetailImage);
        dom.image.src = imageUrl;
        dom.image.alt = currentListing.title;

        // ── Breadcrumb ─────────────────────────────────────────
        const breadcrumbNav = document.getElementById('breadcrumb-nav');
        if (breadcrumbNav) {
            const fromParam = urlParams.get('from');
            const backUrl = fromParam && fromParam.startsWith('?')
                ? `browse.html${fromParam}`
                : 'browse.html';

            breadcrumbNav.innerHTML = `
                <a href="${escapeHTML(backUrl)}">Search Results</a>
                <span class="separator">/</span>
                <span class="current">${escapeHTML(currentListing.title)}</span>
            `;
        }

        // ── Tags ───────────────────────────────────────────────
        let tagsHtml = "";
        if (currentListing.type === 'textbook') {
            tagsHtml += `<span class="status-tag tag-type-textbook">Textbook</span>`;
        } else if (currentListing.type === 'notes') {
            tagsHtml += `<span class="status-tag tag-type-notes">Study Notes</span>`;
        }

        if (currentListing.type === 'notes') {
            if (currentListing.format === 'digital') tagsHtml += `<span class="status-tag tag-digital">Digital</span>`;
            else if (currentListing.format === 'printed') tagsHtml += `<span class="status-tag tag-printed">Printed</span>`;
            else if (currentListing.format === 'handwritten') tagsHtml += `<span class="status-tag tag-handwritten">Handwritten</span>`;
        } else if (currentListing.type === 'textbook') {
            if (currentListing.condition === 'brand_new') tagsHtml += `<span class="status-tag tag-brand-new">Brand New</span>`;
            else if (currentListing.condition === 'like_new') tagsHtml += `<span class="status-tag tag-like-new">Like New</span>`;
            else if (currentListing.condition === 'used') tagsHtml += `<span class="status-tag tag-used">Used</span>`;
        }

        if (currentListing.language === 'en') tagsHtml += `<span class="status-tag tag-en">English</span>`;
        else if (currentListing.language === 'zh') tagsHtml += `<span class="status-tag tag-zh">Chinese</span>`;
        else if (currentListing.language === 'bilingual') tagsHtml += `<span class="status-tag tag-bilingual">Bilingual</span>`;

        if (dom.tagsContainer) {
            dom.tagsContainer.innerHTML = tagsHtml;
        }

        // ── Order button state ─────────────────────────────────
        const currentUser = API.user();
        if (currentListing.status === 'sold') {
            dom.orderBtn.textContent = "Sold Out";
            dom.orderBtn.disabled = true;
            dom.orderBtn.style.backgroundColor = "#94a3b8";
            dom.orderBtn.style.cursor = "not-allowed";
        } else if (currentListing.status === 'reserved') {
            dom.orderBtn.textContent = "Reserved";
            dom.orderBtn.disabled = true;
            dom.orderBtn.style.backgroundColor = "#94a3b8";
            dom.orderBtn.style.cursor = "not-allowed";
        } else if (currentListing.status === 'removed') {
            dom.orderBtn.textContent = "Unavailable";
            dom.orderBtn.disabled = true;
            dom.orderBtn.style.backgroundColor = "#94a3b8";
            dom.orderBtn.style.cursor = "not-allowed";
        } else if (currentUser && currentUser.id === currentListing.seller_id) {
            dom.orderBtn.textContent = "This is your item";
            dom.orderBtn.disabled = true;
            dom.orderBtn.style.backgroundColor = "#94a3b8";
            dom.orderBtn.style.cursor = "not-allowed";
        }

    } catch (err) {
        console.error("Error loading listing:", err);
        dom.title.textContent = "Item not found";
        dom.desc.textContent = "The item you are looking for does not exist.";
    }

    // ── Place order ────────────────────────────────────────────
    dom.orderBtn.addEventListener("click", async () => {
        if (!currentListing) return;
        if (!API.token()) {
            alert("Please login to place an order.");
            window.location.href = `login.html`;
            return;
        }

        dom.orderBtn.disabled = true;
        dom.orderBtn.textContent = "Processing...";

        try {
            await API.post('/orders', { listing_id: currentListing.id });
            alert("Order placed successfully!");
            window.location.href = 'dashboard.html';
        } catch (err) {
            alert(`Failed to order: ${err.message}`);
            dom.orderBtn.disabled = false;
            dom.orderBtn.textContent = "Order Now";
        }
    });

    // ── Save / favourite ───────────────────────────────────────
    const updateSaveBtnUI = (isSaved) => {
        dom.saveBtn.classList.toggle("saved", isSaved);
        dom.saveBtn.innerHTML = isSaved
            ? '<i class="fas fa-heart"></i> Saved'
            : '<i class="far fa-heart"></i> Save';
    };

    if (currentListing) {
        updateSaveBtnUI(getSavedItemIds().includes(currentListing.id));
    }

    dom.saveBtn.addEventListener("click", () => {
        if (!currentListing) return;
        const ids = getSavedItemIds();
        const idx = ids.indexOf(currentListing.id);
        let isSaved;
        if (idx === -1) {
            ids.push(currentListing.id);
            isSaved = true;
        } else {
            ids.splice(idx, 1);
            isSaved = false;
        }
        setSavedItemIds(ids);
        updateSaveBtnUI(isSaved);
    });

    // ── Related items ──────────────────────────────────────────
    renderRelatedItems(currentListing?.course_code);
});

// ── Related items loader ───────────────────────────────────────
async function renderRelatedItems(courseCode) {
    const grid = document.getElementById("related-grid");
    if (!grid) return;

    const currentItemId = Number(new URLSearchParams(window.location.search).get('id'));
    const fallbackCardImage = "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80";

    try {
        const query = courseCode
            ? `?course_code=${encodeURIComponent(courseCode)}&status=available`
            : '?status=available';
        const data = await API.get(`/listings${query}`);
        const items = data.items
            .filter(item => item.id !== currentItemId)
            .slice(0, 4);

        grid.innerHTML = "";

        if (items.length === 0) {
            grid.innerHTML = "<p>No related items found.</p>";
            return;
        }

        items.forEach(item => {
            const article = document.createElement("article");
            article.className = "card";
            article.style.cursor = "pointer";

            const imageUrl = safeImageUrl(item.image_path, fallbackCardImage);

            const typeLabel = item.type === 'textbook' ? 'Textbook' : 'Study Notes';
            const typeClass = item.type === 'textbook' ? 'tag-type-textbook' : 'tag-type-notes';

            article.innerHTML = `
                <div class="card-img">
                    <img src="${escapeHTML(imageUrl)}" alt="${escapeHTML(item.title)}">
                </div>
                <div class="card-content">
                    <div class="meta-row">
                        <span class="course-code">${escapeHTML(item.course_code)}</span>
                        <span class="status-tag ${typeClass}">${typeLabel}</span>
                    </div>
                    <h3 class="card-title">${escapeHTML(item.title)}</h3>
                    <p class="price">HK$${Number(item.price) || 0}</p>
                </div>
            `;

            article.addEventListener('click', () => {
                window.location.href = `item_details.html?id=${item.id}`;
            });
            grid.appendChild(article);
        });
    } catch (err) {
        console.error("Failed to load related items:", err);
    }
}