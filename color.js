
/*
 * Arcobaleno - Color Engine
 * Version 0.1.0
 */

// HEX -> RGB
export function hexToRgb(hex) {
    const clean = hex.replace("#", "");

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
        .map(v => Math.round(v)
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

        switch (max) {
            case r:
                h = 60 * (((g - b) / delta) % 6);
                break;
            case g:
                h = 60 * ((b - r) / delta + 2);
                break;
            case b:
                h = 60 * ((r - g) / delta + 4);
                break;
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
    s /= 100;
    l /= 100;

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

// Color harmony generators
export function getHarmonies(hex) {
    return {
        complementary: [
            hex,
            rotateHue(hex, 180)
        ],

        analogous: [
            rotateHue(hex, -30),
            hex,
            rotateHue(hex, 30)
        ],

        triadic: [
            hex,
            rotateHue(hex, 120),
            rotateHue(hex, 240)
        ],

        splitComplementary: [
            hex,
            rotateHue(hex, 150),
            rotateHue(hex, 210)
        ],

        tetradic: [
            hex,
            rotateHue(hex, 90),
            rotateHue(hex, 180),
            rotateHue(hex, 270)
        ]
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
