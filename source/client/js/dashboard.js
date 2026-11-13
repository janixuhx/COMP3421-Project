// ── 0 · 小工具 ────────────────────────────────────────────────
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
}

function money(n) {
    return "$" + Number(n || 0).toLocaleString();
}

// 自定义确认弹窗 (替代原生 confirm)
let confirmCallback = null;
function showConfirm(message, onConfirm) {
    const overlay = document.getElementById("custom-modal");
    document.getElementById("custom-modal-message").textContent = message;
    overlay.classList.add("active");
    confirmCallback = onConfirm;
}

document.getElementById("modal-cancel-btn").addEventListener("click", function () {
    document.getElementById("custom-modal").classList.remove("active");
    confirmCallback = null;
});

document.getElementById("modal-confirm-btn").addEventListener("click", function () {
    document.getElementById("custom-modal").classList.remove("active");
    if (typeof confirmCallback === "function") confirmCallback();
    confirmCallback = null;
});

// ── 1 · Tab 切换 ──────────────────────────────────────────────
function switchTab(tabId, element) {
    document.querySelectorAll(".content-section").forEach(function (section) {
        section.classList.toggle("active", section.id === tabId);
    });

    document.querySelectorAll(".nav-item").forEach(function (item) {
        item.classList.remove("active");
        if (element) {
            if (item === element) item.classList.add("active");
        } else {
            const handler = item.getAttribute("onclick") || "";
            if (handler.indexOf(tabId) !== -1) item.classList.add("active");
        }
    });
}

// ── 2 · 数据源 ────────────────────────────────────────────────
const TAG_LABELS = { used: "Used", new: "New", handwritten: "Handwritten", notes: "Printed Notes" };

const ORDER_STATUS = {
    "pending-payment": { label: "Pending Payment", className: "status-pending-payment" },
    "pending-meetup":  { label: "Pending Meetup",  className: "status-pending-meetup" },
    "completed":       { label: "Completed",       className: "status-completed" },
    "cancelled":       { label: "Cancelled",       className: "status-completed" }
};

let baseListings = [
    { id: 1, title: "Calculus: Early Transcendentals (8th Edition)", course: "AMA1110", price: 150, tag: "used" },
    { id: 2, title: "COMP2411 Lecture Notes (Handwritten)", course: "COMP2411", price: 80, tag: "handwritten" }
];

// 从 localStorage 中读取刚才在 post_item.html 发布的数据
let tempListings = JSON.parse(localStorage.getItem("tempListings")) || [];

// 合并数据：基础数据 + 用户新发布的
let listingsData = [...baseListings, ...tempListings];

let wantedData = [
    { id: 1, title: "COMP2411 Lecture Notes", course: "COMP2411", budget: 80,
        note: "before the midterm", status: "active" }
];

let ordersData = [
    { id: 1, role: "selling", title: "Linear Algebra Textbook", party: "Zhang Shuyuan",
        detail: "Meetup: Library, 2:00 PM", status: "pending-meetup" },
    { id: 2, role: "buying", title: "Physics Notes", party: "Li Ming",
        detail: "Price: $60", status: "pending-payment" }
];

let nextWantedId = 2;
let editingListingId = null;
let editingWantedId = null;
let editingOrderId = null;

// ── 3 · 渲染函数 ──────────────────────────────────────────────

// —— My Listings ——
function listingEditForm(item) {
    return `
    <form class="inline-edit" data-edit-type="listing" data-id="${item.id}">
      <input name="title" type="text" required value="${escapeHTML(item.title)}" aria-label="Title">
      <input name="course" type="text" value="${escapeHTML(item.course || "")}" placeholder="Course" aria-label="Course">
      <input name="price" type="number" min="0" value="${Number(item.price) || 0}" aria-label="Price">
      <select name="tag" aria-label="Tag">
        ${Object.keys(TAG_LABELS).map(function (key) {
        return `<option value="${key}" ${key === item.tag ? "selected" : ""}>${TAG_LABELS[key]}</option>`;
    }).join("")}
      </select>
      <span class="form-actions">
        <button class="btn btn-primary" type="submit">Save</button>
        <button class="btn btn-outline btn-cancel-edit" type="button">Cancel</button>
      </span>
    </form>`;
}

function renderListings() {
    const container = document.getElementById("listings-container");
    container.innerHTML = "";

    if (listingsData.length === 0) {
        container.innerHTML = '<p style="color:#777;">You have no active listings.</p>';
        return;
    }

    listingsData.forEach(function (item) {
        const div = document.createElement("div");
        div.className = "list-item";
        div.dataset.id = item.id;

        if (item.id === editingListingId) {
            div.innerHTML = listingEditForm(item);
        } else {
            const tagText = TAG_LABELS[item.tag] || item.tag;
            div.innerHTML = `
        <div class="list-info">
          <h4>${escapeHTML(item.title)}</h4>
          <p>Course: ${escapeHTML(item.course || "—")} | Price: ${money(item.price)}</p>
          <div style="margin-top:5px;">
            <span class="status-tag ${escapeHTML(item.tag)}">${escapeHTML(tagText)}</span>
          </div>
        </div>
        <div class="action-buttons">
          <button class="btn btn-outline btn-edit" type="button">Edit</button>
          <button class="btn btn-danger btn-delete" type="button">Delete</button>
        </div>`;
        }
        container.appendChild(div);
    });
}

// —— My Wanted ——
function wantedEditForm(item) {
    return `
    <form class="inline-edit" data-edit-type="wanted" data-id="${item.id}">
      <input name="title" type="text" required value="${escapeHTML(item.title)}" aria-label="Looking for">
      <input name="course" type="text" value="${escapeHTML(item.course || "")}" placeholder="Course" aria-label="Course">
      <input name="budget" type="number" min="0" value="${Number(item.budget) || 0}" aria-label="Budget">
      <input name="note" type="text" value="${escapeHTML(item.note || "")}" placeholder="Note" aria-label="Note">
      <span class="form-actions">
        <button class="btn btn-primary" type="submit">Save</button>
        <button class="btn btn-outline btn-cancel-edit" type="button">Cancel</button>
      </span>
    </form>`;
}

function renderWanted() {
    const container = document.getElementById("wanted-container");
    container.innerHTML = "";

    if (wantedData.length === 0) {
        container.innerHTML = '<p style="color:#777;">You have no wanted posts.</p>';
        return;
    }

    wantedData.forEach(function (item) {
        const div = document.createElement("div");
        div.className = "list-item";
        div.dataset.id = item.id;

        if (item.id === editingWantedId) {
            div.innerHTML = wantedEditForm(item);
        } else {
            const isActive = item.status === "active";
            div.innerHTML = `
        <div class="list-info">
          <h4>${escapeHTML(item.title)}</h4>
          <p>Course: ${escapeHTML(item.course || "—")} | Budget: ${money(item.budget)}</p>
          <p>${escapeHTML(item.note || "No note")}</p>
        </div>
        <div class="order-actions">
          <span class="status-badge ${isActive ? "status-match" : "status-completed"}">
            ${isActive ? "Active" : "Fulfilled"}
          </span>
          <div class="action-buttons">
            <button class="btn btn-outline btn-edit" type="button">Edit</button>
            <button class="btn btn-toggle-status ${isActive ? "btn-success" : "btn-outline"}" type="button">
  ${isActive ? "Mark Fulfilled" : "Reopen"}
</button>
            <button class="btn btn-danger btn-delete" type="button">Delete</button>
          </div>
        </div>`;
        }
        container.appendChild(div);
    });
}

// —— My Orders ——
function orderEditForm(order) {
    return `
    <form class="inline-edit" data-edit-type="order" data-id="${order.id}">
      <select name="role" aria-label="Role">
        <option value="selling" ${order.role === "selling" ? "selected" : ""}>Selling</option>
        <option value="buying"  ${order.role === "buying"  ? "selected" : ""}>Buying</option>
      </select>
      <input name="title"  type="text" required value="${escapeHTML(order.title)}"  aria-label="Title">
      <input name="party"  type="text" value="${escapeHTML(order.party)}"  aria-label="Buyer or seller">
      <input name="detail" type="text" value="${escapeHTML(order.detail)}" aria-label="Meetup or price">
      <select name="status" aria-label="Status">
        ${Object.keys(ORDER_STATUS).map(function (key) {
        return `<option value="${key}" ${key === order.status ? "selected" : ""}>${ORDER_STATUS[key].label}</option>`;
    }).join("")}
      </select>
      <span class="form-actions">
        <button class="btn btn-primary" type="submit">Save</button>
        <button class="btn btn-outline btn-cancel-edit" type="button">Cancel</button>
      </span>
    </form>`;
}

function renderOrders() {
    const container = document.getElementById("orders-container");
    container.innerHTML = "";

    if (ordersData.length === 0) {
        container.innerHTML = '<p style="color:#777;">You have no orders.</p>';
        return;
    }

    ordersData.forEach(function (order) {
        const div = document.createElement("div");
        div.className = "list-item";
        div.dataset.id = order.id;

        if (order.id === editingOrderId) {
            div.innerHTML = orderEditForm(order);
        } else {
            const status = ORDER_STATUS[order.status] || ORDER_STATUS["pending-payment"];
            const roleLabel = order.role === "selling" ? "Selling" : "Buying";
            const partyLabel = order.role === "selling" ? "Buyer" : "Seller";

            let actionButtons = "";
            if (order.status === "pending-payment") {
                actionButtons += '<button class="btn btn-primary btn-action" type="button" data-action="pay">Pay Now</button>';
            }
            if (order.status === "pending-meetup") {
                actionButtons += '<button class="btn btn-primary btn-action" type="button" data-action="complete">Mark Completed</button>';
            }
            if (order.status !== "completed" && order.status !== "cancelled") {
                actionButtons += '<button class="btn btn-danger btn-action" type="button" data-action="cancel-order">Cancel Order</button>';
            }
            actionButtons += '<button class="btn btn-outline btn-action" type="button" data-action="edit-order">Edit</button>';

            div.innerHTML = `
        <div class="list-info">
          <h4>${roleLabel}: ${escapeHTML(order.title)}</h4>
          <p>${partyLabel}: ${escapeHTML(order.party)}</p>
          <p>${escapeHTML(order.detail)}</p>
        </div>
        <div class="order-actions">
          <span class="status-badge ${status.className}">${status.label}</span>
          <div class="action-buttons">${actionButtons}</div>
        </div>`;
        }
        container.appendChild(div);
    });
}

// ── 4 · 概览统计 ──────────────────────────────────────────────
function refreshStats() {
    const activeWanted = wantedData.filter(function (w) { return w.status === "active"; }).length;
    const pendingOrders = ordersData.filter(function (o) {
        return o.status === "pending-payment" || o.status === "pending-meetup";
    }).length;

    document.getElementById("stat-listings").textContent = listingsData.length;
    document.getElementById("stat-wanted").textContent = activeWanted;
    document.getElementById("stat-orders").textContent = pendingOrders;

    document.getElementById("stat-listings-note").textContent =
        listingsData.length ? "all visible on the board" : "nothing on sale yet";
    document.getElementById("stat-wanted-note").textContent =
        wantedData.length ? wantedData.length + " post" + (wantedData.length > 1 ? "s" : "") + " in total" : "post a wanted request";
    document.getElementById("stat-orders-note").textContent =
        ordersData.length ? pendingOrders + " of " + ordersData.length + " need action" : "no orders yet";
}

function renderAll() {
    renderListings();
    renderWanted();
    renderOrders();
    refreshStats();
}

// ── 5 · My Listings 事件 ──────────────────────────────────────
const listingsContainer = document.getElementById("listings-container");

listingsContainer.addEventListener("click", function (e) {
    const row = e.target.closest(".list-item");
    if (!row) return;
    const id = parseInt(row.dataset.id, 10);

    if (e.target.matches(".btn-edit")) {
        editingListingId = id;
        renderListings();
        return;
    }
    if (e.target.matches(".btn-cancel-edit")) {
        editingListingId = null;
        renderListings();
        return;
    }
    if (e.target.matches(".btn-delete")) {
        const index = listingsData.findIndex(function (item) { return item.id === id; });
        if (index === -1) return;

        // 替换原生 confirm
        showConfirm("Delete this listing?", function () {
            const removed = listingsData.splice(index, 1)[0];
            if (editingListingId === id) editingListingId = null;
            renderAll();
        });
    }
});

listingsContainer.addEventListener("submit", function (e) {
    const form = e.target.closest("form.inline-edit");
    if (!form) return;
    e.preventDefault();
    const id = parseInt(form.dataset.id, 10);
    const index = listingsData.findIndex(function (item) { return item.id === id; });
    if (index === -1) return;

    const data = new FormData(form);
    const item = listingsData[index];
    item.title = String(data.get("title") || "").trim() || "Untitled";
    item.course = String(data.get("course") || "").trim();
    item.price = Number(data.get("price")) || 0;
    item.tag = String(data.get("tag") || "used");

    editingListingId = null;
    renderAll();
});

// ── 6 · My Wanted 事件 ────────────────────────────────────────
const wantedContainer = document.getElementById("wanted-container");

wantedContainer.addEventListener("click", function (e) {
    const row = e.target.closest(".list-item");
    if (!row) return;
    const id = parseInt(row.dataset.id, 10);
    const index = wantedData.findIndex(function (item) { return item.id === id; });
    if (index === -1) return;

    if (e.target.matches(".btn-edit")) {
        editingWantedId = id;
        renderWanted();
        return;
    }
    if (e.target.matches(".btn-cancel-edit")) {
        editingWantedId = null;
        renderWanted();
        return;
    }
    if (e.target.matches(".btn-toggle-status")) {
        const item = wantedData[index];
        item.status = item.status === "active" ? "fulfilled" : "active";
        renderAll();
        return;
    }
    if (e.target.matches(".btn-delete")) {
        showConfirm("Delete this wanted post?", function () {
            const removed = wantedData.splice(index, 1)[0];
            if (editingWantedId === id) editingWantedId = null;
            renderAll();
        });
    }
});

wantedContainer.addEventListener("submit", function (e) {
    const form = e.target.closest("form.inline-edit");
    if (!form) return;
    e.preventDefault();
    const id = parseInt(form.dataset.id, 10);
    const index = wantedData.findIndex(function (item) { return item.id === id; });
    if (index === -1) return;

    const data = new FormData(form);
    const item = wantedData[index];
    item.title = String(data.get("title") || "").trim() || "Untitled";
    item.course = String(data.get("course") || "").trim();
    item.budget = Number(data.get("budget")) || 0;
    item.note = String(data.get("note") || "").trim();

    editingWantedId = null;
    renderAll();
});

// ── 7 · My Orders 事件 ────────────────────────────────────────
const ordersContainer = document.getElementById("orders-container");

ordersContainer.addEventListener("click", function (e) {
    const row = e.target.closest(".list-item");
    if (!row) return;
    const id = parseInt(row.dataset.id, 10);
    const index = ordersData.findIndex(function (o) { return o.id === id; });
    if (index === -1) return;

    if (e.target.matches(".btn-cancel-edit")) {
        editingOrderId = null;
        renderOrders();
        return;
    }

    const actionBtn = e.target.closest(".btn-action");
    if (!actionBtn) return;
    const action = actionBtn.dataset.action;
    const order = ordersData[index];

    if (action === "edit-order") {
        editingOrderId = id;
        renderOrders();
        return;
    }
    if (action === "pay") {
        order.status = "pending-meetup";
        renderAll();
    }
    if (action === "complete") {
        order.status = "completed";
        renderAll();
    }
    if (action === "cancel-order") {
        // 替换原生 confirm
        showConfirm("Cancel this order?", function () {
            order.status = "cancelled";
            renderAll();
        });
    }
});

ordersContainer.addEventListener("submit", function (e) {
    const form = e.target.closest("form.inline-edit");
    if (!form) return;
    e.preventDefault();
    const id = parseInt(form.dataset.id, 10);
    const index = ordersData.findIndex(function (o) { return o.id === id; });
    if (index === -1) return;

    const data = new FormData(form);
    const order = ordersData[index];
    order.role = String(data.get("role") || "buying");
    order.title = String(data.get("title") || "").trim() || "Untitled";
    order.party = String(data.get("party") || "").trim();
    order.detail = String(data.get("detail") || "").trim();
    order.status = String(data.get("status") || "pending-payment");

    editingOrderId = null;
    renderAll();
});

// ── 8 · 侧边栏 + Wanted 添加表单 ─────────────────────────────
document.getElementById("toggle-wanted-form").addEventListener("click", function () {
    const form = document.getElementById("wanted-add-form");
    form.hidden = !form.hidden;
    if (!form.hidden) form.querySelector('input[name="title"]').focus();
});

// 👇 新增这部分：点击 Cancel 隐藏表单并清空内容
document.getElementById("cancel-wanted-form").addEventListener("click", function () {
    const form = document.getElementById("wanted-add-form");
    form.hidden = true;
    form.reset();
});

document.getElementById("wanted-add-form").addEventListener("submit", function (e) {
    e.preventDefault();
    const data = new FormData(this);
    const title = String(data.get("title") || "").trim();
    if (!title) return;

    const item = {
        id: nextWantedId++,
        title: title,
        course: String(data.get("course") || "").trim(),
        budget: Number(data.get("budget")) || 0,
        note: String(data.get("note") || "").trim(),
        status: "active"
    };
    wantedData.push(item);

    this.reset();
    this.hidden = true;
    renderAll();
});

// ── 9 · 启动 ─────────────────────────────────────────────────
renderAll();
