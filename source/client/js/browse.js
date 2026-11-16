
// 侧边栏 UI 逻辑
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
            summary.textContent = PLACEHOLDER; return;
        }
        summary.textContent = labels.length <= 2 ? labels.join(', ') : `${labels.slice(0, 2).join(', ')} +${labels.length - 2}`;
    }

    toggle.addEventListener('click', () => {
        panel.hidden = !panel.hidden;
        toggle.setAttribute('aria-expanded', !panel.hidden);
    });
    boxes.forEach(b => b.addEventListener('change', updateSummary));

    const clearBtn = root.querySelector('[data-action="clear"]');
    const allBtn = root.querySelector('[data-action="all"]');
    if (clearBtn) clearBtn.addEventListener('click', () => { boxes.forEach(b => b.checked = false); updateSummary(); });
    if (allBtn) allBtn.addEventListener('click', () => { boxes.forEach(b => b.checked = true); updateSummary(); });

    document.addEventListener('click', e => {
        if (!root.contains(e.target) && !panel.hidden) { panel.hidden = true; toggle.setAttribute('aria-expanded', 'false'); }
    });
    updateSummary();
}

initMultiSelect('condition-select');
initMultiSelect('format-select');


// Tab 切换逻辑
const modeRadios = document.querySelectorAll('input[name="searchMode"]');

modeRadios.forEach(radio => {
    radio.addEventListener('change', function() {
        const isExact = this.value === 'exact';

        document.getElementById('textbook-fields').style.display = isExact ? 'block' : 'none';
        document.getElementById('note-fields').style.display = isExact ? 'none' : 'block';

        document.querySelectorAll('.mode-tab').forEach(label => label.classList.remove('active'));
        this.closest('.mode-tab').classList.add('active');
    });
});

const initialChecked = document.querySelector('input[name="searchMode"]:checked');
if (initialChecked) {
    initialChecked.dispatchEvent(new Event('change'));
}

// 数据请求与渲染核心逻辑
function createProductCard(item) {
    const article = document.createElement("article");
    article.className = "product-card";

    let tagClass = "status-tag ";
    if (item.type === "textbook") {
        if (item.condition === "like_new") { displayTag = "Like New"; tagClass += "image-tag-like-new"; }
        else if (item.condition === "brand_new") { displayTag = "Brand New"; tagClass += "image-tag-like-new"; }
        else { displayTag = "Used"; tagClass += "tag-used"; }
    } else {
        if (item.format === "handwritten") { displayTag = "Handwritten"; tagClass += "image-tag-handwritten"; }
        else { displayTag = item.format === "printed" ? "Printed" : "Digital"; tagClass += "tag-used"; }
    }

    const imageUrl = item.image_path ? item.image_path : "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80";

    article.innerHTML = `
        <div class="card-image-wrapper">
            <img src="${imageUrl}" alt="${item.title}">
            <span class="${tagClass}">${displayTag}</span>
        </div>
        <div class="card-content">
            <span class="course-code">${item.course_code}</span>
            <h3 class="card-title">${item.title}</h3>
            <div class="card-footer">
                <span class="price">HK$${item.price}</span>
                <span class="seller"><i class="fas fa-user"></i> ${item.seller_name}</span>
            </div>
        </div>
    `;

    article.style.cursor = "pointer";
    article.addEventListener("click", () => {
        window.location.href = `item_details.html?id=${item.id}`;
    });

    return article;
}

async function fetchAndRenderProducts() {
    const grid = document.querySelector("#browse-product-grid");
    if (!grid) return;
    grid.innerHTML = "<p>Loading items...</p>";

    const urlParams = new URLSearchParams(window.location.search);
    const keyword = urlParams.get('q') || '';

    const apiParams = new URLSearchParams();
    apiParams.set('status', 'available');
    if (keyword) apiParams.set('q', keyword);

    const checkedRadio = document.querySelector('input[name="searchMode"]:checked');
    const activeMode = checkedRadio ? checkedRadio.value : 'exact';
    apiParams.set('type', activeMode === 'exact' ? 'textbook' : 'notes');

    if (activeMode === 'exact') {
        deptSelect = document.getElementById('department-textbook');
    } else {
        deptSelect = document.getElementById('department');
    }
    const deptRaw = deptSelect ? deptSelect.value : '';

    if (deptRaw) {
        const DEPT_MAP = { comp: 'COMP', math: 'AMA', eng: 'EEE' };
        apiParams.set('department', DEPT_MAP[deptRaw] || deptRaw);
    }

    // 读取 Condition (映射给后端)
    const conds = Array.from(document.querySelectorAll('#condition-select input:checked'))
        .map(cb => cb.value === 'new' ? 'brand_new' : (cb.value === 'like-new' ? 'like_new' : 'used'));
    if (conds.length > 0) apiParams.set('condition', conds.join(','));

    const formats = Array.from(document.querySelectorAll('#format-select input:checked')).map(cb => cb.value);
    if (formats.length > 0) apiParams.set('format', formats.join(','));

    console.log("准备请求的 URL:", `/listings?${apiParams.toString()}`);

    try {
        const data = await API.get(`/listings?${apiParams.toString()}`);
        grid.innerHTML = "";

        if (data.items.length === 0) {
            grid.innerHTML = `<p style="color:#777; padding: 20px;">No items match your search.</p>`;
            return;
        }

        data.items.forEach(item => {
            grid.append(createProductCard(item));
        });

    } catch (err) {
        console.error("请求失败:", err);
        grid.innerHTML = `<p style="color:red;">Error: ${err.message}</p>`;
    }
}

// 表单提交与侧边栏交互
document.getElementById('searchForm').addEventListener('submit', function(e) {
    e.preventDefault();
    fetchAndRenderProducts();

    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarOverlay').classList.remove('open');
});

document.addEventListener('DOMContentLoaded', () => {
    // 页面刚进来时，先执行一次渲染
    fetchAndRenderProducts();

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
});