// Tab 切换核心逻辑
function switchTab(tabId, element) {
    // 1. 隐藏所有的内容区块
    const sections = document.querySelectorAll('.content-section');
    sections.forEach(section => {
        section.classList.remove('active');
    });

    // 2. 显示当前点击的目标区块
    const targetSection = document.getElementById(tabId);
    if (targetSection) {
        targetSection.classList.add('active');
    }

    // 3. 处理侧边栏菜单的高亮 (Active 状态)
    // 如果是从右上角铃铛点击进来的，找不到 element，我们通过 id 去找对应的菜单项
    const navItems = document.querySelectorAll('.nav-item');

    if (element) {
        // 如果直接点击了菜单项
        navItems.forEach(item => item.classList.remove('active'));
        element.classList.add('active');
    } else {
        // 如果是通过 JS 代码或者顶部铃铛触发的，根据 tabId 匹配菜单项
        navItems.forEach(item => {
            item.classList.remove('active');
            // 简单匹配一下 onclick 里的字符串
            if(item.getAttribute('onclick').includes(tabId)) {
                item.classList.add('active');
            }
        });
    }
}
// ── My Listings 交互逻辑 ──────────────────────────────────────

// 1. 定义数据源（类似 Lab 8 的 tasks 数组）
let listingsData = [
    {
        id: 1, // 给每一项一个唯一 ID，方便后续查找
        title: "Calculus: Early Transcendentals (8th Edition)",
        course: "AMA1110",
        price: 150,
        tagClass: "used",
        tagText: "Used"
    },
    {
        id: 2,
        title: "COMP2411 Lecture Notes (Handwritten)",
        course: "COMP2411",
        price: 80,
        tagClass: "handwritten",
        tagText: "Handwritten"
    }
];

// 2. 渲染列表的函数
function renderListings() {
    const container = document.getElementById('listings-container');
    if (!container) return;

    // 清空当前容器
    container.innerHTML = '';

    // 如果没有数据，显示提示
    if (listingsData.length === 0) {
        container.innerHTML = '<p style="color: #777;">You have no active listings.</p>';
        return;
    }

    // 遍历数据，生成 DOM（完全复刻你之前的 HTML 结构）
    listingsData.forEach(item => {
        const div = document.createElement('div');
        div.className = 'list-item';
        div.dataset.id = item.id; // 将 ID 绑定到 DOM 上，非常关键！

        div.innerHTML = `
            <div class="list-info">
                <h4>${item.title}</h4>
                <p>Course: ${item.course} | Price: $${item.price}</p>
                <div style="margin-top: 5px;">
                    <span class="tag ${item.tagClass}">${item.tagText}</span>
                </div>
            </div>
            <div class="action-buttons">
                <button class="btn btn-outline btn-edit">Edit</button>
                <button class="btn btn-danger btn-delete">Delete</button>
            </div>
        `;
        container.appendChild(div);
    });
}

// 3. 事件委托：处理删除和编辑 (类似 Lab 8 的 handleDelete)
document.getElementById('listings-container').addEventListener('click', function(e) {
    // 找到被点击的按钮所在的列表项
    const row = e.target.closest('.list-item');
    if (!row) return;

    // 从 dataset 中取出唯一 ID
    const id = parseInt(row.dataset.id);
    // 在数组中找到对应的数据索引
    const index = listingsData.findIndex(item => item.id === id);

    // 如果点击了删除按钮
    if (e.target.matches('.btn-delete')) {
        if (confirm("Are you sure you want to delete this listing?")) {
            // 1. 从数组中删除数据
            listingsData.splice(index, 1);
            // 2. 重新渲染（或者像 Lab 8 一样直接 row.remove()，但重新渲染更简单粗暴不出错）
            renderListings();
        }
    }

    // 如果点击了编辑按钮
    if (e.target.matches('.btn-edit')) {
        // 简单的编辑逻辑：使用 prompt 弹窗让用户修改标题
        const newTitle = prompt("Edit the textbook title:", listingsData[index].title);
        if (newTitle && newTitle.trim() !== "") {
            // 1. 更新数组中的数据
            listingsData[index].title = newTitle.trim();
            // 2. 重新渲染
            renderListings();
        }
    }
});

// 4. 初始化渲染
// 如果你有 switchTab 函数，确保在切换到 listings 时调用 renderListings()
renderListings();