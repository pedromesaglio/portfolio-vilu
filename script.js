(() => {
    'use strict';

    const doc = document.documentElement;
    const $ = (s, c = document) => c.querySelector(s);
    const $$ = (s, c = document) => [...c.querySelectorAll(s)];
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

    const header = $('[data-header]');
    const heroName = $('[data-fit-hero]');
    const footerName = $('[data-fit-footer]');
    const footer = $('.site-footer');
    const main = $('.site-main');

    /* ---------- Nombre ajustado al ancho ---------- */

    function fit(el) {
        if (!el) return;
        const probe = $('[data-fit-measure]', el);
        if (!probe) return;
        const holder = el.parentElement;
        holder.style.setProperty('--fit', '100px');
        const avail = el.clientWidth;
        const w = probe.offsetWidth;
        if (!avail || !w) return;
        holder.style.setProperty('--fit', `${((avail / w) * 100 * 0.992).toFixed(2)}px`);
    }

    let fitQueued = false;
    function fitAll() {
        if (fitQueued) return;
        fitQueued = true;
        requestAnimationFrame(() => {
            fitQueued = false;
            fit(heroName);
            fit(footerName);
        });
    }

    fitAll();
    if ('ResizeObserver' in window) {
        const ro = new ResizeObserver(fitAll);
        ro.observe($('.hero'));
        ro.observe(footer);
    } else {
        window.addEventListener('resize', fitAll);
    }

    const fontsReady = (document.fonts && document.fonts.load)
        ? Promise.race([
            Promise.all([
                document.fonts.load('800 100px "Bricolage Grotesque"'),
                document.fonts.load('500 16px "Bricolage Grotesque"'),
                document.fonts.load('400 20px Newsreader'),
                document.fonts.load('italic 400 20px Newsreader')
            ]),
            new Promise((r) => setTimeout(r, 1200))
        ])
        : Promise.resolve();

    fontsReady.then(() => {
        fit(heroName);
        fit(footerName);
        doc.classList.add('ready');
    });

    /* ---------- Aparición al hacer scroll ---------- */

    function setupReveal() {
        if (reduce.matches || !('IntersectionObserver' in window)) return;
        const vh = window.innerHeight;
        const targets = $$('[data-reveal]').filter((el) => el.getBoundingClientRect().top > vh * 0.9);
        targets.forEach((el) => el.classList.add('pending'));

        const io = new IntersectionObserver((entries) => {
            const visible = entries.filter((e) => e.isIntersecting);
            visible.forEach((entry, i) => {
                entry.target.style.setProperty('--d', `${Math.min(i, 5) * 70}ms`);
                entry.target.classList.add('is-in');
                io.unobserve(entry.target);
            });
        }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });

        targets.forEach((el) => io.observe(el));
    }
    setupReveal();

    /* ---------- Scroll: header, nombre y pie ---------- */

    const menu = $('[data-menu]');
    const menuBtn = $('[data-menu-toggle]');
    const menuLabel = $('[data-menu-label]');
    let lastY = window.scrollY;
    let ticking = false;

    function update() {
        ticking = false;
        const y = window.scrollY;
        const vh = window.innerHeight;
        const menuOpen = menu.classList.contains('is-open');

        header.classList.toggle('is-solid', y > 12 && !menuOpen);
        header.classList.toggle('has-brand', y > vh * 0.45 || menuOpen);
        if (!menuOpen) {
            if (y > lastY + 4 && y > vh * 0.6) header.classList.add('is-hidden');
            else if (y < lastY - 4 || y < vh * 0.6) header.classList.remove('is-hidden');
        }
        lastY = y;

        if (!reduce.matches) scrollEffects(y, vh);
    }

    /* ---------- Efectos ligados al scroll ---------- */

    const heroLines = $$('.hero-line');
    const heroAside = $('.hero-aside');
    const covers = $$('.shot--hero').map((el) => ({ el, frame: $('.shot-btn', el), img: $('img', el) }));
    const rows = $$('.row').map((el) => ({ el, figures: $$('.shot', el) }));
    const bio = $('.about-lead');
    let words = [];

    if (bio && !reduce.matches) {
        const parts = bio.textContent.trim().split(/\s+/);
        bio.textContent = '';
        words = parts.map((part, i) => {
            const span = document.createElement('span');
            span.textContent = part;
            bio.append(span, i < parts.length - 1 ? ' ' : '');
            return span;
        });
    }

    const easeOut = (t) => 1 - Math.pow(1 - t, 3);
    // 0 cuando el borde superior entra por abajo, 1 tras recorrer "span" pantallas
    const entered = (el, vh, span) => clamp((vh - el.getBoundingClientRect().top) / (vh * span), 0, 1);

    function scrollEffects(y, vh) {
        const vw = doc.clientWidth;

        const h = clamp(y / (vh * 0.9), 0, 1);
        if (heroLines.length === 2) {
            heroLines[0].style.transform = `translateX(${(-0.11 * vw * h).toFixed(1)}px)`;
            heroLines[1].style.transform = `translateX(${(0.14 * vw * h).toFixed(1)}px)`;
        }
        if (heroAside && vw > 720) {
            heroAside.style.opacity = h > 0 ? clamp(1 - h * 1.6, 0, 1).toFixed(3) : '';
        }

        covers.forEach(({ el, frame, img }) => {
            const e = easeOut(entered(el, vh, 0.85));
            frame.style.clipPath = `inset(${((1 - e) * 9).toFixed(2)}% ${((1 - e) * 11).toFixed(2)}%)`;
            img.style.transform = `scale(${(1.18 - 0.18 * e).toFixed(4)})`;
        });

        rows.forEach(({ el, figures }) => {
            const p = entered(el, vh, 0.7);
            const e = easeOut(p);
            figures.forEach((figure, i) => {
                const lag = vw > 900 ? 56 + i * 56 : 48;
                figure.style.transform = `translateY(${((1 - e) * lag).toFixed(1)}px)`;
                figure.style.opacity = clamp(0.15 + p * 1.7, 0, 1).toFixed(3);
            });
        });

        if (words.length) {
            const r = bio.getBoundingClientRect();
            const lit = clamp((vh * 0.88 - r.top) / (r.height + vh * 0.22), 0, 1) * words.length;
            words.forEach((word, i) => {
                word.style.opacity = (0.16 + 0.84 * clamp(lit - i, 0, 1)).toFixed(2);
            });
        }

        if (footerName && main && footer) {
            const shown = clamp((vh - main.getBoundingClientRect().bottom) / footer.offsetHeight, 0, 1);
            footerName.style.transform = `translateY(${((1 - shown) * 42).toFixed(2)}%)`;
        }
    }

    function onScroll() {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(update);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();

    /* ---------- Sección actual en la navegación ---------- */

    if ('IntersectionObserver' in window) {
        const links = $$('.nav a');
        const sections = ['trabajo', 'sobre-mi', 'contacto'].map((id) => document.getElementById(id));
        const current = new IntersectionObserver((entries) => {
            entries.forEach((e) => {
                if (!e.isIntersecting) return;
                links.forEach((a) => {
                    if (a.getAttribute('href') === `#${e.target.id}`) a.setAttribute('aria-current', 'true');
                    else a.removeAttribute('aria-current');
                });
            });
        }, { rootMargin: '-45% 0px -50% 0px' });
        sections.forEach((s) => s && current.observe(s));
    }

    /* ---------- Menú en el celular ---------- */

    function setMenu(open) {
        menu.classList.toggle('is-open', open);
        menu.setAttribute('aria-hidden', String(!open));
        menuBtn.setAttribute('aria-expanded', String(open));
        menuLabel.textContent = open ? 'Cerrar' : 'Menú';
        doc.classList.toggle('is-locked', open);
        doc.classList.toggle('menu-open', open);
        if (open) {
            header.classList.remove('is-hidden');
            $('a', menu).focus({ preventScroll: true });
        } else {
            update();
        }
    }

    menuBtn.addEventListener('click', () => {
        const open = !menu.classList.contains('is-open');
        setMenu(open);
        if (!open) menuBtn.focus({ preventScroll: true });
    });
    $$('a', menu).forEach((a) => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && menu.classList.contains('is-open')) {
            setMenu(false);
            menuBtn.focus({ preventScroll: true });
        }
    });
    window.matchMedia('(min-width: 721px)').addEventListener('change', (m) => {
        if (m.matches && menu.classList.contains('is-open')) setMenu(false);
    });

    /* ---------- Visor de imágenes ---------- */

    const dlg = $('#lightbox');
    const lbImg = $('#lb-img');
    const lbCap = $('#lb-cap');
    const lbCount = $('#lb-count');
    let items = [];
    let index = 0;
    let opener = null;
    let swapToken = 0;

    function collect(group) {
        return $$(`[data-zoom][data-group="${group}"]`).map((btn) => {
            const img = $('img', btn);
            const cap = $('figcaption', btn.closest('figure'));
            return { btn, src: img.currentSrc || img.src, alt: img.alt, cap: cap ? cap.textContent.trim() : '' };
        });
    }

    function show(i, instant) {
        index = (i + items.length) % items.length;
        const it = items[index];
        const token = ++swapToken;
        const apply = () => {
            if (token !== swapToken) return;
            lbImg.src = it.src;
            lbImg.alt = it.alt;
            lbCap.textContent = it.cap;
            lbCount.textContent = `${index + 1} / ${items.length}`;
            lbImg.classList.remove('is-swapping');
            [index + 1, index - 1].forEach((n) => {
                const p = items[(n + items.length) % items.length];
                if (p) new Image().src = p.src;
            });
        };
        if (instant || reduce.matches) {
            apply();
        } else {
            lbImg.classList.add('is-swapping');
            setTimeout(apply, 130);
        }
    }

    function openLb(btn) {
        opener = btn;
        items = collect(btn.dataset.group);
        const start = items.findIndex((it) => it.btn === btn);
        dlg.classList.remove('is-closing');
        dlg.showModal();
        doc.classList.add('is-locked');
        show(start < 0 ? 0 : start, true);
    }

    function closeLb() {
        if (!dlg.open || dlg.classList.contains('is-closing')) return;
        if (reduce.matches) { dlg.close(); return; }
        dlg.classList.add('is-closing');
        setTimeout(() => dlg.close(), 140);
    }

    dlg.addEventListener('close', () => {
        dlg.classList.remove('is-closing');
        doc.classList.remove('is-locked');
        if (opener) opener.focus({ preventScroll: true });
    });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeLb(); });
    dlg.addEventListener('click', (e) => {
        if (e.target === dlg || e.target.classList.contains('lb-stage')) closeLb();
    });
    $('[data-lb-close]').addEventListener('click', closeLb);
    $('[data-lb-prev]').addEventListener('click', () => show(index - 1));
    $('[data-lb-next]').addEventListener('click', () => show(index + 1));
    dlg.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') show(index - 1, true);
        if (e.key === 'ArrowRight') show(index + 1, true);
    });

    let startX = 0;
    let startY = 0;
    const stage = $('.lb-stage', dlg);
    stage.style.touchAction = 'pan-y';
    stage.addEventListener('pointerdown', (e) => { startX = e.clientX; startY = e.clientY; });
    stage.addEventListener('pointerup', (e) => {
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) show(index + (dx < 0 ? 1 : -1));
    });

    document.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-zoom]');
        if (btn) openLb(btn);
    });

    /* ---------- Consulta ---------- */

    const form = $('#brief');
    if (form) {
        const status = $('[data-status]', form);
        const submit = $('[data-submit]', form);
        const fallback = $('[data-fallback]', form);
        const mailLink = $('[data-fallback-mail]', form);
        const waLink = $('[data-fallback-wa]', form);
        const email = 'violetapia2203@gmail.com';
        const wa = '5491169807819';

        const setStatus = (text, error) => {
            status.textContent = text;
            status.classList.toggle('is-error', Boolean(error));
        };

        $$('input, textarea', form).forEach((el) => {
            el.addEventListener('input', () => el.closest('.field')?.classList.remove('is-invalid'));
        });

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            fallback.hidden = true;
            setStatus('');

            const name = form.elements.name.value.trim();
            const from = form.elements.email.value.trim();
            const text = form.elements.message.value.trim();
            const invalid = [];
            if (!name) invalid.push(form.elements.name);
            if (!form.elements.email.validity.valid || !from) invalid.push(form.elements.email);
            if (!text) invalid.push(form.elements.message);

            $$('.field', form).forEach((f) => f.classList.remove('is-invalid'));
            if (invalid.length) {
                invalid.forEach((el) => el.closest('.field').classList.add('is-invalid'));
                invalid[0].focus();
                setStatus('Completá tu nombre, un email válido y tu consulta.', true);
                return;
            }

            const services = $$('input[name="service"]:checked', form).map((i) => i.value);
            const message = (services.length ? `Servicios: ${services.join(', ')}\n\n` : '') + text;

            submit.disabled = true;
            setStatus('Enviando…');

            try {
                const ctrl = new AbortController();
                const timer = setTimeout(() => ctrl.abort(), 9000);
                const res = await fetch('/api/contact', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, email: from, message }),
                    signal: ctrl.signal
                });
                clearTimeout(timer);
                const data = await res.json().catch(() => ({}));
                if (!res.ok || !data.success) throw new Error('send-failed');

                form.reset();
                setStatus(`Recibido. Te respondo a ${from}.`);
            } catch (err) {
                const body = `Hola Violeta, soy ${name} (${from}).\n\n${message}`;
                mailLink.href = `mailto:${email}?subject=${encodeURIComponent('Consulta desde el portfolio')}&body=${encodeURIComponent(body)}`;
                waLink.href = `https://wa.me/${wa}?text=${encodeURIComponent(body)}`;
                fallback.hidden = false;
                setStatus('No se pudo enviar desde acá.', true);
            } finally {
                submit.disabled = false;
            }
        });
    }
})();
