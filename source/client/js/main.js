// ==========================================
// 全局功能：动态生成回到顶部按钮
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    // 1. 动态创建按钮并插入页面
    const backToTopBtn = document.createElement('button');
    backToTopBtn.className = 'back-to-top';
    backToTopBtn.setAttribute('aria-label', 'Back to top');
    // 使用 FontAwesome 的箭头图标
    backToTopBtn.innerHTML = '<i class="fas fa-arrow-up"></i>';
    document.body.appendChild(backToTopBtn);

    // 2. 监听页面滚动，控制按钮显示/隐藏
    window.addEventListener('scroll', () => {
        // 当页面滚动高度超过 300px 时显示按钮
        if (window.scrollY > 300) {
            backToTopBtn.classList.add('show');
        } else {
            backToTopBtn.classList.remove('show');
        }
    });

    // 3. 点击事件：平滑回到顶部
    backToTopBtn.addEventListener('click', () => {
        window.scrollTo({
            top: 0,
            behavior: 'smooth' // 丝滑滚动
        });
    });
});
