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

// ==========================================
// DOM REFERENCES
// ==========================================

const INITIAL_HEX = "#7656D6";

const elements = {
    hexInput: document.getElementById("hexInput"),
    rgbInput: document.getElementById("rgbInput"),
    hslInput: document.getElementById("hslInput"),
    hsvInput: document.getElementById("hsvInput"),
    cmykInput: document.getElementById("cmykInput"),

    colorPreview: document.getElementById("colorPreview"),
    paletteColorPreview: document.getElementById("paletteColorPreview"),
    currentHex: document.getElementById("currentHex"),
    paletteCurrentHex: document.getElementById("paletteCurrentHex"),
    fabColorDot: document.getElementById("fabColorDot"),

    selectorTitle: document.getElementById("selectorTitle"),
    wheelHostStudio: document.getElementById("wheelHostStudio"),
    wheelHostPopover: document.getElementById("wheelHostPopover"),
    wheel: document.getElementById("colorWheel"),

    imagePickerPanel: document.getElementById("imagePickerPanel"),
    imagePickerCanvas: document.getElementById("imagePickerCanvas"),
    imageEmptyState: document.getElementById("imageEmptyState"),
    imageEmptyMessage: document.getElementById("imageEmptyMessage"),
    imageUploadInput: document.getElementById("imageUploadInput"),
    chooseImageBtn: document.getElementById("chooseImageBtn"),
    clearImageBtn: document.getElementById("clearImageBtn"),

    basePickerBtn: document.getElementById("basePickerBtn"),
    basePickerPopover: document.getElementById("basePickerPopover"),
    basePickerCloseBtn: document.getElementById("basePickerCloseBtn"),

    tonalScaleCount: document.getElementById("tonalScaleCount"),

    indexedPaletteSection: document.getElementById("indexedPaletteSection"),
    indexedPaletteTitle: document.getElementById("indexedPaletteTitle"),
    indexedPaletteMeta: document.getElementById("indexedPaletteMeta"),
    indexedPaletteGrid: document.getElementById("indexedPaletteGrid"),
    exportMenuWrapper: document.getElementById("exportMenuWrapper"),
    exportPaletteBtn: document.getElementById("exportPaletteBtn"),
    exportFormatPopover: document.getElementById("exportFormatPopover"),

    paletteEditBtn: document.getElementById("paletteEditBtn"),
    paletteEditBar: document.getElementById("paletteEditBar"),
    paletteEditStatus: document.getElementById("paletteEditStatus"),
    editSelectAllBtn: document.getElementById("editSelectAllBtn"),
    editClearSelBtn: document.getElementById("editClearSelBtn"),
    editReplaceBtn: document.getElementById("editReplaceBtn"),
    editMoveBtn: document.getElementById("editMoveBtn"),
    editToneBtn: document.getElementById("editToneBtn"),
    editDeleteBtn: document.getElementById("editDeleteBtn"),
    savePaletteEditsBtn: document.getElementById("savePaletteEditsBtn"),
    cancelPaletteEditsBtn: document.getElementById("cancelPaletteEditsBtn"),

    paletteToolPopover: document.getElementById("paletteToolPopover"),
    paletteToolTitle: document.getElementById("paletteToolTitle"),
    paletteToolCloseBtn: document.getElementById("paletteToolCloseBtn"),
    driftControls: document.getElementById("driftControls"),
    driftHueSlider: document.getElementById("driftHueSlider"),
    driftHueValue: document.getElementById("driftHueValue"),
    driftSatSlider: document.getElementById("driftSatSlider"),
    driftSatValue: document.getElementById("driftSatValue"),
    driftLightSlider: document.getElementById("driftLightSlider"),
    driftLightValue: document.getElementById("driftLightValue"),

    brightnessControl: document.getElementById("brightnessControl"),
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

const DEFAULT_EMPTY_MESSAGE = "Load a local image, .act table, or .gpl palette to inspect colors.";

const navButtons = Array.from(document.querySelectorAll("[data-view]"));
const viewPanels = Array.from(document.querySelectorAll("[data-view-panel]"));
const shapeButtons = Array.from(document.querySelectorAll("[data-wheel-shape]"));
const exportOptionButtons = Array.from(document.querySelectorAll("[data-export-format]"));

// ==========================================
// COLOR SELECTOR STATE (HiDPI + LUT)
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
const ringInnerRadius = wheelRadius * 0.78;

const wheelCache = document.createElement("canvas");
wheelCache.width = wheelSize;
wheelCache.height = wheelSize;
const cacheCtx = wheelCache.getContext("2d");

const innerCache = document.createElement("canvas");
innerCache.width = wheelSize;
innerCache.height = wheelSize;
const innerCtx = innerCache.getContext("2d");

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

let wheelShape = "wheel"; // "wheel" | "triangle" | "square"
let cachedBrightness = null;
let cachedInnerHue = null;
let wheelDragTarget = null; // null | "wheel" | "ring" | "inner"
let brightnessScrubbing = false;
let scrubAnchorHue = null;

// ==========================================
// IMAGE PICKER & PALETTE EDITOR STATE
// ==========================================

const imageCanvas = elements.imagePickerCanvas;
const imageCtx = imageCanvas.getContext("2d");

imageCanvas.width = wheelSize;
imageCanvas.height = wheelSize;

const imageCache = document.createElement("canvas");
imageCache.width = wheelSize;
imageCache.height = wheelSize;
const imageCacheCtx = imageCache.getContext("2d");

let activeView = "studio";
let imageLoaded = false;
let imageDragging = false;
let imageDrawRect = { x: 0, y: 0, width: wheelSize, height: wheelSize };
let imageCursor = { x: 0.5, y: 0.5 };
let indexedPaletteColors = [];
let loadedPaletteName = "Arcobaleno Palette";

// Editor state
let isEditingPalette = false;
let draftPaletteColors = [];
let selectedIndices = new Set();
let lastSelectedIndex = null;
let moveArmed = false;
let activeTool = null; // null | "replace-single" | "replace-batch" | "tone-batch"
let toolSnapshot = null; // Map<index, hex>
let dragState = null; // { indices, startX, startY, active, dropIndex }
let suppressNextClick = false;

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
// IN-APP VIEW SWITCHING
// ==========================================

function setActiveView(viewName, { syncHash = true } = {}) {
    const validViews = new Set(viewPanels.map(panel => panel.dataset.viewPanel));
    const targetView = validViews.has(viewName) ? viewName : "studio";
    activeView = targetView;

    if (targetView !== "palettes" && isEditingPalette) {
        exitPaletteEditMode({ discard: true });
    }

    viewPanels.forEach(panel => {
        panel.hidden = panel.dataset.viewPanel !== targetView;
    });

    navButtons.forEach(button => {
        const isActive = button.dataset.view === targetView;
        button.classList.toggle("active", isActive);
        button.setAttribute("aria-current", isActive ? "page" : "false");
    });

    setBasePickerOpen(false);
    setExportPopoverOpen(false);

    if (syncHash) {
        const nextHash = `#view=${targetView}`;
        if (window.location.hash !== nextHash) {
            history.replaceState(null, "", nextHash);
        }
    }

    if (targetView === "studio") {
        mountWheelTo("studio");
        drawWheel();
    } else if (targetView === "palettes" && imageLoaded) {
        drawImagePicker();
    }

    window.scrollTo({ top: 0, behavior: "instant" });
}

navButtons.forEach(button => {
    button.addEventListener("click", () => {
        setActiveView(button.dataset.view);
    });
});

window.addEventListener("hashchange", () => {
    const match = window.location.hash.match(/^#view=(studio|palettes|reference)$/);
    if (match) {
        setActiveView(match[1], { syncHash: false });
    }
});

// ==========================================
// FLOATING POPOVERS (BASE PICKS + INSPECTOR + EXPORT)
// ==========================================

function setBasePickerOpen(isOpen) {
    elements.basePickerPopover.hidden = !isOpen;
    elements.basePickerBtn.setAttribute("aria-expanded", String(isOpen));
}

function setInspectorOpen(isOpen) {
    elements.inspectorPanel.hidden = !isOpen;
    elements.inspectorFab.setAttribute("aria-expanded", String(isOpen));
}

function setExportPopoverOpen(isOpen) {
    elements.exportFormatPopover.hidden = !isOpen;
    elements.exportPaletteBtn.setAttribute("aria-expanded", String(isOpen));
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

elements.exportPaletteBtn.addEventListener("click", event => {
    event.stopPropagation();
    if (indexedPaletteColors.length === 0 || isEditingPalette) return;
    setExportPopoverOpen(elements.exportFormatPopover.hidden);
});

document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    if (activeTool) {
        closePaletteTool();
        return;
    }
    if (moveArmed) {
        moveArmed = false;
        updateEditToolbarState();
        return;
    }
    if (!elements.exportFormatPopover.hidden) {
        setExportPopoverOpen(false);
    }
    if (!elements.basePickerPopover.hidden) {
        setBasePickerOpen(false);
    }
    if (!elements.inspectorPanel.hidden) {
        setInspectorOpen(false);
    }
});

document.addEventListener("click", event => {
    if (
        !elements.exportFormatPopover.hidden &&
        !elements.exportFormatPopover.contains(event.target) &&
        !elements.exportPaletteBtn.contains(event.target)
    ) {
        setExportPopoverOpen(false);
    }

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
// WHEEL SHAPE SWITCHING & HOST RELOCATION
// ==========================================

function mountWheelTo(target) {
    const host = target === "popover" ? elements.wheelHostPopover : elements.wheelHostStudio;
    if (wheel.parentElement !== host) {
        host.append(wheel, elements.brightnessControl);
    }
    elements.wheelHostPopover.hidden = target !== "popover";
    drawWheel();
}

function setWheelShape(shape) {
    wheelShape = shape;
    cachedInnerHue = null;

    shapeButtons.forEach(btn => {
        const isActive = btn.dataset.wheelShape === shape;
        btn.classList.toggle("active", isActive);
        btn.setAttribute("aria-pressed", String(isActive));
    });

    if (shape === "wheel") {
        elements.selectorTitle.textContent = "Color wheel";
    } else if (shape === "triangle") {
        elements.selectorTitle.textContent = "Color triangle";
    } else {
        elements.selectorTitle.textContent = "Color square";
    }

    drawWheel();
}

shapeButtons.forEach(btn => {
    btn.addEventListener("click", () => {
        setWheelShape(btn.dataset.wheelShape);
    });
});

// ==========================================
// COLOR WHEEL & SHAPE RENDERING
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

function drawHueRing(targetCtx) {
    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.arc(wheelCenter, wheelCenter, wheelRadius, 0, Math.PI * 2);
    targetCtx.arc(wheelCenter, wheelCenter, ringInnerRadius, 0, Math.PI * 2, true);
    targetCtx.clip();

    const segments = 360;
    for (let deg = 0; deg < segments; deg++) {
        const startAngle = ((deg - 0.6) - 90) * Math.PI / 180;
        const endAngle = ((deg + 0.6) - 90) * Math.PI / 180;
        const rgb = hsvToRgb(deg, 100, 100);
        targetCtx.beginPath();
        targetCtx.moveTo(wheelCenter, wheelCenter);
        targetCtx.arc(wheelCenter, wheelCenter, wheelRadius + 1, startAngle, endAngle);
        targetCtx.closePath();
        targetCtx.fillStyle = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
        targetCtx.fill();
    }

    targetCtx.restore();
}

function getTriangleVertices(hueDeg) {
    const baseAngle = (hueDeg - 90) * Math.PI / 180;
    const r = ringInnerRadius * 0.94;
    const hueVertex = {
        x: wheelCenter + Math.cos(baseAngle) * r,
        y: wheelCenter + Math.sin(baseAngle) * r
    };
    const whiteVertex = {
        x: wheelCenter + Math.cos(baseAngle + (Math.PI * 2) / 3) * r,
        y: wheelCenter + Math.sin(baseAngle + (Math.PI * 2) / 3) * r
    };
    const blackVertex = {
        x: wheelCenter + Math.cos(baseAngle - (Math.PI * 2) / 3) * r,
        y: wheelCenter + Math.sin(baseAngle - (Math.PI * 2) / 3) * r
    };
    return { hueVertex, whiteVertex, blackVertex };
}

function getSquareBounds() {
    const half = ringInnerRadius * 0.68;
    return {
        left: wheelCenter - half,
        top: wheelCenter - half,
        size: half * 2
    };
}

function buildInnerCache(hueDeg, shape) {
    innerCtx.clearRect(0, 0, wheelSize, wheelSize);
    drawHueRing(innerCtx);

    if (shape === "triangle") {
        const { hueVertex, whiteVertex, blackVertex } = getTriangleVertices(hueDeg);
        const pureRgb = hsvToRgb(hueDeg, 100, 100);

        innerCtx.save();
        innerCtx.beginPath();
        innerCtx.moveTo(hueVertex.x, hueVertex.y);
        innerCtx.lineTo(whiteVertex.x, whiteVertex.y);
        innerCtx.lineTo(blackVertex.x, blackVertex.y);
        innerCtx.closePath();
        innerCtx.clip();

        const baseGrad = innerCtx.createLinearGradient(
            whiteVertex.x,
            whiteVertex.y,
            hueVertex.x,
            hueVertex.y
        );
        baseGrad.addColorStop(0, "#FFFFFF");
        baseGrad.addColorStop(1, `rgb(${pureRgb.r}, ${pureRgb.g}, ${pureRgb.b})`);
        innerCtx.fillStyle = baseGrad;
        innerCtx.fillRect(0, 0, wheelSize, wheelSize);

        const midHueWhite = {
            x: (hueVertex.x + whiteVertex.x) / 2,
            y: (hueVertex.y + whiteVertex.y) / 2
        };
        const blackGrad = innerCtx.createLinearGradient(
            midHueWhite.x,
            midHueWhite.y,
            blackVertex.x,
            blackVertex.y
        );
        blackGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
        blackGrad.addColorStop(1, "#000000");
        innerCtx.fillStyle = blackGrad;
        innerCtx.fillRect(0, 0, wheelSize, wheelSize);
        innerCtx.restore();
    } else if (shape === "square") {
        const { left, top, size } = getSquareBounds();
        const pureRgb = hsvToRgb(hueDeg, 100, 100);

        innerCtx.save();
        innerCtx.beginPath();
        innerCtx.rect(left, top, size, size);
        innerCtx.clip();

        const satGrad = innerCtx.createLinearGradient(left, top, left + size, top);
        satGrad.addColorStop(0, "#FFFFFF");
        satGrad.addColorStop(1, `rgb(${pureRgb.r}, ${pureRgb.g}, ${pureRgb.b})`);
        innerCtx.fillStyle = satGrad;
        innerCtx.fillRect(left, top, size, size);

        const valGrad = innerCtx.createLinearGradient(left, top, left, top + size);
        valGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
        valGrad.addColorStop(1, "#000000");
        innerCtx.fillStyle = valGrad;
        innerCtx.fillRect(left, top, size, size);
        innerCtx.restore();
    }

    cachedInnerHue = hueDeg;
}

function getEffectiveShapeHue() {
    if (brightnessScrubbing && scrubAnchorHue !== null) {
        return scrubAnchorHue;
    }
    return currentHSV.h;
}

function drawWheel() {
    ctx.clearRect(0, 0, wheelSize, wheelSize);

    if (wheelShape === "wheel") {
        const targetBrightness = brightnessScrubbing
            ? Math.round(currentHSV.v / 2) * 2
            : currentHSV.v;

        if (cachedBrightness !== targetBrightness) {
            buildWheel(targetBrightness);
        }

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
    } else {
        const shapeHue = getEffectiveShapeHue();
        const roundedHue = Math.round(normalizeHue(shapeHue));
        if (cachedInnerHue !== roundedHue) {
            buildInnerCache(roundedHue, wheelShape);
        }
        ctx.drawImage(innerCache, 0, 0);

        const ringMid = (wheelRadius + ringInnerRadius) / 2;
        const hueRad = (shapeHue - 90) * Math.PI / 180;
        const hx = wheelCenter + Math.cos(hueRad) * ringMid;
        const hy = wheelCenter + Math.sin(hueRad) * ringMid;
        drawMarker(ctx, hx, hy);

        if (wheelShape === "triangle") {
            const { hueVertex, whiteVertex, blackVertex } = getTriangleVertices(shapeHue);
            const s = currentHSV.s / 100;
            const v = currentHSV.v / 100;
            const wHue = v * s;
            const wWhite = v * (1 - s);
            const wBlack = 1 - v;
            const sx = wHue * hueVertex.x + wWhite * whiteVertex.x + wBlack * blackVertex.x;
            const sy = wHue * hueVertex.y + wWhite * whiteVertex.y + wBlack * blackVertex.y;
            drawMarker(ctx, sx, sy);
        } else {
            const { left, top, size } = getSquareBounds();
            const sx = left + (currentHSV.s / 100) * size;
            const sy = top + (1 - currentHSV.v / 100) * size;
            drawMarker(ctx, sx, sy);
        }
    }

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
// COLOR WHEEL & SHAPE INTERACTION
// ==========================================

function pointInTriangle(px, py, a, b, c) {
    const area = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
    const wA = ((b.y - c.y) * (px - c.x) + (c.x - b.x) * (py - c.y)) / area;
    const wB = ((c.y - a.y) * (px - c.x) + (a.x - c.x) * (py - c.y)) / area;
    const wC = 1 - wA - wB;
    return { wA, wB, wC, inside: wA >= -0.02 && wB >= -0.02 && wC >= -0.02 };
}

function selectWheelPosition(event, isInitialPress = false) {
    const rect = wheel.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const x = (event.clientX - rect.left) * (wheelSize / rect.width);
    const y = (event.clientY - rect.top) * (wheelSize / rect.height);

    const dx = x - wheelCenter;
    const dy = y - wheelCenter;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (wheelShape === "wheel") {
        const clampedDist = clamp(distance, 0, wheelRadius);
        currentHSV.s = clamp((clampedDist / wheelRadius) * 100, 0, 100);
        currentHSV.h = (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360) % 360;
    } else {
        if (isInitialPress) {
            if (distance >= ringInnerRadius) {
                wheelDragTarget = "ring";
            } else {
                wheelDragTarget = "inner";
            }
        }

        if (wheelDragTarget === "ring") {
            currentHSV.h = (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360) % 360;
        } else if (wheelShape === "triangle") {
            const { hueVertex, whiteVertex, blackVertex } = getTriangleVertices(currentHSV.h);
            let { wA, wB, wC } = pointInTriangle(x, y, hueVertex, whiteVertex, blackVertex);
            wA = Math.max(0, wA);
            wB = Math.max(0, wB);
            wC = Math.max(0, wC);
            const sum = wA + wB + wC || 1;
            wA /= sum;
            wB /= sum;
            wC /= sum;

            const v = clamp(wA + wB, 0, 1);
            const s = v <= 0.0001 ? currentHSV.s : clamp((wA / v) * 100, 0, 100);
            currentHSV.v = v * 100;
            currentHSV.s = s;
        } else {
            const { left, top, size } = getSquareBounds();
            currentHSV.s = clamp(((x - left) / size) * 100, 0, 100);
            currentHSV.v = clamp((1 - (y - top) / size) * 100, 0, 100);
        }
    }

    const rgb = hsvToRgb(currentHSV.h, currentHSV.s, currentHSV.v);
    const nextHex = rgbObjectToHex(rgb);
    updateColor(nextHex);

    if (activeTool === "replace-single" && selectedIndices.size === 1) {
        const targetIdx = Array.from(selectedIndices)[0];
        draftPaletteColors[targetIdx] = nextHex;
        renderIndexedPaletteGrid();
    }
}

wheel.addEventListener("pointerdown", event => {
    wheelDragTarget = "wheel";
    wheel.setPointerCapture(event.pointerId);
    selectWheelPosition(event, true);
});

wheel.addEventListener("pointermove", event => {
    if (wheelDragTarget) {
        selectWheelPosition(event, false);
    }
});

const stopWheelDrag = () => {
    if (!wheelDragTarget) return;
    wheelDragTarget = null;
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
    const nextHex = rgbObjectToHex(rgb);
    updateColor(nextHex);

    if (activeTool === "replace-single" && selectedIndices.size === 1) {
        const targetIdx = Array.from(selectedIndices)[0];
        draftPaletteColors[targetIdx] = nextHex;
        renderIndexedPaletteGrid();
    }
});

// ==========================================
// IMAGE PICKER, PALETTE IMPORT (.ACT/.GPL) & SAMPLING
// ==========================================

function drawImagePicker() {
    if (!imageLoaded || !imageCtx) return;

    imageCtx.clearRect(0, 0, wheelSize, wheelSize);
    imageCtx.drawImage(imageCache, 0, 0);

    const x = imageDrawRect.x + imageCursor.x * (imageDrawRect.width - 1);
    const y = imageDrawRect.y + imageCursor.y * (imageDrawRect.height - 1);

    drawMarker(imageCtx, x, y);
}

function sampleImageCursor() {
    if (!imageLoaded || !imageCacheCtx) return;

    const px = Math.round(
        clamp(
            imageDrawRect.x + imageCursor.x * (imageDrawRect.width - 1),
            imageDrawRect.x,
            imageDrawRect.x + imageDrawRect.width - 1
        )
    );
    const py = Math.round(
        clamp(
            imageDrawRect.y + imageCursor.y * (imageDrawRect.height - 1),
            imageDrawRect.y,
            imageDrawRect.y + imageDrawRect.height - 1
        )
    );

    const pixel = imageCacheCtx.getImageData(px, py, 1, 1).data;
    drawImagePicker();
    updateColor(rgbToHex(pixel[0], pixel[1], pixel[2]));
}

function parseActPalette(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    if (bytes.length < 3) return [];

    let colorCount = Math.min(256, Math.floor(bytes.length / 3));
    if (bytes.length === 772) {
        const declaredCount = (bytes[768] << 8) | bytes[769];
        if (declaredCount > 0 && declaredCount <= 256) {
            colorCount = declaredCount;
        }
    }

    const colors = [];
    for (let i = 0; i < colorCount; i++) {
        const offset = i * 3;
        colors.push(rgbToHex(bytes[offset], bytes[offset + 1], bytes[offset + 2]));
    }
    return colors;
}

function parseGplPalette(text, fallbackName) {
    const lines = text.replace(/\r\n?/g, "\n").split("\n");
    let paletteName = fallbackName;
    const colors = [];

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#") || line === "GIMP Palette") continue;

        if (/^Name:\s*/i.test(line)) {
            const parsedName = line.replace(/^Name:\s*/i, "").trim();
            if (parsedName) paletteName = parsedName;
            continue;
        }

        if (/^Columns:\s*/i.test(line)) continue;

        const parts = line.split(/\s+/);
        if (parts.length < 3) continue;

        const r = Number(parts[0]);
        const g = Number(parts[1]);
        const b = Number(parts[2]);

        if (
            Number.isInteger(r) && Number.isInteger(g) && Number.isInteger(b) &&
            r >= 0 && r <= 255 && g >= 0 && g <= 255 && b >= 0 && b <= 255
        ) {
            colors.push(rgbToHex(r, g, b));
        }
    }

    return { name: paletteName, colors };
}

async function loadPaletteFile(file) {
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    const baseName = file.name.replace(/\.[^.]+$/, "") || "Arcobaleno Palette";

    let colors = [];
    let name = baseName;

    if (ext === "act") {
        const buffer = await file.arrayBuffer();
        colors = parseActPalette(buffer);
    } else if (ext === "gpl") {
        const text = await file.text();
        const parsed = parseGplPalette(text, baseName);
        colors = parsed.colors;
        name = parsed.name;
    }

    if (colors.length === 0) {
        console.error(`Arcobaleno: No colors found in ${file.name}.`);
        return;
    }

    if (isEditingPalette) {
        exitPaletteEditMode({ discard: true });
    }

    imageLoaded = false;
    imageCacheCtx.clearRect(0, 0, wheelSize, wheelSize);
    imageCtx.clearRect(0, 0, wheelSize, wheelSize);
    imageCanvas.hidden = true;
    elements.imageEmptyMessage.textContent = `Loaded "${file.name}"`;
    elements.imageEmptyState.hidden = false;
    elements.clearImageBtn.hidden = false;

    loadedPaletteName = name;
    updateColor(colors[0]);
    renderIndexedPalette(colors, {
        sourceLabel: `Imported from ${file.name}`
    });
}

function loadLocalImage(file) {
    if (!file || !imageCacheCtx) return;

    if (isEditingPalette) {
        exitPaletteEditMode({ discard: true });
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
        URL.revokeObjectURL(objectUrl);

        const inspection = inspectNativeImage(img, 256);

        imageCacheCtx.clearRect(0, 0, wheelSize, wheelSize);
        imageCacheCtx.imageSmoothingEnabled = !inspection.isIndexed;

        const scale = Math.min(wheelSize / img.width, wheelSize / img.height);
        const drawW = Math.max(1, Math.round(img.width * scale));
        const drawH = Math.max(1, Math.round(img.height * scale));
        const drawX = Math.round((wheelSize - drawW) / 2);
        const drawY = Math.round((wheelSize - drawH) / 2);

        imageCacheCtx.drawImage(img, drawX, drawY, drawW, drawH);

        imageDrawRect = { x: drawX, y: drawY, width: drawW, height: drawH };
        imageCursor = { x: 0.5, y: 0.5 };
        imageLoaded = true;
        loadedPaletteName = file.name.replace(/\.[^.]+$/, "") || "Arcobaleno Palette";

        elements.imageEmptyMessage.textContent = DEFAULT_EMPTY_MESSAGE;
        elements.imageEmptyState.hidden = true;
        imageCanvas.hidden = false;
        elements.clearImageBtn.hidden = false;

        sampleImageCursor();

        const indexedColors = quantizeImageTo256(imageCacheCtx, imageDrawRect, 256, inspection);
        renderIndexedPalette(indexedColors, {
            sourceLabel: inspection.isIndexed
                ? "Exact indexed colors extracted from the image"
                : "Primary colors extracted from the image"
        });
    };

    img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        console.error("Arcobaleno: Failed to load image.");
    };

    img.src = objectUrl;
}

function handleSelectedFile(file) {
    if (!file) return;
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (ext === "act" || ext === "gpl") {
        loadPaletteFile(file);
    } else {
        loadLocalImage(file);
    }
}

function clearLoadedImage() {
    if (isEditingPalette) {
        exitPaletteEditMode({ discard: true });
    }

    imageLoaded = false;
    imageCacheCtx.clearRect(0, 0, wheelSize, wheelSize);
    imageCtx.clearRect(0, 0, wheelSize, wheelSize);

    setExportPopoverOpen(false);
    elements.imageUploadInput.value = "";
    imageCanvas.hidden = true;
    elements.imageEmptyMessage.textContent = DEFAULT_EMPTY_MESSAGE;
    elements.imageEmptyState.hidden = false;
    elements.clearImageBtn.hidden = true;

    renderIndexedPalette([]);
}

function selectImagePosition(event) {
    if (!imageLoaded) return;

    const rect = imageCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const x = (event.clientX - rect.left) * (wheelSize / rect.width);
    const y = (event.clientY - rect.top) * (wheelSize / rect.height);

    imageCursor.x = clamp((x - imageDrawRect.x) / Math.max(1, imageDrawRect.width - 1), 0, 1);
    imageCursor.y = clamp((y - imageDrawRect.y) / Math.max(1, imageDrawRect.height - 1), 0, 1);

    sampleImageCursor();
}

elements.chooseImageBtn.addEventListener("click", () => {
    elements.imageUploadInput.click();
});

elements.imageUploadInput.addEventListener("change", event => {
    const file = event.target.files?.[0];
    if (file) {
        handleSelectedFile(file);
    }
});

elements.clearImageBtn.addEventListener("click", clearLoadedImage);

imageCanvas.addEventListener("pointerdown", event => {
    if (!imageLoaded) return;
    imageDragging = true;
    imageCanvas.setPointerCapture(event.pointerId);
    selectImagePosition(event);
});

imageCanvas.addEventListener("pointermove", event => {
    if (imageDragging) {
        selectImagePosition(event);
    }
});

const stopImageDrag = () => {
    imageDragging = false;
};

imageCanvas.addEventListener("pointerup", stopImageDrag);
imageCanvas.addEventListener("pointercancel", stopImageDrag);

imageCanvas.addEventListener("keydown", event => {
    if (!imageLoaded) return;

    const stepPx = (event.shiftKey ? 10 : 1) * DPR;
    const dx = stepPx / Math.max(1, imageDrawRect.width - 1);
    const dy = stepPx / Math.max(1, imageDrawRect.height - 1);

    if (event.key === "ArrowRight") {
        imageCursor.x = clamp(imageCursor.x + dx, 0, 1);
    } else if (event.key === "ArrowLeft") {
        imageCursor.x = clamp(imageCursor.x - dx, 0, 1);
    } else if (event.key === "ArrowUp") {
        imageCursor.y = clamp(imageCursor.y - dy, 0, 1);
    } else if (event.key === "ArrowDown") {
        imageCursor.y = clamp(imageCursor.y + dy, 0, 1);
    } else {
        return;
    }

    event.preventDefault();
    sampleImageCursor();
});

// ==========================================
// INDEXED PALETTE, QUANTIZATION, EDITING & EXPORT
// ==========================================

function inspectNativeImage(img, maxColors = 256) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const pixelTotal = w * h;

    if (!w || !h || pixelTotal > 4_000_000) {
        return { isIndexed: false, exactColors: null };
    }

    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = w;
    tempCanvas.height = h;
    const tempCtx = tempCanvas.getContext("2d", { willReadFrequently: true });
    if (!tempCtx) return { isIndexed: false, exactColors: null };

    tempCtx.drawImage(img, 0, 0);
    const data = tempCtx.getImageData(0, 0, w, h).data;

    const counts = new Map();
    let semiAlphaCount = 0;
    let opaqueCount = 0;

    for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a === 0) continue;
        if (a < 255) semiAlphaCount++;
        if (a < 128) continue;

        opaqueCount++;
        const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
        counts.set(key, (counts.get(key) || 0) + 1);

        if (counts.size > maxColors) {
            return { isIndexed: false, exactColors: null };
        }
    }

    if (opaqueCount === 0) {
        return { isIndexed: true, exactColors: [] };
    }

    const fringeRatio = semiAlphaCount / Math.max(1, opaqueCount + semiAlphaCount);
    if (fringeRatio > 0.08) {
        return { isIndexed: false, exactColors: null };
    }

    const exactColors = Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([key]) => rgbToHex((key >> 16) & 255, (key >> 8) & 255, key & 255));

    return { isIndexed: true, exactColors };
}

function colorDistSq(a, b) {
    const dr = a[0] - b[0];
    const dg = a[1] - b[1];
    const db = a[2] - b[2];
    return dr * dr + dg * dg + db * db;
}

function quantizeImageTo256(
    sourceCtx,
    rect,
    maxColors = 256,
    { isIndexed = false, exactColors = null } = {}
) {
    if (isIndexed && Array.isArray(exactColors)) {
        return exactColors.slice(0, maxColors);
    }

    const { x, y, width, height } = rect;
    const data = sourceCtx.getImageData(x, y, width, height).data;

    const totalPixels = width * height;
    const stride = Math.max(1, Math.floor(Math.sqrt(totalPixels / 16000)));

    const samples = [];
    for (let py = 0; py < height; py += stride) {
        for (let px = 0; px < width; px += stride) {
            const idx = (py * width + px) * 4;
            if (data[idx + 3] < 128) continue;
            samples.push([data[idx], data[idx + 1], data[idx + 2]]);
        }
    }

    if (samples.length === 0) return [];

    const boxes = [samples];
    const MIN_SPLIT_RANGE = 18;

    while (boxes.length < maxColors) {
        let splitIndex = -1;
        let maxScore = -1;
        let splitChannel = 0;

        for (let i = 0; i < boxes.length; i++) {
            const box = boxes[i];
            if (box.length < 2) continue;

            let rMin = 255, rMax = 0;
            let gMin = 255, gMax = 0;
            let bMin = 255, bMax = 0;

            for (let j = 0; j < box.length; j++) {
                const p = box[j];
                if (p[0] < rMin) rMin = p[0];
                if (p[0] > rMax) rMax = p[0];
                if (p[1] < gMin) gMin = p[1];
                if (p[1] > gMax) gMax = p[1];
                if (p[2] < bMin) bMin = p[2];
                if (p[2] > bMax) bMax = p[2];
            }

            const rRange = rMax - rMin;
            const gRange = gMax - gMin;
            const bRange = bMax - bMin;
            const range = Math.max(rRange, gRange, bRange);
            if (range < MIN_SPLIT_RANGE) continue;

            const score = range * Math.sqrt(box.length);
            if (score > maxScore) {
                maxScore = score;
                splitIndex = i;
                splitChannel = range === rRange ? 0 : (range === gRange ? 1 : 2);
            }
        }

        if (splitIndex === -1) break;

        const target = boxes.splice(splitIndex, 1)[0];
        target.sort((a, b) => a[splitChannel] - b[splitChannel]);

        const mid = target.length >> 1;
        boxes.push(target.slice(0, mid));
        boxes.push(target.slice(mid));
    }

    const minCount = Math.max(1, Math.floor(samples.length * 0.0025));
    const MERGE_DIST_SQ = 18 * 18;

    const clusters = boxes
        .map(box => {
            let rSum = 0, gSum = 0, bSum = 0;
            for (const p of box) {
                rSum += p[0];
                gSum += p[1];
                bSum += p[2];
            }
            const n = box.length;
            return { rgb: [rSum / n, gSum / n, bSum / n], count: n };
        })
        .filter(c => c.count >= minCount)
        .sort((a, b) => b.count - a.count);

    const merged = [];
    for (const cluster of clusters) {
        const existing = merged.find(m => colorDistSq(m.rgb, cluster.rgb) <= MERGE_DIST_SQ);
        if (existing) {
            const total = existing.count + cluster.count;
            existing.rgb = [
                (existing.rgb[0] * existing.count + cluster.rgb[0] * cluster.count) / total,
                (existing.rgb[1] * existing.count + cluster.rgb[1] * cluster.count) / total,
                (existing.rgb[2] * existing.count + cluster.rgb[2] * cluster.count) / total
            ];
            existing.count = total;
        } else {
            merged.push({ rgb: [...cluster.rgb], count: cluster.count });
        }
    }

    const seen = new Set();
    const palette = [];

    for (const c of merged) {
        const r = Math.round(c.rgb[0]);
        const g = Math.round(c.rgb[1]);
        const b = Math.round(c.rgb[2]);
        const hex = rgbToHex(r, g, b);

        if (!seen.has(hex)) {
            seen.add(hex);
            const hsl = rgbToHsl(r, g, b);
            palette.push({ hex, h: hsl.h, s: hsl.s, l: hsl.l });
        }

        if (palette.length >= maxColors) break;
    }

    palette.sort((a, b) => {
        if (Math.abs(a.h - b.h) > 12) return a.h - b.h;
        return a.l - b.l;
    });

    return palette.map(entry => entry.hex);
}

function getActivePaletteColors() {
    return isEditingPalette ? draftPaletteColors : indexedPaletteColors;
}

function updateEditToolbarState() {
    const count = selectedIndices.size;
    const hasSelection = count > 0;

    if (moveArmed) {
        elements.paletteEditStatus.textContent = `${count} selected — click a swatch to move here`;
    } else if (isEditingPalette) {
        elements.paletteEditStatus.textContent = `${count} selected (drag to reorder)`;
    }

    elements.editReplaceBtn.disabled = !hasSelection;
    elements.editReplaceBtn.textContent = count > 1 ? "Shift drift" : "Replace";
    elements.editMoveBtn.disabled = !hasSelection;
    elements.editMoveBtn.classList.toggle("active", moveArmed);
    elements.editToneBtn.disabled = !hasSelection;
    elements.editDeleteBtn.disabled = !hasSelection || draftPaletteColors.length <= 1;
}

function enterPaletteEditMode() {
    if (indexedPaletteColors.length === 0) return;

    setExportPopoverOpen(false);
    isEditingPalette = true;
    draftPaletteColors = [...indexedPaletteColors];
    selectedIndices = new Set();
    lastSelectedIndex = null;
    moveArmed = false;
    activeTool = null;
    toolSnapshot = null;

    elements.paletteEditBtn.hidden = true;
    elements.exportMenuWrapper.hidden = true;
    elements.paletteEditBar.hidden = false;
    elements.paletteToolPopover.hidden = true;
    elements.indexedPaletteMeta.textContent =
        "Edit mode: click to select, Shift+click for range, or drag selected swatches to reorder.";

    updateEditToolbarState();
    renderIndexedPaletteGrid();
}

function exitPaletteEditMode({ discard = true } = {}) {
    closePaletteTool({ restoreDraft: discard });

    if (!discard) {
        indexedPaletteColors = [...draftPaletteColors];
        elements.indexedPaletteTitle.textContent = `Indexed ${indexedPaletteColors.length}-color palette`;
        elements.indexedPaletteGrid.setAttribute("aria-label", `${indexedPaletteColors.length} indexed colors`);
        elements.indexedPaletteMeta.textContent =
            `${indexedPaletteColors.length} colors (edited). Tap any swatch to select it.`;
        if (indexedPaletteColors.length > 0) {
            updateColor(indexedPaletteColors[0]);
        }
    } else if (indexedPaletteColors.length > 0) {
        elements.indexedPaletteMeta.textContent =
            `${indexedPaletteColors.length} colors. Tap any swatch to select it.`;
    }

    isEditingPalette = false;
    draftPaletteColors = [];
    selectedIndices.clear();
    lastSelectedIndex = null;
    moveArmed = false;
    dragState = null;

    elements.paletteEditBar.hidden = true;
    elements.paletteEditBtn.hidden = false;
    elements.exportMenuWrapper.hidden = false;

    renderIndexedPaletteGrid();
}

function captureToolSnapshot() {
    toolSnapshot = new Map();
    selectedIndices.forEach(idx => {
        if (idx >= 0 && idx < draftPaletteColors.length) {
            toolSnapshot.set(idx, draftPaletteColors[idx]);
        }
    });
}

function applyDriftsToSnapshot() {
    if (!toolSnapshot) return;

    const hueDelta = Number(elements.driftHueSlider.value) || 0;
    const satDelta = Number(elements.driftSatSlider.value) || 0;
    const lightDelta = Number(elements.driftLightSlider.value) || 0;

    elements.driftHueValue.textContent = `${hueDelta > 0 ? "+" : ""}${hueDelta}°`;
    elements.driftSatValue.textContent = `${satDelta > 0 ? "+" : ""}${satDelta}%`;
    elements.driftLightValue.textContent = `${lightDelta > 0 ? "+" : ""}${lightDelta}%`;

    toolSnapshot.forEach((origHex, idx) => {
        const rgb = hexToRgb(origHex);
        if (!rgb) return;
        const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
        const nextH = normalizeHue(hsl.h + hueDelta);
        const nextS = clamp(hsl.s + satDelta, 0, 100);
        const nextL = clamp(hsl.l + lightDelta, 0, 100);
        draftPaletteColors[idx] = rgbObjectToHex(hslToRgb(nextH, nextS, nextL));
    });

    renderIndexedPaletteGrid();
}

function openPaletteTool(mode) {
    if (selectedIndices.size === 0) return;

    moveArmed = false;
    updateEditToolbarState();

    if (mode === "replace" && selectedIndices.size === 1) {
        activeTool = "replace-single";
        elements.driftControls.hidden = true;
        elements.paletteToolTitle.textContent = "Replace selected color";
        const idx = Array.from(selectedIndices)[0];
        updateColor(draftPaletteColors[idx]);
        elements.paletteToolPopover.hidden = false;
        mountWheelTo("popover");
        return;
    }

    activeTool = mode === "tone" ? "tone-batch" : "replace-batch";
    captureToolSnapshot();
    mountWheelTo("studio");

    elements.driftHueSlider.value = "0";
    elements.driftSatSlider.value = "0";
    elements.driftLightSlider.value = "0";
    elements.driftHueValue.textContent = "0°";
    elements.driftSatValue.textContent = "0%";
    elements.driftLightValue.textContent = "0%";

    if (activeTool === "tone-batch") {
        elements.paletteToolTitle.textContent = `Tone drift (${selectedIndices.size} colors)`;
        elements.driftHueSlider.closest(".drift-row").hidden = true;
        elements.driftSatSlider.closest(".drift-row").hidden = true;
    } else {
        elements.paletteToolTitle.textContent = `Relative color drift (${selectedIndices.size} colors)`;
        elements.driftHueSlider.closest(".drift-row").hidden = false;
        elements.driftSatSlider.closest(".drift-row").hidden = false;
    }

    elements.driftControls.hidden = false;
    elements.paletteToolPopover.hidden = false;
}

function closePaletteTool({ restoreDraft = false } = {}) {
    if (restoreDraft && toolSnapshot) {
        toolSnapshot.forEach((origHex, idx) => {
            if (idx >= 0 && idx < draftPaletteColors.length) {
                draftPaletteColors[idx] = origHex;
            }
        });
        renderIndexedPaletteGrid();
    }

    activeTool = null;
    toolSnapshot = null;
    elements.paletteToolPopover.hidden = true;
    elements.driftControls.hidden = true;
    mountWheelTo("studio");
}

function moveSelectedIndicesTo(targetIndex) {
    if (selectedIndices.size === 0) return;

    const sortedSelected = Array.from(selectedIndices).sort((a, b) => a - b);
    const movingColors = sortedSelected.map(i => draftPaletteColors[i]);
    const movingSet = new Set(sortedSelected);

    const remaining = [];
    const remainingOrigIndices = [];
    for (let i = 0; i < draftPaletteColors.length; i++) {
        if (!movingSet.has(i)) {
            remaining.push(draftPaletteColors[i]);
            remainingOrigIndices.push(i);
        }
    }

    let insertPos = 0;
    for (let i = 0; i < targetIndex; i++) {
        if (!movingSet.has(i)) insertPos++;
    }
    insertPos = clamp(insertPos, 0, remaining.length);

    remaining.splice(insertPos, 0, ...movingColors);
    draftPaletteColors = remaining;

    selectedIndices = new Set(
        movingColors.map((_, offset) => insertPos + offset)
    );
    lastSelectedIndex = insertPos;
    moveArmed = false;
    closePaletteTool({ restoreDraft: false });
    updateEditToolbarState();
    renderIndexedPaletteGrid();
}

function deleteSelectedIndices() {
    if (selectedIndices.size === 0 || draftPaletteColors.length <= 1) return;

    const nextColors = draftPaletteColors.filter((_, idx) => !selectedIndices.has(idx));
    if (nextColors.length === 0) return;

    draftPaletteColors = nextColors;
    selectedIndices.clear();
    lastSelectedIndex = null;
    moveArmed = false;
    closePaletteTool({ restoreDraft: false });
    updateEditToolbarState();
    renderIndexedPaletteGrid();
}

function computeDropIndexFromPoint(clientX, clientY) {
    const swatches = Array.from(elements.indexedPaletteGrid.querySelectorAll(".indexed-swatch"));
    if (swatches.length === 0) return 0;

    for (let i = 0; i < swatches.length; i++) {
        const rect = swatches[i].getBoundingClientRect();
        if (
            clientX >= rect.left &&
            clientX <= rect.right &&
            clientY >= rect.top &&
            clientY <= rect.bottom
        ) {
            return clientX > rect.left + rect.width / 2 ? i + 1 : i;
        }
    }

    return swatches.length;
}

function renderIndexedPaletteGrid() {
    const colors = getActivePaletteColors();
    elements.indexedPaletteGrid.replaceChildren();

    const fragment = document.createDocumentFragment();
    colors.forEach((hex, index) => {
        const swatch = document.createElement("button");
        swatch.type = "button";
        swatch.className = "indexed-swatch";
        swatch.dataset.index = String(index);
        swatch.style.backgroundColor = hex;
        swatch.title = isEditingPalette
            ? `${hex} — Slot ${index + 1}`
            : `${hex} — Click to select`;
        swatch.setAttribute("aria-label", `Palette color ${index + 1}: ${hex}`);
        swatch.setAttribute("role", "listitem");

        if (isEditingPalette && selectedIndices.has(index)) {
            swatch.classList.add("is-selected");
            swatch.setAttribute("aria-pressed", "true");
        }

        if (dragState && dragState.active && dragState.dropIndex === index) {
            swatch.classList.add("drop-target");
        }

        swatch.addEventListener("pointerdown", event => {
            if (!isEditingPalette || event.button !== 0) return;
            if (!selectedIndices.has(index)) return;

            dragState = {
                pointerId: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
                active: false,
                dropIndex: null
            };
            swatch.setPointerCapture(event.pointerId);
        });

        swatch.addEventListener("pointermove", event => {
            if (!dragState || dragState.pointerId !== event.pointerId) return;

            const dist = Math.hypot(event.clientX - dragState.startX, event.clientY - dragState.startY);
            if (!dragState.active && dist > 8) {
                dragState.active = true;
                moveArmed = false;
                closePaletteTool({ restoreDraft: false });
            }

            if (dragState.active) {
                const nextDrop = computeDropIndexFromPoint(event.clientX, event.clientY);
                if (dragState.dropIndex !== nextDrop) {
                    dragState.dropIndex = nextDrop;
                    elements.indexedPaletteGrid.querySelectorAll(".indexed-swatch").forEach((el, i) => {
                        el.classList.toggle("drop-target", i === nextDrop);
                    });
                }
            }
        });

        const finishSwatchPointer = event => {
            if (!dragState || dragState.pointerId !== event.pointerId) return;
            const wasDragging = dragState.active;
            const dropIndex = dragState.dropIndex;
            dragState = null;

            if (wasDragging && dropIndex !== null) {
                suppressNextClick = true;
                moveSelectedIndicesTo(dropIndex);
            }
        };

        swatch.addEventListener("pointerup", finishSwatchPointer);
        swatch.addEventListener("pointercancel", finishSwatchPointer);

        swatch.addEventListener("click", event => {
            if (suppressNextClick) {
                suppressNextClick = false;
                return;
            }

            if (!isEditingPalette) {
                updateColor(hex);
                return;
            }

            if (moveArmed) {
                moveSelectedIndicesTo(index);
                return;
            }

            if (event.shiftKey && lastSelectedIndex !== null) {
                const start = Math.min(lastSelectedIndex, index);
                const end = Math.max(lastSelectedIndex, index);
                for (let i = start; i <= end; i++) {
                    selectedIndices.add(i);
                }
            } else if (selectedIndices.has(index)) {
                selectedIndices.delete(index);
            } else {
                selectedIndices.add(index);
            }

            lastSelectedIndex = index;
            closePaletteTool({ restoreDraft: false });
            updateEditToolbarState();
            renderIndexedPaletteGrid();
        });

        fragment.appendChild(swatch);
    });

    elements.indexedPaletteGrid.appendChild(fragment);
}

function renderIndexedPalette(colors, { sourceLabel = "Extracted from the loaded image" } = {}) {
    indexedPaletteColors = colors;
    elements.indexedPaletteGrid.replaceChildren();

    if (colors.length === 0) {
        elements.indexedPaletteSection.hidden = true;
        return;
    }

    elements.indexedPaletteTitle.textContent = `Indexed ${colors.length}-color palette`;
    elements.indexedPaletteGrid.setAttribute("aria-label", `${colors.length} indexed colors`);
    elements.indexedPaletteMeta.textContent =
        `${colors.length} colors (${sourceLabel}). Tap any swatch to select it.`;

    renderIndexedPaletteGrid();
    elements.indexedPaletteSection.hidden = false;
}

elements.paletteEditBtn.addEventListener("click", enterPaletteEditMode);
elements.savePaletteEditsBtn.addEventListener("click", () => exitPaletteEditMode({ discard: false }));
elements.cancelPaletteEditsBtn.addEventListener("click", () => exitPaletteEditMode({ discard: true }));

elements.editSelectAllBtn.addEventListener("click", () => {
    selectedIndices = new Set(draftPaletteColors.map((_, i) => i));
    closePaletteTool({ restoreDraft: false });
    updateEditToolbarState();
    renderIndexedPaletteGrid();
});

elements.editClearSelBtn.addEventListener("click", () => {
    selectedIndices.clear();
    lastSelectedIndex = null;
    moveArmed = false;
    closePaletteTool({ restoreDraft: false });
    updateEditToolbarState();
    renderIndexedPaletteGrid();
});

elements.editReplaceBtn.addEventListener("click", () => openPaletteTool("replace"));
elements.editToneBtn.addEventListener("click", () => openPaletteTool("tone"));
elements.editDeleteBtn.addEventListener("click", deleteSelectedIndices);

elements.editMoveBtn.addEventListener("click", () => {
    if (selectedIndices.size === 0) return;
    closePaletteTool({ restoreDraft: false });
    moveArmed = !moveArmed;
    updateEditToolbarState();
});

elements.paletteToolCloseBtn.addEventListener("click", () => closePaletteTool({ restoreDraft: false }));

elements.driftHueSlider.addEventListener("input", applyDriftsToSnapshot);
elements.driftSatSlider.addEventListener("input", applyDriftsToSnapshot);
elements.driftLightSlider.addEventListener("input", applyDriftsToSnapshot);

function buildPaletteExportCanvas(colors, cellSize = 32, cols = 16) {
    const rows = Math.ceil(colors.length / cols);
    const canvas = document.createElement("canvas");
    canvas.width = cols * cellSize;
    canvas.height = rows * cellSize;

    const exportCtx = canvas.getContext("2d");
    exportCtx.fillStyle = "#17191f";
    exportCtx.fillRect(0, 0, canvas.width, canvas.height);

    colors.forEach((hex, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        exportCtx.fillStyle = hex;
        exportCtx.fillRect(col * cellSize, row * cellSize, cellSize, cellSize);
    });

    return canvas;
}

function buildActBytes(colors) {
    const bytes = new Uint8Array(772);
    const count = Math.min(colors.length, 256);

    for (let i = 0; i < count; i++) {
        const rgb = hexToRgb(colors[i]);
        if (!rgb) continue;
        const offset = i * 3;
        bytes[offset] = rgb.r;
        bytes[offset + 1] = rgb.g;
        bytes[offset + 2] = rgb.b;
    }

    bytes[768] = (count >> 8) & 0xFF;
    bytes[769] = count & 0xFF;
    bytes[770] = 0xFF;
    bytes[771] = 0xFF;
    return bytes;
}

function buildGplText(colors, name = "Arcobaleno Palette") {
    const safeName = name.replace(/[\r\n]+/g, " ").trim() || "Arcobaleno Palette";
    const lines = [
        "GIMP Palette",
        `Name: ${safeName}`,
        "Columns: 16",
        "#"
    ];

    for (const hex of colors) {
        const rgb = hexToRgb(hex);
        if (!rgb) continue;
        const r = String(rgb.r).padStart(3, " ");
        const g = String(rgb.g).padStart(3, " ");
        const b = String(rgb.b).padStart(3, " ");
        lines.push(`${r} ${g} ${b} ${hex}`);
    }

    return lines.join("\n") + "\n";
}

function downloadBlob(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

async function exportIndexedPalette(format) {
    const count = indexedPaletteColors.length;
    if (count === 0) return;

    const slug = (loadedPaletteName || "arcobaleno")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "arcobaleno";

    if (format === "png") {
        const exportCanvas = buildPaletteExportCanvas(indexedPaletteColors, 32, 16);
        const blob = await new Promise(resolve => exportCanvas.toBlob(resolve, "image/png"));
        if (!blob) return;

        const fileName = `${slug}-${count}-palette.png`;
        const file = new File([blob], fileName, { type: "image/png" });

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            try {
                await navigator.share({
                    files: [file],
                    title: `${loadedPaletteName} (${count} colors)`
                });
                return;
            } catch (err) {
                if (err && err.name === "AbortError") return;
            }
        }

        downloadBlob(blob, fileName);
        return;
    }

    if (format === "act") {
        const bytes = buildActBytes(indexedPaletteColors);
        const blob = new Blob([bytes], { type: "application/octet-stream" });
        downloadBlob(blob, `${slug}-${count}.act`);
        return;
    }

    if (format === "gpl") {
        const gplText = buildGplText(indexedPaletteColors, loadedPaletteName);
        const blob = new Blob([gplText], { type: "text/plain;charset=utf-8" });
        downloadBlob(blob, `${slug}-${count}.gpl`);
    }
}

exportOptionButtons.forEach(button => {
    button.addEventListener("click", async () => {
        const format = button.dataset.exportFormat;
        setExportPopoverOpen(false);
        await exportIndexedPalette(format);
    });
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

function updateColor(hex) {
    const rgb = hexToRgb(hex);
    if (!rgb) return false;

    const normalizedHex = rgbToHex(rgb.r, rgb.g, rgb.b);
    currentHex = normalizedHex;

    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    const nextHSV = rgbToHsv(rgb.r, rgb.g, rgb.b);

    if (brightnessScrubbing && scrubAnchorHue !== null) {
        nextHSV.h = scrubAnchorHue;
    } else if (nextHSV.s < 2 || nextHSV.v < 2) {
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
    elements.paletteColorPreview.style.backgroundColor = normalizedHex;
    elements.fabColorDot.style.backgroundColor = normalizedHex;
    elements.currentHex.textContent = normalizedHex;
    elements.paletteCurrentHex.textContent = normalizedHex;

    const roundedV = Math.round(currentHSV.v);
    elements.brightnessSlider.value = roundedV;
    elements.brightnessValue.textContent = `${roundedV}%`;

    if (activeView === "studio" || activeTool === "replace-single") {
        drawWheel();
    } else if (activeView === "palettes" && imageLoaded) {
        drawImagePicker();
    }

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

elements.brightnessSlider.addEventListener("pointerdown", () => {
    brightnessScrubbing = true;
    scrubAnchorHue = currentHSV.h;
});

elements.brightnessSlider.addEventListener("input", event => {
    if (!brightnessScrubbing) {
        brightnessScrubbing = true;
        scrubAnchorHue = currentHSV.h;
    }
    currentHSV.v = clamp(Number(event.target.value), 0, 100);
    const rgb = hsvToRgb(scrubAnchorHue ?? currentHSV.h, currentHSV.s, currentHSV.v);
    const nextHex = rgbObjectToHex(rgb);
    updateColor(nextHex);

    if (activeTool === "replace-single" && selectedIndices.size === 1) {
        const targetIdx = Array.from(selectedIndices)[0];
        draftPaletteColors[targetIdx] = nextHex;
        renderIndexedPaletteGrid();
    }
});

const finishBrightnessScrub = () => {
    if (!brightnessScrubbing) return;
    brightnessScrubbing = false;
    scrubAnchorHue = null;
    cachedInnerHue = null;
    drawWheel();
};

elements.brightnessSlider.addEventListener("change", finishBrightnessScrub);
elements.brightnessSlider.addEventListener("pointerup", finishBrightnessScrub);
elements.brightnessSlider.addEventListener("pointercancel", finishBrightnessScrub);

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
updateColor(INITIAL_HEX);

const initialHashMatch = window.location.hash.match(/^#view=(studio|palettes|reference)$/);
setActiveView(initialHashMatch ? initialHashMatch[1] : "studio", { syncHash: false });
