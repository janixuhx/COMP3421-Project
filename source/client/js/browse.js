// 1. 搜索模式切换逻辑（radio）
document.querySelectorAll('input[name="searchMode"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
        const isExact = e.target.value === 'exact';

        document.getElementById('textbook-fields').hidden = !isExact;
        document.getElementById('note-fields').hidden = isExact;

        // 保留原来的「切换时清空另一侧 department」逻辑
        if (isExact) {
            document.getElementById('department').value = '';
        } else {
            document.getElementById('department-textbook').value = '';
        }
    });
    const label = radio.closest('.mode-tab');
    if (label) {
        label.addEventListener('click', () => {
            radio.focus();
        });
    }
});

// 2. 通用多选框组件初始化函数
function initMultiSelect(containerId) {
    const root = document.getElementById(containerId);
    if (!root) return;

    const toggle = root.querySelector('.ms-toggle');
    const panel  = root.querySelector('.ms-panel');
    const summary= root.querySelector('.ms-summary');
    const boxes  = [...root.querySelectorAll('input[type="checkbox"]')];
    const PLACEHOLDER = summary.textContent.trim();

    function updateSummary() {
        const labels = boxes.filter(b => b.checked)
            .map(b => b.parentElement.textContent.trim());

        if (labels.length === 0 || labels.length === boxes.length) {
            summary.textContent = PLACEHOLDER;
            return;
        }

        summary.textContent = labels.length <= 2
            ? labels.join(', ')
            : `${labels.slice(0, 2).join(', ')} +${labels.length - 2}`;
    }

    function open()  { panel.hidden = false; toggle.setAttribute('aria-expanded', 'true'); }
    function close() { panel.hidden = true;  toggle.setAttribute('aria-expanded', 'false'); }

    toggle.addEventListener('click', () => panel.hidden ? open() : close());
    boxes.forEach(b => b.addEventListener('change', updateSummary));

    const clearBtn = root.querySelector('[data-action="clear"]');
    const allBtn = root.querySelector('[data-action="all"]');

    if (clearBtn) clearBtn.addEventListener('click', () => {
        boxes.forEach(b => b.checked = false); updateSummary();
    });
    if (allBtn) allBtn.addEventListener('click', () => {
        boxes.forEach(b => b.checked = true);  updateSummary();
    });

    document.addEventListener('click', e => {
        if (!root.contains(e.target) && !panel.hidden) {
            close();
        }
    });

    updateSummary();
}

// 初始化 Condition 和 Format
initMultiSelect('condition-select');
initMultiSelect('format-select');

// 3. 表单提交逻辑
document.getElementById('searchForm').addEventListener('submit', function(e) {
    e.preventDefault();

    // 获取条件多选框
    const conditions = Array.from(document.querySelectorAll('#condition-select input[type="checkbox"]:checked')).map(cb => cb.value);

    // 获取格式多选框
    const formats = Array.from(document.querySelectorAll('#format-select input[type="checkbox"]:checked')).map(cb => cb.value);

    // 获取下拉单选框 (Subject Code 已被移除，统一用 department-textbook)
    const deptTextbook = document.getElementById('department-textbook').value;
    const deptNote = document.getElementById('department').value;

    // 打印控制台看效果
    console.log("=== 搜索条件 ===");
    console.log("教材部门:", deptTextbook);
    console.log("笔记部门:", deptNote);
    console.log("Condition多选:", conditions);
    console.log("Format多选:", formats);

    alert("Search triggered! (Check console for details)");
});

document.addEventListener('DOMContentLoaded', () => {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    const openBtn = document.getElementById('filterToggleBtn');
    const closeBtn = document.getElementById('sidebarClose');

    function openSidebar() {
        sidebar.classList.add('open');
        overlay.classList.add('open');

        // 🔑 新增：侧边栏打开后，自动把焦点放到当前选中的单选框上
        // 注意：加一个极短的延迟（50ms）是为了配合滑出动画，体验更顺滑
        setTimeout(() => {
            const checkedRadio = document.querySelector('input[name="searchMode"]:checked');
            if (checkedRadio) {
                checkedRadio.focus();
            }
        }, 50);
    }

    function closeSidebar() {
        sidebar.classList.remove('open');
        overlay.classList.remove('open');

        // 🔑 新增：关闭时，把焦点还给外面的 Filter 按钮
        openBtn.focus();
    }

    // 绑定点击事件
    openBtn.addEventListener('click', openSidebar);
    closeBtn.addEventListener('click', closeSidebar);
    overlay.addEventListener('click', closeSidebar);

    // 可选优化：点击搜索按钮后，自动收起侧边栏看结果
    const searchForm = document.getElementById('searchForm');
    if (searchForm) {
        searchForm.addEventListener('submit', () => {
            closeSidebar();
        });
    }
});

// Browse Page - 动态渲染商品列表

// 1. 定义浏览页商品数据蓝图
class Product {
    constructor(category, imageUrl, condition, courseCode, title, price, sellerName) {
        this.category = category;     // "textbook" 或 "notes"
        this.imageUrl = imageUrl;
        this.condition = condition;   // "Like New", "Handwritten", "Used"
        this.courseCode = courseCode;
        this.title = title;
        this.price = price;
        this.sellerName = sellerName;
    }
}

// 2. 模拟数据库里的商品数据
const products = [
    new Product("textbook", "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80", "Like New", "COMP2411", "Database Systems (8th Edition)", 250, "John D."),
    new Product("notes", "https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=400&q=80", "Handwritten", "MATH1013", "Calculus Complete Summary Notes", 50, "Sarah W."),
    new Product("textbook", "https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=400&q=80", "Used", "PHYS1001", "University Physics with Modern Physics", 120, "Mike T."),
    new Product("textbook", "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80", "Like New", "COMP2411", "Database Systems (8th Edition)", 250, "John D."),
    new Product("notes", "https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=400&q=80", "Handwritten", "MATH1013", "Calculus Complete Summary Notes", 50, "Sarah W."),
    new Product("textbook", "https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=400&q=80", "Used", "PHYS1001", "University Physics with Modern Physics", 120, "Mike T."),
    new Product("textbook", "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80", "Like New", "COMP2411", "Database Systems (8th Edition)", 250, "John D."),
    new Product("notes", "https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=400&q=80", "Handwritten", "MATH1013", "Calculus Complete Summary Notes", 50, "Sarah W."),
    new Product("textbook", "https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=400&q=80", "Used", "PHYS1001", "University Physics with Modern Physics", 120, "Mike T.")
];

// 3. 生成单张商品卡片
function createProductCard(product) {
    const article = document.createElement("article");
    article.className = "product-card";
    article.dataset.category = product.category; // 用于以后做筛选

    // 图片区域 + 状态标签
    const imgWrapper = document.createElement("div");
    imgWrapper.className = "card-image-wrapper";

    const img = document.createElement("img");
    img.src = product.imageUrl;
    img.alt = product.title;

    const tag = document.createElement("span");
    tag.textContent = product.condition;
    // 根据状态赋予不同的颜色类名
    let tagClass = "status-tag ";
    if (product.condition === "Like New") tagClass += "image-tag-like-new";
    else if (product.condition === "Handwritten") tagClass += "image-tag-handwritten";
    else tagClass += "tag-used";
    tag.className = tagClass;

    imgWrapper.append(img, tag);

    // 内容区域
    const content = document.createElement("div");
    content.className = "card-content";

    const course = document.createElement("span");
    course.className = "course-code";
    course.textContent = product.courseCode;

    const title = document.createElement("h3");
    title.className = "card-title";
    title.textContent = product.title;

    // 底部：价格和卖家
    const footer = document.createElement("div");
    footer.className = "card-footer";

    const price = document.createElement("span");
    price.className = "price";
    price.textContent = `$${product.price}`;

    const seller = document.createElement("span");
    seller.className = "seller";
    seller.innerHTML = `<i class="fas fa-user"></i> ${product.sellerName}`;

    footer.append(price, seller);
    content.append(course, title, footer);

    article.append(imgWrapper, content);
    return article;
}

// 4. 渲染商品网格
function renderProducts() {
    const grid = document.querySelector("#browse-product-grid");
    if (!grid) return;
    grid.innerHTML = "";
    products.forEach(item => {
        grid.append(createProductCard(item));
    });
}

// 5. 执行渲染
renderProducts();