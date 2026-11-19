function createHomeCard(item) {
    const article = document.createElement("article");
    article.className = "card";

    let tagClass = "image-tag ";

    if (item.type === "textbook") {
        if (item.condition === "like_new") { displayTag = "Like New"; tagClass += "tag-like-new"; }
        else if (item.condition === "brand_new") { displayTag = "Brand New"; tagClass += "tag-brand-new"; }
        else { displayTag = "Used"; tagClass += "used"; }
    } else {
        if (item.format === "handwritten") { displayTag = "Handwritten"; tagClass += "tag-handwritten"; }
        else if (item.format === "printed") { displayTag = "Printed"; tagClass += "tag-printed"; }
        else { displayTag = "Digital"; tagClass += "tag-digital"; }
    }

    const imageUrl = item.image_path ? item.image_path : "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80";

    article.innerHTML = `
        <div class="card-img">
            <img src="${imageUrl}" alt="${item.title}">
            <span class="${tagClass}">${displayTag}</span>
        </div>
        <div class="card-content">
            <p class="course-code">${item.course_code}</p>
            <h3 class="card-title">${item.title}</h3>
            <p class="price">HK$${item.price}</p>
        </div>
    `;

    article.style.cursor = "pointer";
    article.addEventListener("click", () => {
        const currentSearch = encodeURIComponent(window.location.search);
        window.location.href = `item_details.html?id=${item.id}&from=${currentSearch}`;
    });

    return article;
}

async function loadHomeProducts() {
    const grid = document.querySelector("#home-card-grid");
    if (!grid) return;

    try {
        const data = await API.get('/listings?status=available&page_size=8');
        grid.innerHTML = "";

        if (data.items.length === 0) {
            grid.innerHTML = "<p>No items available right now.</p>";
            return;
        }

        data.items.forEach(item => {
            grid.append(createHomeCard(item));
        });
    } catch (err) {
        console.error("Failed to load home items:", err);
    }
}

// 页面初始化 (搜索、渲染、横幅)
document.addEventListener('DOMContentLoaded', () => {
    loadHomeProducts();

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

            bannerText.innerHTML = `Welcome back, <strong>${user.name}</strong>! 👋`;

            setTimeout(() => banner.classList.add('show'), 100);
            closeBtn.addEventListener('click', () => banner.classList.remove('show'));
            setTimeout(() => banner.classList.remove('show'), 5000);
        }
        localStorage.removeItem('just_logged_in');
    }
});