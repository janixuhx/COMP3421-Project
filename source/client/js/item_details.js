// ==========================================
// Item Detail - 动态渲染逻辑
// ==========================================

document.addEventListener("DOMContentLoaded", () => {
    // 1. 获取 URL 参数中的商品 ID (如果有的话)
    const urlParams = new URLSearchParams(window.location.search);
    const itemId = urlParams.get('id') || 1; // 默认显示 id=1 的商品

    // 2. 模拟数据源 (可以按 id 查找)
    const mockDatabase = {
        1: {
            id: 1,
            course: "COMP2411",
            title: "Database Systems (8th Edition)",
            price: 250,
            condition: "Like New",
            image: "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=800&q=80",
            seller: "John D.",
            dept: "Department of Computing",
            description: "Barely used textbook. No highlights or writing inside. \nIncludes the access code (unused). \nMeet up at PolyU library or via SF Express."
        },
        2: {
            id: 2,
            course: "MATH1013",
            title: "Calculus Complete Summary Notes",
            price: 50,
            condition: "Handwritten",
            image: "https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=800&q=80",
            seller: "Sarah W.",
            dept: "Department of Applied Mathematics",
            description: "Complete handwritten notes for the whole semester. \nVery clear and easy to read. \nPerfect for final exam review."
        }
    };

    // 3. 获取 DOM 元素
    const dom = {
        title: document.getElementById("item-title"),
        course: document.getElementById("item-course"),
        condition: document.getElementById("item-condition"),
        price: document.getElementById("item-price"),
        image: document.getElementById("item-image"),
        seller: document.getElementById("item-seller"),
        email: document.getElementById("item-email"), // 新增邮箱
        desc: document.getElementById("item-desc"),
        breadcrumbTitle: document.getElementById("breadcrumb-title"),
        saveBtn: document.getElementById("save-btn")
    };

    // 4. 渲染数据
    const item = mockDatabase[itemId] || mockDatabase[1];

    document.title = `${item.title} - CampusBookHub`;
    dom.title.textContent = item.title;
    dom.breadcrumbTitle.textContent = item.title;
    dom.course.textContent = item.course;
    dom.condition.textContent = item.condition;
    dom.price.textContent = item.price;
    dom.image.src = item.image;
    dom.image.alt = item.title;
    dom.seller.textContent = item.seller;
    dom.email.textContent = `${item.seller.split(' ')[0].toLowerCase()}@connect.polyu.hk`;
    // 自动生成假邮箱
    dom.desc.textContent = item.description;

    // 动态调整标签颜色
    if (item.condition === "Handwritten") {
        dom.condition.style.backgroundColor = "#a855f7"; // 紫色
    } else if (item.condition === "Used") {
        dom.condition.style.backgroundColor = "#eab308"; // 黄色
    }

    // 5. 交互逻辑
    // 收藏按钮
    dom.saveBtn.addEventListener("click", () => {
        dom.saveBtn.classList.toggle("saved");
        const isSaved = dom.saveBtn.classList.contains("saved");
        if (isSaved) {
            dom.saveBtn.innerHTML = '<i class="fas fa-heart"></i> Saved';
        } else {
            dom.saveBtn.innerHTML = '<i class="far fa-heart"></i> Save this Item';
        }
    });

    // 6. 渲染推荐列表 (复用 home.js 的思路)
    renderRelatedItems();
});

function renderRelatedItems() {
    const grid = document.getElementById("related-grid");
    if (!grid) return;

    // 假数据
    const relatedData = [
        { course: "COMP2411", title: "Database Systems: The Complete Book", price: 250, condition: "Brand New", image: "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80" },
        { course: "AMA1130", title: "Calculus: Early Transcendentals", price: 180, condition: "Used", image: "https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=400&q=80" },
        { course: "COMP3421", title: "Web Application Design Notes", price: 120, condition: "Brand New", image: "https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=400&q=80" }
    ];

    grid.innerHTML = "";
    relatedData.forEach(item => {
        const article = document.createElement("article");
        article.className = "card";
        article.style.cursor = "pointer";
        // 点击推荐卡片跳转，带上 id 参数（这里为了演示随便给个 id）
        article.addEventListener('click', () => {
            window.location.href = `item_detail.html?id=${Math.floor(Math.random() * 2) + 1}`;
        });

        article.innerHTML = `
            <div class="card-img">
                <img src="${item.image}" alt="${item.title}">
                <span class="image-tag ${item.condition === 'Used' ? 'used' : ''}">${item.condition}</span>
            </div>
            <div class="card-content">
                <p class="course-code">${item.course}</p>
                <h3 class="card-title">${item.title}</h3>
                <p class="price">$${item.price}</p>
            </div>
        `;
        grid.appendChild(article);
    });
}