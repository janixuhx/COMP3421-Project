// 假设你已经引入了你队友给的 api.js
document.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault(); // 阻止表单默认刷新

    const emailInput = document.getElementById('emailInput').value.trim();
    const passwordInput = document.getElementById('passwordInput').value;

    // 简单的非空校验
    if (!emailInput || !passwordInput) {
        alert("Please enter email/student ID and password.");
        return;
    }

    try {
        // 调用你队友写的 API.post 封装
        // 注意：前端写的是 email，后端接口也兼容接收 email 字段
        const data = await API.post('/auth/login', {
            email: emailInput, // 或者写 student_id: emailInput 也可以
            password: passwordInput
        });

        // 登录成功！data 里包含 { token, user }
        // 把 token 和 user 存到 localStorage，方便其他页面读取
        API.setSession(data.token, data.user);

        // 跳转到首页或 Dashboard
        alert(`Welcome back, ${data.user.name}!`);
        window.location.href = 'dashboard.html';

    } catch (err) {
        // 登录失败，把后端的错误信息弹出来 (例如 "Student ID or password is incorrect")
        alert(err.message);
    }
});