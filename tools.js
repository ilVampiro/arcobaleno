/*
 * Arcobaleno - Palette Import / Export Tools
 * Supports GIMP Palette (.gpl) and Adobe Color Table (.act)
 */

import { hexToRgb, rgbToHex } from "./color.js";

/**
 * Parse a GIMP Palette (.gpl) text file.
 * Returns { name, colors, format }.
 */
export function parseGpl(text, fallbackName = "Imported palette") {
    const lines = text.replace(/\r\n?/g, "\n").split("\n");
    let name = fallbackName;
    const colors = [];

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;

        if (line.startsWith("GIMP Palette")) continue;
        if (line.startsWith("Name:")) {
            const parsed = line.slice(5).trim();
            if (parsed) name = parsed;
            continue;
        }
        if (line.startsWith("Columns:")) continue;

        // Standard GPL row: R G B [optional name]
        const match = line.match(/^(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})\b/);
        if (!match) continue;

        const r = Math.min(255, Number(match[1]));
        const g = Math.min(255, Number(match[2]));
        const b = Math.min(255, Number(match[3]));
        colors.push(rgbToHex(r, g, b));
    }

    if (colors.length === 0) {
        throw new Error("No valid colors found in this .gpl file.");
    }

    return { name, colors, format: "gpl" };
}

/**
 * Parse an Adobe Color Table (.act) binary file (768 or 772 bytes).
 * Returns { name, colors, format }.
 */
export function parseAct(arrayBuffer, fallbackName = "ACT palette") {
    const bytes = new Uint8Array(arrayBuffer);

    if (bytes.length < 768) {
        throw new Error("Invalid .act file: expected at least 768 bytes.");
    }

    let count = 256;

    // Optional 4-byte trailer: uint16 color count (big-endian) + uint16 transparent index
    if (bytes.length >= 772) {
        const view = new DataView(arrayBuffer, arrayBuffer.byteOffset, arrayBuffer.byteLength);
        const trailerCount = view.getUint16(768, false);
        if (trailerCount > 0 && trailerCount <= 256) {
            count = trailerCount;
        }
    }

    const colors = [];
    for (let i = 0; i < count; i++) {
        const offset = i * 3;
        colors.push(rgbToHex(bytes[offset], bytes[offset + 1], bytes[offset + 2]));
    }

    return { name: fallbackName, colors, format: "act" };
}

/**
 * Serialize an array of hex colors to GIMP Palette (.gpl) text.
 */
export function serializeGpl(colors, name = "Arcobaleno Palette") {
    const header = [
        "GIMP Palette",
        `Name: ${name}`,
        "Columns: 16",
        "#"
    ];

    const rows = colors.map(hex => {
        const rgb = hexToRgb(hex) || { r: 0, g: 0, b: 0 };
        const r = String(rgb.r).padStart(3, " ");
        const g = String(rgb.g).padStart(3, " ");
        const b = String(rgb.b).padStart(3, " ");
        return `${r} ${g} ${b}\t${hex.toUpperCase()}`;
    });

    return [...header, ...rows, ""].join("\n");
}

/**
 * Serialize an array of hex colors to an Adobe Color Table (.act) Uint8Array.
 * Writes 772 bytes when fewer than 256 colors are present so the count is preserved.
 */
export function serializeAct(colors) {
    const count = Math.min(colors.length, 256);
    const hasTrailer = count < 256;
    const buffer = new ArrayBuffer(hasTrailer ? 772 : 768);
    const bytes = new Uint8Array(buffer);

    for (let i = 0; i < count; i++) {
        const rgb = hexToRgb(colors[i]) || { r: 0, g: 0, b: 0 };
        const offset = i * 3;
        bytes[offset] = rgb.r;
        bytes[offset + 1] = rgb.g;
        bytes[offset + 2] = rgb.b;
    }

    if (hasTrailer) {
        const view = new DataView(buffer);
        view.setUint16(768, count, false);   // number of colors
        view.setUint16(770, 0xffff, false);  // no transparent index
    }

    return bytes;
}

/**
 * Detect and parse a supported palette file (.gpl or .act).
 */
export async function importPaletteFile(file) {
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    const baseName = file.name.replace(/\.[^/.]+$/, "") || "Imported palette";

    if (ext === "gpl") {
        const text = await file.text();
        return parseGpl(text, baseName);
    }

    if (ext === "act") {
        const buffer = await file.arrayBuffer();
        return parseAct(buffer, baseName);
    }

    throw new Error(`Unsupported palette format: .${ext || "unknown"}`);
}

/**
 * Share or download a Blob as a local file (WebView / Android friendly).
 */
export async function saveBlobFile(blob, fileName, title = fileName) {
    const file = new File([blob], fileName, { type: blob.type || "application/octet-stream" });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
            await navigator.share({ files: [file], title });
            return;
        } catch (err) {
            if (err && err.name === "AbortError") return;
        }
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}
