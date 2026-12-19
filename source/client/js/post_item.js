// ── Helpers ────────────────────────────────────────────────────
function deriveDepartment(courseCode) {
    const m = String(courseCode || '')
        .trim()
        .toUpperCase()
        .match(/^([A-Z]{2,5})\d{3,4}[A-Z]?$/);
    return m ? m[1] : '';
}

// ── User info ──────────────────────────────────────────────────
async function fillUserInfo() {
    try {
        const me = await API.get('/auth/me');
        const u = me.user;
        document.querySelectorAll('.user-name').forEach(el => el.textContent = u.name);
        document.querySelectorAll('.user-id').forEach(el => el.textContent = `(${u.student_id})`);
        return u;
    } catch (err) {
        console.warn('Failed to load user info:', err);
        return null;
    }
}

// ── Form logic ─────────────────────────────────────────────────
function initPostForm() {
    const form = document.getElementById('post-item-form');
    if (!form) return;

    const errEl     = document.getElementById('post-error');
    const submitBtn = form.querySelector('button[type="submit"]');

    const typeSelect      = form.querySelector('[name="type"]');
    const conditionField  = form.querySelector('#field-condition');
    const formatField     = form.querySelector('#field-format');
    const languageField   = form.querySelector('#field-language');

    const conditionSelect = conditionField.querySelector('select');
    const formatSelect    = formatField.querySelector('select');
    const languageSelect  = languageField.querySelector('select');

    const courseInput = form.querySelector('[name="course_code"]');
    const deptInput   = form.querySelector('[name="department"]');

    function syncTypeFields() {
        const isTextbook = typeSelect.value === 'textbook';

        conditionField.hidden = !isTextbook;
        formatField.hidden    = isTextbook;
        languageField.hidden  = isTextbook;

        conditionSelect.disabled = !isTextbook;
        formatSelect.disabled    = isTextbook;
        languageSelect.disabled  = isTextbook;
    }

    function syncDepartment() {
        if (!courseInput || !deptInput) return;
        deptInput.value = deriveDepartment(courseInput.value);
    }

    syncTypeFields();
    syncDepartment();

    typeSelect.addEventListener('change', syncTypeFields);
    if (courseInput) courseInput.addEventListener('input', syncDepartment);

    function clearFieldError() {
        form.querySelectorAll('.input-error').forEach(el => el.classList.remove('input-error'));
    }

    function showFormError(message, fieldName) {
        clearFieldError();

        if (!errEl) {
            alert(message);
            return;
        }

        errEl.textContent = message;
        errEl.hidden = false;

        errEl.scrollIntoView({ behavior: 'smooth', block: 'center' });

        if (fieldName) {
            const field = form.querySelector(`[name="${fieldName}"]`);
            if (field) {
                field.classList.add('input-error');
                field.focus();
            }
        }
    }

    form.addEventListener('input', (e) => {
        if (e.target.classList) e.target.classList.remove('input-error');
    });

    function guessFieldFromError(message) {
        if (!message) return null;
        const m = message.match(/(?:Invalid input:\s*|field\s+)([a-zA-Z0-9_]+)/i);
        if (m) return m[1];

        const map = {
            'course': 'course_code',
            'course code': 'course_code',
            'price': 'price',
            'title': 'title',
            'department': 'department',
            'condition': 'condition',
            'format': 'format',
            'language': 'language',
        };
        const lower = message.toLowerCase();
        for (const key in map) {
            if (lower.includes(key)) return map[key];
        }
        return null;
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearFieldError();
        if (errEl) { errEl.hidden = true; errEl.textContent = ''; }

        const fd = new FormData(form);

        const courseCode = String(fd.get('course_code') || '').trim().toUpperCase();
        fd.set('course_code', courseCode);

        const derivedDept = deriveDepartment(courseCode);
        if (!derivedDept) {
            showFormError(
                'Could not detect department from course code. Use a code like COMP3421 or SD2001.',
                'course_code'
            );
            return;
        }
        fd.set('department', derivedDept);

        ['major', 'description'].forEach((key) => {
            const v = fd.get(key);
            if (v === '' || v === null) fd.delete(key);
        });
        const img = fd.get('image');
        if (!img || (img instanceof File && img.size === 0)) {
            fd.delete('image');
        }
        if (fd.has('language') && fd.get('language') === '') {
            fd.delete('language');
        }

        submitBtn.disabled = true;
        const originalLabel = submitBtn.textContent;
        submitBtn.textContent = 'Publishing...';

        try {
            const data = await API.upload('/listings', fd);

            if (data.matched && data.matched > 0) {
                alert(`Listing posted! We found ${data.matched} buyer(s) already looking for it.`);
            }

            window.location.href = 'dashboard.html';
        } catch (err) {
            console.error('Publish failed:', err);

            const message = err.message || 'Failed to publish. Please try again.';
            const field = guessFieldFromError(message);
            showFormError(message, field);

            submitBtn.disabled = false;
            submitBtn.textContent = originalLabel;
        }
    });
}

// ── Bootstrap ──────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
    if (!API.token()) {
        window.location.href = 'login.html';
        return;
    }
    await fillUserInfo();
    initPostForm();
});