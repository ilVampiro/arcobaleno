/*
 * Arcobaleno - Image Inspection, Quantization & Palette Codecs (.act / .gpl / PNG)
 */

import { hexToRgb, rgbToHex, rgbToHsl } from "./color.js";

function colorDistSq(a, b) {
    const dr = a[0] - b[0];
    const dg = a[1] - b[1];
    const db = a[2] - b[2];
    return dr * dr + dg * dg + db * db;
}

export function parseActPalette(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    if (bytes.length < 3) return [];

    let colorCount = Math.min(256, Math.floor(bytes.length / 3));
    if (bytes.length === 772) {
        const declaredCount = (bytes[768] << 8) | bytes[769];
        if (declaredCount > 0 && declaredCount <= 256) {
            colorCount = declaredCount;
        }
    }

    const colors = [];
    for (let i = 0; i < colorCount; i++) {
        const offset = i * 3;
        colors.push(rgbToHex(bytes[offset], bytes[offset + 1], bytes[offset + 2]));
    }
    return colors;
}

export function parseGplPalette(text, fallbackName) {
    const lines = text.replace(/\r\n?/g, "\n").split("\n");
    let paletteName = fallbackName;
    const colors = [];

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#") || line === "GIMP Palette") continue;

        if (/^Name:\s*/i.test(line)) {
            const parsedName = line.replace(/^Name:\s*/i, "").trim();
            if (parsedName) paletteName = parsedName;
            continue;
        }

        if (/^Columns:\s*/i.test(line)) continue;

        const parts = line.split(/\s+/);
        if (parts.length < 3) continue;

        const r = Number(parts[0]);
        const g = Number(parts[1]);
        const b = Number(parts[2]);

        if (
            Number.isInteger(r) && Number.isInteger(g) && Number.isInteger(b) &&
            r >= 0 && r <= 255 && g >= 0 && g <= 255 && b >= 0 && b <= 255
        ) {
            colors.push(rgbToHex(r, g, b));
        }
    }

    return { name: paletteName, colors };
}

export function inspectNativeImage(img, maxColors = 256) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const pixelTotal = w * h;

    if (!w || !h || pixelTotal > 4_000_000) {
        return { isIndexed: false, exactColors: null };
    }

    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = w;
    tempCanvas.height = h;
    const tempCtx = tempCanvas.getContext("2d", { willReadFrequently: true });
    if (!tempCtx) return { isIndexed: false, exactColors: null };

    tempCtx.drawImage(img, 0, 0);
    const data = tempCtx.getImageData(0, 0, w, h).data;

    const counts = new Map();
    let semiAlphaCount = 0;
    let opaqueCount = 0;

    for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a === 0) continue;
        if (a < 255) semiAlphaCount++;
        if (a < 128) continue;

        opaqueCount++;
        const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
        counts.set(key, (counts.get(key) || 0) + 1);

        if (counts.size > maxColors) {
            return { isIndexed: false, exactColors: null };
        }
    }

    if (opaqueCount === 0) {
        return { isIndexed: true, exactColors: [] };
    }

    const fringeRatio = semiAlphaCount / Math.max(1, opaqueCount + semiAlphaCount);
    if (fringeRatio > 0.08) {
        return { isIndexed: false, exactColors: null };
    }

    const exactColors = Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([key]) => rgbToHex((key >> 16) & 255, (key >> 8) & 255, key & 255));

    return { isIndexed: true, exactColors };
}

export function quantizeImageTo256(
    sourceCtx,
    rect,
    maxColors = 256,
    { isIndexed = false, exactColors = null } = {}
) {
    if (isIndexed && Array.isArray(exactColors)) {
        return exactColors.slice(0, maxColors);
    }

    const { x, y, width, height } = rect;
    const data = sourceCtx.getImageData(x, y, width, height).data;

    const totalPixels = width * height;
    const stride = Math.max(1, Math.floor(Math.sqrt(totalPixels / 16000)));

    const samples = [];
    for (let py = 0; py < height; py += stride) {
        for (let px = 0; px < width; px += stride) {
            const idx = (py * width + px) * 4;
            if (data[idx + 3] < 128) continue;
            samples.push([data[idx], data[idx + 1], data[idx + 2]]);
        }
    }

    if (samples.length === 0) return [];

    const boxes = [samples];
    const MIN_SPLIT_RANGE = 18;

    while (boxes.length < maxColors) {
        let splitIndex = -1;
        let maxScore = -1;
        let splitChannel = 0;

        for (let i = 0; i < boxes.length; i++) {
            const box = boxes[i];
            if (box.length < 2) continue;

            let rMin = 255, rMax = 0;
            let gMin = 255, gMax = 0;
            let bMin = 255, bMax = 0;

            for (let j = 0; j < box.length; j++) {
                const p = box[j];
                if (p[0] < rMin) rMin = p[0];
                if (p[0] > rMax) rMax = p[0];
                if (p[1] < gMin) gMin = p[1];
                if (p[1] > gMax) gMax = p[1];
                if (p[2] < bMin) bMin = p[2];
                if (p[2] > bMax) bMax = p[2];
            }

            const rRange = rMax - rMin;
            const gRange = gMax - gMin;
            const bRange = bMax - bMin;
            const range = Math.max(rRange, gRange, bRange);
            if (range < MIN_SPLIT_RANGE) continue;

            const score = range * Math.sqrt(box.length);
            if (score > maxScore) {
                maxScore = score;
                splitIndex = i;
                splitChannel = range === rRange ? 0 : (range === gRange ? 1 : 2);
            }
        }

        if (splitIndex === -1) break;

        const target = boxes.splice(splitIndex, 1)[0];
        target.sort((a, b) => a[splitChannel] - b[splitChannel]);

        const mid = target.length >> 1;
        boxes.push(target.slice(0, mid));
        boxes.push(target.slice(mid));
    }

    const minCount = Math.max(1, Math.floor(samples.length * 0.0025));
    const MERGE_DIST_SQ = 18 * 18;

    const clusters = boxes
        .map(box => {
            let rSum = 0, gSum = 0, bSum = 0;
            for (const p of box) {
                rSum += p[0];
                gSum += p[1];
                bSum += p[2];
            }
            const n = box.length;
            return { rgb: [rSum / n, gSum / n, bSum / n], count: n };
        })
        .filter(c => c.count >= minCount)
        .sort((a, b) => b.count - a.count);

    const merged = [];
    for (const cluster of clusters) {
        const existing = merged.find(m => colorDistSq(m.rgb, cluster.rgb) <= MERGE_DIST_SQ);
        if (existing) {
            const total = existing.count + cluster.count;
            existing.rgb = [
                (existing.rgb[0] * existing.count + cluster.rgb[0] * cluster.count) / total,
                (existing.rgb[1] * existing.count + cluster.rgb[1] * cluster.count) / total,
                (existing.rgb[2] * existing.count + cluster.rgb[2] * cluster.count) / total
            ];
            existing.count = total;
        } else {
            merged.push({ rgb: [...cluster.rgb], count: cluster.count });
        }
    }

    const seen = new Set();
    const palette = [];

    for (const c of merged) {
        const r = Math.round(c.rgb[0]);
        const g = Math.round(c.rgb[1]);
        const b = Math.round(c.rgb[2]);
        const hex = rgbToHex(r, g, b);

        if (!seen.has(hex)) {
            seen.add(hex);
            const hsl = rgbToHsl(r, g, b);
            palette.push({ hex, h: hsl.h, s: hsl.s, l: hsl.l });
        }

        if (palette.length >= maxColors) break;
    }

    palette.sort((a, b) => {
        if (Math.abs(a.h - b.h) > 12) return a.h - b.h;
        return a.l - b.l;
    });

    return palette.map(entry => entry.hex);
}

export function buildPaletteExportCanvas(colors, cellSize = 32, cols = 16) {
    const rows = Math.ceil(colors.length / cols);
    const canvas = document.createElement("canvas");
    canvas.width = cols * cellSize;
    canvas.height = rows * cellSize;

    const exportCtx = canvas.getContext("2d");
    exportCtx.fillStyle = "#17191f";
    exportCtx.fillRect(0, 0, canvas.width, canvas.height);

    colors.forEach((hex, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        exportCtx.fillStyle = hex;
        exportCtx.fillRect(col * cellSize, row * cellSize, cellSize, cellSize);
    });

    return canvas;
}

export function buildActBytes(colors) {
    const bytes = new Uint8Array(772);
    const count = Math.min(colors.length, 256);

    for (let i = 0; i < count; i++) {
        const rgb = hexToRgb(colors[i]);
        if (!rgb) continue;
        const offset = i * 3;
        bytes[offset] = rgb.r;
        bytes[offset + 1] = rgb.g;
        bytes[offset + 2] = rgb.b;
    }

    bytes[768] = (count >> 8) & 0xFF;
    bytes[769] = count & 0xFF;
    bytes[770] = 0xFF;
    bytes[771] = 0xFF;
    return bytes;
}

export function buildGplText(colors, name = "Arcobaleno Palette") {
    const safeName = name.replace(/[\r\n]+/g, " ").trim() || "Arcobaleno Palette";
    const lines = [
        "GIMP Palette",
        `Name: ${safeName}`,
        "Columns: 16",
        "#"
    ];

    for (const hex of colors) {
        const rgb = hexToRgb(hex);
        if (!rgb) continue;
        const r = String(rgb.r).padStart(3, " ");
        const g = String(rgb.g).padStart(3, " ");
        const b = String(rgb.b).padStart(3, " ");
        lines.push(`${r} ${g} ${b} ${hex}`);
    }

    return lines.join("\n") + "\n";
}
