
/*
 * Arcobaleno - Color Engine
 * Version 0.2.0
 */

// Utility
function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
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
    return "#" + [r, g, b]
        .map(v => clamp(Math.round(v), 0, 255)
            .toString(16)
            .padStart(2, "0"))
        .join("")
        .toUpperCase();
}

// RGB -> HSL
export function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;

    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (delta !== 0) {
        s = delta / (1 - Math.abs(2 * l - 1));

        if (max === r) {
            h = 60 * (((g - b) / delta) % 6);
        } else if (max === g) {
            h = 60 * ((b - r) / delta + 2);
        } else {
            h = 60 * ((r - g) / delta + 4);
        }
    }

    return {
        h: (h + 360) % 360,
        s: s * 100,
        l: l * 100
    };
}

// HSL -> RGB
export function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = clamp(s, 0, 100) / 100;
    l = clamp(l, 0, 100) / 100;

    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs((h / 60) % 2 - 1));
    const m = l - c / 2;

    let r, g, b;

    if (h < 60)       [r, g, b] = [c, x, 0];
    else if (h < 120) [r, g, b] = [x, c, 0];
    else if (h < 180) [r, g, b] = [0, c, x];
    else if (h < 240) [r, g, b] = [0, x, c];
    else if (h < 300) [r, g, b] = [x, 0, c];
    else              [r, g, b] = [c, 0, x];

    return {
        r: Math.round((r + m) * 255),
        g: Math.round((g + m) * 255),
        b: Math.round((b + m) * 255)
    };
}

// HSL -> HEX
export function hslToHex(h, s, l) {
    const rgb = hslToRgb(h, s, l);
    return rgbToHex(rgb.r, rgb.g, rgb.b);
}

// RGB -> HSV
export function rgbToHsv(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;

    let h = 0;

    if (delta !== 0) {
        if (max === r) h = 60 * (((g - b) / delta) % 6);
        else if (max === g) h = 60 * ((b - r) / delta + 2);
        else h = 60 * ((r - g) / delta + 4);
    }

    return {
        h: (h + 360) % 360,
        s: max === 0 ? 0 : (delta / max) * 100,
        v: max * 100
    };
}

// HSV -> RGB
export function hsvToRgb(h, s, v) {
    h = ((h % 360) + 360) % 360;
    s = clamp(s, 0, 100) / 100;
    v = clamp(v, 0, 100) / 100;

    const c = v * s;
    const x = c * (1 - Math.abs((h / 60) % 2 - 1));
    const m = v - c;

    let r, g, b;

    if (h < 60)       [r, g, b] = [c, x, 0];
    else if (h < 120) [r, g, b] = [x, c, 0];
    else if (h < 180) [r, g, b] = [0, c, x];
    else if (h < 240) [r, g, b] = [0, x, c];
    else if (h < 300) [r, g, b] = [x, 0, c];
    else              [r, g, b] = [c, 0, x];

    return {
        r: Math.round((r + m) * 255),
        g: Math.round((g + m) * 255),
        b: Math.round((b + m) * 255)
    };
}

// RGB -> CMYK
export function rgbToCmyk(r, g, b) {
    const red = r / 255;
    const green = g / 255;
    const blue = b / 255;

    const k = 1 - Math.max(red, green, blue);

    if (k >= 1) {
        return { c: 0, m: 0, y: 0, k: 100 };
    }

    return {
        c: ((1 - red - k) / (1 - k)) * 100,
        m: ((1 - green - k) / (1 - k)) * 100,
        y: ((1 - blue - k) / (1 - k)) * 100,
        k: k * 100
    };
}

// CMYK -> RGB
export function cmykToRgb(c, m, y, k) {
    c = clamp(c, 0, 100) / 100;
    m = clamp(m, 0, 100) / 100;
    y = clamp(y, 0, 100) / 100;
    k = clamp(k, 0, 100) / 100;

    return {
        r: Math.round(255 * (1 - c) * (1 - k)),
        g: Math.round(255 * (1 - m) * (1 - k)),
        b: Math.round(255 * (1 - y) * (1 - k))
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

// Generate a color from an HSL hue rotation
export function rotateHue(hex, degrees) {
    const rgb = hexToRgb(hex);
    if (!rgb) return null;

    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

    return hslToHex(
        hsl.h + degrees,
        hsl.s,
        hsl.l
    );
}

// Generate a ten-color harmony palette
function generateHarmony(hex, offsets, baseIndex = 0) {
    const rgb = hexToRgb(hex);
    if (!rgb) return [];

    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

    const saturationChanges = [-4, 2, -2, 4, 0, -3, 3, -1, 1, 0];
    const lightnessChanges = [-8, -4, 4, 8, 0, -6, 6, -2, 2, 0];

    return offsets.map((offset, index) => {
        if (index === baseIndex) {
            return rgbToHex(rgb.r, rgb.g, rgb.b);
        }

        return hslToHex(
            hsl.h + offset,
            clamp(hsl.s + saturationChanges[index], 0, 100),
            clamp(hsl.l + lightnessChanges[index], 0, 100)
        );
    });
}

// Color harmony generators
export function getHarmonies(hex) {
    return {
        complementary: generateHarmony(
            hex,
            [0, 12, 24, 36, 48, 180, 192, 204, 216, 228]
        ),

        analogous: generateHarmony(
            hex,
            [-45, -35, -25, -15, 0, 10, 20, 30, 40, 50],
            4
        ),

        triadic: generateHarmony(
            hex,
            [0, 12, 24, 120, 132, 144, 240, 252, 264, 276]
        ),

        splitComplementary: generateHarmony(
            hex,
            [0, 15, 30, 150, 165, 180, 210, 225, 240, 255]
        ),

        tetradic: generateHarmony(
            hex,
            [0, 15, 30, 90, 105, 120, 180, 195, 210, 270]
        )
    };
}

// WCAG relative luminance
export function getRelativeLuminance(hex) {
    const rgb = hexToRgb(hex);
    if (!rgb) return null;

    const channels = [rgb.r, rgb.g, rgb.b].map(v => {
        v /= 255;

        return v <= 0.04045
            ? v / 12.92
            : Math.pow((v + 0.055) / 1.055, 2.4);
    });

    return (
        0.2126 * channels[0] +
        0.7152 * channels[1] +
        0.0722 * channels[2]
    );
}

// WCAG contrast ratio
export function getContrastRatio(hex1, hex2) {
    const l1 = getRelativeLuminance(hex1);
    const l2 = getRelativeLuminance(hex2);

    if (l1 === null || l2 === null) return null;

    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);

    return (lighter + 0.05) / (darker + 0.05);
}
