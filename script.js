(() => {
    'use strict';
    window.__ready = true;

    const doc = document.documentElement;
    const $ = (s, c = document) => c.querySelector(s);
    const $$ = (s, c = document) => [...c.querySelectorAll(s)];
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- Scroll suave ---------- */

    let lenis = null;
    if (window.Lenis && !reduce) {
        lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true });
        const loop = (t) => { lenis.raf(t); requestAnimationFrame(loop); };
        requestAnimationFrame(loop);
    }

    function goTo(target) {
        const top = target.id === 'inicio' ? 0 : target;
        if (lenis) lenis.scrollTo(top, { duration: 1.4, easing: (x) => 1 - Math.pow(1 - x, 4) });
        else target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    }

    document.addEventListener('click', (e) => {
        const a = e.target.closest('a[href^="#"]:not([data-fallback-mail]):not([data-fallback-wa])');
        const target = a && a.hash && document.getElementById(a.hash.slice(1));
        if (!target) return;
        e.preventDefault();
        if (menu.classList.contains('is-open')) setMenu(false);
        if (target.matches('.panel')) { pick(target, a.classList.contains('card')); return; }
        goTo(target);
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        history.replaceState(null, '', a.hash);
    });

    /* ---------- Entradas ---------- */

    const hero = $('.hero');
    const heroReady = () => {
        hero.classList.add('is-ready');
        $$('.line', hero).forEach((l) => l.classList.add('is-in'));
    };
    const fonts = document.fonts
        ? Promise.race([document.fonts.load('900 100px Montserrat'), new Promise((r) => setTimeout(r, 900))])
        : Promise.resolve();
    fonts.then(() => requestAnimationFrame(heroReady));

    $$('[data-stagger]').forEach((list) => {
        $$('[data-reveal]', list).forEach((el, i) => el.style.setProperty('--i', i));
    });

    // Lo que está dentro de un proyecto entra cuando se despliega, no al scrollear
    const reveals = $$('[data-reveal], .sheet .line, .foot-mark').filter((el) => !el.closest('.panel'));
    if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return;
                entry.target.classList.add('is-in');
                io.unobserve(entry.target);
            });
        }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
        // Las líneas arrancan corridas dentro de su máscara: se observa la máscara, no el texto
        reveals.forEach((el) => io.observe(el));
    } else {
        reveals.forEach((el) => el.classList.add('is-in'));
    }
    // Al terminar de entrar, las líneas quedan libres para poder desplazarse
    setTimeout(() => $$('.hero .line').forEach((l) => l.classList.add('is-free')), 1800);

    /* ---------- Efectos al scrollear: progreso, header, parallax ---------- */

    const header = $('[data-header]');
    const bar = $('.progress span');
    const parallax = $$('[data-speed]');
    const drifts = $$('h1, h2').filter((h) => h.querySelectorAll('.line').length === 2);
    let lastY = window.scrollY;
    let ticking = false;

    function update() {
        ticking = false;
        const y = window.scrollY;
        const vh = window.innerHeight;
        const vw = doc.clientWidth;
        const max = doc.scrollHeight - vh;
        const menuOpen = menu.classList.contains('is-open');

        bar.style.transform = `scaleX(${max > 0 ? clamp(y / max, 0, 1).toFixed(4) : 0})`;
        header.classList.toggle('is-solid', y > 12 && !menuOpen);
        header.classList.toggle('has-brand', y > vh * 0.6 || menuOpen);
        if (!menuOpen) {
            if (y > lastY + 4 && y > vh * 0.8) header.classList.add('is-hidden');
            else if (y < lastY - 4 || y < vh * 0.8) header.classList.remove('is-hidden');
        }
        lastY = y;

        if (reduce) return;
        const scale = vw < 720 ? 0.45 : 1;
        parallax.forEach((el) => {
            const host = el.parentElement.getBoundingClientRect();
            if (host.bottom < -300 || host.top > vh + 300) return;
            // En la portada el desplazamiento arranca en cero
            const offset = hero.contains(el) ? -y : host.top + host.height / 2 - vh / 2;
            el.style.translate = `0 ${(offset * parseFloat(el.dataset.speed) * scale).toFixed(1)}px`;
        });
        drifts.forEach((h) => {
            const r = h.getBoundingClientRect();
            if (r.bottom < -200 || r.top > vh + 200) return;
            const p = h.tagName === 'H1'
                ? clamp(y / vh, 0, 1)
                : clamp((r.top + r.height / 2 - vh / 2) / (vh * 0.6), -1, 1);
            // Los h2 nunca se mueven más que el margen, para no cortarse
            const amount = h.tagName === 'H1' ? vw * 0.07 : vw < 720 ? 8 : 30;
            const lines = h.querySelectorAll('.line');
            lines[0].style.translate = `${(p * amount).toFixed(1)}px 0`;
            lines[1].style.translate = `${(-p * amount * (h.tagName === 'H1' ? 0.5 : 1)).toFixed(1)}px 0`;
        });
    }

    function onScroll() {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(update);
    }

    /* ---------- Menú ---------- */

    const menu = $('[data-menu]');
    const menuBtn = $('[data-menu-toggle]');
    const menuLabel = $('[data-menu-label]');

    function setMenu(open) {
        menu.classList.toggle('is-open', open);
        menu.setAttribute('aria-hidden', String(!open));
        menuBtn.setAttribute('aria-expanded', String(open));
        menuLabel.textContent = open ? 'cerrar' : 'menú';
        doc.classList.toggle('is-locked', open);
        doc.classList.toggle('menu-open', open);
        if (lenis) { if (open) lenis.stop(); else lenis.start(); }
        if (open) {
            header.classList.remove('is-hidden');
            $('a', menu).focus({ preventScroll: true });
        }
        update();
    }
    menuBtn.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && menu.classList.contains('is-open')) {
            setMenu(false);
            menuBtn.focus({ preventScroll: true });
        }
    });
    window.matchMedia('(min-width: 721px)').addEventListener('change', (m) => {
        if (m.matches && menu.classList.contains('is-open')) setMenu(false);
    });

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();

    if ('IntersectionObserver' in window) {
        const links = $$('.nav a');
        const map = { salamanca: 'trabajo', mnba: 'trabajo', bkina: 'trabajo', secretaria: 'trabajo', trabajo: 'trabajo', 'sobre-mi': 'sobre-mi', contacto: 'contacto' };
        const spy = new IntersectionObserver((entries) => {
            entries.forEach((e) => {
                if (!e.isIntersecting) return;
                links.forEach((a) => a.setAttribute('aria-current', String(a.hash === `#${map[e.target.id]}`)));
            });
        }, { rootMargin: '-45% 0px -50% 0px' });
        Object.keys(map).forEach((id) => spy.observe(document.getElementById(id)));
    }

    /* ---------- Proyectos: el color de la tarjeta baja y despliega la sección ---------- */

    const drawer = $('[data-drawer]');
    const panels = $$('.panel', drawer);
    let current = null;
    let drawerAnim = null;
    let readyTimer = 0;
    const EASE = 'cubic-bezier(0.7, 0, 0.2, 1)';

    const cardFor = (panel) => $(`.card[href="#${panel.id}"]`);
    const itemFor = (panel) => cardFor(panel).closest('li');

    function scrollPage(y) {
        if (lenis) { lenis.resize(); lenis.scrollTo(y, { duration: 1.1, easing: (x) => 1 - Math.pow(1 - x, 4) }); }
        else window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
    }

    // Deja asomando el pie de las tarjetas, para que se vea de dónde sale el color
    function scrollToDrawer() {
        const top = drawer.getBoundingClientRect().top + window.scrollY;
        scrollPage(top - (doc.clientWidth < 720 ? 56 : window.innerHeight * 0.14));
    }

    // Tramo de color entre la tarjeta y la sección. Solo si no hay otra fila de tarjetas en el medio
    function setStem(panel) {
        const li = itemFor(panel);
        const last = $$('.cards li').every((other) => other.offsetTop <= li.offsetTop + 10);
        const r = parseFloat(getComputedStyle(cardFor(panel)).borderTopLeftRadius) || 0;
        const gap = drawer.getBoundingClientRect().top - li.getBoundingClientRect().bottom;
        // El reveal puede tener la tarjeta todavía corrida: se descuenta
        const shift = parseFloat((getComputedStyle(li).translate.split(' ')[1]) || 0) || 0;
        li.style.setProperty('--stem', last ? `${Math.ceil(gap + shift + r + 13)}px` : '0px');
    }

    function mark(panel, open) {
        itemFor(panel).classList.toggle('is-open', open);
        cardFor(panel).setAttribute('aria-expanded', String(open));
    }

    function reset(panel) {
        panel.classList.remove('is-open', 'is-ready');
        $$('.line, [data-reveal]', panel).forEach((el) => el.classList.remove('is-in'));
        mark(panel, false);
    }

    const showContent = (panel) => {
        panel.classList.add('is-ready');
        $$('.line, [data-reveal]', panel).forEach((el) => el.classList.add('is-in'));
        update();
    };

    function settle() {
        drawer.style.background = '';
        if (lenis) lenis.resize();
        update();
    }

    function openPanel(panel) {
        const from = drawer.getBoundingClientRect().height;
        clearTimeout(readyTimer);
        if (drawerAnim) { drawerAnim.cancel(); drawerAnim = null; }
        // Al cambiar de proyecto, el color nuevo entra por encima del anterior
        if (current) {
            drawer.style.background = getComputedStyle(current).backgroundColor;
            reset(current);
        }
        current = panel;
        panel.classList.add('is-open');
        drawer.classList.add('is-open');
        setStem(panel);
        mark(panel, true);
        history.replaceState(null, '', `#${panel.id}`);

        if (reduce) {
            showContent(panel);
            settle();
            scrollToDrawer();
            return;
        }

        const to = panel.offsetHeight;
        const card = cardFor(panel).getBoundingClientRect();
        const box = drawer.getBoundingClientRect();
        const radius = parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0;
        const timing = { duration: 750, delay: from ? 0 : 180, easing: EASE, fill: 'backwards' };
        // El color nace con el ancho de la tarjeta y se abre hacia los costados mientras baja
        panel.animate([
            { clipPath: `inset(0px ${box.right - card.right}px 0px ${card.left - box.left}px round 0px)` },
            { clipPath: `inset(0px 0px 0px 0px round ${radius}px ${radius}px 0px 0px)` }
        ], timing);
        drawerAnim = drawer.animate([{ height: `${from}px` }, { height: `${to}px` }], timing);
        drawerAnim.onfinish = () => { drawerAnim = null; settle(); };
        readyTimer = setTimeout(() => showContent(panel), timing.delay + 420);
        scrollToDrawer();
    }

    function closePanel() {
        const panel = current;
        if (!panel) return;
        const card = cardFor(panel);
        const from = drawer.getBoundingClientRect().height;
        clearTimeout(readyTimer);
        if (drawerAnim) { drawerAnim.cancel(); drawerAnim = null; }
        current = null;
        mark(panel, false);
        history.replaceState(null, '', '#trabajo');

        const done = () => {
            reset(panel);
            drawer.classList.remove('is-open');
            if (drawerAnim) { drawerAnim.cancel(); drawerAnim = null; }
            settle();
        };
        const r = card.getBoundingClientRect();
        scrollPage(Math.max(0, window.scrollY + r.top - Math.max(72, (window.innerHeight - r.height) / 2)));
        card.focus({ preventScroll: true });
        if (reduce) { done(); return; }
        drawerAnim = drawer.animate([{ height: `${from}px` }, { height: '0px' }], { duration: 560, easing: EASE, fill: 'forwards' });
        drawerAnim.onfinish = done;
    }

    // Tocar de nuevo la tarjeta abierta la cierra; desde el menú solo lleva hasta ella
    function pick(panel, fromCard) {
        if (current !== panel) { openPanel(panel); panel.focus({ preventScroll: true }); return; }
        if (fromCard) closePanel();
        else scrollToDrawer();
    }

    panels.forEach((panel) => {
        const card = cardFor(panel);
        card.setAttribute('aria-controls', panel.id);
        card.setAttribute('aria-expanded', 'false');
        $('[data-panel-close]', panel).addEventListener('click', closePanel);
        // Las imágenes se piden al acercarse a la tarjeta, para que ya estén al abrir
        const warm = () => $$('.split-art img', panel).forEach((img) => { img.loading = 'eager'; });
        card.addEventListener('pointerenter', warm, { once: true });
        card.addEventListener('pointerdown', warm, { once: true });
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && current && !dlg.open && !menu.classList.contains('is-open')) closePanel();
    });
    window.addEventListener('resize', () => { if (current) setStem(current); });

    const linked = panels.find((p) => p.id === location.hash.slice(1));
    if (linked) window.addEventListener('load', () => openPanel(linked), { once: true });

    /* ---------- Carruseles: botones, arrastre y teclado ---------- */

    $$('.deck').forEach((deck) => {
        const track = $('.track', deck);
        const move = (dir) => track.scrollBy({ left: dir * track.clientWidth * 0.75, behavior: reduce ? 'auto' : 'smooth' });
        $$('[data-track]', deck).forEach((b) => b.addEventListener('click', () => move(Number(b.dataset.track))));
        track.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
            if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
        });

        let down = false;
        let startX = 0;
        let startLeft = 0;
        let moved = 0;
        track.addEventListener('pointerdown', (e) => {
            if (e.pointerType !== 'mouse' || e.button !== 0) return;
            down = true; moved = 0; startX = e.clientX; startLeft = track.scrollLeft;
        });
        window.addEventListener('pointermove', (e) => {
            if (!down) return;
            const dx = e.clientX - startX;
            moved = Math.max(moved, Math.abs(dx));
            if (moved > 6) track.classList.add('is-drag');
            track.scrollLeft = startLeft - dx;
        });
        window.addEventListener('pointerup', () => {
            down = false;
            track.classList.remove('is-drag');
        });
        // Arrastrar no debe abrir el visor
        track.addEventListener('click', (e) => {
            if (moved > 6) { e.preventDefault(); e.stopPropagation(); moved = 0; }
        }, true);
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
        if (instant || reduce) {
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
        if (lenis) lenis.stop();
        show(start < 0 ? 0 : start, true);
    }

    function closeLb() {
        if (!dlg.open || dlg.classList.contains('is-closing')) return;
        if (reduce) { dlg.close(); return; }
        dlg.classList.add('is-closing');
        setTimeout(() => dlg.close(), 140);
    }

    dlg.addEventListener('close', () => {
        dlg.classList.remove('is-closing');
        doc.classList.remove('is-locked');
        if (lenis) lenis.start();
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
