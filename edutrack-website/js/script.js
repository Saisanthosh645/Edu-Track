// Lightweight, optimized site script
// 1) AOS initialisation with lighter settings
// 2) Simple mobile nav toggle
// 3) Throttled scroll progress using requestAnimationFrame
// 4) Lazy-image 'loaded' class handling
// 5) Disable heavy custom cursor behaviour

// Initialize AOS (Animate on Scroll) with optimized settings
if (window.AOS) {
    AOS.init({
        duration: 600,
        easing: 'ease-out',
        once: true, // play animations only once
        disable: function() { return window.innerWidth < 768; },
        offset: 120,
        anchorPlacement: 'top-bottom'
    });
}

document.addEventListener('DOMContentLoaded', () => {
    // Disable heavy custom cursor if present to reduce CPU usage
    const cursor = document.querySelector('.custom-cursor');
    const cursorDot = document.querySelector('.cursor-dot');
    if (cursor) cursor.style.display = 'none';
    if (cursorDot) cursorDot.style.display = 'none';

    // Mobile menu toggle
    const navToggle = document.querySelector('.nav-toggle');
    const nav = document.querySelector('nav ul');
    if (navToggle && nav) {
        navToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            nav.classList.toggle('open');
            navToggle.setAttribute('aria-expanded', navToggle.getAttribute('aria-expanded') === 'true' ? 'false' : 'true');
        });
    }

    // Close mobile menu when clicking outside
    document.addEventListener('click', (e) => {
        const navEl = document.querySelector('nav ul');
        const toggle = document.querySelector('.nav-toggle');
        if (navEl && toggle && navEl.classList.contains('open') && !navEl.contains(e.target) && !toggle.contains(e.target)) {
            navEl.classList.remove('open');
            toggle.setAttribute('aria-expanded', 'false');
        }
    });

    // Lazy images: add 'loaded' class when finished
    document.querySelectorAll('img[loading="lazy"]').forEach(img => {
        if (img.complete) img.classList.add('loaded');
        else img.addEventListener('load', () => img.classList.add('loaded'));
    });

    // Features tabs: switch panels
    const tabButtons = document.querySelectorAll('.tab-btn');
    if (tabButtons.length) {
        tabButtons.forEach(btn => btn.addEventListener('click', () => {
            const tab = btn.getAttribute('data-tab');
            // toggle active
            tabButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            // show panels
            document.querySelectorAll('.tab-panel').forEach(panel => {
                panel.style.display = panel.id === tab ? '' : 'none';
            });
        }));
    }
});

// Throttled scroll progress using requestAnimationFrame
(function() {
    const bar = document.querySelector('.scroll-progress');
    if (!bar) return;
    let ticking = false;

    function update() {
        const total = document.documentElement.scrollHeight - window.innerHeight;
        const progress = total > 0 ? (window.pageYOffset / total) * 100 : 0;
        bar.style.width = progress + '%';
        ticking = false;
    }

    window.addEventListener('scroll', () => {
        if (!ticking) {
            ticking = true;
            requestAnimationFrame(update);
        }
    }, { passive: true });
})();

// EmailJS Integration for Contact Form (safe init)
document.getElementById('contactForm')?.addEventListener('submit', function(e) {
    e.preventDefault();
    if (window.emailjs) {
        try { emailjs.init('service_raacy2n'); } catch (err) { /* ignore init errors */ }
    }
});