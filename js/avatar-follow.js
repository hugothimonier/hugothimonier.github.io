(function () {
    'use strict';

    var STAGE_ID = 'avatarStage';
    var ASSET_BASE = './content/media/avatar/';
    var LAYER_KEYS = ['bg', 'torso', 'ear', 'head', 'mouth', 'nose', 'glasses', 'lenses_mask'];
    var SIZE = 600;
    var HEAD_PIVOT_X = 315;
    var HEAD_PIVOT_Y = 420;
    var TORSO_PIVOT_X = 315;
    var TORSO_PIVOT_Y = 560;
    var SOFTNESS_PX = 260;
    var DAMPING_RATE = 10.0;
    var IDLE_EPSILON = 0.0008;

    function init() {
        var stage = document.getElementById(STAGE_ID);
        if (!stage) return;

        var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reducedMotion) return;

        var canvas = stage.querySelector('canvas.avatar-canvas');
        if (!canvas || !canvas.getContext) return;

        var ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = SIZE;
        canvas.height = SIZE;

        var glintCanvas = document.createElement('canvas');
        glintCanvas.width = SIZE;
        glintCanvas.height = SIZE;
        var glintCtx = glintCanvas.getContext('2d');
        if (!glintCtx) return;

        loadLayers(function (layers) {
            startAnimation(stage, canvas, ctx, glintCanvas, glintCtx, layers);
        });
    }

    function loadLayers(onReady) {
        var layers = {};
        var loaded = 0;
        var failed = false;

        LAYER_KEYS.forEach(function (key) {
            var img = new Image();
            img.decoding = 'async';
            img.onload = function () {
                if (failed) return;
                layers[key] = img;
                loaded += 1;
                if (loaded === LAYER_KEYS.length) {
                    onReady(layers);
                }
            };
            img.onerror = function () {
                failed = true;
            };
            img.src = ASSET_BASE + key + '.png';
        });
    }

    function transformPoint(x, y, px, py, tx, ty, rad) {
        var dx = x - px;
        var dy = y - py;
        var c = Math.cos(rad);
        var s = Math.sin(rad);
        return {
            x: px + tx + c * dx - s * dy,
            y: py + ty + s * dx + c * dy
        };
    }

    function drawLayer(ctx, img, tx, ty, rad, sx, sy, px, py) {
        ctx.save();
        ctx.translate(px + tx, py + ty);
        if (rad !== 0) ctx.rotate(rad);
        if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
        ctx.translate(-px, -py);
        ctx.drawImage(img, 0, 0, SIZE, SIZE);
        ctx.restore();
    }

    function startAnimation(stage, canvas, ctx, glintCanvas, glintCtx, layers) {
        var targetX = 0;
        var targetY = 0;
        var currentX = 0;
        var currentY = 0;
        var rafId = null;
        var lastTime = 0;

        function render(nx, ny) {
            ctx.clearRect(0, 0, SIZE, SIZE);
            ctx.save();

            // Keep everything strictly clipped inside the circular frame
            ctx.beginPath();
            ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2, 0, Math.PI * 2);
            ctx.clip();

            // 1. Background (subtle opposite depth shift, scaled slightly to avoid edges)
            drawLayer(ctx, layers.bg, -nx * 9.0, -ny * 6.0, 0, 1.07, 1.07, SIZE / 2, SIZE / 2);

            // 2. Torso & neck (grounded at shoulders)
            var torsoRot = (nx * 0.6) * (Math.PI / 180);
            drawLayer(ctx, layers.torso, nx * 2.5, ny * 1.8, torsoRot, 1, 1, TORSO_PIVOT_X, TORSO_PIVOT_Y);

            // Shared head kinematics (vertical rise capped so curly hair never clips the top edge)
            var htx = nx * 6.0;
            var hty = Math.max(-4.0, ny * 4.8);
            var hrot = (nx * 2.7 - nx * ny * 0.8) * (Math.PI / 180);

            // 3. Left ear (shifts opposite to yaw: tucks behind when turning left, reveals when turning right)
            var earTx = htx - nx * 4.8;
            var earTy = hty - ny * 1.5;
            drawLayer(ctx, layers.ear, earTx, earTy, hrot, 1, 1, HEAD_PIVOT_X, HEAD_PIVOT_Y);

            // 4. Head base (hair + contour + inpainted skin)
            drawLayer(ctx, layers.head, htx, hty, hrot, 1, 1, HEAD_PIVOT_X, HEAD_PIVOT_Y);

            // 5. Mouth (front-face parallax)
            drawLayer(ctx, layers.mouth, htx + nx * 11.5, hty + ny * 7.8, hrot, 1, 1, HEAD_PIVOT_X, HEAD_PIVOT_Y);

            // 6. Nose (stronger 3D protrusion parallax)
            drawLayer(ctx, layers.nose, htx + nx * 15.5, hty + ny * 10.0, hrot, 1, 1, HEAD_PIVOT_X, HEAD_PIVOT_Y);

            // 7. Dynamic left temple arm welded between moving ear-top and moving glasses hinge
            var gtx = htx + nx * 19.0;
            var gty = hty + ny * 12.0;
            var earAnchor = transformPoint(210, 229, HEAD_PIVOT_X, HEAD_PIVOT_Y, earTx, earTy, hrot);
            var hingeAnchor = transformPoint(250, 226, HEAD_PIVOT_X, HEAD_PIVOT_Y, gtx, gty, hrot);

            ctx.save();
            ctx.strokeStyle = '#16110F';
            ctx.lineWidth = 13;
            ctx.lineCap = 'butt';
            ctx.beginPath();
            ctx.moveTo(earAnchor.x, earAnchor.y);
            ctx.lineTo(hingeAnchor.x, hingeAnchor.y);
            ctx.stroke();
            ctx.restore();

            // 8. Sunglasses with subtle floating drop-shadow on face
            ctx.save();
            ctx.shadowColor = 'rgba(25, 12, 0, 0.28)';
            ctx.shadowBlur = 4;
            ctx.shadowOffsetX = -nx * 2.5;
            ctx.shadowOffsetY = 5 - ny * 1.5;
            drawLayer(ctx, layers.glasses, gtx, gty, hrot, 1, 1, HEAD_PIVOT_X, HEAD_PIVOT_Y);
            ctx.restore();

            // 9. Dynamic pixel-art lens glint strictly clipped to transformed lenses_mask
            glintCtx.clearRect(0, 0, SIZE, SIZE);
            glintCtx.globalCompositeOperation = 'source-over';
            glintCtx.save();
            glintCtx.translate(HEAD_PIVOT_X + gtx, HEAD_PIVOT_Y + gty);
            glintCtx.rotate(hrot);
            glintCtx.translate(-HEAD_PIVOT_X, -HEAD_PIVOT_Y);

            var lensCenters = [
                { x: 296, y: 240 },
                { x: 408, y: 248 }
            ];
            for (var i = 0; i < lensCenters.length; i++) {
                var gx = lensCenters[i].x + nx * 24.0;
                var gy = lensCenters[i].y + ny * 14.0;

                // Soft diagonal sheen across lens
                glintCtx.fillStyle = 'rgba(255, 255, 255, 0.16)';
                glintCtx.beginPath();
                glintCtx.moveTo(gx - 38, gy + 36);
                glintCtx.lineTo(gx + 16, gy - 38);
                glintCtx.lineTo(gx + 34, gy - 38);
                glintCtx.lineTo(gx - 20, gy + 36);
                glintCtx.closePath();
                glintCtx.fill();

                // Crisp pixel-art specular highlight blocks
                glintCtx.fillStyle = 'rgba(255, 255, 255, 0.78)';
                glintCtx.fillRect(Math.round(gx - 18), Math.round(gy - 18), 16, 14);
                glintCtx.fillStyle = 'rgba(255, 255, 255, 0.46)';
                glintCtx.fillRect(Math.round(gx - 28), Math.round(gy - 6), 10, 10);
            }

            glintCtx.restore();
            glintCtx.globalCompositeOperation = 'destination-in';
            drawLayer(glintCtx, layers.lenses_mask, gtx, gty, hrot, 1, 1, HEAD_PIVOT_X, HEAD_PIVOT_Y);
            ctx.drawImage(glintCanvas, 0, 0);

            ctx.restore();
        }

        function tick(now) {
            if (!lastTime) lastTime = now;
            var dt = Math.min((now - lastTime) / 1000, 0.05);
            lastTime = now;

            var alpha = 1 - Math.exp(-DAMPING_RATE * dt);
            currentX += (targetX - currentX) * alpha;
            currentY += (targetY - currentY) * alpha;

            render(currentX, currentY);

            if (Math.abs(targetX - currentX) > IDLE_EPSILON || Math.abs(targetY - currentY) > IDLE_EPSILON) {
                rafId = window.requestAnimationFrame(tick);
            } else {
                currentX = targetX;
                currentY = targetY;
                render(currentX, currentY);
                rafId = null;
                lastTime = 0;
            }
        }

        function scheduleTick() {
            if (rafId === null) {
                lastTime = 0;
                rafId = window.requestAnimationFrame(tick);
            }
        }

        function updateTargetFromClientPoint(clientX, clientY) {
            var rect = stage.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) return;

            var cx = rect.left + rect.width * 0.5;
            var cy = rect.top + rect.height * 0.5;
            var dx = clientX - cx;
            var dy = clientY - cy;

            // Smooth radial saturation so gaze responds near the avatar and saturates gently across the page
            var norm = Math.sqrt(dx * dx + dy * dy + SOFTNESS_PX * SOFTNESS_PX);
            targetX = Math.max(-1, Math.min(1, dx / norm));
            targetY = Math.max(-1, Math.min(1, dy / norm));
            scheduleTick();
        }

        function resetTarget() {
            targetX = 0;
            targetY = 0;
            scheduleTick();
        }

        // Initial neutral render and smooth reveal
        render(0, 0);
        stage.classList.add('is-ready');

        window.addEventListener('pointermove', function (e) {
            if (e.pointerType === 'touch') return;
            updateTargetFromClientPoint(e.clientX, e.clientY);
        }, { passive: true });

        document.documentElement.addEventListener('mouseleave', resetTarget, { passive: true });
        window.addEventListener('blur', resetTarget, { passive: true });

        // Touch interaction: look toward touch point and ease back on release
        window.addEventListener('touchstart', function (e) {
            if (e.touches && e.touches.length > 0) {
                updateTargetFromClientPoint(e.touches[0].clientX, e.touches[0].clientY);
            }
        }, { passive: true });

        window.addEventListener('touchmove', function (e) {
            if (e.touches && e.touches.length > 0) {
                updateTargetFromClientPoint(e.touches[0].clientX, e.touches[0].clientY);
            }
        }, { passive: true });

        window.addEventListener('touchend', resetTarget, { passive: true });
        window.addEventListener('touchcancel', resetTarget, { passive: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
