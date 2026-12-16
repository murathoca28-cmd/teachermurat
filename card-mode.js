/* card-mode.js - shared "one question at a time" Enlarge mode for teachermurat.com activities.
   Pages load /card-mode.css and /card-mode.js, give a section data-cards="key", and register a
   config for that key (see CardMode.choice.card / typed.card / unscramble.card). */
(function () {
    const cm = { cfg: null, idx: 0, prev: -1, tr: false };
    const CFG = {};

    function flash(el, cls) {
        if (!el) return;
        el.classList.add(cls);
        setTimeout(() => el.classList.remove(cls), 400);
    }
    const ping = () => document.dispatchEvent(new CustomEvent('cardmode-change'));   // sayfalar tamamlanma takibi için dinleyebilir
    const shuffleArr = a => [...a].sort(() => Math.random() - 0.5);
    const stripNum = t => t.replace(/^\d+\.\s*/, '');

    // ---------- overlay ----------
    const OVERLAY = `
    <div id="cardOverlay" class="card-overlay" role="dialog" aria-modal="true" aria-labelledby="coTitle">
        <div class="co-top">
            <div id="coIcon"></div>
            <div class="co-heading">
                <div id="coTitle" class="co-title"></div>
                <div id="coSub" class="co-sub"></div>
            </div>
            <button type="button" id="coClose" class="co-close">✕ Close</button>
        </div>
        <div class="co-progress">
            <span id="coLabel" class="co-label"></span>
            <div id="coDots" class="co-dots"></div>
        </div>
        <div class="co-stage"><div id="coStage" class="co-card"></div></div>
        <div class="co-nav">
            <button type="button" id="coBack" class="co-ghost">← Back</button>
            <button type="button" id="coNext">Next →</button>
        </div>
    </div>`;

    function doneCount() {
        let x = 0;
        for (let i = 0; i < cm.cfg.n; i++) if (cm.cfg.done(i)) x++;
        return x;
    }

    function open(key, section) {
        cm.cfg = CFG[key];
        cm.idx = cm.cfg.intro ? -1 : 0;
        cm.prev = -1;
        cm.tr = false;
        document.getElementById('coTitle').textContent = section.querySelector('h2').textContent;
        const subEl = section.querySelector('.card-title p');
        document.getElementById('coSub').textContent = subEl ? subEl.textContent : '';
        document.getElementById('coIcon').innerHTML = section.querySelector('.card-icon').outerHTML;
        document.getElementById('cardOverlay').classList.add('open');
        document.body.classList.add('cm-open');
        document.body.style.overflow = 'hidden';
        renderCard();
    }

    function close() {
        if (!cm.cfg) return;
        cm.cfg = null;
        document.getElementById('cardOverlay').classList.remove('open');
        document.body.classList.remove('cm-open');
        document.body.style.overflow = '';
        ping();
    }

    function renderDots() {
        const c = cm.cfg, n = c.n;
        document.getElementById('coLabel').textContent =
            cm.idx < 0 ? 'Read the text' : cm.idx < n ? `Question ${cm.idx + 1} of ${n}` : 'All done!';
        let h = c.intro ? `<button type="button" class="co-dot co-pill${cm.idx < 0 ? ' cur' : ''}" data-go="-1">📖 Text</button>` : '';
        for (let i = 0; i < n; i++) {
            h += `<button type="button" class="co-dot${i === cm.idx ? ' cur' : ''}${c.done(i) ? ' ok' : ''}" data-go="${i}" aria-label="Question ${i + 1}">${i + 1}</button>`;
        }
        document.getElementById('coDots').innerHTML = h;
    }

    function renderMsg() {
        const el = document.getElementById('coMsg');
        if (!el || cm.idx < 0 || cm.idx >= cm.cfg.n) return;
        const m = cm.cfg.msg(cm.idx);
        el.textContent = m.text;
        el.className = 'co-msg ' + m.cls;
    }

    // Soru ekrana sığmıyorsa (uzun soru / uzun şıklar / küçük pencere) içeriği taşma bitene kadar küçültür.
    function fitStage() {
        const st = document.getElementById('coStage');
        if (!st) return;
        const kids = [...st.children];
        kids.forEach(k => { k.style.zoom = ''; });
        let z = 1;
        while (st.scrollHeight - st.clientHeight > 2 && z > 0.5) {
            z = Math.round((z - 0.05) * 100) / 100;
            kids.forEach(k => { k.style.zoom = z; });
        }
    }

    function renderCard() {
        const c = cm.cfg, n = c.n, stage = document.getElementById('coStage');
        const back = document.getElementById('coBack'), next = document.getElementById('coNext');
        renderDots();
        back.disabled = cm.idx <= (c.intro ? -1 : 0);
        if (cm.idx < 0) {
            stage.innerHTML = c.intro(cm.tr);
            next.textContent = cm.prev >= 0 ? 'Back to question →' : 'Start questions →';
            fitStage();
            return;
        }
        if (cm.idx >= n) {
            const x = doneCount();
            stage.innerHTML = `
                <div class="co-q">🎉 Well done!</div>
                <div class="co-score">You answered ${x} / ${n} questions correctly.</div>
                ${x < n ? '<div class="co-hint">Click a number above to finish the other questions.</div>' : ''}
                ${c.followUp ? `<button type="button" id="coFollow" class="co-ghost co-follow">${c.followUp.label} →</button>` : ''}`;
            next.textContent = '↻ Play again';
            return;
        }
        next.textContent = cm.idx === n - 1 ? 'Finish ✓' : 'Next →';
        c.render(cm.idx, stage);
        renderMsg();
        if (c.afterRender) c.afterRender(cm.idx);
        fitStage();
    }

    function goNext() {
        const n = cm.cfg.n;
        if (cm.idx < 0) { cm.idx = cm.prev >= 0 ? cm.prev : 0; cm.prev = -1; }
        else if (cm.idx >= n) { cm.cfg.reset(); cm.idx = cm.cfg.intro ? -1 : 0; cm.prev = -1; }
        else cm.idx++;
        renderCard();
    }
    function goBack() {
        if (cm.idx > (cm.cfg.intro ? -1 : 0)) { cm.idx--; cm.prev = -1; renderCard(); }
    }

    function init() {
        if (!document.getElementById('cardOverlay')) document.body.insertAdjacentHTML('beforeend', OVERLAY);
        const ov = document.getElementById('cardOverlay');
        ov.addEventListener('click', e => {
            if (!cm.cfg) return;
            const t = e.target;
            if (t.closest('#coClose')) { close(); return; }
            if (t.closest('#coBack')) { goBack(); return; }
            if (t.closest('#coNext')) { goNext(); return; }
            if (t.closest('#coFollow')) { const f = cm.cfg.followUp; open(f.key, f.section); return; }
            if (t.closest('#coTrBtn')) { cm.tr = !cm.tr; renderCard(); return; }
            const dot = t.closest('[data-go]');
            if (dot) {
                const g = +dot.dataset.go;
                cm.prev = (g < 0 && cm.idx >= 0 && cm.idx < cm.cfg.n) ? cm.idx : -1;
                cm.idx = g;
                renderCard();
                return;
            }
            if (cm.cfg.onClick) cm.cfg.onClick(e);
        });
        ov.addEventListener('input', e => { if (cm.cfg && cm.cfg.onInput) cm.cfg.onInput(e); });
        ov.addEventListener('keydown', e => { if (cm.cfg && cm.cfg.onKey) cm.cfg.onKey(e); });
        window.addEventListener('keydown', e => {
            if (!cm.cfg) return;
            if (e.key === 'Escape') { if (!(window.CardMode.escGuard && window.CardMode.escGuard())) close(); return; }
            if (e.target && e.target.tagName === 'INPUT') return;
            if (e.key === 'ArrowRight' && cm.idx < cm.cfg.n) goNext();
            if (e.key === 'ArrowLeft') goBack();
        }, true);
    }

    // ---------- multiple choice ----------
    // question: { id, q, opts: [...], ans }   (q may start with "1. ")
    const CH = {};
    function chClass(q, o) {
        const s = CH[q.id];
        if (!s) return '';
        if (s.done && o === q.ans) return 'correct';
        if (s.wrong.includes(o)) return 'wrong';
        return '';
    }
    function reshuffle(q) { q.shuffled = q.fixed ? [...q.opts] : shuffleArr(q.opts); }
    function chHTML(q) {
        if (!q.shuffled) reshuffle(q);
        const s = CH[q.id];
        return q.shuffled.map((o, i) =>
            `<button type="button" data-q="${q.id}" data-i="${i}" data-v="${String(o).replace(/"/g, '&quot;')}" class="opt-btn ${chClass(q, o)}"${s && s.done ? ' disabled' : ''}>${o}</button>`
        ).join('');
    }
    // returns true / false / null (already solved)
    function chAnswer(q, i, scope, refresh) {
        if (!q.shuffled) reshuffle(q);
        const s = CH[q.id] || (CH[q.id] = { done: false, wrong: [] });
        if (s.done) return null;
        const o = q.shuffled[i];
        let ok = false;
        if (o === q.ans) { s.done = true; ok = true; }
        else if (!s.wrong.includes(o)) s.wrong.push(o);
        if (refresh) refresh(q);
        ping();
        if (scope === 'card') renderCard();
        const root = scope === 'card' ? document.getElementById('coStage') : document.querySelector('main');
        flash(root.querySelector(`[data-q="${q.id}"][data-i="${i}"]`), ok ? 'pop' : 'shake');
        return ok;
    }
    // opts: { refresh(q), reset(), long: true|false|undefined(auto), quote: bool }
    function choiceCard(list, opts) {
        opts = opts || {};
        return {
            n: list.length,
            done: i => !!(CH[list[i].id] && CH[list[i].id].done),
            msg: i => {
                const s = CH[list[i].id];
                if (s && s.done) return { text: '✓ Great job!', cls: 'ok' };
                if (s && s.wrong.length) return { text: '✕ Try again!', cls: 'bad' };
                return { text: '', cls: '' };
            },
            render: (i, stage) => {
                const q = list[i];
                const long = opts.long !== undefined ? opts.long : q.opts.some(o => o.length > 20);
                const text = stripNum(q.q);
                const plain = text.replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '');
                const xs = plain.length > 105 || /<br/.test(text);
                stage.innerHTML = `
                    <div class="co-q${xs ? ' xs' : (long || plain.length > 70 ? ' sm' : '')}">${opts.quote ? '"' + text + '"' : text}</div>
                    <div class="co-opts${long ? ' long' : ''}${q.opts.length === 2 ? ' two' : ''}">${chHTML(q)}</div>
                    <div id="coMsg" class="co-msg"></div>`;
            },
            onClick: e => {
                const b = e.target.closest('.opt-btn');
                if (!b || b.disabled) return;
                chAnswer(list.find(x => x.id === b.dataset.q), +b.dataset.i, 'card', opts.refresh);
            },
            reset: () => {
                list.forEach(q => { delete CH[q.id]; reshuffle(q); });
                if (opts.reset) opts.reset();
            }
        };
    }

    // ---------- typed answer ----------
    // item: { id, q, ans }
    const TY = {};
    const normAns = s => String(s).toLowerCase().replace(/[.,!?'`’]/g, '').replace(/\s+/g, ' ').trim();
    function tyState(id) { return TY[id] || (TY[id] = { done: false, bad: false, value: '' }); }
    function tyCheck(item, val) {
        const s = tyState(item.id);
        s.value = val;
        if (s.done) return true;
        if ([].concat(item.ans).map(normAns).includes(normAns(val))) { s.done = true; s.bad = false; ping(); return true; }
        s.bad = true;
        return false;
    }
    function tyStyle(input, s) {
        input.value = s.value || '';
        input.classList.toggle('correct', !!s.done);
        input.classList.toggle('wrong', !!s.bad && !s.done);
        input.disabled = !!s.done;
    }
    // opts: { sync(item), reset(), placeholder }
    function typedCard(list, opts) {
        opts = opts || {};
        const sync = it => { if (opts.sync) opts.sync(it); };
        function check() {
            const item = list[cm.idx];
            const inp = document.getElementById('coInput');
            if (!inp) return;
            const ok = tyCheck(item, inp.value);
            tyStyle(inp, tyState(item.id));
            sync(item);
            renderDots();
            renderMsg();
            if (!ok) flash(inp, 'shake');
            else document.getElementById('coNext').focus();
        }
        return {
            n: list.length,
            done: i => !!(TY[list[i].id] && TY[list[i].id].done),
            msg: i => {
                const s = TY[list[i].id];
                if (s && s.done) return { text: '✓ Great job!', cls: 'ok' };
                if (s && s.bad) return { text: '✕ Try again!', cls: 'bad' };
                return { text: '', cls: '' };
            },
            render: (i, stage) => {
                stage.innerHTML = `
                    <div class="co-q">${stripNum(list[i].q)}</div>
                    <div class="co-row">
                        <input type="text" id="coInput" class="co-input" placeholder="${opts.placeholder || 'Type your answer...'}" autocomplete="off">
                        <button type="button" id="coCheck" class="co-check">Check</button>
                    </div>
                    <div id="coMsg" class="co-msg"></div>`;
                const s = TY[list[i].id];
                const inp = document.getElementById('coInput');
                if (s) tyStyle(inp, s);
                if (!s || !s.done) inp.focus();
            },
            onClick: e => { if (e.target.closest('#coCheck')) check(); },
            onInput: e => {
                if (e.target.id !== 'coInput') return;
                const item = list[cm.idx], s = tyState(item.id);
                s.value = e.target.value;
                s.bad = false;
                e.target.classList.remove('wrong');
                sync(item);
                renderMsg();
            },
            onKey: e => {
                if (e.target.id === 'coInput' && e.key === 'Enter') {
                    e.preventDefault();
                    const s = TY[list[cm.idx].id];
                    s && s.done ? goNext() : check();
                }
            },
            reset: () => {
                list.forEach(it => delete TY[it.id]);
                if (opts.reset) opts.reset();
            }
        };
    }

    // ---------- unscramble ----------
    // item: { id, words: [...], ans?: "Full sentence." }  (without ans the words are already in the right order)
    // opts: { inlineDone(id), solveInline(id), reset() }
    const US = {};
    function unscrambleCard(list, opts) {
        opts = opts || {};
        function get(i) {
            const u = list[i];
            let s = US[u.id];
            if (!s) s = US[u.id] = { placed: [], done: false, bad: false, order: shuffleArr(u.words.map((_, k) => k)) };
            if (!s.done && opts.inlineDone && opts.inlineDone(u.id)) { s.done = true; s.placed = u.words.map((_, k) => k); }
            return s;
        }
        return {
            n: list.length,
            done: i => get(i).done,
            msg: i => {
                const s = get(i);
                if (s.done) return { text: '✓ Great job!', cls: 'ok' };
                if (s.bad) return { text: '✕ Try again! Tap a word to remove it.', cls: 'bad' };
                return { text: '', cls: '' };
            },
            render: (i, stage) => {
                const u = list[i], s = get(i);
                const zoneChips = s.placed.map(k =>
                    `<button type="button" class="item-chip co-chip ${s.done ? 'correct' : 'active-select'}" data-z="${k}"${s.done ? ' disabled' : ''}>${u.words[k]}</button>`).join('');
                const pool = s.order.filter(k => !s.placed.includes(k)).map(k =>
                    `<button type="button" class="item-chip co-chip" data-p="${k}">${u.words[k]}</button>`).join('');
                stage.innerHTML = `
                    <div class="co-q">Put the words in the correct order.</div>
                    <div class="co-zone${s.done ? ' ok' : (s.bad ? ' bad' : '')}" id="coZone">${zoneChips}</div>
                    <div class="co-pool">${pool}</div>
                    <div id="coMsg" class="co-msg"></div>`;
            },
            onClick: e => {
                const u = list[cm.idx], s = get(cm.idx);
                if (s.done) return;
                const p = e.target.closest('[data-p]'), z = e.target.closest('[data-z]');
                if (p) {
                    s.placed.push(+p.dataset.p);
                    s.bad = false;
                    if (s.placed.length === u.words.length) {
                        if ([u.ans || u.words.join(' '), ...(u.alt || [])].some(x => normAns(s.placed.map(k => u.words[k]).join(' ')) === normAns(x))) {
                            s.done = true;
                            if (opts.solveInline) opts.solveInline(u.id);
                            ping();
                        } else s.bad = true;
                    }
                    renderCard();
                    if (s.bad) flash(document.getElementById('coZone'), 'shake');
                } else if (z) {
                    s.placed = s.placed.filter(k => k !== +z.dataset.z);
                    s.bad = false;
                    renderCard();
                }
            },
            reset: () => {
                Object.keys(US).forEach(k => delete US[k]);
                if (opts.reset) opts.reset();
            }
        };
    }


    // ---------- page adapters: sayfası kendi bölümünü çizen (özel) etkinlikler için ----------
    // Sayfa kendi HTML ve sınıf adlarını verir; durum ortak (CH / TY / US) kalır, kart ve sayfa aynı cevapları gösterir.
    const nl2br = t => String(t).replace(/\n/g, '<br>');
    function canonOrder(chips, ans) {
        const idx = chips.map((_, i) => i);
        let rest = normAns(ans);
        const used = new Set(), order = [];
        while (rest) {
            const k = chips.findIndex((c, i) => !used.has(i) && (rest === normAns(c) || rest.startsWith(normAns(c) + ' ')));
            if (k < 0) return idx;
            used.add(k); order.push(k); rest = rest.slice(normAns(chips[k]).length).trim();
        }
        return used.size === chips.length ? order : idx;
    }
    function introFor(o) {   // okuma metni + Türkçe karşılığı (story / tr elementleri)
        if (!o.story) return null;
        const story = o.story, trEl = o.tr || null;
        return tr => `<div class="${tr && trEl ? 'co-two' : ''}"><div class="co-text">${story.innerHTML}</div>${tr && trEl ? `<div class="co-text tr">${trEl.innerHTML}</div>` : ''}</div>`
            + (trEl ? `<button type="button" id="coTrBtn" class="co-ghost co-tr">${tr ? '🇹🇷 Hide Türkçe' : '🇹🇷 Türkçesi'}</button>` : '');
    }
    // o: { key, id, section, container, items:[{q, opts, ans, fixed?}], wrap, grid, qHTML(html, n), story?, tr?, onComplete(), onReset?() }
    function pageChoice(o) {
        const box = document.getElementById(o.container);
        const qs = o.items.map((it, n) => ({ id: o.id + n, q: nl2br(it.q), opts: it.opts, ans: it.ans, fixed: !!it.fixed }));
        let fired = false;
        const check = () => { if (!fired && qs.every(q => CH[q.id] && CH[q.id].done)) { fired = true; if (o.onComplete) o.onComplete(); } };
        const refresh = q => { const el = document.getElementById('opts_' + q.id); if (el) el.innerHTML = chHTML(q); check(); };
        const draw = () => {
            box.innerHTML = qs.map((q, n) => `<div class="${o.wrap}">${o.qHTML(q.q, n)}<div class="${o.grid}" id="opts_${q.id}">${chHTML(q)}</div></div>`).join('');
        };
        draw();
        box.onclick = e => {
            const b = e.target.closest('.opt-btn');
            if (b && !b.disabled) chAnswer(qs.find(x => x.id === b.dataset.q), +b.dataset.i, 'page', refresh);
        };
        const cfg = choiceCard(qs, { refresh, reset: () => { fired = false; draw(); if (o.onReset) o.onReset(); } });
        const intro = introFor(o); if (intro) cfg.intro = intro;
        o.section.dataset.cards = o.key; CFG[o.key] = cfg;
        return qs;
    }
    // o: { key, id, section, items:[{q: "metin ___ metin" ya da before/after, ans:[...]}], paint(i, st), onComplete() }
    // Sayfa kendi "Check" düğmesinde page.check(i, value) çağırır; kart ve sayfa aynı durumu paylaşır.
    function pageFill(o) {
        const its = o.items.map((it, i) => ({ id: o.id + i, s: it.q, q: it.q.replace('___', '_____'), ans: it.ans }));
        let fired = false;
        const done = () => its.every(it => TY[it.id] && TY[it.id].done);
        const sync = it => { o.paint(its.indexOf(it), tyState(it.id)); if (!fired && done()) { fired = true; if (o.onComplete) o.onComplete(); } };
        const cfg = typedCard(its, { sync, reset: () => { fired = false; its.forEach(it => { delete TY[it.id]; sync(it); }); } });
        o.section.dataset.cards = o.key; CFG[o.key] = cfg;
        return { its, sync, check: (i, val) => { const ok = tyCheck(its[i], val); sync(its[i]); return ok; }, state: i => tyState(its[i].id), paintAll: () => its.forEach(sync) };
    }
    // o: { key, id, section, items:[{chips, answers:[...], full}], isSolved(i), solve(i, order), reset() }
    function pageOrder(o) {
        const its = o.items.map((u, i) => {
            const ord = canonOrder(u.chips, u.answers[0]);
            return { id: o.id + i, words: ord.map(k => u.chips[k]), ans: u.full || u.answers[0], alt: u.answers, order: ord };
        });
        const at = id => its.findIndex(x => x.id === id);
        const cfg = unscrambleCard(its, { inlineDone: id => o.isSolved(at(id)), solveInline: id => o.solve(at(id), its[at(id)].order), reset: o.reset });
        o.section.dataset.cards = o.key; CFG[o.key] = cfg;
        return its;
    }


    // Okuma / dinleme sayfaları: sayfadaki <section> içindeki .question-card'ları (data-type="mc" | "sa") kart moduna çevirir.
    // Kartta verilen doğru cevap sayfadaki radio / kutuya da yazılır, böylece sayfanın "Check Answers" düğmesi aynen çalışır.
    function pageForm(o) {
        const els = [...o.section.querySelectorAll('.question-card')];
        if (!els.length) return null;
        const mc = els[0].dataset.type === 'mc';
        const q = el => el.querySelector('.question-text').textContent.trim();
        let cfg;
        if (mc) {
            const items = els.map((el, i) => {
                const labels = [...el.querySelectorAll('label')];
                const opts = labels.map(l => l.textContent.trim().replace(/^[a-d]\)\s*/, ''));
                const k = labels.findIndex(l => l.querySelector('input').value === el.dataset.answer);
                return { id: o.key + '_' + i, q: q(el), opts, ans: opts[k], labels, k };
            });
            const paint = (it, on) => it.labels.forEach((l, j) => {
                const r = l.querySelector('input');
                r.checked = on && j === it.k;
                l.classList.toggle('is-selected', r.checked);
            });
            const refresh = x => { const it = items.find(y => y.id === x.id); if (CH[x.id] && CH[x.id].done) paint(it, true); };
            cfg = choiceCard(items, { refresh, reset: () => items.forEach(it => paint(it, false)) });
        } else {
            const items = els.map((el, i) => ({
                id: o.key + '_' + i, q: q(el), ans: JSON.parse(el.dataset.answers), inp: el.querySelector('input[type="text"]')
            }));
            cfg = typedCard(items, {
                sync: it => { it.inp.value = tyState(it.id).value || ''; },
                reset: () => items.forEach(it => { it.inp.value = ''; })
            });
        }
        o.section.dataset.cards = o.key; CFG[o.key] = cfg;
        return cfg;
    }
    // Sayfadaki soru içeren her bölümü kart moduna bağlar (Enlarge düğmesi data-cards görünce CardMode.open çağırır).
    function autoForms(root) {
        const made = [];
        [...(root || document).querySelectorAll('.activity-card')].forEach((sec, i) => {
            if (sec.querySelector('.question-card')) made.push({ key: 'form' + i, section: sec, cfg: pageForm({ key: 'form' + i, section: sec }) });
        });
        // Bölüm bitince "sonraki bölüme geç" düğmesi (Part 1 -> Part 2)
        made.forEach((m, i) => {
            const nx = made[i + 1];
            if (nx) m.cfg.followUp = { key: nx.key, section: nx.section, label: 'Next: ' + nx.section.querySelector('h2').textContent };
        });
    }

    window.CardMode = {
        init, open, close, register: (key, cfg) => { CFG[key] = cfg; },
        state: cm, flash, render: renderCard,
        choice: { state: CH, html: chHTML, answer: chAnswer, reshuffle, card: choiceCard },
        typed: { state: TY, get: tyState, check: tyCheck, style: tyStyle, card: typedCard },
        unscramble: { card: unscrambleCard },
        page: { choice: pageChoice, fill: pageFill, order: pageOrder, canon: canonOrder, form: pageForm, autoForms }
    };
})();
