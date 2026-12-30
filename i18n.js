/*
 * Arcobaleno - Internationalization (i18n)
 * Version 0.3.4
 */

const STORAGE_KEY = "arcobaleno:locale";

function hasOwnKey(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
}

const locales = {
    en: {
        // Header & Nav
        "brand.subtitle": "COLOR LABORATORY",
        "nav.aria": "Primary views",
        "nav.studio": "Color Studio",
        "nav.palettes": "Palettes",
        "nav.reference": "Reference",
        "nav.information": "Information",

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

        // Tonal groups & Harmonies
        "tonal.title": "Tonal variations",
        "tonal.subtitle": "Distinct tints, shades, and high-key lights from the active color.",
        "tonal.tints": "Tints",
        "tonal.shades": "Shades",
        "tonal.lights": "Lights",
        "tonal.unit": "SWATCHES",
        "harmonies.title": "Color harmonies",
        "harmonies.subtitle": "Color-theory balanced tones.",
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
        "palettes.loadError": "Could not read that file.",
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
        "export.savedNative": "Saved {name} to {folder}",
        "export.saveFailed": "Could not save file on device",

        // Palette Editor
        "editor.statusDefault": "{count} selected (drag to reorder)",
        "editor.statusMoveArmed": "{count} selected — click a swatch to move here",
        "editor.selectAll": "Select all",
        "editor.clearSel": "Clear selection",
        "editor.replace": "Replace",
        "editor.accept": "Accept",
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

        // Reference (3D OBJ shading tool)
        "ref.title": "Reference",
        "ref.subtitle": "Load a custom OBJ figure, rotate it, and adjust light direction and shadow spread.",
        "ref.canvasAria": "3D OBJ shading reference viewport. Drag to rotate the model.",
        "ref.loadObj": "Load OBJ",
        "ref.reset": "Reset",
        "ref.loadedObj": "Loaded {name} ({count} triangles)",
        "ref.loadError": "Could not parse that OBJ file.",
        "ref.controlsTitle": "Shading & Lighting Controls",
        "ref.yaw": "Model yaw",
        "ref.pitch": "Model pitch",
        "ref.azimuth": "Light azimuth",
        "ref.elevation": "Light elevation",
        "ref.shadowSize": "Shadow size / spread",

        // Information (moved from Reference)
        "info.title": "Information",
        "info.subtitle": "Color representations, contrast ratios, and navigation shortcuts.",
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
    },
    es: {
        "brand.subtitle": "LABORATORIO DE COLOR",
        "nav.aria": "Vistas principales",
        "nav.studio": "Estudio de color",
        "nav.palettes": "Paletas",
        "nav.reference": "Referencia",
        "nav.information": "Información",

        "studio.title": "Explorador de color",
        "studio.subtitle": "Selecciona, inspecciona y manipula colores.",
        "selector.wheel": "Rueda cromática",
        "selector.triangle": "Triángulo cromático",
        "selector.square": "Cuadrado cromático",
        "selector.modeAria": "Forma del selector de color",
        "selector.mode.wheel": "Rueda",
        "selector.mode.triangle": "Triángulo",
        "selector.mode.square": "Cuadrado",
        "selector.canvasAria": "Selector HSV interactivo. Las flechas izquierda/derecha ajustan el matiz; arriba/abajo ajustan la saturación.",
        "selector.canvasValueText": "matiz {h} grados, saturación {s}%, valor {v}%",
        "selector.brightness": "Brillo",
        "preview.currentColor": "COLOR ACTUAL",
        "preview.sampledColor": "COLOR DE MUESTRA",

        "base.eyebrow": "BASES DE COLOR",
        "base.copy": "Muestras fijas primarias, secundarias y terciarias.",
        "base.button": "Espectro base",
        "base.regionAria": "Colores base fijos",
        "base.popoverTitle": "BASES",
        "base.closeAria": "Cerrar colores base",
        "base.primary": "Primarios",
        "base.secondary": "Secundarios",
        "base.tertiary": "Terciarios",

        "tonal.title": "Variaciones tonales",
        "tonal.subtitle": "Tintes, sombras y luces derivadas del color activo.",
        "tonal.tints": "Tintes",
        "tonal.shades": "Sombras",
        "tonal.lights": "Luces",
        "tonal.unit": "MUESTRAS",
        "harmonies.title": "Armonías de color",
        "harmonies.subtitle": "Tonos de apoyo basados en la teoría del color.",
        "harmonies.unit": "COLORES",
        "harmonies.complementary": "Complementaria",
        "harmonies.analogous": "Análoga",
        "harmonies.triadic": "Triádica",
        "harmonies.splitComplementary": "Complementaria dividida",
        "harmonies.tetradic": "Tetrádica",
        "swatch.title": "{hex} — Clic para seleccionar",
        "swatch.aria": "Seleccionar {hex}, color {index}",

        "palettes.title": "Analizador de color de imagen",
        "palettes.subtitle": "Extrae tonos de píxeles, cuantiza imágenes o carga paletas .act de Adobe y .gpl de GIMP.",
        "palettes.samplerTitle": "Muestra de imagen",
        "palettes.canvasAria": "Selector de color en imagen. Clic, arrastra o usa las flechas para muestrear.",
        "palettes.emptyDefault": "Carga una imagen local, tabla .act o paleta .gpl para inspeccionar colores.",
        "palettes.loadedFile": "Cargado \"{name}\"",
        "palettes.loadError": "No se pudo leer ese archivo.",
        "palettes.chooseFile": "Elegir archivo",
        "palettes.clear": "Limpiar",
        "palettes.indexedTitle": "Paleta indexada de {count} colores",
        "palettes.indexedTitleDefault": "Paleta indexada",
        "palettes.indexedAria": "{count} colores indexados",
        "palettes.indexedMeta": "{count} colores ({source}). Toca una muestra para seleccionarla.",
        "palettes.indexedMetaEdited": "{count} colores (editada). Toca una muestra para seleccionarla.",
        "palettes.indexedMetaDefault": "{count} colores. Toca una muestra para seleccionarla.",
        "palettes.sourceExtracted": "Extraída de la imagen cargada",
        "palettes.sourceExact": "Colores indexados exactos extraídos de la imagen",
        "palettes.sourcePrimary": "Colores principales extraídos de la imagen",
        "palettes.sourceImported": "Importada desde {name}",
        "palettes.editMeta": "Modo edición: clic para seleccionar, Shift+clic para rango o arrastra para reordenar.",
        "palettes.swatchSlotTitle": "{hex} — Ranura {slot}",
        "palettes.swatchSlotAria": "Color de paleta {slot}: {hex}",

        "actions.edit": "Editar",
        "actions.export": "Exportar",
        "export.menuAria": "Elegir formato de exportación",
        "export.pngSub": "Cuadrícula de muestras",
        "export.actSub": "Tabla de color de Adobe",
        "export.gplSub": "Texto de paleta GIMP",
        "export.savedNative": "Guardado {name} en {folder}",
        "export.saveFailed": "No se pudo guardar el archivo en el dispositivo",

        "editor.statusDefault": "{count} seleccionados (arrastra para reordenar)",
        "editor.statusMoveArmed": "{count} seleccionados — clic en una muestra para mover aquí",
        "editor.selectAll": "Seleccionar todo",
        "editor.clearSel": "Limpiar selección",
        "editor.replace": "Reemplazar",
        "editor.accept": "Aceptar",
        "editor.shiftDrift": "Desplazar",
        "editor.move": "Mover",
        "editor.tone": "Tono",
        "editor.delete": "Eliminar",
        "editor.undo": "Deshacer",
        "editor.redo": "Rehacer",
        "editor.save": "Guardar cambios",
        "editor.cancel": "Cancelar",
        "editor.dialogAria": "Editor de color de paleta",
        "editor.closeToolAria": "Cerrar herramienta de edición",
        "editor.toolReplaceSingle": "Reemplazar color seleccionado",
        "editor.toolToneBatch": "Desplazamiento tonal ({count} colores)",
        "editor.toolReplaceBatch": "Desplazamiento relativo ({count} colores)",
        "editor.driftHue": "Deriva de matiz",
        "editor.driftSat": "Deriva de saturación",
        "editor.driftLight": "Deriva de tono / luminosidad",

        "ref.title": "Referencia",
        "ref.subtitle": "Carga una figura OBJ, rótala y ajusta la dirección de luz y la amplitud de sombra.",
        "ref.canvasAria": "Visor 3D OBJ de referencia de sombreado. Arrastra para rotar el modelo.",
        "ref.loadObj": "Cargar OBJ",
        "ref.reset": "Reiniciar",
        "ref.loadedObj": "Cargado {name} ({count} triángulos)",
        "ref.loadError": "No se pudo leer ese archivo OBJ.",
        "ref.controlsTitle": "Controles de luz y sombreado",
        "ref.yaw": "Rotación horizontal",
        "ref.pitch": "Inclinación vertical",
        "ref.azimuth": "Azimut de luz",
        "ref.elevation": "Elevación de luz",
        "ref.shadowSize": "Tamaño / difusión de sombra",

        "info.title": "Información",
        "info.subtitle": "Representaciones de color, contrastes y atajos de navegación.",
        "ref.spacesTitle": "Espacios de color",
        "ref.spacesHexRgb": "HEX / RGB:",
        "ref.spacesHexRgbDesc": "Canales sRGB de pantalla (0–255).",
        "ref.spacesHslHsv": "HSL / HSV:",
        "ref.spacesHslHsvDesc": "Matiz cilíndrico (0–360°), saturación y luminosidad/valor.",
        "ref.spacesCmyk": "CMYK:",
        "ref.spacesCmykDesc": "Conversión sustractiva aproximada; la impresión depende del perfil ICC.",
        "ref.wcagTitle": "Contraste WCAG",
        "ref.wcagAANormal": "AA Texto normal:",
        "ref.wcagAANormalDesc": "Al menos 4.5:1 frente al fondo.",
        "ref.wcagAALarge": "AA Texto grande / UI:",
        "ref.wcagAALargeDesc": "Al menos 3.0:1.",
        "ref.wcagAAA": "AAA Texto normal:",
        "ref.wcagAAADesc": "Al menos 7.0:1.",
        "ref.keysTitle": "Controles de teclado",
        "ref.keysSelector": "Selector de color:",
        "ref.keysSelectorDesc": "Las flechas ajustan matiz/saturación; Shift + Izq/Der salta 10°.",
        "ref.keysSampler": "Muestreador:",
        "ref.keysSamplerDesc": "Las flechas mueven el cursor sobre la imagen.",
        "ref.keysPopovers": "Menús:",
        "ref.keysPopoversDesc": "Escape cierra menús, el espectro o el inspector.",

        "inspector.dialogAria": "Conversiones de color y análisis de contraste",
        "inspector.title": "Inspector",
        "inspector.subtitle": "CONVERSIONES Y CONTRASTE",
        "inspector.closeAria": "Cerrar inspector",
        "inspector.copy": "Copiar",
        "inspector.copied": "¡Copiado!",
        "inspector.copyFailed": "Error al copiar",
        "inspector.cmykNote": "CMYK usa una aproximación matemática RGB. La impresión depende del perfil activo.",
        "inspector.luminance": "LUMINANCIA",
        "inspector.vsWhite": "VS BLANCO",
        "inspector.vsBlack": "VS NEGRO",
        "inspector.fab": "Datos y contraste",
        "inspector.fabTitle": "Abrir inspector de conversiones y contraste",

        "footer.tagline": "Exploración cromática, sin límites."
    }
};

let currentLocale = "en";

export function readStoredLocale() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved && hasOwnKey(locales, saved)) return saved;
    } catch {
        // Ignore privacy/storage errors
    }
    return "es";
}

export function getLocale() {
    return currentLocale;
}

export function t(key, vars = {}) {
    const dict = hasOwnKey(locales, currentLocale) ? locales[currentLocale] : locales.en;
    const template = hasOwnKey(dict, key) ? dict[key] : (hasOwnKey(locales.en, key) ? locales.en[key] : key);
    return template.replace(/\{(\w+)\}/g, (_, name) =>
        hasOwnKey(vars, name) ? String(vars[name]) : `{${name}}`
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
    if (!hasOwnKey(locales, code)) return false;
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
    document.documentElement.classList.remove("i18n-pending");
    return true;
}

export function registerLocale(code, messages) {
    locales[code] = { ...locales.en, ...messages };
}

export function getLocaleDictionary(code) {
    return hasOwnKey(locales, code) ? locales[code] : locales.en;
}
