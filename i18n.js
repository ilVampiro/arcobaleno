/*
 * Arcobaleno - Internationalization (i18n)
 * Version 0.1.0
 */

const STORAGE_KEY = "arcobaleno:locale";

const locales = {
    en: {
        // Header & Nav
        "brand.subtitle": "COLOR LABORATORY",
        "nav.aria": "Primary views",
        "nav.studio": "Color Studio",
        "nav.palettes": "Palettes",
        "nav.reference": "Reference",

        // Studio
        "studio.title": "Color explorer",
        "studio.subtitle": "Select, inspect and manipulate colors.",
        "selector.wheel": "Color wheel",
        "selector.triangle": "Color triangle",
        "selector.square": "Color square",
        "selector.modeAria": "Color wheel shape",
        "selector.mode.wheel": "Wheel",
        "selector.mode.triangle": "Triangle",
        "selector.mode.square": "Square",
        "selector.canvasAria": "Interactive HSV color selector. Left and right arrows adjust hue; up and down arrows adjust saturation.",
        "selector.canvasValueText": "{h} degrees hue, {s}% saturation, {v}% value",
        "selector.brightness": "Brightness",
        "preview.currentColor": "CURRENT COLOR",
        "preview.sampledColor": "SAMPLED COLOR",

        // Base picks
        "base.eyebrow": "BASE COLOR PICKS",
        "base.copy": "Fixed primary, secondary & tertiary swatches.",
        "base.button": "Spectrum picks",
        "base.regionAria": "Fixed base color picks",
        "base.popoverTitle": "BASE PICKS",
        "base.closeAria": "Close base color picks",
        "base.primary": "Primary",
        "base.secondary": "Secondary",
        "base.tertiary": "Tertiary",

        // Tonal scale & Harmonies
        "tonal.title": "Tonal scale",
        "tonal.subtitle": "Shades and light tints derived from the active color.",
        "tonal.heading": "Active hue ramp",
        "tonal.unit": "TONES",
        "harmonies.title": "Color harmonies",
        "harmonies.subtitle": "Balanced color-theory chords with supporting tones.",
        "harmonies.unit": "COLORS",
        "harmonies.complementary": "Complementary",
        "harmonies.analogous": "Analogous",
        "harmonies.triadic": "Triadic",
        "harmonies.splitComplementary": "Split Complementary",
        "harmonies.tetradic": "Tetradic",
        "swatch.title": "{hex} — Click to select",
        "swatch.aria": "Select {hex}, color {index}",

        // Palettes view
        "palettes.title": "Image color analyzer",
        "palettes.subtitle": "Sample pixels, quantize images, or load Adobe .act and GIMP .gpl palettes.",
        "palettes.samplerTitle": "Image sampler",
        "palettes.canvasAria": "Image color picker. Click, drag, or use arrow keys to sample a pixel color.",
        "palettes.emptyDefault": "Load a local image, .act table, or .gpl palette to inspect colors.",
        "palettes.loadedFile": "Loaded \"{name}\"",
        "palettes.chooseFile": "Choose file",
        "palettes.clear": "Clear",
        "palettes.indexedTitle": "Indexed {count}-color palette",
        "palettes.indexedTitleDefault": "Indexed palette",
        "palettes.indexedAria": "{count} indexed colors",
        "palettes.indexedMeta": "{count} colors ({source}). Tap any swatch to select it.",
        "palettes.indexedMetaEdited": "{count} colors (edited). Tap any swatch to select it.",
        "palettes.indexedMetaDefault": "{count} colors. Tap any swatch to select it.",
        "palettes.sourceExtracted": "Extracted from the loaded image",
        "palettes.sourceExact": "Exact indexed colors extracted from the image",
        "palettes.sourcePrimary": "Primary colors extracted from the image",
        "palettes.sourceImported": "Imported from {name}",
        "palettes.editMeta": "Edit mode: click to select, Shift+click for range, or drag selected swatches to reorder.",
        "palettes.swatchSlotTitle": "{hex} — Slot {slot}",
        "palettes.swatchSlotAria": "Palette color {slot}: {hex}",

        // Actions & Export
        "actions.edit": "Edit",
        "actions.export": "Export",
        "export.menuAria": "Choose palette export format",
        "export.pngSub": "Swatch grid image",
        "export.actSub": "Adobe Color Table",
        "export.gplSub": "GIMP Palette text",

        // Palette Editor
        "editor.statusDefault": "{count} selected (drag to reorder)",
        "editor.statusMoveArmed": "{count} selected — click a swatch to move here",
        "editor.selectAll": "Select all",
        "editor.clearSel": "Clear selection",
        "editor.replace": "Replace",
        "editor.shiftDrift": "Shift drift",
        "editor.move": "Move",
        "editor.tone": "Tone",
        "editor.delete": "Delete",
        "editor.undo": "Undo",
        "editor.redo": "Redo",
        "editor.save": "Save edits",
        "editor.cancel": "Cancel",
        "editor.dialogAria": "Palette color editor",
        "editor.closeToolAria": "Close editor tool",
        "editor.toolReplaceSingle": "Replace selected color",
        "editor.toolToneBatch": "Tone drift ({count} colors)",
        "editor.toolReplaceBatch": "Relative color drift ({count} colors)",
        "editor.driftHue": "Hue drift",
        "editor.driftSat": "Saturation drift",
        "editor.driftLight": "Tone / Lightness drift",

        // Reference
        "ref.title": "Reference",
        "ref.subtitle": "Color representations, contrast ratios, and navigation shortcuts.",
        "ref.spacesTitle": "Color Spaces",
        "ref.spacesHexRgb": "HEX / RGB:",
        "ref.spacesHexRgbDesc": "sRGB display channels (0–255).",
        "ref.spacesHslHsv": "HSL / HSV:",
        "ref.spacesHslHsvDesc": "Cylindrical hue (0–360°), saturation, and lightness/value.",
        "ref.spacesCmyk": "CMYK:",
        "ref.spacesCmykDesc": "Approximate subtractive conversion; final print depends on ICC profile.",
        "ref.wcagTitle": "WCAG Contrast",
        "ref.wcagAANormal": "AA Normal Text:",
        "ref.wcagAANormalDesc": "At least 4.5:1 against background.",
        "ref.wcagAALarge": "AA Large Text / UI:",
        "ref.wcagAALargeDesc": "At least 3.0:1.",
        "ref.wcagAAA": "AAA Normal Text:",
        "ref.wcagAAADesc": "At least 7.0:1.",
        "ref.keysTitle": "Keyboard Controls",
        "ref.keysSelector": "Color Selector:",
        "ref.keysSelectorDesc": "Arrow keys adjust hue/saturation; Shift + Left/Right jumps 10°.",
        "ref.keysSampler": "Image Sampler:",
        "ref.keysSamplerDesc": "Arrow keys move the sample cursor across the image.",
        "ref.keysPopovers": "Popovers:",
        "ref.keysPopoversDesc": "Escape closes menus, the spectrum picker, or inspector.",

        // Inspector
        "inspector.dialogAria": "Color conversions and contrast analysis",
        "inspector.title": "Inspector",
        "inspector.subtitle": "CONVERSIONS & CONTRAST",
        "inspector.closeAria": "Close inspector",
        "inspector.copy": "Copy",
        "inspector.copied": "Copied!",
        "inspector.copyFailed": "Copy failed",
        "inspector.cmykNote": "CMYK uses a mathematical RGB approximation. Print output depends on the active color profile.",
        "inspector.luminance": "LUMINANCE",
        "inspector.vsWhite": "VS WHITE",
        "inspector.vsBlack": "VS BLACK",
        "inspector.fab": "Data & Contrast",
        "inspector.fabTitle": "Open conversions and contrast inspector",

        // Footer
        "footer.tagline": "Color exploration, without limits."
    }
};

let currentLocale = "en";

export function readStoredLocale() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved && Object.hasOwn(locales, saved)) return saved;
    } catch {
        // Ignore privacy/storage errors
    }
    return "en";
}

export function getLocale() {
    return currentLocale;
}

export function t(key, vars = {}) {
    const dict = locales[currentLocale] || locales.en;
    const template = dict[key] ?? locales.en[key] ?? key;
    return template.replace(/\{(\w+)\}/g, (_, name) =>
        Object.hasOwn(vars, name) ? String(vars[name]) : `{${name}}`
    );
}

export function applyTranslations(root = document) {
    root.querySelectorAll("[data-i18n]").forEach(el => {
        el.textContent = t(el.dataset.i18n);
    });

    root.querySelectorAll("[data-i18n-aria]").forEach(el => {
        el.setAttribute("aria-label", t(el.dataset.i18nAria));
    });

    root.querySelectorAll("[data-i18n-title]").forEach(el => {
        el.setAttribute("title", t(el.dataset.i18nTitle));
    });
}

export function setLocale(code, { persist = true } = {}) {
    if (!Object.hasOwn(locales, code)) return false;
    currentLocale = code;
    document.documentElement.lang = code;
    if (persist) {
        try {
            localStorage.setItem(STORAGE_KEY, code);
        } catch {
            // Ignore privacy/storage errors
        }
    }
    applyTranslations();
    return true;
}

export function registerLocale(code, messages) {
    locales[code] = { ...locales.en, ...messages };
}
