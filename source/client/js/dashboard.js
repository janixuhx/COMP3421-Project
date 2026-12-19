// ── 0 · Helpers ────────────────────────────────────────────────
const DEFAULT_BIO = "This person is very mysterious and hasn't written anything.";

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
}

function money(n) {
    return "HK$" + Number(n || 0).toLocaleString();
}

function deriveDepartment(courseCode) {
    const m = String(courseCode || "")
        .trim()
        .toUpperCase()
        .match(/^([A-Z]{2,5})\d{3,4}[A-Z]?$/);
    return m ? m[1] : "";
}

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

// ── 1 · Tab switching ──────────────────────────────────────────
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

    if (tabId === "notifications") {
        loadNotifications();
    }
}

// ── 2 · Data maps and state ────────────────────────────────────
const TAG_LABELS = {
    brand_new: "Brand New",
    like_new: "Like New",
    used: "Used",
    handwritten: "Handwritten",
    printed: "Printed",
    digital: "Digital"
};

const LISTING_STATUS = {
    available: { label: "Available", className: "status-available" },
    reserved: { label: "Reserved", className: "status-reserved" },
    sold: { label: "Sold", className: "status-sold" },
    removed: { label: "Removed", className: "status-removed" }
};

const ORDER_STATUS = {
    pending_payment: { label: "Pending Payment", className: "status-pending-payment" },
    pending_meetup: { label: "Pending Meetup", className: "status-pending-meetup" },
    completed: { label: "Completed", className: "status-completed" },
    cancelled: { label: "Cancelled", className: "status-cancelled" }
};

let currentUser = null;
let listingsData = [];
let wantedData = [];
let ordersData = [];
let editingListingId = null;
let expandedListingId = null;
let editingWantedId = null;
let expandedOrderId = null;
let expandedWantedId = null;

// ── 3 · Rendering ──────────────────────────────────────────────
function listingEditForm(item) {
    const isTextbook = item.type === "textbook";
    const currentTag = item.condition || item.format || (isTextbook ? "used" : "handwritten");
    const optionKeys = isTextbook
        ? ["brand_new", "like_new", "used"]
        : ["handwritten", "printed", "digital"];

    return `
    <form class="inline-edit" data-edit-type="listing" data-id="${item.id}">
      <input name="title" type="text" required value="${escapeHTML(item.title)}" aria-label="Title">
      <input name="course_code" type="text" value="${escapeHTML(item.course_code || "")}" placeholder="Course" aria-label="Course">
      <input name="price" type="number" min="0" value="${Number(item.price) || 0}" aria-label="Price">
      <select name="tag" aria-label="Tag">
        ${optionKeys.map(function (key) {
        return `<option value="${key}" ${key === currentTag ? "selected" : ""}>${TAG_LABELS[key]}</option>`;
    }).join("")}
      </select>
      <span class="form-actions">
        <button class="btn btn-primary" type="submit">Save</button>
        <button class="btn btn-outline btn-cancel-edit" type="button">Cancel</button>
      </span>
    </form>`;
}

function listingSortTime(item) {
    if (item._editedAt) return item._editedAt;
    const raw = item.updated_at || item.created_at;
    if (!raw) return 0;
    const t = new Date(String(raw).replace(" ", "T") + "Z").getTime();
    return Number.isNaN(t) ? 0 : t;
}

function listingStatusRank(item) {
    if (item.status === "sold") return 2;
    if (item.status === "removed") return 1;
    return 0;
}

function getSortedListings() {
    return [...listingsData].sort(function (a, b) {
        const ra = listingStatusRank(a);
        const rb = listingStatusRank(b);
        if (ra !== rb) return ra - rb;

        const ta = listingSortTime(a);
        const tb = listingSortTime(b);
        if (tb !== ta) return tb - ta;

        return (b.id || 0) - (a.id || 0);
    });
}

function renderListings() {
    const container = document.getElementById("listings-container");
    container.innerHTML = "";

    if (listingsData.length === 0) {
        container.innerHTML = '<p style="color:#777;">You have no active listings.</p>';
        return;
    }

    const sorted = getSortedListings();

    sorted.forEach(function (item) {
        const div = document.createElement("div");
        div.dataset.id = item.id;

        if (item.id === editingListingId) {
            div.className = "list-item";
            div.innerHTML = listingEditForm(item);
            container.appendChild(div);
            return;
        }

        const isSold = item.status === "sold";
        const isRemoved = item.status === "removed";
        const currentTag = item.condition || item.format || "used";
        const tagText = TAG_LABELS[currentTag] || currentTag;
        const statusInfo = LISTING_STATUS[item.status] || {
            label: item.status || "Unknown",
            className: "status-cancelled"
        };

        if (isSold) {
            div.className = "list-item order-card listing-card terminal";
            div.innerHTML = `
                <div class="order-summary">
                    <div class="list-info">
                        <h4>${escapeHTML(item.title)}</h4>
                        <p>Course: ${escapeHTML(item.course_code || "—")} | Price: ${money(item.price)}</p>
                        <div style="margin-top:5px;">
                            <span class="status-tag ${escapeHTML(currentTag)}">${escapeHTML(tagText)}</span>
                        </div>
                    </div>
                    <span class="status-badge ${statusInfo.className}">${statusInfo.label}</span>
                </div>`;
            container.appendChild(div);
            return;
        }

        const isExpanded = expandedListingId === item.id;
        div.className = "list-item order-card listing-card clickable"
            + (isExpanded ? " expanded" : "");

        const actionButtons = isRemoved
            ? '<button class="btn btn-primary btn-republish" type="button">Republish</button>'
            : `
                <button class="btn btn-outline btn-edit" type="button">Edit</button>
                <button class="btn btn-danger btn-delete" type="button">Delete</button>`;

        div.innerHTML = `
            <div class="order-summary">
                <div class="list-info">
                    <h4>${escapeHTML(item.title)}</h4>
                    <p>Course: ${escapeHTML(item.course_code || "—")} | Price: ${money(item.price)}</p>
                    <div style="margin-top:5px;">
                        <span class="status-tag ${escapeHTML(currentTag)}">${escapeHTML(tagText)}</span>
                    </div>
                </div>
                <span class="status-badge ${statusInfo.className}">${statusInfo.label}</span>
            </div>
            <div class="order-actions-panel" ${isExpanded ? "" : "hidden"}>
                <div class="action-buttons">${actionButtons}</div>
            </div>`;
        container.appendChild(div);
    });
}

function wantedEditForm(item) {
    return `
    <form class="inline-edit" data-edit-type="wanted" data-id="${item.id}">
      <input name="title" type="text" required value="${escapeHTML(item.title)}" aria-label="Looking for">
      <input name="course_code" type="text" value="${escapeHTML(item.course_code || "")}" placeholder="Course" aria-label="Course">
      <input name="max_price" type="number" min="0" value="${Number(item.max_price) || 0}" aria-label="Budget">
      <input name="description" type="text" value="${escapeHTML(item.description || "")}" placeholder="Note" aria-label="Note">
      <span class="form-actions">
        <button class="btn btn-primary" type="submit">Save</button>
        <button class="btn btn-outline btn-cancel-edit" type="button">Cancel</button>
      </span>
    </form>`;
}

function wantedSortTime(item) {
    if (item._editedAt) return item._editedAt;
    const raw = item.updated_at || item.created_at;
    if (!raw) return 0;
    const t = new Date(String(raw).replace(" ", "T") + "Z").getTime();
    return Number.isNaN(t) ? 0 : t;
}

function getSortedWanted() {
    return [...wantedData].sort(function (a, b) {
        const aActive = a.status === "open" ? 0 : 1;
        const bActive = b.status === "open" ? 0 : 1;
        if (aActive !== bActive) return aActive - bActive;

        const ta = wantedSortTime(a);
        const tb = wantedSortTime(b);
        if (tb !== ta) return tb - ta;

        return (b.id || 0) - (a.id || 0);
    });
}

function renderWanted() {
    const container = document.getElementById("wanted-container");
    container.innerHTML = "";

    if (wantedData.length === 0) {
        container.innerHTML = '<p style="color:#777;">You have no wanted posts.</p>';
        return;
    }

    const sorted = getSortedWanted();

    sorted.forEach(function (item) {
        const div = document.createElement("div");
        div.dataset.id = item.id;

        if (item.id === editingWantedId) {
            div.className = "list-item";
            div.innerHTML = wantedEditForm(item);
            container.appendChild(div);
            return;
        }

        const isActive = item.status === "open";

        if (!isActive) {
            div.className = "list-item order-card wanted-card terminal";
            div.innerHTML = `
                <div class="order-summary">
                    <div class="list-info">
                        <h4>${escapeHTML(item.title)}</h4>
                        <p>Course: ${escapeHTML(item.course_code || "—")} | Budget: ${money(item.max_price)}</p>
                        <p>${escapeHTML(item.description || "No note")}</p>
                    </div>
                    <span class="status-badge status-completed">Fulfilled</span>
                </div>`;
            container.appendChild(div);
            return;
        }

        const isExpanded = expandedWantedId === item.id;
        div.className = "list-item order-card wanted-card clickable"
            + (isExpanded ? " expanded" : "");

        div.innerHTML = `
            <div class="order-summary">
                <div class="list-info">
                    <h4>${escapeHTML(item.title)}</h4>
                    <p>Course: ${escapeHTML(item.course_code || "—")} | Budget: ${money(item.max_price)}</p>
                    <p>${escapeHTML(item.description || "No note")}</p>
                </div>
                <span class="status-badge status-match">Active</span>
            </div>
            <div class="order-actions-panel" ${isExpanded ? "" : "hidden"}>
                <div class="action-buttons">
                    <button class="btn btn-outline btn-edit" type="button">Edit</button>
                    <button class="btn btn-success btn-toggle-status" type="button">Mark Fulfilled</button>
                    <button class="btn btn-danger btn-delete" type="button">Delete</button>
                </div>
            </div>`;
        container.appendChild(div);
    });
}

function renderOrders() {
    const container = document.getElementById("orders-container");
    container.innerHTML = "";

    if (ordersData.length === 0) {
        container.innerHTML = '<p style="color:#777;">You have no orders.</p>';
        return;
    }

    ordersData.forEach(function (order) {
        const status = ORDER_STATUS[order.status] || ORDER_STATUS.pending_payment;
        const roleLabel = order.role === "selling" ? "Selling" : "Buying";
        const partyLabel = order.role === "selling" ? "Buyer" : "Seller";
        const partyName = order.role === "selling" ? order.buyer_name : order.seller_name;
        const isTerminal = order.status === "completed" || order.status === "cancelled";

        let actionButtons = "";
        if (order.status === "pending_payment" && order.role === "buying") {
            actionButtons += '<button class="btn btn-primary btn-action" type="button" data-action="pay">Pay Now</button>';
        }
        if (order.status === "pending_meetup" && order.role === "buying") {
            actionButtons += '<button class="btn btn-primary btn-action" type="button" data-action="confirm">Confirm Handover</button>';
        }
        if (!isTerminal) {
            actionButtons += '<button class="btn btn-danger btn-action" type="button" data-action="cancel">Cancel</button>';
        }

        const canExpand = !isTerminal && actionButtons !== "";
        const isExpanded = expandedOrderId === order.id && canExpand;

        const wrap = document.createElement("div");
        const classes = ["list-item", "order-card"];
        if (canExpand) classes.push("clickable");
        if (isExpanded) classes.push("expanded");
        if (isTerminal) classes.push("terminal");
        wrap.className = classes.join(" ");
        wrap.dataset.id = order.id;

        wrap.innerHTML = `
        <div class="order-summary">
          <div class="list-info">
            <h4>${roleLabel}: ${escapeHTML(order.listing_title)}</h4>
            <p>${partyLabel}: ${escapeHTML(partyName)}</p>
            <p>Price: ${money(order.price)} ${order.meetup_location ? "| Meetup: " + escapeHTML(order.meetup_location) : ""}</p>
          </div>
          <span class="status-badge ${status.className}">${status.label}</span>
        </div>
        ${canExpand ? `
        <div class="order-actions-panel" ${isExpanded ? "" : "hidden"}>
          <div class="action-buttons">${actionButtons}</div>
        </div>` : ""}`;

        container.appendChild(wrap);
    });
}

function refreshStats() {
    const activeWanted = wantedData.filter(function (w) { return w.status === "open"; }).length;
    const pendingOrders = ordersData.filter(function (o) {
        return o.status === "pending_payment" || o.status === "pending_meetup";
    }).length;

    document.getElementById("stat-listings").textContent = listingsData.length;
    document.getElementById("stat-wanted").textContent = activeWanted;
    document.getElementById("stat-orders").textContent = pendingOrders;

    document.getElementById("stat-listings-note").textContent = listingsData.length
        ? "all visible on the board"
        : "nothing on sale yet";
    document.getElementById("stat-wanted-note").textContent = wantedData.length
        ? wantedData.length + " post(s) in total"
        : "post a wanted request";
    document.getElementById("stat-orders-note").textContent = ordersData.length
        ? pendingOrders + " of " + ordersData.length + " need action"
        : "no orders yet";
}

function renderAll() {
    renderListings();
    renderWanted();
    renderOrders();
    refreshStats();
}

// ── 4 · My Listings events ─────────────────────────────────────
const listingsContainer = document.getElementById("listings-container");

listingsContainer.addEventListener("click", async function (e) {
    if (e.target.closest("form.inline-edit") && !e.target.matches(".btn-cancel-edit")) return;

    const row = e.target.closest(".list-item");
    if (!row) return;

    const id = parseInt(row.dataset.id, 10);
    const index = listingsData.findIndex(function (item) { return item.id === id; });
    if (index === -1) return;

    if (e.target.matches(".btn-edit")) {
        e.stopPropagation();
        editingListingId = id;
        expandedListingId = null;
        renderListings();
        return;
    }

    if (e.target.matches(".btn-cancel-edit")) {
        editingListingId = null;
        renderListings();
        return;
    }

    if (e.target.matches(".btn-republish")) {
        e.stopPropagation();
        try {
            const res = await API.patch(`/listings/${id}`, { status: "available" });
            listingsData[index] = { ...res.listing, _editedAt: Date.now() };
            expandedListingId = null;
            renderAll();
            if (res.matched && res.matched > 0) {
                alert(`Listing republished! We found ${res.matched} buyer(s) looking for it.`);
            }
        } catch (err) {
            alert("Republish failed: " + err.message);
        }
        return;
    }

    if (e.target.matches(".btn-delete")) {
        e.stopPropagation();
        showConfirm("Delete this listing? (It will be hidden from the board)", async function () {
            try {
                await API.del(`/listings/${id}`);
                const idx = listingsData.findIndex(function (item) { return item.id === id; });
                if (idx !== -1) {
                    listingsData[idx] = { ...listingsData[idx], status: "removed" };
                }
                if (editingListingId === id) editingListingId = null;
                if (expandedListingId === id) expandedListingId = null;
                renderAll();
            } catch (err) {
                alert("Delete failed: " + err.message);
            }
        });
        return;
    }

    if (e.target.closest(".order-actions-panel")) return;
    if (!row.classList.contains("clickable")) return;

    expandedListingId = expandedListingId === id ? null : id;
    renderListings();
});

listingsContainer.addEventListener("submit", async function (e) {
    const form = e.target.closest("form.inline-edit");
    if (!form) return;
    e.preventDefault();

    const id = parseInt(form.dataset.id, 10);
    const index = listingsData.findIndex(function (item) { return item.id === id; });
    if (index === -1) return;

    const data = new FormData(form);
    const item = listingsData[index];

    const payload = {
        title: String(data.get("title") || "").trim(),
        course_code: String(data.get("course_code") || "").trim().toUpperCase(),
        price: Number(data.get("price")) || 0,
        type: item.type,
        department: item.department,
        condition: item.type === "textbook" ? data.get("tag") : null,
        format: item.type === "notes" ? data.get("tag") : null
    };

    try {
        const res = await API.patch(`/listings/${id}`, payload);
        listingsData[index] = { ...res.listing, _editedAt: Date.now() };
        editingListingId = null;
        renderAll();
    } catch (err) {
        alert("Update failed: " + err.message);
    }
});

// ── 5 · My Wanted events ───────────────────────────────────────
const wantedContainer = document.getElementById("wanted-container");

wantedContainer.addEventListener("click", function (e) {
    if (e.target.closest("form.inline-edit") && !e.target.matches(".btn-cancel-edit")) return;

    const row = e.target.closest(".list-item");
    if (!row) return;

    const id = parseInt(row.dataset.id, 10);
    const index = wantedData.findIndex(function (item) { return item.id === id; });
    if (index === -1) return;

    if (e.target.matches(".btn-edit")) {
        e.stopPropagation();
        editingWantedId = id;
        expandedWantedId = null;
        renderWanted();
        return;
    }

    if (e.target.matches(".btn-cancel-edit")) {
        editingWantedId = null;
        renderWanted();
        return;
    }

    if (e.target.matches(".btn-toggle-status")) {
        e.stopPropagation();
        const newStatus = wantedData[index].status === "open" ? "closed" : "open";
        API.patch(`/wanted/${id}`, { status: newStatus })
            .then(function (res) {
                wantedData[index] = res.wanted;
                expandedWantedId = null;
                renderAll();
            })
            .catch(function (err) { alert(err.message); });
        return;
    }

    if (e.target.matches(".btn-delete")) {
        e.stopPropagation();
        showConfirm("Delete this wanted post completely?", async function () {
            try {
                await API.del(`/wanted/${id}`);
                wantedData = wantedData.filter(function (item) { return item.id !== id; });
                if (editingWantedId === id) editingWantedId = null;
                if (expandedWantedId === id) expandedWantedId = null;
                renderAll();
            } catch (err) {
                alert("Delete failed: " + err.message);
            }
        });
        return;
    }

    if (e.target.closest(".order-actions-panel")) return;
    if (!row.classList.contains("clickable")) return;

    expandedWantedId = expandedWantedId === id ? null : id;
    renderWanted();
});

wantedContainer.addEventListener("submit", async function (e) {
    const form = e.target.closest("form.inline-edit");
    if (!form) return;
    e.preventDefault();

    const id = parseInt(form.dataset.id, 10);
    const index = wantedData.findIndex(function (item) { return item.id === id; });
    if (index === -1) return;

    const data = new FormData(form);
    const item = wantedData[index];

    const payload = {
        title: String(data.get("title") || "").trim(),
        course_code: String(data.get("course_code") || "").trim().toUpperCase(),
        max_price: Number(data.get("max_price")) || 0,
        description: String(data.get("description") || "").trim(),
        type: item.type,
        department: item.department
    };

    try {
        const res = await API.patch(`/wanted/${id}`, payload);
        wantedData[index] = { ...res.wanted, _editedAt: Date.now() };
        editingWantedId = null;
        renderAll();
    } catch (err) {
        alert("Update failed: " + err.message);
    }
});

// ── 6 · My Orders events ───────────────────────────────────────
const ordersContainer = document.getElementById("orders-container");

ordersContainer.addEventListener("click", function (e) {
    const row = e.target.closest(".order-card");
    if (!row) return;

    const id = parseInt(row.dataset.id, 10);
    const index = ordersData.findIndex(function (o) { return o.id === id; });
    if (index === -1) return;

    const actionBtn = e.target.closest(".btn-action");
    if (actionBtn) {
        e.stopPropagation();
        const action = actionBtn.dataset.action;

        if (action === "cancel") {
            showConfirm("Cancel this order?", async function () {
                try {
                    const res = await API.patch(`/orders/${id}`, { action: "cancel" });
                    ordersData[index] = { ...ordersData[index], ...res.order };
                    expandedOrderId = null;
                    renderAll();
                } catch (err) {
                    alert(err.message);
                }
            });
            return;
        }

        API.patch(`/orders/${id}`, { action: action })
            .then(function (res) {
                ordersData[index] = { ...ordersData[index], ...res.order };
                expandedOrderId = null;
                renderAll();
            })
            .catch(function (err) { alert("Action failed: " + err.message); });
        return;
    }

    if (e.target.closest(".order-actions-panel")) return;
    if (!row.classList.contains("clickable")) return;

    expandedOrderId = expandedOrderId === id ? null : id;
    renderOrders();
});

// ── 7 · Sidebar and wanted form ────────────────────────────────
document.getElementById("toggle-wanted-form").addEventListener("click", function () {
    const form = document.getElementById("wanted-add-form");
    form.hidden = !form.hidden;
    if (!form.hidden) form.querySelector('input[name="title"]').focus();
});

document.getElementById("cancel-wanted-form").addEventListener("click", function () {
    const form = document.getElementById("wanted-add-form");
    form.hidden = true;
    form.reset();
});

document.getElementById("wanted-add-form").addEventListener("submit", async function (e) {
    e.preventDefault();

    const data = new FormData(this);
    const title = String(data.get("title") || "").trim();
    if (!title) return;

    const courseCode = String(data.get("course_code") || data.get("course") || "")
        .trim()
        .toUpperCase();

    if (!courseCode) {
        alert("Please enter a course code.");
        return;
    }

    const derivedDept = deriveDepartment(courseCode);
    const department = derivedDept || String(data.get("department") || "COMP").trim().toUpperCase();
    const type = String(data.get("type") || "textbook").trim();

    const payload = {
        title: title,
        course_code: courseCode,
        department: department,
        type: type,
        max_price: Number(data.get("budget")) || 0,
        description: String(data.get("note") || "").trim()
    };

    try {
        const res = await API.post("/wanted", payload);
        wantedData.unshift(res.wanted);
        this.reset();
        this.hidden = true;
        renderAll();
    } catch (err) {
        alert("Failed to post: " + err.message);
    }
});

// ── 8 · Initialization ─────────────────────────────────────────
document.addEventListener("DOMContentLoaded", async function () {
    if (!API.token()) {
        window.location.href = "login.html";
        return;
    }

    try {
        const me = await API.get("/auth/me");
        currentUser = me.user;

        document.querySelectorAll(".user-name").forEach(function (el) {
            el.textContent = currentUser.name;
        });
        document.querySelectorAll(".user-id").forEach(function (el) {
            el.textContent = `(${currentUser.student_id})`;
        });

        const sidebarName = document.querySelector(".user-info h3");
        if (sidebarName) sidebarName.textContent = currentUser.name;

        const savedProfile = getSavedProfile();
        applyProfileToUI(savedProfile);

        const listingRes = await API.get("/listings/mine");
        listingsData = listingRes.items;

        const wantedRes = await API.get("/wanted?status=all");
        wantedData = wantedRes.items.filter(function (w) {
            return w.buyer_id === currentUser.id;
        });

        const buyerOrders = await API.get("/orders?role=buyer");
        const sellerOrders = await API.get("/orders?role=seller");

        const bOrders = buyerOrders.items.map(function (o) {
            return { ...o, role: "buying" };
        });
        const sOrders = sellerOrders.items.map(function (o) {
            return { ...o, role: "selling" };
        });

        ordersData = [...bOrders, ...sOrders].sort(function (a, b) {
            return new Date(b.created_at) - new Date(a.created_at);
        });

        renderAll();
        await loadNotifications();
    } catch (err) {
        console.error("Failed to initialize dashboard:", err);
        alert("Failed to load dashboard data.");
    }
});

// ── 9 · User menu ──────────────────────────────────────────────
function initUserMenu() {
    const profile = document.getElementById("user-profile-trigger");
    const dropdown = document.getElementById("user-dropdown");
    const logoutBtn = document.getElementById("logout-btn");
    if (!profile || !dropdown) return;

    function closeMenu() {
        dropdown.hidden = true;
        profile.classList.remove("open");
        profile.setAttribute("aria-expanded", "false");
    }

    function toggleMenu() {
        const willOpen = dropdown.hidden;
        dropdown.hidden = !willOpen;
        profile.classList.toggle("open", willOpen);
        profile.setAttribute("aria-expanded", String(willOpen));
    }

    profile.addEventListener("click", function (e) {
        if (e.target.closest("#user-dropdown")) return;
        toggleMenu();
    });

    profile.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleMenu();
        } else if (e.key === "Escape") {
            closeMenu();
        }
    });

    document.addEventListener("click", function (e) {
        if (!profile.contains(e.target)) closeMenu();
    });

    if (logoutBtn) {
        logoutBtn.addEventListener("click", function (e) {
            e.stopPropagation();
            if (typeof API !== "undefined" && typeof API.logout === "function") {
                API.logout();
            } else {
                localStorage.removeItem("cb_token");
                localStorage.removeItem("cb_user");
            }
            window.location.href = "login.html";
        });
    }
}

document.addEventListener("DOMContentLoaded", initUserMenu);

// ── 10 · Notifications ─────────────────────────────────────────
let notificationsData = [];
let unreadCount = 0;

function formatRelativeTime(dateString) {
    if (!dateString) return "Just now";
    const date = new Date(dateString.replace(" ", "T") + "Z");
    if (Number.isNaN(date.getTime())) return dateString;

    const diffHours = Math.round((new Date() - date) / (1000 * 60 * 60));
    if (diffHours < 1) return "Just now";
    if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? "" : "s"} ago`;

    const diffDays = Math.round(diffHours / 24);
    if (diffDays === 1) return "Yesterday";
    return `${diffDays} days ago`;
}

function notifIcon(kind) {
    if (kind === "match") return "🎯";
    if (kind === "order") return "🛒";
    return "🔔";
}

function updateNotifBadge(count) {
    unreadCount = Math.max(0, Number(count) || 0);
    const badge = document.getElementById("notif-badge");
    if (!badge) return;

    if (unreadCount > 0) {
        badge.textContent = unreadCount > 99 ? "99+" : String(unreadCount);
        badge.hidden = false;
    } else {
        badge.hidden = true;
    }
}

function renderNotifications() {
    const container = document.getElementById("notifications-container");
    const markAllBtn = document.getElementById("mark-all-read-btn");
    if (!container) return;

    if (markAllBtn) {
        markAllBtn.disabled = unreadCount === 0;
        markAllBtn.style.opacity = unreadCount === 0 ? "0.5" : "";
    }

    container.innerHTML = "";

    if (!notificationsData || notificationsData.length === 0) {
        container.innerHTML = '<p style="color:#777;">You have no notifications yet.</p>';
        return;
    }

    notificationsData.forEach(function (item) {
        const div = document.createElement("div");
        div.className = "list-item notif-item" + (item.is_read ? "" : " unread");
        div.dataset.id = item.id;
        div.dataset.link = item.link || "";

        const bodyHtml = item.body ? `<p>${escapeHTML(item.body)}</p>` : "";
        const unreadDot = item.is_read
            ? ""
            : '<span class="notif-unread-dot" title="Unread"></span>';

        div.innerHTML = `
            <div class="list-info notif-info">
                <h4>${notifIcon(item.kind)} ${escapeHTML(item.title)}</h4>
                ${bodyHtml}
                <p class="notif-time">${escapeHTML(formatRelativeTime(item.created_at))}</p>
            </div>
            ${unreadDot}
        `;
        container.appendChild(div);
    });
}

async function loadNotifications() {
    try {
        const res = await API.get("/notifications");
        notificationsData = res.items || [];
        updateNotifBadge(res.unread_count || 0);
        renderNotifications();
    } catch (err) {
        console.error("Failed to load notifications:", err);
    }
}

async function markAllNotificationsRead() {
    if (unreadCount === 0) return;

    try {
        await API.post("/notifications/read-all");
        notificationsData = notificationsData.map(function (n) {
            return { ...n, is_read: 1 };
        });
        updateNotifBadge(0);
        renderNotifications();
    } catch (err) {
        alert("Failed to mark notifications as read: " + err.message);
    }
}

function handleNotificationClick(e) {
    const row = e.target.closest(".notif-item");
    if (!row) return;

    const id = Number(row.dataset.id);
    const link = row.dataset.link || "";
    const item = notificationsData.find(function (n) { return n.id === id; });
    if (!item) return;

    if (!item.is_read) {
        item.is_read = 1;
        updateNotifBadge(Math.max(0, unreadCount - 1));
        renderNotifications();
        API.patch(`/notifications/${id}/read`, {}).catch(function (err) {
            console.warn("Failed to mark notification read:", err);
        });
    }

    if (!link) return;

    if (link.startsWith("/orders.html") || link.startsWith("orders.html")) {
        switchTab("orders");

        const url = new URL(link, window.location.origin);
        const targetOrderId = url.searchParams.get("id");

        if (targetOrderId) {
            const targetIdNum = Number(targetOrderId);
            const targetOrder = ordersData.find(function (o) { return o.id === targetIdNum; });

            if (targetOrder &&
                targetOrder.status !== "completed" &&
                targetOrder.status !== "cancelled") {
                expandedOrderId = targetIdNum;
                renderOrders();
            }

            setTimeout(function () {
                const el = document.querySelector(
                    `#orders-container .order-card[data-id="${targetOrderId}"]`
                );
                if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
            }, 150);
        }
        return;
    }

    window.location.href = link.replace(/^\//, "");
}

document.addEventListener("DOMContentLoaded", function () {
    const container = document.getElementById("notifications-container");
    if (container) container.addEventListener("click", handleNotificationClick);

    const markAllBtn = document.getElementById("mark-all-read-btn");
    if (markAllBtn) markAllBtn.addEventListener("click", markAllNotificationsRead);
});

// ── 11 · Edit Profile ──────────────────────────────────────────
function getProfileStorageKey() {
    const uid = currentUser && currentUser.id ? currentUser.id : "guest";
    return `cb_profile_${uid}`;
}

function getSavedProfile() {
    try {
        const raw = localStorage.getItem(getProfileStorageKey());
        return raw ? JSON.parse(raw) : { bio: DEFAULT_BIO, avatar: "" };
    } catch (err) {
        return { bio: DEFAULT_BIO, avatar: "" };
    }
}

function saveProfileToStorage(profile) {
    localStorage.setItem(getProfileStorageKey(), JSON.stringify(profile));
}

function applyProfileToUI(profile) {
    const safeProfile = profile || { bio: DEFAULT_BIO, avatar: "" };

    const bioEl = document.getElementById("sidebar-bio");
    if (bioEl) {
        bioEl.textContent = (safeProfile.bio && safeProfile.bio.trim()) || DEFAULT_BIO;
    }

    const avatarWrap = document.querySelector(".user-info .avatar");
    if (!avatarWrap) return;

    let img = avatarWrap.querySelector(".profile-avatar-img");
    const defaultIcon = avatarWrap.querySelector(".default-avatar");
    const legacyImg = avatarWrap.querySelector(".custom-avatar-img");

    if (safeProfile.avatar) {
        if (!img) {
            img = document.createElement("img");
            img.className = "profile-avatar-img";
            img.alt = "User Avatar";
            avatarWrap.appendChild(img);
        }
        img.src = safeProfile.avatar;
        img.style.display = "block";
        if (defaultIcon) defaultIcon.style.display = "none";
        if (legacyImg) legacyImg.style.display = "none";
    } else {
        if (img) img.remove();
        if (defaultIcon) defaultIcon.style.display = "";
        if (legacyImg) legacyImg.style.display = "none";
    }
}

function resizeImageToDataUrl(file, maxSize = 256) {
    return new Promise(function (resolve, reject) {
        const reader = new FileReader();
        reader.onerror = function () { reject(new Error("Failed to read image")); };
        reader.onload = function () {
            const img = new Image();
            img.onerror = function () { reject(new Error("Invalid image file")); };
            img.onload = function () {
                const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
                const w = Math.round(img.width * scale);
                const h = Math.round(img.height * scale);

                const canvas = document.createElement("canvas");
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, w, h);

                resolve(canvas.toDataURL("image/jpeg", 0.82));
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

function initProfileModal() {
    const modal = document.getElementById("profile-modal");
    const editBtn = document.getElementById("edit-profile-btn");
    const closeBtn = document.getElementById("profile-cancel-btn");
    const saveBtn = document.getElementById("profile-save-btn");
    const avatarInput = document.getElementById("profile-avatar-input");
    const avatarPreview = document.getElementById("profile-avatar-preview");
    const avatarResetBtn = document.getElementById("profile-avatar-reset-btn");
    const bioInput = document.getElementById("profile-bio-input");

    if (!modal || !editBtn) return;

    let draftAvatar = "";
    let draftBio = DEFAULT_BIO;

    function renderAvatarPreview(src) {
        avatarPreview.innerHTML = `<span class="default-avatar">👤</span>`;
        if (src) {
            const img = document.createElement("img");
            img.src = src;
            img.alt = "Avatar Preview";
            avatarPreview.appendChild(img);
        }
    }

    function openModal() {
        const profile = getSavedProfile();
        draftBio = profile.bio || DEFAULT_BIO;
        draftAvatar = profile.avatar || "";

        bioInput.value = draftBio;
        renderAvatarPreview(draftAvatar);
        modal.classList.add("active");
    }

    function closeModal() {
        modal.classList.remove("active");
    }

    editBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        const dropdown = document.getElementById("user-dropdown");
        const profileTrigger = document.getElementById("user-profile-trigger");
        if (dropdown) dropdown.hidden = true;
        if (profileTrigger) {
            profileTrigger.classList.remove("open");
            profileTrigger.setAttribute("aria-expanded", "false");
        }
        openModal();
    });

    closeBtn.addEventListener("click", closeModal);

    modal.addEventListener("click", function (e) {
        if (e.target === modal) closeModal();
    });

    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && modal.classList.contains("active")) {
            closeModal();
        }
    });

    avatarInput.addEventListener("change", async function () {
        const file = this.files && this.files[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            alert("Please select an image file.");
            this.value = "";
            return;
        }

        try {
            const dataUrl = await resizeImageToDataUrl(file, 256);
            draftAvatar = dataUrl;
            renderAvatarPreview(draftAvatar);
        } catch (err) {
            alert("Failed to process image: " + err.message);
        } finally {
            this.value = "";
        }
    });

    avatarResetBtn.addEventListener("click", function () {
        draftAvatar = "";
        renderAvatarPreview("");
    });

    saveBtn.addEventListener("click", function () {
        draftBio = (bioInput.value || "").trim() || DEFAULT_BIO;

        const profile = {
            bio: draftBio,
            avatar: draftAvatar
        };

        saveProfileToStorage(profile);
        applyProfileToUI(profile);
        closeModal();
    });
}

document.addEventListener("DOMContentLoaded", initProfileModal);