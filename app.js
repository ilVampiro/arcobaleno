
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

// DOM elements
const colorPicker = document.getElementById("colorPicker");
const hexInput = document.getElementById("hexInput");
const rgbInput = document.getElementById("rgbInput");
const hslInput = document.getElementById("hslInput");
const hsvInput = document.getElementById("hsvInput");
const cmykInput = document.getElementById("cmykInput");

const colorPreview = document.getElementById("colorPreview");
const currentHex = document.getElementById("currentHex");

const wheel = document.getElementById("colorWheel");
const ctx = wheel.getContext("2d");
const wheelBase = document.createElement("canvas");
wheelBase.width = wheel.width;
wheelBase.height = wheel.height;

const wheelBaseCtx = wheelBase.getContext("2d");

const brightnessSlider = document.getElementById("brightnessSlider");
const brightnessValue = document.getElementById("brightnessValue");

const wheelCenter = wheel.width / 2;
const wheelRadius = wheelCenter - 8;

let currentHSV = {
    h: 254,
    s: 60,
    v: 84
};

let wheelBrightness = null;
let wheelDragging = false;

// Utility
function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function formatNumber(value) {
    return Number(value.toFixed(1)).toString();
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

// Color wheel rendering
function drawWheel() {
    const image = ctx.createImageData(wheel.width, wheel.height);
    const pixels = image.data;

    const value = currentHSV.v / 100;

    for (let y = 0; y < wheel.height; y++) {
        for (let x = 0; x < wheel.width; x++) {
            const dx = x - wheelCenter;
            const dy = y - wheelCenter;

            const distance = Math.sqrt(dx * dx + dy * dy);
            const index = (y * wheel.width + x) * 4;

            if (distance > wheelRadius) {
                pixels[index + 3] = 0;
                continue;
            }

            const saturation = distance / wheelRadius;
            const hue = (
                Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360
            ) % 360;

            const c = value * saturation;
            const h = hue / 60;
            const xValue = c * (1 - Math.abs((h % 2) - 1));
            const m = value - c;

            let r, g, b;

            if (h < 1)      [r, g, b] = [c, xValue, 0];
            else if (h < 2) [r, g, b] = [xValue, c, 0];
            else if (h < 3) [r, g, b] = [0, c, xValue];
            else if (h < 4) [r, g, b] = [0, xValue, c];
            else if (h < 5) [r, g, b] = [xValue, 0, c];
            else            [r, g, b] = [c, 0, xValue];

            pixels[index] = Math.round((r + m) * 255);
            pixels[index + 1] = Math.round((g + m) * 255);
            pixels[index + 2] = Math.round((b + m) * 255);
            pixels[index + 3] = 255;
        }
    }

    wheelBaseCtx.putImageData(image, 0, 0);
    wheelBrightness = currentHSV.v;

    ctx.clearRect(0, 0, wheel.width, wheel.height);
    ctx.drawImage(wheelBase, 0, 0);

    drawWheelMarker();
}

function drawWheelMarker() {
    const angle = (currentHSV.h - 90) * Math.PI / 180;
    const distance = currentHSV.s / 100 * wheelRadius;

    const x = wheelCenter + Math.cos(angle) * distance;
    const y = wheelCenter + Math.sin(angle) * distance;

    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.strokeStyle = "#17191f";
    ctx.lineWidth = 2;
    ctx.stroke();
}

function updateWheelMarker() {
    if (wheelBrightness !== currentHSV.v) {
        drawWheel();
        return;
    }

    ctx.clearRect(0, 0, wheel.width, wheel.height);
    ctx.drawImage(wheelBase, 0, 0);

    drawWheelMarker();
}

    // Redraw the cached wheel without regenerating its pixels.
    // The wheel canvas is small, so clearing and redrawing is inexpensive.
    const angle = (currentHSV.h - 90) * Math.PI / 180;
    const distance = currentHSV.s / 100 * wheelRadius;

    const x = wheelCenter + Math.cos(angle) * distance;
    const y = wheelCenter + Math.sin(angle) * distance;

    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.strokeStyle = "#17191f";
    ctx.lineWidth = 2;
    ctx.stroke();
}

// Wheel interaction
function selectWheelPosition(event) {
    const rect = wheel.getBoundingClientRect();

    const scaleX = wheel.width / rect.width;
    const scaleY = wheel.height / rect.height;

    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;

    const dx = x - wheelCenter;
    const dy = y - wheelCenter;

    const distance = Math.sqrt(dx * dx + dy * dy);

    const saturation = clamp(
        distance / wheelRadius * 100,
        0,
        100
    );

    const hue = (
        Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360
    ) % 360;

    currentHSV.h = hue;
    currentHSV.s = saturation;

    updateColor(
        rgbToHex(
            ...Object.values(
                hsvToRgb(currentHSV.h, currentHSV.s, currentHSV.v)
            )
        )
    );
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

    updateColor(
        rgbToHex(
            ...Object.values(
                hsvToRgb(currentHSV.h, currentHSV.s, currentHSV.v)
            )
        )
    );
});

// Update the entire application from one HEX color
function updateColor(hex) {
    const rgb = hexToRgb(hex);

    if (!rgb) return;

    const normalizedHex = rgbToHex(rgb.r, rgb.g, rgb.b);

    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    currentHSV = rgbToHsv(rgb.r, rgb.g, rgb.b);
    const cmyk = rgbToCmyk(rgb.r, rgb.g, rgb.b);

    colorPicker.value = normalizedHex;
    hexInput.value = normalizedHex;

    rgbInput.value = [
        rgb.r,
        rgb.g,
        rgb.b
    ].join(", ");

    hslInput.value = [
        Math.round(hsl.h),
        Math.round(hsl.s),
        Math.round(hsl.l)
    ].join(", ");

    hsvInput.value = [
        Math.round(currentHSV.h),
        Math.round(currentHSV.s),
        Math.round(currentHSV.v)
    ].join(", ");

    cmykInput.value = [
        Math.round(cmyk.c),
        Math.round(cmyk.m),
        Math.round(cmyk.y),
        Math.round(cmyk.k)
    ].join(", ");

    colorPreview.style.backgroundColor = normalizedHex;
    currentHex.textContent = normalizedHex;

    brightnessSlider.value = Math.round(currentHSV.v);
    brightnessValue.textContent = `${Math.round(currentHSV.v)}%`;

    updateWheelMarker();
    updateHarmonies(normalizedHex);
    updateAnalysis(normalizedHex);
}

// Harmony rendering
function renderPalette(elementId, colors) {
    const container = document.getElementById(elementId);

    container.replaceChildren();

    colors.forEach((color, index) => {
        const swatch = document.createElement("button");

        swatch.className = "palette-swatch";
        swatch.type = "button";
        swatch.style.backgroundColor = color;
        swatch.title = `${color} — Click to select`;

        swatch.setAttribute(
            "aria-label",
            `Select color ${color}, position ${index + 1}`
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

// Color analysis
function updateAnalysis(hex) {
    const luminance = getRelativeLuminance(hex);

    const whiteRatio = getContrastRatio(hex, "#FFFFFF");
    const blackRatio = getContrastRatio(hex, "#000000");

    document.getElementById("luminanceValue").textContent =
        luminance.toFixed(4);

    document.getElementById("whiteContrast").textContent =
        `${whiteRatio.toFixed(2)}:1`;

    document.getElementById("blackContrast").textContent =
        `${blackRatio.toFixed(2)}:1`;
}

// HEX input
hexInput.addEventListener("change", event => {
    let value = event.target.value.trim();

    if (!value.startsWith("#")) {
        value = "#" + value;
    }

    if (hexToRgb(value)) {
        updateColor(value);
    } else {
        hexInput.value = colorPicker.value;
    }
});

// Native color picker
colorPicker.addEventListener("input", event => {
    updateColor(event.target.value);
});

// RGB input
rgbInput.addEventListener("change", event => {
    const values = parseValues(event.target.value, 3);

    if (!values || values.some(v => v < 0 || v > 255)) {
        updateColor(colorPicker.value);
        return;
    }

    updateColor(rgbToHex(...values));
});

// HSL input
hslInput.addEventListener("change", event => {
    const values = parseValues(event.target.value, 3);

    if (
        !values ||
        values[0] < 0 || values[0] > 360 ||
        values[1] < 0 || values[1] > 100 ||
        values[2] < 0 || values[2] > 100
    ) {
        updateColor(colorPicker.value);
        return;
    }

    updateColor(
        rgbToHex(
            ...Object.values(hslToRgb(...values))
        )
    );
});

// HSV input
hsvInput.addEventListener("change", event => {
    const values = parseValues(event.target.value, 3);

    if (
        !values ||
        values[0] < 0 || values[0] > 360 ||
        values[1] < 0 || values[1] > 100 ||
        values[2] < 0 || values[2] > 100
    ) {
        updateColor(colorPicker.value);
        return;
    }

    updateColor(
        rgbToHex(
            ...Object.values(hsvToRgb(...values))
        )
    );
});

// CMYK input
cmykInput.addEventListener("change", event => {
    const values = parseValues(event.target.value, 4);

    if (!values || values.some(v => v < 0 || v > 100)) {
        updateColor(colorPicker.value);
        return;
    }

    updateColor(
        rgbToHex(
            ...Object.values(cmykToRgb(...values))
        )
    );
});

// Brightness slider
brightnessSlider.addEventListener("input", event => {
    currentHSV.v = Number(event.target.value);

    brightnessValue.textContent = `${currentHSV.v}%`;

    const rgb = hsvToRgb(
        currentHSV.h,
        currentHSV.s,
        currentHSV.v
    );

    updateColor(rgbToHex(rgb.r, rgb.g, rgb.b));
});

// Copy buttons
document.querySelectorAll("[data-copy]").forEach(button => {
    button.addEventListener("click", async () => {
        const input = document.getElementById(button.dataset.copy);

        try {
            await navigator.clipboard.writeText(input.value);

            button.textContent = "Copied!";

            setTimeout(() => {
                button.textContent = "Copy";
            }, 1200);
        } catch {
            button.textContent = "Copy failed";
        }
    });
});

// Initialize
updateColor(colorPicker.value);
