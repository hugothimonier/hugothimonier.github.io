(function () {
    'use strict';

    var THEME_KEY = 'ht-theme';

    /* ----------------------------------------------------------------------
       Theme toggle (respects saved preference, falls back to system scheme)
       ---------------------------------------------------------------------- */
    function initTheme() {
        var btn = document.getElementById('themeToggle');
        if (!btn) return;

        function getPreferredTheme() {
            var stored = null;
            try {
                stored = window.localStorage.getItem(THEME_KEY);
            } catch (_) {}
            if (stored === 'light' || stored === 'dark') return stored;
            if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
                return 'dark';
            }
            return 'light';
        }

        function applyTheme(theme) {
            document.documentElement.setAttribute('data-theme', theme);
            btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
            btn.setAttribute('title', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
            btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
        }

        applyTheme(getPreferredTheme());

        btn.addEventListener('click', function () {
            var current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
            var next = current === 'dark' ? 'light' : 'dark';
            applyTheme(next);
            try {
                window.localStorage.setItem(THEME_KEY, next);
            } catch (_) {}
        });
    }

    /* ----------------------------------------------------------------------
       Expandable publication panels (Abstract & BibTeX)
       ---------------------------------------------------------------------- */
    function initDisclosurePanels() {
        var toggles = document.querySelectorAll('[data-panel-target]');
        toggles.forEach(function (btn) {
            btn.addEventListener('click', function () {
                var targetId = btn.getAttribute('data-panel-target');
                var panel = document.getElementById(targetId);
                if (!panel) return;

                var isOpen = !panel.hidden;
                panel.hidden = isOpen;
                btn.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
            });
        });
    }

    /* ----------------------------------------------------------------------
       One-click BibTeX copy + click-to-select fallback
       ---------------------------------------------------------------------- */
    function initBibtexCopy() {
        var copyButtons = document.querySelectorAll('.copy-bibtex-btn');
        copyButtons.forEach(function (btn) {
            btn.addEventListener('click', function () {
                var panel = btn.closest('.pub-panel');
                if (!panel) return;
                var pre = panel.querySelector('.bibtex-pre');
                if (!pre) return;
                var text = pre.textContent.trim();

                function markCopied() {
                    var label = btn.querySelector('.copy-label');
                    btn.classList.add('is-copied');
                    if (label) label.textContent = 'Copied';
                    window.setTimeout(function () {
                        btn.classList.remove('is-copied');
                        if (label) label.textContent = 'Copy';
                    }, 1800);
                }

                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(text).then(markCopied, function () {
                        fallbackCopy(pre, markCopied);
                    });
                } else {
                    fallbackCopy(pre, markCopied);
                }
            });
        });

        // Clicking the BibTeX code block selects all text for manual copy
        var preBlocks = document.querySelectorAll('.bibtex-pre');
        preBlocks.forEach(function (pre) {
            pre.addEventListener('click', function () {
                var range = document.createRange();
                range.selectNodeContents(pre);
                var sel = window.getSelection();
                if (sel) {
                    sel.removeAllRanges();
                    sel.addRange(range);
                }
            });
        });
    }

    function fallbackCopy(element, onSuccess) {
        var range = document.createRange();
        range.selectNodeContents(element);
        var sel = window.getSelection();
        if (sel) {
            sel.removeAllRanges();
            sel.addRange(range);
        }
        try {
            document.execCommand('copy');
            onSuccess();
        } catch (_) {}
    }

    /* ----------------------------------------------------------------------
       News timeline collapse / expand for older updates
       ---------------------------------------------------------------------- */
    function initNewsToggle() {
        var btn = document.getElementById('newsToggleBtn');
        if (!btn) return;
        var olderItems = document.querySelectorAll('.news-item[data-news-older="true"]');
        var label = btn.querySelector('.news-toggle-label');
        var count = olderItems.length;

        btn.addEventListener('click', function () {
            var expanded = btn.getAttribute('aria-expanded') === 'true';
            var nextExpanded = !expanded;
            olderItems.forEach(function (item) {
                item.classList.toggle('is-hidden', !nextExpanded);
            });
            btn.setAttribute('aria-expanded', nextExpanded ? 'true' : 'false');
            if (label) {
                label.textContent = nextExpanded
                    ? 'Show fewer updates'
                    : 'Show ' + count + ' earlier updates (2020\u20132024)';
            }
        });
    }

    /* ----------------------------------------------------------------------
       Research topic filtering
       ---------------------------------------------------------------------- */
    function initResearchFilters() {
        var filterButtons = document.querySelectorAll('.filter-pill');
        var cards = document.querySelectorAll('.pub-card');
        if (!filterButtons.length || !cards.length) return;

        filterButtons.forEach(function (btn) {
            btn.addEventListener('click', function () {
                var topic = btn.getAttribute('data-filter');
                filterButtons.forEach(function (b) {
                    var active = b === btn;
                    b.classList.toggle('is-active', active);
                    b.setAttribute('aria-pressed', active ? 'true' : 'false');
                });
                cards.forEach(function (card) {
                    var tags = (card.getAttribute('data-topics') || '').split(/\s+/);
                    var visible = topic === 'all' || tags.indexOf(topic) !== -1;
                    card.classList.toggle('is-hidden', !visible);
                });
            });
        });
    }

    /* ----------------------------------------------------------------------
       Figure Lightbox for inspecting paper diagrams
       ---------------------------------------------------------------------- */
    function initLightbox() {
        var modal = document.getElementById('figureLightbox');
        var modalImg = document.getElementById('lightboxImg');
        var modalCaption = document.getElementById('lightboxCaption');
        var closeBtn = document.getElementById('lightboxClose');
        if (!modal || !modalImg || !closeBtn) return;

        var lastTrigger = null;

        function openLightbox(src, caption, trigger) {
            lastTrigger = trigger || null;
            modalImg.src = src;
            modalImg.alt = caption || '';
            if (modalCaption) modalCaption.textContent = caption || '';
            modal.hidden = false;
            document.body.style.overflow = 'hidden';
            closeBtn.focus();
        }

        function closeLightbox() {
            modal.hidden = true;
            document.body.style.overflow = '';
            modalImg.removeAttribute('src');
            if (lastTrigger && typeof lastTrigger.focus === 'function') {
                lastTrigger.focus();
            }
        }

        document.querySelectorAll('.pub-figure-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var img = btn.querySelector('img');
                if (!img) return;
                openLightbox(img.getAttribute('src'), img.getAttribute('alt'), btn);
            });
        });

        closeBtn.addEventListener('click', closeLightbox);
        modal.addEventListener('click', function (e) {
            if (e.target === modal) closeLightbox();
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && !modal.hidden) {
                closeLightbox();
            }
        });
    }

    /* ----------------------------------------------------------------------
       Active navigation link on scroll
       ---------------------------------------------------------------------- */
    function initScrollSpy() {
        if (!('IntersectionObserver' in window)) return;
        var navLinks = document.querySelectorAll('.nav-link[data-section]');
        var sections = ['news', 'research']
            .map(function (id) { return document.getElementById(id); })
            .filter(Boolean);
        if (!navLinks.length || !sections.length) return;

        function setActive(sectionId) {
            navLinks.forEach(function (link) {
                link.classList.toggle('is-active', link.getAttribute('data-section') === sectionId);
            });
        }

        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    setActive(entry.target.id);
                }
            });
        }, {
            rootMargin: '-25% 0px -60% 0px',
            threshold: 0
        });

        sections.forEach(function (sec) {
            observer.observe(sec);
        });

        window.addEventListener('scroll', function () {
            if (window.scrollY < 120) {
                setActive('');
            }
        }, { passive: true });
    }

    /* ----------------------------------------------------------------------
       Footer last updated date
       ---------------------------------------------------------------------- */
    function initLastUpdate() {
        var el = document.getElementById('lastUpdate');
        if (!el) return;
        var lastModified = new Date(document.lastModified);
        if (isNaN(lastModified.getTime())) return;
        el.textContent = lastModified.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long'
        });
    }

    function init() {
        initTheme();
        initDisclosurePanels();
        initBibtexCopy();
        initNewsToggle();
        initResearchFilters();
        initLightbox();
        initScrollSpy();
        initLastUpdate();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
