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
            for (let i = 1; i + 1 < indices.length; i++) {
                triangles.push(indices[0], indices[i], indices[i + 1]);
            }
        }
    }

    const vertexCount = positions.length / 3;
    if (vertexCount === 0 || triangles.length === 0) {
        throw new Error("OBJ file contains no valid vertices or faces.");
    }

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

    for (let i = 0; i < positions.length; i += 3) {
        positions[i]     = (positions[i]     - cx) * scale;
        positions[i + 1] = (positions[i + 1] - cy) * scale;
        positions[i + 2] = (positions[i + 2] - cz) * scale;
    }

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
 * Procedural stylized figure bust.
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

const MATERIAL_PRESETS = {
    clay: { color: 0xc9c5d0, roughness: 0.92, metalness: 0.02 },
    chalk: { color: 0xe6e4ea, roughness: 1.0, metalness: 0.0 },
    satin: { color: 0xbcb7c7, roughness: 0.36, metalness: 0.08 }
};

const LIGHT_PRESETS = {
    studio: { azimuth: 35, elevation: 45, shadowSize: 100, fill: 25 },
    rembrandt: { azimuth: -52, elevation: 32, shadowSize: 65, fill: 12 },
    top: { azimuth: 0, elevation: 82, shadowSize: 80, fill: 20 },
    rim: { azimuth: 145, elevation: 24, shadowSize: 70, fill: 10 },
    flat: { azimuth: 10, elevation: 25, shadowSize: 165, fill: 65 }
};

const CAMERA_PRESETS = {
    front: { yaw: 0, pitch: 0 },
    threeQuarter: { yaw: 32, pitch: 12 },
    profile: { yaw: 90, pitch: 0 },
    top: { yaw: 0, pitch: 72 }
};

function zoomValueToDistance(zoomValue) {
    // 50 -> 3.55 (standard), 0 -> 7.2 (far), 100 -> 1.65 (close)
    const t = clamp(Number(zoomValue) || 50, 0, 100) / 100;
    const minDist = 1.65;
    const maxDist = 7.2;
    const midDist = 3.55;
    if (t <= 0.5) {
        const k = t / 0.5;
        return maxDist + (midDist - maxDist) * k;
    }
    const k = (t - 0.5) / 0.5;
    return midDist + (minDist - midDist) * k;
}

export function createShadingViewer({
    canvas,
    yawSlider,
    yawOutput,
    pitchSlider,
    pitchOutput,
    zoomSlider,
    zoomOutput,
    azimuthSlider,
    azimuthOutput,
    elevationSlider,
    elevationOutput,
    shadowSizeSlider,
    shadowSizeOutput,
    fillSlider,
    fillOutput,
    materialSelect,
    paletteTintToggle,
    valueCheckToggle,
    lockLightToggle,
    contactShadowToggle,
    turntableToggle,
    lightPresetButtons = [],
    cameraPresetButtons = [],
    joystickPad,
    joystickKnob,
    joystickArrow,
    resetBtn,
    fitBtn,
    snapshotBtn,
    statusEl,
    onStatus,
    getActiveColor = () => "#7656D6"
}) {
    if (!canvas) return null;

    // ---------- Renderer ----------
    const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: false,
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
    const panOffset = new THREE.Vector2(0, 0.1);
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
    shadowCam.far = 14;
    shadowCam.left = -2.2;
    shadowCam.right = 2.2;
    shadowCam.top = 2.2;
    shadowCam.bottom = -2.2;
    shadowCam.updateProjectionMatrix();

    scene.add(dirLight);
    scene.add(dirLight.target);

    const fillLight = new THREE.DirectionalLight(0xb0c4de, 0.25);
    fillLight.position.set(-2.5, 1.2, -1.8);
    scene.add(fillLight);

    // ---------- Floor ----------
    const floorGeo = new THREE.PlaneGeometry(12, 12);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.42 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.95;
    floor.receiveShadow = true;
    scene.add(floor);

    // ---------- Model ----------
    const modelGroup = new THREE.Group();
    scene.add(modelGroup);

    const activeMaterial = new THREE.MeshStandardMaterial({
        color: MATERIAL_PRESETS.clay.color,
        roughness: MATERIAL_PRESETS.clay.roughness,
        metalness: MATERIAL_PRESETS.clay.metalness
    });

    let currentMesh = null;
    let activeHex = getActiveColor();

    // Dirty flags
    let labelsDirty = true;
    let sizeDirty = true;
    let cameraDirty = true;
    let lightingDirty = true;
    let rotationDirty = true;
    let materialDirty = true;
    let shadowMapDirty = true;
    let turntableActive = false;
    let lastTurntableTime = 0;
    let disposed = false;

    function setGeometry(geometry) {
        if (currentMesh) {
            modelGroup.remove(currentMesh);
            currentMesh.geometry.dispose();
            currentMesh = null;
        }
        currentMesh = new THREE.Mesh(geometry, activeMaterial);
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
            zoom: zoomSlider ? Number(zoomSlider.value) : 50,
            azimuthDeg: Number(azimuthSlider?.value) || 35,
            elevationDeg: Number(elevationSlider?.value) || 45,
            shadowSize: Number(shadowSizeSlider?.value) || 100,
            fill: fillSlider ? Number(fillSlider.value) : 25,
            materialKey: materialSelect?.value || "clay",
            usePaletteTint: Boolean(paletteTintToggle?.checked),
            valueCheck: Boolean(valueCheckToggle?.checked),
            lockLightToCamera: Boolean(lockLightToggle?.checked),
            showContactShadow: contactShadowToggle ? Boolean(contactShadowToggle.checked) : true
        };
    }

    function syncJoystickUi(azDeg, elDeg) {
        if (!joystickPad || !joystickKnob) return;
        const azRad = (azDeg * Math.PI) / 180;
        const elClamped = clamp(elDeg, 5, 90);
        // Project light direction onto a normalized 2D pad (0..1 radius from top)
        const r = Math.cos((elClamped * Math.PI) / 180);
        const nx = Math.sin(azRad) * r;
        const ny = -Math.cos(azRad) * r;

        const pctX = 50 + nx * 42;
        const pctY = 50 + ny * 42;
        joystickKnob.style.left = `${pctX}%`;
        joystickKnob.style.top = `${pctY}%`;

        if (joystickArrow) {
            const angleDeg = (Math.atan2(ny, nx) * 180) / Math.PI + 90;
            joystickArrow.style.transform = `translate(-50%, -100%) rotate(${angleDeg}deg)`;
            joystickArrow.style.height = `${Math.max(12, r * 36)}%`;
        }
    }

    function syncLabels() {
        if (!labelsDirty) return;
        labelsDirty = false;

        const s = getState();
        if (yawOutput) yawOutput.textContent = `${Math.round(s.yawDeg)}°`;
        if (pitchOutput) pitchOutput.textContent = `${Math.round(s.pitchDeg)}°`;
        if (zoomOutput) zoomOutput.textContent = `${Math.round(s.zoom)}%`;
        if (zoomSlider) zoomSlider.setAttribute("aria-valuetext", `${Math.round(s.zoom)}% zoom`);
        if (azimuthOutput) azimuthOutput.textContent = `${Math.round(s.azimuthDeg)}°`;
        if (elevationOutput) elevationOutput.textContent = `${Math.round(s.elevationDeg)}°`;
        if (shadowSizeOutput) shadowSizeOutput.textContent = `${Math.round(s.shadowSize)}%`;
        if (fillOutput) fillOutput.textContent = `${Math.round(s.fill)}%`;

        syncJoystickUi(s.azimuthDeg, s.elevationDeg);
    }

    function updateCamera() {
        if (!cameraDirty) return;
        cameraDirty = false;

        const s = getState();
        const dist = zoomValueToDistance(s.zoom);
        camera.position.set(panOffset.x, panOffset.y + 0.05, dist);
        camera.lookAt(panOffset.x, panOffset.y, 0);
    }

    function updateMaterial() {
        if (!materialDirty) return;
        materialDirty = false;

        const s = getState();
        const preset = MATERIAL_PRESETS[s.materialKey] || MATERIAL_PRESETS.clay;

        activeMaterial.roughness = preset.roughness;
        activeMaterial.metalness = preset.metalness;

        if (s.valueCheck) {
            if (s.usePaletteTint && activeHex) {
                const tmp = new THREE.Color(activeHex);
                const lum = clamp(0.2126 * tmp.r + 0.7152 * tmp.g + 0.0722 * tmp.b, 0.08, 0.96);
                activeMaterial.color.setRGB(lum, lum, lum);
            } else {
                activeMaterial.color.setHex(0xd4d4d4);
            }
            dirLight.color.setHex(0xffffff);
            fillLight.color.setHex(0xffffff);
        } else {
            if (s.usePaletteTint && activeHex) {
                activeMaterial.color.set(activeHex);
            } else {
                activeMaterial.color.setHex(preset.color);
            }
            dirLight.color.setHex(0xfff5ee);
            fillLight.color.setHex(0xb0c4de);
        }
    }

    function updateLightAndShading() {
        if (!lightingDirty) return;
        lightingDirty = false;

        const s = getState();
        const azRad = ((s.azimuthDeg + (s.lockLightToCamera ? 0 : 0)) * Math.PI) / 180;
        const elRad = (s.elevationDeg * Math.PI) / 180;

        const dist = 4.6;
        dirLight.position.set(
            Math.cos(elRad) * Math.sin(azRad) * dist,
            Math.sin(elRad) * dist,
            Math.cos(elRad) * Math.cos(azRad) * dist
        );
        dirLight.target.position.set(0, 0.1, 0);
        dirLight.target.updateMatrixWorld();

        const soft = clamp((s.shadowSize - 40) / 160, 0, 1);
        ambientLight.intensity = 0.14 + soft * 0.24;
        dirLight.intensity = 1.45 - soft * 0.42;
        dirLight.shadow.radius = 1.2 + soft * 4.2;

        fillLight.intensity = (s.fill / 100) * 1.1;
        floor.visible = s.showContactShadow;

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

    // ---------- Render loop (event-driven + optional turntable) ----------
    let rafId = 0;

    function render(now = performance.now()) {
        rafId = 0;
        if (disposed) return;

        if (turntableActive && yawSlider) {
            const dt = lastTurntableTime ? Math.min(0.1, (now - lastTurntableTime) / 1000) : 0;
            lastTurntableTime = now;
            if (dt > 0) {
                const nextYaw = (((Number(yawSlider.value) + dt * 28 + 180) % 360) + 360) % 360 - 180;
                yawSlider.value = String(nextYaw);
                rotationDirty = true;
                labelsDirty = true;
            }
        } else {
            lastTurntableTime = 0;
        }

        syncLabels();
        updateSize();
        updateCamera();
        updateMaterial();
        updateLightAndShading();
        updateModelRotation();

        if (shadowMapDirty) {
            renderer.shadowMap.needsUpdate = true;
            shadowMapDirty = false;
        }

        renderer.render(scene, camera);

        if (turntableActive && !disposed) {
            rafId = requestAnimationFrame(render);
        }
    }

    function scheduleRender({
        labels = true,
        size = false,
        cameraChanged = false,
        lighting = false,
        rotation = false,
        material = false,
        shadowMap = false
    } = {}) {
        if (disposed) return;
        if (labels) labelsDirty = true;
        if (size) sizeDirty = true;
        if (cameraChanged) cameraDirty = true;
        if (lighting) lightingDirty = true;
        if (rotation) rotationDirty = true;
        if (material) materialDirty = true;
        if (shadowMap) shadowMapDirty = true;

        if (rafId) return;
        rafId = requestAnimationFrame(render);
    }

    // ---------- Canvas Interaction (orbit / pan / wheel zoom / keys) ----------
    let dragMode = null; // "orbit" | "pan"
    let lastX = 0;
    let lastY = 0;

    const onContextMenu = e => e.preventDefault();

    const onPointerDown = e => {
        if (!yawSlider || !pitchSlider) return;
        dragMode = e.button === 2 || e.shiftKey ? "pan" : "orbit";
        lastX = e.clientX;
        lastY = e.clientY;
        canvas.setPointerCapture(e.pointerId);
    };

    const onPointerMove = e => {
        if (!dragMode) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;

        if (dragMode === "pan") {
            panOffset.x = clamp(panOffset.x - dx * 0.005, -1.5, 1.5);
            panOffset.y = clamp(panOffset.y + dy * 0.005, -1.2, 1.2);
            scheduleRender({ labels: false, cameraChanged: true });
            return;
        }

        const nextYaw = (((Number(yawSlider.value) + dx * 0.6 + 180) % 360) + 360) % 360 - 180;
        const nextPitch = clamp(Number(pitchSlider.value) + dy * 0.5, -85, 85);

        yawSlider.value = String(Math.round(nextYaw));
        pitchSlider.value = String(Math.round(nextPitch));
        scheduleRender({ labels: true, rotation: true, shadowMap: true });
    };

    const stopDrag = () => {
        dragMode = null;
    };

    const onWheel = e => {
        if (!zoomSlider) return;
        e.preventDefault();
        const delta = -Math.sign(e.deltaY) * 4;
        zoomSlider.value = String(clamp(Number(zoomSlider.value) + delta, 0, 100));
        scheduleRender({ labels: true, cameraChanged: true });
    };

    const onKeyDown = e => {
        if (!yawSlider || !pitchSlider) return;
        const step = e.shiftKey ? 12 : 4;
        if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
            yawSlider.value = String((((Number(yawSlider.value) - step + 180) % 360) + 360) % 360 - 180);
            scheduleRender({ labels: true, rotation: true, shadowMap: true });
        } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
            yawSlider.value = String((((Number(yawSlider.value) + step + 180) % 360) + 360) % 360 - 180);
            scheduleRender({ labels: true, rotation: true, shadowMap: true });
        } else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
            pitchSlider.value = String(clamp(Number(pitchSlider.value) - step, -85, 85));
            scheduleRender({ labels: true, rotation: true, shadowMap: true });
        } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
            pitchSlider.value = String(clamp(Number(pitchSlider.value) + step, -85, 85));
            scheduleRender({ labels: true, rotation: true, shadowMap: true });
        } else {
            return;
        }
        e.preventDefault();
    };

    canvas.addEventListener("contextmenu", onContextMenu);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", stopDrag);
    canvas.addEventListener("pointercancel", stopDrag);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("keydown", onKeyDown);

    // ---------- Light Joystick HUD ----------
    let joystickDragging = false;

    function updateLightFromJoystick(clientX, clientY) {
        if (!joystickPad || !azimuthSlider || !elevationSlider) return;
        const rect = joystickPad.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const radius = Math.min(rect.width, rect.height) * 0.42;

        let nx = (clientX - cx) / radius;
        let ny = (clientY - cy) / radius;
        const len = Math.hypot(nx, ny);
        if (len > 1) {
            nx /= len;
            ny /= len;
        }

        const azDeg = (Math.atan2(nx, -ny) * 180) / Math.PI;
        const elDeg = (Math.acos(clamp(len, 0, 1)) * 180) / Math.PI;

        azimuthSlider.value = String(Math.round(azDeg));
        elevationSlider.value = String(Math.round(clamp(elDeg, 5, 90)));
        scheduleRender({ labels: true, lighting: true, shadowMap: true });
    }

    const onJoystickDown = e => {
        if (!joystickPad) return;
        e.stopPropagation();
        joystickDragging = true;
        joystickPad.setPointerCapture(e.pointerId);
        updateLightFromJoystick(e.clientX, e.clientY);
    };

    const onJoystickMove = e => {
        if (!joystickDragging) return;
        e.stopPropagation();
        updateLightFromJoystick(e.clientX, e.clientY);
    };

    const stopJoystick = () => {
        joystickDragging = false;
    };

    if (joystickPad) {
        joystickPad.addEventListener("pointerdown", onJoystickDown);
        joystickPad.addEventListener("pointermove", onJoystickMove);
        joystickPad.addEventListener("pointerup", stopJoystick);
        joystickPad.addEventListener("pointercancel", stopJoystick);
    }

    // ---------- Control Listeners ----------
    const boundListeners = [];
    function bind(el, event, handler) {
        if (!el) return;
        el.addEventListener(event, handler);
        boundListeners.push({ el, event, handler });
    }

    [yawSlider, pitchSlider].forEach(el =>
        bind(el, "input", () => scheduleRender({ labels: true, rotation: true, shadowMap: true }))
    );

    bind(zoomSlider, "input", () => scheduleRender({ labels: true, cameraChanged: true }));

    [azimuthSlider, elevationSlider, shadowSizeSlider, fillSlider].forEach(el =>
        bind(el, "input", () => scheduleRender({ labels: true, lighting: true, shadowMap: true }))
    );

    bind(materialSelect, "change", () => scheduleRender({ labels: false, material: true }));
    bind(paletteTintToggle, "change", () => scheduleRender({ labels: false, material: true }));
    bind(valueCheckToggle, "change", () => scheduleRender({ labels: false, material: true }));
    bind(lockLightToggle, "change", () => scheduleRender({ labels: false, lighting: true, shadowMap: true }));
    bind(contactShadowToggle, "change", () => scheduleRender({ labels: false, lighting: true }));

    bind(turntableToggle, "change", () => {
        turntableActive = Boolean(turntableToggle?.checked);
        lastTurntableTime = 0;
        if (turntableActive) scheduleRender({ labels: false });
    });

    lightPresetButtons.forEach(btn => {
        bind(btn, "click", () => {
            const preset = LIGHT_PRESETS[btn.dataset.lightPreset];
            if (!preset) return;
            if (azimuthSlider) azimuthSlider.value = String(preset.azimuth);
            if (elevationSlider) elevationSlider.value = String(preset.elevation);
            if (shadowSizeSlider) shadowSizeSlider.value = String(preset.shadowSize);
            if (fillSlider) fillSlider.value = String(preset.fill);
            scheduleRender({ labels: true, lighting: true, shadowMap: true });
        });
    });

    cameraPresetButtons.forEach(btn => {
        bind(btn, "click", () => {
            const preset = CAMERA_PRESETS[btn.dataset.cameraPreset];
            if (!preset) return;
            if (yawSlider) yawSlider.value = String(preset.yaw);
            if (pitchSlider) pitchSlider.value = String(preset.pitch);
            panOffset.set(0, 0.1);
            scheduleRender({ labels: true, cameraChanged: true, rotation: true, shadowMap: true });
        });
    });

    function fitView() {
        panOffset.set(0, 0.1);
        if (zoomSlider) zoomSlider.value = "50";
        scheduleRender({ labels: true, cameraChanged: true });
    }

    function reset() {
        if (yawSlider) yawSlider.value = "0";
        if (pitchSlider) pitchSlider.value = "0";
        if (zoomSlider) zoomSlider.value = "50";
        if (azimuthSlider) azimuthSlider.value = "35";
        if (elevationSlider) elevationSlider.value = "45";
        if (shadowSizeSlider) shadowSizeSlider.value = "100";
        if (fillSlider) fillSlider.value = "25";
        if (turntableToggle) turntableToggle.checked = false;
        turntableActive = false;
        panOffset.set(0, 0.1);
        scheduleRender({ labels: true, cameraChanged: true, lighting: true, rotation: true, material: true, shadowMap: true });
    }

    function exportSnapshot() {
        if (disposed) return;
        syncLabels();
        updateSize();
        updateCamera();
        updateMaterial();
        updateLightAndShading();
        updateModelRotation();
        if (shadowMapDirty) {
            renderer.shadowMap.needsUpdate = true;
            shadowMapDirty = false;
        }
        renderer.render(scene, camera);

        const out = document.createElement("canvas");
        out.width = canvas.width;
        out.height = canvas.height;
        const ctx = out.getContext("2d");
        if (!ctx) return;

        ctx.drawImage(canvas, 0, 0);

        if (activeHex) {
            const barH = Math.max(24, Math.round(out.height * 0.055));
            ctx.fillStyle = "rgba(16, 15, 21, 0.86)";
            ctx.fillRect(0, out.height - barH, out.width, barH);
            ctx.fillStyle = activeHex;
            ctx.fillRect(10, out.height - barH + 5, barH - 10, barH - 10);
            ctx.fillStyle = "#e6e1ec";
            ctx.font = `600 ${Math.round(barH * 0.44)}px system-ui, sans-serif`;
            ctx.textBaseline = "middle";
            ctx.fillText(`Arcobaleno • ${activeHex}`, barH + 14, out.height - barH / 2);
        }

        out.toBlob(blob => {
            if (!blob) return;
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "arcobaleno-shading-ref.png";
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
        }, "image/png");
    }

    bind(resetBtn, "click", reset);
    bind(fitBtn, "click", fitView);
    bind(snapshotBtn, "click", exportSnapshot);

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

    function setPaletteColor(hex) {
        if (!hex || hex === activeHex) return;
        activeHex = hex;
        if (paletteTintToggle?.checked) {
            scheduleRender({ labels: false, material: true });
        }
    }

    function dispose() {
        if (disposed) return;
        disposed = true;
        turntableActive = false;

        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
        }

        resizeObserver?.disconnect();
        window.removeEventListener("resize", onWindowResize);

        canvas.removeEventListener("contextmenu", onContextMenu);
        canvas.removeEventListener("pointerdown", onPointerDown);
        canvas.removeEventListener("pointermove", onPointerMove);
        canvas.removeEventListener("pointerup", stopDrag);
        canvas.removeEventListener("pointercancel", stopDrag);
        canvas.removeEventListener("wheel", onWheel);
        canvas.removeEventListener("keydown", onKeyDown);

        if (joystickPad) {
            joystickPad.removeEventListener("pointerdown", onJoystickDown);
            joystickPad.removeEventListener("pointermove", onJoystickMove);
            joystickPad.removeEventListener("pointerup", stopJoystick);
            joystickPad.removeEventListener("pointercancel", stopJoystick);
        }

        boundListeners.forEach(({ el, event, handler }) => el.removeEventListener(event, handler));

        if (currentMesh) {
            modelGroup.remove(currentMesh);
            currentMesh.geometry.dispose();
            currentMesh = null;
        }

        floorGeo.dispose();
        floorMat.dispose();
        activeMaterial.dispose();
        renderer.dispose();
    }

    if (statusEl && currentMesh) {
        const triCount = currentMesh.geometry.index
            ? currentMesh.geometry.index.count / 3
            : currentMesh.geometry.attributes.position.count / 3;
        statusEl.textContent = `Default bust (${Math.round(triCount)} tris)`;
    }

    scheduleRender({
        labels: true,
        size: true,
        cameraChanged: true,
        lighting: true,
        rotation: true,
        material: true,
        shadowMap: true
    });

    return {
        loadObjFile,
        setPaletteColor,
        fitView,
        exportSnapshot,
        reset,
        scheduleRender,
        dispose
    };
}
