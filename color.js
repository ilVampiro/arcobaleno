/*
 * Arcobaleno - Color Engine
 * Version 0.5.0
 */

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function normalizeHue(degrees) {
    return ((degrees % 360) + 360) % 360;
}

function clampRgb(r, g, b) {
    return {
        r: clamp(Number(r) || 0, 0, 255),
        g: clamp(Number(g) || 0, 0, 255),
        b: clamp(Number(b) || 0, 0, 255)
    };
}

// HEX -> RGB
export function hexToRgb(hex) {
    if (typeof hex !== "string") return null;

    const clean = hex.trim().replace(/^#/, "");

    if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
        return null;
    }

    return {
        r: parseInt(clean.slice(0, 2), 16),
        g: parseInt(clean.slice(2, 4), 16),
        b: parseInt(clean.slice(4, 6), 16)
    };
}

// RGB -> HEX
export function rgbToHex(r, g, b) {
    const rgb = clampRgb(r, g, b);
    return "#" + [rgb.r, rgb.g, rgb.b]
        .map(v => Math.round(v).toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase();
}

// RGB -> HSL
export function rgbToHsl(r, g, b) {
    const clamped = clampRgb(r, g, b);
    const red = clamped.r / 255;
    const green = clamped.g / 255;
    const blue = clamped.b / 255;

    const max = Math.max(red, green, blue);
    const min = Math.min(red, green, blue);
    const delta = max - min;

    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (delta !== 0) {
        s = delta / (1 - Math.abs(2 * l - 1));

        if (max === red) {
            h = 60 * (((green - blue) / delta) % 6);
        } else if (max === green) {
            h = 60 * ((blue - red) / delta + 2);
        } else {
            h = 60 * ((red - green) / delta + 4);
        }
    }

    return {
        h: normalizeHue(h),
        s: clamp(s * 100, 0, 100),
        l: clamp(l * 100, 0, 100)
    };
}

// HSL -> RGB
export function hslToRgb(h, s, l) {
    const hue = normalizeHue(Number(h) || 0);
    const sat = clamp(Number(s) || 0, 0, 100) / 100;
    const light = clamp(Number(l) || 0, 0, 100) / 100;

    const c = (1 - Math.abs(2 * light - 1)) * sat;
    const x = c * (1 - Math.abs((hue / 60) % 2 - 1));
    const m = light - c / 2;

    let r, g, b;

    if (hue < 60)       [r, g, b] = [c, x, 0];
    else if (hue < 120) [r, g, b] = [x, c, 0];
    else if (hue < 180) [r, g, b] = [0, c, x];
    else if (hue < 240) [r, g, b] = [0, x, c];
    else if (hue < 300) [r, g, b] = [x, 0, c];
    else              [r, g, b] = [c, 0, x];

    return {
        r: clamp(Math.round((r + m) * 255), 0, 255),
        g: clamp(Math.round((g + m) * 255), 0, 255),
        b: clamp(Math.round((b + m) * 255), 0, 255)
    };
}

// HSL -> HEX
export function hslToHex(h, s, l) {
    const rgb = hslToRgb(h, s, l);
    return rgbToHex(rgb.r, rgb.g, rgb.b);
}

// RGB -> HSV
export function rgbToHsv(r, g, b) {
    const clamped = clampRgb(r, g, b);
    const red = clamped.r / 255;
    const green = clamped.g / 255;
    const blue = clamped.b / 255;

    const max = Math.max(red, green, blue);
    const min = Math.min(red, green, blue);
    const delta = max - min;

    let h = 0;

    if (delta !== 0) {
        if (max === red) h = 60 * (((green - blue) / delta) % 6);
        else if (max === green) h = 60 * ((blue - red) / delta + 2);
        else h = 60 * ((red - green) / delta + 4);
    }

    return {
        h: normalizeHue(h),
        s: max === 0 ? 0 : clamp((delta / max) * 100, 0, 100),
        v: clamp(max * 100, 0, 100)
    };
}

// HSV -> RGB
export function hsvToRgb(h, s, v) {
    const hue = normalizeHue(Number(h) || 0);
    const sat = clamp(Number(s) || 0, 0, 100) / 100;
    const val = clamp(Number(v) || 0, 0, 100) / 100;

    const c = val * sat;
    const x = c * (1 - Math.abs((hue / 60) % 2 - 1));
    const m = val - c;

    let r, g, b;

    if (hue < 60)       [r, g, b] = [c, x, 0];
    else if (hue < 120) [r, g, b] = [x, c, 0];
    else if (hue < 180) [r, g, b] = [0, c, x];
    else if (hue < 240) [r, g, b] = [0, x, c];
    else if (hue < 300) [r, g, b] = [x, 0, c];
    else              [r, g, b] = [c, 0, x];

    return {
        r: clamp(Math.round((r + m) * 255), 0, 255),
        g: clamp(Math.round((g + m) * 255), 0, 255),
        b: clamp(Math.round((b + m) * 255), 0, 255)
    };
}

// RGB -> CMYK (device-dependent approximation)
export function rgbToCmyk(r, g, b) {
    const clamped = clampRgb(r, g, b);
    const red = clamped.r / 255;
    const green = clamped.g / 255;
    const blue = clamped.b / 255;

    const k = 1 - Math.max(red, green, blue);

    if (k >= 1) {
        return { c: 0, m: 0, y: 0, k: 100 };
    }

    return {
        c: clamp(((1 - red - k) / (1 - k)) * 100, 0, 100),
        m: clamp(((1 - green - k) / (1 - k)) * 100, 0, 100),
        y: clamp(((1 - blue - k) / (1 - k)) * 100, 0, 100),
        k: clamp(k * 100, 0, 100)
    };
}

// CMYK -> RGB
export function cmykToRgb(c, m, y, k) {
    const cyan = clamp(Number(c) || 0, 0, 100) / 100;
    const magenta = clamp(Number(m) || 0, 0, 100) / 100;
    const yellow = clamp(Number(y) || 0, 0, 100) / 100;
    const key = clamp(Number(k) || 0, 0, 100) / 100;

    return {
        r: clamp(Math.round(255 * (1 - cyan) * (1 - key)), 0, 255),
        g: clamp(Math.round(255 * (1 - magenta) * (1 - key)), 0, 255),
        b: clamp(Math.round(255 * (1 - yellow) * (1 - key)), 0, 255)
    };
}

// RGB -> all supported formats
export function getColorValues(hex) {
    const rgb = hexToRgb(hex);
    if (!rgb) return null;

    return {
        hex: rgbToHex(rgb.r, rgb.g, rgb.b),
        rgb,
        hsl: rgbToHsl(rgb.r, rgb.g, rgb.b),
        hsv: rgbToHsv(rgb.r, rgb.g, rgb.b),
        cmyk: rgbToCmyk(rgb.r, rgb.g, rgb.b)
    };
}

export function rotateHue(hex, degrees) {
    const rgb = hexToRgb(hex);
    if (!rgb) return null;

    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    return hslToHex(hsl.h + degrees, hsl.s, hsl.l);
}

function mixRgb(a, b, t) {
    const amount = clamp(t, 0, 1);
    return {
        r: a.r + (b.r - a.r) * amount,
        g: a.g + (b.g - a.g) * amount,
        b: a.b + (b.b - a.b) * amount
    };
}

// Three distinct 5-swatch groups: tints (toward white), shades (toward black), lights (high-key pastel)
export function getTonalGroups(hex, count = 5) {
    const rgb = hexToRgb(hex);
    if (!rgb) {
        return { tints: [], shades: [], lights: [] };
    }

    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    const white = { r: 255, g: 255, b: 255 };
    const black = { r: 0, g: 0, b: 0 };

    const tints = Array.from({ length: count }, (_, i) => {
        const ratio = (i + 1) / (count + 1);
        const mixed = mixRgb(rgb, white, ratio * 0.85);
        return rgbToHex(mixed.r, mixed.g, mixed.b);
    });

    const shades = Array.from({ length: count }, (_, i) => {
        const ratio = (i + 1) / (count + 1);
        const mixed = mixRgb(rgb, black, ratio * 0.88);
        return rgbToHex(mixed.r, mixed.g, mixed.b);
    });

    const lightStops = [74, 80, 86, 91, 96];
    const lights = Array.from({ length: count }, (_, i) => {
        const idx = Math.round((i / Math.max(1, count - 1)) * (lightStops.length - 1));
        const targetL = lightStops[idx];
        const sat = clamp(hsl.s * (0.55 - (i / Math.max(1, count - 1)) * 0.25), 0, 100);
        return hslToHex(hsl.h, sat, targetL);
    });

    return { tints, shades, lights };
}

// Build a palette from explicit { offset, light, sat } steps
function generateHarmony(hex, steps) {
    const rgb = hexToRgb(hex);
    if (!rgb) return [];

    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

    return steps.map(({ offset, light = 0, sat = 0, isBase = false }) => {
        if (isBase) {
            return rgbToHex(rgb.r, rgb.g, rgb.b);
        }

        const hue = normalizeHue(hsl.h + offset);
        const s = clamp(hsl.s + sat, 0, 100);
        const l = clamp(hsl.l + light, 0, 100);

        return hslToHex(hue, s, l);
    });
}

export function getHarmonies(hex) {
    return {
        complementary: generateHarmony(hex, [
            { offset: 0, light: -14, sat: -4 },
            { offset: 0, isBase: true },
            { offset: 0, light: 14, sat: -6 },
            { offset: 180, light: -14, sat: -4 },
            { offset: 180, light: 0, sat: 0 },
            { offset: 180, light: 14, sat: -6 }
        ]),
        analogous: generateHarmony(hex, [
            { offset: -30 },
            { offset: -15 },
            { offset: 0, isBase: true },
            { offset: 15 },
            { offset: 30 }
        ]),
        triadic: generateHarmony(hex, [
            { offset: 0, isBase: true },
            { offset: 0, light: 14, sat: -6 },
            { offset: 120 },
            { offset: 120, light: -14, sat: -4 },
            { offset: 240 },
            { offset: 240, light: -14, sat: -4 }
        ]),
        splitComplementary: generateHarmony(hex, [
            { offset: 0, isBase: true },
            { offset: 0, light: 14, sat: -6 },
            { offset: 150 },
            { offset: 150, light: -14, sat: -4 },
            { offset: 210 },
            { offset: 210, light: -14, sat: -4 }
        ]),
        tetradic: generateHarmony(hex, [
            { offset: 0, isBase: true },
            { offset: 90 },
            { offset: 180 },
            { offset: 270 }
        ])
    };
}

// WCAG relative luminance (from pre-clamped RGB)
export function getRelativeLuminanceFromRgb(rgb) {
    if (!rgb) return null;

    const channels = [rgb.r, rgb.g, rgb.b].map(v => {
        const s = clamp(v, 0, 255) / 255;
        return s <= 0.04045
            ? s / 12.92
            : Math.pow((s + 0.055) / 1.055, 2.4);
    });

    return (
        0.2126 * channels[0] +
        0.7152 * channels[1] +
        0.0722 * channels[2]
    );
}

export function getRelativeLuminance(hex) {
    return getRelativeLuminanceFromRgb(hexToRgb(hex));
}

export function getContrastRatio(hex1, hex2) {
    const l1 = getRelativeLuminance(hex1);
    const l2 = getRelativeLuminance(hex2);

    if (l1 === null || l2 === null) return null;

    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);

    return (lighter + 0.05) / (darker + 0.05);
}
