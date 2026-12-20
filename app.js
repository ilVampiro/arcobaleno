
import {
    hexToRgb,
    rgbToHex,
    rgbToHsl,
    hslToRgb,
    rgbToHsv,
    hsvToRgb,
    rgbToCmyk,
    cmykToRgb,
    getHarmonies,
    getRelativeLuminance,
    getContrastRatio
} from "./color.js";

// ==========================================
// DOM REFERENCES
// ==========================================

const elements = {
    colorPicker: document.getElementById("colorPicker"),
    hexInput: document.getElementById("hexInput"),
    rgbInput: document.getElementById("rgbInput"),
    hslInput: document.getElementById("hslInput"),
    hsvInput: document.getElementById("hsvInput"),
    cmykInput: document.getElementById("cmykInput"),

    colorPreview: document.getElementById("colorPreview"),
    currentHex: document.getElementById("currentHex"),

    wheel: document.getElementById("colorWheel"),

    brightnessSlider: document.getElementById("brightnessSlider"),
    brightnessValue: document.getElementById("brightnessValue"),

    luminanceValue: document.getElementById("luminanceValue"),
    whiteContrast: document.getElementById("whiteContrast"),
    blackContrast: document.getElementById("blackContrast")
};

// Check that the HTML contains all required elements.
for (const [name, element] of Object.entries(elements)) {
    if (!element) {
        throw new Error(`Arcobaleno: Missing HTML element: ${name}`);
    }
}

// ==========================================
// COLOR WHEEL STATE
// ==========================================

const wheel = elements.wheel;
const ctx = wheel.getContext("2d");

if (!ctx) {
    throw new Error("Arcobaleno: Could not initialize the color wheel canvas.");
}

const wheelCenter = wheel.width / 2;
const wheelRadius = wheelCenter - 8;

// Separate canvas stores the wheel without its selection marker.
const wheelCache = document.createElement("canvas");
wheelCache.width = wheel.width;
wheelCache.height = wheel.height;

const cacheCtx = wheelCache.getContext("2d");

let currentHSV = {
    h: 254,
    s: 60,
    v: 84
};

let cachedBrightness = null;
let wheelDragging = false;

// ==========================================
// UTILITIES
// ==========================================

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

// ==========================================
// COLOR WHEEL RENDERING
// ==========================================

function buildWheel() {
    const image = cacheCtx.createImageData(
        wheel.width,
        wheel.height
    );

    const pixels = image.data;
    const value = currentHSV.v / 100;

    for (let y = 0; y < wheel.height; y++) {
        for (let x = 0; x < wheel.width; x++) {
            const dx = x - wheelCenter;
            const dy = y - wheelCenter;

            const distance = Math.sqrt(dx * dx + dy * dy);
            const index = (y * wheel.width + x) * 4;

            // Outside the circular wheel.
            if (distance > wheelRadius) {
                pixels[index + 3] = 0;
                continue;
            }

            const saturation = distance / wheelRadius;

            const hue = (
                Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360
            ) % 360;

            // HSV to RGB.
            const c = value * saturation;
            const h = hue / 60;
            const xValue = c * (
                1 - Math.abs((h % 2) - 1)
            );
            const m = value - c;

            let r, g, b;

            if (h < 1) {
                [r, g, b] = [c, xValue, 0];
            } else if (h < 2) {
                [r, g, b] = [xValue, c, 0];
            } else if (h < 3) {
                [r, g, b] = [0, c, xValue];
            } else if (h < 4) {
                [r, g, b] = [0, xValue, c];
            } else if (h < 5) {
                [r, g, b] = [xValue, 0, c];
            } else {
                [r, g, b] = [c, 0, xValue];
            }

            pixels[index] = Math.round((r + m) * 255);
            pixels[index + 1] = Math.round((g + m) * 255);
            pixels[index + 2] = Math.round((b + m) * 255);
            pixels[index + 3] = 255;
        }
    }

    cacheCtx.putImageData(image, 0, 0);

    cachedBrightness = currentHSV.v;
}

function drawWheel() {
    // Rebuild only when brightness changes.
    if (cachedBrightness !== currentHSV.v) {
        buildWheel();
    }

    // Draw the clean wheel.
    ctx.clearRect(0, 0, wheel.width, wheel.height);
    ctx.drawImage(wheelCache, 0, 0);

    drawWheelMarker();
}

function drawWheelMarker() {
    const angle = (
        currentHSV.h - 90
    ) * Math.PI / 180;

    const distance = (
        currentHSV.s / 100
    ) * wheelRadius;

    const x = wheelCenter + Math.cos(angle) * distance;
    const y = wheelCenter + Math.sin(angle) * distance;

    // Outer white ring.
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Inner dark ring.
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.strokeStyle = "#17191f";
    ctx.lineWidth = 2;
    ctx.stroke();
}

// ==========================================
// COLOR WHEEL INTERACTION
// ==========================================

function selectWheelPosition(event) {
    const rect = wheel.getBoundingClientRect();

    const scaleX = wheel.width / rect.width;
    const scaleY = wheel.height / rect.height;

    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;

    const dx = x - wheelCenter;
    const dy = y - wheelCenter;

    const distance = Math.sqrt(dx * dx + dy * dy);

    // Ignore clicks outside the wheel.
    if (distance > wheelRadius) {
        return;
    }

    currentHSV.s = clamp(
        distance / wheelRadius * 100,
        0,
        100
    );

    currentHSV.h = (
        Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360
    ) % 360;

    const rgb = hsvToRgb(
        currentHSV.h,
        currentHSV.s,
        currentHSV.v
    );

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

wheel.addEventListener("pointerup", () => {
    wheelDragging = false;
});

wheel.addEventListener("pointercancel", () => {
    wheelDragging = false;
});

wheel.addEventListener("keydown", event => {
    const hueStep = event.shiftKey ? 10 : 1;
    const saturationStep = 1;

    if (event.key === "ArrowRight") {
        currentHSV.h += hueStep;
    } else if (event.key === "ArrowLeft") {
        currentHSV.h -= hueStep;
    } else if (event.key === "ArrowUp") {
        currentHSV.s = clamp(
            currentHSV.s + saturationStep,
            0,
            100
        );
    } else if (event.key === "ArrowDown") {
        currentHSV.s = clamp(
            currentHSV.s - saturationStep,
            0,
            100
        );
    } else {
        return;
    }

    event.preventDefault();

    const rgb = hsvToRgb(
        currentHSV.h,
        currentHSV.s,
        currentHSV.v
    );

    updateColor(rgbObjectToHex(rgb));
});

// ==========================================
// HARMONY PALETTES
// ==========================================

function renderPalette(elementId, colors) {
    const container = document.getElementById(elementId);

    if (!container) {
        console.error(`Arcobaleno: Missing palette: ${elementId}`);
        return;
    }

    container.replaceChildren();

    colors.forEach((color, index) => {
        const swatch = document.createElement("button");

        swatch.className = "palette-swatch";
        swatch.type = "button";
        swatch.style.backgroundColor = color;

        swatch.title = `${color} — Click to select`;

        swatch.setAttribute(
            "aria-label",
            `Select ${color}, color ${index + 1}`
        );

        swatch.addEventListener("click", () => {
            updateColor(color);
        });

        container.appendChild(swatch);
    });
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

function updateAnalysis(hex) {
    const luminance = getRelativeLuminance(hex);

    const whiteRatio = getContrastRatio(hex, "#FFFFFF");
    const blackRatio = getContrastRatio(hex, "#000000");

    elements.luminanceValue.textContent =
        luminance.toFixed(4);

    elements.whiteContrast.textContent =
        `${whiteRatio.toFixed(2)}:1`;

    elements.blackContrast.textContent =
        `${blackRatio.toFixed(2)}:1`;
}

// ==========================================
// CENTRAL COLOR UPDATE
// ==========================================

function updateColor(hex) {
    const rgb = hexToRgb(hex);

    if (!rgb) {
        return false;
    }

    const normalizedHex = rgbToHex(
        rgb.r,
        rgb.g,
        rgb.b
    );

    const hsl = rgbToHsl(
        rgb.r,
        rgb.g,
        rgb.b
    );

    currentHSV = rgbToHsv(
        rgb.r,
        rgb.g,
        rgb.b
    );

    const cmyk = rgbToCmyk(
        rgb.r,
        rgb.g,
        rgb.b
    );

    // HEX
    elements.hexInput.value = normalizedHex;

    // RGB
    elements.rgbInput.value = [
        rgb.r,
        rgb.g,
        rgb.b
    ].join(", ");

    // HSL
    elements.hslInput.value = [
        Math.round(hsl.h),
        Math.round(hsl.s),
        Math.round(hsl.l)
    ].join(", ");

    // HSV
    elements.hsvInput.value = [
        Math.round(currentHSV.h),
        Math.round(currentHSV.s),
        Math.round(currentHSV.v)
    ].join(", ");

    // CMYK
    elements.cmykInput.value = [
        Math.round(cmyk.c),
        Math.round(cmyk.m),
        Math.round(cmyk.y),
        Math.round(cmyk.k)
    ].join(", ");

    // Preview
    elements.colorPicker.value = normalizedHex;
    elements.colorPreview.style.backgroundColor = normalizedHex;
    elements.currentHex.textContent = normalizedHex;

    // Brightness
    elements.brightnessSlider.value = Math.round(currentHSV.v);
    elements.brightnessValue.textContent =
        `${Math.round(currentHSV.v)}%`;

    // Other tools
    drawWheel();
    updateHarmonies(normalizedHex);
    updateAnalysis(normalizedHex);

    return true;
}

// ==========================================
// INPUT EVENT LISTENERS
// ==========================================

// HEX
elements.hexInput.addEventListener("change", event => {
    let value = event.target.value.trim();

    if (!value.startsWith("#")) {
        value = "#" + value;
    }

    if (!updateColor(value)) {
        updateColor(elements.colorPicker.value);
    }
});

// Native color picker
elements.colorPicker.addEventListener("input", event => {
    updateColor(event.target.value);
});

// RGB
elements.rgbInput.addEventListener("change", event => {
    const values = parseValues(event.target.value, 3);

    if (!values || values.some(v => v < 0 || v > 255)) {
        updateColor(elements.colorPicker.value);
        return;
    }

    updateColor(rgbToHex(...values));
});

// HSL
elements.hslInput.addEventListener("change", event => {
    const values = parseValues(event.target.value, 3);

    if (
        !values ||
        values[0] < 0 || values[0] > 360 ||
        values[1] < 0 || values[1] > 100 ||
        values[2] < 0 || values[2] > 100
    ) {
        updateColor(elements.colorPicker.value);
        return;
    }

    const rgb = hslToRgb(...values);

    updateColor(rgbObjectToHex(rgb));
});

// HSV
elements.hsvInput.addEventListener("change", event => {
    const values = parseValues(event.target.value, 3);

    if (
        !values ||
        values[0] < 0 || values[0] > 360 ||
        values[1] < 0 || values[1] > 100 ||
        values[2] < 0 || values[2] > 100
    ) {
        updateColor(elements.colorPicker.value);
        return;
    }

    const rgb = hsvToRgb(...values);

    updateColor(rgbObjectToHex(rgb));
});

// CMYK
elements.cmykInput.addEventListener("change", event => {
    const values = parseValues(event.target.value, 4);

    if (!values || values.some(v => v < 0 || v > 100)) {
        updateColor(elements.colorPicker.value);
        return;
    }

    const rgb = cmykToRgb(...values);

    updateColor(rgbObjectToHex(rgb));
});

// Brightness
elements.brightnessSlider.addEventListener("input", event => {
    currentHSV.v = Number(event.target.value);

    const rgb = hsvToRgb(
        currentHSV.h,
        currentHSV.s,
        currentHSV.v
    );

    updateColor(rgbObjectToHex(rgb));
});

// ==========================================
// COPY BUTTONS
// ==========================================

document.querySelectorAll("[data-copy]").forEach(button => {
    button.addEventListener("click", async () => {
        const input = document.getElementById(
            button.dataset.copy
        );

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

updateColor(elements.colorPicker.value);
