import {
    hexToRgb,
    rgbToHex,
    rgbToHsl,
    hslToRgb,
    rgbToHsv,
    hsvToRgb,
    rgbToCmyk,
    cmykToRgb,
    getTonalScale,
    getHarmonies,
    getRelativeLuminanceFromRgb,
    getContrastRatio
} from "./color.js";
import { initPalettesController } from "./palettes.js";

// ==========================================
// DOM REFERENCES
// ==========================================

const INITIAL_HEX = "#FFFFFF";

const elements = {
    navStudioBtn: document.getElementById("navStudioBtn"),
    navPalettesBtn: document.getElementById("navPalettesBtn"),
    studioView: document.getElementById("studioView"),
    palettesView: document.getElementById("palettesView"),
    floatingInspector: document.getElementById("floatingInspector"),

    hexInput: document.getElementById("hexInput"),
    rgbInput: document.getElementById("rgbInput"),
    hslInput: document.getElementById("hslInput"),
    hsvInput: document.getElementById("hsvInput"),
    cmykInput: document.getElementById("cmykInput"),

    colorPreview: document.getElementById("colorPreview"),
    currentHex: document.getElementById("currentHex"),
    fabColorDot: document.getElementById("fabColorDot"),

    wheel: document.getElementById("colorWheel"),

    basePickerBtn: document.getElementById("basePickerBtn"),
    basePickerPopover: document.getElementById("basePickerPopover"),
    basePickerCloseBtn: document.getElementById("basePickerCloseBtn"),

    tonalScaleCount: document.getElementById("tonalScaleCount"),

    brightnessSlider: document.getElementById("brightnessSlider"),
    brightnessValue: document.getElementById("brightnessValue"),

    inspectorPanel: document.getElementById("inspectorPanel"),
    inspectorFab: document.getElementById("inspectorFab"),
    inspectorCloseBtn: document.getElementById("inspectorCloseBtn"),

    luminanceValue: document.getElementById("luminanceValue"),
    whiteContrast: document.getElementById("whiteContrast"),
    blackContrast: document.getElementById("blackContrast")
};

for (const [name, element] of Object.entries(elements)) {
    if (!element) {
        throw new Error(`Arcobaleno: Missing HTML element: ${name}`);
    }
}

// ==========================================
// COLOR WHEEL STATE (HiDPI + LUT)
// ==========================================

const wheel = elements.wheel;
const ctx = wheel.getContext("2d");

if (!ctx) {
    throw new Error("Arcobaleno: Could not initialize the color wheel canvas.");
}

const BASE_WHEEL_SIZE = 320;
const DPR = Math.min(window.devicePixelRatio || 1, 2);
const wheelSize = Math.round(BASE_WHEEL_SIZE * DPR);

wheel.width = wheelSize;
wheel.height = wheelSize;

const wheelCenter = wheelSize / 2;
const wheelRadius = wheelCenter - 8 * DPR;

const wheelCache = document.createElement("canvas");
wheelCache.width = wheelSize;
wheelCache.height = wheelSize;

const cacheCtx = wheelCache.getContext("2d");

const pixelCount = wheelSize * wheelSize;
const lutSector = new Float32Array(pixelCount);
const lutSat = new Float32Array(pixelCount);
const lutAlpha = new Uint8Array(pixelCount);

function buildPolarLut() {
    const feather = 1.15 * DPR;

    for (let y = 0; y < wheelSize; y++) {
        const dy = y + 0.5 - wheelCenter;
        const dy2 = dy * dy;

        for (let x = 0; x < wheelSize; x++) {
            const dx = x + 0.5 - wheelCenter;
            const distance = Math.sqrt(dx * dx + dy2);
            const idx = y * wheelSize + x;

            if (distance > wheelRadius + feather) {
                lutAlpha[idx] = 0;
                continue;
            }

            const aa = clamp(
                (wheelRadius + feather * 0.5 - distance) / feather,
                0,
                1
            );

            lutAlpha[idx] = Math.round(aa * 255);
            lutSat[idx] = clamp(distance / wheelRadius, 0, 1);

            const hue = (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360) % 360;
            lutSector[idx] = hue / 60;
        }
    }
}

let currentHex = INITIAL_HEX;
let currentHSV = {
    h: 254,
    s: 60,
    v: 84
};

let cachedBrightness = null;
let wheelDragging = false;
let brightnessScrubbing = false;
let palettesController = null;

// ==========================================
// UTILITIES
// ==========================================

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function normalizeHue(degrees) {
    return ((degrees % 360) + 360) % 360;
}

function parseValues(input, count) {
    const values = input
        .trim()
        .replace(/%/g, "")
        .split(/[\s,;]+/)
        .filter(Boolean)
        .map(Number);

    if (
        values.length !== count ||
        values.some(value => !Number.isFinite(value))
    ) {
        return null;
    }

    return values;
}

function rgbObjectToHex(rgb) {
    return rgbToHex(rgb.r, rgb.g, rgb.b);
}

function setInvalid(input, isInvalid) {
    input.setAttribute("aria-invalid", isInvalid ? "true" : "false");
}

function drawMarker(targetCtx, x, y) {
    targetCtx.beginPath();
    targetCtx.arc(x, y, 9.5 * DPR, 0, Math.PI * 2);
    targetCtx.strokeStyle = "#FFFFFF";
    targetCtx.lineWidth = 3.5 * DPR;
    targetCtx.stroke();

    targetCtx.beginPath();
    targetCtx.arc(x, y, 5 * DPR, 0, Math.PI * 2);
    targetCtx.strokeStyle = "#17191f";
    targetCtx.lineWidth = 2 * DPR;
    targetCtx.stroke();
}

// ==========================================
// VIEW SWITCHING (NO PAGE RELOAD)
// ==========================================

function setActiveView(viewName) {
    const isPalettes = viewName === "palettes";

    elements.studioView.hidden = isPalettes;
    elements.palettesView.hidden = !isPalettes;
    elements.floatingInspector.hidden = isPalettes;

    elements.navStudioBtn.classList.toggle("active", !isPalettes);
    elements.navPalettesBtn.classList.toggle("active", isPalettes);

    if (!isPalettes) {
        elements.navStudioBtn.setAttribute("aria-current", "page");
        elements.navPalettesBtn.removeAttribute("aria-current");
        drawWheel();
    } else {
        elements.navPalettesBtn.setAttribute("aria-current", "page");
        elements.navStudioBtn.removeAttribute("aria-current");
        setBasePickerOpen(false);
        setInspectorOpen(false);
        palettesController?.onShow();
    }
}

elements.navStudioBtn.addEventListener("click", () => setActiveView("studio"));
elements.navPalettesBtn.addEventListener("click", () => setActiveView("palettes"));

// ==========================================
// FLOATING POPOVERS (BASE PICKS + INSPECTOR)
// ==========================================

function setBasePickerOpen(isOpen) {
    elements.basePickerPopover.hidden = !isOpen;
    elements.basePickerBtn.setAttribute("aria-expanded", String(isOpen));
}

function setInspectorOpen(isOpen) {
    elements.inspectorPanel.hidden = !isOpen;
    elements.inspectorFab.setAttribute("aria-expanded", String(isOpen));
}

elements.basePickerBtn.addEventListener("click", () => {
    setBasePickerOpen(elements.basePickerPopover.hidden);
});

elements.basePickerCloseBtn.addEventListener("click", () => {
    setBasePickerOpen(false);
});

elements.inspectorFab.addEventListener("click", () => {
    setInspectorOpen(elements.inspectorPanel.hidden);
});

elements.inspectorCloseBtn.addEventListener("click", () => {
    setInspectorOpen(false);
});

document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    if (!elements.basePickerPopover.hidden) {
        setBasePickerOpen(false);
    }
    if (!elements.inspectorPanel.hidden) {
        setInspectorOpen(false);
    }
});

document.addEventListener("click", event => {
    if (
        !elements.basePickerPopover.hidden &&
        !elements.basePickerPopover.contains(event.target) &&
        !elements.basePickerBtn.contains(event.target)
    ) {
        setBasePickerOpen(false);
    }

    if (
        !elements.inspectorPanel.hidden &&
        !elements.inspectorPanel.contains(event.target) &&
        !elements.inspectorFab.contains(event.target)
    ) {
        setInspectorOpen(false);
    }
});

// ==========================================
// FIXED BASE COLOR PICKS
// ==========================================

document.querySelectorAll("[data-base-hex]").forEach(button => {
    button.addEventListener("click", () => {
        const hex = button.dataset.baseHex;
        if (hex) {
            updateColor(hex);
            setBasePickerOpen(false);
        }
    });
});

// ==========================================
// COLOR WHEEL RENDERING
// ==========================================

function buildWheel(brightnessValue) {
    const image = cacheCtx.createImageData(wheelSize, wheelSize);
    const pixels = image.data;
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

    cacheCtx.putImageData(image, 0, 0);
    cachedBrightness = brightnessValue;
}

function drawWheel() {
    const targetBrightness = brightnessScrubbing
        ? Math.round(currentHSV.v / 2) * 2
        : currentHSV.v;

    if (cachedBrightness !== targetBrightness) {
        buildWheel(targetBrightness);
    }

    ctx.clearRect(0, 0, wheelSize, wheelSize);

    ctx.save();
    ctx.beginPath();
    ctx.arc(wheelCenter, wheelCenter, wheelRadius + 0.5 * DPR, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(wheelCache, 0, 0);
    ctx.restore();

    const angle = (currentHSV.h - 90) * Math.PI / 180;
    const distance = (currentHSV.s / 100) * wheelRadius;
    const x = wheelCenter + Math.cos(angle) * distance;
    const y = wheelCenter + Math.sin(angle) * distance;

    drawMarker(ctx, x, y);
    updateWheelAria();
}

function updateWheelAria() {
    const h = Math.round(normalizeHue(currentHSV.h));
    const s = Math.round(currentHSV.s);
    const v = Math.round(currentHSV.v);

    wheel.setAttribute("aria-valuenow", String(h));
    wheel.setAttribute(
        "aria-valuetext",
        `${h} degrees hue, ${s}% saturation, ${v}% value`
    );
}

// ==========================================
// COLOR WHEEL INTERACTION
// ==========================================

function selectWheelPosition(event) {
    const rect = wheel.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const scaleX = wheelSize / rect.width;
    const scaleY = wheelSize / rect.height;

    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;

    const dx = x - wheelCenter;
    const dy = y - wheelCenter;

    const rawDistance = Math.sqrt(dx * dx + dy * dy);
    const distance = clamp(rawDistance, 0, wheelRadius);

    currentHSV.s = clamp((distance / wheelRadius) * 100, 0, 100);
    currentHSV.h = (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360) % 360;

    const rgb = hsvToRgb(currentHSV.h, currentHSV.s, currentHSV.v);
    updateColor(rgbObjectToHex(rgb));
}

wheel.addEventListener("pointerdown", event => {
    wheelDragging = true;
    wheel.setPointerCapture(event.pointerId);
    selectWheelPosition(event);
});

wheel.addEventListener("pointermove", event => {
    if (wheelDragging) {
        selectWheelPosition(event);
    }
});

const stopWheelDrag = () => {
    if (!wheelDragging) return;
    wheelDragging = false;
    drawWheel();
};

wheel.addEventListener("pointerup", stopWheelDrag);
wheel.addEventListener("pointercancel", stopWheelDrag);

wheel.addEventListener("keydown", event => {
    const hueStep = event.shiftKey ? 10 : 1;
    const saturationStep = 1;

    if (event.key === "ArrowRight") {
        currentHSV.h = normalizeHue(currentHSV.h + hueStep);
    } else if (event.key === "ArrowLeft") {
        currentHSV.h = normalizeHue(currentHSV.h - hueStep);
    } else if (event.key === "ArrowUp") {
        currentHSV.s = clamp(currentHSV.s + saturationStep, 0, 100);
    } else if (event.key === "ArrowDown") {
        currentHSV.s = clamp(currentHSV.s - saturationStep, 0, 100);
    } else {
        return;
    }

    event.preventDefault();

    const rgb = hsvToRgb(currentHSV.h, currentHSV.s, currentHSV.v);
    updateColor(rgbObjectToHex(rgb));
});

// ==========================================
// TONAL SCALE & HARMONY PALETTES
// ==========================================

function renderPalette(elementId, colors, unitLabel = "COLORS") {
    const container = document.getElementById(elementId);

    if (!container) {
        console.error(`Arcobaleno: Missing palette: ${elementId}`);
        return;
    }

    const card = container.closest(".harmony-card");
    const countLabel = card?.querySelector(".harmony-heading span");
    if (countLabel) {
        countLabel.textContent = `${colors.length} ${unitLabel}`;
    }

    container.replaceChildren();

    const fragment = document.createDocumentFragment();

    colors.forEach((color, index) => {
        const swatch = document.createElement("button");
        swatch.className = "palette-swatch";
        swatch.type = "button";
        swatch.title = `${color} — Click to select`;
        swatch.setAttribute("aria-label", `Select ${color}, color ${index + 1}`);

        const colorBlock = document.createElement("span");
        colorBlock.className = "swatch-color";
        colorBlock.style.backgroundColor = color;

        const hexLabel = document.createElement("span");
        hexLabel.className = "swatch-hex";
        hexLabel.textContent = color;

        swatch.append(colorBlock, hexLabel);

        swatch.addEventListener("click", () => {
            updateColor(color);
        });

        fragment.appendChild(swatch);
    });

    container.appendChild(fragment);
}

function updateTonalScale(hex) {
    const tones = getTonalScale(hex, 10);
    renderPalette("tonalScale", tones, "TONES");
}

function updateHarmonies(hex) {
    const harmonies = getHarmonies(hex);

    renderPalette("complementary", harmonies.complementary);
    renderPalette("analogous", harmonies.analogous);
    renderPalette("triadic", harmonies.triadic);
    renderPalette("splitComplementary", harmonies.splitComplementary);
    renderPalette("tetradic", harmonies.tetradic);
}

// ==========================================
// COLOR ANALYSIS
// ==========================================

function updateAnalysis(rgb, hex) {
    const luminance = getRelativeLuminanceFromRgb(rgb);
    const whiteRatio = getContrastRatio(hex, "#FFFFFF");
    const blackRatio = getContrastRatio(hex, "#000000");

    elements.luminanceValue.textContent = luminance.toFixed(4);
    elements.whiteContrast.textContent = `${whiteRatio.toFixed(2)}:1`;
    elements.blackContrast.textContent = `${blackRatio.toFixed(2)}:1`;
}

// ==========================================
// CENTRAL COLOR UPDATE
// ==========================================

function updateColor(hex, { syncPalettes = true } = {}) {
    const rgb = hexToRgb(hex);
    if (!rgb) return false;

    const normalizedHex = rgbToHex(rgb.r, rgb.g, rgb.b);
    currentHex = normalizedHex;

    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    const nextHSV = rgbToHsv(rgb.r, rgb.g, rgb.b);

    // Preserve previous hue on achromatic colors so the marker doesn't jump to 0 deg.
    if (nextHSV.s === 0) {
        nextHSV.h = currentHSV.h;
    }
    currentHSV = nextHSV;

    const cmyk = rgbToCmyk(rgb.r, rgb.g, rgb.b);

    setInvalid(elements.hexInput, false);
    setInvalid(elements.rgbInput, false);
    setInvalid(elements.hslInput, false);
    setInvalid(elements.hsvInput, false);
    setInvalid(elements.cmykInput, false);

    elements.hexInput.value = normalizedHex;
    elements.rgbInput.value = [rgb.r, rgb.g, rgb.b].join(", ");
    elements.hslInput.value = [
        Math.round(hsl.h),
        Math.round(hsl.s),
        Math.round(hsl.l)
    ].join(", ");
    elements.hsvInput.value = [
        Math.round(currentHSV.h),
        Math.round(currentHSV.s),
        Math.round(currentHSV.v)
    ].join(", ");
    elements.cmykInput.value = [
        Math.round(cmyk.c),
        Math.round(cmyk.m),
        Math.round(cmyk.y),
        Math.round(cmyk.k)
    ].join(", ");

    elements.colorPreview.style.backgroundColor = normalizedHex;
    elements.fabColorDot.style.backgroundColor = normalizedHex;
    elements.currentHex.textContent = normalizedHex;

    const roundedV = Math.round(currentHSV.v);
    elements.brightnessSlider.value = roundedV;
    elements.brightnessValue.textContent = `${roundedV}%`;

    if (syncPalettes) {
        palettesController?.setHex(normalizedHex);
    }

    drawWheel();
    updateTonalScale(normalizedHex);
    updateHarmonies(normalizedHex);
    updateAnalysis(rgb, normalizedHex);

    return true;
}

// ==========================================
// INPUT EVENT LISTENERS
// ==========================================

elements.hexInput.addEventListener("change", event => {
    let value = event.target.value.trim();
    if (!value.startsWith("#")) value = "#" + value;

    if (!updateColor(value)) {
        setInvalid(elements.hexInput, true);
        updateColor(currentHex);
    }
});

elements.rgbInput.addEventListener("change", event => {
    const values = parseValues(event.target.value, 3);
    if (!values || values.some(v => v < 0 || v > 255)) {
        setInvalid(elements.rgbInput, true);
        updateColor(currentHex);
        return;
    }
    updateColor(rgbToHex(...values));
});

elements.hslInput.addEventListener("change", event => {
    const values = parseValues(event.target.value, 3);
    if (
        !values ||
        values[0] < 0 || values[0] > 360 ||
        values[1] < 0 || values[1] > 100 ||
        values[2] < 0 || values[2] > 100
    ) {
        setInvalid(elements.hslInput, true);
        updateColor(currentHex);
        return;
    }
    updateColor(rgbObjectToHex(hslToRgb(...values)));
});

elements.hsvInput.addEventListener("change", event => {
    const values = parseValues(event.target.value, 3);
    if (
        !values ||
        values[0] < 0 || values[0] > 360 ||
        values[1] < 0 || values[1] > 100 ||
        values[2] < 0 || values[2] > 100
    ) {
        setInvalid(elements.hsvInput, true);
        updateColor(currentHex);
        return;
    }
    updateColor(rgbObjectToHex(hsvToRgb(...values)));
});

elements.cmykInput.addEventListener("change", event => {
    const values = parseValues(event.target.value, 4);
    if (!values || values.some(v => v < 0 || v > 100)) {
        setInvalid(elements.cmykInput, true);
        updateColor(currentHex);
        return;
    }
    updateColor(rgbObjectToHex(cmykToRgb(...values)));
});

elements.brightnessSlider.addEventListener("input", event => {
    brightnessScrubbing = true;
    currentHSV.v = clamp(Number(event.target.value), 0, 100);
    const rgb = hsvToRgb(currentHSV.h, currentHSV.s, currentHSV.v);
    updateColor(rgbObjectToHex(rgb));
});

elements.brightnessSlider.addEventListener("change", () => {
    brightnessScrubbing = false;
    drawWheel();
});

// ==========================================
// COPY BUTTONS
// ==========================================

document.querySelectorAll("[data-copy]").forEach(button => {
    button.addEventListener("click", async () => {
        const input = document.getElementById(button.dataset.copy);
        if (!input) return;

        try {
            await navigator.clipboard.writeText(input.value);
            button.textContent = "Copied!";
            setTimeout(() => {
                button.textContent = "Copy";
            }, 1200);
        } catch (error) {
            console.error("Clipboard error:", error);
            button.textContent = "Copy failed";
        }
    });
});

// ==========================================
// INITIALIZE APPLICATION
// ==========================================

console.log("Arcobaleno Color Laboratory initialized.");
buildPolarLut();
palettesController = initPalettesController({
    canvasSize: wheelSize,
    dpr: DPR,
    initialHex: INITIAL_HEX,
    onSelectColor: hex => updateColor(hex, { syncPalettes: false })
});
updateColor(INITIAL_HEX);
setActiveView("studio");
