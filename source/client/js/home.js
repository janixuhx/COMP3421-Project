// ==========================================
// Home Page - 动态渲染最新商品
// ==========================================

// 1. 定义商品数据蓝图
class HomeCard {
    constructor(courseCode, title, price, condition, imageUrl) {
        this.courseCode = courseCode;
        this.title = title;
        this.price = price;
        this.condition = condition;
        this.imageUrl = imageUrl; // 新增图片链接
    }
}

// 2. 模拟数据
const homeTextbooks = [
    new HomeCard("COMP2411", "Database Systems: The Complete Book", 250, "Brand New", "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80"),
    new HomeCard("AMA1130", "Calculus: Early Transcendentals", 180, "Used", "https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=400&q=80"),
    new HomeCard("COMP3421", "Web Application Design Notes", 120, "Brand New", "https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=400&q=80"),
    new HomeCard("PHYS1001", "University Physics with Modern Physics", 150, "Used", "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=400&q=80"),
    new HomeCard("COMP2411", "Database Systems: The Complete Book", 250, "Brand New", "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80"),
    new HomeCard("AMA1130", "Calculus: Early Transcendentals", 180, "Used", "https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=400&q=80"),
    new HomeCard("COMP3421", "Web Application Design Notes", 120, "Brand New", "https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=400&q=80"),
    new HomeCard("PHYS1001", "University Physics with Modern Physics", 150, "Used", "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=400&q=80"),
    new HomeCard("COMP2411", "Database Systems: The Complete Book", 250, "Brand New", "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80"),
    new HomeCard("AMA1130", "Calculus: Early Transcendentals", 180, "Used", "https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=400&q=80"),
    new HomeCard("COMP3421", "Web Application Design Notes", 120, "Brand New", "https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=400&q=80"),
    new HomeCard("PHYS1001", "University Physics with Modern Physics", 150, "Used", "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=400&q=80"),
    new HomeCard("COMP2411", "Database Systems: The Complete Book", 250, "Brand New", "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80"),
    new HomeCard("AMA1130", "Calculus: Early Transcendentals", 180, "Used", "https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=400&q=80"),
    new HomeCard("COMP3421", "Web Application Design Notes", 120, "Brand New", "https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=400&q=80"),
    new HomeCard("PHYS1001", "University Physics with Modern Physics", 150, "Used", "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=400&q=80")
];

// 3. 生成单张卡片
function createHomeCard(cardData) {
    const article = document.createElement("article");
    article.className = "card";

    // 图片区和标签
    const imgDiv = document.createElement("div");
    imgDiv.className = "card-img";

    // --- 新增图片元素 ---
    const img = document.createElement("img");
    img.src = cardData.imageUrl;
    img.alt = cardData.title;
    imgDiv.append(img); // 把图片加进去
    // --------------------

    const tagSpan = document.createElement("span");
    tagSpan.className = cardData.condition === "Used" ? "image-tag used" : "image-tag";
    tagSpan.textContent = cardData.condition;
    imgDiv.append(tagSpan);

    // 内容区
    const contentDiv = document.createElement("div");
    contentDiv.className = "card-content";

    const courseP = document.createElement("p");
    courseP.className = "course-code";
    courseP.textContent = cardData.courseCode;

    const titleH3 = document.createElement("h3");
    titleH3.className = "card-title";
    titleH3.textContent = cardData.title;

    const priceP = document.createElement("p");
    priceP.className = "price";
    priceP.textContent = `$${cardData.price}`;

    contentDiv.append(courseP, titleH3, priceP);
    article.append(imgDiv, contentDiv);

    return article;
}

// 4. 渲染列表
function renderHomeCards() {
    const grid = document.querySelector("#home-card-grid");
    if (!grid) return; // 防止在非首页报错
    grid.innerHTML = "";
    homeTextbooks.forEach(item => {
        grid.append(createHomeCard(item));
    });
}

// 5. 执行渲染
renderHomeCards();

// ==========================================
// 欢迎横幅逻辑
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    // 1. 检查暗号：是不是刚刚从登录页跳过来的？
    if (localStorage.getItem('just_logged_in') === 'true') {

        // 2. 从 api.js 缓存里拿到用户信息
        const user = API.user();

        if (user) {
            const banner = document.getElementById('welcome-banner');
            const bannerText = document.getElementById('banner-text');
            const closeBtn = document.getElementById('banner-close');

            // 设置文字
            bannerText.textContent = `Welcome back, ${user.name}! 👋`;

            // 延迟一点点触发滑入动画 (等 DOM 渲染完)
            setTimeout(() => {
                banner.classList.add('show');
            }, 100);

            // 3. 点击关闭按钮隐藏横幅
            closeBtn.addEventListener('click', () => {
                banner.classList.remove('show');
            });

            // 4. 5秒后自动滑出消失
            setTimeout(() => {
                banner.classList.remove('show');
            }, 5000);
        }

        // 5. 用完暗号立刻销毁，防止刷新页面还一直弹
        localStorage.removeItem('just_logged_in');
    }
});