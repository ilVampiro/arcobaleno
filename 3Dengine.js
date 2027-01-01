/*
 * Arcobaleno - 3D Shading Reference Engine (Three.js / WebGL)
 */

import * as THREE from "three";

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function parseObjIndex(token, length) {
    if (!token) return -1;
    const raw = Number(token.split("/")[0]);
    if (!Number.isInteger(raw) || raw === 0) return -1;
    return raw > 0 ? raw - 1 : length + raw;
}

/**
 * Parse a simple OBJ (vertices + faces) and return a ready-to-use BufferGeometry.
 * Centers and normalizes the model into a unit-ish bounding sphere.
 */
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
                    positions.push(x, y, z);
                }
            }
        } else if (line.startsWith("f ")) {
            const tokens = line.slice(2).trim().split(/\s+/);
            const vertexCountSoFar = positions.length / 3;
            const indices = [];
            for (const tok of tokens) {
                const idx = parseObjIndex(tok, vertexCountSoFar);
                if (idx >= 0 && idx < vertexCountSoFar) {
                    indices.push(idx);
                }
            }
            // Fan triangulation
            for (let i = 1; i + 1 < indices.length; i++) {
                triangles.push(indices[0], indices[i], indices[i + 1]);
            }
        }
    }

    const vertexCount = positions.length / 3;
    if (vertexCount === 0 || triangles.length === 0) {
        throw new Error("OBJ file contains no valid vertices or faces.");
    }

    // Compute bounding box
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    for (let i = 0; i < positions.length; i += 3) {
        const x = positions[i], y = positions[i + 1], z = positions[i + 2];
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

    // Center + scale
    for (let i = 0; i < positions.length; i += 3) {
        positions[i]     = (positions[i]     - cx) * scale;
        positions[i + 1] = (positions[i + 1] - cy) * scale;
        positions[i + 2] = (positions[i + 2] - cz) * scale;
    }

    // Smooth normals via face accumulation (reusing scratch vectors, guarding degenerate faces)
    const normals = new Float32Array(positions.length);
    const tmpA = new THREE.Vector3();
    const tmpB = new THREE.Vector3();
    const tmpC = new THREE.Vector3();
    const edgeAB = new THREE.Vector3();
    const edgeAC = new THREE.Vector3();

    for (let i = 0; i < triangles.length; i += 3) {
        const i0 = triangles[i] * 3;
        const i1 = triangles[i + 1] * 3;
        const i2 = triangles[i + 2] * 3;

        tmpA.fromArray(positions, i0);
        tmpB.fromArray(positions, i1);
        tmpC.fromArray(positions, i2);

        edgeAB.subVectors(tmpB, tmpA);
        edgeAC.subVectors(tmpC, tmpA).cross(edgeAB).negate();
        const crossLen = edgeAC.length();
        if (crossLen <= 1e-6) continue;
        edgeAC.divideScalar(crossLen);

        normals[i0] += edgeAC.x; normals[i0 + 1] += edgeAC.y; normals[i0 + 2] += edgeAC.z;
        normals[i1] += edgeAC.x; normals[i1 + 1] += edgeAC.y; normals[i1 + 2] += edgeAC.z;
        normals[i2] += edgeAC.x; normals[i2 + 1] += edgeAC.y; normals[i2 + 2] += edgeAC.z;
    }

    // Normalize accumulated normals
    let hasAnyNormal = false;
    for (let i = 0; i < normals.length; i += 3) {
        const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
        if (len > 1e-6) {
            normals[i]     /= len;
            normals[i + 1] /= len;
            normals[i + 2] /= len;
            hasAnyNormal = true;
        }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(triangles);

    if (hasAnyNormal) {
        geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    } else {
        geometry.computeVertexNormals();
    }

    geometry.computeBoundingSphere();
    return geometry;
}

/**
 * Procedural stylized figure bust (same silhouette as the old software renderer).
 */
function createFigureBustGeometry() {
    const positions = [];
    const normals = [];
    const indices = [];

    const rings = 22;
    const segments = 28;

    for (let r = 0; r <= rings; r++) {
        const v = r / rings;
        const y = -0.85 + v * 1.72;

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

            let zOffset = 0;
            if (v > 0.58 && v < 0.78 && cosT > 0.4) {
                const nose = Math.exp(-Math.pow((v - 0.67) / 0.045, 2)) * Math.pow((cosT - 0.4) / 0.6, 2);
                zOffset += nose * 0.16;
            }

            const x = cosT * rx;
            const z = sinT * rz + zOffset;
            positions.push(x, y, z);

            const nx = cosT / Math.max(0.15, rx);
            const ny = (v - 0.55) * 0.35;
            const nz = sinT / Math.max(0.15, rz);
            const len = Math.hypot(nx, ny, nz) || 1;
            normals.push(nx / len, ny / len, nz / len);
        }
    }

    const stride = segments + 1;
    for (let r = 0; r < rings; r++) {
        for (let s = 0; s < segments; s++) {
            const a = r * stride + s;
            const b = a + 1;
            const c = a + stride;
            const d = c + 1;
            indices.push(a, c, b);
            indices.push(b, c, d);
        }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();

    return geometry;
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
    if (!canvas) return null;

    // ---------- Renderer ----------
    const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    // ---------- Scene ----------
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x100f15);

    // ---------- Camera ----------
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 0.15, 3.55);

    // ---------- Lights ----------
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.26);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xfff5ee, 1.15);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1536, 1536);
    dirLight.shadow.bias = -0.0008;
    dirLight.shadow.normalBias = 0.025;
    dirLight.shadow.radius = 2.5;

    const shadowCam = dirLight.shadow.camera;
    shadowCam.near = 0.5;
    shadowCam.far = 12;
    shadowCam.left = -2.2;
    shadowCam.right = 2.2;
    shadowCam.top = 2.2;
    shadowCam.bottom = -2.2;
    shadowCam.updateProjectionMatrix();

    scene.add(dirLight);
    scene.add(dirLight.target);

    const fillLight = new THREE.DirectionalLight(0xb0c4de, 0.22);
    fillLight.position.set(-2.5, 1.2, -1.8);
    scene.add(fillLight);

    // ---------- Floor (receives shadow) ----------
    const floorGeo = new THREE.PlaneGeometry(10, 10);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.42 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.95;
    floor.receiveShadow = true;
    scene.add(floor);

    // ---------- Model ----------
    const modelGroup = new THREE.Group();
    scene.add(modelGroup);

    const clayMaterial = new THREE.MeshLambertMaterial({
        color: 0xc9c5d0,
        emissive: 0x000000
    });

    let currentMesh = null;

    // Dirty flags for event-driven rendering
    let labelsDirty = true;
    let sizeDirty = true;
    let lightingDirty = true;
    let rotationDirty = true;
    let shadowMapDirty = true;
    let disposed = false;

    function setGeometry(geometry) {
        if (currentMesh) {
            modelGroup.remove(currentMesh);
            currentMesh.geometry.dispose();
            currentMesh = null;
        }

        currentMesh = new THREE.Mesh(geometry, clayMaterial);
        currentMesh.castShadow = true;
        currentMesh.receiveShadow = true;
        modelGroup.add(currentMesh);
        shadowMapDirty = true;
    }

    setGeometry(createFigureBustGeometry());

    // ---------- State helpers ----------
    function getState() {
        return {
            yawDeg: Number(yawSlider?.value) || 0,
            pitchDeg: Number(pitchSlider?.value) || 0,
            azimuthDeg: Number(azimuthSlider?.value) || 35,
            elevationDeg: Number(elevationSlider?.value) || 45,
            shadowSize: Number(shadowSizeSlider?.value) || 100
        };
    }

    function syncLabels() {
        if (!labelsDirty) return;
        labelsDirty = false;

        const s = getState();
        if (yawOutput) yawOutput.textContent = `${Math.round(s.yawDeg)}°`;
        if (pitchOutput) pitchOutput.textContent = `${Math.round(s.pitchDeg)}°`;
        if (azimuthOutput) azimuthOutput.textContent = `${Math.round(s.azimuthDeg)}°`;
        if (elevationOutput) elevationOutput.textContent = `${Math.round(s.elevationDeg)}°`;
        if (shadowSizeOutput) shadowSizeOutput.textContent = `${Math.round(s.shadowSize)}%`;
    }

    function updateLightAndShading() {
        if (!lightingDirty) return;
        lightingDirty = false;

        const s = getState();
        const azRad = (s.azimuthDeg * Math.PI) / 180;
        const elRad = (s.elevationDeg * Math.PI) / 180;

        const dist = 4.2;
        dirLight.position.set(
            Math.cos(elRad) * Math.sin(azRad) * dist,
            Math.sin(elRad) * dist,
            Math.cos(elRad) * Math.cos(azRad) * dist
        );
        dirLight.target.position.set(0, 0.1, 0);
        dirLight.target.updateMatrixWorld();

        const soft = clamp((s.shadowSize - 40) / 160, 0, 1);
        ambientLight.intensity = 0.18 + soft * 0.28;
        dirLight.intensity = 1.35 - soft * 0.45;
        dirLight.shadow.radius = 1.2 + soft * 4.0;

        const extent = 1.9 + soft * 0.9;
        if (
            shadowCam.left !== -extent ||
            shadowCam.right !== extent ||
            shadowCam.top !== extent ||
            shadowCam.bottom !== -extent
        ) {
            shadowCam.left = -extent;
            shadowCam.right = extent;
            shadowCam.top = extent;
            shadowCam.bottom = -extent;
            shadowCam.updateProjectionMatrix();
        }

        shadowMapDirty = true;
    }

    function updateModelRotation() {
        if (!rotationDirty) return;
        rotationDirty = false;

        const s = getState();
        modelGroup.rotation.order = "YXZ";
        modelGroup.rotation.y = (s.yawDeg * Math.PI) / 180;
        modelGroup.rotation.x = (s.pitchDeg * Math.PI) / 180;
        shadowMapDirty = true;
    }

    function updateSize() {
        if (!sizeDirty) return;
        sizeDirty = false;

        const cssW = canvas.clientWidth || 420;
        const cssH = canvas.clientHeight || 340;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const w = Math.round(cssW * dpr);
        const h = Math.round(cssH * dpr);

        if (canvas.width !== w || canvas.height !== h) {
            renderer.setPixelRatio(dpr);
            renderer.setSize(cssW, cssH, false);
            camera.aspect = cssW / cssH;
            camera.updateProjectionMatrix();
        }
    }

    // ---------- Render loop (coalesced, event-driven) ----------
    let rafId = 0;

    function render() {
        rafId = 0;
        if (disposed) return;

        syncLabels();
        updateSize();
        updateLightAndShading();
        updateModelRotation();

        if (shadowMapDirty) {
            renderer.shadowMap.needsUpdate = true;
            shadowMapDirty = false;
        }

        renderer.render(scene, camera);
    }

    function scheduleRender({
        labels = true,
        size = false,
        lighting = false,
        rotation = false,
        shadowMap = false
    } = {}) {
        if (disposed) return;
        if (labels) labelsDirty = true;
        if (size) sizeDirty = true;
        if (lighting) lightingDirty = true;
        if (rotation) rotationDirty = true;
        if (shadowMap) shadowMapDirty = true;

        if (rafId) return;
        rafId = requestAnimationFrame(render);
    }

    // ---------- Interaction (drag to rotate) ----------
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = e => {
        if (!yawSlider || !pitchSlider) return;
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
        canvas.setPointerCapture(e.pointerId);
    };

    const onPointerMove = e => {
        if (!dragging || !yawSlider || !pitchSlider) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;

        const nextYaw = (((Number(yawSlider.value) + dx * 0.6 + 180) % 360) + 360) % 360 - 180;
        const nextPitch = clamp(Number(pitchSlider.value) + dy * 0.5, -85, 85);

        yawSlider.value = String(Math.round(nextYaw));
        pitchSlider.value = String(Math.round(nextPitch));
        scheduleRender({ labels: true, rotation: true, shadowMap: true });
    };

    const stopDrag = () => {
        dragging = false;
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", stopDrag);
    canvas.addEventListener("pointercancel", stopDrag);

    // ---------- Slider listeners ----------
    const rotationListeners = [yawSlider, pitchSlider].map(el => {
        if (!el) return null;
        const handler = () => scheduleRender({ labels: true, rotation: true, shadowMap: true });
        el.addEventListener("input", handler);
        return { el, handler };
    }).filter(Boolean);

    const lightingListeners = [azimuthSlider, elevationSlider, shadowSizeSlider].map(el => {
        if (!el) return null;
        const handler = () => scheduleRender({ labels: true, lighting: true, shadowMap: true });
        el.addEventListener("input", handler);
        return { el, handler };
    }).filter(Boolean);

    // ---------- Resize observation ----------
    const resizeObserver = typeof ResizeObserver === "function"
        ? new ResizeObserver(() => scheduleRender({ size: true }))
        : null;
    resizeObserver?.observe(canvas);

    const onWindowResize = () => scheduleRender({ size: true });
    window.addEventListener("resize", onWindowResize, { passive: true });

    // ---------- Public API ----------
    async function loadObjFile(file) {
        if (!file || disposed) return;
        const text = await file.text();
        const geometry = parseObjText(text);
        setGeometry(geometry);

        const triCount = geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3;
        const roundedTris = Math.round(triCount);
        if (statusEl) statusEl.textContent = `${file.name} (${roundedTris} tris)`;
        onStatus?.(file.name, roundedTris);
        scheduleRender({ labels: false, lighting: true, rotation: true, shadowMap: true });
    }

    function reset() {
        if (yawSlider) yawSlider.value = "0";
        if (pitchSlider) pitchSlider.value = "0";
        if (azimuthSlider) azimuthSlider.value = "35";
        if (elevationSlider) elevationSlider.value = "45";
        if (shadowSizeSlider) shadowSizeSlider.value = "100";
        scheduleRender({ labels: true, lighting: true, rotation: true, shadowMap: true });
    }

    resetBtn?.addEventListener("click", reset);

    function dispose() {
        if (disposed) return;
        disposed = true;

        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
        }

        resizeObserver?.disconnect();
        window.removeEventListener("resize", onWindowResize);
        resetBtn?.removeEventListener("click", reset);

        canvas.removeEventListener("pointerdown", onPointerDown);
        canvas.removeEventListener("pointermove", onPointerMove);
        canvas.removeEventListener("pointerup", stopDrag);
        canvas.removeEventListener("pointercancel", stopDrag);

        rotationListeners.forEach(({ el, handler }) => el.removeEventListener("input", handler));
        lightingListeners.forEach(({ el, handler }) => el.removeEventListener("input", handler));

        if (currentMesh) {
            modelGroup.remove(currentMesh);
            currentMesh.geometry.dispose();
            currentMesh = null;
        }

        floorGeo.dispose();
        floorMat.dispose();
        clayMaterial.dispose();
        renderer.dispose();
    }

    // Initial status + first frame
    if (statusEl && currentMesh) {
        const triCount = currentMesh.geometry.index
            ? currentMesh.geometry.index.count / 3
            : currentMesh.geometry.attributes.position.count / 3;
        statusEl.textContent = `Default bust (${Math.round(triCount)} tris)`;
    }

    scheduleRender({ labels: true, size: true, lighting: true, rotation: true, shadowMap: true });

    return {
        loadObjFile,
        reset,
        scheduleRender,
        dispose
    };
}
