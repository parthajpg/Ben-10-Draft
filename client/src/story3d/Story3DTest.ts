import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

interface OrbItem {
  mesh: THREE.Object3D;
  collected: boolean;
  baseY: number;
}

interface DroneItem {
  mesh: THREE.Object3D;
  originX: number;
  originZ: number;
  phase: number;
  speed: number;
  range: number;
  alive: boolean;
}

export function openStory3DTest(onClose?: () => void): void {
  if (document.getElementById("story3d-overlay")) return;

  const overlay = document.createElement("div");
  overlay.id = "story3d-overlay";
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:9999;background:#120e0b;overflow:hidden;font-family:'Segoe UI',sans-serif;user-select:none;";
  document.body.appendChild(overlay);

  const hud = document.createElement("div");
  hud.style.cssText =
    "position:absolute;inset:0;pointer-events:none;z-index:2;display:flex;flex-direction:column;justify-content:space-between;padding:16px;";
  hud.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
      <div style="background:rgba(17,21,17,0.88);border:2px solid #9BCB36;padding:12px 16px;color:#E9EFE3;min-width:290px;">
        <div style="font-weight:800;font-size:15px;color:#C7FF52;letter-spacing:1px;">CHAPTER 1: THE CRASH CRATER</div>
        <div id="s3d-objective" style="font-size:13px;color:#9BCB36;margin-top:4px;font-weight:600;">Objective: Collect Energy Orbs (0/5)</div>
        <div style="margin-top:8px;font-size:11px;color:#cfd8cc;">HP <span id="s3d-hp-val">100</span>/100</div>
        <div style="width:100%;height:8px;background:#1f241f;border:1px solid #303A2C;margin-top:2px;">
          <div id="s3d-hp-bar" style="width:100%;height:100%;background:#22c55e;transition:width 0.15s;"></div>
        </div>
        <div style="margin-top:6px;font-size:11px;color:#cfd8cc;">OMNITRIX ENERGY <span id="s3d-en-val">100</span>/100</div>
        <div style="width:100%;height:8px;background:#1f241f;border:1px solid #303A2C;margin-top:2px;">
          <div id="s3d-en-bar" style="width:100%;height:100%;background:#C7FF52;transition:width 0.15s;"></div>
        </div>
      </div>
      <div style="display:flex;gap:10px;pointer-events:auto;">
        <button id="s3d-transform-btn" style="background:#1c2d17;color:#C7FF52;border:2px solid #9BCB36;padding:8px 14px;font-weight:700;cursor:pointer;">TRANSFORM: CHROMASTONE (T)</button>
        <button id="s3d-slam-btn" style="background:#1c2d17;color:#C7FF52;border:2px solid #9BCB36;padding:8px 14px;font-weight:700;cursor:pointer;">OMNITRIX SLAM (E)</button>
        <button id="s3d-exit" style="background:#2b1515;color:#ff8a8a;border:2px solid #ef4444;padding:8px 14px;font-weight:700;cursor:pointer;">EXIT TO MENU</button>
      </div>
    </div>

    <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
      <div id="s3d-subtitle" style="background:rgba(12,16,12,0.9);border-left:4px solid #9BCB36;padding:10px 18px;color:#E9EFE3;font-size:14px;max-width:680px;text-align:center;">
        BEN: "Whoa... that crater wasn't here yesterday. Better grab those Energy Orbs and reach the Plumber Gate!"
      </div>
      <div style="background:rgba(17,21,17,0.75);padding:5px 12px;color:#a3b19c;font-size:11px;border-radius:3px;">
        Click viewport for Mouse Look (ESC to release) &nbsp;|&nbsp; <b>WASD</b>: Move &nbsp;|&nbsp; <b>Shift</b>: Sprint &nbsp;|&nbsp; <b>Space</b>: Jump &nbsp;|&nbsp; <b>T</b>: Transform &nbsp;|&nbsp; <b>E</b>: Attack
      </div>
    </div>
  `;
  overlay.appendChild(hud);

  const objEl = hud.querySelector("#s3d-objective") as HTMLElement;
  const subEl = hud.querySelector("#s3d-subtitle") as HTMLElement;
  const hpBar = hud.querySelector("#s3d-hp-bar") as HTMLElement;
  const hpVal = hud.querySelector("#s3d-hp-val") as HTMLElement;
  const enBar = hud.querySelector("#s3d-en-bar") as HTMLElement;
  const enVal = hud.querySelector("#s3d-en-val") as HTMLElement;
  const transformBtn = hud.querySelector("#s3d-transform-btn") as HTMLButtonElement;
  const slamBtn = hud.querySelector("#s3d-slam-btn") as HTMLButtonElement;
  const exitBtn = hud.querySelector("#s3d-exit") as HTMLButtonElement;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2b1d14);
  scene.fog = new THREE.FogExp2(0x2b1d14, 0.015);

  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 180);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  overlay.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;

  scene.add(new THREE.HemisphereLight(0xffdfb8, 0x3b2618, 0.95));
  const sun = new THREE.DirectionalLight(0xffe8c2, 2.0);
  sun.position.set(18, 32, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);

  // Canyon Ground & Side Walls
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x5c3a24, roughness: 0.92 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(34, 90), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = -6;
  ground.receiveShadow = true;
  scene.add(ground);

  const colliders: THREE.Object3D[] = [];
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x472a19, roughness: 0.9 });
  for (const sx of [-11.5, 11.5]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(5, 10, 90), wallMat);
    wall.position.set(sx, 5, -6);
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);
    colliders.push(wall);
  }

  // Crash Crater glow ring at start (0, 0, 26)
  const craterRing = new THREE.Mesh(
    new THREE.RingGeometry(1.6, 2.4, 24),
    new THREE.MeshBasicMaterial({ color: 0x9bcb36, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
  );
  craterRing.rotation.x = -Math.PI / 2;
  craterRing.position.set(0, 0.03, 26);
  scene.add(craterRing);

  const playerGroup = new THREE.Group();
  playerGroup.position.set(0, 0, 26);
  scene.add(playerGroup);

  // Shockwave VFX ring for 'E' TransformSlam
  const shockRing = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.9, 28),
    new THREE.MeshBasicMaterial({ color: 0xc7ff52, side: THREE.DoubleSide, transparent: true, opacity: 0 })
  );
  shockRing.rotation.x = -Math.PI / 2;
  shockRing.position.y = 0.08;
  playerGroup.add(shockRing);

  let benModel: THREE.Object3D | null = null;
  let chromaModel: THREE.Object3D | null = null;
  let benMixer: THREE.AnimationMixer | null = null;
  let chromaMixer: THREE.AnimationMixer | null = null;
  const benActions: Record<string, THREE.AnimationAction> = {};
  const chromaActions: Record<string, THREE.AnimationAction> = {};
  let currentBenAction = "";
  let currentChromaAction = "";
  let isAlien = false;
  let slamTimer = 0;
  let shockTimer = 0;

  const switchAction = (name: string) => {
    const mixer = isAlien ? chromaMixer : benMixer;
    const actions = isAlien ? chromaActions : benActions;
    const current = isAlien ? currentChromaAction : currentBenAction;
    if (!mixer || current === name || !actions[name]) return;
    const next = actions[name];
    const prev = actions[current];
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (prev) prev.crossFadeTo(next, 0.14, false);
    if (isAlien) currentChromaAction = name;
    else currentBenAction = name;
  };

  const loader = new GLTFLoader();

  // Load Ben Hero
  loader.load("/models/ben.glb", (gltf) => {
    benModel = gltf.scene;
    benModel.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) c.castShadow = true;
    });
    playerGroup.add(benModel);
    benMixer = new THREE.AnimationMixer(benModel);
    gltf.animations.forEach((clip) => {
      const act = benMixer!.clipAction(clip);
      if (clip.name === "Jump" || clip.name === "TransformSlam") {
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = true;
      }
      benActions[clip.name] = act;
    });
    switchAction("Idle");
  });

  // Load Chromastone Alien
  loader.load("/models/chromastone.glb", (gltf) => {
    chromaModel = gltf.scene;
    chromaModel.rotation.x = Math.PI / 2;
    chromaModel.updateMatrixWorld(true);
    const box0 = new THREE.Box3().setFromObject(chromaModel);
    const curH = Math.max(0.1, box0.max.y - box0.min.y);
    chromaModel.scale.multiplyScalar(1.95 / curH);
    chromaModel.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(chromaModel);
    chromaModel.position.y -= box.min.y;
    chromaModel.visible = false;
    chromaModel.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) c.castShadow = true;
    });
    playerGroup.add(chromaModel);
    chromaMixer = new THREE.AnimationMixer(chromaModel);
    gltf.animations.forEach((clip) => {
      const act = chromaMixer!.clipAction(clip);
      if (clip.name === "Jump" || clip.name === "EnergyBlast") {
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = true;
      }
      chromaActions[clip.name] = act;
    });
  });

  // Load Canyon Rocks (free Blender geometry)
  const rockCoords: [number, number, number][] = [
    [-5.5, 16, 1.4], [5.8, 10, 1.7], [-6.2, 0, 1.6], [4.5, -8, 1.3],
    [-4.8, -18, 1.8], [6.0, -25, 1.5], [-7.5, 24, 1.5], [7.2, 22, 1.3],
  ];
  loader.load("/models/canyon_rock.glb", (gltf) => {
    rockCoords.forEach(([rx, rz, sc], idx) => {
      const rock = gltf.scene.clone();
      rock.position.set(rx, 0, rz);
      rock.scale.setScalar(sc);
      rock.rotation.y = idx * 1.1;
      rock.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.castShadow = true;
          c.receiveShadow = true;
        }
      });
      scene.add(rock);
      colliders.push(rock);
    });
  });

  // Load Collectible Energy Orbs
  const orbs: OrbItem[] = [];
  const orbCoords: [number, number][] = [
    [0, 18], [-3.5, 7], [3.8, -3], [-2.5, -14], [0, -26],
  ];
  loader.load("/models/energy_orb.glb", (gltf) => {
    orbCoords.forEach(([ox, oz]) => {
      const orb = gltf.scene.clone();
      orb.position.set(ox, 0, oz);
      scene.add(orb);
      orbs.push({ mesh: orb, collected: false, baseY: 0 });
    });
  });

  // Load Patrol Drones
  const drones: DroneItem[] = [];
  const droneSpecs: [number, number, number, number][] = [
    [0, 12, 5.5, 1.8],
    [-1.5, 1, 6.0, 2.2],
    [1.5, -11, 5.5, 2.5],
    [0, -22, 6.5, 2.7],
  ];
  loader.load("/models/patrol_drone.glb", (gltf) => {
    droneSpecs.forEach(([dx, dz, rng, spd], idx) => {
      const drone = gltf.scene.clone();
      drone.position.set(dx, 0, dz);
      scene.add(drone);
      drones.push({ mesh: drone, originX: dx, originZ: dz, phase: idx * 1.5, speed: spd, range: rng, alive: true });
    });
  });

  // Load Extraction Gate at z = -36
  let gatePos = new THREE.Vector3(0, 0, -36);
  loader.load("/models/extraction_gate.glb", (gltf) => {
    const gate = gltf.scene;
    gate.position.copy(gatePos);
    scene.add(gate);
    colliders.push(gate);
  });

  let hp = 100;
  let energy = 100;
  let collectedCount = 0;
  let invulnTimer = 0;
  let gameOver = false;

  const updateHud = () => {
    hpVal.textContent = String(Math.max(0, Math.round(hp)));
    hpBar.style.width = `${Math.max(0, hp)}%`;
    hpBar.style.background = hp > 35 ? "#22c55e" : "#ef4444";
    enVal.textContent = String(Math.round(energy));
    enBar.style.width = `${Math.min(100, energy)}%`;
    if (collectedCount < orbs.length) {
      objEl.textContent = `Objective: Collect Energy Orbs (${collectedCount}/${orbs.length})`;
    } else {
      objEl.textContent = "Objective: Enter the Plumber Extraction Gate!";
      objEl.style.color = "#C7FF52";
    }
  };

  const toggleTransform = () => {
    if (gameOver || !benModel || !chromaModel) return;
    isAlien = !isAlien;
    benModel.visible = !isAlien;
    chromaModel.visible = isAlien;
    shockTimer = 0.55;
    (shockRing.material as THREE.MeshBasicMaterial).color.setHex(isAlien ? 0xd946ef : 0xc7ff52);
    transformBtn.textContent = isAlien ? "REVERT: BEN (T)" : "TRANSFORM: CHROMASTONE (T)";
    slamBtn.textContent = isAlien ? "CRYSTAL BLAST (E)" : "OMNITRIX SLAM (E)";
    subEl.textContent = isAlien ? "CHROMASTONE: Ultraviolet crystal power online!" : "BEN: Back to human form!";
    switchAction("Idle");
  };
  transformBtn.addEventListener("click", toggleTransform);

  const triggerSlam = () => {
    if (gameOver || slamTimer > 0 || energy < 25) {
      if (energy < 25) subEl.textContent = "OMNITRIX: Low energy! Collect orbs or wait for recharge.";
      return;
    }
    energy -= 25;
    slamTimer = 0.75;
    shockTimer = 0.55;
    (shockRing.material as THREE.MeshBasicMaterial).color.setHex(isAlien ? 0xe879f9 : 0xc7ff52);
    switchAction(isAlien ? "EnergyBlast" : "TransformSlam");
    subEl.textContent = isAlien ? "CHROMASTONE: Ultraviolet Energy Blast!" : "BEN: It's hero time! Omnitrix shockwave!";
    const blastRadius = isAlien ? 8.0 : 5.5;
    let hits = 0;
    for (const d of drones) {
      if (!d.alive) continue;
      if (d.mesh.position.distanceTo(playerGroup.position) < blastRadius) {
        d.alive = false;
        d.mesh.visible = false;
        hits++;
      }
    }
    if (hits > 0) subEl.textContent = `${isAlien ? "CHROMASTONE" : "OMNITRIX"}: Neutralized ${hits} Patrol Drone(s)!`;
    updateHud();
  };
  slamBtn.addEventListener("click", triggerSlam);

  // Pointer Lock + Spring-Arm Camera
  const keys = new Set<string>();
  let velY = 0;
  let grounded = true;
  let camYaw = 0; // looking toward -Z down the canyon
  let camPitch = 0.28;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  const onCanvasClick = () => {
    renderer.domElement.requestPointerLock?.();
  };
  renderer.domElement.addEventListener("click", onCanvasClick);

  const onMouseMove = (e: MouseEvent) => {
    if (document.pointerLockElement === renderer.domElement) {
      camYaw -= e.movementX * 0.0035;
      camPitch = THREE.MathUtils.clamp(camPitch + e.movementY * 0.003, 0.08, 0.95);
    } else if (dragging) {
      camYaw -= (e.clientX - lastX) * 0.006;
      camPitch = THREE.MathUtils.clamp(camPitch + (e.clientY - lastY) * 0.005, 0.08, 0.95);
      lastX = e.clientX;
      lastY = e.clientY;
    }
  };
  const onPointerDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).tagName === "BUTTON") return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const onPointerUp = () => {
    dragging = false;
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    keys.add(k);
    if (k === " " && grounded && !gameOver) {
      velY = 7.4;
      grounded = false;
      switchAction("Jump");
    }
    if (k === "e") triggerSlam();
    if (k === "t") toggleTransform();
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };

  window.addEventListener("mousemove", onMouseMove);
  window.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("resize", onResize);

  const raycaster = new THREE.Raycaster();
  let rafId = 0;
  let prev = performance.now();

  const animate = (now: number) => {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;

    if (benMixer) benMixer.update(dt);
    if (chromaMixer) chromaMixer.update(dt);
    invulnTimer = Math.max(0, invulnTimer - dt);
    slamTimer = Math.max(0, slamTimer - dt);

    if (!gameOver) {
      energy = Math.min(100, energy + 6.5 * dt);

      // Movement
      let mf = 0;
      let mr = 0;
      if (keys.has("w") || keys.has("arrowup")) mf += 1;
      if (keys.has("s") || keys.has("arrowdown")) mf -= 1;
      if (keys.has("d") || keys.has("arrowright")) mr += 1;
      if (keys.has("a") || keys.has("arrowleft")) mr -= 1;

      const moving = (mf !== 0 || mr !== 0) && slamTimer <= 0;
      const sprinting = moving && keys.has("shift");
      const baseSpd = isAlien ? 6.2 : 4.8;
      const speed = sprinting ? baseSpd * 1.65 : baseSpd;

      if (moving) {
        const fx = -Math.sin(camYaw);
        const fz = -Math.cos(camYaw);
        const rx = Math.cos(camYaw);
        const rz = -Math.sin(camYaw);
        let dx = fx * mf + rx * mr;
        let dz = fz * mf + rz * mr;
        const len = Math.hypot(dx, dz) || 1;
        dx /= len;
        dz /= len;

        playerGroup.position.x = THREE.MathUtils.clamp(playerGroup.position.x + dx * speed * dt, -8.2, 8.2);
        playerGroup.position.z = THREE.MathUtils.clamp(playerGroup.position.z + dz * speed * dt, -40, 32);
        playerGroup.rotation.y = Math.atan2(dx, dz);
      }

      if (!grounded) {
        velY -= 19.5 * dt;
        playerGroup.position.y += velY * dt;
        if (playerGroup.position.y <= 0) {
          playerGroup.position.y = 0;
          velY = 0;
          grounded = true;
        }
      }

      if (grounded && slamTimer <= 0) {
        switchAction(moving ? "Run" : "Idle");
      }

      // Collect orbs
      for (const orb of orbs) {
        if (orb.collected) continue;
        orb.mesh.rotation.y += 2.0 * dt;
        orb.mesh.position.y = Math.sin(now * 0.004) * 0.12;
        if (orb.mesh.position.distanceTo(playerGroup.position) < 1.8) {
          orb.collected = true;
          orb.mesh.visible = false;
          collectedCount++;
          energy = Math.min(100, energy + 25);
          if (collectedCount === orbs.length) {
            subEl.textContent = "BEN: All Energy Orbs secured! Heading to the Extraction Gate!";
          } else {
            subEl.textContent = `OMNITRIX: Energy Orb collected (${collectedCount}/${orbs.length})!`;
          }
        }
      }

      // Patrol drones
      for (const d of drones) {
        if (!d.alive) continue;
        d.phase += d.speed * dt;
        d.mesh.position.x = d.originX + Math.sin(d.phase) * d.range;
        d.mesh.position.y = Math.sin(now * 0.005 + d.phase) * 0.15;
        if (invulnTimer <= 0 && d.mesh.position.distanceTo(playerGroup.position) < 1.65) {
          hp -= 20;
          invulnTimer = 1.2;
          subEl.textContent = "BEN: Watch out! Press E for Omnitrix Slam to blast drones!";
          if (hp <= 0) {
            hp = 0;
            gameOver = true;
            objEl.textContent = "MISSION FAILED — CLICK EXIT TO RETRY";
            subEl.textContent = "BEN: Too much damage... Need to regroup!";
          }
        }
      }

      // Extraction Gate check
      if (collectedCount >= orbs.length && playerGroup.position.distanceTo(gatePos) < 2.6) {
        gameOver = true;
        objEl.textContent = "CHAPTER 1 COMPLETE!";
        subEl.textContent = "BEN: Made it to the Plumber Extraction Gate! Chapter 1 Cleared!";
      }

      updateHud();
    }

    // Shockwave ring animation
    if (shockTimer > 0) {
      shockTimer = Math.max(0, shockTimer - dt);
      const t = 1 - shockTimer / 0.55;
      shockRing.scale.setScalar(1 + t * 5.8);
      (shockRing.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
    } else {
      (shockRing.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    // Over-the-shoulder Spring-Arm Camera with wall collision raycast
    const shoulder = new THREE.Vector3(
      playerGroup.position.x + Math.cos(camYaw) * 0.55,
      playerGroup.position.y + 1.45,
      playerGroup.position.z - Math.sin(camYaw) * 0.55
    );
    const armDir = new THREE.Vector3(
      Math.sin(camYaw) * Math.cos(camPitch),
      Math.sin(camPitch),
      Math.cos(camYaw) * Math.cos(camPitch)
    ).normalize();
    let dist = 4.6;
    if (colliders.length > 0) {
      raycaster.set(shoulder, armDir);
      raycaster.far = dist;
      const hits = raycaster.intersectObjects(colliders, true);
      if (hits.length > 0) {
        dist = Math.max(1.2, hits[0].distance - 0.35);
      }
    }
    camera.position.copy(shoulder).addScaledVector(armDir, dist);
    camera.lookAt(shoulder);

    renderer.render(scene, camera);
  };

  rafId = requestAnimationFrame(animate);

  const cleanup = () => {
    cancelAnimationFrame(rafId);
    if (document.pointerLockElement === renderer.domElement) document.exitPointerLock?.();
    renderer.domElement.removeEventListener("click", onCanvasClick);
    window.removeEventListener("mousemove", onMouseMove);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("resize", onResize);
    renderer.dispose();
    overlay.remove();
    onClose?.();
  };

  exitBtn.addEventListener("click", cleanup);
}
