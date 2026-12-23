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
        if (target.matches('dialog.view')) { openView(target, true); return; }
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

    // Lo que está dentro de un proyecto entra cuando se abre su vista, no al scrollear
    const reveals = $$('[data-reveal], .sheet .line, .foot-mark').filter((el) => !el.closest('.view'));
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
        const map = { trabajo: 'trabajo', 'sobre-mi': 'sobre-mi', contacto: 'contacto' };
        const spy = new IntersectionObserver((entries) => {
            entries.forEach((e) => {
                if (!e.isIntersecting) return;
                links.forEach((a) => a.setAttribute('aria-current', String(a.hash === `#${map[e.target.id]}`)));
            });
        }, { rootMargin: '-45% 0px -50% 0px' });
        Object.keys(map).forEach((id) => spy.observe(document.getElementById(id)));
    }

    /* ---------- Vistas de proyecto: el color de la tarjeta crece hasta llenar la pantalla ---------- */

    const views = $$('dialog.view');
    let current = null;
    let viewAnim = null;
    let readyTimer = 0;

    const cardFor = (view) => $(`.card[href="#${view.id}"]`);
    const onScreen = (r) => r.bottom > 0 && r.top < window.innerHeight;
    const fullClip = 'inset(0px 0px 0px 0px round 0px)';

    // Recorte que deja visible solo el rectángulo de la tarjeta (o un punto central si no está a la vista)
    function clipFor(view) {
        const w = view.clientWidth || doc.clientWidth;
        const hgt = window.innerHeight;
        const r = cardFor(view)?.getBoundingClientRect();
        if (!r || !onScreen(r)) return `inset(${hgt * 0.46}px ${w * 0.46}px ${hgt * 0.46}px ${w * 0.46}px round 32px)`;
        return `inset(${r.top}px ${Math.max(0, w - r.right)}px ${hgt - r.bottom}px ${r.left}px round 32px)`;
    }

    // Deja la tarjeta a la vista detrás de la vista abierta, para poder volver a ella
    function revealCard(view) {
        const card = cardFor(view);
        if (!card) return;
        const r = card.getBoundingClientRect();
        if (r.top >= 0 && r.bottom <= window.innerHeight) return;
        const y = Math.max(0, window.scrollY + r.top - (window.innerHeight - r.height) / 2);
        if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
        else window.scrollTo({ top: y, behavior: 'instant' });
    }

    const showContent = (view) => {
        view.classList.add('is-ready');
        $$('.line, [data-reveal]', view).forEach((el) => el.classList.add('is-in'));
        update();
    };

    function finishClose(view) {
        clearTimeout(readyTimer);
        if (viewAnim) { viewAnim.onfinish = null; viewAnim.cancel(); viewAnim = null; }
        current = null;
        view.classList.remove('is-ready', 'is-closing');
        $$('.line, [data-reveal]', view).forEach((el) => el.classList.remove('is-in'));
        if (view.open) view.close();
        doc.classList.remove('is-locked');
        if (lenis) lenis.start();
        cardFor(view)?.focus({ preventScroll: true });
    }

    function openView(view, push) {
        if (current === view && !view.classList.contains('is-closing')) return;
        if (current) finishClose(current);
        if (push) {
            history.scrollRestoration = 'manual';
            history.pushState({ view: view.id }, '', `#${view.id}`);
        }
        current = view;
        doc.classList.add('is-locked');
        if (lenis) lenis.stop();
        view.showModal();
        view.scrollTop = 0;
        view.focus({ preventScroll: true });

        const timing = { duration: reduce ? 200 : 680, easing: reduce ? 'ease' : 'cubic-bezier(0.7, 0, 0.2, 1)' };
        const frames = reduce
            ? [{ opacity: 0 }, { opacity: 1 }]
            : [{ clipPath: clipFor(view), opacity: 0 }, { opacity: 1, offset: 0.16 }, { clipPath: fullClip, opacity: 1 }];
        viewAnim = view.animate(frames, timing);
        viewAnim.onfinish = () => { viewAnim = null; revealCard(view); };
        readyTimer = setTimeout(() => showContent(view), reduce ? 0 : 420);
    }

    function closeView() {
        const view = current;
        if (!view || view.classList.contains('is-closing')) return;
        clearTimeout(readyTimer);
        view.classList.add('is-closing');
        // Si todavía se estaba abriendo, se devuelve desde donde está
        if (viewAnim) {
            viewAnim.reverse();
            viewAnim.onfinish = () => finishClose(view);
            return;
        }
        revealCard(view);
        const frames = reduce
            ? [{ opacity: 1 }, { opacity: 0 }]
            : [{ clipPath: fullClip, opacity: 1 }, { opacity: 1, offset: 0.78 }, { clipPath: clipFor(view), opacity: 0 }];
        viewAnim = view.animate(frames, {
            duration: reduce ? 150 : 520,
            easing: reduce ? 'ease' : 'cubic-bezier(0.7, 0, 0.2, 1)',
            fill: 'forwards'
        });
        viewAnim.onfinish = () => finishClose(view);
    }

    // Volver pasa por el historial, así el botón "atrás" del celular también cierra el proyecto
    function requestClose() {
        if (!current) return;
        if (history.state?.view === current.id) { history.back(); return; }
        history.replaceState(null, '', '#trabajo');
        closeView();
    }

    const viewFromHash = () => views.find((v) => v.id === location.hash.slice(1));

    window.addEventListener('popstate', () => {
        const view = viewFromHash();
        if (view) openView(view, false);
        else closeView();
    });

    views.forEach((view) => {
        $('[data-view-close]', view).addEventListener('click', requestClose);
        view.addEventListener('cancel', (e) => { e.preventDefault(); requestClose(); });
        view.addEventListener('close', () => { if (current === view && !view.open) finishClose(view); });
        view.addEventListener('scroll', onScroll, { passive: true });
        // Las imágenes se piden al acercarse a la tarjeta, para que ya estén al abrir
        const warm = () => $$('.split-art img', view).forEach((img) => { img.loading = 'eager'; });
        cardFor(view)?.addEventListener('pointerenter', warm, { once: true });
        cardFor(view)?.addEventListener('pointerdown', warm, { once: true });
    });

    const linked = viewFromHash();
    if (linked) {
        history.replaceState(null, '', '#trabajo');
        openView(linked, true);
    }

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
        // Si el visor se abrió desde un proyecto, la página de fondo sigue quieta
        if (!current) {
            doc.classList.remove('is-locked');
            if (lenis) lenis.start();
        }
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
