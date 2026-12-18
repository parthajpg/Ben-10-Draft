import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export function openStory3DTest(onClose?: () => void): void {
  if (document.getElementById("story3d-overlay")) return;

  const overlay = document.createElement("div");
  overlay.id = "story3d-overlay";
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:9999;background:#111511;overflow:hidden;font-family:'Segoe UI',sans-serif;";
  document.body.appendChild(overlay);

  const hud = document.createElement("div");
  hud.style.cssText =
    "position:absolute;top:14px;left:16px;right:16px;display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none;z-index:2;";
  hud.innerHTML = `
    <div style="background:rgba(17,21,17,0.88);border:2px solid #9BCB36;padding:10px 14px;color:#E9EFE3;max-width:460px;">
      <div style="font-weight:700;font-size:15px;color:#C7FF52;letter-spacing:1px;">3D STORY TEST — ALIEN FORCE BEN 10</div>
      <div id="story3d-status" style="font-size:12px;color:#9BCB36;margin-top:4px;">Loading 3D wasteland &amp; rigged Ben...</div>
      <div style="font-size:11px;color:#b8c4b2;margin-top:6px;">
        <b>WASD / Arrows</b>: Walk &nbsp;|&nbsp; <b>Shift</b>: Run &nbsp;|&nbsp; <b>Space</b>: Jump &nbsp;|&nbsp; <b>Drag</b>: Camera &nbsp;|&nbsp; <b>T</b>: Omnitrix Transform
      </div>
    </div>
    <div style="display:flex;gap:10px;pointer-events:auto;">
      <button id="story3d-transform" style="background:#1c2d17;color:#C7FF52;border:2px solid #9BCB36;padding:8px 14px;font-weight:700;cursor:pointer;">TRANSFORM: FOUR ARMS (T)</button>
      <button id="story3d-exit" style="background:#2b1515;color:#ff8a8a;border:2px solid #ef4444;padding:8px 14px;font-weight:700;cursor:pointer;">EXIT TO MENU</button>
    </div>
  `;
  overlay.appendChild(hud);

  const statusEl = hud.querySelector("#story3d-status") as HTMLElement;
  const transformBtn = hud.querySelector("#story3d-transform") as HTMLButtonElement;
  const exitBtn = hud.querySelector("#story3d-exit") as HTMLButtonElement;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1e1a16);
  scene.fog = new THREE.FogExp2(0x1e1a16, 0.016);

  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 200);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  overlay.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0xd8cbb8, 0x26211c, 0.9);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xfff1d6, 2.0);
  dir.position.set(18, 28, 16);
  dir.castShadow = true;
  dir.shadow.mapSize.set(1024, 1024);
  scene.add(dir);

  const playerGroup = new THREE.Group();
  scene.add(playerGroup);

  const flashMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.4, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0x9bcb36, transparent: true, opacity: 0, wireframe: true })
  );
  flashMesh.position.y = 1.0;
  playerGroup.add(flashMesh);

  let benModel: THREE.Object3D | null = null;
  let fourArmsModel: THREE.Object3D | null = null;
  let mixer: THREE.AnimationMixer | null = null;
  const actions: Record<string, THREE.AnimationAction> = {};
  let currentActionName = "";
  let isFourArms = false;
  let flashTimer = 0;

  const switchAction = (name: string) => {
    if (!mixer || currentActionName === name || !actions[name]) return;
    const next = actions[name];
    const prev = actions[currentActionName];
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (prev) prev.crossFadeTo(next, 0.15, false);
    currentActionName = name;
  };

  const loader = new GLTFLoader();
  loader.load(
    "/models/wasteland_map.glb",
    (gltf) => {
      gltf.scene.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.receiveShadow = true;
          child.castShadow = true;
        }
      });
      scene.add(gltf.scene);
    },
    undefined,
    () => {
      statusEl.textContent = "Failed to load wasteland_map.glb";
    }
  );

  loader.load(
    "/models/ben_alien_force.glb",
    (gltf) => {
      benModel = gltf.scene;
      benModel.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) c.castShadow = true;
      });
      playerGroup.add(benModel);

      mixer = new THREE.AnimationMixer(benModel);
      gltf.animations.forEach((clip) => {
        const act = mixer!.clipAction(clip);
        if (clip.name === "Jump") {
          act.setLoop(THREE.LoopOnce, 1);
          act.clampWhenFinished = true;
        }
        actions[clip.name] = act;
      });
      switchAction("Idle");
      statusEl.textContent = "Ready — Explore the wasteland!";
    },
    undefined,
    () => {
      statusEl.textContent = "Failed to load ben_alien_force.glb";
    }
  );

  loader.load("/models/four_arms.glb", (gltf) => {
    fourArmsModel = gltf.scene;
    fourArmsModel.visible = false;
    fourArmsModel.scale.setScalar(1.05);
    fourArmsModel.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) c.castShadow = true;
    });
    playerGroup.add(fourArmsModel);
  });

  const toggleTransform = () => {
    if (!benModel || !fourArmsModel) return;
    isFourArms = !isFourArms;
    benModel.visible = !isFourArms;
    fourArmsModel.visible = isFourArms;
    flashTimer = 0.45;
    transformBtn.textContent = isFourArms ? "REVERT: BEN TENNYSON (T)" : "TRANSFORM: FOUR ARMS (T)";
    statusEl.textContent = isFourArms ? "TRANSFORMED: FOUR ARMS!" : "REVERTED: BEN TENNYSON (ALIEN FORCE)";
  };
  transformBtn.addEventListener("click", toggleTransform);

  const keys = new Set<string>();
  let velY = 0;
  let grounded = true;
  let camYaw = 0.4;
  let camPitch = 0.42;
  let camDist = 6.5;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  const onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    keys.add(k);
    if (k === " " && grounded) {
      velY = 7.2;
      grounded = false;
      if (!isFourArms) switchAction("Jump");
    }
    if (k === "t") toggleTransform();
    if (k === "escape") cleanup();
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
  const onPointerDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).tagName === "BUTTON") return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!dragging) return;
    camYaw -= (e.clientX - lastX) * 0.007;
    camPitch = THREE.MathUtils.clamp(camPitch + (e.clientY - lastY) * 0.005, 0.15, 1.15);
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const onPointerUp = () => {
    dragging = false;
  };
  const onWheel = (e: WheelEvent) => {
    camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.005, 3.5, 16);
  };
  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("wheel", onWheel);
  window.addEventListener("resize", onResize);

  let rafId = 0;
  let prevTime = performance.now();

  const animate = (now: number) => {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - prevTime) / 1000);
    prevTime = now;

    if (mixer) mixer.update(dt);

    // Movement input relative to camera yaw
    let moveF = 0;
    let moveR = 0;
    if (keys.has("w") || keys.has("arrowup")) moveF += 1;
    if (keys.has("s") || keys.has("arrowdown")) moveF -= 1;
    if (keys.has("d") || keys.has("arrowright")) moveR += 1;
    if (keys.has("a") || keys.has("arrowleft")) moveR -= 1;

    const moving = moveF !== 0 || moveR !== 0;
    const running = moving && keys.has("shift");
    const speed = (isFourArms ? 6.2 : 4.2) * (running ? 1.85 : 1.0);

    if (moving) {
      const fwdX = -Math.sin(camYaw);
      const fwdZ = -Math.cos(camYaw);
      const rightX = Math.cos(camYaw);
      const rightZ = -Math.sin(camYaw);
      let dx = fwdX * moveF + rightX * moveR;
      let dz = fwdZ * moveF + rightZ * moveR;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;

      playerGroup.position.x = THREE.MathUtils.clamp(playerGroup.position.x + dx * speed * dt, -27, 27);
      playerGroup.position.z = THREE.MathUtils.clamp(playerGroup.position.z + dz * speed * dt, -27, 27);
      playerGroup.rotation.y = Math.atan2(-dx, -dz);
    }

    // Jump & gravity
    if (!grounded) {
      velY -= 19.0 * dt;
      playerGroup.position.y += velY * dt;
      if (playerGroup.position.y <= 0) {
        playerGroup.position.y = 0;
        velY = 0;
        grounded = true;
      }
    }

    if (grounded && !isFourArms) {
      switchAction(moving ? (running ? "Run" : "Walk") : "Idle");
    }

    // Omnitrix flash effect
    if (flashTimer > 0) {
      flashTimer = Math.max(0, flashTimer - dt);
      const mat = flashMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = flashTimer * 1.8;
      flashMesh.scale.setScalar(1 + (0.45 - flashTimer) * 2.5);
    } else {
      (flashMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    // Smooth orbit camera follow
    const target = new THREE.Vector3(playerGroup.position.x, playerGroup.position.y + 1.3, playerGroup.position.z);
    camera.position.set(
      target.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
      target.y + Math.sin(camPitch) * camDist,
      target.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
    );
    camera.lookAt(target);

    renderer.render(scene, camera);
  };

  rafId = requestAnimationFrame(animate);

  const cleanup = () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("wheel", onWheel);
    window.removeEventListener("resize", onResize);
    renderer.dispose();
    overlay.remove();
    onClose?.();
  };

  exitBtn.addEventListener("click", cleanup);
}
