import {
    hexToRgb,
    rgbToHex,
    rgbToHsl,
    hslToRgb,
    rgbToHsv,
    hsvToRgb,
    rgbToCmyk,
    cmykToRgb,
    getTonalGroups,
    getHarmonies,
    getRelativeLuminanceFromRgb,
    getContrastRatio
} from "./color.js";
import { t, setLocale, readStoredLocale } from "./i18n.js";
import { createColorWheel, drawMarker } from "./wheel.js";
import {
    inspectNativeImage,
    quantizeImageTo256,
    parseActPalette,
    parseGplPalette,
    buildPaletteExportCanvas,
    buildActBytes,
    buildGplText
} from "./quantize.js";
import { createPaletteEditor } from "./palette-editor.js";
import { createShadingViewer } from "./3Dengine.js";

// ==========================================
// STORAGE & UTILITIES
// ==========================================

function readPref(key, fallback) {
    try {
        return localStorage.getItem(`arcobaleno:${key}`) ?? fallback;
    } catch {
        return fallback;
    }
}

function writePref(key, value) {
    try {
        localStorage.setItem(`arcobaleno:${key}`, value);
    } catch {
        // Ignore quota / privacy-mode errors
    }
}

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function parseValues(input, count) {
    const values = input
        .trim()
        .replace(/%/g, "")
        .split(/[\s,;]+/)
        .filter(Boolean)
        .map(Number);

    if (values.length !== count || values.some(v => !Number.isFinite(v))) {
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

function isCapacitorAndroidNative() {
    const cap = window.Capacitor;
    if (!cap || typeof cap.isNativePlatform !== "function" || !cap.isNativePlatform()) {
        return false;
    }
    return typeof cap.getPlatform === "function" ? cap.getPlatform() === "android" : true;
}

async function resolveFilesystemPlugin() {
    const globalFs = window.Capacitor?.Plugins?.Filesystem ?? null;
    if (globalFs) return globalFs;

    try {
        const mod = await import("@capacitor/filesystem");
        return mod.Filesystem ?? null;
    } catch {
        return null;
    }
}

function uint8ToBase64(bytes) {
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        const slice = bytes.subarray(i, i + chunkSize);
        binary += String.fromCharCode.apply(null, slice);
    }
    return btoa(binary);
}

async function blobToBase64(blob) {
    const buffer = await blob.arrayBuffer();
    return uint8ToBase64(new Uint8Array(buffer));
}

function readSafeInsets() {
    const probe = document.createElement("div");
    probe.style.cssText =
        "position:fixed;top:env(safe-area-inset-top,0px);right:env(safe-area-inset-right,0px);" +
        "bottom:env(safe-area-inset-bottom,0px);left:env(safe-area-inset-left,0px);pointer-events:none;";
    document.body.appendChild(probe);
    const r = probe.getBoundingClientRect();
    probe.remove();
    return {
        top: Math.max(0, r.top),
        right: Math.max(0, window.innerWidth - r.right),
        bottom: Math.max(0, window.innerHeight - r.bottom),
        left: Math.max(0, r.left)
    };
}

let noticeTimer = 0;
let noticeEl = null;

function showStatusNotice(message, { isError = false, duration = 3200 } = {}) {
    if (!noticeEl) {
        noticeEl = document.createElement("div");
        noticeEl.className = "app-notice";
        noticeEl.setAttribute("role", "status");
        noticeEl.setAttribute("aria-live", "polite");
        noticeEl.hidden = true;
        document.body.appendChild(noticeEl);
    }

    noticeEl.textContent = message;
    noticeEl.classList.toggle("is-error", isError);
    noticeEl.hidden = false;

    if (noticeTimer) window.clearTimeout(noticeTimer);
    noticeTimer = window.setTimeout(() => {
        noticeEl.hidden = true;
        noticeTimer = 0;
    }, duration);
}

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
    editUndoBtn: document.getElementById("editUndoBtn"),
    editRedoBtn: document.getElementById("editRedoBtn"),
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

const navButtons = Array.from(document.querySelectorAll("[data-view]"));
const viewPanels = Array.from(document.querySelectorAll("[data-view-panel]"));
const shapeButtons = Array.from(document.querySelectorAll("[data-wheel-shape]"));
const exportOptionButtons = Array.from(document.querySelectorAll("[data-export-format]"));
const cardExportButtons = Array.from(document.querySelectorAll("[data-export-source]"));

// ==========================================
// STATE & SUB-MODULES
// ==========================================

let currentHex = INITIAL_HEX;
let currentHSV = { h: 254, s: 60, v: 84 };
let brightnessScrubbing = false;
let scrubAnchorHue = null;
let activeView = "studio";

let activeExportTrigger = null;
let activeExportSource = null;
const sectionColors = new Map();

let imageLoaded = false;
let imageDragging = false;
let loadedPaletteName = "Arcobaleno Palette";
let imageCursor = { x: 0.5, y: 0.5 };

const wheelController = createColorWheel({
    canvas: elements.wheel,
    baseSize: 320,
    getHsv: () => currentHSV,
    isScrubbing: () => brightnessScrubbing,
    getAnchorHue: () => scrubAnchorHue,
    onPick(nextHsv) {
        currentHSV = nextHsv;
        const nextHex = rgbObjectToHex(hsvToRgb(nextHsv.h, nextHsv.s, nextHsv.v));
        updateColor(nextHex);
        paletteEditor.applySingleReplace(nextHex);
    }
});

const imageCanvas = elements.imagePickerCanvas;
const imageCtx = imageCanvas.getContext("2d");
if (!imageCtx) {
    throw new Error("Arcobaleno: Could not initialize the image picker canvas.");
}

imageCanvas.width = wheelController.size;
imageCanvas.height = wheelController.size;

const imageCache = document.createElement("canvas");
imageCache.width = wheelController.size;
imageCache.height = wheelController.size;
const imageCacheCtx = imageCache.getContext("2d", { willReadFrequently: true });
if (!imageCacheCtx) {
    throw new Error("Arcobaleno: Could not initialize the image cache canvas.");
}

let imageDrawRect = { x: 0, y: 0, width: wheelController.size, height: wheelController.size };

function mountWheelTo(target) {
    const host = target === "popover" ? elements.wheelHostPopover : elements.wheelHostStudio;
    if (elements.wheel.parentElement !== host) {
        host.append(elements.wheel, elements.brightnessControl);
    }
    elements.wheelHostPopover.hidden = target !== "popover";
    wheelController.scheduleDraw();
}

const paletteEditor = createPaletteEditor({
    elements,
    onSelectColor: hex => updateColor(hex),
    onMountWheel: mountWheelTo
});

// ==========================================
// IN-APP VIEW SWITCHING
// ==========================================

function setActiveView(viewName, { syncHash = true } = {}) {
    const validViews = new Set(viewPanels.map(panel => panel.dataset.viewPanel));
    const targetView = validViews.has(viewName) ? viewName : "studio";
    activeView = targetView;

    if (targetView !== "palettes" && paletteEditor.isEditing()) {
        paletteEditor.exitEditMode({ discard: true });
    } else if (paletteEditor.getActiveTool()) {
        paletteEditor.closeTool({ restoreDraft: true });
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
        wheelController.scheduleDraw();
    } else if (targetView === "palettes" && imageLoaded) {
        drawImagePicker();
    } else if (targetView === "reference") {
        shadingViewer?.scheduleRender({ size: true });
    }

    window.scrollTo({ top: 0, behavior: "instant" });
}

navButtons.forEach(button => {
    button.addEventListener("click", () => setActiveView(button.dataset.view));
});

window.addEventListener("hashchange", () => {
    const match = window.location.hash.match(/^#view=(studio|palettes|reference|information)$/);
    if (match) setActiveView(match[1], { syncHash: false });
});

// ==========================================
// POPOVERS & ACCESSIBLE MENUS
// ==========================================

function setBasePickerOpen(isOpen, { restoreFocus = false } = {}) {
    const wasOpen = !elements.basePickerPopover.hidden;
    elements.basePickerPopover.hidden = !isOpen;
    elements.basePickerBtn.setAttribute("aria-expanded", String(isOpen));
    if (restoreFocus && wasOpen && !isOpen) {
        elements.basePickerBtn.focus();
    }
}

function setInspectorOpen(isOpen, { restoreFocus = false } = {}) {
    const wasOpen = !elements.inspectorPanel.hidden;
    elements.inspectorPanel.hidden = !isOpen;
    elements.inspectorFab.setAttribute("aria-expanded", String(isOpen));
    if (restoreFocus && wasOpen && !isOpen) {
        elements.inspectorFab.focus();
    }
}

function positionExportPopover(triggerEl) {
    const insets = readSafeInsets();
    const pad = 16;
    const rect = triggerEl.getBoundingClientRect();
    const popoverRect = elements.exportFormatPopover.getBoundingClientRect();
    const popoverWidth = Math.min(220, window.innerWidth - insets.left - insets.right - pad * 2);
    const popoverHeight = popoverRect.height || 190;
    const minLeft = insets.left + pad;
    const maxLeft = window.innerWidth - insets.right - pad - popoverWidth;
    const left = clamp(rect.right - popoverWidth, minLeft, Math.max(minLeft, maxLeft));
    const maxTop = window.innerHeight - insets.bottom - pad - popoverHeight;
    const top = clamp(rect.bottom + 8, insets.top + pad, Math.max(insets.top + pad, maxTop));
    elements.exportFormatPopover.style.left = `${left}px`;
    elements.exportFormatPopover.style.top = `${top}px`;
}

function setExportPopoverOpen(isOpen, { trigger = null, source = null, focusFirst = false } = {}) {
    if (activeExportTrigger) {
        activeExportTrigger.setAttribute("aria-expanded", "false");
    }

    if (!isOpen) {
        elements.exportFormatPopover.hidden = true;
        activeExportTrigger = null;
        activeExportSource = null;
        return;
    }

    activeExportTrigger = trigger;
    activeExportSource = source;
    if (trigger) {
        trigger.setAttribute("aria-expanded", "true");
    }
    elements.exportFormatPopover.hidden = false;
    if (trigger) {
        positionExportPopover(trigger);
    }
    if (focusFirst && exportOptionButtons.length > 0) {
        exportOptionButtons[0].focus();
    }
}

elements.basePickerBtn.addEventListener("click", event => {
    event.stopPropagation();
    setBasePickerOpen(elements.basePickerPopover.hidden);
});
elements.basePickerCloseBtn.addEventListener("click", () => {
    setBasePickerOpen(false, { restoreFocus: true });
});

elements.inspectorFab.addEventListener("click", event => {
    event.stopPropagation();
    setInspectorOpen(elements.inspectorPanel.hidden);
});
elements.inspectorCloseBtn.addEventListener("click", () => {
    setInspectorOpen(false, { restoreFocus: true });
});

elements.exportPaletteBtn.addEventListener("click", event => {
    event.stopPropagation();
    if (paletteEditor.getColors().length === 0 || paletteEditor.isEditing()) return;
    const isSame = !elements.exportFormatPopover.hidden && activeExportTrigger === elements.exportPaletteBtn;
    setExportPopoverOpen(!isSame, {
        trigger: elements.exportPaletteBtn,
        source: { type: "indexed" },
        focusFirst: true
    });
});

cardExportButtons.forEach(button => {
    button.addEventListener("click", event => {
        event.stopPropagation();
        const key = button.dataset.exportSource;
        const colors = sectionColors.get(key) || [];
        if (colors.length === 0) return;

        const isSame = !elements.exportFormatPopover.hidden && activeExportTrigger === button;
        setExportPopoverOpen(!isSame, {
            trigger: button,
            source: {
                type: "section",
                key,
                label: button.dataset.exportName || key
            },
            focusFirst: true
        });
    });
});

elements.exportFormatPopover.addEventListener("keydown", event => {
    const currentIndex = exportOptionButtons.indexOf(document.activeElement);
    if (event.key === "ArrowDown") {
        event.preventDefault();
        const next = (currentIndex + 1) % exportOptionButtons.length;
        exportOptionButtons[next].focus();
    } else if (event.key === "ArrowUp") {
        event.preventDefault();
        const prev = (currentIndex - 1 + exportOptionButtons.length) % exportOptionButtons.length;
        exportOptionButtons[prev].focus();
    }
});

document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    if (paletteEditor.getActiveTool()) {
        paletteEditor.closeTool({ restoreDraft: true });
        return;
    }
    if (paletteEditor.isMoveArmed()) {
        paletteEditor.clearMoveArmed();
        return;
    }
    if (!elements.exportFormatPopover.hidden) {
        const returnFocusTo = activeExportTrigger;
        setExportPopoverOpen(false);
        returnFocusTo?.focus();
        return;
    }
    if (!elements.basePickerPopover.hidden) {
        setBasePickerOpen(false, { restoreFocus: true });
        return;
    }
    if (!elements.inspectorPanel.hidden) {
        setInspectorOpen(false, { restoreFocus: true });
    }
});

document.addEventListener("click", event => {
    if (
        !elements.exportFormatPopover.hidden &&
        !elements.exportFormatPopover.contains(event.target) &&
        !activeExportTrigger?.contains(event.target)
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

window.addEventListener("resize", () => {
    if (!elements.exportFormatPopover.hidden && activeExportTrigger) {
        positionExportPopover(activeExportTrigger);
    }
});

window.addEventListener("scroll", () => {
    if (!elements.exportFormatPopover.hidden && activeExportTrigger) {
        positionExportPopover(activeExportTrigger);
    }
}, { passive: true });

// ==========================================
// FIXED BASE COLOR PICKS & WHEEL SHAPE
// ==========================================

document.querySelectorAll("[data-base-hex]").forEach(button => {
    button.addEventListener("click", () => {
        const hex = button.dataset.baseHex;
        if (hex) {
            updateColor(hex);
            setBasePickerOpen(false, { restoreFocus: true });
        }
    });
});

function setWheelShape(shape) {
    const valid = shape === "triangle" || shape === "square" ? shape : "wheel";
    wheelController.setShape(valid);
    writePref("wheelShape", valid);

    shapeButtons.forEach(btn => {
        const isActive = btn.dataset.wheelShape === valid;
        btn.classList.toggle("active", isActive);
        btn.setAttribute("aria-pressed", String(isActive));
    });

    if (valid === "wheel") elements.selectorTitle.textContent = t("selector.wheel");
    else if (valid === "triangle") elements.selectorTitle.textContent = t("selector.triangle");
    else elements.selectorTitle.textContent = t("selector.square");
}

shapeButtons.forEach(btn => {
    btn.addEventListener("click", () => setWheelShape(btn.dataset.wheelShape));
});

// ==========================================
// IMAGE PICKER & FILE IMPORT (CLICK + DRAG/DROP)
// ==========================================

function drawImagePicker() {
    if (!imageLoaded) return;

    imageCtx.clearRect(0, 0, wheelController.size, wheelController.size);
    imageCtx.drawImage(imageCache, 0, 0);

    const x = imageDrawRect.x + imageCursor.x * (imageDrawRect.width - 1);
    const y = imageDrawRect.y + imageCursor.y * (imageDrawRect.height - 1);
    drawMarker(imageCtx, x, y, wheelController.dpr);
}

function sampleImageCursor() {
    if (!imageLoaded) return;

    const px = Math.round(clamp(
        imageDrawRect.x + imageCursor.x * (imageDrawRect.width - 1),
        imageDrawRect.x,
        imageDrawRect.x + imageDrawRect.width - 1
    ));
    const py = Math.round(clamp(
        imageDrawRect.y + imageCursor.y * (imageDrawRect.height - 1),
        imageDrawRect.y,
        imageDrawRect.y + imageDrawRect.height - 1
    ));

    const pixel = imageCacheCtx.getImageData(px, py, 1, 1).data;
    drawImagePicker();
    updateColor(rgbToHex(pixel[0], pixel[1], pixel[2]));
}

async function loadPaletteFile(file) {
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    const baseName = file.name.replace(/\.[^.]+$/, "") || "Arcobaleno Palette";

    let colors = [];
    let name = baseName;

    try {
        if (ext === "act") {
            colors = parseActPalette(await file.arrayBuffer());
        } else if (ext === "gpl") {
            const parsed = parseGplPalette(await file.text(), baseName);
            colors = parsed.colors;
            name = parsed.name;
        }
    } catch (err) {
        console.error(`Arcobaleno: Failed to read ${file.name}.`, err);
        showStatusNotice(t("palettes.loadError"), { isError: true });
        return;
    }

    if (colors.length === 0) {
        console.error(`Arcobaleno: No colors found in ${file.name}.`);
        showStatusNotice(t("palettes.loadError"), { isError: true });
        return;
    }

    if (paletteEditor.isEditing()) {
        paletteEditor.exitEditMode({ discard: true });
    }

    imageLoaded = false;
    imageCacheCtx.clearRect(0, 0, wheelController.size, wheelController.size);
    imageCtx.clearRect(0, 0, wheelController.size, wheelController.size);
    imageCanvas.hidden = true;
    elements.imageEmptyMessage.textContent = t("palettes.loadedFile", { name: file.name });
    elements.imageEmptyState.hidden = false;
    elements.clearImageBtn.hidden = false;

    loadedPaletteName = name;
    updateColor(colors[0]);
    paletteEditor.renderPalette(colors, {
        sourceLabel: t("palettes.sourceImported", { name: file.name })
    });
}

function loadLocalImage(file) {
    if (!file) return;

    if (paletteEditor.isEditing()) {
        paletteEditor.exitEditMode({ discard: true });
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
        URL.revokeObjectURL(objectUrl);

        const inspection = inspectNativeImage(img, 256);
        const canvasSize = wheelController.size;

        imageCacheCtx.clearRect(0, 0, canvasSize, canvasSize);
        imageCacheCtx.imageSmoothingEnabled = !inspection.isIndexed;

        const scale = Math.min(canvasSize / img.width, canvasSize / img.height);
        const drawW = Math.max(1, Math.round(img.width * scale));
        const drawH = Math.max(1, Math.round(img.height * scale));
        const drawX = Math.round((canvasSize - drawW) / 2);
        const drawY = Math.round((canvasSize - drawH) / 2);

        imageCacheCtx.drawImage(img, drawX, drawY, drawW, drawH);

        imageDrawRect = { x: drawX, y: drawY, width: drawW, height: drawH };
        imageCursor = { x: 0.5, y: 0.5 };
        imageLoaded = true;
        loadedPaletteName = file.name.replace(/\.[^.]+$/, "") || "Arcobaleno Palette";

        elements.imageEmptyMessage.textContent = t("palettes.emptyDefault");
        elements.imageEmptyState.hidden = true;
        imageCanvas.hidden = false;
        elements.clearImageBtn.hidden = false;

        sampleImageCursor();

        const indexedColors = quantizeImageTo256(imageCacheCtx, imageDrawRect, 256, inspection);
        paletteEditor.renderPalette(indexedColors, {
            sourceLabel: inspection.isIndexed ? t("palettes.sourceExact") : t("palettes.sourcePrimary")
        });
    };

    img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        console.error("Arcobaleno: Failed to load image.");
        showStatusNotice(t("palettes.loadError"), { isError: true });
    };

    img.src = objectUrl;
}

function handleSelectedFile(file) {
    if (!file) return;
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (ext === "act" || ext === "gpl") loadPaletteFile(file);
    else loadLocalImage(file);
}

function clearLoadedImage() {
    if (paletteEditor.isEditing()) {
        paletteEditor.exitEditMode({ discard: true });
    }

    imageLoaded = false;
    imageCacheCtx.clearRect(0, 0, wheelController.size, wheelController.size);
    imageCtx.clearRect(0, 0, wheelController.size, wheelController.size);

    setExportPopoverOpen(false);
    elements.imageUploadInput.value = "";
    imageCanvas.hidden = true;
    elements.imageEmptyMessage.textContent = t("palettes.emptyDefault");
    elements.imageEmptyState.hidden = false;
    elements.clearImageBtn.hidden = true;

    paletteEditor.renderPalette([]);
}

function selectImagePosition(event) {
    if (!imageLoaded) return;

    const rect = imageCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const x = (event.clientX - rect.left) * (wheelController.size / rect.width);
    const y = (event.clientY - rect.top) * (wheelController.size / rect.height);

    imageCursor.x = clamp((x - imageDrawRect.x) / Math.max(1, imageDrawRect.width - 1), 0, 1);
    imageCursor.y = clamp((y - imageDrawRect.y) / Math.max(1, imageDrawRect.height - 1), 0, 1);

    sampleImageCursor();
}

elements.chooseImageBtn.addEventListener("click", () => elements.imageUploadInput.click());
elements.imageUploadInput.addEventListener("change", event => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) handleSelectedFile(file);
});
elements.clearImageBtn.addEventListener("click", clearLoadedImage);

elements.imagePickerPanel.addEventListener("dragover", event => {
    event.preventDefault();
    elements.imagePickerPanel.classList.add("is-dragover");
});

elements.imagePickerPanel.addEventListener("dragleave", event => {
    if (!elements.imagePickerPanel.contains(event.relatedTarget)) {
        elements.imagePickerPanel.classList.remove("is-dragover");
    }
});

elements.imagePickerPanel.addEventListener("drop", event => {
    event.preventDefault();
    elements.imagePickerPanel.classList.remove("is-dragover");
    const file = event.dataTransfer?.files?.[0];
    if (file) handleSelectedFile(file);
});

imageCanvas.addEventListener("pointerdown", event => {
    if (!imageLoaded) return;
    imageDragging = true;
    imageCanvas.setPointerCapture(event.pointerId);
    selectImagePosition(event);
});
imageCanvas.addEventListener("pointermove", event => {
    if (imageDragging) selectImagePosition(event);
});
const stopImageDrag = () => {
    imageDragging = false;
};
imageCanvas.addEventListener("pointerup", stopImageDrag);
imageCanvas.addEventListener("pointercancel", stopImageDrag);

imageCanvas.addEventListener("keydown", event => {
    if (!imageLoaded) return;

    const stepPx = (event.shiftKey ? 10 : 1) * wheelController.dpr;
    const dx = stepPx / Math.max(1, imageDrawRect.width - 1);
    const dy = stepPx / Math.max(1, imageDrawRect.height - 1);

    if (event.key === "ArrowRight") imageCursor.x = clamp(imageCursor.x + dx, 0, 1);
    else if (event.key === "ArrowLeft") imageCursor.x = clamp(imageCursor.x - dx, 0, 1);
    else if (event.key === "ArrowUp") imageCursor.y = clamp(imageCursor.y - dy, 0, 1);
    else if (event.key === "ArrowDown") imageCursor.y = clamp(imageCursor.y + dy, 0, 1);
    else return;

    event.preventDefault();
    sampleImageCursor();
});

// ==========================================
// EXPORT (WEB + CAPACITOR ANDROID NATIVE)
// ==========================================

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

function splitFileName(fileName) {
    const dot = fileName.lastIndexOf(".");
    if (dot <= 0) return { base: fileName, ext: "" };
    return { base: fileName.slice(0, dot), ext: fileName.slice(dot) };
}

async function findAvailableFileName(Filesystem, directory, folder, fileName) {
    const { base, ext } = splitFileName(fileName);
    let candidate = fileName;

    for (let i = 1; i <= 999; i++) {
        const fullPath = folder ? `${folder}/${candidate}` : candidate;
        try {
            await Filesystem.stat({ path: fullPath, directory });
            candidate = `${base} (${i})${ext}`;
        } catch {
            return { candidate, fullPath };
        }
    }

    const fallback = `${base}-${Date.now()}${ext}`;
    return {
        candidate: fallback,
        fullPath: folder ? `${folder}/${fallback}` : fallback
    };
}

async function exportNativeAndroidFile(blob, fileName) {
    const Filesystem = await resolveFilesystemPlugin();
    if (!Filesystem) return null;

    const directory = "DOCUMENTS";
    const folder = "Arcobaleno";
    const base64Data = await blobToBase64(blob);

    try {
        await Filesystem.mkdir({ path: folder, directory, recursive: true });
    } catch {
        // Folder may already exist
    }

    const { candidate, fullPath } = await findAvailableFileName(Filesystem, directory, folder, fileName);

    await Filesystem.writeFile({
        path: fullPath,
        data: base64Data,
        directory,
        recursive: true
    });

    return { directory, path: fullPath, fileName: candidate };
}

async function deliverExportBlob(blob, fileName, mimeType, title) {
    if (isCapacitorAndroidNative()) {
        try {
            const saved = await exportNativeAndroidFile(blob, fileName);
            if (saved) {
                showStatusNotice(t("export.savedNative", { name: saved.fileName, folder: "Documents/Arcobaleno" }));
                return;
            }
        } catch (err) {
            if (err && err.name === "AbortError") return;
            console.error("Capacitor native save failed:", err);
            showStatusNotice(t("export.saveFailed"), { isError: true });
            return;
        }
    }

    const file = new File([blob], fileName, { type: mimeType });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
            await navigator.share({ files: [file], title });
            return;
        } catch (err) {
            if (err && err.name === "AbortError") return;
        }
    }

    downloadBlob(blob, fileName);
}

async function exportPalette(format, source = activeExportSource) {
    const isSection = source?.type === "section";
    const colors = isSection ? (sectionColors.get(source.key) || []) : paletteEditor.getColors();
    const paletteName = isSection ? `Arcobaleno ${source.label}` : loadedPaletteName;
    const count = colors.length;
    if (count === 0) return;

    const slug = (paletteName || "arcobaleno")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "arcobaleno";

    const title = `${paletteName} (${count})`;

    if (format === "png") {
        const cols = Math.min(count, 16);
        const exportCanvas = buildPaletteExportCanvas(colors, 32, cols);
        const blob = await new Promise(resolve => exportCanvas.toBlob(resolve, "image/png"));
        if (!blob) return;

        await deliverExportBlob(blob, `${slug}-${count}-palette.png`, "image/png", title);
        return;
    }

    if (format === "act") {
        const blob = new Blob([buildActBytes(colors)], { type: "application/octet-stream" });
        await deliverExportBlob(blob, `${slug}-${count}.act`, "application/octet-stream", title);
        return;
    }

    if (format === "gpl") {
        const blob = new Blob([buildGplText(colors, paletteName)], { type: "text/plain;charset=utf-8" });
        await deliverExportBlob(blob, `${slug}-${count}.gpl`, "text/plain", title);
    }
}

exportOptionButtons.forEach(button => {
    button.addEventListener("click", async () => {
        const format = button.dataset.exportFormat;
        const source = activeExportSource;
        const focusTarget = activeExportTrigger;
        setExportPopoverOpen(false);
        await exportPalette(format, source);
        focusTarget?.focus();
    });
});

// ==========================================
// TONAL SCALE, HARMONIES & ANALYSIS
// ==========================================

function renderPalette(elementId, colors, unitKey = "harmonies.unit") {
    sectionColors.set(elementId, colors);

    const container = document.getElementById(elementId);
    if (!container) return;

    const card = container.closest(".harmony-card");
    const countLabel = card?.querySelector(".harmony-heading span");
    if (countLabel) {
        countLabel.textContent = `${colors.length} ${t(unitKey)}`;
    }

    container.replaceChildren();
    const fragment = document.createDocumentFragment();

    colors.forEach((color, index) => {
        const swatch = document.createElement("button");
        swatch.className = "palette-swatch";
        swatch.type = "button";
        swatch.title = t("swatch.title", { hex: color });
        swatch.setAttribute("aria-label", t("swatch.aria", { hex: color, index: index + 1 }));

        const colorBlock = document.createElement("span");
        colorBlock.className = "swatch-color";
        colorBlock.style.backgroundColor = color;

        const hexLabel = document.createElement("span");
        hexLabel.className = "swatch-hex";
        hexLabel.textContent = color;

        swatch.append(colorBlock, hexLabel);
        swatch.addEventListener("click", () => updateColor(color));
        fragment.appendChild(swatch);
    });

    container.appendChild(fragment);
}

function updateTonalScale(hex) {
    const groups = getTonalGroups(hex, 5);
    renderPalette("tonalTints", groups.tints, "tonal.unit");
    renderPalette("tonalShades", groups.shades, "tonal.unit");
    renderPalette("tonalLights", groups.lights, "tonal.unit");
}

function updateHarmonies(hex) {
    const harmonies = getHarmonies(hex);
    renderPalette("complementary", harmonies.complementary);
    renderPalette("analogous", harmonies.analogous);
    renderPalette("triadic", harmonies.triadic);
    renderPalette("splitComplementary", harmonies.splitComplementary);
    renderPalette("tetradic", harmonies.tetradic);
}

function updateAnalysis(rgb, hex) {
    const luminance = getRelativeLuminanceFromRgb(rgb);
    const whiteRatio = getContrastRatio(hex, "#FFFFFF");
    const blackRatio = getContrastRatio(hex, "#000000");

    elements.luminanceValue.textContent = luminance.toFixed(4);
    elements.whiteContrast.textContent = `${whiteRatio.toFixed(2)}:1`;
    elements.blackContrast.textContent = `${blackRatio.toFixed(2)}:1`;

    const isLight = luminance > 0.36;
    elements.inspectorFab.style.setProperty("--fab-color", hex);
    elements.inspectorFab.style.setProperty(
        "--fab-ring",
        isLight ? "rgba(20, 19, 26, 0.36)" : "rgba(255, 255, 255, 0.36)"
    );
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
    elements.hslInput.value = [Math.round(hsl.h), Math.round(hsl.s), Math.round(hsl.l)].join(", ");
    elements.hsvInput.value = [Math.round(currentHSV.h), Math.round(currentHSV.s), Math.round(currentHSV.v)].join(", ");
    elements.cmykInput.value = [Math.round(cmyk.c), Math.round(cmyk.m), Math.round(cmyk.y), Math.round(cmyk.k)].join(", ");

    elements.colorPreview.style.backgroundColor = normalizedHex;
    elements.paletteColorPreview.style.backgroundColor = normalizedHex;
    elements.currentHex.textContent = normalizedHex;
    elements.paletteCurrentHex.textContent = normalizedHex;

    const roundedV = Math.round(currentHSV.v);
    elements.brightnessSlider.value = roundedV;
    elements.brightnessValue.textContent = `${roundedV}%`;

    if (activeView === "studio" || paletteEditor.getActiveTool() === "replace-single") {
        wheelController.scheduleDraw();
    } else if (activeView === "palettes" && imageLoaded) {
        drawImagePicker();
    }

    updateTonalScale(normalizedHex);
    updateHarmonies(normalizedHex);
    updateAnalysis(rgb, normalizedHex);
    shadingViewer?.setPaletteColor(normalizedHex);

    return true;
}

// ==========================================
// INPUT LISTENERS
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
    if (!values || values.some(v => !Number.isInteger(v) || v < 0 || v > 255)) {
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
    const nextHex = rgbObjectToHex(hsvToRgb(scrubAnchorHue ?? currentHSV.h, currentHSV.s, currentHSV.v));
    updateColor(nextHex);
    paletteEditor.applySingleReplace(nextHex);
});

const finishBrightnessScrub = () => {
    if (!brightnessScrubbing) return;
    brightnessScrubbing = false;
    scrubAnchorHue = null;
    wheelController.invalidateInnerCache();
    wheelController.scheduleDraw();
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
            button.textContent = t("inspector.copied");
            setTimeout(() => {
                button.textContent = t("inspector.copy");
            }, 1200);
        } catch (error) {
            console.error("Clipboard error:", error);
            button.textContent = t("inspector.copyFailed");
        }
    });
});

// ==========================================
// 3D SHADING REFERENCE VIEWER
// ==========================================

const refStageCard = document.getElementById("refStageCard");
const objViewerCanvas = document.getElementById("objViewerCanvas");
const objUploadInput = document.getElementById("objUploadInput");
const chooseObjBtn = document.getElementById("chooseObjBtn");
const resetObjBtn = document.getElementById("resetObjBtn");

const shadingViewer = objViewerCanvas
    ? createShadingViewer({
        canvas: objViewerCanvas,
        yawSlider: document.getElementById("objYawSlider"),
        yawOutput: document.getElementById("objYawValue"),
        pitchSlider: document.getElementById("objPitchSlider"),
        pitchOutput: document.getElementById("objPitchValue"),
        zoomSlider: document.getElementById("objZoomSlider"),
        zoomOutput: document.getElementById("objZoomValue"),
        azimuthSlider: document.getElementById("lightAzimuthSlider"),
        azimuthOutput: document.getElementById("lightAzimuthValue"),
        elevationSlider: document.getElementById("lightElevationSlider"),
        elevationOutput: document.getElementById("lightElevationValue"),
        shadowSizeSlider: document.getElementById("shadowSizeSlider"),
        shadowSizeOutput: document.getElementById("shadowSizeValue"),
        fillSlider: document.getElementById("fillLightSlider"),
        fillOutput: document.getElementById("fillLightValue"),
        materialSelect: document.getElementById("objMaterialSelect"),
        paletteTintToggle: document.getElementById("objPaletteTintToggle"),
        valueCheckToggle: document.getElementById("objValueCheckToggle"),
        contactShadowToggle: document.getElementById("objContactShadowToggle"),
        turntableToggle: document.getElementById("objTurntableToggle"),
        lightPresetButtons: Array.from(document.querySelectorAll("[data-light-preset]")),
        cameraPresetButtons: Array.from(document.querySelectorAll("[data-camera-preset]")),
        joystickPad: document.getElementById("lightJoystickPad"),
        joystickKnob: document.getElementById("lightJoystickKnob"),
        joystickArrow: document.getElementById("lightJoystickArrow"),
        resetBtn: resetObjBtn,
        fitBtn: document.getElementById("fitObjBtn"),
        snapshotBtn: document.getElementById("snapshotObjBtn"),
        statusEl: document.getElementById("objModelStatus"),
        getActiveColor: () => currentHex,
        onStatus(name, triCount) {
            showStatusNotice(t("ref.loadedObj", { name, count: triCount }));
        }
    })
    : null;

async function handleObjFile(file) {
    if (!file || !shadingViewer) return;
    try {
        await shadingViewer.loadObjFile(file);
    } catch (err) {
        console.error("OBJ load failed:", err);
        showStatusNotice(t("ref.loadError"), { isError: true });
    }
}

chooseObjBtn?.addEventListener("click", () => objUploadInput?.click());
objUploadInput?.addEventListener("change", async event => {
    const file = event.target.files?.[0];
    event.target.value = "";
    await handleObjFile(file);
});

refStageCard?.addEventListener("dragover", event => {
    event.preventDefault();
    refStageCard.classList.add("is-dragover");
});

refStageCard?.addEventListener("dragleave", event => {
    if (!refStageCard.contains(event.relatedTarget)) {
        refStageCard.classList.remove("is-dragover");
    }
});

refStageCard?.addEventListener("drop", async event => {
    event.preventDefault();
    refStageCard.classList.remove("is-dragover");
    const file = event.dataTransfer?.files?.[0];
    if (file) await handleObjFile(file);
});

window.addEventListener("pagehide", () => shadingViewer?.dispose(), { once: true });

// ==========================================
// INITIALIZE APPLICATION
// ==========================================

setLocale(readStoredLocale(), { persist: false });
setWheelShape(readPref("wheelShape", "wheel"));
updateColor(INITIAL_HEX);

const initialHashMatch = window.location.hash.match(/^#view=(studio|palettes|reference|information)$/);
setActiveView(initialHashMatch ? initialHashMatch[1] : "studio", { syncHash: false });
