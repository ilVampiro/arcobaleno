import { rgbToHex, rgbToHsl } from "./color.js";

export function initPalettesController({
    canvasSize,
    dpr,
    initialHex = "#7656D6",
    onSelectColor
}) {
    const elements = {
        imagePickerCanvas: document.getElementById("imagePickerCanvas"),
        imageEmptyState: document.getElementById("imageEmptyState"),
        imageUploadInput: document.getElementById("imageUploadInput"),
        chooseImageBtn: document.getElementById("chooseImageBtn"),
        clearImageBtn: document.getElementById("clearImageBtn"),

        paletteColorPreview: document.getElementById("paletteColorPreview"),
        paletteCurrentHex: document.getElementById("paletteCurrentHex"),
        copyPaletteHexBtn: document.getElementById("copyPaletteHexBtn"),

        indexedPaletteSection: document.getElementById("indexedPaletteSection"),
        indexedPaletteTitle: document.getElementById("indexedPaletteTitle"),
        indexedPaletteMeta: document.getElementById("indexedPaletteMeta"),
        indexedPaletteGrid: document.getElementById("indexedPaletteGrid"),
        exportPalettePngBtn: document.getElementById("exportPalettePngBtn")
    };

    for (const [name, element] of Object.entries(elements)) {
        if (!element) {
            throw new Error(`Arcobaleno Palettes: Missing HTML element: ${name}`);
        }
    }

    const imageCanvas = elements.imagePickerCanvas;
    const imageCtx = imageCanvas.getContext("2d");

    if (!imageCtx) {
        throw new Error("Arcobaleno Palettes: Could not initialize image picker canvas.");
    }

    imageCanvas.width = canvasSize;
    imageCanvas.height = canvasSize;

    const imageCache = document.createElement("canvas");
    imageCache.width = canvasSize;
    imageCache.height = canvasSize;
    const imageCacheCtx = imageCache.getContext("2d");

    let imageLoaded = false;
    let imageDragging = false;
    let imageDrawRect = { x: 0, y: 0, width: canvasSize, height: canvasSize };
    let imageCursor = { x: 0.5, y: 0.5 };
    let indexedPaletteColors = [];
    let currentHex = initialHex;

    function clamp(value, min, max) {
        return Math.min(Math.max(value, min), max);
    }

    function drawMarker(targetCtx, x, y) {
        targetCtx.beginPath();
        targetCtx.arc(x, y, 9.5 * dpr, 0, Math.PI * 2);
        targetCtx.strokeStyle = "#FFFFFF";
        targetCtx.lineWidth = 3.5 * dpr;
        targetCtx.stroke();

        targetCtx.beginPath();
        targetCtx.arc(x, y, 5 * dpr, 0, Math.PI * 2);
        targetCtx.strokeStyle = "#17191f";
        targetCtx.lineWidth = 2 * dpr;
        targetCtx.stroke();
    }

    function syncPreview(hex) {
        currentHex = hex;
        elements.paletteColorPreview.style.backgroundColor = hex;
        elements.paletteCurrentHex.textContent = hex;
    }

    function selectColor(hex) {
        syncPreview(hex);
        if (typeof onSelectColor === "function") {
            onSelectColor(hex);
        }
    }

    function drawImagePicker() {
        if (!imageLoaded) return;

        imageCtx.clearRect(0, 0, canvasSize, canvasSize);
        imageCtx.drawImage(imageCache, 0, 0);

        const x = imageDrawRect.x + imageCursor.x * (imageDrawRect.width - 1);
        const y = imageDrawRect.y + imageCursor.y * (imageDrawRect.height - 1);

        drawMarker(imageCtx, x, y);
    }

    function sampleImageCursor() {
        if (!imageLoaded || !imageCacheCtx) return;

        const px = Math.round(
            clamp(
                imageDrawRect.x + imageCursor.x * (imageDrawRect.width - 1),
                imageDrawRect.x,
                imageDrawRect.x + imageDrawRect.width - 1
            )
        );
        const py = Math.round(
            clamp(
                imageDrawRect.y + imageCursor.y * (imageDrawRect.height - 1),
                imageDrawRect.y,
                imageDrawRect.y + imageDrawRect.height - 1
            )
        );

        const pixel = imageCacheCtx.getImageData(px, py, 1, 1).data;
        drawImagePicker();
        selectColor(rgbToHex(pixel[0], pixel[1], pixel[2]));
    }

    function quantizeImageTo256(sourceCtx, rect, maxColors = 256) {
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

        while (boxes.length < maxColors) {
            let splitIndex = -1;
            let maxRange = -1;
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

                if (range > maxRange) {
                    maxRange = range;
                    splitIndex = i;
                    splitChannel = range === rRange ? 0 : (range === gRange ? 1 : 2);
                }
            }

            if (splitIndex === -1 || maxRange === 0) break;

            const target = boxes.splice(splitIndex, 1)[0];
            target.sort((a, b) => a[splitChannel] - b[splitChannel]);

            const mid = target.length >> 1;
            boxes.push(target.slice(0, mid));
            boxes.push(target.slice(mid));
        }

        const seen = new Set();
        const palette = [];

        for (const box of boxes) {
            let rSum = 0, gSum = 0, bSum = 0;
            for (const p of box) {
                rSum += p[0];
                gSum += p[1];
                bSum += p[2];
            }
            const n = box.length;
            const r = Math.round(rSum / n);
            const g = Math.round(gSum / n);
            const b = Math.round(bSum / n);
            const hex = rgbToHex(r, g, b);

            if (!seen.has(hex)) {
                seen.add(hex);
                const hsl = rgbToHsl(r, g, b);
                palette.push({ hex, h: hsl.h, s: hsl.s, l: hsl.l });
            }
        }

        palette.sort((a, b) => {
            if (Math.abs(a.h - b.h) > 12) return a.h - b.h;
            return a.l - b.l;
        });

        return palette.map(entry => entry.hex);
    }

    function renderIndexedPalette(colors) {
        indexedPaletteColors = colors;
        elements.indexedPaletteGrid.replaceChildren();

        if (colors.length === 0) {
            elements.indexedPaletteSection.hidden = true;
            return;
        }

        elements.indexedPaletteTitle.textContent = `Indexed ${colors.length}-color palette`;
        elements.indexedPaletteGrid.setAttribute("aria-label", `${colors.length} indexed colors`);
        elements.indexedPaletteMeta.textContent =
            `${colors.length} indexed colors extracted from the image. Tap any swatch to select it.`;

        const fragment = document.createDocumentFragment();
        colors.forEach((hex, index) => {
            const swatch = document.createElement("button");
            swatch.type = "button";
            swatch.className = "indexed-swatch";
            swatch.style.backgroundColor = hex;
            swatch.title = `${hex} — Click to select`;
            swatch.setAttribute("aria-label", `Select indexed color ${index + 1}: ${hex}`);
            swatch.setAttribute("role", "listitem");
            swatch.addEventListener("click", () => selectColor(hex));
            fragment.appendChild(swatch);
        });

        elements.indexedPaletteGrid.appendChild(fragment);
        elements.indexedPaletteSection.hidden = false;
    }

    function loadLocalImage(file) {
        if (!file || !imageCacheCtx) return;

        const objectUrl = URL.createObjectURL(file);
        const img = new Image();

        img.onload = () => {
            URL.revokeObjectURL(objectUrl);

            imageCacheCtx.clearRect(0, 0, canvasSize, canvasSize);

            const scale = Math.min(canvasSize / img.width, canvasSize / img.height);
            const drawW = Math.max(1, Math.round(img.width * scale));
            const drawH = Math.max(1, Math.round(img.height * scale));
            const drawX = Math.round((canvasSize - drawW) / 2);
            const drawY = Math.round((canvasSize - drawH) / 2);

            imageCacheCtx.drawImage(img, drawX, drawY, drawW, drawH);

            imageDrawRect = { x: drawX, y: drawY, width: drawW, height: drawH };
            imageCursor = { x: 0.5, y: 0.5 };
            imageLoaded = true;

            elements.imageEmptyState.hidden = true;
            imageCanvas.hidden = false;
            elements.clearImageBtn.hidden = false;

            sampleImageCursor();
            renderIndexedPalette(quantizeImageTo256(imageCacheCtx, imageDrawRect, 256));
        };

        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            console.error("Arcobaleno Palettes: Failed to load image.");
        };

        img.src = objectUrl;
    }

    function clearLoadedImage() {
        imageLoaded = false;
        imageCacheCtx.clearRect(0, 0, canvasSize, canvasSize);
        imageCtx.clearRect(0, 0, canvasSize, canvasSize);

        elements.imageUploadInput.value = "";
        imageCanvas.hidden = true;
        elements.imageEmptyState.hidden = false;
        elements.clearImageBtn.hidden = true;

        renderIndexedPalette([]);
    }

    function selectImagePosition(event) {
        if (!imageLoaded) return;

        const rect = imageCanvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        const x = (event.clientX - rect.left) * (canvasSize / rect.width);
        const y = (event.clientY - rect.top) * (canvasSize / rect.height);

        imageCursor.x = clamp((x - imageDrawRect.x) / Math.max(1, imageDrawRect.width - 1), 0, 1);
        imageCursor.y = clamp((y - imageDrawRect.y) / Math.max(1, imageDrawRect.height - 1), 0, 1);

        sampleImageCursor();
    }

    function buildPaletteExportCanvas(colors, cellSize = 32, cols = 16) {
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

    async function exportIndexedPalettePng() {
        const count = indexedPaletteColors.length;
        if (count === 0) return;

        const exportCanvas = buildPaletteExportCanvas(indexedPaletteColors, 32, 16);
        const blob = await new Promise(resolve => exportCanvas.toBlob(resolve, "image/png"));
        if (!blob) return;

        const fileName = `arcobaleno-${count}-palette.png`;
        const file = new File([blob], fileName, { type: "image/png" });

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            try {
                await navigator.share({
                    files: [file],
                    title: `Arcobaleno ${count}-color palette`
                });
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

    elements.chooseImageBtn.addEventListener("click", () => {
        elements.imageUploadInput.click();
    });

    elements.imageUploadInput.addEventListener("change", event => {
        const file = event.target.files?.[0];
        if (file) loadLocalImage(file);
    });

    elements.clearImageBtn.addEventListener("click", clearLoadedImage);
    elements.exportPalettePngBtn.addEventListener("click", exportIndexedPalettePng);

    elements.copyPaletteHexBtn.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(currentHex);
            elements.copyPaletteHexBtn.textContent = "Copied!";
            setTimeout(() => {
                elements.copyPaletteHexBtn.textContent = "Copy";
            }, 1200);
        } catch (error) {
            console.error("Clipboard error:", error);
            elements.copyPaletteHexBtn.textContent = "Copy failed";
        }
    });

    imageCanvas.addEventListener("pointerdown", event => {
        if (!imageLoaded) return;
        imageDragging = true;
        imageCanvas.setPointerCapture(event.pointerId);
        selectImagePosition(event);
    });

    imageCanvas.addEventListener("pointermove", event => {
        if (imageDragging) selectImagePosition(event);
    });

    const stopImageDrag = () => {
        imageDragging = false;
    };

    imageCanvas.addEventListener("pointerup", stopImageDrag);
    imageCanvas.addEventListener("pointercancel", stopImageDrag);

    imageCanvas.addEventListener("keydown", event => {
        if (!imageLoaded) return;

        const stepPx = (event.shiftKey ? 10 : 1) * dpr;
        const dx = stepPx / Math.max(1, imageDrawRect.width - 1);
        const dy = stepPx / Math.max(1, imageDrawRect.height - 1);

        if (event.key === "ArrowRight") {
            imageCursor.x = clamp(imageCursor.x + dx, 0, 1);
        } else if (event.key === "ArrowLeft") {
            imageCursor.x = clamp(imageCursor.x - dx, 0, 1);
        } else if (event.key === "ArrowUp") {
            imageCursor.y = clamp(imageCursor.y - dy, 0, 1);
        } else if (event.key === "ArrowDown") {
            imageCursor.y = clamp(imageCursor.y + dy, 0, 1);
        } else {
            return;
        }

        event.preventDefault();
        sampleImageCursor();
    });

    syncPreview(initialHex);

    return {
        setHex: syncPreview,
        onShow: () => {
            if (imageLoaded) drawImagePicker();
        }
    };
}
