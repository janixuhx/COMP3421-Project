// ==========================================
// Wanted Board - 动态渲染逻辑
// ==========================================

// 1. 定义求购信息的蓝图
class WantedItem {
    constructor(id, course, title, note, budget, poster, timeAgo, type) {
        this.id = id;
        this.course = course;
        this.title = title;
        this.note = note;
        this.budget = budget;
        this.poster = poster;
        this.timeAgo = timeAgo;
        this.type = type; // e.g. "Textbook", "Notes", "Any"
    }
}

// 2. 模拟数据库数据 (以后这里可以用 fetch 从后端拉取)
const wantedItems = [
    new WantedItem(1, "COMP2411", "Database Systems 8th Edition", "Looking for the textbook, preferably with no highlights inside. Need it before the midterm.", 200, "Sarah W.", "2 hours ago", "Textbook"),
    new WantedItem(2, "AMA1130", "Calculus Complete Handwritten Notes", "Would love to buy the full semester handwritten notes for Calculus. Please contact me!", 80, "Mike T.", "5 hours ago", "Notes"),
    new WantedItem(3, "COMP3421", "Web Application Design Notes", "Missed the last two weeks of lectures. Looking for someone willing to share or sell their notes.", 50, "John D.", "1 day ago", "Notes"),
    new WantedItem(4, "ENG2001", "Engineering Mechanics: Statics", "Need the 14th edition. Can meet up anywhere on campus.", 150, "Alex K.", "2 days ago", "Textbook"),
    new WantedItem(5, "AMA1110", "Linear Algebra Past Papers", "Looking for past papers with solutions from the last 3 years. Printed or digital both fine.", 40, "Yanzhen W.", "3 days ago", "Any"),
    new WantedItem(1, "COMP2411", "Database Systems 8th Edition", "Looking for the textbook, preferably with no highlights inside. Need it before the midterm.", 200, "Sarah W.", "2 hours ago", "Textbook"),
    new WantedItem(2, "AMA1130", "Calculus Complete Handwritten Notes", "Would love to buy the full semester handwritten notes for Calculus. Please contact me!", 80, "Mike T.", "5 hours ago", "Notes"),
    new WantedItem(3, "COMP3421", "Web Application Design Notes", "Missed the last two weeks of lectures. Looking for someone willing to share or sell their notes.", 50, "John D.", "1 day ago", "Notes"),
    new WantedItem(4, "ENG2001", "Engineering Mechanics: Statics", "Need the 14th edition. Can meet up anywhere on campus.", 150, "Alex K.", "2 days ago", "Textbook"),
    new WantedItem(5, "AMA1110", "Linear Algebra Past Papers", "Looking for past papers with solutions from the last 3 years. Printed or digital both fine.", 40, "Yanzhen W.", "3 days ago", "Any"),
    new WantedItem(1, "COMP2411", "Database Systems 8th Edition", "Looking for the textbook, preferably with no highlights inside. Need it before the midterm.", 200, "Sarah W.", "2 hours ago", "Textbook"),
    new WantedItem(2, "AMA1130", "Calculus Complete Handwritten Notes", "Would love to buy the full semester handwritten notes for Calculus. Please contact me!", 80, "Mike T.", "5 hours ago", "Notes"),
    new WantedItem(3, "COMP3421", "Web Application Design Notes", "Missed the last two weeks of lectures. Looking for someone willing to share or sell their notes.", 50, "John D.", "1 day ago", "Notes"),
    new WantedItem(4, "ENG2001", "Engineering Mechanics: Statics", "Need the 14th edition. Can meet up anywhere on campus.", 150, "Alex K.", "2 days ago", "Textbook"),
    new WantedItem(5, "AMA1110", "Linear Algebra Past Papers", "Looking for past papers with solutions from the last 3 years. Printed or digital both fine.", 40, "Yanzhen W.", "3 days ago", "Any")
];

// 获取网格容器
const gridContainer = document.querySelector("#wanted-grid");

// 3. 生成单张卡片的 DOM 结构
function createWantedCard(item) {
    // 外层卡片
    const card = document.createElement("article");
    card.className = "wanted-card";

    // 右上角的类型标签
    const tag = document.createElement("div");
    tag.className = "wanted-tag";
    tag.textContent = item.type;
    card.append(tag);

    // 头部：课程代码 + 发布时间
    const header = document.createElement("div");
    header.className = "wanted-header";

    const courseCode = document.createElement("span");
    courseCode.className = "wanted-course";
    courseCode.textContent = item.course;

    const time = document.createElement("span");
    time.className = "wanted-time";
    time.textContent = item.timeAgo;

    header.append(courseCode, time);

    // 标题
    const title = document.createElement("h3");
    title.className = "wanted-title";
    title.textContent = item.title;

    // 备注内容
    const note = document.createElement("p");
    note.className = "wanted-note";
    note.textContent = `"${item.note}"`; // 加上引号更有求购的感觉

    // 底部：预算 + 发布者
    const footer = document.createElement("div");
    footer.className = "wanted-footer";

    // 预算区域
    const budgetDiv = document.createElement("div");
    budgetDiv.className = "wanted-budget";
    const budgetLabel = document.createElement("span");
    budgetLabel.textContent = "Budget";
    const budgetAmount = document.createElement("strong");
    budgetAmount.textContent = `$${item.budget}`;
    budgetDiv.append(budgetLabel, budgetAmount);

    // 发布者区域
    const posterDiv = document.createElement("div");
    posterDiv.className = "wanted-poster";
    posterDiv.innerHTML = `<i class="fas fa-user-circle"></i> ${item.poster}`;

    footer.append(budgetDiv, posterDiv);

    // 把所有部分拼装进卡片
    card.append(header, title, note, footer);

    return card;
}

// 4. 渲染整个列表
function renderWantedBoard() {
    gridContainer.innerHTML = ""; // 清空容器

    if (wantedItems.length === 0) {
        gridContainer.innerHTML = "<p style='color: #777;'>No wanted requests yet. Be the first to post!</p>";
        return;
    }

    wantedItems.forEach(item => {
        const card = createWantedCard(item);
        gridContainer.append(card);
    });
}

// 5. 初始化执行
renderWantedBoard();