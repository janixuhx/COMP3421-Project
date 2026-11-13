// 获取所有相关的 DOM 元素
const typeCheckboxes = document.querySelectorAll('.filter-type');
const attrCheckboxes = document.querySelectorAll('.filter-attr');
const deptSelect = document.getElementById('filter-department');
const majorSelect = document.getElementById('filter-major');
const searchInput = document.getElementById('search-input');
const productCards = document.querySelectorAll('.product-card');

function filterProducts() {
    // 1. 收集当前勾选的类型和属性
    const selectedTypes = Array.from(typeCheckboxes).filter(cb => cb.checked).map(cb => cb.value);
    const selectedAttrs = Array.from(attrCheckboxes).filter(cb => cb.checked).map(cb => cb.value);

    // 2. 获取下拉框和搜索框的值
    const selectedDept = deptSelect.value;
    const selectedMajor = majorSelect.value;
    const searchText = searchInput.value.trim().toLowerCase();

    let visibleCount = 0;

    // 3. 遍历每一个商品卡片进行判断
    productCards.forEach(card => {
        const cardType = card.getAttribute('data-type');
        const cardAttr = card.getAttribute('data-attr');
        const cardDept = card.getAttribute('data-dept');
        const cardMajor = card.getAttribute('data-major');
        const cardCourse = card.getAttribute('data-course').toLowerCase();

        // 条件 A：如果勾选了类型，但商品不匹配 -> 淘汰
        if (selectedTypes.length > 0 && !selectedTypes.includes(cardType)) return hide(card);

        // 条件 B：如果勾选了属性（成色/格式），但商品不匹配 -> 淘汰
        if (selectedAttrs.length > 0 && !selectedAttrs.includes(cardAttr)) return hide(card);

        // 条件 C：院系筛选
        if (selectedDept !== 'all' && cardDept !== selectedDept) return hide(card);

        // 条件 D：专业筛选
        if (selectedMajor !== 'all' && cardMajor !== selectedMajor) return hide(card);

        // 条件 E：文本搜索（匹配课程代码）
        if (searchText !== '' && !cardCourse.includes(searchText)) return hide(card);

        // 如果全部条件通过，则显示
        card.style.display = 'block';
        visibleCount++;
    });

    // 更新页面上的结果计数（如果你加了的话）
    // resultCount.textContent = `Showing ${visibleCount} items`;
}

// 辅助函数：隐藏卡片
function hide(card) {
    card.style.display = 'none';
}

// 4. 绑定事件：只要用户操作了任何一个筛选器或搜索框，就触发过滤
typeCheckboxes.forEach(cb => cb.addEventListener('change', filterProducts));
attrCheckboxes.forEach(cb => cb.addEventListener('change', filterProducts));
deptSelect.addEventListener('change', filterProducts);
majorSelect.addEventListener('change', filterProducts);
searchInput.addEventListener('input', filterProducts); // 输入时实时搜索