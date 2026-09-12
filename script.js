/* ==========================================================================
   Manga Portfolio — behaviour.

   Tailwind theme extension (the token source of truth for utility classes),
   the mobile menu, and vanilla ports of the design system's three motion
   components: PanelReveal, InkField and ScrollClimber.
   ========================================================================== */

tailwind.config = {
    theme: {
        extend: {
            fontFamily: {
                manga: ['"Anime Ace BB"', 'Bangers', 'cursive'],
                panel: ['"Comic Neue"', 'cursive'],
                display: ['Inter', 'sans-serif'],
            },
            colors: {
                'manga-black': '#000000',
                'manga-white': '#ffffff',
                'manga-gray': '#e5e5e5',
                'manga-dark-gray': '#1a1a1a',
            },
            boxShadow: {
                'manga': '8px 8px 0px 0px rgba(0,0,0,1)',
                'manga-white': '8px 8px 0px 0px rgba(255,255,255,1)',
                'manga-sm': '4px 4px 0px 0px rgba(0,0,0,1)',
                'glass': '0 8px 32px 0 rgba(0, 0, 0, 0.37)'
            },
            keyframes: {
                slideUp: {
                    '0%': { transform: 'translateY(50px)', opacity: '0' },
                    '100%': { transform: 'translateY(0)', opacity: '1' },
                },
                popIn: {
                    '0%': { transform: 'scale(0.8)', opacity: '0' },
                    '70%': { transform: 'scale(1.1)', opacity: '1' },
                    '100%': { transform: 'scale(1)', opacity: '1' },
                }
            },
            animation: {
                'slide-up-1': 'slideUp 0.6s ease-out forwards',
                'slide-up-2': 'slideUp 0.6s ease-out 0.2s forwards',
                'slide-up-3': 'slideUp 0.6s ease-out 0.9s forwards',
                'pop-in': 'popIn 0.7s cubic-bezier(0.175, 0.885, 0.32, 1.275) 0.5s forwards',
            }
        }
    }
};

(function () {
    'use strict';

    var reduceMotion = window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ======================================================================
       PANEL REVEAL

       Every [data-reveal] registers with ONE IntersectionObserver and one
       rAF-batched read, so a page with thirty panels still does a single
       layout read per frame instead of thirty.
       ====================================================================== */

    function initReveals() {
        var nodes = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
        if (!nodes.length) return;

        nodes.forEach(function (node) {
            var tilt = node.getAttribute('data-reveal-tilt');
            if (tilt) node.style.setProperty('--mp-tilt', parseFloat(tilt) + 'deg');
            if (!node.hasAttribute('data-reveal-exit')) {
                node.setAttribute('data-reveal-exit', 'sink');
            }
        });

        if (reduceMotion) {
            nodes.forEach(function (n) { n.classList.add('is-revealed'); });
            return;
        }

        var state = new Map();
        nodes.forEach(function (n) {
            state.set(n, { revealed: false, edge: 'down', timer: 0 });
        });

        var pending = false;

        function flush() {
            pending = false;
            var vh = window.innerHeight;
            state.forEach(function (s, node) {
                var r = node.getBoundingClientRect();
                /* Generous thresholds: tall panels should start leaving before
                   their bottom edge clears the very top of the screen. */
                var edge = r.bottom < vh * 0.28 ? 'up' : (r.top > vh * 0.92 ? 'down' : 'in');
                var inView = r.top < vh * 0.9 && r.bottom > 0;

                if (edge !== s.edge) {
                    s.edge = edge;
                    node.classList.toggle('has-left', s.revealed && edge === 'up');
                }

                if (s.revealed) return;

                if (inView) {
                    s.revealed = true;
                    var delay = parseInt(node.getAttribute('data-reveal-delay'), 10) || 0;
                    s.timer = window.setTimeout(function () {
                        node.classList.add('is-revealed');
                    }, delay);
                } else if (edge === 'up') {
                    /* Jumped past without ever being seen (nav anchor, restored
                       scroll position): show it outright rather than leaving the
                       content stranded at opacity 0. */
                    s.revealed = true;
                    node.classList.add('is-revealed');
                }
            });
        }

        function schedule() {
            if (!pending) {
                pending = true;
                requestAnimationFrame(flush);
            }
        }

        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);

        if (typeof IntersectionObserver !== 'undefined') {
            var io = new IntersectionObserver(schedule, {
                threshold: [0, 0.05, 0.25, 0.6, 1]
            });
            nodes.forEach(function (n) { io.observe(n); });
        }

        schedule();
    }

    /* ======================================================================
       INK FIELD

       Ink that gathers around the pointer. Nothing is drawn ON the cursor —
       the native cursor is left alone. Instead the section's own texture
       strengthens in a soft, wide pool around it, so moving the pointer feels
       like working ink into the page.

       Sections opt in with data-ink="dots|stipple|lines|tone". A section with
       no mark (the hero) gets nothing.
       ====================================================================== */

    /* align: the texture rotates to face the direction of travel — speed lines
       rake the way the pointer is going, dot fields only lean into it. */
    var FIELDS = {
        dots: { cls: 'halftone-dense-inverse', size: 560, opacity: 0.24, align: 0.25, spin: 0.02 },
        /* A line grid rotating as one piece reads as a sheet of paper being
           dragged, so the light-ground field is stippled instead — dots register
           as ink appearing, not sliding. */
        stipple: { cls: 'halftone-dense', size: 540, opacity: 0.16, align: 0.06, spin: 0.015 },
        lines: { cls: 'speedlines-inverse', size: 620, opacity: 0.18, align: 1, spin: 0 },
        tone: { cls: 'halftone-inverse', size: 580, opacity: 0.22, align: 0.15, spin: 0.03 }
    };

    function initInkField() {
        if (reduceMotion) return;
        if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return;

        var layer = document.createElement('div');
        layer.className = 'mp-inkfield';
        layer.setAttribute('aria-hidden', 'true');

        var deep = document.createElement('div');
        deep.className = 'mp-inkfield__deep';
        var near = document.createElement('div');
        near.className = 'mp-inkfield__near';

        layer.appendChild(deep);
        layer.appendChild(near);
        document.body.appendChild(layer);

        var cfg = FIELDS.dots;
        var current = null;

        var pos = { x: -600, y: -600 };
        /* Three eased followers at different rates. The gap between them is what
           stops the pool reading as one rigid bitmap being dragged: the texture
           layers lag behind the mask, so ink appears to flow into the shape
           rather than travel with it. */
        var soft = { x: -600, y: -600 };
        var mid = { x: -600, y: -600 };
        var slow = { x: -600, y: -600 };
        var angle = 0, stretch = 1, spin = 0, lastLook = 0;

        function setField(name) {
            current = name;
            var F = FIELDS[name];
            cfg = F || FIELDS.dots;
            if (!F) {
                layer.style.opacity = '0';
                return;
            }
            layer.style.opacity = String(F.opacity);
            layer.style.width = F.size + 'px';
            layer.style.height = F.size + 'px';
            deep.className = 'mp-inkfield__deep ' + F.cls;
            near.className = 'mp-inkfield__near ' + F.cls;
        }

        window.addEventListener('pointermove', function (e) {
            pos.x = e.clientX;
            pos.y = e.clientY;
            var now = e.timeStamp || Date.now();
            if (now - lastLook > 140) {
                lastLook = now;
                var el = document.elementFromPoint(e.clientX, e.clientY);
                var host = el && el.closest ? el.closest('[data-ink]') : null;
                var next = host ? host.getAttribute('data-ink') : null;
                if (next !== current) setField(next);
            }
        }, { passive: true });

        (function tick() {
            soft.x += (pos.x - soft.x) * 0.12;
            soft.y += (pos.y - soft.y) * 0.12;
            mid.x += (pos.x - mid.x) * 0.07;
            mid.y += (pos.y - mid.y) * 0.07;
            slow.x += (pos.x - slow.x) * 0.035;
            slow.y += (pos.y - slow.y) * 0.035;

            var vx = pos.x - soft.x;
            var vy = pos.y - soft.y;
            var speed = Math.min(1, Math.hypot(vx, vy) / 90);
            if (speed > 0.06) {
                var target = Math.atan2(vy, vx) * 180 / Math.PI;
                /* Shortest-path turn, so crossing 180° doesn't whip the texture
                   around. */
                var delta = ((target - angle + 540) % 360) - 180;
                angle += delta * 0.12;
            }
            /* Elongate along the direction of travel, relax back when still. */
            stretch += ((1 + speed * 0.32) - stretch) * 0.12;
            spin += (cfg.spin || 0) * (0.4 + speed);

            layer.style.transform =
                'translate3d(' + soft.x.toFixed(1) + 'px,' + soft.y.toFixed(1) + 'px,0) translate(-50%,-50%)';
            near.style.transform =
                'translate3d(' + (mid.x - soft.x).toFixed(1) + 'px,' + (mid.y - soft.y).toFixed(1) + 'px,0)' +
                ' rotate(' + (angle * (cfg.align || 0) + spin).toFixed(2) + 'deg)' +
                ' scaleX(' + stretch.toFixed(3) + ')';
            deep.style.transform =
                'translate3d(' + (slow.x - soft.x).toFixed(1) + 'px,' + (slow.y - soft.y).toFixed(1) + 'px,0)' +
                ' rotate(' + (angle * (cfg.align || 0) * -0.5 - spin * 1.6).toFixed(2) + 'deg)' +
                ' scale(' + (1.35 + speed * 0.1).toFixed(3) + ')';

            requestAnimationFrame(tick);
        })();
    }

    /* ======================================================================
       SCROLL CLIMBER

       A stickman climbing a thin pole at the edge of the page.

       Climbing up is discrete — he rises one stride per pull, pausing to
       regrip, so the pole reads as the anchor. Climbing down glides. Downward
       beyond his reach: a beat of hesitation, then he lets go and free-falls
       under gravity to a terminal speed, braking onto the landing point.
       ====================================================================== */

    /* Each pose is one frame of the figure, drawn on a 40x54 grid. */
    var POSES = {
        /* climbing, grip A — beside the pole, both arms bent up to it */
        climbA: '<circle cx="20" cy="10" r="5"/><path d="M20 15 V33"/><path d="M20 19 L27 13 L33 10"/><path d="M20 23 L27 20 L33 19"/><path d="M20 33 L27 38 L33 40"/><path d="M20 33 L26 43 L32 45"/>',
        /* climbing, grip B — hands and feet moved up the pole */
        climbB: '<circle cx="20" cy="10" r="5"/><path d="M20 19 L28 16 L33 15"/><path d="M20 15 V33"/><path d="M20 23 L27 25 L33 26"/><path d="M20 33 L28 35 L33 36"/><path d="M20 33 L27 45 L32 48"/>',
        /* climbing down, reach A — hands low on the pole, legs feeling downward */
        downA: '<circle cx="20" cy="10" r="5"/><path d="M20 15 V33"/><path d="M20 19 L27 18 L33 18"/><path d="M20 23 L27 25 L33 27"/><path d="M20 33 L27 41 L32 44"/><path d="M20 33 L26 45 L32 49"/>',
        /* climbing down, reach B — hands and feet stepped down the pole */
        downB: '<circle cx="20" cy="10" r="5"/><path d="M20 15 V33"/><path d="M20 19 L27 21 L33 22"/><path d="M20 23 L27 28 L33 30"/><path d="M20 33 L27 44 L32 47"/><path d="M20 33 L26 47 L32 51"/>',
        /* sliding down: let go of the pole, arms trailing up, legs straight */
        slide: '<circle cx="20" cy="13" r="5"/><path d="M20 18 V36"/><path d="M20 20 L14 11 L11 5"/><path d="M20 21 L27 13 L30 7"/><path d="M20 36 L17 47 L16 52"/><path d="M20 36 L24 47 L25 52"/>',
        /* squat: coiled beside the pole, hands low, knees deep */
        squat: '<circle cx="20" cy="21" r="5"/><path d="M20 26 V34"/><path d="M20 27 L27 26 L33 27"/><path d="M20 30 L27 31 L33 32"/><path d="M20 34 L27 38 L33 40"/><path d="M20 34 L26 43 L33 44"/>',
        /* leap: off the pole, arms thrown up, legs straight and trailing */
        leap: '<circle cx="20" cy="11" r="5"/><path d="M20 16 V35"/><path d="M20 18 L15 8 L13 2"/><path d="M20 18 L26 9 L29 3"/><path d="M20 35 L18 45 L17 51"/><path d="M20 35 L25 45 L27 51"/>',
        /* land: absorbing, arms holding, knees folded */
        land: '<circle cx="20" cy="16" r="5"/><path d="M20 21 V33"/><path d="M20 22 L27 18 L33 17"/><path d="M20 25 L27 26 L33 27"/><path d="M20 33 L27 37 L33 39"/><path d="M20 33 L26 41 L32 43"/>'
    };

    function initClimber() {
        if (reduceMotion) return;
        if (window.matchMedia && window.matchMedia('(max-width: 900px)').matches) return;

        var FIGURE = 54;
        var STRIDE = 44;
        var TOP_INSET = 120;

        var root = document.createElement('div');
        root.className = 'mp-climber';
        root.setAttribute('aria-hidden', 'true');

        var groups = Object.keys(POSES).map(function (k) {
            return '<g data-pose="' + k + '">' + POSES[k] + '</g>';
        }).join('');

        root.innerHTML =
            '<div class="mp-climber__pole"></div>' +
            '<div class="mp-climber__figure">' +
            '<svg width="40" height="' + FIGURE + '" viewBox="0 0 40 54" fill="none" stroke="#fff" ' +
            'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
            groups + '</svg></div>';

        document.body.appendChild(root);

        var wrap = root.querySelector('.mp-climber__figure');
        var poses = {};
        Array.prototype.forEach.call(root.querySelectorAll('g[data-pose]'), function (g) {
            poses[g.getAttribute('data-pose')] = g;
        });

        var CLIMB_SPEED = 1.15;   // px per tick — downward glide only
        var PULL_MS = 210;        // one pull-up, a stride's worth of height
        var REACH_MS = 95;        // regripping between pulls
        var RECOVER_SLOW = 1.25;  // climbing back from an overshoot is slower
        var CLIMB_REACH = 90;     // beyond this he commits to a jump or a fall
        var SETTLE_MS = 130;      // the page must be still this long before he commits
        var BRACE_MS = 150;       // the beat where he decides not to climb down
        var SQUAT_MS = 170;
        var LAND_MS = 110;
        var GRAVITY = 0.34;
        var MAX_FALL = 5.2;
        /* Overshoot only applies to real drops: nothing under 30% of the page,
           then a little further for every additional tenth scrolled. */
        var OVERSHOOT_MIN_FRAC = 0.3;
        var OVERSHOOT_BASE = 18;
        var OVERSHOOT_PER_TENTH = 16;

        var timer = 0, pos = 0, started = false;
        /* phase: 'climb' | 'wait' | 'brace' | 'fall' | 'squat' | 'leap' | 'land' */
        var phase = 'climb', phaseAt = 0, lastTarget = 0, steadyAt = 0;
        var fallVel = 0, overshoot = 0, fallTarget = 0;
        var leapFrom = 0, leapTo = 0, leapMs = 0;
        var recovering = false, pullFrom = 0, pullTo = 0, pullAt = 0;
        var pulling = false, gripEven = true;

        function travel() {
            return Math.max(0, window.innerHeight - TOP_INSET - FIGURE - 28);
        }

        function target() {
            var doc = document.documentElement;
            var max = Math.max(1, doc.scrollHeight - window.innerHeight);
            var y = window.scrollY || doc.scrollTop || document.body.scrollTop || 0;
            return Math.min(1, Math.max(0, y / max)) * travel();
        }

        function show(key) {
            for (var k in poses) {
                poses[k].style.opacity = k === key ? '1' : '0';
            }
        }

        function draw(y, squash, x) {
            wrap.style.transform =
                'translate3d(' + (x || 0).toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) ' + squash;
        }

        function gait(up) {
            var even = Math.floor(pos / STRIDE) % 2 === 0;
            return up ? (even ? 'climbA' : 'climbB') : (even ? 'downA' : 'downB');
        }

        function easeOut(p) { return 1 - Math.pow(1 - p, 3); }

        /* Interval rather than requestAnimationFrame: rAF is suspended in hidden
           or inactive tabs, which would leave the figure frozen mid-page. */
        function step() {
            var now = performance.now();
            var t = target();
            if (!started) { pos = t; lastTarget = t; steadyAt = now; started = true; }
            if (Math.abs(t - lastTarget) > 0.5) { steadyAt = now; lastTarget = t; }

            var gap = t - pos;
            var still = now - steadyAt > SETTLE_MS;
            /* The recovery is over the moment the page moves back below him: a
               fresh downward scroll must be free to brace and fall rather than
               crawl down at climb speed. */
            if (recovering && gap > 0.3) recovering = false;

            // committed moves run to completion
            if (phase === 'leap') {
                var lp = Math.min(1, (now - phaseAt) / leapMs);
                var arc = Math.sin(lp * Math.PI) * Math.min(26, Math.abs(leapTo - leapFrom) * 0.18);
                pos = leapFrom + (leapTo - leapFrom) * easeOut(lp) - arc;
                draw(pos, 'scaleY(1.04)');
                show('leap');
                if (lp >= 1) { pos = leapTo; phase = 'land'; phaseAt = now; }
                return;
            }

            if (phase === 'fall') {
                /* An upward scroll mid-fall cancels it — he grabs the pole and
                   reassesses. Measured against the target he committed to, NOT
                   his own position: once he is past the mark (which the overshoot
                   requires) the live target sits above him, which would otherwise
                   read as an upward scroll and cancel every overshoot. */
                if (t < fallTarget - 1) { phase = 'wait'; phaseAt = now; return; }
                fallVel = Math.min(MAX_FALL, fallVel + GRAVITY);
                /* He drops past the mark: a free fall carries further than he
                   meant it to, and he climbs back up afterwards — but never past
                   the foot of the pole, since there is nothing below it to hold. */
                var stop = Math.min(travel(), fallTarget + overshoot);
                pos = Math.min(stop, pos + fallVel);
                draw(pos, 'scaleY(1.06)');
                show('slide');
                if (stop - pos < 0.5) {
                    pos = stop; phase = 'land'; phaseAt = now;
                    recovering = overshoot > 0.5;
                }
                return;
            }

            if (phase === 'land') {
                draw(pos, 'scaleY(0.9)');
                show('land');
                if (now - phaseAt > LAND_MS) phase = 'climb';
                return;
            }

            if (phase === 'brace') {
                draw(pos, 'scaleY(1)');
                show(gait(false));
                if (now - phaseAt > BRACE_MS) {
                    phase = 'fall';
                    phaseAt = now;
                    fallVel = 0;
                    fallTarget = t;
                    /* Proportional to how much of the PAGE the drop covers —
                       measured on the page's own scroll, not the pole, so "a
                       third of the page" means exactly that. */
                    var frac = travel() > 0 ? Math.abs(t - pos) / travel() : 0;
                    overshoot = frac <= OVERSHOOT_MIN_FRAC
                        ? 0
                        : OVERSHOOT_BASE + ((frac - OVERSHOOT_MIN_FRAC) / 0.1) * OVERSHOOT_PER_TENTH;
                }
                return;
            }

            if (phase === 'squat') {
                draw(pos, 'scaleY(0.86)');
                show('squat');
                if (now - phaseAt > SQUAT_MS) {
                    leapFrom = pos;
                    leapTo = t;
                    leapMs = Math.min(620, 240 + Math.abs(leapTo - leapFrom) * 0.9);
                    phase = 'leap';
                    phaseAt = now;
                }
                return;
            }

            // 'wait': the page is moving further than he can climb — hold the pole
            if (phase === 'wait') {
                draw(pos, 'scaleY(1)');
                show(gait(gap < 0));
                if (Math.abs(gap) <= CLIMB_REACH || recovering) {
                    phase = 'climb';
                } else if (still) {
                    phase = gap < 0 ? 'squat' : 'brace';
                    phaseAt = now;
                }
                return;
            }

            /* 'climb': the everyday gait. A recovery from an overshoot is always
               climbed, never jumped. */
            if (Math.abs(gap) > CLIMB_REACH && !recovering) {
                phase = 'wait';
                return;
            }
            if (Math.abs(gap) < 0.3) {
                draw(pos, 'scaleY(1)');
                show(gait(gap <= 0));
                recovering = false;
                if (timer) { clearInterval(timer); timer = 0; }
                return;
            }
            if (gap < 0) {
                /* While the page is still moving he holds on — he needs to know
                   where he is going before he spends a pull (and a fast scroll
                   becomes a leap instead). */
                if (!still) {
                    draw(pos, 'scaleY(1)');
                    show(gripEven ? 'climbA' : 'climbB');
                    pullAt = now;
                    pulling = false;
                    return;
                }
                // climbing up: he only rises while pulling, a stride at a time
                var reachMs = recovering ? REACH_MS * RECOVER_SLOW : REACH_MS;
                var pullMs = recovering ? PULL_MS * RECOVER_SLOW : PULL_MS;
                if (!pulling && now - pullAt > reachMs) {
                    pullFrom = pos;
                    pullTo = pos - Math.min(STRIDE, -gap);
                    pullAt = now;
                    pulling = true;
                    gripEven = !gripEven;
                }
                if (pulling) {
                    var p = Math.min(1, (now - pullAt) / pullMs);
                    /* One pull, shaped like a real one rather than a straight
                       ease: a short load where he sinks slightly onto his arms, a
                       fast haul through the middle, then a brief settle as he
                       locks off and reaches for the next grip. A single easeOut
                       is what read as floating — constant, weightless rise. */
                    var rise;
                    if (p < 0.16) {
                        rise = -0.05 * Math.sin((p / 0.16) * Math.PI); // load: dips below the start
                    } else {
                        var q = (p - 0.16) / 0.84;
                        rise = 1 - Math.pow(1 - q, 2.4);
                    }
                    pos = pullFrom + (pullTo - pullFrom) * rise;
                    /* Body mechanics: compress under load, extend through the
                       haul, settle at the top — plus a small sway as his weight
                       shifts onto the pulling arm. */
                    var squash = p < 0.16 ? 0.95 : (p < 0.62 ? 1.05 : 1.0);
                    var sway = Math.sin(p * Math.PI) * (gripEven ? 2.2 : -2.2);
                    draw(pos, 'scaleY(' + squash.toFixed(3) + ')', sway);
                    if (p >= 1) { pos = pullTo; pulling = false; pullAt = now; }
                    /* Limbs cycle within the pull, not once per pull: the reach
                       frame plays through the load, the locked-off frame through
                       the haul. A pose that only changed at the grip swap is what
                       made him look pushed rather than self-propelled. */
                    show(p < 0.3 ? (gripEven ? 'climbB' : 'climbA') : (gripEven ? 'climbA' : 'climbB'));
                } else {
                    // reaching: he hangs still, weight settling, no vertical movement
                    var r = Math.min(1, (now - pullAt) / reachMs);
                    draw(pos, 'scaleY(0.99)', Math.sin(r * Math.PI) * (gripEven ? -1.4 : 1.4));
                    show(gripEven ? 'climbB' : 'climbA');
                }
                return;
            }

            pos += Math.min(CLIMB_SPEED, gap);
            draw(pos, 'scaleY(1)');
            show(gait(false));
        }

        function wake() { if (!timer) timer = setInterval(step, 16); }

        /* Slow poll as a safety net for scroll positions changed without a scroll
           event (programmatic jumps, anchor navigation in some engines). */
        setInterval(function () {
            if (phase !== 'climb' || Math.abs(target() - pos) > 0.5) wake();
        }, 250);

        step();
        wake();
        window.addEventListener('scroll', wake, { passive: true });
        window.addEventListener('resize', wake);
    }

    /* ======================================================================
       MOBILE MENU
       ====================================================================== */

    function initMobileMenu() {
        var mobileMenuBtn = document.getElementById('mobile-menu-btn');
        var closeMenuBtn = document.getElementById('close-menu-btn');
        var mobileMenu = document.getElementById('mobile-menu');
        var mobileLinks = document.querySelectorAll('.mobile-link');

        if (!mobileMenuBtn || !mobileMenu || !closeMenuBtn) return;

        function open() {
            mobileMenu.classList.remove('hidden');
            mobileMenu.classList.add('flex');
            document.body.classList.add('overflow-hidden');
        }

        function close() {
            mobileMenu.classList.add('hidden');
            mobileMenu.classList.remove('flex');
            document.body.classList.remove('overflow-hidden');
        }

        mobileMenuBtn.addEventListener('click', open);
        closeMenuBtn.addEventListener('click', close);
        Array.prototype.forEach.call(mobileLinks, function (link) {
            link.addEventListener('click', close);
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && !mobileMenu.classList.contains('hidden')) close();
        });
    }

    document.addEventListener('DOMContentLoaded', function () {
        initMobileMenu();
        initReveals();
        initInkField();
        initClimber();
    });
})();
