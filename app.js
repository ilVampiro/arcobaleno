
const colorPicker = document.getElementById("colorPicker");
const hexInput = document.getElementById("hexInput");
const colorPreview = document.getElementById("colorPreview");

// Convert HEX to RGB
function hexToRgb(hex) {
    const clean = hex.replace("#", "");

    if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
        return null;
    }

    return {
        r: parseInt(clean.substring(0, 2), 16),
        g: parseInt(clean.substring(2, 4), 16),
        b: parseInt(clean.substring(4, 6), 16)
    };
}

// Convert RGB to HEX
function rgbToHex(r, g, b) {
    return "#" + [r, g, b]
        .map(value => value.toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase();
}

// Update selected color
function updateColor(hex) {
    const rgb = hexToRgb(hex);

    if (!rgb) return;

    colorPicker.value = hex;
    hexInput.value = hex.toUpperCase();

    colorPreview.style.backgroundColor = hex;

    updateHarmonies(hex);
}

// Calculate complementary color
function getComplementary(hex) {
    const rgb = hexToRgb(hex);

    return rgbToHex(
        255 - rgb.r,
        255 - rgb.g,
        255 - rgb.b
    );
}

// Render a palette
function renderPalette(elementId, colors) {
    const container = document.getElementById(elementId);

    container.replaceChildren();

    colors.forEach(color => {
        const swatch = document.createElement("div");

        swatch.className = "palette-swatch";
        swatch.style.backgroundColor = color;
        swatch.title = color;

        container.appendChild(swatch);
    });
}

// Update harmony recommendations
function updateHarmonies(hex) {
    const complementary = getComplementary(hex);

    renderPalette("complementary", [
        hex,
        complementary
    ]);
}

// Color picker interaction
colorPicker.addEventListener("input", event => {
    updateColor(event.target.value);
});

// HEX input interaction
hexInput.addEventListener("change", event => {
    let value = event.target.value.trim();

    if (!value.startsWith("#")) {
        value = "#" + value;
    }

    if (hexToRgb(value)) {
        updateColor(value);
    } else {
        hexInput.value = colorPicker.value.toUpperCase();
    }
});

// Initialize application
updateColor(colorPicker.value);
