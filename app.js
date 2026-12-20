
import {
    hexToRgb,
    rgbToHsl,
    rgbToHsv,
    getHarmonies,
    getRelativeLuminance
} from "./color.js";

const colorPicker = document.getElementById("colorPicker");
const hexInput = document.getElementById("hexInput");
const colorPreview = document.getElementById("colorPreview");

function updateColor(hex) {
    const rgb = hexToRgb(hex);

    if (!rgb) return;

    colorPicker.value = hex;
    hexInput.value = hex.toUpperCase();

    colorPreview.style.backgroundColor = hex;

    updateHarmonies(hex);
}

function renderPalette(elementId, colors) {
    const container = document.getElementById(elementId);

    container.replaceChildren();

    colors.forEach(color => {
        const swatch = document.createElement("button");

        swatch.className = "palette-swatch";
        swatch.type = "button";
        swatch.style.backgroundColor = color;
        swatch.title = `${color} — Click to select`;

        swatch.setAttribute("aria-label", `Select ${color}`);

        swatch.addEventListener("click", () => {
            updateColor(color);
        });

        container.appendChild(swatch);
    });
}

function updateHarmonies(hex) {
    const harmonies = getHarmonies(hex);

    renderPalette(
        "complementary",
        harmonies.complementary
    );

    renderPalette(
        "analogous",
        harmonies.analogous
    );

    renderPalette(
        "triadic",
        harmonies.triadic
    );

    renderPalette(
        "splitComplementary",
        harmonies.splitComplementary
    );

    renderPalette(
        "tetradic",
        harmonies.tetradic
    );
}

colorPicker.addEventListener("input", event => {
    updateColor(event.target.value.toUpperCase());
});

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

// Initialize
updateColor(colorPicker.value);

// Temporary console diagnostics
const initialRGB = hexToRgb(colorPicker.value);
console.log("Arcobaleno Color Engine");
console.log("RGB:", initialRGB);
console.log("HSL:", rgbToHsl(initialRGB.r, initialRGB.g, initialRGB.b));
console.log("HSV:", rgbToHsv(initialRGB.r, initialRGB.g, initialRGB.b));
console.log("Relative luminance:", getRelativeLuminance(colorPicker.value));
