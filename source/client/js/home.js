// === 自定义平滑滚动速度控制 ===
document.addEventListener("DOMContentLoaded", () => {
    // 获取所有点击后会跳转锚点的链接，以及你的“回到顶部”按钮
    // 假设回到顶部按钮的 href="#top" 或者 href="#"
    const scrollLinks = document.querySelectorAll('a[href^="#"]');

    scrollLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            const targetId = this.getAttribute('href');

            // 如果 href 是 "#"，说明是回到顶部
            if (targetId === '#') {
                e.preventDefault(); // 阻止默认的瞬间跳转
                scrollToTarget(0);  // 滚到 0
            }
            // 如果是 "#features" 这种具体锚点
            else if (targetId !== '#') {
                const targetElement = document.querySelector(targetId);
                if (targetElement) {
                    e.preventDefault();
                    // 获取目标元素的顶部位置（稍微往上偏移一点，防止被导航栏挡住）
                    const targetPosition = targetElement.getBoundingClientRect().top + window.scrollY;
                    scrollToTarget(targetPosition);
                }
            }
        });
    });

    // === 核心滚动函数（在这里改速度！） ===
    function scrollToTarget(targetPosition) {
        const startPosition = window.scrollY; // 当前位置
        const distance = targetPosition - startPosition; // 需要滚动的总距离

        // 🔥 修改这里：控制滑动的时间（单位：毫秒）。
        // 默认设置为 600ms。如果你觉得太快，改成 1000 或 1500 试试！
        const duration = 600;

        let startTime = null;

        // 缓动函数：easeInOutQuad（开始慢、中间快、结尾慢，视觉最舒服）
        function animation(currentTime) {
            if (startTime === null) startTime = currentTime;
            const timeElapsed = currentTime - startTime;

            // 计算当前位置
            const run = easeInOutSine(timeElapsed, startPosition, distance, duration);
            window.scrollTo(0, run);

            // 如果时间还没到，继续下一帧动画
            if (timeElapsed < duration) {
                requestAnimationFrame(animation);
            }
        }

        // 缓动数学公式
        // 温和版：正弦缓动（两端和中间速度差距最小）
        function easeInOutSine(t, b, c, d) {
            return -c / 2 * (Math.cos(Math.PI * t / d) - 1) + b;
        }

        // 启动动画
        requestAnimationFrame(animation);
    }
});
