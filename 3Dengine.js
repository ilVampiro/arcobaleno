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
            const indices = [];
            for (const tok of tokens) {
                const idx = parseObjIndex(tok, positions.length / 3);
                if (idx >= 0 && idx < positions.length / 3) {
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
    const span = Math.max(maxX - minX, maxY - minY, maxZ - maxZ) || 1;
    const scale = 1.7 / span;

    // Center + scale
    for (let i = 0; i < positions.length; i += 3) {
        positions[i]     = (positions[i]     - cx) * scale;
        positions[i + 1] = (positions[i + 1] - cy) * scale;
        positions[i + 2] = (positions[i + 2] - cz) * scale;
    }

    // Smooth normals via face accumulation
    const normals = new Float32Array(positions.length);
    const tmpA = new THREE.Vector3();
    const tmpB = new THREE.Vector3();
    const tmpC = new THREE.Vector3();
    const faceN = new THREE.Vector3();

    for (let i = 0; i < triangles.length; i += 3) {
        const i0 = triangles[i] * 3;
        const i1 = triangles[i + 1] * 3;
        const i2 = triangles[i + 2] * 3;

        tmpA.fromArray(positions, i0);
        tmpB.fromArray(positions, i1);
        tmpC.fromArray(positions, i2);

        faceN.subVectors(tmpB, tmpA).cross(tmpC.clone().sub(tmpA)).normalize();

        normals[i0]     += faceN.x; normals[i0 + 1] += faceN.y; normals[i0 + 2] += faceN.z;
        normals[i1]     += faceN.x; normals[i1 + 1] += faceN.y; normals[i1 + 2] += faceN.z;
        normals[i2]     += faceN.x; normals[i2 + 1] += faceN.y; normals[i2 + 2] += faceN.z;
    }

    // Normalize accumulated normals
    for (let i = 0; i < normals.length; i += 3) {
        const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
        normals[i]     /= len;
        normals[i + 1] /= len;
        normals[i + 2] /= len;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geometry.setIndex(triangles);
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

            // Approximate smooth normal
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
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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

    // Shadow camera tightly fitted to the normalized model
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

    // Soft fill from the opposite side
    const fillLight = new THREE.DirectionalLight(0xb0c4de, 0.22);
    fillLight.position.set(-2.5, 1.2, -1.8);
    scene.add(fillLight);

    // ---------- Floor (receives shadow) ----------
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.42 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), floorMat);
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
    }

    // Default bust
    setGeometry(createFigureBustGeometry());

    // ---------- State helpers ----------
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

    function updateLightAndShading() {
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

        // Map shadow-size slider → ambient vs key balance + softness feel
        const soft = clamp((s.shadowSize - 40) / 160, 0, 1);
        ambientLight.intensity = 0.18 + soft * 0.28;
        dirLight.intensity = 1.35 - soft * 0.45;

        // Slightly enlarge the shadow camera when the user wants a bigger/softer shadow
        const extent = 1.9 + soft * 0.9;
        shadowCam.left = -extent;
        shadowCam.right = extent;
        shadowCam.top = extent;
        shadowCam.bottom = -extent;
        shadowCam.updateProjectionMatrix();
    }

    function updateModelRotation() {
        const s = getState();
        modelGroup.rotation.order = "YXZ";
        modelGroup.rotation.y = (s.yawDeg * Math.PI) / 180;
        modelGroup.rotation.x = (s.pitchDeg * Math.PI) / 180;
    }

    // ---------- Resize / DPR ----------
    function updateSize() {
        const cssW = canvas.clientWidth || 420;
        const cssH = canvas.clientHeight || 340;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const w = Math.round(cssW * dpr);
        const h = Math.round(cssH * dpr);

        if (canvas.width !== w || canvas.height !== h) {
            renderer.setSize(cssW, cssH, false); // false = don't touch CSS size
            camera.aspect = cssW / cssH;
            camera.updateProjectionMatrix();
        }
    }

    // ---------- Render loop ----------
    let rafId = 0;
    let needsRender = true;

    function render() {
        rafId = 0;
        needsRender = false;

        syncLabels();
        updateSize();
        updateLightAndShading();
        updateModelRotation();

        renderer.render(scene, camera);
    }

    function scheduleRender() {
        needsRender = true;
        if (rafId) return;
        rafId = requestAnimationFrame(render);
    }

    // ---------- Interaction (drag to rotate) ----------
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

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

    // ---------- Slider listeners ----------
    [yawSlider, pitchSlider, azimuthSlider, elevationSlider, shadowSizeSlider].forEach(el => {
        el?.addEventListener("input", scheduleRender);
    });

    // ---------- Public API ----------
    async function loadObjFile(file) {
        if (!file) return;
        const text = await file.text();
        const geometry = parseObjText(text);
        setGeometry(geometry);

        const triCount = geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3;
        if (statusEl) statusEl.textContent = `${file.name} (${Math.round(triCount)} tris)`;
        onStatus?.(file.name, Math.round(triCount));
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

    resetBtn?.addEventListener("click", reset);
    window.addEventListener("resize", scheduleRender, { passive: true });

    // Initial status + first frame
    if (statusEl) {
        const triCount = currentMesh.geometry.index
            ? currentMesh.geometry.index.count / 3
            : currentMesh.geometry.attributes.position.count / 3;
        statusEl.textContent = `Default bust (${Math.round(triCount)} tris)`;
    }

    scheduleRender();

    return {
        loadObjFile,
        reset,
        scheduleRender
    };
}
