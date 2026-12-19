// ── Helpers ────────────────────────────────────────────────────
function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function formatTime(dateString) {
    if (!dateString) return "Recently";
    const date = new Date(dateString.replace(' ', 'T') + 'Z');
    if (Number.isNaN(date.getTime())) return dateString;
    const now = new Date();
    const diffHours = Math.round((now - date) / (1000 * 60 * 60));

    if (diffHours < 1) return "Just now";
    if (diffHours < 24) return `${diffHours} hours ago`;
    const diffDays = Math.round(diffHours / 24);
    if (diffDays === 1) return "Yesterday";
    return `${diffDays} days ago`;
}

// ── Card ───────────────────────────────────────────────────────
function createWantedCard(item) {
    const card = document.createElement("article");
    card.className = "wanted-card";

    const typeText = item.type === 'textbook' ? 'Textbook' : 'Notes';

    const budgetText = (item.max_price === null || item.max_price === undefined)
        ? "Any"
        : `$${item.max_price}`;

    const noteText = item.description || "No additional details provided.";
    const timeAgo = formatTime(item.created_at);

    const deptParts = [item.department, item.major].filter(Boolean);
    const deptText = deptParts.length
        ? `<div class="wanted-dept">${escapeHtml(deptParts.join(' · '))}</div>`
        : "";

    const emailHtml = item.buyer_email
        ? `<a class="wanted-poster-email" href="mailto:${escapeHtml(item.buyer_email)}" title="${escapeHtml(item.buyer_email)}">
               <i class="fas fa-envelope" aria-hidden="true"></i>
               <span>${escapeHtml(item.buyer_email)}</span>
           </a>`
        : "";

    card.innerHTML = `
        <div class="wanted-tag">${escapeHtml(typeText)}</div>

        <div class="wanted-header">
            <span class="wanted-course">${escapeHtml(item.course_code)}</span>
            <span class="wanted-time">${escapeHtml(timeAgo)}</span>
        </div>

        <h3 class="wanted-title">${escapeHtml(item.title)}</h3>
        ${deptText}
        <p class="wanted-note">"${escapeHtml(noteText)}"</p>

        <div class="wanted-footer">
            <div class="wanted-budget">
                <span>Budget</span>
                <strong>${escapeHtml(budgetText)}</strong>
            </div>
            <div class="wanted-poster">
                <div class="wanted-poster-name">
                    <i class="fas fa-user-circle" aria-hidden="true"></i>
                    <span>${escapeHtml(item.buyer_name)}</span>
                </div>
                ${emailHtml}
            </div>
        </div>
    `;

    return card;
}

// ── Loader ─────────────────────────────────────────────────────
async function loadWantedBoard() {
    const grid = document.getElementById("wanted-grid");
    if (!grid) return;

    grid.innerHTML = "<p style='color: #777;'>Loading wanted requests...</p>";

    try {
        const data = await API.get('/wanted');
        grid.innerHTML = "";

        if (!data.items || data.items.length === 0) {
            grid.innerHTML = "<p style='color: #777;'>No wanted requests yet. Be the first to post!</p>";
            return;
        }

        data.items.forEach(item => {
            grid.append(createWantedCard(item));
        });

    } catch (err) {
        console.error("Failed to load wanted requests:", err);
        grid.innerHTML = `<p style="color:red;">Error loading requests: ${escapeHtml(err.message)}</p>`;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    loadWantedBoard();
});