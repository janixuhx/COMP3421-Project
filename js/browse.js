// ==========================================
// 1. 搜索模式 Tab 切换逻辑
// ==========================================
const modeTabs = document.querySelectorAll('.mode-tab');
const textbookFields = document.getElementById('textbook-fields');
const noteFields = document.getElementById('note-fields');

modeTabs.forEach(tab => {
    tab.addEventListener('click', function(e) {
        modeTabs.forEach(t => t.classList.remove('active'));
        e.target.classList.add('active');

        const currentMode = e.target.getAttribute('data-mode');

        if (currentMode === 'exact') {
            textbookFields.style.display = 'block';
            noteFields.style.display = 'none';
            // 切回教材模式时，清空笔记的选项
            document.getElementById('department').value = '';
        } else if (currentMode === 'fuzzy') {
            textbookFields.style.display = 'none';
            noteFields.style.display = 'block';
            // 切回笔记模式时，清空教材的选项 (ID 已更新)
            document.getElementById('department-textbook').value = '';
        }
    });
});

// ==========================================
// 2. 通用多选框组件初始化函数 (无需改动)
// ==========================================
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

// ==========================================
// 3. 表单提交逻辑
// ==========================================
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
    }

    function closeSidebar() {
        sidebar.classList.remove('open');
        overlay.classList.remove('open');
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