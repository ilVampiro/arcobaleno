/*
 * Arcobaleno - Color Engine
 * Version 0.3.0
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

// Build a 10-swatch palette from chord offsets + controlled tonal ramps
function generateHarmony(hex, offsets, baseIndex = 0) {
    const rgb = hexToRgb(hex);
    if (!rgb) return [];

    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    const lightnessRamp = [-16, -10, -5, 0, 6, 12, 18, -8, 8, 0];
    const saturationRamp = [-6, -3, 0, 0, -4, -8, -12, 4, 2, 0];

    return offsets.map((offset, index) => {
        if (index === baseIndex) {
            return rgbToHex(rgb.r, rgb.g, rgb.b);
        }

        const hue = normalizeHue(hsl.h + offset);
        const sat = clamp(hsl.s + saturationRamp[index], 0, 100);
        const light = clamp(hsl.l + lightnessRamp[index], 0, 100);

        return hslToHex(hue, sat, light);
    });
}

export function getHarmonies(hex) {
    return {
        complementary: generateHarmony(
            hex,
            [0, 0, 0, 0, 0, 180, 180, 180, 180, 180],
            0
        ),
        analogous: generateHarmony(
            hex,
            [-30, -30, -15, -15, 0, 15, 15, 30, 30, 0],
            4
        ),
        triadic: generateHarmony(
            hex,
            [0, 0, 0, 120, 120, 120, 240, 240, 240, 0],
            0
        ),
        splitComplementary: generateHarmony(
            hex,
            [0, 0, 0, 150, 150, 210, 210, 150, 210, 0],
            0
        ),
        tetradic: generateHarmony(
            hex,
            [0, 0, 90, 90, 180, 180, 270, 270, 90, 0],
            0
        )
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
