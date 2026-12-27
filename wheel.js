/*
 * Arcobaleno - HiDPI Polar LUT Color Wheel / Triangle / Square Controller
 */

import { hsvToRgb } from "./color.js";
import { t } from "./i18n.js";

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function normalizeHue(degrees) {
    return ((degrees % 360) + 360) % 360;
}

export function drawMarker(targetCtx, x, y, dpr = 1) {
    targetCtx.beginPath();
    targetCtx.arc(x, y, 9.5 * dpr, 0, Math.PI * 2);
    targetCtx.strokeStyle = "#FFFFFF";
    targetCtx.lineWidth = 3.5 * dpr;
    targetCtx.stroke();

    targetCtx.beginPath();
    targetCtx.arc(x, y, 5 * dpr, 0, Math.PI * 2);
    targetCtx.strokeStyle = "#17191f";
    targetCtx.lineWidth = 2 * dpr;
    targetCtx.stroke();
}

function computeEffectiveDpr() {
    const rawDpr = window.devicePixelRatio || 1;
    const isNarrow = typeof window.matchMedia === "function"
        && window.matchMedia("(max-width: 600px)").matches;
    const maxDpr = isNarrow ? 1.25 : 1.75;
    return Math.min(rawDpr, maxDpr);
}

export function createColorWheel({ canvas, baseSize = 320, getHsv, isScrubbing, getAnchorHue, onPick }) {
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) {
        throw new Error("Arcobaleno: Could not initialize the color wheel canvas.");
    }

    const dpr = computeEffectiveDpr();
    const size = Math.round(baseSize * dpr);
    canvas.width = size;
    canvas.height = size;

    const center = size / 2;
    const radius = center - 8 * dpr;
    const ringInnerRadius = radius * 0.78;

    const wheelCache = document.createElement("canvas");
    wheelCache.width = size;
    wheelCache.height = size;
    const cacheCtx = wheelCache.getContext("2d", { alpha: true });

    const ringCache = document.createElement("canvas");
    ringCache.width = size;
    ringCache.height = size;
    const ringCtx = ringCache.getContext("2d", { alpha: true });

    const innerCache = document.createElement("canvas");
    innerCache.width = size;
    innerCache.height = size;
    const innerCtx = innerCache.getContext("2d", { alpha: true });

    const pixelCount = size * size;
    const lutSector = new Float32Array(pixelCount);
    const lutSat = new Float32Array(pixelCount);
    const lutAlpha = new Uint8Array(pixelCount);
    const wheelImageData = cacheCtx.createImageData(size, size);

    let shape = "wheel";
    let cachedBrightness = null;
    let cachedInnerHue = null;
    let ringBuilt = false;
    let dragTarget = null;
    let rafId = 0;

    function buildPolarLut() {
        const feather = 1.15 * dpr;

        for (let y = 0; y < size; y++) {
            const dy = y + 0.5 - center;
            const dy2 = dy * dy;

            for (let x = 0; x < size; x++) {
                const dx = x + 0.5 - center;
                const distance = Math.sqrt(dx * dx + dy2);
                const idx = y * size + x;

                if (distance > radius + feather) {
                    lutAlpha[idx] = 0;
                    continue;
                }

                const aa = clamp((radius + feather * 0.5 - distance) / feather, 0, 1);
                lutAlpha[idx] = Math.round(aa * 255);
                lutSat[idx] = clamp(distance / radius, 0, 1);

                const hue = (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360) % 360;
                lutSector[idx] = hue / 60;
            }
        }
    }

    function buildWheel(brightnessValue) {
        const pixels = wheelImageData.data;
        const value = clamp(brightnessValue, 0, 100) / 100;

        for (let i = 0; i < pixelCount; i++) {
            const alpha = lutAlpha[i];
            const base = i * 4;

            if (alpha === 0) {
                pixels[base + 3] = 0;
                continue;
            }

            const saturation = lutSat[i];
            const h = lutSector[i];

            const c = value * saturation;
            const xValue = c * (1 - Math.abs((h % 2) - 1));
            const m = value - c;

            let r, g, b;
            if (h < 1)      [r, g, b] = [c, xValue, 0];
            else if (h < 2) [r, g, b] = [xValue, c, 0];
            else if (h < 3) [r, g, b] = [0, c, xValue];
            else if (h < 4) [r, g, b] = [0, xValue, c];
            else if (h < 5) [r, g, b] = [xValue, 0, c];
            else            [r, g, b] = [c, 0, xValue];

            pixels[base] = Math.round((r + m) * 255);
            pixels[base + 1] = Math.round((g + m) * 255);
            pixels[base + 2] = Math.round((b + m) * 255);
            pixels[base + 3] = alpha;
        }

        cacheCtx.putImageData(wheelImageData, 0, 0);
        cachedBrightness = brightnessValue;
    }

    function ensureRingCache() {
        if (ringBuilt) return;
        ringCtx.clearRect(0, 0, size, size);
        ringCtx.save();
        ringCtx.beginPath();
        ringCtx.arc(center, center, radius, 0, Math.PI * 2);
        ringCtx.arc(center, center, ringInnerRadius, 0, Math.PI * 2, true);
        ringCtx.clip();

        for (let deg = 0; deg < 360; deg++) {
            const startAngle = ((deg - 0.6) - 90) * Math.PI / 180;
            const endAngle = ((deg + 0.6) - 90) * Math.PI / 180;
            const rgb = hsvToRgb(deg, 100, 100);
            ringCtx.beginPath();
            ringCtx.moveTo(center, center);
            ringCtx.arc(center, center, radius + 1, startAngle, endAngle);
            ringCtx.closePath();
            ringCtx.fillStyle = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
            ringCtx.fill();
        }

        ringCtx.restore();
        ringBuilt = true;
    }

    function getTriangleVertices() {
        const r = ringInnerRadius * 0.94;
        const degToRad = deg => (deg * Math.PI) / 180;
        return {
            hueVertex: {
                x: center + Math.cos(degToRad(-90)) * r,
                y: center + Math.sin(degToRad(-90)) * r
            },
            whiteVertex: {
                x: center + Math.cos(degToRad(30)) * r,
                y: center + Math.sin(degToRad(30)) * r
            },
            blackVertex: {
                x: center + Math.cos(degToRad(150)) * r,
                y: center + Math.sin(degToRad(150)) * r
            }
        };
    }

    function getSquareBounds() {
        const half = ringInnerRadius * 0.68;
        return { left: center - half, top: center - half, size: half * 2 };
    }

    function buildInnerCache(hueDeg, currentShape) {
        ensureRingCache();
        innerCtx.clearRect(0, 0, size, size);
        innerCtx.drawImage(ringCache, 0, 0);

        if (currentShape === "triangle") {
            const { hueVertex, whiteVertex, blackVertex } = getTriangleVertices();
            const pureRgb = hsvToRgb(hueDeg, 100, 100);

            innerCtx.save();
            innerCtx.beginPath();
            innerCtx.moveTo(hueVertex.x, hueVertex.y);
            innerCtx.lineTo(whiteVertex.x, whiteVertex.y);
            innerCtx.lineTo(blackVertex.x, blackVertex.y);
            innerCtx.closePath();
            innerCtx.clip();

            const baseGrad = innerCtx.createLinearGradient(whiteVertex.x, whiteVertex.y, hueVertex.x, hueVertex.y);
            baseGrad.addColorStop(0, "#FFFFFF");
            baseGrad.addColorStop(1, `rgb(${pureRgb.r}, ${pureRgb.g}, ${pureRgb.b})`);
            innerCtx.fillStyle = baseGrad;
            innerCtx.fillRect(0, 0, size, size);

            const midHueWhite = {
                x: (hueVertex.x + whiteVertex.x) / 2,
                y: (hueVertex.y + whiteVertex.y) / 2
            };
            const blackGrad = innerCtx.createLinearGradient(midHueWhite.x, midHueWhite.y, blackVertex.x, blackVertex.y);
            blackGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
            blackGrad.addColorStop(1, "#000000");
            innerCtx.fillStyle = blackGrad;
            innerCtx.fillRect(0, 0, size, size);
            innerCtx.restore();
        } else if (currentShape === "square") {
            const { left, top, size: sq } = getSquareBounds();
            const pureRgb = hsvToRgb(hueDeg, 100, 100);

            innerCtx.save();
            innerCtx.beginPath();
            innerCtx.rect(left, top, sq, sq);
            innerCtx.clip();

            const satGrad = innerCtx.createLinearGradient(left, top, left + sq, top);
            satGrad.addColorStop(0, "#FFFFFF");
            satGrad.addColorStop(1, `rgb(${pureRgb.r}, ${pureRgb.g}, ${pureRgb.b})`);
            innerCtx.fillStyle = satGrad;
            innerCtx.fillRect(left, top, sq, sq);

            const valGrad = innerCtx.createLinearGradient(left, top, left, top + sq);
            valGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
            valGrad.addColorStop(1, "#000000");
            innerCtx.fillStyle = valGrad;
            innerCtx.fillRect(left, top, sq, sq);
            innerCtx.restore();
        }

        cachedInnerHue = hueDeg;
    }

    function getEffectiveHue() {
        const anchor = getAnchorHue();
        if (isScrubbing() && anchor !== null) return anchor;
        return getHsv().h;
    }

    function updateAria() {
        const hsv = getHsv();
        const h = Math.round(normalizeHue(hsv.h));
        const s = Math.round(hsv.s);
        const v = Math.round(hsv.v);

        canvas.setAttribute("aria-valuenow", String(h));
        canvas.setAttribute("aria-valuetext", t("selector.canvasValueText", { h, s, v }));
    }

    function draw() {
        const hsv = getHsv();
        ctx.clearRect(0, 0, size, size);

        if (shape === "wheel") {
            const step = isScrubbing() ? 4 : 1;
            const targetBrightness = Math.round(hsv.v / step) * step;
            if (cachedBrightness !== targetBrightness) {
                buildWheel(targetBrightness);
            }

            ctx.save();
            ctx.beginPath();
            ctx.arc(center, center, radius + 0.5 * dpr, 0, Math.PI * 2);
            ctx.clip();
            ctx.drawImage(wheelCache, 0, 0);
            ctx.restore();

            const angle = (hsv.h - 90) * Math.PI / 180;
            const distance = (hsv.s / 100) * radius;
            drawMarker(ctx, center + Math.cos(angle) * distance, center + Math.sin(angle) * distance, dpr);
        } else {
            const shapeHue = getEffectiveHue();
            const roundedHue = Math.round(normalizeHue(shapeHue));
            if (cachedInnerHue !== roundedHue) {
                buildInnerCache(roundedHue, shape);
            }
            ctx.drawImage(innerCache, 0, 0);

            const ringMid = (radius + ringInnerRadius) / 2;
            const hueRad = (shapeHue - 90) * Math.PI / 180;
            drawMarker(ctx, center + Math.cos(hueRad) * ringMid, center + Math.sin(hueRad) * ringMid, dpr);

            if (shape === "triangle") {
                const { hueVertex, whiteVertex, blackVertex } = getTriangleVertices();
                const s = hsv.s / 100;
                const v = hsv.v / 100;
                const wHue = v * s;
                const wWhite = v * (1 - s);
                const wBlack = 1 - v;
                drawMarker(
                    ctx,
                    wHue * hueVertex.x + wWhite * whiteVertex.x + wBlack * blackVertex.x,
                    wHue * hueVertex.y + wWhite * whiteVertex.y + wBlack * blackVertex.y,
                    dpr
                );
            } else {
                const { left, top, size: sq } = getSquareBounds();
                drawMarker(ctx, left + (hsv.s / 100) * sq, top + (1 - hsv.v / 100) * sq, dpr);
            }
        }

        updateAria();
    }

    function scheduleDraw() {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
            rafId = 0;
            draw();
        });
    }

    function pointInTriangle(px, py, a, b, c) {
        const area = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
        const wA = ((b.y - c.y) * (px - c.x) + (c.x - b.x) * (py - c.y)) / area;
        const wB = ((c.y - a.y) * (px - c.x) + (a.x - c.x) * (py - c.y)) / area;
        const wC = 1 - wA - wB;
        return { wA, wB, wC };
    }

    function selectPosition(event, isInitialPress = false) {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        const x = (event.clientX - rect.left) * (size / rect.width);
        const y = (event.clientY - rect.top) * (size / rect.height);
        const dx = x - center;
        const dy = y - center;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const next = { ...getHsv() };

        if (shape === "wheel") {
            const clampedDist = clamp(distance, 0, radius);
            next.s = clamp((clampedDist / radius) * 100, 0, 100);
            next.h = (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360) % 360;
        } else {
            if (isInitialPress) {
                dragTarget = distance >= ringInnerRadius ? "ring" : "inner";
            }

            if (dragTarget === "ring") {
                next.h = (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360) % 360;
            } else if (shape === "triangle") {
                const { hueVertex, whiteVertex, blackVertex } = getTriangleVertices();
                let { wA, wB, wC } = pointInTriangle(x, y, hueVertex, whiteVertex, blackVertex);
                wA = Math.max(0, wA);
                wB = Math.max(0, wB);
                wC = Math.max(0, wC);
                const sum = wA + wB + wC || 1;
                wA /= sum;
                wB /= sum;
                wC /= sum;

                const v = clamp(wA + wB, 0, 1);
                next.v = v * 100;
                next.s = v <= 0.0001 ? next.s : clamp((wA / v) * 100, 0, 100);
            } else {
                const { left, top, size: sq } = getSquareBounds();
                next.s = clamp(((x - left) / sq) * 100, 0, 100);
                next.v = clamp((1 - (y - top) / sq) * 100, 0, 100);
            }
        }

        onPick(next);
    }

    canvas.addEventListener("pointerdown", event => {
        dragTarget = shape === "wheel" ? "wheel" : null;
        canvas.setPointerCapture(event.pointerId);
        selectPosition(event, true);
    });

    canvas.addEventListener("pointermove", event => {
        if (dragTarget) selectPosition(event, false);
    });

    const stopDrag = () => {
        if (!dragTarget) return;
        dragTarget = null;
        cachedBrightness = null;
        scheduleDraw();
    };

    canvas.addEventListener("pointerup", stopDrag);
    canvas.addEventListener("pointercancel", stopDrag);

    canvas.addEventListener("keydown", event => {
        const hueStep = event.shiftKey ? 10 : 1;
        const next = { ...getHsv() };

        if (event.key === "ArrowRight") next.h = normalizeHue(next.h + hueStep);
        else if (event.key === "ArrowLeft") next.h = normalizeHue(next.h - hueStep);
        else if (event.key === "ArrowUp") next.s = clamp(next.s + 1, 0, 100);
        else if (event.key === "ArrowDown") next.s = clamp(next.s - 1, 0, 100);
        else return;

        event.preventDefault();
        onPick(next);
    });

    buildPolarLut();

    return {
        size,
        dpr,
        draw,
        scheduleDraw,
        setShape(nextShape) {
            shape = nextShape;
            cachedInnerHue = null;
            scheduleDraw();
        },
        getShape() {
            return shape;
        },
        invalidateInnerCache() {
            cachedInnerHue = null;
        }
    };
}
