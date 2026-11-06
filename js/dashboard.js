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
