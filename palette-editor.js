/*
 * Arcobaleno - Indexed Palette Editor (Undo/Redo, Fast Drift Patching, Drag Reorder)
 */

import { hexToRgb, rgbToHex, rgbToHsl, hslToRgb } from "./color.js";
import { t } from "./i18n.js";

const MAX_HISTORY = 25;

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function normalizeHue(degrees) {
    return ((degrees % 360) + 360) % 360;
}

function rgbObjectToHex(rgb) {
    return rgbToHex(rgb.r, rgb.g, rgb.b);
}

export function createPaletteEditor({ elements, onSelectColor, onMountWheel }) {
    let indexedColors = [];
    let isEditing = false;
    let draftColors = [];
    let selectedIndices = new Set();
    let lastSelectedIndex = null;
    let moveArmed = false;
    let activeTool = null; // null | "replace-single" | "tone-batch"
    let toolSnapshot = null; // Map<index, hex>
    let undoStack = [];
    let redoStack = [];
    let dragState = null;
    let suppressNextClick = false;
    let lastSourceLabel = null;
    let wasEdited = false;

    function getActiveColors() {
        return isEditing ? draftColors : indexedColors;
    }

    function pushUndo() {
        undoStack.push([...draftColors]);
        if (undoStack.length > MAX_HISTORY) undoStack.shift();
        redoStack = [];
    }

    function updateToolbar() {
        const count = selectedIndices.size;
        const hasSelection = count > 0;
        const singleSelected = count === 1;
        const isReplacingSingle = activeTool === "replace-single" && singleSelected;

        if (moveArmed) {
            elements.paletteEditStatus.textContent = t("editor.statusMoveArmed", { count });
        } else if (isEditing) {
            elements.paletteEditStatus.textContent = t("editor.statusDefault", { count });
        }

        elements.editReplaceBtn.hidden = !singleSelected;
        elements.editReplaceBtn.disabled = !singleSelected;
        elements.editReplaceBtn.textContent = isReplacingSingle ? t("editor.accept") : t("editor.replace");
        elements.editReplaceBtn.classList.toggle("active", isReplacingSingle);
        elements.editMoveBtn.disabled = !hasSelection;
        elements.editMoveBtn.classList.toggle("active", moveArmed);
        elements.editToneBtn.disabled = !hasSelection;
        elements.editDeleteBtn.disabled = !hasSelection || draftColors.length <= 1;
        elements.editUndoBtn.disabled = undoStack.length === 0;
        elements.editRedoBtn.disabled = redoStack.length === 0;
    }

    function patchSwatchStyles(colors) {
        const swatches = elements.indexedPaletteGrid.children;
        if (swatches.length !== colors.length) {
            renderGrid();
            return;
        }
        for (let i = 0; i < colors.length; i++) {
            const hex = colors[i];
            const el = swatches[i];
            el.style.backgroundColor = hex;
            el.title = isEditing
                ? t("palettes.swatchSlotTitle", { hex, slot: i + 1 })
                : t("swatch.title", { hex });
            el.setAttribute("aria-label", t("palettes.swatchSlotAria", { slot: i + 1, hex }));
        }
    }

    function computeDropIndexFromPoint(clientX, clientY) {
        const swatches = Array.from(elements.indexedPaletteGrid.querySelectorAll(".indexed-swatch"));
        if (swatches.length === 0) return 0;

        for (let i = 0; i < swatches.length; i++) {
            const rect = swatches[i].getBoundingClientRect();
            if (
                clientX >= rect.left &&
                clientX <= rect.right &&
                clientY >= rect.top &&
                clientY <= rect.bottom
            ) {
                return clientX > rect.left + rect.width / 2 ? i + 1 : i;
            }
        }

        return swatches.length;
    }

    function moveSelectedTo(targetIndex) {
        if (selectedIndices.size === 0) return;

        pushUndo();
        const sortedSelected = Array.from(selectedIndices).sort((a, b) => a - b);
        const movingColors = sortedSelected.map(i => draftColors[i]);
        const movingSet = new Set(sortedSelected);

        const remaining = [];
        for (let i = 0; i < draftColors.length; i++) {
            if (!movingSet.has(i)) remaining.push(draftColors[i]);
        }

        let insertPos = 0;
        for (let i = 0; i < targetIndex; i++) {
            if (!movingSet.has(i)) insertPos++;
        }
        insertPos = clamp(insertPos, 0, remaining.length);

        remaining.splice(insertPos, 0, ...movingColors);
        draftColors = remaining;

        selectedIndices = new Set(movingColors.map((_, offset) => insertPos + offset));
        lastSelectedIndex = insertPos;
        moveArmed = false;
        closeTool({ restoreDraft: false });
        updateToolbar();
        renderGrid();
    }

    function deleteSelected() {
        if (selectedIndices.size === 0 || draftColors.length <= 1) return;

        const nextColors = draftColors.filter((_, idx) => !selectedIndices.has(idx));
        if (nextColors.length === 0) return;

        pushUndo();
        draftColors = nextColors;
        selectedIndices.clear();
        lastSelectedIndex = null;
        moveArmed = false;
        closeTool({ restoreDraft: false });
        updateToolbar();
        renderGrid();
    }

    function undo() {
        if (undoStack.length === 0) return;
        closeTool({ restoreDraft: false });
        redoStack.push([...draftColors]);
        draftColors = undoStack.pop();
        selectedIndices = new Set(Array.from(selectedIndices).filter(i => i < draftColors.length));
        if (selectedIndices.size === 1) {
            const idx = Array.from(selectedIndices)[0];
            onSelectColor(draftColors[idx]);
        }
        updateToolbar();
        renderGrid();
    }

    function redo() {
        if (redoStack.length === 0) return;
        closeTool({ restoreDraft: false });
        undoStack.push([...draftColors]);
        draftColors = redoStack.pop();
        selectedIndices = new Set(Array.from(selectedIndices).filter(i => i < draftColors.length));
        if (selectedIndices.size === 1) {
            const idx = Array.from(selectedIndices)[0];
            onSelectColor(draftColors[idx]);
        }
        updateToolbar();
        renderGrid();
    }

    function captureToolSnapshot() {
        toolSnapshot = new Map();
        selectedIndices.forEach(idx => {
            if (idx >= 0 && idx < draftColors.length) {
                toolSnapshot.set(idx, draftColors[idx]);
            }
        });
    }

    function applyDrifts() {
        if (!toolSnapshot) return;

        const hueDelta = Number(elements.driftHueSlider.value) || 0;
        const satDelta = Number(elements.driftSatSlider.value) || 0;
        const lightDelta = Number(elements.driftLightSlider.value) || 0;

        elements.driftHueValue.textContent = `${hueDelta > 0 ? "+" : ""}${hueDelta}°`;
        elements.driftSatValue.textContent = `${satDelta > 0 ? "+" : ""}${satDelta}%`;
        elements.driftLightValue.textContent = `${lightDelta > 0 ? "+" : ""}${lightDelta}%`;

        toolSnapshot.forEach((origHex, idx) => {
            const rgb = hexToRgb(origHex);
            if (!rgb) return;
            const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
            const nextH = normalizeHue(hsl.h + hueDelta);
            const nextS = clamp(hsl.s + satDelta, 0, 100);
            const nextL = clamp(hsl.l + lightDelta, 0, 100);
            draftColors[idx] = rgbObjectToHex(hslToRgb(nextH, nextS, nextL));
        });

        patchSwatchStyles(draftColors);
    }

    function openTool(mode) {
        if (selectedIndices.size === 0) return;

        if (mode === "replace") {
            if (activeTool === "replace-single") {
                closeTool({ restoreDraft: false });
                updateToolbar();
                return;
            }
            if (selectedIndices.size !== 1) return;
        }

        moveArmed = false;
        pushUndo();
        captureToolSnapshot();

        if (mode === "replace") {
            activeTool = "replace-single";
            updateToolbar();
            elements.driftControls.hidden = true;
            elements.paletteToolTitle.textContent = t("editor.toolReplaceSingle");
            const idx = Array.from(selectedIndices)[0];
            onSelectColor(draftColors[idx]);
            elements.paletteToolPopover.hidden = false;
            onMountWheel("popover");
            return;
        }

        activeTool = "tone-batch";
        updateToolbar();
        onMountWheel("studio");

        elements.driftHueSlider.value = "0";
        elements.driftSatSlider.value = "0";
        elements.driftLightSlider.value = "0";
        elements.driftHueValue.textContent = "0°";
        elements.driftSatValue.textContent = "0%";
        elements.driftLightValue.textContent = "0%";

        elements.paletteToolTitle.textContent = t("editor.toolReplaceBatch", { count: selectedIndices.size });
        elements.driftHueSlider.closest(".drift-row").hidden = false;
        elements.driftSatSlider.closest(".drift-row").hidden = false;
        elements.driftLightSlider.closest(".drift-row").hidden = false;

        elements.driftControls.hidden = false;
        elements.paletteToolPopover.hidden = false;
    }

    function closeTool({ restoreDraft = false } = {}) {
        const wasSingleReplace = activeTool === "replace-single";
        let restoredHex = null;

        if (restoreDraft && toolSnapshot) {
            toolSnapshot.forEach((origHex, idx) => {
                if (idx >= 0 && idx < draftColors.length) {
                    draftColors[idx] = origHex;
                    if (wasSingleReplace) restoredHex = origHex;
                }
            });
            patchSwatchStyles(draftColors);
        }

        activeTool = null;
        toolSnapshot = null;
        elements.paletteToolPopover.hidden = true;
        elements.driftControls.hidden = true;
        onMountWheel("studio");
        updateToolbar();

        if (restoredHex) {
            onSelectColor(restoredHex);
        }
    }

    function renderGrid() {
        const colors = getActiveColors();
        elements.indexedPaletteGrid.replaceChildren();

        const fragment = document.createDocumentFragment();
        colors.forEach((hex, index) => {
            const swatch = document.createElement("button");
            swatch.type = "button";
            swatch.className = "indexed-swatch";
            swatch.dataset.index = String(index);
            swatch.style.backgroundColor = hex;
            swatch.title = isEditing
                ? t("palettes.swatchSlotTitle", { hex, slot: index + 1 })
                : t("swatch.title", { hex });
            swatch.setAttribute("aria-label", t("palettes.swatchSlotAria", { slot: index + 1, hex }));
            swatch.setAttribute("role", "listitem");

            if (isEditing && selectedIndices.has(index)) {
                swatch.classList.add("is-selected");
                swatch.setAttribute("aria-pressed", "true");
            }

            if (dragState && dragState.active && dragState.dropIndex === index) {
                swatch.classList.add("drop-target");
            }

            swatch.addEventListener("pointerdown", event => {
                if (!isEditing || event.button !== 0 || !selectedIndices.has(index)) return;
                dragState = {
                    pointerId: event.pointerId,
                    startX: event.clientX,
                    startY: event.clientY,
                    active: false,
                    dropIndex: null
                };
                swatch.setPointerCapture(event.pointerId);
            });

            swatch.addEventListener("pointermove", event => {
                if (!dragState || dragState.pointerId !== event.pointerId) return;

                const dist = Math.hypot(event.clientX - dragState.startX, event.clientY - dragState.startY);
                if (!dragState.active && dist > 8) {
                    dragState.active = true;
                    moveArmed = false;
                    closeTool({ restoreDraft: false });
                }

                if (dragState.active) {
                    const nextDrop = computeDropIndexFromPoint(event.clientX, event.clientY);
                    if (dragState.dropIndex !== nextDrop) {
                        dragState.dropIndex = nextDrop;
                        const nodes = elements.indexedPaletteGrid.querySelectorAll(".indexed-swatch");
                        nodes.forEach((el, i) => {
                            el.classList.toggle("drop-target", i === nextDrop);
                            el.classList.toggle("drop-target-end", nextDrop === nodes.length && i === nodes.length - 1);
                        });
                    }
                }
            });

            const finishPointer = event => {
                if (!dragState || dragState.pointerId !== event.pointerId) return;
                const wasDragging = dragState.active;
                const dropIndex = dragState.dropIndex;
                dragState = null;

                if (wasDragging && dropIndex !== null) {
                    suppressNextClick = true;
                    moveSelectedTo(dropIndex);
                }
            };

            swatch.addEventListener("pointerup", finishPointer);
            swatch.addEventListener("pointercancel", finishPointer);

            swatch.addEventListener("click", event => {
                if (suppressNextClick) {
                    suppressNextClick = false;
                    return;
                }

                if (!isEditing) {
                    onSelectColor(hex);
                    return;
                }

                if (moveArmed) {
                    moveSelectedTo(index);
                    return;
                }

                if (event.shiftKey && lastSelectedIndex !== null) {
                    const start = Math.min(lastSelectedIndex, index);
                    const end = Math.max(lastSelectedIndex, index);
                    for (let i = start; i <= end; i++) selectedIndices.add(i);
                } else if (selectedIndices.has(index)) {
                    selectedIndices.delete(index);
                } else {
                    selectedIndices.add(index);
                }

                lastSelectedIndex = index;
                closeTool({ restoreDraft: false });
                updateToolbar();
                renderGrid();
            });

            fragment.appendChild(swatch);
        });

        elements.indexedPaletteGrid.appendChild(fragment);
    }

    function updateMetaText() {
        const count = indexedColors.length;
        if (count === 0) return;
        elements.indexedPaletteTitle.textContent = t("palettes.indexedTitle", { count });
        elements.indexedPaletteGrid.setAttribute("aria-label", t("palettes.indexedAria", { count }));
        if (isEditing) {
            elements.indexedPaletteMeta.textContent = t("palettes.editMeta");
        } else if (wasEdited) {
            elements.indexedPaletteMeta.textContent = t("palettes.indexedMetaEdited", { count });
        } else if (lastSourceLabel) {
            elements.indexedPaletteMeta.textContent = t("palettes.indexedMeta", { count, source: lastSourceLabel });
        } else {
            elements.indexedPaletteMeta.textContent = t("palettes.indexedMetaDefault", { count });
        }
    }

    function renderPalette(colors, { sourceLabel = t("palettes.sourceExtracted") } = {}) {
        indexedColors = colors;
        lastSourceLabel = sourceLabel;
        wasEdited = false;
        elements.indexedPaletteGrid.replaceChildren();

        if (colors.length === 0) {
            elements.indexedPaletteSection.hidden = true;
            return;
        }

        updateMetaText();
        renderGrid();
        elements.indexedPaletteSection.hidden = false;
    }

    function enterEditMode() {
        if (indexedColors.length === 0) return;
        isEditing = true;
        draftColors = [...indexedColors];
        selectedIndices = new Set();
        lastSelectedIndex = null;
        moveArmed = false;
        activeTool = null;
        toolSnapshot = null;
        undoStack = [];
        redoStack = [];

        elements.paletteEditBtn.hidden = true;
        elements.exportMenuWrapper.hidden = true;
        elements.paletteEditBar.hidden = false;
        elements.paletteToolPopover.hidden = true;
        updateMetaText();
        updateToolbar();
        renderGrid();
    }

    function exitEditMode({ discard = true } = {}) {
        closeTool({ restoreDraft: discard });

        if (!discard) {
            indexedColors = [...draftColors];
            wasEdited = true;
        }

        isEditing = false;
        draftColors = [];
        selectedIndices.clear();
        lastSelectedIndex = null;
        moveArmed = false;
        dragState = null;
        undoStack = [];
        redoStack = [];

        elements.paletteEditBar.hidden = true;
        elements.paletteEditBtn.hidden = false;
        elements.exportMenuWrapper.hidden = false;

        updateMetaText();
        renderGrid();
    }

    elements.paletteEditBtn.addEventListener("click", enterEditMode);
    elements.savePaletteEditsBtn.addEventListener("click", () => exitEditMode({ discard: false }));
    elements.cancelPaletteEditsBtn.addEventListener("click", () => exitEditMode({ discard: true }));

    elements.editSelectAllBtn.addEventListener("click", () => {
        selectedIndices = new Set(draftColors.map((_, i) => i));
        closeTool({ restoreDraft: false });
        updateToolbar();
        renderGrid();
    });

    elements.editClearSelBtn.addEventListener("click", () => {
        selectedIndices.clear();
        lastSelectedIndex = null;
        moveArmed = false;
        closeTool({ restoreDraft: false });
        updateToolbar();
        renderGrid();
    });

    elements.editReplaceBtn.addEventListener("click", () => openTool("replace"));
    elements.editToneBtn.addEventListener("click", () => openTool("tone"));
    elements.editDeleteBtn.addEventListener("click", deleteSelected);
    elements.editUndoBtn.addEventListener("click", undo);
    elements.editRedoBtn.addEventListener("click", redo);

    elements.editMoveBtn.addEventListener("click", () => {
        if (selectedIndices.size === 0) return;
        closeTool({ restoreDraft: false });
        moveArmed = !moveArmed;
        updateToolbar();
    });

    elements.paletteToolCloseBtn.addEventListener("click", () => closeTool({ restoreDraft: true }));
    elements.driftHueSlider.addEventListener("input", applyDrifts);
    elements.driftSatSlider.addEventListener("input", applyDrifts);
    elements.driftLightSlider.addEventListener("input", applyDrifts);

    return {
        getColors: () => indexedColors,
        isEditing: () => isEditing,
        getActiveTool: () => activeTool,
        isMoveArmed: () => moveArmed,
        clearMoveArmed() {
            moveArmed = false;
            updateToolbar();
        },
        closeTool,
        renderPalette,
        exitEditMode,
        updateMetaText,
        applySingleReplace(hex) {
            if (activeTool === "replace-single" && selectedIndices.size === 1) {
                const idx = Array.from(selectedIndices)[0];
                draftColors[idx] = hex;
                patchSwatchStyles(draftColors);
            }
        }
    };
}
