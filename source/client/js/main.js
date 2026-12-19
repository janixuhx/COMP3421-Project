document.addEventListener('DOMContentLoaded', () => {
    const backToTopBtn = document.createElement('button');
    backToTopBtn.className = 'back-to-top';
    backToTopBtn.setAttribute('aria-label', 'Back to top');
    backToTopBtn.innerHTML = '<i class="fas fa-arrow-up"></i>';
    document.body.appendChild(backToTopBtn);

    window.addEventListener('scroll', () => {
        if (window.scrollY > 300) {
            backToTopBtn.classList.add('show');
        } else {
            backToTopBtn.classList.remove('show');
        }
    });

    backToTopBtn.addEventListener('click', () => {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    });
});

document.addEventListener('DOMContentLoaded', () => {
    const authBtn = document.querySelector('header .btn-login');

    if (!authBtn) return;

    const token = localStorage.getItem('cb_token');

    if (token) {
        authBtn.innerHTML = `<span>Sign out</span>`;
        authBtn.href = '#';

        authBtn.addEventListener('click', (e) => {
            e.preventDefault();
            if (typeof API !== 'undefined' && typeof API.logout === 'function') {
                API.logout();
            } else {
                localStorage.removeItem('cb_token');
                localStorage.removeItem('cb_user');
            }
            window.location.href = 'login.html';
        });
    } else {
        authBtn.innerHTML = `<span>Return to Login</span>`;
        authBtn.href = 'login.html';
    }
});