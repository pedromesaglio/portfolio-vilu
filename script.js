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

    /* ---------- Proyectos: el color de la tarjeta baja en curva y despliega la sección ---------- */

    const drawer = $('[data-drawer]');
    const panels = $$('.panel', drawer);
    const grid = $('.cards');
    const section = grid.closest('section');
    let current = null;   // proyecto elegido
    let shown = null;     // proyecto que se está viendo (puede estar cerrándose)
    let flow = 0;         // cuánto bajó el color: 0 en la tarjeta, 1 en la sección
    let tweens = [];

    const SVG = 'http://www.w3.org/2000/svg';
    const pour = document.createElementNS(SVG, 'svg');
    pour.setAttribute('class', 'pour');
    pour.setAttribute('aria-hidden', 'true');
    const ghost = document.createElementNS(SVG, 'path');  // el color anterior, mientras se va
    const stream = document.createElementNS(SVG, 'path');
    pour.append(ghost, stream);
    section.append(pour);

    const cardFor = (panel) => $(`.card[href="#${panel.id}"]`);
    const colorOf = (panel) => getComputedStyle(panel).backgroundColor;
    const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

    function tween(ms, step, done) {
        let start = null;
        const t = { id: 0 };
        const frame = (now) => {
            if (start === null) start = now;
            const p = clamp((now - start) / ms, 0, 1);
            step(easeInOut(p));
            if (p < 1) t.id = requestAnimationFrame(frame);
            else if (done) done();
        };
        t.id = requestAnimationFrame(frame);
        tweens.push(t);
    }

    function stop() {
        tweens.forEach((t) => cancelAnimationFrame(t.id));
        tweens = [];
    }

    // Trazo: el color cae desde la tarjeta y, apenas debajo de la grilla, se abre a todo el ancho.
    // Curva cóncava en la unión con la tarjeta y esquinas redondeadas en las dos puntas.
    // Se mide con offset* para que no lo afecten las animaciones de entrada ni el hover.
    function shape(panel, p) {
        const li = cardFor(panel).closest('li');
        const radius = parseFloat(getComputedStyle(cardFor(panel)).borderTopLeftRadius) || 0;
        const small = doc.clientWidth < 720;
        const width = section.clientWidth;
        const left = li.offsetLeft;
        const right = left + li.offsetWidth;
        const top = li.offsetTop + li.offsetHeight - radius - 12;
        const neck = grid.offsetTop + grid.offsetHeight;
        const shoulder = neck + (small ? 14 : 22);   // donde empieza la banda de color
        const fillet = small ? 14 : 22;              // curva contra la tarjeta
        const corner = small ? 28 : 56;              // curva en las puntas
        const end = neck + (section.offsetHeight + 1 - neck) * clamp(p / 0.55, 0, 1);
        const spread = easeInOut(clamp((p - 0.25) / 0.75, 0, 1));
        const lx = left * (1 - spread);
        const rx = right + (width - right) * spread;
        const room = end - shoulder;

        // Mientras cae es una gota con la punta redondeada
        const round = radius * (1 - clamp(p / 0.55, 0, 1));
        if (room <= 0 || spread === 0) {
            const tip = Math.min(round, Math.max(0, end - top));
            return `M ${left} ${top} H ${right} V ${end - tip} Q ${right} ${end} ${right - tip} ${end} H ${left + tip} Q ${left} ${end} ${left} ${end - tip} Z`;
        }
        const fr = Math.min(fillet, (rx - right) / 2, room);   // con poco margen, mitad curva para cada lado
        const fl = Math.min(fillet, (left - lx) / 2, room);
        const cr = Math.min(corner, rx - right - fr, room);
        const cl = Math.min(corner, left - lx - fl, room);
        const br = Math.min(round, room - cr, (rx - lx) / 2);
        const bl = Math.min(round, room - cl, (rx - lx) / 2);
        return `M ${left} ${top} H ${right} V ${shoulder - fr} Q ${right} ${shoulder} ${right + fr} ${shoulder} `
            + `H ${rx - cr} Q ${rx} ${shoulder} ${rx} ${shoulder + cr} V ${end - br} Q ${rx} ${end} ${rx - br} ${end} `
            + `H ${lx + bl} Q ${lx} ${end} ${lx} ${end - bl} V ${shoulder + cl} `
            + `Q ${lx} ${shoulder} ${lx + cl} ${shoulder} H ${left - fl} Q ${left} ${shoulder} ${left} ${shoulder - fl} Z`;
    }

    function draw(panel, p) {
        flow = p;
        stream.setAttribute('d', shape(panel, p));
        stream.style.fill = colorOf(panel);
    }

    function scrollPage(y) {
        if (lenis) { lenis.resize(); lenis.scrollTo(y, { duration: 1.2, easing: (x) => 1 - Math.pow(1 - x, 4) }); }
        else window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
    }

    // Deja a la vista el pie de las tarjetas y toda la curva
    function scrollToDrawer() {
        const top = drawer.getBoundingClientRect().top + window.scrollY;
        const gap = section.offsetHeight - (grid.offsetTop + grid.offsetHeight);
        scrollPage(top - Math.min(window.innerHeight * 0.32, gap + (doc.clientWidth < 720 ? 60 : 110)));
    }

    function mark(panel, open) {
        cardFor(panel).closest('li').classList.toggle('is-open', open);
        cardFor(panel).setAttribute('aria-expanded', String(open));
    }

    function reset(panel) {
        panel.classList.remove('is-open', 'is-ready');
        panel.style.clipPath = '';
        $$('.line, [data-reveal]', panel).forEach((el) => el.classList.remove('is-in'));
    }

    const showContent = (panel) => {
        panel.classList.add('is-ready');
        $$('.line, [data-reveal]', panel).forEach((el) => el.classList.add('is-in'));
        update();
    };

    function settle() {
        drawer.style.height = '';
        drawer.style.background = shown ? colorOf(shown) : '';
        if (shown) shown.style.clipPath = '';
        if (lenis) lenis.resize();
        update();
    }

    // La sección baja debajo de la curva; si había otra, el color nuevo la va cubriendo
    function unfold(panel) {
        const from = drawer.offsetHeight;
        if (shown && shown !== panel) {
            drawer.style.background = colorOf(shown);
            reset(shown);
        }
        shown = panel;
        drawer.style.height = `${from}px`;
        panel.classList.add('is-open');
        drawer.classList.add('is-open');
        const to = panel.offsetHeight;
        let ready = false;
        tween(reduce ? 1 : 700, (p) => {
            drawer.style.height = `${from + (to - from) * p}px`;
            if (from) panel.style.clipPath = `inset(0 0 ${(to * (1 - p)).toFixed(1)}px 0)`;
            if (!ready && (p > 0.25 || reduce)) { ready = true; showContent(panel); }
        }, settle);
    }

    function openPanel(panel) {
        stop();
        const previous = current || shown;
        if (previous && previous !== panel) {
            mark(previous, false);
            ghost.setAttribute('d', stream.getAttribute('d') || '');
            ghost.style.fill = colorOf(previous);
            if (!reduce) ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, fill: 'forwards' });
            else ghost.removeAttribute('d');
        }
        const start = previous === panel ? flow : 0;
        current = panel;
        mark(panel, true);
        history.replaceState(null, '', `#${panel.id}`);
        draw(panel, reduce ? 1 : start);
        scrollToDrawer();

        if (reduce) { unfold(panel); return; }
        tween(620, (p) => draw(panel, start + (1 - start) * p), () => unfold(panel));
    }

    function closePanel() {
        const panel = current;
        if (!panel) return;
        const card = cardFor(panel);
        const li = card.closest('li');
        stop();
        current = null;
        mark(panel, false);
        history.replaceState(null, '', '#trabajo');

        const done = () => {
            if (shown) reset(shown);
            shown = null;
            flow = 0;
            stream.removeAttribute('d');
            ghost.removeAttribute('d');
            drawer.classList.remove('is-open');
            settle();
        };
        const r = li.getBoundingClientRect();
        scrollPage(Math.max(0, window.scrollY + r.top - Math.max(72, (window.innerHeight - r.height) / 2)));
        card.focus({ preventScroll: true });
        if (reduce) { done(); return; }

        const from = drawer.offsetHeight;
        const reached = flow;
        const retract = () => tween(360, (p) => draw(panel, reached * (1 - p)), done);
        if (!from) { retract(); return; }
        drawer.style.height = `${from}px`;
        tween(480, (p) => { drawer.style.height = `${from * (1 - p)}px`; }, retract);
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
    // Si cambia el tamaño de las tarjetas, la curva se vuelve a calzar
    if ('ResizeObserver' in window) {
        const refit = new ResizeObserver(() => { if (current && flow === 1) draw(current, 1); });
        refit.observe(section);
        refit.observe(grid);
    }

    const linked = panels.find((p) => p.id === location.hash.slice(1));
    if (linked) window.addEventListener('load', () => openPanel(linked), { once: true });

    /* ---------- Celular con el Instagram: perfil, grilla y publicaciones en un solo recorrido ---------- */

    $$('[data-phone]').forEach((phone) => {
        const scroller = $('.ig-scroll', phone);
        const feed = $('.ig-feed', phone);
        const back = $('.ig-back', phone);
        const title = $('.ig-title', phone);
        const cells = $$('.ig-cell', phone);
        const avatar = $('.ig-avatar', phone);
        const user = phone.dataset.user;
        const go = (top) => scroller.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });

        cells.forEach((cell) => {
            const li = document.createElement('li');
            const who = document.createElement('p');
            const face = new Image();
            face.src = avatar.getAttribute('src');
            face.alt = '';
            who.className = 'ig-who';
            who.append(face, user);
            const img = $('img', cell).cloneNode();
            if (cell.dataset.reel) {
                // los reels no se reproducen acá: la portada lleva al original
                const link = document.createElement('a');
                const tag = document.createElement('span');
                link.className = 'ig-reel';
                link.href = cell.dataset.reel;
                link.target = '_blank';
                link.rel = 'noopener';
                link.draggable = false;
                tag.textContent = 'Ver el reel en Instagram';
                link.append(img, tag);
                li.append(who, link);
            } else {
                li.append(who, img);
            }
            feed.append(li);
            cell.addEventListener('click', () => go(li.offsetTop));
        });

        // Al llegar a las publicaciones aparece la flecha para volver al perfil
        scroller.addEventListener('scroll', () => {
            const inFeed = scroller.scrollTop > feed.offsetTop - 80;
            back.hidden = !inFeed;
            title.textContent = inFeed ? 'Publicaciones' : user;
        }, { passive: true });
        back.addEventListener('click', () => { go(0); scroller.focus({ preventScroll: true }); });

        // Con mouse también se puede arrastrar, como con el dedo
        let drag = null;
        let moved = false;
        scroller.addEventListener('pointerdown', (e) => {
            moved = false;
            if (e.pointerType === 'mouse' && e.button === 0) drag = { y: e.clientY, top: scroller.scrollTop };
        });
        window.addEventListener('pointermove', (e) => {
            if (!drag) return;
            const dy = e.clientY - drag.y;
            if (Math.abs(dy) > 5) { moved = true; scroller.classList.add('is-dragging'); }
            if (moved) scroller.scrollTop = drag.top - dy;
        });
        window.addEventListener('pointerup', () => { drag = null; scroller.classList.remove('is-dragging'); });
        scroller.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
        scroller.addEventListener('dragstart', (e) => e.preventDefault());
    });

    /* ---------- Videos del collage: se reproducen solo mientras se ven ---------- */

    $$('video[data-autoplay]').forEach((video) => {
        if (reduce) { video.controls = true; return; }
        new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) video.play().catch(() => { video.controls = true; });
            else video.pause();
        }, { threshold: 0.25 }).observe(video);
    });

    /* ---------- Revista: páginas que se dan vuelta ---------- */

    $$('[data-magazine]').forEach((mag) => {
        const stage = $('.mag-stage', mag);
        const book = $('.mag-book', mag);
        const where = $('.mag-where', mag);
        const range = $('.mag-range', mag);
        const full = $('.mag-full', mag);
        const total = Number(mag.dataset.pages);
        const narrow = window.matchMedia('(max-width: 700px)');
        // "página donde empieza:nombre", separadas por |
        const sections = mag.dataset.sections.split('|').map((s) => { const [from, name] = s.split(':'); return [Number(from), name]; });
        const nameOf = (page) => sections.filter(([from]) => from <= page).pop()[1];
        let single = narrow.matches;
        let leaves = [];
        let at = 0;

        const face = (page, side) => {
            const el = document.createElement('div');
            el.className = 'mag-face mag-face--' + side;
            if (page >= 1 && page <= total) {
                const img = new Image();
                img.dataset.src = mag.dataset.src + String(page).padStart(2, '0') + '.webp';
                img.alt = 'Página ' + page + ': ' + nameOf(page);
                img.decoding = 'async';
                el.append(img);
            }
            return el;
        };

        const settle = (leaf, i) => { leaf.style.zIndex = i < at ? i + 1 : leaves.length - i; };

        const show = (k, animate = true) => {
            const from = at;
            at = clamp(k, 0, leaves.length - 1);
            leaves.forEach((leaf, i) => {
                // solo se descargan las páginas cercanas a la abierta
                if (Math.abs(i - at) <= 2) $$('img[data-src]', leaf).forEach((img) => { img.src = img.dataset.src; img.removeAttribute('data-src'); });
                leaf.classList.toggle('is-turned', i < at);
                leaf.classList.toggle('is-top', i === at || i === at - 1);
                clearTimeout(leaf.settleTimer);
                const moving = animate && !reduce && i >= Math.min(from, at) && i < Math.max(from, at);
                if (moving) {
                    leaf.style.zIndex = leaves.length + (at > from ? i : leaves.length - i);
                    leaf.settleTimer = setTimeout(() => settle(leaf, i), 800);
                } else settle(leaf, i);
            });
            book.classList.toggle('at-cover', !single && at === 0);
            range.value = at;
            const first = single ? at + 1 : Math.max(1, at * 2);
            const pages = single || at === 0 ? String(first) : first + '–' + (first + 1);
            const names = [...new Set(pages.split('–').map((p) => nameOf(Number(p))))];
            where.textContent = names.join(' y ') + ' · ' + pages + ' / ' + total;
        };

        const build = () => {
            const page = leaves.length ? (single ? at + 1 : Math.max(1, at * 2)) : 1;
            single = narrow.matches;
            mag.classList.toggle('is-single', single);
            const count = single ? total : Math.ceil(total / 2);
            leaves = Array.from({ length: count }, (_, i) => {
                const leaf = document.createElement('div');
                leaf.className = 'mag-leaf';
                leaf.append(face(single ? i + 1 : i * 2 + 1, 'front'), face(single ? 0 : i * 2 + 2, 'back'));
                return leaf;
            });
            book.replaceChildren(...leaves);
            range.max = count - 1;
            at = single ? page - 1 : Math.floor(page / 2);
            show(at, false);
        };
        build();
        narrow.addEventListener('change', build);

        $$('[data-mag]', mag).forEach((b) => b.addEventListener('click', () => show(at + Number(b.dataset.mag))));
        range.addEventListener('input', () => show(Number(range.value), false));
        stage.addEventListener('keydown', (e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            show(at + (e.key === 'ArrowRight' ? 1 : -1));
        });
        // tocar la página de la derecha avanza, la de la izquierda vuelve; también se puede deslizar
        let startX = null;
        stage.addEventListener('pointerdown', (e) => { if (e.button === 0) startX = e.clientX; });
        stage.addEventListener('pointercancel', () => { startX = null; });
        stage.addEventListener('pointerup', (e) => {
            if (startX === null) return;
            const dx = e.clientX - startX;
            startX = null;
            if (Math.abs(dx) > 40) return show(at + (dx < 0 ? 1 : -1));
            const box = stage.getBoundingClientRect();
            show(at + (at === 0 || e.clientX > box.left + box.width / 2 ? 1 : -1));
        });

        if (!mag.requestFullscreen) full.hidden = true;
        full.addEventListener('click', () => {
            if (document.fullscreenElement) document.exitFullscreen();
            else mag.requestFullscreen();
        });
        document.addEventListener('fullscreenchange', () => {
            full.textContent = document.fullscreenElement === mag ? 'salir de pantalla completa' : 'pantalla completa';
        });
    });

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
