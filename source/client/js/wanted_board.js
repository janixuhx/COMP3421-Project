function formatTime(dateString) {
    if (!dateString) return "Recently";
    // 将 "2026-10-26 12:00:00" 转成标准 ISO 格式
    const date = new Date(dateString.replace(' ', 'T') + 'Z');
    const now = new Date();
    const diffHours = Math.round((now - date) / (1000 * 60 * 60));

    if (diffHours < 1) return "Just now";
    if (diffHours < 24) return `${diffHours} hours ago`;
    const diffDays = Math.round(diffHours / 24);
    if (diffDays === 1) return "Yesterday";
    return `${diffDays} days ago`;
}

function createWantedCard(item) {
    const card = document.createElement("article");
    card.className = "wanted-card";

    const typeText = item.type === 'textbook' ? 'Textbook' : 'Notes';

    const budgetText = item.max_price ? `$${item.max_price}` : "Any";

    const noteText = item.description || "No additional details provided.";

    const timeAgo = formatTime(item.created_at);

    card.innerHTML = `
        <div class="wanted-tag">${typeText}</div>
        
        <div class="wanted-header">
            <span class="wanted-course">${item.course_code}</span>
            <span class="wanted-time">${timeAgo}</span>
        </div>
        
        <h3 class="wanted-title">${item.title}</h3>
        <p class="wanted-note">"${noteText}"</p>
        
        <div class="wanted-footer">
            <div class="wanted-budget">
                <span>Budget</span>
                <strong>${budgetText}</strong>
            </div>
            <div class="wanted-poster">
                <i class="fas fa-user-circle"></i> ${item.buyer_name}
            </div>
        </div>
    `;

    return card;
}

async function loadWantedBoard() {
    const grid = document.getElementById("wanted-grid");
    if (!grid) return;

    grid.innerHTML = "<p style='color: #777;'>Loading wanted requests...</p>";

    try {
        const data = await API.get('/wanted');

        grid.innerHTML = "";

        if (data.items.length === 0) {
            grid.innerHTML = "<p style='color: #777;'>No wanted requests yet. Be the first to post!</p>";
            return;
        }

        data.items.forEach(item => {
            grid.append(createWantedCard(item));
        });

    } catch (err) {
        console.error("Failed to load wanted requests:", err);
        grid.innerHTML = `<p style="color:red;">Error loading requests: ${err.message}</p>`;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    loadWantedBoard();
});