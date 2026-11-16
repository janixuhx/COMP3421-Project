// js/api.js — tiny wrapper around fetch. Do not duplicate this code per page.
const API = {
    base: '/api', // 注意：如果你前端和后端分开跑，这里可能需要改成 http://localhost:3000/api

    token()  { return localStorage.getItem('cb_token'); },
    user()   { try { return JSON.parse(localStorage.getItem('cb_user') || 'null'); } catch { return null; } },

    setSession(token, user) {
        localStorage.setItem('cb_token', token);
        localStorage.setItem('cb_user', JSON.stringify(user));
    },
    logout() { localStorage.removeItem('cb_token'); localStorage.removeItem('cb_user'); },

    async call(path, { method = 'GET', body, isForm = false } = {}) {
        const headers = {};
        if (this.token()) headers['Authorization'] = 'Bearer ' + this.token();
        if (!isForm) headers['Content-Type'] = 'application/json';

        const res = await fetch(this.base + path, {
            method,
            headers,
            body: isForm ? body : (body ? JSON.stringify(body) : undefined),
        });

        const data = await res.json().catch(() => ({}));
        if (res.status === 401) {            // session expired / not logged in
            this.logout();
            location.href = 'login.html';
            throw new Error(data.error?.message || 'Not logged in');
        }
        if (!data.ok) throw new Error(data.error?.message || 'Request failed');
        return data.data;
    },

    get(p)              { return this.call(p); },
    post(p, body)       { return this.call(p, { method: 'POST', body }); },
    patch(p, body)      { return this.call(p, { method: 'PATCH', body }); },
    del(p)              { return this.call(p, { method: 'DELETE' }); },
    upload(p, formData) { return this.call(p, { method: 'POST', body: formData, isForm: true }); },
};

// Call on every protected page to bounce guests to login.html
function requireLogin() {
    if (!API.token()) { location.href = 'login.html'; return false; }
    return true;
}