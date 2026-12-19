document.addEventListener('DOMContentLoaded', () => {
    const guestBtn = document.getElementById('guest-btn');
    if (guestBtn) {
        guestBtn.addEventListener('click', () => {
            clearSessionAndGo();
        });
    }

    const loginForm = document.querySelector('form');
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('idInput').value.trim();
        const password = document.getElementById('passwordInput').value;
        if (!email || !password) {
            alert("Please enter both Email/NetID and Password.");
            return;
        }
        try {
            const data = await API.post('/auth/login', {
                email: email,
                password: password
            });
            API.setSession(data.token, data.user);
            localStorage.setItem('just_logged_in', 'true');
            window.location.href = 'home.html';
        } catch (err) {
            alert(err.message);
        }
    });
});
function clearSessionAndGo() {
    localStorage.removeItem('cb_token');
    localStorage.removeItem('cb_user');
    localStorage.removeItem('just_logged_in');
}
