document.addEventListener("DOMContentLoaded", async () => {
    // 1. 获取 URL 参数中的商品 ID
    const urlParams = new URLSearchParams(window.location.search);
    const itemId = urlParams.get('id');

    if (!itemId) {
        alert("Item not found.");
        window.location.href = 'browse.html';
        return;
    }

    // 2. 获取 DOM 元素
    const dom = {
        title: document.getElementById("item-title"),
        course: document.getElementById("item-course"),
        condition: document.getElementById("item-condition"),
        price: document.getElementById("item-price"),
        image: document.getElementById("item-image"),
        seller: document.getElementById("item-seller"),
        email: document.getElementById("item-email"),
        desc: document.getElementById("item-desc"),
        breadcrumbTitle: document.getElementById("breadcrumb-title"),
        orderBtn: document.getElementById("order-btn"),
        saveBtn: document.getElementById("save-btn")
    };

    let currentListing = null;

    // 3. 从后端拉取真实数据
    try {
        const data = await API.get(`/listings/${itemId}`);
        currentListing = data.listing;

        // 更新页面标题
        document.title = `${currentListing.title} - CampusBookHub`;
        dom.breadcrumbTitle.textContent = currentListing.title;

        // 填装数据
        dom.title.textContent = currentListing.title;
        dom.course.textContent = currentListing.course_code;
        dom.price.textContent = currentListing.price;
        dom.seller.textContent = currentListing.seller_name;
        dom.desc.textContent = currentListing.description || "No description provided.";

        // 处理图片
        const imageUrl = currentListing.image_path
            ? currentListing.image_path
            : "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=800&q=80";
        dom.image.src = imageUrl;
        dom.image.alt = currentListing.title;

        // 处理邮箱 (后端没返回 email，这里用名字拼接一个假的)
        const emailPrefix = currentListing.seller_name.split(' ')[0].toLowerCase();
        dom.email.textContent = `${emailPrefix}@connect.polyu.hk`;

        // 处理标签 (Textbook -> condition, Notes -> format)
        let tagText = currentListing.condition || currentListing.format || "Available";
        let tagBg = "#22c55e"; // 默认绿色
        if (tagText === "like_new") { tagText = "Like New"; }
        else if (tagText === "brand_new") { tagText = "Brand New"; }
        else if (tagText === "used") { tagText = "Used"; tagBg = "#eab308"; } // 黄色
        else if (tagText === "handwritten") { tagText = "Handwritten"; tagBg = "#a855f7"; } // 紫色

        dom.condition.textContent = tagText;
        dom.condition.style.backgroundColor = tagBg;

        // ==========================================
        // 4. 核心逻辑：根据商品状态处理购买按钮
        // ==========================================
        const currentUser = API.user();

        if (currentListing.status === 'sold') {
            dom.orderBtn.textContent = "Sold Out";
            dom.orderBtn.disabled = true;
            dom.orderBtn.style.backgroundColor = "#94a3b8"; // 灰色
            dom.orderBtn.style.cursor = "not-allowed";
        }
        else if (currentListing.status === 'reserved') {
            dom.orderBtn.textContent = "Reserved";
            dom.orderBtn.disabled = true;
            dom.orderBtn.style.backgroundColor = "#94a3b8";
            dom.orderBtn.style.cursor = "not-allowed";
        }
        else if (currentUser && currentUser.id === currentListing.seller_id) {
            dom.orderBtn.textContent = "This is your item";
            dom.orderBtn.disabled = true;
            dom.orderBtn.style.backgroundColor = "#94a3b8";
            dom.orderBtn.style.cursor = "not-allowed";
        }

    } catch (err) {
        console.error("Error loading listing:", err);
        dom.title.textContent = "Item not found";
        dom.desc.textContent = "The item you are looking for does not exist or has been removed.";
    }

    // 5. 交互逻辑：下单
    dom.orderBtn.addEventListener("click", async () => {
        if (!currentListing) return;

        // 如果没登录，引导去登录
        if (!API.token()) {
            alert("Please login to place an order.");
            window.location.href = `login.html`;
            return;
        }

        // 防止重复点击
        dom.orderBtn.disabled = true;
        dom.orderBtn.textContent = "Processing...";

        try {
            // 调用后端下单接口
            const res = await API.post('/orders', {
                listing_id: currentListing.id
            });

            // 下单成功，跳转到订单页面
            alert("Order placed successfully! Please proceed to meetup.");
            window.location.href = 'dashboard.html'; // 你的 dashboard 里有 orders 页签

        } catch (err) {
            alert(`Failed to order: ${err.message}`);
            dom.orderBtn.disabled = false;
            dom.orderBtn.textContent = "Order Now";
        }
    });

    // 6. 收藏按钮动画（保留你的）
    dom.saveBtn.addEventListener("click", () => {
        dom.saveBtn.classList.toggle("saved");
        const isSaved = dom.saveBtn.classList.contains("saved");
        if (isSaved) {
            dom.saveBtn.innerHTML = '<i class="fas fa-heart"></i> Saved';
        } else {
            dom.saveBtn.innerHTML = '<i class="far fa-heart"></i> Save';
        }
    });

    // 7. 渲染相关推荐 (真实请求)
    renderRelatedItems(currentListing?.course_code);
});

// 渲染推荐列表
async function renderRelatedItems(courseCode) {
    const grid = document.getElementById("related-grid");
    if (!grid) return;

    try {
        // 去后端搜同一个课程代码的其他商品（排除当前这个）
        const query = courseCode ? `?course_code=${courseCode}&status=available` : '?status=available';
        const data = await API.get(`/listings${query}`);

        // 截取前 4 个
        const items = data.items.slice(0, 4);

        grid.innerHTML = "";
        if (items.length === 0) {
            grid.innerHTML = "<p>No related items found.</p>";
            return;
        }

        items.forEach(item => {
            const article = document.createElement("article");
            article.className = "card";
            article.style.cursor = "pointer";

            const imageUrl = item.image_path ? item.image_path : "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80";
            const displayTag = item.condition || item.format || "Used";

            article.innerHTML = `
                <div class="card-img">
                    <img src="${imageUrl}" alt="${item.title}">
                    <span class="image-tag ${item.condition === 'used' ? 'used' : ''}">${displayTag}</span>
                </div>
                <div class="card-content">
                    <p class="course-code">${item.course_code}</p>
                    <h3 class="card-title">${item.title}</h3>
                    <p class="price">HK$${item.price}</p>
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