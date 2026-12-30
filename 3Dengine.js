/*
 * Arcobaleno - 3D Shading Reference Engine
 */

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function normalize3(x, y, z) {
    const len = Math.hypot(x, y, z) || 1;
    return [x / len, y / len, z / len];
}

function sub3(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross3(a, b) {
    return [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0]
    ];
}

function dot3(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function parseObjIndex(token, length) {
    if (!token) return -1;
    const raw = Number(token.split("/")[0]);
    if (!Number.isInteger(raw) || raw === 0) return -1;
    return raw > 0 ? raw - 1 : length + raw;
}

export function parseObjText(text) {
    const positions = [];
    const triangles = [];

    const lines = text.replace(/\r\n?/g, "\n").split("\n");
    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;

        if (line.startsWith("v ")) {
            const parts = line.slice(2).trim().split(/\s+/);
            if (parts.length >= 3) {
                const x = Number(parts[0]);
                const y = Number(parts[1]);
                const z = Number(parts[2]);
                if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
                    positions.push([x, y, z]);
                }
            }
        } else if (line.startsWith("f ")) {
            const tokens = line.slice(2).trim().split(/\s+/);
            const indices = [];
            for (const tok of tokens) {
                const idx = parseObjIndex(tok, positions.length);
                if (idx >= 0 && idx < positions.length) {
                    indices.push(idx);
                }
            }
            for (let i = 1; i + 1 < indices.length; i++) {
                triangles.push([indices[0], indices[i], indices[i + 1]]);
            }
        }
    }

    if (positions.length === 0 || triangles.length === 0) {
        throw new Error("OBJ file contains no valid vertices or faces.");
    }

    // Center and normalize to [-1, 1] bounding sphere
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    for (const [x, y, z] of positions) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (z < minZ) minZ = z;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        if (z > maxZ) maxZ = z;
    }

    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const span = Math.max(maxX - minX, maxY - minY, maxZ - minZ) || 1;
    const scale = 1.7 / span;

    const verts = positions.map(([x, y, z]) => [
        (x - cx) * scale,
        (y - cy) * scale,
        (z - cz) * scale
    ]);

    // Accumulate smooth vertex normals
    const accum = verts.map(() => [0, 0, 0]);
    for (const [i0, i1, i2] of triangles) {
        const v0 = verts[i0];
        const v1 = verts[i1];
        const v2 = verts[i2];
        const n = cross3(sub3(v1, v0), sub3(v2, v0));
        for (const idx of (i0, i1, i2 ? [i0, i1, i2] : [])) {
            accum[idx][0] += n[0];
            accum[idx][1] += n[1];
            accum[idx][2] += n[2];
        }
    }

    const normals = accum.map(([x, y, z]) => normalize3(x, y, z));
    return { verts, normals, triangles };
}

function createFigureBustMesh() {
    const verts = [];
    const normals = [];
    const triangles = [];

    const rings = 22;
    const segments = 28;

    for (let r = 0; r <= rings; r++) {
        const v = r / rings; // 0 = base, 1 = crown
        const y = -0.85 + v * 1.72;

        // Stylized figure bust profile (shoulders -> neck -> jaw -> cranium)
        let rx = 0.25;
        let rz = 0.22;
        if (v < 0.32) {
            const t = v / 0.32;
            rx = 0.78 - t * 0.52;
            rz = 0.44 - t * 0.22;
        } else if (v < 0.48) {
            const t = (v - 0.32) / 0.16;
            rx = 0.26 + t * 0.08;
            rz = 0.22 + t * 0.08;
        } else {
            const t = (v - 0.48) / 0.52;
            const dome = Math.sin(t * Math.PI * 0.92);
            rx = 0.34 * dome + 0.06 * (1 - t);
            rz = 0.39 * dome + 0.06 * (1 - t);
        }

        for (let s = 0; s <= segments; s++) {
            const u = s / segments;
            const theta = u * Math.PI * 2;
            const cosT = Math.cos(theta);
            const sinT = Math.sin(theta);

            // Subtle brow & nose bridge cues for value study
            let zOffset = 0;
            if (v > 0.58 && v < 0.78 && cosT > 0.4) {
                const nose = Math.exp(-Math.pow((v - 0.67) / 0.045, 2)) * Math.pow((cosT - 0.4) / 0.6, 2);
                zOffset += nose * 0.16;
            }

            const x = cosT * rx;
            const z = sinT * rz + zOffset;
            verts.push([x, y, z]);
            normals.push(normalize3(cosT / Math.max(0.15, rx), (v - 0.55) * 0.35, sinT / Math.max(0.15, rz)));
        }
    }

    const stride = segments + 1;
    for (let r = 0; r < rings; r++) {
        for (let s = 0; s < segments; s++) {
            const a = r * stride + s;
            const b = a + 1;
            const c = a + stride;
            const d = c + 1;
            triangles.push([a, c, b]);
            triangles.push([b, c, d]);
        }
    }

    return { verts, normals, triangles };
}

function rotatePoint(p, yawRad, pitchRad) {
    const cy = Math.cos(yawRad), sy = Math.sin(yawRad);
    const cp = Math.cos(pitchRad), sp = Math.sin(pitchRad);

    const x1 = p[0] * cy + p[2] * sy;
    const z1 = -p[0] * sy + p[2] * cy;

    const y2 = p[1] * cp - z1 * sp;
    const z2 = p[1] * sp + z1 * cp;

    return [x1, y2, z2];
}

export function createShadingViewer({
    canvas,
    yawSlider,
    yawOutput,
    pitchSlider,
    pitchOutput,
    azimuthSlider,
    azimuthOutput,
    elevationSlider,
    elevationOutput,
    shadowSizeSlider,
    shadowSizeOutput,
    resetBtn,
    statusEl,
    onStatus
}) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    let mesh = createFigureBustMesh();
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let rafId = 0;

    function getState() {
        return {
            yawDeg: Number(yawSlider.value) || 0,
            pitchDeg: Number(pitchSlider.value) || 0,
            azimuthDeg: Number(azimuthSlider.value) || 35,
            elevationDeg: Number(elevationSlider.value) || 45,
            shadowSize: Number(shadowSizeSlider.value) || 100
        };
    }

    function syncLabels() {
        const s = getState();
        yawOutput.textContent = `${Math.round(s.yawDeg)}°`;
        pitchOutput.textContent = `${Math.round(s.pitchDeg)}°`;
        azimuthOutput.textContent = `${Math.round(s.azimuthDeg)}°`;
        elevationOutput.textContent = `${Math.round(s.elevationDeg)}°`;
        shadowSizeOutput.textContent = `${Math.round(s.shadowSize)}%`;
    }

    function render() {
        syncLabels();

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssW = canvas.clientWidth || 420;
        const cssH = canvas.clientHeight || 340;
        const targetW = Math.round(cssW * dpr);
        const targetH = Math.round(cssH * dpr);

        if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
        }

        const state = getState();
        const yawRad = (state.yawDeg * Math.PI) / 180;
        const pitchRad = (state.pitchDeg * Math.PI) / 180;
        const azRad = (state.azimuthDeg * Math.PI) / 180;
        const elRad = (state.elevationDeg * Math.PI) / 180;

        const lightDir = normalize3(
            Math.cos(elRad) * Math.sin(azRad),
            Math.sin(elRad),
            Math.cos(elRad) * Math.cos(azRad)
        );

        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, cssW, cssH);

        // Backdrop
        const bg = ctx.createLinearGradient(0, 0, 0, cssH);
        bg.addColorStop(0, "#191821");
        bg.addColorStop(1, "#100f15");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, cssW, cssH);

        const fov = 3.2;
        const camDist = 3.6;
        const scale = Math.min(cssW, cssH) * 0.42;
        const centerX = cssW * 0.5;
        const centerY = cssH * 0.54;

        // Projected cast shadow on floor plane (y = -0.95)
        const shadowScale = state.shadowSize / 100;
        const shadowOffsetX = -lightDir[0] * 0.65 * shadowScale * scale;
        const shadowOffsetY = (0.36 + Math.max(0.08, 1 - lightDir[1]) * 0.25) * scale;
        const shadowRadiusX = cssW * 0.24 * shadowScale;
        const shadowRadiusY = cssH * 0.065 * Math.sqrt(shadowScale);

        ctx.save();
        ctx.translate(centerX + shadowOffsetX, centerY + cssH * 0.31 + shadowOffsetY * 0.15);
        const shadowGrad = ctx.createRadialGradient(0, 0, shadowRadiusX * 0.1, 0, 0, shadowRadiusX);
        shadowGrad.addColorStop(0, "rgba(0, 0, 0, 0.68)");
        shadowGrad.addColorStop(0.65, "rgba(0, 0, 0, 0.28)");
        shadowGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = shadowGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, shadowRadiusX, shadowRadiusY, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Transform vertices & normals
        const tVerts = new Array(mesh.verts.length);
        const tNormals = new Array(mesh.normals.length);
        for (let i = 0; i < mesh.verts.length; i++) {
            tVerts[i] = rotatePoint(mesh.verts[i], yawRad, pitchRad);
            tNormals[i] = normalize3(...rotatePoint(mesh.normals[i], yawRad, pitchRad));
        }

        // Painter's sort triangles by average depth
        const drawList = [];
        for (const [i0, i1, i2] of mesh.triangles) {
            const v0 = tVerts[i0];
            const v1 = tVerts[i1];
            const v2 = tVerts[i2];
            const avgZ = (v0[2] + v1[2] + v2[2]) / 3;

            const n0 = tNormals[i0];
            const n1 = tNormals[i1];
            const n2 = tNormals[i2];
            const fn = normalize3(
                (n0[0] + n1[0] + n2[0]) / 3,
                (n0[1] + n1[1] + n2[1]) / 3,
                (n0[2] + n1[2] + n2[2]) / 3
            );

            // Backface cull
            const viewDir = normalize3(0, 0, 1);
            if (dot3(fn, viewDir) <= -0.12) continue;

            drawList.push({ avgZ, v0, v1, v2, fn });
        }

        drawList.sort((a, b) => a.avgZ - b.avgZ);

        // Soft ambient + directional clay shading
        const shadowSoftness = clamp((state.shadowSize - 40) / 160, 0, 1);
        const ambient = 0.14 + shadowSoftness * 0.14;

        for (const tri of drawList) {
            const ndotl = Math.max(0, dot3(tri.fn, lightDir));
            const diffuse = Math.pow(ndotl, 1.0 - shadowSoftness * 0.35) * (1 - ambient);
            const shade = clamp(Math.round((ambient + diffuse) * 238), 18, 246);

            const p0 = [
                centerX + (tri.v0[0] / (camDist - tri.v0[2]) * fov) * scale,
                centerY - (tri.v0[1] / (camDist - tri.v0[2]) * fov) * scale
            ];
            const p1 = [
                centerX + (tri.v1[0] / (camDist - tri.v1[2]) * fov) * scale,
                centerY - (tri.v1[1] / (camDist - tri.v1[2]) * fov) * scale
            ];
            const p2 = [
                centerX + (tri.v2[0] / (camDist - tri.v2[2]) * fov) * scale,
                centerY - (tri.v2[1] / (camDist - tri.v2[2]) * fov) * scale
            ];

            ctx.beginPath();
            ctx.moveTo(p0[0], p0[1]);
            ctx.lineTo(p1[0], p1[1]);
            ctx.lineTo(p2[0], p2[1]);
            ctx.closePath();
            ctx.fillStyle = `rgb(${shade}, ${shade}, ${Math.min(255, shade + 4)})`;
            ctx.fill();
        }

        // Light direction indicator gizmo in top-right corner
        const gx = cssW - 44;
        const gy = 44;
        const gr = 24;
        ctx.strokeStyle = "rgba(230, 225, 236, 0.25)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
        ctx.stroke();

        const lx = gx + lightDir[0] * gr;
        const ly = gy - lightDir[1] * gr;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(lx, ly);
        ctx.strokeStyle = "#d0bcff";
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(lx, ly, 5, 0, Math.PI * 2);
        ctx.fillStyle = "#eaddff";
        ctx.fill();

        ctx.restore();
    }

    function scheduleRender() {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
            rafId = 0;
            render();
        });
    }

    async function loadObjFile(file) {
        if (!file) return;
        const text = await file.text();
        mesh = parseObjText(text);
        if (statusEl) statusEl.textContent = `${file.name} (${mesh.triangles.length} tris)`;
        onStatus?.(file.name, mesh.triangles.length);
        scheduleRender();
    }

    function reset() {
        yawSlider.value = "0";
        pitchSlider.value = "0";
        azimuthSlider.value = "35";
        elevationSlider.value = "45";
        shadowSizeSlider.value = "100";
        scheduleRender();
    }

    [yawSlider, pitchSlider, azimuthSlider, elevationSlider, shadowSizeSlider].forEach(el => {
        el.addEventListener("input", scheduleRender);
    });
    resetBtn?.addEventListener("click", reset);

    canvas.addEventListener("pointerdown", e => {
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
        canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener("pointermove", e => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;

        const nextYaw = (((Number(yawSlider.value) + dx * 0.6 + 180) % 360) + 360) % 360 - 180;
        const nextPitch = clamp(Number(pitchSlider.value) + dy * 0.5, -85, 85);
        yawSlider.value = String(Math.round(nextYaw));
        pitchSlider.value = String(Math.round(nextPitch));
        scheduleRender();
    });

    const stopDrag = () => { dragging = false; };
    canvas.addEventListener("pointerup", stopDrag);
    canvas.addEventListener("pointercancel", stopDrag);

    window.addEventListener("resize", scheduleRender, { passive: true });

    if (statusEl) statusEl.textContent = `Default bust (${mesh.triangles.length} tris)`;
    scheduleRender();

    return { loadObjFile, reset, scheduleRender };
}
