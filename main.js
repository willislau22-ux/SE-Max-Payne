/**
 * MAX PAYNE: OFFICE NOIR — Stage 2 (Third-Person Gunplay & Core Mechanics)
 * 1. Jump & Directional Shootdodge (mid-air 0.3x slow-mo, 360° air aim, ground recovery)
 * 2. Smooth Crouch behind waist-high cubicle cover (blocks bullets + persistent bullet holes)
 * 3. Bullet Time meter (0.3x time dilation, low-pass audio, vignette/desat, glowing bullet trails)
 * 4. 3 Switchable Weapons (9mm Pistol, Pump Shotgun, Ingram SMG) via 1/2/3 or Mouse Wheel
 * 5. 5-Segment Health Indicator + Painkiller pickups + visual/audio damage feedback
 * 6. Tactical Enemy AI (patrol, take cover, peek & shoot physical dodgable tracers, flank, hit reactions)
 */
(function () {
  const glCanvas = document.getElementById("glcanvas");
  const miniCanvas = document.getElementById("minimap");
  const miniCtx = miniCanvas.getContext("2d");
  const viewportEl = document.getElementById("viewport");
  const damageFlashEl = document.getElementById("damage-flash");
  const zoneLineEl = document.getElementById("zone-line");
  const stageCounterLabelEl = document.getElementById("stage-counter-label");
  const hostilesEl = document.getElementById("hostiles-count");
  const stanceEl = document.getElementById("stance-badge");
  const feedBoxEl = document.getElementById("feed-box");
  const reticleEl = document.getElementById("reticle");
  const hitmarkerEl = document.getElementById("hitmarker");
  const bossHudEl = document.getElementById("boss-hud");
  const bossRowM20El = document.getElementById("boss-row-m20");
  const bossRowD5wEl = document.getElementById("boss-row-d5w");
  const bossHpTextEl = document.getElementById("boss-hp-text");
  const bossHpFillEl = document.getElementById("boss-hp-fill");
  const bossStatusEl = document.getElementById("boss-status");
  const d5wHpTextEl = document.getElementById("d5w-hp-text");
  const d5wHpFillEl = document.getElementById("d5w-hp-fill");
  const d5wStatusEl = document.getElementById("d5w-status");
  const d5wAlertLampEl = document.getElementById("d5w-alert-lamp");
  const duoTacticLineEl = document.getElementById("duo-tactic-line");

  const hpTextEl = document.getElementById("hp-text");
  const hpBarEls = Array.from(document.querySelectorAll("#health-bars .hp-seg"));
  const btFillEl = document.getElementById("bt-fill");
  const btStateEl = document.getElementById("bt-state");
  const weaponNameEl = document.getElementById("weapon-name");
  const ammoCountEl = document.getElementById("ammo-count");
  const reloadWrapEl = document.getElementById("reload-bar-wrap");
  const reloadFillEl = document.getElementById("reload-bar-fill");
  const wtabEls = [0, 1, 2].map((i) => document.getElementById(`wtab-${i}`));

  const overlayEl = document.getElementById("overlay");
  const overlayKickerEl = document.getElementById("overlay-kicker");
  const overlayTitleEl = document.getElementById("overlay-title");
  const overlayCopyEl = document.getElementById("overlay-copy");
  const btnPlay = document.getElementById("btn-play");
  const btnPlayStage2 = document.getElementById("btn-play-stage2");
  const btnStage2 = document.getElementById("btn-stage2");
  const btnCam = document.getElementById("btn-cam");
  const btnSound = document.getElementById("btn-sound");
  const btnLighting = document.getElementById("btn-lighting");
  const btnRestart = document.getElementById("btn-restart");

  // 3 Switchable Third-Person Shoot Angles (cycle with V or CAM button; quick shoulder swap with X)
  const CAMERA_PRESETS = [
    { id: "ots_right", label: "CAM: OTS RIGHT", side: 0.52, back: 2.15, lift: 0.14, fov: 66 },
    { id: "ots_left",  label: "CAM: OTS LEFT",  side: -0.52, back: 2.15, lift: 0.14, fov: 66 },
    { id: "wide_tps",  label: "CAM: WIDE 3RD",  side: 0.22, back: 3.15, lift: 0.42, fov: 70 },
  ];

  const audio = new window.NoirAudio();
  const { NoirEngine3D, makeModelMatrix, raycastWorld, resolveMovement, drawMinimap } = window.NoirEngine;

  // --- Weapon Definitions ---
  const WEAPONS = [
    {
      id: "pistol",
      name: "9MM BERETTA",
      auto: false,
      fireRate: 0.16,
      pellets: 1,
      damage: 34,
      spread: 0.011,
      knockback: 1.6,
      magSize: 16,
      reloadTime: 1.0,
      recoilPitch: 0.024,
      reticleGap: 6,
    },
    {
      id: "shotgun",
      name: "PUMP SHOTGUN",
      auto: false,
      fireRate: 0.76,
      pellets: 8,
      damage: 22,
      spread: 0.082,
      knockback: 5.4,
      magSize: 6,
      reloadTime: 1.5,
      recoilPitch: 0.072,
      reticleGap: 17,
    },
    {
      id: "smg",
      name: "INGRAM SMG",
      auto: true,
      fireRate: 0.076,
      pellets: 1,
      damage: 19,
      spread: 0.042,
      knockback: 1.1,
      magSize: 32,
      reloadTime: 1.35,
      recoilPitch: 0.016,
      reticleGap: 11,
    },
  ];

  // --- Live Game State ---
  let map = window.OfficeMapData.buildOfficeMap();
  const engine = new NoirEngine3D(glCanvas, map);

  const MAX_DECALS = 220;
  let gameState = null;

  function createFreshGame() {
    map = window.OfficeMapData.buildOfficeMap();
    engine.map = map;

    const enemies = map.enemySpawns.map((sp, i) => ({
      id: sp.id,
      idx: i,
      x: sp.x,
      y: 0,
      z: sp.z,
      vx: 0,
      vz: 0,
      yaw: Math.PI, // facing back toward Zone A
      hp: 100,
      maxHp: 100,
      alive: true,
      deathProg: 0,
      weapon: sp.weapon || "pistol",
      face: sp.face || (i % 2 === 0 ? "enemyFace1" : "enemyFace2"),
      state: "patrol", // "patrol" | "cover" | "peek" | "flank"
      stateTimer: 1.5 + (i % 3) * 0.6,
      patrol: sp.patrol,
      patrolIdx: 0,
      coverX: sp.coverX,
      coverZ: sp.coverZ,
      crouch: 0,
      fireCooldown: 0.7 + (i % 4) * 0.25,
      burstLeft: 0,
      staggerTimer: 0,
      hitFlash: 0,
      walkPhase: i * 1.3,
      flankDir: i % 2 === 0 ? 1 : -1,
    }));

    const bs = map.bossSpawn;
    const boss = {
      name: bs.name,
      x: bs.x,
      y: 0,
      z: bs.z,
      yaw: Math.PI, // Facing showroom entrance
      turretYaw: Math.PI,
      turretPitch: 0,
      hp: bs.maxHp,
      maxHp: bs.maxHp,
      alive: true,
      active: false,
      deathTimer: 0,
      deathExplosions: 0,
      hitFlash: 0,
      wheelSpin: 0,
      strafeDir: 1,
      moveTimer: 2.0,
      targetX: bs.x,
      targetZ: bs.z,
      fireCooldown: 1.8,
      chargeTimer: 0, // >0 means red laser lock-on telegraph before firing slow rocket!
      salvoLeft: 0,
      arena: bs.arena,
    };

    const ds = map.d5wSpawn;
    const d5w = {
      name: ds.name,
      x: ds.x,
      y: 0,
      z: ds.z,
      yaw: Math.PI,
      aimYaw: Math.PI,
      hp: ds.maxHp,
      maxHp: ds.maxHp,
      alive: true,
      active: false,
      deathTimer: 0,
      deathExplosions: 0,
      hitFlash: 0,
      wheelSpin: 0,
      strafeDir: -1,
      moveTimer: 1.6,
      batteryCooldown: 2.6,
      batteryChargeTimer: 0, // >0 = raising & charging dorsal battery before launch!
      batteryLoaded: 1.0,    // 0..1 visual reload of Battery Expansion Bay
      pistolCooldown: 1.5,
      pistolAlertTimer: 0,   // >0 = bright flashing red/amber indicator light alerting player!
      pistolBurstLeft: 0,
      pistolShotTimer: 0,
      pistolSide: 1,
      pistolMuzzleFlash: 0,
      arena: ds.arena,
    };

    gameState = {
      status: "title", // "title" | "playing" | "victory" | "dead"
      stage: 1,        // 1 = Office Corridor, 2 = Showroom M20 Pro + D5W Duo
      stage2Unlocked: false,
      daylight: false,
      pointerLocked: false,
      camPresetIdx: 0,
      camSide: CAMERA_PRESETS[0].side,
      camBack: CAMERA_PRESETS[0].back,
      camLift: CAMERA_PRESETS[0].lift,
      player: {
        x: map.playerSpawn.x,
        y: 0,
        z: map.playerSpawn.z,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: map.playerSpawn.yaw,
        pitch: -0.04,
        grounded: true,
        hp: 5,
        maxHp: 5,
        invulnTimer: 0,
        timeSinceHit: 0,
        regenAccum: 0,
        crouchToggle: false,
        crouchBlend: 0, // 0 = stand, 1 = crouch
        walkPhase: 0,
        dodgeState: "none", // "none" | "air" | "recover"
        dodgeDirX: 0,
        dodgeDirZ: 1,
        dodgeYaw: 0,
        recoverTimer: 0,
        weaponIdx: 0,
        ammo: WEAPONS.map((w) => w.magSize),
        fireTimer: 0,
        reloadTimer: 0,
        reloading: false,
        triggerReleased: true,
      },
      bulletTime: {
        active: false,
        meter: 100,
        blend: 0,
      },
      muzzleLight: { x: 0, y: 1.4, z: 0, intensity: 0 },
      rocketLight: { x: 0, y: 1.4, z: 54, intensity: 0, radius: 9.0, color: [1.0, 0.42, 0.12] },
      alertLight: { x: 0, y: 1.5, z: 54, intensity: 0, radius: 9.0, color: [1.0, 0.16, 0.14] },
      camShake: 0,
      damageFlash: 0,
      hitmarkerTimer: 0,
      enemies,
      boss,
      d5w,
      bossCoord: {
        phase: "PINCER_CROSSFIRE", // "PINCER_CROSSFIRE" | "FLUSH_AND_PIN" | "ARTILLERY_CONVERGE"
        phaseTimer: 4.2,
        flankSign: 1,
        comboStep: 0,
        comboTimer: 1.2,
        overdriveAnnounced: false,
      },
      rockets: [],
      batteries: [],
      enemyBullets: [],
      decals: [],
      tracers: [],
      particles: [],
      casings: [],
      simTime: 0,
      lastZone: "",
      kills: 0,
    };

    audio.setBulletTime(false);
    viewportEl.classList.remove("bullet-time");
    bossHudEl.classList.add("hidden");
    feedBoxEl.innerHTML = "";
    syncHud();
  }

  createFreshGame();

  // --- HUD Feed Helper ---
  function pushFeed(text, cls = "") {
    const div = document.createElement("div");
    div.className = "feed-msg " + cls;
    div.textContent = text;
    feedBoxEl.prepend(div);
    while (feedBoxEl.children.length > 4) feedBoxEl.removeChild(feedBoxEl.lastChild);
    setTimeout(() => { if (div.parentNode) div.remove(); }, 3400);
  }

  // --- Input Handling ---
  const keys = Object.create(null);
  let mouseDownLeft = false;

  window.addEventListener("keydown", (e) => {
    keys[e.code] = true;
    audio.unlock();
    if (gameState.status !== "playing") return;

    const p = gameState.player;
    if (e.code === "Digit1") selectWeapon(0);
    else if (e.code === "Digit2") selectWeapon(1);
    else if (e.code === "Digit3") selectWeapon(2);
    else if (e.code === "KeyR") startReload();
    else if (e.code === "KeyC") {
      if (p.dodgeState === "none") p.crouchToggle = !p.crouchToggle;
    } else if (e.code === "Space") {
      e.preventDefault();
      tryJump();
    } else if (e.code === "KeyF") {
      tryShootdodge();
    } else if (e.code === "KeyV") {
      cycleCameraAngle();
    } else if (e.code === "KeyX") {
      // Quick Left/Right shoulder swap!
      gameState.camPresetIdx = gameState.camPresetIdx === 1 ? 0 : 1;
      syncCameraLabel();
    } else if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyQ") {
      toggleBulletTime();
    } else if (e.code === "KeyL") {
      toggleLighting();
    }
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  window.addEventListener("wheel", (e) => {
    if (gameState.status !== "playing") return;
    const dir = e.deltaY > 0 ? 1 : -1;
    selectWeapon((gameState.player.weaponIdx + dir + WEAPONS.length) % WEAPONS.length);
  });

  glCanvas.addEventListener("contextmenu", (e) => e.preventDefault());

  glCanvas.addEventListener("mousedown", (e) => {
    audio.unlock();
    if (gameState.status !== "playing") return;
    if (!gameState.pointerLocked && glCanvas.requestPointerLock) {
      try { glCanvas.requestPointerLock(); } catch (_) {}
    }
    if (e.button === 0) {
      mouseDownLeft = true;
      tryFireWeapon();
    } else if (e.button === 2) {
      tryShootdodge();
    }
  });

  window.addEventListener("mouseup", (e) => {
    if (e.button === 0) {
      mouseDownLeft = false;
      gameState.player.triggerReleased = true;
    }
  });

  document.addEventListener("pointerlockchange", () => {
    gameState.pointerLocked = document.pointerLockElement === glCanvas;
  });

  window.addEventListener("mousemove", (e) => {
    if (gameState.status !== "playing") return;
    if (!gameState.pointerLocked) return;
    // Responsive 360-degree aiming even during Bullet Time & mid-air Shootdodge!
    gameState.player.yaw += e.movementX * 0.0023;
    gameState.player.pitch = Math.max(-0.95, Math.min(0.85, gameState.player.pitch - e.movementY * 0.0021));
  });

  btnPlay.addEventListener("click", () => {
    audio.unlock();
    if (gameState.status === "victory" || gameState.status === "dead") {
      createFreshGame();
    }
    gameState.status = "playing";
    overlayEl.classList.add("hidden");
    if (glCanvas.requestPointerLock) {
      try { glCanvas.requestPointerLock(); } catch (_) {}
    }
    pushFeed("STAGE 1: CLEAR ALL 10 OFFICE CLEANERS TO UNLOCK THE SHOWROOM");
  });

  function jumpToStage2Boss() {
    audio.unlock();
    createFreshGame();
    // Mark Stage 1 cleared & unlock the striped Frosted Glass Showroom Door!
    for (const en of gameState.enemies) {
      en.alive = false;
      en.hp = 0;
      en.deathProg = 1;
    }
    gameState.kills = gameState.enemies.length;
    unlockShowroomDoor(true);
    // Spawn right at the corridor end facing the frosted glass door opening into the Showroom!
    gameState.player.x = map.stage2Spawn.x;
    gameState.player.z = map.stage2Spawn.z;
    gameState.player.yaw = 0.0;
    gameState.player.pitch = -0.02;
    gameState.stage = 2;
    gameState.boss.active = true;
    gameState.d5w.active = true;
    gameState.status = "playing";
    overlayEl.classList.add("hidden");
    bossHudEl.classList.remove("hidden");
    syncHud();
    if (glCanvas.requestPointerLock) {
      try { glCanvas.requestPointerLock(); } catch (_) {}
    }
    pushFeed("STAGE 2: SHOWROOM DUO — LYNX M20 PRO & PUDU D5W!", "kill");
  }

  btnPlayStage2.addEventListener("click", jumpToStage2Boss);
  btnStage2.addEventListener("click", jumpToStage2Boss);

  function unlockShowroomDoor(silent = false) {
    if (gameState.stage2Unlocked) return;
    gameState.stage2Unlocked = true;
    const door = map.interactables.find((i) => i.type === "showroom_door");
    if (door) {
      door.unlocked = true;
      door.open = true;
      door.led.color = [0.16, 0.95, 0.42]; // Suprema reader turns GREEN!
      if (door.collider) {
        door.collider.solid = false;
        door.collider.blocksBullets = false;
      }
    }
    if (!silent) {
      audio.playDoorBeep();
      pushFeed("FROSTED SHOWROOM DOOR UNLOCKED — ADVANCE TO STAGE 2!", "heal");
    }
  }

  btnCam.addEventListener("click", () => {
    audio.unlock();
    cycleCameraAngle();
  });

  btnSound.addEventListener("click", () => {
    audio.unlock();
    btnSound.textContent = audio.toggle() ? "SFX: ON" : "SFX: OFF";
  });

  btnLighting.addEventListener("click", toggleLighting);

  function syncCameraLabel() {
    const preset = CAMERA_PRESETS[gameState.camPresetIdx];
    btnCam.textContent = preset.label;
    pushFeed(`CAMERA ANGLE: ${preset.label.replace("CAM: ", "")}`);
  }

  function cycleCameraAngle() {
    gameState.camPresetIdx = (gameState.camPresetIdx + 1) % CAMERA_PRESETS.length;
    syncCameraLabel();
  }

  btnRestart.addEventListener("click", () => {
    audio.unlock();
    createFreshGame();
    gameState.status = "playing";
    overlayEl.classList.add("hidden");
    if (glCanvas.requestPointerLock) {
      try { glCanvas.requestPointerLock(); } catch (_) {}
    }
  });

  function toggleLighting() {
    gameState.daylight = !gameState.daylight;
    btnLighting.textContent = gameState.daylight ? "DAYLIGHT" : "NOIR NIGHT";
  }

  // --- Core Combat Mechanics ---
  function selectWeapon(idx) {
    const p = gameState.player;
    if (idx === p.weaponIdx) return;
    p.weaponIdx = idx;
    p.reloading = false;
    p.reloadTimer = 0;
    p.fireTimer = 0.14;
    syncHud();
  }

  function startReload() {
    const p = gameState.player;
    const w = WEAPONS[p.weaponIdx];
    if (p.reloading || p.ammo[p.weaponIdx] >= w.magSize) return;
    p.reloading = true;
    p.reloadTimer = w.reloadTime;
    audio.playReload();
  }

  function toggleBulletTime() {
    const bt = gameState.bulletTime;
    if (bt.active) {
      bt.active = false;
    } else if (bt.meter >= 12) {
      bt.active = true;
    }
  }

  function tryJump() {
    const p = gameState.player;
    if (!p.grounded || p.dodgeState !== "none") return;
    // In Bullet Time (or while holding Shift), Space launches a Max Payne forward Shootdodge leap!
    if (gameState.bulletTime.active || gameState.bulletTime.blend > 0.25 || keys.ShiftLeft || keys.ShiftRight) {
      tryShootdodge();
      return;
    }
    p.crouchToggle = false;
    p.vy = 5.1;
    p.grounded = false;
  }

  function tryShootdodge() {
    const p = gameState.player;
    if (!p.grounded || p.dodgeState !== "none") return;

    // Determine directional dive vector from WASD (defaults to leaping FORWARD like Max Payne!)
    let fwd = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
    let strafe = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    if (fwd === 0 && strafe === 0) fwd = 1;
    const len = Math.hypot(fwd, strafe) || 1;
    fwd /= len; strafe /= len;

    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    const dirX = fx * fwd + rx * strafe;
    const dirZ = fz * fwd + rz * strafe;

    p.crouchToggle = false;
    p.dodgeState = "air";
    p.dodgeDirX = dirX;
    p.dodgeDirZ = dirZ;
    p.dodgeYaw = Math.atan2(dirX, dirZ);
    p.vx = dirX * 7.8;
    p.vz = dirZ * 7.8;
    p.vy = 4.05;
    p.grounded = false;

    // Automatic mid-air slow motion (even with low meter, gives iconic brief Shootdodge slow-mo!)
    if (gameState.bulletTime.meter > 4) {
      gameState.bulletTime.active = true;
    }
    audio.playShootdodge();
    pushFeed("SHOOTDODGE LEAP // 360° AIR AIM");
  }

  // --- Camera & Crosshair Parallax Ray ---
  function computeCamera() {
    const p = gameState.player;
    const bt = gameState.bulletTime;
    const preset = CAMERA_PRESETS[gameState.camPresetIdx];

    const standEye = 1.54;
    const crouchEye = 0.96;
    const dodgeEye = p.dodgeState === "air" ? 0.95 : p.dodgeState === "recover" ? 0.68 : standEye;
    const pivotY = p.y + (p.dodgeState !== "none" ? dodgeEye : standEye + (crouchEye - standEye) * p.crouchBlend);

    const fx = Math.sin(p.yaw) * Math.cos(p.pitch);
    const fy = Math.sin(p.pitch);
    const fz = Math.cos(p.yaw) * Math.cos(p.pitch);
    const rx = Math.cos(p.yaw);
    const rz = -Math.sin(p.yaw);

    // Smoothly interpolated 3rd-person shoot angle (pulls back cinematically during Shootdodge!)
    const backDist = gameState.camBack + (p.dodgeState === "air" ? 0.72 : p.dodgeState === "recover" ? 0.35 : 0);
    const sideOffset = gameState.camSide;
    const liftOffset = gameState.camLift;
    const pivot = [p.x + rx * sideOffset * 0.35, pivotY, p.z + rz * sideOffset * 0.35];
    const desired = [
      p.x + rx * sideOffset - fx * backDist,
      Math.max(0.32, Math.min(2.98, pivotY + liftOffset - fy * backDist * 0.65)),
      p.z + rz * sideOffset - fz * backDist,
    ];

    // Prevent camera from ever clipping behind walls!
    const toCam = [desired[0] - pivot[0], desired[1] - pivot[1], desired[2] - pivot[2]];
    const dist = Math.hypot(toCam[0], toCam[1], toCam[2]) || 0.01;
    const dir = [toCam[0] / dist, toCam[1] / dist, toCam[2] / dist];
    const hit = raycastWorld(map, pivot, dir, dist, false);
    const safeDist = hit ? Math.max(0.45, hit.t - 0.18) : dist;

    let shakeX = 0, shakeY = 0;
    if (gameState.camShake > 0.005) {
      shakeX = (Math.random() - 0.5) * gameState.camShake;
      shakeY = (Math.random() - 0.5) * gameState.camShake;
    }

    const eye = [
      pivot[0] + dir[0] * safeDist + shakeX,
      Math.max(0.28, Math.min(3.0, pivot[1] + dir[1] * safeDist + shakeY)),
      pivot[2] + dir[2] * safeDist,
    ];
    return {
      eye,
      yaw: p.yaw,
      pitch: p.pitch,
      forward: [fx, fy, fz],
      right: [rx, 0, rz],
      fov: preset.fov - bt.blend * 5,
    };
  }

  function getPlayerMuzzlePos() {
    const p = gameState.player;
    const fx = Math.sin(p.yaw) * Math.cos(p.pitch);
    const fy = Math.sin(p.pitch);
    const fz = Math.cos(p.yaw) * Math.cos(p.pitch);
    const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    const h = p.dodgeState === "air" ? 0.72 : p.dodgeState === "recover" ? 0.42 : 1.38 - p.crouchBlend * 0.52;
    return [
      p.x + rx * 0.22 + fx * 0.55,
      p.y + h + fy * 0.35,
      p.z + rz * 0.22 + fz * 0.55,
    ];
  }

  // --- Persistent 3D Bullet Hole Decals (aligned flush to hit normal!) ---
  function spawnBulletHole(point, normal) {
    const nx = normal[0], ny = normal[1], nz = normal[2];
    const eps = 0.012;
    const px = point[0] + nx * eps;
    const py = point[1] + ny * eps;
    const pz = point[2] + nz * eps;
    const sz = 0.13;

    let mat;
    if (Math.abs(ny) > 0.5) {
      // Floor or ceiling decal
      mat = makeModelMatrix(px, py - 0.004, pz, sz, 0.008, sz, Math.random() * 6.28);
    } else if (Math.abs(nx) > 0.5) {
      // Wall / cubicle partition facing +/-X
      mat = makeModelMatrix(px, py - sz / 2, pz, 0.008, sz, sz, 0);
    } else {
      // Wall / cubicle partition facing +/-Z
      mat = makeModelMatrix(px, py - sz / 2, pz, sz, sz, 0.008, 0);
    }

    gameState.decals.push({ mat, tex: "bulletHole", color: [1, 1, 1], alpha: 0.94 });
    if (gameState.decals.length > MAX_DECALS) gameState.decals.shift();
  }

  function spawnParticles(pt, count, color, speed = 2.4, emissive = 0.8) {
    for (let i = 0; i < count; i++) {
      gameState.particles.push({
        x: pt[0], y: pt[1], z: pt[2],
        vx: (Math.random() - 0.5) * speed * 2,
        vy: Math.random() * speed * 1.1 + 0.3,
        vz: (Math.random() - 0.5) * speed * 2,
        size: 0.03 + Math.random() * 0.035,
        color,
        emissive,
        life: 0.28 + Math.random() * 0.25,
        maxLife: 0.5,
        alpha: 1,
        rot: Math.random() * 6,
      });
    }
  }

  // --- Player Weapon Firing ---
  function tryFireWeapon() {
    const p = gameState.player;
    const w = WEAPONS[p.weaponIdx];
    if (p.reloading || p.fireTimer > 0) return;
    if (!w.auto && !p.triggerReleased) return;

    if (p.ammo[p.weaponIdx] <= 0) {
      audio.playEmptyClick();
      startReload();
      return;
    }

    p.ammo[p.weaponIdx]--;
    p.fireTimer = w.fireRate;
    if (!w.auto) p.triggerReleased = false;

    const cam = computeCamera();
    const muzzle = getPlayerMuzzlePos();

    // Find true 3D crosshair aim point (ignoring hits behind player)
    const aimWorldHit = raycastWorld(map, cam.eye, cam.forward, 60, true);
    let aimT = aimWorldHit ? aimWorldHit.t : 48;
    // Also check if crosshair is directly over an enemy, M20 Pro, D5W, a flying rocket, or a flying battery!
    for (const en of gameState.enemies) {
      if (!en.alive) continue;
      const eh = hitRayEnemy(cam.eye, cam.forward, en, aimT);
      if (eh && eh.t < aimT) aimT = eh.t;
    }
    if (gameState.boss && gameState.boss.alive) {
      const bh = hitRayBoss(cam.eye, cam.forward, gameState.boss, aimT);
      if (bh && bh.t < aimT) aimT = bh.t;
    }
    if (gameState.d5w && gameState.d5w.alive) {
      const dh = hitRayD5W(cam.eye, cam.forward, gameState.d5w, aimT);
      if (dh && dh.t < aimT) aimT = dh.t;
    }
    for (const rk of gameState.rockets) {
      const rh = hitRayRocket(cam.eye, cam.forward, rk, aimT);
      if (rh && rh.t < aimT) aimT = rh.t;
    }
    for (const bt of gameState.batteries) {
      const bth = hitRayBattery(cam.eye, cam.forward, bt, aimT);
      if (bth && bth.t < aimT) aimT = bth.t;
    }
    const aimTarget = [
      cam.eye[0] + cam.forward[0] * aimT,
      cam.eye[1] + cam.forward[1] * aimT,
      cam.eye[2] + cam.forward[2] * aimT,
    ];

    // Base direction from muzzle to crosshair target
    let bdx = aimTarget[0] - muzzle[0];
    let bdy = aimTarget[1] - muzzle[1];
    let bdz = aimTarget[2] - muzzle[2];
    const blen = Math.hypot(bdx, bdy, bdz) || 1;
    bdx /= blen; bdy /= blen; bdz /= blen;

    // Tighter accuracy when crouched!
    const spreadScale = p.crouchBlend > 0.5 ? 0.65 : p.dodgeState === "air" ? 0.85 : 1.0;

    let hitAnyEnemy = false;
    let killedAny = false;

    for (let k = 0; k < w.pellets; k++) {
      const sp = w.spread * spreadScale;
      let dx = bdx + (Math.random() - 0.5) * sp * 2;
      let dy = bdy + (Math.random() - 0.5) * sp * 1.8;
      let dz = bdz + (Math.random() - 0.5) * sp * 2;
      const dl = Math.hypot(dx, dy, dz) || 1;
      dx /= dl; dy /= dl; dz /= dl;

      const worldHit = raycastWorld(map, muzzle, [dx, dy, dz], 55, true);
      let maxT = worldHit ? worldHit.t : 55;
      let hitEnemy = null;
      let hitEnemyPt = null;
      let hitBossInfo = null;
      let hitD5wInfo = null;
      let hitRocketIdx = -1;
      let hitRocketPt = null;
      let hitBatteryIdx = -1;
      let hitBatteryPt = null;

      for (const en of gameState.enemies) {
        if (!en.alive) continue;
        const eh = hitRayEnemy(muzzle, [dx, dy, dz], en, maxT);
        if (eh && eh.t < maxT) {
          maxT = eh.t;
          hitEnemy = en;
          hitEnemyPt = eh.point;
        }
      }

      if (gameState.boss && gameState.boss.alive) {
        const bh = hitRayBoss(muzzle, [dx, dy, dz], gameState.boss, maxT);
        if (bh && bh.t < maxT) {
          maxT = bh.t;
          hitEnemy = null;
          hitBossInfo = bh;
        }
      }

      if (gameState.d5w && gameState.d5w.alive) {
        const dh = hitRayD5W(muzzle, [dx, dy, dz], gameState.d5w, maxT);
        if (dh && dh.t < maxT) {
          maxT = dh.t;
          hitEnemy = null;
          hitBossInfo = null;
          hitD5wInfo = dh;
        }
      }

      for (let ri = 0; ri < gameState.rockets.length; ri++) {
        const rh = hitRayRocket(muzzle, [dx, dy, dz], gameState.rockets[ri], maxT);
        if (rh && rh.t < maxT) {
          maxT = rh.t;
          hitEnemy = null;
          hitBossInfo = null;
          hitD5wInfo = null;
          hitRocketIdx = ri;
          hitRocketPt = rh.point;
        }
      }

      for (let bi = 0; bi < gameState.batteries.length; bi++) {
        const bth = hitRayBattery(muzzle, [dx, dy, dz], gameState.batteries[bi], maxT);
        if (bth && bth.t < maxT) {
          maxT = bth.t;
          hitEnemy = null;
          hitBossInfo = null;
          hitD5wInfo = null;
          hitRocketIdx = -1;
          hitBatteryIdx = bi;
          hitBatteryPt = bth.point;
        }
      }

      const endPt = hitBatteryIdx >= 0
        ? hitBatteryPt
        : hitRocketIdx >= 0
          ? hitRocketPt
          : hitD5wInfo
            ? hitD5wInfo.point
            : hitBossInfo
              ? hitBossInfo.point
              : hitEnemy
                ? hitEnemyPt
                : worldHit
                  ? worldHit.point
                  : [muzzle[0] + dx * 45, muzzle[1] + dy * 45, muzzle[2] + dz * 45];

      // Visible glowing golden bullet trail (extra prominent in Bullet Time!)
      const inBT = gameState.bulletTime.blend > 0.2;
      gameState.tracers.push({
        p0: muzzle,
        p1: endPt,
        color: inBT ? [1.0, 0.85, 0.38] : [1.0, 0.90, 0.55],
        thick: inBT ? 0.024 : 0.014,
        life: inBT ? 0.24 : 0.09,
        maxLife: inBT ? 0.24 : 0.09,
        alpha: 0.92,
      });

      if (hitBatteryIdx >= 0) {
        // Shot a flying D5W Battery right out of the air!!
        hitAnyEnemy = true;
        const btProj = gameState.batteries[hitBatteryIdx];
        gameState.batteries.splice(hitBatteryIdx, 1);
        detonateBattery([btProj.x, btProj.y, btProj.z], false, true);
        gameState.bulletTime.meter = Math.min(100, gameState.bulletTime.meter + 14);
        pushFeed("D5W BATTERY INTERCEPTED MID-AIR! (+BULLET TIME)", "heal");
      } else if (hitRocketIdx >= 0) {
        // Shot a slow rocket right out of the air!!
        hitAnyEnemy = true;
        const rk = gameState.rockets[hitRocketIdx];
        gameState.rockets.splice(hitRocketIdx, 1);
        detonateRocket([rk.x, rk.y, rk.z], false);
        gameState.bulletTime.meter = Math.min(100, gameState.bulletTime.meter + 15);
        pushFeed("ROCKET INTERCEPTED MID-AIR! (+BULLET TIME)", "heal");
      } else if (hitD5wInfo) {
        hitAnyEnemy = true;
        const killed = damageD5W(w.damage, hitD5wInfo.crit, hitD5wInfo.point);
        if (killed) killedAny = true;
      } else if (hitBossInfo) {
        hitAnyEnemy = true;
        const killed = damageBoss(w.damage, hitBossInfo.crit, hitBossInfo.point);
        if (killed) killedAny = true;
      } else if (hitEnemy) {
        hitAnyEnemy = true;
        const killed = damageEnemy(hitEnemy, w.damage, dx, dz, w.knockback, hitEnemyPt);
        if (killed) killedAny = true;
      } else if (worldHit) {
        // Cubicle partition / wall / prop blocked the bullet -> leave persistent bullet hole!
        spawnBulletHole(worldHit.point, worldHit.normal);
        const isMetal = worldHit.collider.metal;
        spawnParticles(worldHit.point, isMetal ? 6 : 4, isMetal ? [1.0, 0.82, 0.35] : [0.85, 0.80, 0.72], 2.5, isMetal ? 1.0 : 0.3);
        if (k === 0) audio.playImpact(isMetal);
      }
    }

    // Dynamic muzzle flash light + brass shell casing + crisp recoil kick
    gameState.muzzleLight = { x: muzzle[0], y: muzzle[1], z: muzzle[2], intensity: w.id === "shotgun" ? 2.4 : 1.5 };
    gameState.camShake = Math.min(0.14, gameState.camShake + (w.id === "shotgun" ? 0.09 : 0.025));
    p.pitch = Math.min(0.85, p.pitch + w.recoilPitch * (p.crouchBlend > 0.5 ? 0.65 : 1.0));

    // Eject rotating brass casing
    gameState.casings.push({
      x: muzzle[0], y: muzzle[1], z: muzzle[2],
      vx: cam.right[0] * (1.2 + Math.random() * 0.8) + (Math.random() - 0.5) * 0.4,
      vy: 1.5 + Math.random() * 0.7,
      vz: cam.right[2] * (1.2 + Math.random() * 0.8) + (Math.random() - 0.5) * 0.4,
      rot: Math.random() * 6,
      life: 1.4,
    });

    audio.playWeaponShot(w.id, false);
    if (hitAnyEnemy) {
      gameState.hitmarkerTimer = 0.14;
      audio.playHitEnemy(killedAny);
    }

    // Auto-reload when mag hits 0
    if (p.ammo[p.weaponIdx] === 0) startReload();
    syncHud();
  }

  function hitRayEnemy(origin, dir, en, maxT) {
    const halfW = 0.32;
    const h = 1.72 - en.crouch * 0.66;
    const box = {
      x0: en.x - halfW, x1: en.x + halfW,
      y0: en.y, y1: en.y + h,
      z0: en.z - halfW, z1: en.z + halfW,
    };
    const invX = Math.abs(dir[0]) > 1e-7 ? 1 / dir[0] : 1e9;
    const invY = Math.abs(dir[1]) > 1e-7 ? 1 / dir[1] : 1e9;
    const invZ = Math.abs(dir[2]) > 1e-7 ? 1 / dir[2] : 1e9;

    const tmin = Math.max(
      Math.min((box.x0 - origin[0]) * invX, (box.x1 - origin[0]) * invX),
      Math.min((box.y0 - origin[1]) * invY, (box.y1 - origin[1]) * invY),
      Math.min((box.z0 - origin[2]) * invZ, (box.z1 - origin[2]) * invZ)
    );
    const tmax = Math.min(
      Math.max((box.x0 - origin[0]) * invX, (box.x1 - origin[0]) * invX),
      Math.max((box.y0 - origin[1]) * invY, (box.y1 - origin[1]) * invY),
      Math.max((box.z0 - origin[2]) * invZ, (box.z1 - origin[2]) * invZ)
    );
    if (tmax >= Math.max(tmin, 0.05) && tmin > 0.05 && tmin < maxT) {
      return {
        t: tmin,
        point: [origin[0] + dir[0] * tmin, origin[1] + dir[1] * tmin, origin[2] + dir[2] * tmin],
      };
    }
    return null;
  }

  function damageEnemy(en, dmg, dirX, dirZ, knockback, hitPt) {
    if (!en.alive) return false;
    en.hp -= dmg;
    en.hitFlash = 0.16;
    en.staggerTimer = 0.28;
    en.vx += dirX * knockback;
    en.vz += dirZ * knockback;
    if (en.state === "patrol") en.state = "cover";

    spawnParticles(hitPt, 7, [0.85, 0.09, 0.12], 2.2, 0.4);

    // Bullet Time refills faster on hits & eliminations!
    gameState.bulletTime.meter = Math.min(100, gameState.bulletTime.meter + 5.5);

    if (en.hp <= 0) {
      en.alive = false;
      en.hp = 0;
      gameState.kills++;
      gameState.bulletTime.meter = Math.min(100, gameState.bulletTime.meter + 22);
      pushFeed(`HOSTILE ELIMINATED (+BULLET TIME) [${gameState.kills}/${gameState.enemies.length}]`, "kill");
      checkVictory();
      return true;
    }
    return false;
  }

  function damagePlayer() {
    const p = gameState.player;
    if (p.invulnTimer > 0 || gameState.status !== "playing") return;
    p.hp = Math.max(0, p.hp - 1);
    p.invulnTimer = 0.58;
    p.timeSinceHit = 0;
    p.regenAccum = 0;
    gameState.damageFlash = 0.95;
    gameState.camShake = 0.14;
    audio.playPlayerDamage();
    syncHud();

    if (p.hp <= 0) {
      gameState.status = "dead";
      audio.setBulletTime(false);
      viewportEl.classList.remove("bullet-time");
      if (document.exitPointerLock) { try { document.exitPointerLock(); } catch (_) {} }
      overlayKickerEl.textContent = "FLATLINE // MAX PAYNE DOWN";
      overlayTitleEl.textContent = gameState.stage === 2 ? "OUTFLANKED IN THE SHOWROOM" : "THE END OF THE CORRIDOR";
      if (gameState.stage === 2) {
        const m20Txt = gameState.boss.alive ? `Lynx M20 Pro: ${gameState.boss.hp}/${gameState.boss.maxHp} HP` : "Lynx M20 Pro: DESTROYED";
        const d5wTxt = gameState.d5w.alive ? `Pudu D5W: ${gameState.d5w.hp}/${gameState.d5w.maxHp} HP` : "Pudu D5W: DESTROYED";
        overlayCopyEl.textContent = `The Showroom robot duo caught you in their crossfire. (${m20Txt} · ${d5wTxt})`;
      } else {
        overlayCopyEl.textContent = `You took down ${gameState.kills} of ${gameState.enemies.length} cleaners before falling in the office shadows.`;
      }
      btnPlay.textContent = "RETRY MISSION";
      overlayEl.classList.remove("hidden");
    }
  }

  function checkVictory() {
    // Clearing all 10 Stage-1 cleaners unlocks the Frosted Glass Door to Stage 2 (Showroom Duo Boss)!
    if (gameState.kills >= gameState.enemies.length && !gameState.stage2Unlocked) {
      unlockShowroomDoor(false);
    }
    // Full Victory happens when BOTH Stage 2 Bosses (Lynx M20 Pro + Pudu D5W) are destroyed!
    const bothDead = gameState.boss && gameState.d5w && !gameState.boss.alive && !gameState.d5w.alive;
    const deathsDone = bothDead && Math.min(gameState.boss.deathTimer, gameState.d5w.deathTimer) >= 1.5;
    if (deathsDone && gameState.status === "playing") {
      gameState.status = "victory";
      audio.setBulletTime(false);
      viewportEl.classList.remove("bullet-time");
      bossHudEl.classList.add("hidden");
      if (document.exitPointerLock) { try { document.exitPointerLock(); } catch (_) {} }
      overlayKickerEl.textContent = "STAGE 2 COMPLETE // M20 PRO & PUDU D5W DESTROYED";
      overlayTitleEl.textContent = "SILENCE IN THE SHOWROOM";
      overlayCopyEl.textContent = "Both the Lynx M20 Pro and Pudu D5W collapsed in showers of sparks beneath the wood-slat showroom lights. Their coordinated rocket salvos, dual pistols, and battery barrages fell silent. You survived the night shift.";
      btnPlay.textContent = "REPLAY FROM STAGE 1";
      overlayEl.classList.remove("hidden");
    }
  }

  // --- Stage 2 Boss: LYNX M20 PRO (Wheeled Quadruped + Super Big Slow-Rocket Launcher!) ---
  function hitRayAABB(origin, dir, box, maxT) {
    const invX = Math.abs(dir[0]) > 1e-7 ? 1 / dir[0] : 1e9;
    const invY = Math.abs(dir[1]) > 1e-7 ? 1 / dir[1] : 1e9;
    const invZ = Math.abs(dir[2]) > 1e-7 ? 1 / dir[2] : 1e9;
    const tmin = Math.max(
      Math.min((box.x0 - origin[0]) * invX, (box.x1 - origin[0]) * invX),
      Math.min((box.y0 - origin[1]) * invY, (box.y1 - origin[1]) * invY),
      Math.min((box.z0 - origin[2]) * invZ, (box.z1 - origin[2]) * invZ)
    );
    const tmax = Math.min(
      Math.max((box.x0 - origin[0]) * invX, (box.x1 - origin[0]) * invX),
      Math.max((box.y0 - origin[1]) * invY, (box.y1 - origin[1]) * invY),
      Math.max((box.z0 - origin[2]) * invZ, (box.z1 - origin[2]) * invZ)
    );
    if (tmax >= Math.max(tmin, 0.05) && tmin > 0.05 && tmin < maxT) {
      return { t: tmin, point: [origin[0] + dir[0] * tmin, origin[1] + dir[1] * tmin, origin[2] + dir[2] * tmin] };
    }
    return null;
  }

  function hitRayBoss(origin, dir, boss, maxT) {
    // Check Critical Weakpoint first: Super Big Rocket Launcher Turret on top (y = 1.24 .. 2.02)
    const turretHit = hitRayAABB(origin, dir, {
      x0: boss.x - 0.52, x1: boss.x + 0.52,
      y0: 1.24, y1: 2.04,
      z0: boss.z - 0.85, z1: boss.z + 0.85,
    }, maxT);
    // Check Main Wheeled Quadruped Body (y = 0.05 .. 1.24)
    const bodyHit = hitRayAABB(origin, dir, {
      x0: boss.x - 0.68, x1: boss.x + 0.68,
      y0: 0.05, y1: 1.24,
      z0: boss.z - 0.88, z1: boss.z + 0.88,
    }, maxT);
    if (turretHit && (!bodyHit || turretHit.t <= bodyHit.t)) {
      return { t: turretHit.t, point: turretHit.point, crit: true };
    }
    if (bodyHit) {
      return { t: bodyHit.t, point: bodyHit.point, crit: false };
    }
    return null;
  }

  function hitRayRocket(origin, dir, rk, maxT) {
    const r = 0.34;
    return hitRayAABB(origin, dir, {
      x0: rk.x - r, x1: rk.x + r,
      y0: rk.y - r, y1: rk.y + r,
      z0: rk.z - r, z1: rk.z + r,
    }, maxT);
  }

  function hitRayD5W(origin, dir, d5w, maxT) {
    // Check Critical Weakpoint first: Top Battery Bay + Dual Pistol Rig (y = 1.04 .. 1.72)
    const topHit = hitRayAABB(origin, dir, {
      x0: d5w.x - 0.56, x1: d5w.x + 0.56,
      y0: 1.04, y1: 1.72,
      z0: d5w.z - 0.68, z1: d5w.z + 0.68,
    }, maxT);
    // Check Main Silver Wheeled Quadruped Body (y = 0.05 .. 1.04)
    const bodyHit = hitRayAABB(origin, dir, {
      x0: d5w.x - 0.62, x1: d5w.x + 0.62,
      y0: 0.05, y1: 1.04,
      z0: d5w.z - 0.78, z1: d5w.z + 0.78,
    }, maxT);
    if (topHit && (!bodyHit || topHit.t <= bodyHit.t)) {
      return { t: topHit.t, point: topHit.point, crit: true };
    }
    if (bodyHit) {
      return { t: bodyHit.t, point: bodyHit.point, crit: false };
    }
    return null;
  }

  function hitRayBattery(origin, dir, bt, maxT) {
    const r = 0.30;
    return hitRayAABB(origin, dir, {
      x0: bt.x - r, x1: bt.x + r,
      y0: bt.y - r, y1: bt.y + r,
      z0: bt.z - r, z1: bt.z + r,
    }, maxT);
  }

  function engageShowroomDuo() {
    if (gameState.boss && !gameState.boss.active) gameState.boss.active = true;
    if (gameState.d5w && !gameState.d5w.active) gameState.d5w.active = true;
    if (gameState.stage !== 2) {
      gameState.stage = 2;
      bossHudEl.classList.remove("hidden");
      pushFeed("DUO ENGAGED: LYNX M20 PRO + PUDU D5W // WATCH FOR CROSSFIRE!", "kill");
    }
  }

  function damageBoss(dmg, isCrit, hitPt) {
    const boss = gameState.boss;
    if (!boss || !boss.alive) return false;
    engageShowroomDuo();
    const finalDmg = Math.round(dmg * (isCrit ? 1.6 : 1.0));
    boss.hp = Math.max(0, boss.hp - finalDmg);
    boss.hitFlash = 0.14;
    gameState.bulletTime.meter = Math.min(100, gameState.bulletTime.meter + (isCrit ? 5.5 : 3.2));

    spawnParticles(hitPt, isCrit ? 10 : 6, isCrit ? [1.0, 0.82, 0.20] : [0.85, 0.92, 1.0], 3.2, 1.0);
    audio.playBossMetalHit();

    if (boss.hp <= 0) {
      boss.alive = false;
      boss.deathTimer = 0;
      boss.deathExplosions = 0;
      boss.chargeTimer = 0;
      gameState.rockets.length = 0;
      detonateRocket([boss.x, 1.35, boss.z], false);
      if (gameState.d5w && gameState.d5w.alive) {
        gameState.bulletTime.meter = Math.min(100, gameState.bulletTime.meter + 55);
        pushFeed("LYNX M20 PRO DESTROYED — PUDU D5W ENTERING OVERDRIVE!", "kill");
      } else {
        gameState.bulletTime.meter = 100;
        pushFeed("LYNX M20 PRO CRITICAL FAILURE — SHOWROOM CLEARED!", "kill");
      }
      return true;
    }
    return false;
  }

  function damageD5W(dmg, isCrit, hitPt) {
    const d5w = gameState.d5w;
    if (!d5w || !d5w.alive) return false;
    engageShowroomDuo();
    const finalDmg = Math.round(dmg * (isCrit ? 1.5 : 1.0));
    d5w.hp = Math.max(0, d5w.hp - finalDmg);
    d5w.hitFlash = 0.14;
    gameState.bulletTime.meter = Math.min(100, gameState.bulletTime.meter + (isCrit ? 5.5 : 3.2));

    spawnParticles(hitPt, isCrit ? 10 : 6, isCrit ? [0.25, 0.95, 1.0] : [0.82, 0.88, 0.96], 3.2, 1.0);
    audio.playBossMetalHit();

    if (d5w.hp <= 0) {
      d5w.alive = false;
      d5w.deathTimer = 0;
      d5w.deathExplosions = 0;
      d5w.pistolAlertTimer = 0;
      d5w.pistolBurstLeft = 0;
      d5w.batteryChargeTimer = 0;
      detonateBattery([d5w.x, 1.15, d5w.z], false, false);
      if (gameState.boss && gameState.boss.alive) {
        gameState.bulletTime.meter = Math.min(100, gameState.bulletTime.meter + 55);
        pushFeed("PUDU D5W DESTROYED — LYNX M20 PRO ENTERING OVERDRIVE!", "kill");
      } else {
        gameState.bulletTime.meter = 100;
        pushFeed("PUDU D5W CRITICAL FAILURE — SHOWROOM CLEARED!", "kill");
      }
      return true;
    }
    return false;
  }

  function detonateRocket(pt, checkPlayerDamage = true) {
    audio.playRocketExplosion();
    gameState.camShake = Math.max(gameState.camShake, 0.24);
    gameState.rocketLight = { x: pt[0], y: pt[1] + 0.3, z: pt[2], intensity: 3.4, radius: 13.0, color: [1.0, 0.42, 0.12] };

    // Big fiery fireball + dark smoke burst!
    spawnParticles(pt, 22, [1.0, 0.55, 0.12], 5.2, 1.0);
    spawnParticles(pt, 14, [1.0, 0.92, 0.35], 3.4, 1.0);
    spawnParticles(pt, 12, [0.22, 0.22, 0.25], 2.6, 0.1);

    // Scorch blast decal on floor beneath explosion
    const blastMat = makeModelMatrix(pt[0], 0.012, pt[2], 1.15, 0.01, 1.15, Math.random() * 6.28);
    gameState.decals.push({ mat: blastMat, tex: "bulletHole", color: [0.35, 0.28, 0.24], alpha: 0.88 });
    if (gameState.decals.length > MAX_DECALS) gameState.decals.shift();

    if (checkPlayerDamage) {
      const p = gameState.player;
      const dist = Math.hypot(p.x - pt[0], (p.y + 0.9) - pt[1], p.z - pt[2]);
      // Direct or splash hit within 2.45m (pillars/cover block splash!)
      if (dist < 2.45) {
        const blocked = dist > 0.75 && !hasLineOfSight(pt, [p.x, p.y + 0.9, p.z]);
        if (!blocked) {
          damagePlayer();
          if (dist < 1.15) {
            pushFeed("DIRECT ROCKET BLAST!", "kill");
          }
        }
      }
    }
  }

  function detonateBattery(pt, checkPlayerDamage = true, playerIntercepted = false) {
    audio.playBatteryExplosion();
    gameState.camShake = Math.max(gameState.camShake, 0.20);
    gameState.alertLight = { x: pt[0], y: pt[1] + 0.3, z: pt[2], intensity: 3.6, radius: 12.0, color: [0.22, 0.88, 1.0] };

    // High-voltage electric cyan + lithium white/amber burst!
    spawnParticles(pt, 20, [0.22, 0.92, 1.0], 5.0, 1.0);
    spawnParticles(pt, 14, [1.0, 0.88, 0.30], 3.8, 1.0);
    spawnParticles(pt, 8, [0.85, 0.92, 1.0], 2.5, 0.8);

    const blastMat = makeModelMatrix(pt[0], 0.014, pt[2], 1.05, 0.01, 1.05, Math.random() * 6.28);
    gameState.decals.push({ mat: blastMat, tex: "bulletHole", color: [0.24, 0.34, 0.42], alpha: 0.86 });
    if (gameState.decals.length > MAX_DECALS) gameState.decals.shift();

    // Bonus: shooting a flying D5W battery near either boss deals EMP splash damage to them!
    if (playerIntercepted) {
      if (gameState.boss && gameState.boss.alive && Math.hypot(gameState.boss.x - pt[0], gameState.boss.z - pt[2]) < 3.4) {
        damageBoss(38, false, pt);
        pushFeed("BATTERY EMP BLAST HIT M20 PRO!", "heal");
      }
      if (gameState.d5w && gameState.d5w.alive && Math.hypot(gameState.d5w.x - pt[0], gameState.d5w.z - pt[2]) < 3.4) {
        damageD5W(38, false, pt);
        pushFeed("BATTERY EMP BLAST HIT D5W!", "heal");
      }
    }

    if (checkPlayerDamage) {
      const p = gameState.player;
      const dist = Math.hypot(p.x - pt[0], (p.y + 0.9) - pt[1], p.z - pt[2]);
      if (dist < 2.35) {
        const blocked = dist > 0.85 && !hasLineOfSight(pt, [p.x, p.y + 0.9, p.z]);
        if (!blocked) {
          damagePlayer();
          pushFeed("D5W BATTERY EMP BLAST!", "kill");
        }
      }
    }
  }

  function launchBossRocket(boss, targetPt, enraged = false) {
    // Muzzle tip of the SUPER BIG top rocket launcher (y = 1.66, extended forward 1.05m)
    const mx = boss.x + Math.sin(boss.turretYaw) * 1.05;
    const my = 1.66 + Math.sin(boss.turretPitch) * 0.45;
    const mz = boss.z + Math.cos(boss.turretYaw) * 1.05;

    let dx = targetPt[0] - mx;
    let dy = targetPt[1] - my;
    let dz = targetPt[2] - mz;
    const len = Math.hypot(dx, dy, dz) || 1;
    dx /= len; dy /= len; dz /= len;

    // Menacing, dodgable & shootable giant rocket (6.2 m/s normal / 7.0 m/s enraged -> ~2 m/s in Bullet Time!)
    const rocketSpeed = enraged ? 7.0 : 6.2;
    gameState.rockets.push({
      x: mx, y: my, z: mz,
      vx: dx * rocketSpeed,
      vy: dy * rocketSpeed,
      vz: dz * rocketSpeed,
      yaw: Math.atan2(dx, dz),
      pitch: Math.asin(Math.max(-0.8, Math.min(0.8, dy))),
      smokeTimer: 0,
      life: 7.5,
    });
    audio.playRocketLaunch();
    spawnParticles([mx, my, mz], 12, [1.0, 0.72, 0.25], 2.8, 1.0);
    gameState.camShake = Math.max(gameState.camShake, 0.08);
  }

  function launchD5wBattery(d5w, targetPt, enraged = false) {
    // Launch spinning Battery Expansion Bay pack in a high arc over cover toward Max!
    const fx = Math.sin(d5w.aimYaw), fz = Math.cos(d5w.aimYaw);
    const sx = d5w.x + fx * 0.25;
    const sy = 1.32;
    const sz = d5w.z + fz * 0.25;

    const dx = targetPt[0] - sx;
    const dz = targetPt[2] - sz;
    const horizDist = Math.max(1.5, Math.hypot(dx, dz));
    const speed = enraged ? 10.6 : 9.4;
    const flightTime = Math.max(0.35, Math.min(1.85, horizDist / speed));
    const gravity = 9.8;
    // Solve ballistic vertical launch velocity to land near targetPt[1] while arcing over waist-high cover
    const vy = Math.max(3.2, Math.min(6.4, (targetPt[1] - sy + 0.5 * gravity * flightTime * flightTime) / flightTime));

    gameState.batteries.push({
      x: sx, y: sy, z: sz,
      vx: (dx / horizDist) * speed,
      vy,
      vz: (dz / horizDist) * speed,
      rx: 0,
      ry: d5w.aimYaw,
      bounces: 0,
      fuse: 3.5,
      sparkTimer: 0,
    });

    d5w.batteryLoaded = 0.0; // Visually ejected from bay — new pack slides/charges in!
    audio.playBatteryLaunch();
    spawnParticles([sx, sy, sz], 12, [0.28, 0.92, 1.0], 3.0, 1.0);
    gameState.alertLight = { x: sx, y: sy + 0.2, z: sz, intensity: 2.2, radius: 9.0, color: [0.22, 0.90, 1.0] };
    pushFeed("D5W EJECTED LIVE BATTERY — SHOOT IT OR DODGE!", "kill");
  }

  function fireD5wPistolShot(d5w, targetPt, enraged = false) {
    // Alternate left (-1) and right (+1) installed pistols on D5W's upper flanks!
    const side = d5w.pistolSide;
    d5w.pistolSide *= -1;
    const fx = Math.sin(d5w.aimYaw), fz = Math.cos(d5w.aimYaw);
    const rx = Math.cos(d5w.aimYaw), rz = -Math.sin(d5w.aimYaw);
    const ox = d5w.x + rx * (0.45 * side) + fx * 0.62;
    const oy = 1.08;
    const oz = d5w.z + rz * (0.45 * side) + fz * 0.62;

    const dx = targetPt[0] - ox;
    const dy = targetPt[1] - oy;
    const dz = targetPt[2] - oz;
    const len = Math.hypot(dx, dy, dz) || 1;
    const spread = enraged ? 0.028 : 0.036;

    let vx = dx / len + (Math.random() - 0.5) * spread;
    let vy = dy / len + (Math.random() - 0.5) * spread * 0.6;
    let vz = dz / len + (Math.random() - 0.5) * spread;
    const vl = Math.hypot(vx, vy, vz) || 1;
    const speed = enraged ? 26.5 : 24.5; // Crisp & dangerous normally, ~7.5 m/s dodgable in Bullet Time!

    gameState.enemyBullets.push({
      x: ox, y: oy, z: oz,
      px: ox, py: oy, pz: oz,
      vx: (vx / vl) * speed,
      vy: (vy / vl) * speed,
      vz: (vz / vl) * speed,
      life: 2.2,
      color: [1.0, 0.22, 0.34], // Bright crimson-laser twin pistol rounds!
      fromD5w: true,
    });

    d5w.pistolMuzzleFlash = 0.07;
    audio.playD5wPistol();
    spawnParticles([ox, oy, oz], 4, [1.0, 0.55, 0.25], 1.8, 1.0);
    gameState.alertLight = { x: ox, y: oy + 0.1, z: oz, intensity: 1.9, radius: 8.0, color: [1.0, 0.28, 0.22] };
  }

  function updateBossDuo(dt) {
    const boss = gameState.boss;
    const d5w = gameState.d5w;
    const coord = gameState.bossCoord;
    const p = gameState.player;
    if (!boss || !d5w) return;

    // Activate BOTH bosses when Max enters the Stage 2 Showroom (z > 44.3)
    if ((!boss.active || !d5w.active) && (boss.alive || d5w.alive) && p.z > 44.3) {
      engageShowroomDuo();
    }

    // Handle death detonation sequences for whichever boss is down
    if (!boss.alive) {
      boss.deathTimer += dt;
      if (boss.deathExplosions < 3 && boss.deathTimer > boss.deathExplosions * 0.42) {
        boss.deathExplosions++;
        detonateRocket([
          boss.x + (Math.random() - 0.5) * 1.0,
          0.7 + Math.random() * 0.9,
          boss.z + (Math.random() - 0.5) * 1.0,
        ], false);
      }
    }
    if (!d5w.alive) {
      d5w.deathTimer += dt;
      if (d5w.deathExplosions < 3 && d5w.deathTimer > d5w.deathExplosions * 0.42) {
        d5w.deathExplosions++;
        detonateBattery([
          d5w.x + (Math.random() - 0.5) * 0.9,
          0.6 + Math.random() * 0.8,
          d5w.z + (Math.random() - 0.5) * 0.9,
        ], false, false);
      }
    }
    if (!boss.alive && !d5w.alive) {
      if (Math.min(boss.deathTimer, d5w.deathTimer) >= 1.55) checkVictory();
      return;
    }

    if (!boss.active && !d5w.active) return;

    const bothAlive = boss.alive && d5w.alive;
    const m20Enraged = boss.alive && (!d5w.alive || boss.hp < boss.maxHp * 0.5);
    const d5wEnraged = d5w.alive && (!boss.alive || d5w.hp < d5w.maxHp * 0.5);

    // --- COORDINATED TACTICAL SCHEDULER (Moves & attacks as a synchronized duo!) ---
    if (bothAlive) {
      coord.phaseTimer -= dt;
      if (coord.phaseTimer <= 0) {
        const phases = ["PINCER_CROSSFIRE", "FLUSH_AND_PIN", "ARTILLERY_CONVERGE"];
        const nextIdx = (phases.indexOf(coord.phase) + 1) % phases.length;
        coord.phase = phases[nextIdx];
        coord.phaseTimer = 4.6;
        coord.flankSign *= -1;
        coord.comboStep = 0;
        coord.comboTimer = 0.25;
      }

      // Trigger synchronized duo combos so M20 Pro and D5W complement each other!
      coord.comboTimer -= dt;
      if (coord.comboTimer <= 0) {
        if (coord.phase === "FLUSH_AND_PIN") {
          // Step 0: M20 Pro fires rockets to flush Max out of cover -> Step 1: D5W flashes indicator light & pins with dual pistols!
          if (coord.comboStep === 0 && boss.chargeTimer <= 0 && boss.fireCooldown < 0.7) {
            boss.chargeTimer = m20Enraged ? 0.34 : 0.44;
            boss.salvoLeft = m20Enraged ? 3 : 2;
            audio.playRocketLock();
            coord.comboStep = 1;
            coord.comboTimer = 0.62;
          } else if (coord.comboStep === 1 && d5w.pistolAlertTimer <= 0 && d5w.pistolBurstLeft <= 0 && d5w.batteryChargeTimer <= 0) {
            d5w.pistolAlertTimer = d5wEnraged ? 0.46 : 0.58;
            d5w.pistolBurstLeft = d5wEnraged ? 8 : 6;
            audio.playD5wAlert();
            pushFeed("D5W INDICATOR LIGHT — DUAL PISTOLS INCOMING!", "kill");
            coord.comboStep = 2;
            coord.comboTimer = 2.4;
          }
        } else if (coord.phase === "ARTILLERY_CONVERGE") {
          // Step 0: D5W lobs an arcing battery over Max's cover -> Step 1: M20 Pro launches flanking rockets!
          if (coord.comboStep === 0 && d5w.batteryChargeTimer <= 0 && d5w.pistolAlertTimer <= 0 && d5w.pistolBurstLeft <= 0) {
            d5w.batteryChargeTimer = d5wEnraged ? 0.45 : 0.58;
            audio.playRocketLock();
            coord.comboStep = 1;
            coord.comboTimer = 0.55;
          } else if (coord.comboStep === 1 && boss.chargeTimer <= 0) {
            boss.chargeTimer = m20Enraged ? 0.34 : 0.44;
            boss.salvoLeft = m20Enraged ? 3 : 2;
            audio.playRocketLock();
            coord.comboStep = 2;
            coord.comboTimer = 2.5;
          }
        }
      }
    } else {
      coord.phase = "SURVIVOR_OVERDRIVE";
    }

    // Shared player target point (+ slight lead for aggressive coordination)
    const leadX = p.x + p.vx * 0.22;
    const leadZ = p.z + p.vz * 0.22;
    const playerTarget = [p.x, p.y + (p.crouchBlend > 0.5 ? 0.78 : 1.12), p.z];
    const leadTarget = [leadX, playerTarget[1], leadZ];

    // Base direction from player into showroom so pincer flanks stay cleanly inside the arena
    const baseAngle = Math.atan2(0 - p.x, 54.0 - p.z);

    // --- UPDATE BOSS 1: LYNX M20 PRO ---
    if (boss.alive) {
      if (boss.hitFlash > 0) boss.hitFlash -= dt;
      if (m20Enraged && Math.random() < dt * 8) {
        spawnParticles([boss.x + (Math.random() - 0.5) * 0.5, 1.25, boss.z + (Math.random() - 0.5) * 0.5], 1, [0.35, 0.35, 0.38], 1.1, 0.2);
      }

      const toPx = p.x - boss.x;
      const toPz = p.z - boss.z;
      const distToPlayer = Math.hypot(toPx, toPz) || 0.01;
      const targetYaw = Math.atan2(toPx, toPz);
      let diff = targetYaw - boss.turretYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      boss.turretYaw += diff * Math.min(1, dt * (m20Enraged ? 5.6 : 4.2));
      boss.yaw += diff * Math.min(1, dt * (m20Enraged ? 3.5 : 2.6));

      boss.moveTimer -= dt;
      if (boss.moveTimer <= 0) {
        boss.moveTimer = m20Enraged ? 1.1 : 1.55;
        boss.strafeDir = coord.flankSign;
      }

      let mvx, mvz;
      if (bothAlive) {
        // Coordinated pincer anchor on one flank of Max!
        const desiredAngle = baseAngle + coord.flankSign * 0.88;
        const desiredDist = coord.phase === "ARTILLERY_CONVERGE" ? 5.2 : 6.4;
        const gx = Math.max(boss.arena.x0, Math.min(boss.arena.x1, p.x + Math.sin(desiredAngle) * desiredDist));
        const gz = Math.max(boss.arena.z0, Math.min(boss.arena.z1, p.z + Math.cos(desiredAngle) * desiredDist));
        mvx = (gx - boss.x) * 0.9 + (toPz / distToPlayer) * coord.flankSign * 1.4;
        mvz = (gz - boss.z) * 0.9 + (-toPx / distToPlayer) * coord.flankSign * 1.4;
        // Soft repulsion from D5W so they never clump together
        const sepX = boss.x - d5w.x, sepZ = boss.z - d5w.z;
        const sepD = Math.hypot(sepX, sepZ) || 0.01;
        if (sepD < 3.0) {
          mvx += (sepX / sepD) * (3.0 - sepD) * 2.2;
          mvz += (sepZ / sepD) * (3.0 - sepD) * 2.2;
        }
      } else {
        // Solo Overdrive pursuit & circle-strafe!
        const fx = toPx / distToPlayer, fz = toPz / distToPlayer;
        const sx = fz * boss.strafeDir, sz = -fx * boss.strafeDir;
        let advance = distToPlayer < 4.2 ? -0.35 : distToPlayer < 6.5 ? 0.35 : 0.9;
        mvx = fx * advance + sx * 1.0;
        mvz = fz * advance + sz * 1.0;
      }
      const mlen = Math.hypot(mvx, mvz) || 1;
      mvx /= mlen; mvz /= mlen;

      const spd = (m20Enraged ? 5.0 : 3.8) * dt;
      const nextPos = resolveMovement(map, boss.x, boss.z, mvx * spd, mvz * spd, 0.78, 0);
      const a = boss.arena;
      const clampedX = Math.max(a.x0, Math.min(a.x1, nextPos.x));
      const clampedZ = Math.max(a.z0, Math.min(a.z1, nextPos.z));
      const moved = Math.hypot(clampedX - boss.x, clampedZ - boss.z);
      boss.x = clampedX;
      boss.z = clampedZ;
      boss.wheelSpin += moved * 6.5;
      if (moved < spd * 0.25) boss.strafeDir *= -1;

      // Rocket Salvo state machine
      if (boss.chargeTimer > 0) {
        boss.chargeTimer -= dt;
        if (boss.chargeTimer <= 0) {
          // Slight angular spread on multi-rocket salvos to cut off escape lanes!
          const aimPt = boss.salvoLeft === 2 ? leadTarget : playerTarget;
          launchBossRocket(boss, aimPt, m20Enraged);
          boss.salvoLeft--;
          if (boss.salvoLeft > 0) {
            boss.chargeTimer = m20Enraged ? 0.30 : 0.40;
          } else {
            boss.fireCooldown = m20Enraged ? 0.90 : 1.35;
          }
        }
      } else {
        boss.fireCooldown -= dt;
        if (boss.fireCooldown <= 0 && distToPlayer < 26) {
          boss.chargeTimer = m20Enraged ? 0.35 : 0.45;
          boss.salvoLeft = m20Enraged ? 3 : 2;
          audio.playRocketLock();
        }
      }
    }

    // --- UPDATE BOSS 2: PUDU D5W (DUAL PISTOLS + BATTERY LAUNCHER) ---
    if (d5w.alive) {
      if (d5w.hitFlash > 0) d5w.hitFlash -= dt;
      if (d5w.pistolMuzzleFlash > 0) d5w.pistolMuzzleFlash -= dt;
      if (d5w.batteryLoaded < 1.0) d5w.batteryLoaded = Math.min(1.0, d5w.batteryLoaded + dt * 0.65);

      if (d5wEnraged && Math.random() < dt * 8) {
        spawnParticles([d5w.x + (Math.random() - 0.5) * 0.45, 1.1, d5w.z + (Math.random() - 0.5) * 0.45], 1, [0.25, 0.85, 1.0], 1.2, 0.9);
      }

      const toPx = p.x - d5w.x;
      const toPz = p.z - d5w.z;
      const distToPlayer = Math.hypot(toPx, toPz) || 0.01;
      const targetYaw = Math.atan2(toPx, toPz);
      let diff = targetYaw - d5w.aimYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      d5w.aimYaw += diff * Math.min(1, dt * (d5wEnraged ? 7.2 : 5.4));
      d5w.yaw += diff * Math.min(1, dt * (d5wEnraged ? 4.4 : 3.2));

      d5w.moveTimer -= dt;
      if (d5w.moveTimer <= 0) {
        d5w.moveTimer = d5wEnraged ? 1.0 : 1.45;
        d5w.strafeDir = -coord.flankSign;
      }

      let mvx, mvz;
      if (bothAlive) {
        // Coordinated OPPOSITE pincer flank (120° opposite M20 Pro to force true crossfire!)
        const desiredAngle = baseAngle - coord.flankSign * 1.08;
        const desiredDist = coord.phase === "FLUSH_AND_PIN" ? 4.8 : 5.6;
        const gx = Math.max(d5w.arena.x0, Math.min(d5w.arena.x1, p.x + Math.sin(desiredAngle) * desiredDist));
        const gz = Math.max(d5w.arena.z0, Math.min(d5w.arena.z1, p.z + Math.cos(desiredAngle) * desiredDist));
        mvx = (gx - d5w.x) * 1.05 + (-toPz / distToPlayer) * coord.flankSign * 1.5;
        mvz = (gz - d5w.z) * 1.05 + (toPx / distToPlayer) * coord.flankSign * 1.5;
        // Soft repulsion from M20 Pro
        const sepX = d5w.x - boss.x, sepZ = d5w.z - boss.z;
        const sepD = Math.hypot(sepX, sepZ) || 0.01;
        if (sepD < 3.0) {
          mvx += (sepX / sepD) * (3.0 - sepD) * 2.2;
          mvz += (sepZ / sepD) * (3.0 - sepD) * 2.2;
        }
      } else {
        // Solo Overdrive agile flanking!
        const fx = toPx / distToPlayer, fz = toPz / distToPlayer;
        const sx = fz * d5w.strafeDir, sz = -fx * d5w.strafeDir;
        let advance = distToPlayer < 3.8 ? -0.45 : distToPlayer < 6.0 ? 0.30 : 0.95;
        mvx = fx * advance + sx * 1.1;
        mvz = fz * advance + sz * 1.1;
      }
      const mlen = Math.hypot(mvx, mvz) || 1;
      mvx /= mlen; mvz /= mlen;

      // Slightly slow down during active pistol telegraph so player can read the indicator light clearly!
      const paceMult = d5w.pistolAlertTimer > 0 ? 0.55 : 1.0;
      const spd = (d5wEnraged ? 5.4 : 4.2) * paceMult * dt;
      const nextPos = resolveMovement(map, d5w.x, d5w.z, mvx * spd, mvz * spd, 0.72, 0);
      const a = d5w.arena;
      const clampedX = Math.max(a.x0, Math.min(a.x1, nextPos.x));
      const clampedZ = Math.max(a.z0, Math.min(a.z1, nextPos.z));
      const moved = Math.hypot(clampedX - d5w.x, clampedZ - d5w.z);
      d5w.x = clampedX;
      d5w.z = clampedZ;
      d5w.wheelSpin += moved * 7.2;
      if (moved < spd * 0.25) d5w.strafeDir *= -1;

      const hasLOS = hasLineOfSight([d5w.x, 1.12, d5w.z], playerTarget);

      // --- D5W Attack 1 & 2 State Machine ---
      if (d5w.pistolAlertTimer > 0) {
        // Bright flashing red/amber Indicator Light alerting player BEFORE dual pistols fire!
        d5w.pistolAlertTimer -= dt;
        const pulse = Math.sin(gameState.simTime * 36) > 0 ? 2.4 : 1.1;
        gameState.alertLight = {
          x: d5w.x, y: 1.55, z: d5w.z,
          intensity: pulse,
          radius: 9.5,
          color: Math.sin(gameState.simTime * 36) > 0 ? [1.0, 0.14, 0.14] : [1.0, 0.72, 0.12],
        };
        if (d5w.pistolAlertTimer <= 0) {
          d5w.pistolShotTimer = 0;
        }
      } else if (d5w.pistolBurstLeft > 0) {
        // Firing rapid alternating rounds from the 2 installed pistols!
        d5w.pistolShotTimer -= dt;
        if (d5w.pistolShotTimer <= 0) {
          fireD5wPistolShot(d5w, d5w.pistolBurstLeft % 2 === 0 ? leadTarget : playerTarget, d5wEnraged);
          d5w.pistolBurstLeft--;
          d5w.pistolShotTimer = d5wEnraged ? 0.11 : 0.14;
          if (d5w.pistolBurstLeft <= 0) {
            d5w.pistolCooldown = d5wEnraged ? 1.45 : 2.15;
          }
        }
      } else if (d5w.batteryChargeTimer > 0) {
        // Charging dorsal Battery Expansion Bay before shooting it out!
        d5w.batteryChargeTimer -= dt;
        gameState.alertLight = {
          x: d5w.x, y: 1.45, z: d5w.z,
          intensity: 2.0,
          radius: 8.5,
          color: [0.22, 0.90, 1.0],
        };
        if (d5w.batteryChargeTimer <= 0) {
          launchD5wBattery(d5w, leadTarget, d5wEnraged);
          d5w.batteryCooldown = d5wEnraged ? 2.5 : 3.6;
        }
      } else {
        // Ready for next attack — prefer Battery when Max is behind cover, Dual Pistols when LOS is clear!
        d5w.pistolCooldown -= dt;
        d5w.batteryCooldown -= dt;

        if (d5w.batteryCooldown <= 0 && d5w.batteryLoaded >= 0.95 && distToPlayer < 24 && (!hasLOS || Math.random() < 0.48)) {
          d5w.batteryChargeTimer = d5wEnraged ? 0.44 : 0.56;
          audio.playRocketLock();
        } else if (d5w.pistolCooldown <= 0 && hasLOS && distToPlayer < 24) {
          d5w.pistolAlertTimer = d5wEnraged ? 0.46 : 0.58;
          d5w.pistolBurstLeft = d5wEnraged ? 8 : 6;
          audio.playD5wAlert();
          pushFeed("D5W INDICATOR LIGHT — DUAL PISTOLS LOCKING ON!", "kill");
        } else if (d5w.batteryCooldown <= -0.8 && d5w.batteryLoaded >= 0.95 && distToPlayer < 24) {
          d5w.batteryChargeTimer = d5wEnraged ? 0.44 : 0.56;
          audio.playRocketLock();
        }
      }
    }
  }

  function updateBatteries(dt) {
    const p = gameState.player;
    let activeBat = null;

    for (let i = gameState.batteries.length - 1; i >= 0; i--) {
      const bt = gameState.batteries[i];
      bt.vy -= 9.8 * dt;
      const stepX = bt.vx * dt, stepY = bt.vy * dt, stepZ = bt.vz * dt;
      const stepLen = Math.hypot(stepX, stepY, stepZ);

      // Wall / pillar / cover impact check
      if (stepLen > 0.001) {
        const hit = raycastWorld(map, [bt.x, bt.y, bt.z], [stepX / stepLen, stepY / stepLen, stepZ / stepLen], stepLen + 0.16, true);
        if (hit) {
          // If it hits floor/top surface gently on first bounce, let it bounce once with a short fuse!
          if (hit.normal[1] > 0.6 && bt.bounces === 0 && Math.abs(bt.vy) > 1.5) {
            bt.x = hit.point[0];
            bt.y = hit.point[1] + 0.16;
            bt.z = hit.point[2];
            bt.vy = Math.abs(bt.vy) * 0.42;
            bt.vx *= 0.55;
            bt.vz *= 0.55;
            bt.bounces = 1;
            bt.fuse = Math.min(bt.fuse, 0.42);
            audio.playImpact(true);
            spawnParticles(hit.point, 8, [0.25, 0.92, 1.0], 2.5, 1.0);
          } else {
            detonateBattery(hit.point, true, false);
            gameState.batteries.splice(i, 1);
            continue;
          }
        } else {
          bt.x += stepX; bt.y += stepY; bt.z += stepZ;
        }
      }

      if (bt.y <= 0.14) {
        bt.y = 0.14;
        if (bt.bounces === 0) {
          bt.vy = Math.abs(bt.vy) * 0.42;
          bt.vx *= 0.55;
          bt.vz *= 0.55;
          bt.bounces = 1;
          bt.fuse = Math.min(bt.fuse, 0.42);
          audio.playImpact(true);
          spawnParticles([bt.x, 0.14, bt.z], 8, [0.25, 0.92, 1.0], 2.5, 1.0);
        } else {
          detonateBattery([bt.x, 0.18, bt.z], true, false);
          gameState.batteries.splice(i, 1);
          continue;
        }
      }

      bt.rx += dt * 7.5;
      bt.ry += dt * 4.2;
      bt.fuse -= dt;
      bt.sparkTimer -= dt;
      if (bt.sparkTimer <= 0) {
        bt.sparkTimer = 0.04;
        spawnParticles([bt.x, bt.y, bt.z], 1, [0.25, 0.92, 1.0], 1.1, 1.0);
        if (bt.bounces > 0) {
          spawnParticles([bt.x, bt.y, bt.z], 1, [1.0, 0.85, 0.25], 1.4, 1.0);
        }
      }

      // Direct hit on player!
      const pMidY = p.y + (p.dodgeState === "air" ? 0.72 : 1.02 - p.crouchBlend * 0.35);
      if (Math.hypot(bt.x - p.x, bt.y - pMidY, bt.z - p.z) < 0.68) {
        detonateBattery([bt.x, bt.y, bt.z], true, false);
        gameState.batteries.splice(i, 1);
        continue;
      }

      if (bt.fuse <= 0) {
        detonateBattery([bt.x, bt.y, bt.z], true, false);
        gameState.batteries.splice(i, 1);
        continue;
      }
      activeBat = bt;
    }

    // Decay alertLight when neither pistol alert nor battery glow is driving it
    if (activeBat && (!gameState.d5w || gameState.d5w.pistolAlertTimer <= 0)) {
      gameState.alertLight = { x: activeBat.x, y: activeBat.y + 0.15, z: activeBat.z, intensity: 1.5, radius: 7.5, color: [0.22, 0.90, 1.0] };
    } else if (!gameState.d5w || (gameState.d5w.pistolAlertTimer <= 0 && gameState.d5w.batteryChargeTimer <= 0)) {
      gameState.alertLight.intensity *= Math.max(0, 1 - dt * 7);
    }
  }

  function updateRockets(dt) {
    const p = gameState.player;
    let brightestRocket = null;

    for (let i = gameState.rockets.length - 1; i >= 0; i--) {
      const rk = gameState.rockets[i];
      const stepX = rk.vx * dt, stepY = rk.vy * dt, stepZ = rk.vz * dt;
      const stepLen = Math.hypot(stepX, stepY, stepZ);

      // World / Pillar / Cover collision
      if (stepLen > 0.001) {
        const hit = raycastWorld(map, [rk.x, rk.y, rk.z], [stepX / stepLen, stepY / stepLen, stepZ / stepLen], stepLen + 0.18, true);
        if (hit) {
          detonateRocket(hit.point, true);
          gameState.rockets.splice(i, 1);
          continue;
        }
      }

      rk.x += stepX; rk.y += stepY; rk.z += stepZ;
      rk.life -= dt;
      rk.smokeTimer -= dt;
      if (rk.smokeTimer <= 0) {
        rk.smokeTimer = 0.032;
        // Thick rocket smoke + glowing ember plume!
        spawnParticles([rk.x - rk.vx * 0.06, rk.y - rk.vy * 0.06, rk.z - rk.vz * 0.06], 1, [1.0, 0.55, 0.14], 0.55, 1.0);
        spawnParticles([rk.x - rk.vx * 0.08, rk.y - rk.vy * 0.08, rk.z - rk.vz * 0.08], 1, [0.42, 0.42, 0.45], 0.45, 0.12);
      }

      // Direct impact on player!
      const pMidY = p.y + (p.dodgeState === "air" ? 0.72 : 1.05 - p.crouchBlend * 0.35);
      if (Math.hypot(rk.x - p.x, rk.y - pMidY, rk.z - p.z) < 0.65) {
        detonateRocket([rk.x, rk.y, rk.z], true);
        gameState.rockets.splice(i, 1);
        continue;
      }

      if (rk.life <= 0) {
        gameState.rockets.splice(i, 1);
        continue;
      }
      brightestRocket = rk;
    }

    if (brightestRocket) {
      gameState.rocketLight = { x: brightestRocket.x, y: brightestRocket.y, z: brightestRocket.z, intensity: 1.9, radius: 9.5, color: [1.0, 0.42, 0.12] };
    } else {
      gameState.rocketLight.intensity *= Math.max(0, 1 - dt * 6);
    }
  }

  // --- Enemy AI (Patrol -> Take Cover -> Peek & Fire -> Flank) ---
  function hasLineOfSight(from, to) {
    const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.05) return true;
    const hit = raycastWorld(map, from, [dx / dist, dy / dist, dz / dist], dist - 0.1, true);
    return !hit;
  }

  function updateEnemies(dt) {
    const p = gameState.player;
    const playerHeight = p.dodgeState === "air" ? 0.78 : p.dodgeState === "recover" ? 0.45 : 1.48 - p.crouchBlend * 0.62;
    const playerTargetPt = [p.x, p.y + playerHeight, p.z];

    for (const en of gameState.enemies) {
      if (!en.alive) {
        en.deathProg = Math.min(1, en.deathProg + dt * 3.2);
        // Carry knockback momentum briefly on death!
        if (Math.hypot(en.vx, en.vz) > 0.05) {
          const r = resolveMovement(map, en.x, en.z, en.vx * dt, en.vz * dt, 0.30, 0);
          en.x = r.x; en.z = r.z;
          en.vx *= Math.max(0, 1 - dt * 6);
          en.vz *= Math.max(0, 1 - dt * 6);
        }
        continue;
      }

      if (en.hitFlash > 0) en.hitFlash -= dt;
      if (en.staggerTimer > 0) {
        en.staggerTimer -= dt;
        const r = resolveMovement(map, en.x, en.z, en.vx * dt, en.vz * dt, 0.30, 0);
        en.x = r.x; en.z = r.z;
        en.vx *= Math.max(0, 1 - dt * 8);
        en.vz *= Math.max(0, 1 - dt * 8);
        continue;
      }
      en.vx *= Math.max(0, 1 - dt * 8);
      en.vz *= Math.max(0, 1 - dt * 8);

      const toPx = p.x - en.x;
      const toPz = p.z - en.z;
      const distToPlayer = Math.hypot(toPx, toPz);
      const eyePt = [en.x, 1.48 - en.crouch * 0.55, en.z];
      const canSee = distToPlayer < 21 && hasLineOfSight(eyePt, playerTargetPt);

      if (en.state === "patrol") {
        en.crouch += (0 - en.crouch) * Math.min(1, dt * 8);
        const wp = en.patrol[en.patrolIdx];
        const wdx = wp[0] - en.x, wdz = wp[1] - en.z;
        const wdist = Math.hypot(wdx, wdz);
        if (wdist < 0.35) {
          en.patrolIdx = (en.patrolIdx + 1) % en.patrol.length;
        } else {
          const spd = 1.45 * dt;
          const r = resolveMovement(map, en.x, en.z, (wdx / wdist) * spd, (wdz / wdist) * spd, 0.30, 0);
          en.x = r.x; en.z = r.z;
          en.yaw = Math.atan2(wdx, wdz);
          en.walkPhase += dt * 7;
        }
        // Alert if spotting Max or if Max is nearby firing!
        if (canSee || (distToPlayer < 12 && gameState.muzzleLight.intensity > 0.3)) {
          en.state = "cover";
          en.stateTimer = 1.2 + Math.random() * 0.8;
        }
        continue;
      }

      // Always orient toward Max during combat
      const desiredYaw = Math.atan2(toPx, toPz);
      en.yaw = desiredYaw;
      en.stateTimer -= dt;
      en.fireCooldown -= dt;

      if (en.state === "cover") {
        // Move behind assigned cubicle cover and crouch!
        const cdx = en.coverX - en.x, cdz = en.coverZ - en.z;
        const cdist = Math.hypot(cdx, cdz);
        if (cdist > 0.35) {
          const spd = 2.9 * dt;
          const r = resolveMovement(map, en.x, en.z, (cdx / cdist) * spd, (cdz / cdist) * spd, 0.30, 0);
          en.x = r.x; en.z = r.z;
          en.walkPhase += dt * 10;
          en.crouch += (0.2 - en.crouch) * Math.min(1, dt * 8);
        } else {
          // Duck fully behind waist-high cubicle partition!
          en.crouch += (1.0 - en.crouch) * Math.min(1, dt * 9);
        }
        if (en.stateTimer <= 0) {
          // Decide whether to peek & fire or flank sideways!
          if (!canSee && distToPlayer > 7 && Math.random() < 0.42) {
            en.state = "flank";
            en.stateTimer = 2.0 + Math.random() * 1.1;
            en.flankDir = Math.random() < 0.5 ? 1 : -1;
          } else {
            en.state = "peek";
            en.stateTimer = 1.6 + Math.random() * 0.9;
            en.burstLeft = en.weapon === "smg" ? 4 : en.weapon === "shotgun" ? 1 : 2;
          }
        }
      } else if (en.state === "peek") {
        // Stand up out of cover to shoot!
        en.crouch += (0.0 - en.crouch) * Math.min(1, dt * 10);
        if (en.crouch < 0.25 && en.fireCooldown <= 0 && en.burstLeft > 0 && distToPlayer < 24) {
          const standEye = [en.x, 1.48, en.z];
          if (hasLineOfSight(standEye, playerTargetPt)) {
            fireEnemyBullet(en, standEye, playerTargetPt);
            en.burstLeft--;
            en.fireCooldown = en.weapon === "smg" ? 0.22 : en.weapon === "shotgun" ? 0.95 : 0.48;
          }
        }
        if (en.stateTimer <= 0 || en.burstLeft <= 0) {
          en.state = "cover";
          en.stateTimer = 1.3 + Math.random() * 1.1;
        }
      } else if (en.state === "flank") {
        // Flank sideways / forward through cubicle aisles!
        en.crouch += (0.0 - en.crouch) * Math.min(1, dt * 8);
        const dirLen = Math.max(0.01, distToPlayer);
        const fx = toPx / dirLen, fz = toPz / dirLen;
        const sx = fz * en.flankDir, sz = -fx * en.flankDir;
        const mx = fx * 0.55 + sx * 0.85;
        const mz = fz * 0.55 + sz * 0.85;
        const ml = Math.hypot(mx, mz) || 1;
        const spd = 2.55 * dt;
        const r = resolveMovement(map, en.x, en.z, (mx / ml) * spd, (mz / ml) * spd, 0.30, 0);
        en.x = r.x; en.z = r.z;
        en.walkPhase += dt * 9;

        if (canSee && en.fireCooldown <= 0) {
          fireEnemyBullet(en, [en.x, 1.46, en.z], playerTargetPt);
          en.fireCooldown = 0.65;
        }
        if (en.stateTimer <= 0) {
          en.state = "cover";
          en.stateTimer = 1.2;
        }
      }
    }
  }

  function fireEnemyBullet(en, origin, target) {
    const dx = target[0] - origin[0];
    const dy = target[1] - origin[1];
    const dz = target[2] - origin[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const spread = en.weapon === "shotgun" ? 0.085 : 0.048;
    const count = en.weapon === "shotgun" ? 3 : 1;

    audio.playWeaponShot(en.weapon, true);
    for (let i = 0; i < count; i++) {
      let vx = dx / len + (Math.random() - 0.5) * spread;
      let vy = dy / len + (Math.random() - 0.5) * spread * 0.6;
      let vz = dz / len + (Math.random() - 0.5) * spread;
      const vl = Math.hypot(vx, vy, vz) || 1;
      const speed = 23.0; // Fast normally, clearly dodgable (6.9 m/s) in Bullet Time!
      gameState.enemyBullets.push({
        x: origin[0], y: origin[1], z: origin[2],
        px: origin[0], py: origin[1], pz: origin[2],
        vx: (vx / vl) * speed,
        vy: (vy / vl) * speed,
        vz: (vz / vl) * speed,
        life: 2.2,
      });
    }
  }

  function updateEnemyBullets(dt) {
    const p = gameState.player;
    const pTop = p.y + (p.dodgeState === "air" ? 0.95 : p.dodgeState === "recover" ? 0.55 : 1.72 - p.crouchBlend * 0.74);
    const pBot = p.y + (p.dodgeState === "air" ? 0.35 : 0.05);

    for (let i = gameState.enemyBullets.length - 1; i >= 0; i--) {
      const b = gameState.enemyBullets[i];
      b.px = b.x; b.py = b.y; b.pz = b.z;
      const stepX = b.vx * dt, stepY = b.vy * dt, stepZ = b.vz * dt;
      const stepLen = Math.hypot(stepX, stepY, stepZ);

      // World / cubicle cover collision FIRST — crouching behind 1.15m cubicle blocks incoming rounds!
      if (stepLen > 0.001) {
        const hit = raycastWorld(map, [b.x, b.y, b.z], [stepX / stepLen, stepY / stepLen, stepZ / stepLen], stepLen, true);
        if (hit) {
          spawnBulletHole(hit.point, hit.normal);
          spawnParticles(hit.point, 4, [1.0, 0.78, 0.35], 2.0, 0.8);
          audio.playImpact(hit.collider.metal);
          gameState.enemyBullets.splice(i, 1);
          continue;
        }
      }

      b.x += stepX; b.y += stepY; b.z += stepZ;
      b.life -= dt;

      // Player hitbox check
      const horizDist = Math.hypot(b.x - p.x, b.z - p.z);
      if (horizDist < 0.36 && b.y >= pBot && b.y <= pTop) {
        damagePlayer();
        gameState.enemyBullets.splice(i, 1);
        continue;
      }

      if (b.life <= 0) gameState.enemyBullets.splice(i, 1);
    }
  }

  // --- Articulated 3D Character Builders (Max Payne & Noir Enemies) ---
  function buildPlayerMeshes(out) {
    const p = gameState.player;
    const w = WEAPONS[p.weaponIdx];

    // Floor contact drop shadow
    out.push({ x: p.x, y: 0.006, z: p.z, w: 0.62, h: 0.008, d: 0.62, color: [0.02, 0.02, 0.03] });

    if (p.dodgeState === "air" || p.dodgeState === "recover") {
      // Iconic horizontal Max Payne Shootdodge / Prone Recovery pose!
      const bodyY = p.dodgeState === "air" ? p.y + 0.64 : 0.20;
      const dy = p.dodgeYaw;
      // Horizontal dark leather trenchcoat torso + fluttering coat tail!
      out.push({ x: p.x, y: bodyY, z: p.z, w: 0.44, h: 0.24, d: 0.78, ry: dy, color: [0.10, 0.11, 0.14] });
      const tailX = p.x - Math.sin(dy) * 0.44;
      const tailZ = p.z - Math.cos(dy) * 0.44;
      out.push({ x: tailX, y: bodyY + 0.14, z: tailZ, w: 0.46, h: 0.08, d: 0.42, ry: dy, rx: p.dodgeState === "air" ? 0.22 : 0.05, color: [0.08, 0.09, 0.12] });
      // Crimson tie glint
      out.push({ x: p.x, y: bodyY - 0.02, z: p.z, w: 0.10, h: 0.06, d: 0.36, ry: dy, color: [0.68, 0.10, 0.14] });
      // Legs trailing behind dive direction
      const bx = p.x - Math.sin(dy) * 0.56;
      const bz = p.z - Math.cos(dy) * 0.56;
      out.push({ x: bx, y: bodyY + 0.02, z: bz, w: 0.34, h: 0.20, d: 0.52, ry: dy, color: [0.16, 0.17, 0.21] });
      // Head & 360-degree aiming weapon swivel!
      const hx = p.x + Math.sin(dy) * 0.44;
      const hz = p.z + Math.cos(dy) * 0.44;
      out.push({ x: hx, y: bodyY + 0.08, z: hz, w: 0.22, h: 0.24, d: 0.22, ry: p.yaw, color: [0.84, 0.70, 0.60] });
      out.push({ x: hx, y: bodyY + 0.25, z: hz, w: 0.24, h: 0.08, d: 0.24, ry: p.yaw, color: [0.12, 0.09, 0.07] });
      // Aiming arm + active weapon pointing along LIVE 360° player yaw!
      const gx = p.x + Math.sin(p.yaw) * 0.48;
      const gz = p.z + Math.cos(p.yaw) * 0.48;
      const gunLen = w.id === "shotgun" ? 0.58 : w.id === "smg" ? 0.36 : 0.26;
      out.push({ x: gx, y: bodyY + 0.10, z: gz, w: 0.08, h: 0.09, d: gunLen, ry: p.yaw, rx: -p.pitch, color: [0.18, 0.20, 0.24] });
      return;
    }

    // Standing / Crouching / Jumping articulated Max Payne rig
    const c = p.crouchBlend;
    const legH = 0.74 - c * 0.34;
    const torsoH = 0.64 - c * 0.08;
    const stride = p.grounded ? Math.sin(p.walkPhase) * 0.16 : 0.12;
    const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);

    // Left & Right slacks legs
    out.push({ x: p.x - rx * 0.12 + fx * stride, y: p.y, z: p.z - rz * 0.12 + fz * stride, w: 0.15, h: legH, d: 0.16, ry: p.yaw, color: [0.14, 0.15, 0.19] });
    out.push({ x: p.x + rx * 0.12 - fx * stride, y: p.y, z: p.z + rz * 0.12 - fz * stride, w: 0.15, h: legH, d: 0.16, ry: p.yaw, color: [0.14, 0.15, 0.19] });

    // Iconic long dark noir leather trenchcoat!
    const coatY = p.y + legH - 0.18;
    out.push({ x: p.x, y: coatY, z: p.z, w: 0.46, h: torsoH + 0.20, d: 0.28, ry: p.yaw, color: [0.09, 0.10, 0.13] });
    // White collar shirt & crimson tie on chest front
    out.push({ x: p.x + fx * 0.13, y: p.y + legH + 0.15, z: p.z + fz * 0.13, w: 0.16, h: 0.42, d: 0.04, ry: p.yaw, color: [0.85, 0.86, 0.88] });
    out.push({ x: p.x + fx * 0.145, y: p.y + legH + 0.20, z: p.z + fz * 0.145, w: 0.05, h: 0.34, d: 0.03, ry: p.yaw, color: [0.72, 0.10, 0.14] });

    // Head & dark noir hair
    const headY = p.y + legH + torsoH;
    out.push({ x: p.x, y: headY, z: p.z, w: 0.23, h: 0.25, d: 0.23, ry: p.yaw, color: [0.84, 0.70, 0.60] });
    out.push({ x: p.x, y: headY + 0.19, z: p.z, w: 0.25, h: 0.09, d: 0.25, ry: p.yaw, color: [0.12, 0.09, 0.07] });

    // Right aiming arm + weapon model
    const armY = p.y + legH + torsoH - 0.16;
    const gunLen = w.id === "shotgun" ? 0.64 : w.id === "smg" ? 0.36 : 0.26;
    const gunCol = w.id === "shotgun" ? [0.24, 0.18, 0.14] : [0.20, 0.22, 0.26];
    out.push({ x: p.x + rx * 0.24 + fx * 0.18, y: armY, z: p.z + rz * 0.24 + fz * 0.18, w: 0.12, h: 0.12, d: 0.36, ry: p.yaw, rx: -p.pitch, color: [0.10, 0.11, 0.14] });
    out.push({ x: p.x + rx * 0.23 + fx * 0.42, y: armY + 0.02 + Math.sin(p.pitch) * 0.2, z: p.z + rz * 0.23 + fz * 0.42, w: 0.07, h: 0.09, d: gunLen, ry: p.yaw, rx: -p.pitch, color: gunCol });
  }

  function buildEnemyMeshes(out) {
    for (const en of gameState.enemies) {
      out.push({ x: en.x, y: 0.006, z: en.z, w: 0.56, h: 0.008, d: 0.56, color: [0.02, 0.02, 0.03] });
      const flash = en.hitFlash > 0 ? 0.65 : 0;
      const suitCol = flash > 0 ? [0.85, 0.18, 0.18] : [0.16, 0.17, 0.20];

      if (!en.alive) {
        // Collapsed horizontal ragdoll on floor with custom face still visible!
        const yOff = 0.08 + (1 - en.deathProg) * 0.6;
        out.push({ x: en.x, y: yOff, z: en.z, w: 0.44, h: 0.22, d: 0.85, ry: en.yaw, rx: (1 - en.deathProg) * 0.8, color: [0.14, 0.14, 0.17] });
        out.push({ x: en.x - Math.sin(en.yaw) * 0.52, y: 0.08, z: en.z - Math.cos(en.yaw) * 0.52, w: 0.30, h: 0.28, d: 0.30, ry: en.yaw, tex: en.face, color: [0.85, 0.85, 0.85] });
        continue;
      }

      const legH = 0.74 - en.crouch * 0.36;
      const torsoH = 0.62 - en.crouch * 0.08;
      const stride = en.state === "patrol" || en.state === "flank" ? Math.sin(en.walkPhase) * 0.14 : 0;
      const rx = Math.cos(en.yaw), rz = -Math.sin(en.yaw);
      const fx = Math.sin(en.yaw), fz = Math.cos(en.yaw);

      // Legs
      out.push({ x: en.x - rx * 0.11 + fx * stride, y: 0, z: en.z - rz * 0.11 + fz * stride, w: 0.14, h: legH, d: 0.15, ry: en.yaw, color: [0.12, 0.13, 0.16] });
      out.push({ x: en.x + rx * 0.11 - fx * stride, y: 0, z: en.z + rz * 0.11 - fz * stride, w: 0.14, h: legH, d: 0.15, ry: en.yaw, color: [0.12, 0.13, 0.16] });
      // Mobster jacket
      out.push({ x: en.x, y: legH, z: en.z, w: 0.44, h: torsoH, d: 0.26, ry: en.yaw, color: suitCol, emissive: flash });
      out.push({ x: en.x + fx * 0.13, y: legH + 0.12, z: en.z + fz * 0.13, w: 0.14, h: 0.36, d: 0.04, ry: en.yaw, color: [0.80, 0.80, 0.78] });
      // Head textured with custom enemy1.png / enemy2.png face (readable even in noir gloom!)
      const headY = legH + torsoH;
      out.push({ x: en.x, y: headY, z: en.z, w: 0.34, h: 0.36, d: 0.28, ry: en.yaw, tex: en.face, color: flash > 0 ? [1.0, 0.55, 0.55] : [1.0, 1.0, 1.0], emissive: 0.26 + flash * 0.5 });
      // Held gun
      out.push({ x: en.x + rx * 0.22 + fx * 0.34, y: legH + torsoH - 0.18, z: en.z + rz * 0.22 + fz * 0.34, w: 0.07, h: 0.08, d: 0.42, ry: en.yaw, color: [0.18, 0.19, 0.22] });
    }
  }

  /**
   * Articulated 3D DEEP Robotics Lynx M20 Pro Wheeled Quadruped Boss + SUPER BIG Top Rocket Launcher!
   */
  function buildBossMeshes(out) {
    const boss = gameState.boss;
    if (!boss) return;

    const bx = boss.x, bz = boss.z;
    const by = boss.alive ? Math.sin(boss.wheelSpin * 0.6) * 0.025 : -0.45;
    const yaw = boss.yaw;
    const tyaw = boss.turretYaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const flash = boss.hitFlash > 0 ? 0.75 : 0;

    // Ground drop shadow under M20 Pro
    out.push({ x: bx, y: 0.008, z: bz, w: 1.55, h: 0.01, d: 1.85, ry: yaw, color: [0.02, 0.02, 0.03] });

    // --- 1. MAIN LYNX M20 PRO WHITE ARMORED BODY + DARK SLATE BATTERY CHASSIS ---
    const bodyBaseY = Math.max(0.18, 0.80 + by);
    out.push({
      x: bx, y: bodyBaseY + 0.12, z: bz, w: 0.66, h: 0.34, d: 1.48, ry: yaw,
      tex: "m20Armor", color: flash > 0 ? [1.0, 0.35, 0.25] : [0.96, 0.97, 1.0], emissive: flash,
    });
    // Dark slate lower belly & twin side battery packs (M20 Pro signature silhouette!)
    out.push({ x: bx, y: bodyBaseY - 0.02, z: bz, w: 0.78, h: 0.22, d: 1.12, ry: yaw, color: [0.22, 0.25, 0.30], emissive: flash * 0.5 });
    // Tapered front sensor head + glowing menacing red optical LIDAR eye!
    const noseX = bx + fx * 0.76, noseZ = bz + fz * 0.76;
    out.push({ x: noseX, y: bodyBaseY + 0.10, z: noseZ, w: 0.42, h: 0.24, d: 0.24, ry: yaw, color: [0.16, 0.18, 0.22] });
    out.push({
      x: bx + fx * 0.89, y: bodyBaseY + 0.16, z: bz + fz * 0.89, w: 0.26, h: 0.10, d: 0.05, ry: yaw,
      color: boss.chargeTimer > 0 ? [1.0, 0.90, 0.20] : [1.0, 0.12, 0.14], emissive: 1.0,
    });

    // --- 2. FOUR ARTICULATED WHEELED QUADRUPED LEGS (M20 Pro.png!) ---
    const legOffsets = [
      [-0.46,  0.54,  0.32], // Front-Left
      [ 0.46,  0.54,  0.32], // Front-Right
      [-0.46, -0.54, -0.32], // Rear-Left
      [ 0.46, -0.54, -0.32], // Rear-Right
    ];
    for (const [lx, lz, kneeTilt] of legOffsets) {
      const hipX = bx + rx * lx + fx * lz;
      const hipZ = bz + rz * lx + fz * lz;
      // White shoulder / hip actuator pod
      out.push({ x: hipX, y: bodyBaseY + 0.04, z: hipZ, w: 0.24, h: 0.24, d: 0.28, ry: yaw, color: [0.92, 0.94, 0.96] });
      // Angled dark-slate upper leg + white outer knee guard
      const kneeX = bx + rx * (lx * 1.18) + fx * (lz * 1.14);
      const kneeZ = bz + rz * (lx * 1.18) + fz * (lz * 1.14);
      out.push({ x: kneeX, y: Math.max(0.24, bodyBaseY - 0.34), z: kneeZ, w: 0.16, h: 0.44, d: 0.18, ry: yaw, rx: kneeTilt, color: [0.28, 0.32, 0.38] });
      out.push({ x: kneeX, y: Math.max(0.32, bodyBaseY - 0.18), z: kneeZ, w: 0.20, h: 0.18, d: 0.22, ry: yaw, color: [0.92, 0.94, 0.96] });
      // Lower leg strut down to hub motor
      const wheelX = bx + rx * (lx * 1.24) + fx * (lz * 1.04);
      const wheelZ = bz + rz * (lx * 1.24) + fz * (lz * 1.04);
      out.push({ x: wheelX, y: 0.16, z: wheelZ, w: 0.14, h: 0.38, d: 0.15, ry: yaw, rx: -kneeTilt * 0.6, color: [0.24, 0.28, 0.34] });
      // Chunky black all-terrain tire + bright white/silver spinning hub!
      out.push({ x: wheelX, y: 0.0, z: wheelZ, w: 0.18, h: 0.38, d: 0.38, ry: yaw, rx: boss.wheelSpin, color: [0.09, 0.10, 0.12] });
      out.push({ x: wheelX, y: 0.09, z: wheelZ, w: 0.21, h: 0.20, d: 0.20, ry: yaw, rx: boss.wheelSpin, color: [0.90, 0.92, 0.95] });
    }

    // --- 3. SUPER BIG ROCKET LAUNCHER MOUNTED ON TOP (360° ROTATING TURRET!) ---
    const tfx = Math.sin(tyaw), tfz = Math.cos(tyaw);
    const trx = Math.cos(tyaw), trz = -Math.sin(tyaw);
    const turretY = bodyBaseY + 0.44;
    // Heavy rotating armored turret ring & cradle
    out.push({ x: bx, y: turretY, z: bz, w: 0.56, h: 0.24, d: 0.58, ry: tyaw, color: [0.20, 0.22, 0.26] });
    // MASSIVE oversized gunmetal rocket launcher main housing & barrel (1.85m long!!)
    const launcherY = turretY + 0.20;
    const launcherCol = flash > 0 ? [1.0, 0.55, 0.20] : [0.22, 0.25, 0.29];
    out.push({ x: bx + tfx * 0.15, y: launcherY, z: bz + tfz * 0.15, w: 0.46, h: 0.46, d: 1.75, ry: tyaw, color: launcherCol, emissive: flash });
    // Industrial warning-yellow hazard collar bands around the giant launcher!
    out.push({ x: bx + tfx * 0.62, y: launcherY - 0.02, z: bz + tfz * 0.62, w: 0.52, h: 0.50, d: 0.22, ry: tyaw, color: [0.96, 0.72, 0.12] });
    out.push({ x: bx - tfx * 0.46, y: launcherY - 0.02, z: bz - tfz * 0.46, w: 0.52, h: 0.50, d: 0.20, ry: tyaw, color: [0.96, 0.72, 0.12] });
    // Side dual heavy missile booster pods flanking the main giant tube!
    out.push({ x: bx + trx * 0.34 + tfx * 0.12, y: launcherY + 0.06, z: bz + trz * 0.34 + tfz * 0.12, w: 0.22, h: 0.28, d: 1.25, ry: tyaw, color: [0.16, 0.18, 0.22] });
    out.push({ x: bx - trx * 0.34 + tfx * 0.12, y: launcherY + 0.06, z: bz - trz * 0.34 + tfz * 0.12, w: 0.22, h: 0.28, d: 1.25, ry: tyaw, color: [0.16, 0.18, 0.22] });
    // Flared massive front muzzle cowling + glowing warhead inside when charging!
    out.push({ x: bx + tfx * 1.04, y: launcherY - 0.03, z: bz + tfz * 1.04, w: 0.54, h: 0.52, d: 0.20, ry: tyaw, color: [0.12, 0.13, 0.16] });
    out.push({
      x: bx + tfx * 1.12, y: launcherY + 0.08, z: bz + tfz * 1.12, w: 0.30, h: 0.30, d: 0.10, ry: tyaw,
      color: boss.chargeTimer > 0 ? [1.0, 0.65, 0.12] : [0.85, 0.14, 0.12],
      emissive: boss.chargeTimer > 0 ? 1.0 : 0.45,
    });
    // Rear exhaust blast cone
    out.push({ x: bx - tfx * 0.78, y: launcherY + 0.04, z: bz - tfz * 0.78, w: 0.40, h: 0.40, d: 0.26, ry: tyaw, color: [0.14, 0.15, 0.18] });
  }

  function buildRocketMeshes(out) {
    for (const rk of gameState.rockets) {
      const fx = Math.sin(rk.yaw), fz = Math.cos(rk.yaw);
      // Giant chunky rocket warhead body
      out.push({ x: rk.x, y: rk.y - 0.10, z: rk.z, w: 0.22, h: 0.22, d: 0.72, ry: rk.yaw, rx: -rk.pitch, color: [0.28, 0.30, 0.34] });
      // Crimson nose cone
      out.push({ x: rk.x + fx * 0.40, y: rk.y - 0.08, z: rk.z + fz * 0.40, w: 0.18, h: 0.18, d: 0.24, ry: rk.yaw, rx: -rk.pitch, color: [0.92, 0.16, 0.14], emissive: 0.4 });
      // Rear cross fins
      out.push({ x: rk.x - fx * 0.30, y: rk.y - 0.16, z: rk.z - fz * 0.30, w: 0.42, h: 0.34, d: 0.12, ry: rk.yaw, color: [0.95, 0.72, 0.14] });
      // Blazing pulsing rocket thruster flame!
      const flameLen = 0.35 + Math.random() * 0.25;
      out.push({ x: rk.x - fx * 0.50, y: rk.y - 0.10, z: rk.z - fz * 0.50, w: 0.20, h: 0.20, d: flameLen, ry: rk.yaw, color: [1.0, 0.76, 0.18], emissive: 1.0 });
    }
  }

  /**
   * Articulated 3D PUDU D5W Wheeled Quadruped (from D5W.png!)
   * Features: Brushed silver-aluminum body, circular dark camera nose, 4 spoked alloy wheels,
   * removable dorsal Battery Expansion Bay, 2 installed side pistols, and a bright Alert Indicator Light!
   */
  function buildD5wMeshes(out) {
    const d5w = gameState.d5w;
    if (!d5w) return;

    const dx = d5w.x, dz = d5w.z;
    const bob = d5w.alive ? Math.sin(d5w.wheelSpin * 0.7) * 0.022 : -0.42;
    const yaw = d5w.yaw;
    const ayaw = d5w.aimYaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const flash = d5w.hitFlash > 0 ? 0.75 : 0;

    // Ground drop shadow under D5W
    out.push({ x: dx, y: 0.008, z: dz, w: 1.42, h: 0.01, d: 1.65, ry: yaw, color: [0.02, 0.02, 0.03] });

    // --- 1. SLEEK SILVER-ALUMINUM CHASSIS (D5W.png!) ---
    const bodyY = Math.max(0.16, 0.72 + bob);
    out.push({
      x: dx, y: bodyY + 0.08, z: dz, w: 0.56, h: 0.28, d: 1.32, ry: yaw,
      tex: "d5wArmor", color: flash > 0 ? [0.45, 0.95, 1.0] : [0.95, 0.97, 1.0], emissive: flash,
    });
    // Dark recessed mechanical underbelly & chassis ribs
    out.push({ x: dx, y: bodyY - 0.02, z: dz, w: 0.48, h: 0.14, d: 1.04, ry: yaw, color: [0.18, 0.21, 0.26] });
    // Signature red E-stop button on top-center like D5W.png
    out.push({ x: dx + fx * 0.22, y: bodyY + 0.36, z: dz + fz * 0.22, w: 0.10, h: 0.05, d: 0.10, ry: yaw, color: [0.92, 0.14, 0.14], emissive: 0.4 });

    // Rounded dark front camera/LiDAR pod framed in brushed silver
    const headX = dx + fx * 0.70, headZ = dz + fz * 0.70;
    out.push({ x: headX, y: bodyY + 0.06, z: headZ, w: 0.38, h: 0.26, d: 0.22, ry: yaw, color: [0.80, 0.84, 0.88] });
    out.push({ x: dx + fx * 0.79, y: bodyY + 0.09, z: dz + fz * 0.79, w: 0.24, h: 0.20, d: 0.08, ry: yaw, color: [0.08, 0.09, 0.12] });
    // Glowing front optical sensor eye (cyan idle -> crimson strobe when pistol alert is active!)
    const alerting = d5w.alive && d5w.pistolAlertTimer > 0;
    const strobeOn = Math.sin(gameState.simTime * 38) > 0;
    const eyeCol = alerting ? (strobeOn ? [1.0, 0.12, 0.14] : [1.0, 0.85, 0.15]) : [0.18, 0.88, 1.0];
    out.push({ x: dx + fx * 0.84, y: bodyY + 0.14, z: dz + fz * 0.84, w: 0.14, h: 0.10, d: 0.04, ry: yaw, color: eyeCol, emissive: 1.0 });

    // --- 2. FOUR ARTICULATED SILVER WHEELED QUADRUPED LEGS (D5W.png!) ---
    const legs = [
      [-0.40,  0.48,  0.34], // Front-Left
      [ 0.40,  0.48,  0.34], // Front-Right
      [-0.40, -0.48, -0.34], // Rear-Left
      [ 0.40, -0.48, -0.34], // Rear-Right
    ];
    for (const [lx, lz, tilt] of legs) {
      const hipX = dx + rx * lx + fx * lz;
      const hipZ = dz + rz * lx + fz * lz;
      // Metallic silver circular hip motor actuator
      out.push({ x: hipX, y: bodyY + 0.04, z: hipZ, w: 0.22, h: 0.22, d: 0.24, ry: yaw, color: [0.82, 0.85, 0.89] });
      out.push({ x: hipX + rx * (lx > 0 ? 0.11 : -0.11), y: bodyY + 0.09, z: hipZ + rz * (lx > 0 ? 0.11 : -0.11), w: 0.04, h: 0.12, d: 0.12, ry: yaw, color: [0.22, 0.25, 0.30] });
      // Sleek silver upper leg arm
      const kneeX = dx + rx * (lx * 1.15) + fx * (lz * 1.15);
      const kneeZ = dz + rz * (lx * 1.15) + fz * (lz * 1.15);
      out.push({ x: kneeX, y: Math.max(0.22, bodyY - 0.30), z: kneeZ, w: 0.13, h: 0.40, d: 0.15, ry: yaw, rx: tilt, color: [0.84, 0.87, 0.91] });
      // Lower leg fork
      const whX = dx + rx * (lx * 1.22) + fx * (lz * 1.02);
      const whZ = dz + rz * (lx * 1.22) + fz * (lz * 1.02);
      out.push({ x: whX, y: 0.14, z: whZ, w: 0.11, h: 0.34, d: 0.13, ry: yaw, rx: -tilt * 0.55, color: [0.76, 0.80, 0.85] });
      // Black rubber tire + bright spoked silver alloy wheel rim
      out.push({ x: whX, y: 0.0, z: whZ, w: 0.15, h: 0.34, d: 0.34, ry: yaw, rx: d5w.wheelSpin, color: [0.09, 0.10, 0.12] });
      out.push({ x: whX, y: 0.08, z: whZ, w: 0.18, h: 0.19, d: 0.19, ry: yaw, rx: d5w.wheelSpin, color: [0.88, 0.91, 0.95] });
    }

    // --- 3. REMOVABLE BATTERY EXPANSION BAY (Dorsal Launcher - bottom-center of D5W.png!) ---
    const batLift = d5w.batteryChargeTimer > 0 ? 0.16 : 0;
    const batScale = 0.25 + 0.75 * d5w.batteryLoaded;
    const batX = dx - fx * 0.22;
    const batZ = dz - fz * 0.22;
    const batY = bodyY + 0.36 + batLift;
    // Launcher cradle rails
    out.push({ x: batX, y: bodyY + 0.35, z: batZ, w: 0.52, h: 0.06, d: 0.62, ry: yaw, color: [0.22, 0.26, 0.32] });
    if (d5w.batteryLoaded > 0.15) {
      const charging = d5w.batteryChargeTimer > 0;
      out.push({
        x: batX, y: batY, z: batZ,
        w: 0.44 * batScale, h: 0.24 * batScale, d: 0.52 * batScale,
        ry: yaw, rx: charging ? -0.25 : 0,
        tex: "d5wBattery",
        color: charging ? [0.65, 0.98, 1.0] : [0.95, 0.97, 1.0],
        emissive: charging ? 0.85 : 0.12,
      });
      // Black top carry handle on Battery Expansion Bay
      out.push({
        x: batX, y: batY + 0.24 * batScale, z: batZ,
        w: 0.26 * batScale, h: 0.05, d: 0.08,
        ry: yaw, color: [0.10, 0.11, 0.14],
      });
    }

    // --- 4. TWO INSTALLED PISTOLS (Left & Right Swiveling Mounts) + ALERT INDICATOR LIGHT ---
    const afx = Math.sin(ayaw), afz = Math.cos(ayaw);
    const arx = Math.cos(ayaw), arz = -Math.sin(ayaw);
    const gunY = bodyY + 0.30;

    // Crossbar weapon yoke connecting the 2 pistols & holding the tall Alert Indicator Light!
    out.push({ x: dx + afx * 0.18, y: gunY, z: dz + afz * 0.18, w: 0.92, h: 0.08, d: 0.14, ry: ayaw, color: [0.18, 0.20, 0.24] });

    for (const side of [-1, 1]) {
      const px = dx + arx * (0.45 * side) + afx * 0.28;
      const pz = dz + arz * (0.45 * side) + afz * 0.28;
      // Pistol mounting bracket & grip receiver
      out.push({ x: px, y: gunY - 0.04, z: pz, w: 0.11, h: 0.16, d: 0.18, ry: ayaw, color: [0.24, 0.26, 0.30] });
      // Sleek pistol slide & extended tactical barrel pointing at Max!
      out.push({ x: px + afx * 0.20, y: gunY + 0.05, z: pz + afz * 0.20, w: 0.09, h: 0.11, d: 0.44, ry: ayaw, color: [0.12, 0.13, 0.16] });
      // Silver top rail accent on each pistol
      out.push({ x: px + afx * 0.20, y: gunY + 0.15, z: pz + afz * 0.20, w: 0.06, h: 0.025, d: 0.36, ry: ayaw, color: [0.80, 0.85, 0.90] });
      // Pistol side micro-LED alert strip
      out.push({
        x: px + afx * 0.36, y: gunY + 0.07, z: pz + afz * 0.36,
        w: 0.11, h: 0.05, d: 0.08, ry: ayaw,
        color: alerting ? (strobeOn ? [1.0, 0.10, 0.12] : [1.0, 0.88, 0.15]) : [0.22, 0.88, 1.0],
        emissive: alerting ? 1.0 : 0.6,
      });
      // Muzzle flash burst when firing!
      if (d5w.pistolMuzzleFlash > 0 && d5w.pistolSide === -side) {
        out.push({
          x: px + afx * 0.46, y: gunY + 0.05, z: pz + afz * 0.46,
          w: 0.18, h: 0.18, d: 0.18, ry: ayaw,
          color: [1.0, 0.72, 0.20], emissive: 1.0,
        });
      }
    }

    // PROMINENT TOP INDICATOR LIGHT BEACON (alerts player clearly before dual pistols fire!)
    const beaconX = dx + afx * 0.18;
    const beaconZ = dz + afz * 0.18;
    const beaconY = gunY + 0.08;
    out.push({ x: beaconX, y: beaconY, z: beaconZ, w: 0.10, h: 0.24, d: 0.10, ry: ayaw, color: [0.15, 0.17, 0.21] });
    const beaconCol = !d5w.alive
      ? [0.20, 0.20, 0.24]
      : alerting
        ? (strobeOn ? [1.0, 0.08, 0.10] : [1.0, 0.88, 0.12])
        : d5w.batteryChargeTimer > 0
          ? [0.20, 0.95, 1.0]
          : [0.22, 0.78, 1.0];
    const beaconSize = alerting ? (strobeOn ? 0.28 : 0.22) : 0.16;
    out.push({
      x: beaconX, y: beaconY + 0.22, z: beaconZ,
      w: beaconSize, h: beaconSize, d: beaconSize,
      ry: gameState.simTime * (alerting ? 12 : 2.5),
      color: beaconCol,
      emissive: d5w.alive ? (alerting || d5w.batteryChargeTimer > 0 ? 1.0 : 0.75) : 0.0,
    });
  }

  function buildBatteryMeshes(out) {
    for (const bt of gameState.batteries) {
      // Spinning white/silver rectangular Battery Expansion Bay pack!
      out.push({
        x: bt.x, y: bt.y - 0.10, z: bt.z,
        w: 0.34, h: 0.20, d: 0.42,
        ry: bt.ry, rx: bt.rx,
        tex: "d5wBattery",
        color: bt.bounces > 0 ? [1.0, 0.85, 0.45] : [0.92, 0.98, 1.0],
        emissive: bt.bounces > 0 ? 0.85 : 0.45,
      });
      // Glowing electric cyan energy core halo around the flying battery so it's unmistakable mid-air!
      out.push({
        x: bt.x, y: bt.y - 0.06, z: bt.z,
        w: 0.38, h: 0.08, d: 0.46,
        ry: bt.ry, rx: bt.rx,
        color: bt.bounces > 0 ? [1.0, 0.45, 0.15] : [0.22, 0.95, 1.0],
        emissive: 1.0,
      });
    }
  }

  // --- HUD Synchronization ---
  function syncHud() {
    const p = gameState.player;
    const bt = gameState.bulletTime;
    const w = WEAPONS[p.weaponIdx];

    const regenActive = p.hp > 0 && p.hp < p.maxHp && p.timeSinceHit >= 4.5;
    hpTextEl.textContent = regenActive ? `${p.hp} / ${p.maxHp} (REGEN)` : `${p.hp} / ${p.maxHp}`;
    hpBarEls.forEach((el, idx) => {
      el.classList.toggle("active", idx < p.hp);
      el.classList.toggle("low", idx < p.hp && p.hp <= 2);
    });

    btFillEl.style.width = `${Math.round(bt.meter)}%`;
    btStateEl.textContent = bt.active ? "ACTIVE (0.3X)" : bt.meter < 15 ? "LOW" : "READY";

    weaponNameEl.textContent = p.reloading ? "RELOADING..." : w.name;
    ammoCountEl.textContent = `${p.ammo[p.weaponIdx]} / ${w.magSize}`;
    wtabEls.forEach((el, idx) => el.classList.toggle("active", idx === p.weaponIdx));

    if (p.reloading) {
      reloadWrapEl.classList.remove("hidden");
      const pct = Math.min(100, Math.max(0, (1 - p.reloadTimer / w.reloadTime) * 100));
      reloadFillEl.style.width = `${pct}%`;
    } else {
      reloadWrapEl.classList.add("hidden");
    }

    const aliveCount = gameState.enemies.filter((e) => e.alive).length;
    const bossAliveCount = (gameState.boss && gameState.boss.alive ? 1 : 0) + (gameState.d5w && gameState.d5w.alive ? 1 : 0);
    const duoActive = (gameState.boss && gameState.boss.active) || (gameState.d5w && gameState.d5w.active);

    if (gameState.stage === 2 || duoActive) {
      stageCounterLabelEl.textContent = "STAGE 2 // BOSSES";
      hostilesEl.textContent = bossAliveCount > 0 ? `${bossAliveCount} / 2` : "CLEARED";
    } else if (aliveCount === 0) {
      stageCounterLabelEl.textContent = "STAGE 1 CLEAR";
      hostilesEl.textContent = "ENTER DOOR";
    } else {
      stageCounterLabelEl.textContent = "STAGE 1 // HOSTILES";
      hostilesEl.textContent = `${aliveCount} / ${gameState.enemies.length}`;
    }

    if (duoActive && bossAliveCount > 0) {
      bossHudEl.classList.remove("hidden");

      // Bar 1: Lynx M20 Pro
      const m20 = gameState.boss;
      bossRowM20El.classList.toggle("defeated", !m20.alive);
      bossHpTextEl.textContent = m20.alive ? `${m20.hp} / ${m20.maxHp}` : "DESTROYED";
      bossHpFillEl.style.width = `${Math.max(0, (m20.hp / m20.maxHp) * 100)}%`;
      bossStatusEl.textContent = !m20.alive
        ? "OFFLINE // ROCKET TURRET NEUTRALIZED"
        : m20.chargeTimer > 0
          ? "WARNING: ROCKET LOCK-ON — INCOMING SALVO!"
          : (!gameState.d5w.alive || m20.hp < m20.maxHp * 0.5)
            ? "OVERDRIVE // TRIPLE ROCKET SALVO — USE PILLARS & SHOOTDODGE"
            : "SHOOT TOP ROCKET TURRET FOR 1.6X CRIT OR INTERCEPT ROCKETS MID-AIR";

      // Bar 2: Pudu D5W
      const d5w = gameState.d5w;
      const isAlerting = d5w.alive && d5w.pistolAlertTimer > 0;
      const isBatCharge = d5w.alive && d5w.batteryChargeTimer > 0;
      bossRowD5wEl.classList.toggle("defeated", !d5w.alive);
      bossRowD5wEl.classList.toggle("pistol-alert", isAlerting);
      d5wAlertLampEl.classList.toggle("alerting", isAlerting);
      d5wAlertLampEl.classList.toggle("battery", !isAlerting && isBatCharge);
      d5wHpTextEl.textContent = d5w.alive ? `${d5w.hp} / ${d5w.maxHp}` : "DESTROYED";
      d5wHpFillEl.style.width = `${Math.max(0, (d5w.hp / d5w.maxHp) * 100)}%`;
      d5wStatusEl.textContent = !d5w.alive
        ? "OFFLINE // DUAL PISTOLS & BATTERY BAY NEUTRALIZED"
        : isAlerting
          ? "ALERT INDICATOR FLASHING — DUAL PISTOLS FIRING! SHOOTDODGE OR COVER!"
          : isBatCharge
            ? "BATTERY BAY EJECTING — SHOOT FLYING BATTERY FOR EMP SPLASH!"
            : (!m20.alive || d5w.hp < d5w.maxHp * 0.5)
              ? "OVERDRIVE // RAPID DUAL PISTOLS + ARCING BATTERY BARRAGE"
              : "WATCH INDICATOR LIGHT FOR DUAL PISTOLS — SHOOT TOP BAY FOR 1.5X CRIT";

      // Coordinated Duo Tactic Line
      const phase = gameState.bossCoord.phase;
      duoTacticLineEl.textContent = bossAliveCount === 1
        ? "PARTNER DESTROYED // SURVIVING UNIT IN FULL OVERDRIVE!"
        : phase === "FLUSH_AND_PIN"
          ? "COORDINATED ATTACK // M20 ROCKETS FLUSH + D5W DUAL PISTOLS PIN"
          : phase === "ARTILLERY_CONVERGE"
            ? "COORDINATED ATTACK // D5W BATTERY ARC + M20 FLANKING SALVO"
            : "COORDINATED ATTACK // OPPOSITE-FLANK PINCER CROSSFIRE";
    } else {
      bossHudEl.classList.add("hidden");
    }

    stanceEl.textContent =
      p.dodgeState === "air"
        ? "SHOOTDODGE"
        : p.dodgeState === "recover"
          ? "PRONE"
          : p.crouchBlend > 0.5
            ? "CROUCH COVER"
            : !p.grounded
              ? "AIRBORNE"
              : "STAND";

    const spreadPx = w.reticleGap * (p.crouchBlend > 0.5 ? 0.65 : 1.0) + (p.fireTimer > 0 ? 4 : 0);
    reticleEl.style.setProperty("--gap", `${spreadPx.toFixed(1)}px`);
  }

  // --- Main Simulation Update ---
  function update(rawDt) {
    const p = gameState.player;
    const bt = gameState.bulletTime;

    if (gameState.status !== "playing") return;

    // 1. Bullet Time meter & time dilation (0.30x global time!)
    const inDodgeAir = p.dodgeState === "air";
    if (bt.active) {
      const drainRate = inDodgeAir ? 13 : 17;
      bt.meter = Math.max(0, bt.meter - drainRate * rawDt);
      if (bt.meter <= 0) bt.active = false;
    } else {
      bt.meter = Math.min(100, bt.meter + 6.5 * rawDt);
    }

    const wantSlow = bt.active || inDodgeAir;
    const targetBlend = wantSlow ? 1.0 : 0.0;
    bt.blend += (targetBlend - bt.blend) * Math.min(1, rawDt * 12);
    const timeScale = 1.0 - bt.blend * 0.70; // 1.0 -> 0.30x!
    const dt = rawDt * timeScale;
    gameState.simTime += dt;

    audio.setBulletTime(wantSlow);
    viewportEl.classList.toggle("bullet-time", wantSlow);

    // 2. Keyboard fallback turning (if user prefers arrow keys)
    const turnSpd = 2.2 * rawDt;
    if (keys.ArrowLeft) p.yaw -= turnSpd;
    if (keys.ArrowRight) p.yaw += turnSpd;

    // 3. Crouch blend (toggle C OR hold Ctrl)
    const wantCrouch = p.dodgeState === "none" && p.grounded && (p.crouchToggle || keys.ControlLeft || keys.ControlRight);
    p.crouchBlend += ((wantCrouch ? 1 : 0) - p.crouchBlend) * Math.min(1, rawDt * 11);

    // Smoothly interpolate active 3rd-person camera angle preset
    const preset = CAMERA_PRESETS[gameState.camPresetIdx];
    const camLerp = Math.min(1, rawDt * 10);
    gameState.camSide += (preset.side - gameState.camSide) * camLerp;
    gameState.camBack += (preset.back - gameState.camBack) * camLerp;
    gameState.camLift += (preset.lift - gameState.camLift) * camLerp;

    // 4. Player Movement, Passive Health Regeneration, Jump & Shootdodge Physics
    if (p.invulnTimer > 0) p.invulnTimer -= rawDt;
    if (p.hp > 0 && p.hp < p.maxHp) {
      p.timeSinceHit += rawDt;
      if (p.timeSinceHit >= 4.5) {
        p.regenAccum += rawDt;
        if (p.regenAccum >= 4.0) {
          p.regenAccum = 0;
          p.hp = Math.min(p.maxHp, p.hp + 1);
          audio.playHeal();
          pushFeed("HEALTH REGENERATED (+1)", "heal");
        }
      }
    } else {
      p.timeSinceHit = 0;
      p.regenAccum = 0;
    }

    if (p.dodgeState === "air") {
      const r = resolveMovement(map, p.x, p.z, p.vx * dt, p.vz * dt, 0.30, p.y);
      p.x = r.x; p.z = r.z;
      p.vy -= 9.8 * dt; // Cinematic Max Payne slow-mo hang-time arc!
      p.y += p.vy * dt;
      if (p.y <= 0) {
        p.y = 0;
        p.vy = 0;
        p.grounded = true;
        p.dodgeState = "recover";
        p.recoverTimer = 0.46; // Brief ground recovery animation!
        p.vx *= 0.45;
        p.vz *= 0.45;
        // Drop auto bullet-time smoothly after landing unless player holds Shift
        if (!keys.ShiftLeft && !keys.ShiftRight) bt.active = false;
      }
    } else if (p.dodgeState === "recover") {
      // Slide & stand back up
      const r = resolveMovement(map, p.x, p.z, p.vx * dt, p.vz * dt, 0.30, 0);
      p.x = r.x; p.z = r.z;
      p.vx *= Math.max(0, 1 - dt * 7);
      p.vz *= Math.max(0, 1 - dt * 7);
      p.recoverTimer -= rawDt;
      if (p.recoverTimer <= 0) {
        p.dodgeState = "none";
        p.vx = 0; p.vz = 0;
      }
    } else {
      // Standard WASD movement (slightly responsive during Bullet Time for crisp Max Payne feel!)
      let fwd = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
      let strafe = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
      const moveDt = rawDt * (0.45 + 0.55 * timeScale);
      if (fwd !== 0 || strafe !== 0) {
        const len = Math.hypot(fwd, strafe) || 1;
        fwd /= len; strafe /= len;
        const speed = (p.crouchBlend > 0.5 ? 2.45 : 4.2) * moveDt;
        const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
        const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
        const r = resolveMovement(map, p.x, p.z, (fx * fwd + rx * strafe) * speed, (fz * fwd + rz * strafe) * speed, 0.30, p.y);
        p.x = r.x; p.z = r.z;
        p.walkPhase += moveDt * (p.crouchBlend > 0.5 ? 8 : 11.5);
      }

      // Vertical jump gravity
      if (!p.grounded) {
        p.vy -= 14.5 * dt;
        p.y += p.vy * dt;
        if (p.y <= 0) {
          p.y = 0; p.vy = 0; p.grounded = true;
        }
      }
    }

    // 5. Weapon Timers, Reload & Full-Auto SMG firing
    if (p.fireTimer > 0) p.fireTimer -= rawDt * (0.55 + 0.45 * timeScale);
    if (p.reloading) {
      p.reloadTimer -= rawDt;
      if (p.reloadTimer <= 0) {
        p.reloading = false;
        p.ammo[p.weaponIdx] = WEAPONS[p.weaponIdx].magSize;
      }
    }
    if (mouseDownLeft && WEAPONS[p.weaponIdx].auto) {
      tryFireWeapon();
    }

    // 6. Auto-open Suprema Turnstile Speed Gates, Striped Frosted Showroom Door & Painkiller Pickups
    for (const item of map.interactables) {
      if (item.type === "turnstile") {
        const near = Math.hypot(p.x - item.x, p.z - item.z) < 2.6;
        item.progress += ((near ? 1 : 0) - item.progress) * Math.min(1, rawDt * 8);
        item.leftWing.x = -0.44 - item.progress * 0.56;
        item.rightWing.x = 0.44 + item.progress * 0.56;
        item.leftWing.w = 0.68 * (1 - item.progress * 0.72);
        item.rightWing.w = 0.68 * (1 - item.progress * 0.72);
      } else if (item.type === "showroom_door") {
        const target = item.open ? 1 : 0;
        item.progress += (target - item.progress) * Math.min(1, rawDt * 4.5);
        item.mesh.x = item.progress * 2.55;
      }
    }
    for (const pk of map.pickups) {
      if (!pk.collected && p.hp < p.maxHp && Math.hypot(p.x - pk.x, p.z - pk.z) < 0.95) {
        pk.collected = true;
        p.hp = Math.min(p.maxHp, p.hp + pk.heal);
        audio.playHeal();
        pushFeed(`PAINKILLERS USED (+${pk.heal} HEALTH)`, "heal");
      }
    }

    // 7. Update Enemy AI, Stage 2 Coordinated Boss Duo (M20 Pro + D5W) & Projectiles (in dilated Bullet Time!)
    updateEnemies(dt);
    updateEnemyBullets(dt);
    updateBossDuo(dt);
    updateRockets(dt);
    updateBatteries(dt);

    // 8. Decay FX (Tracers, Particles, Casings, Flash)
    gameState.muzzleLight.intensity *= Math.max(0, 1 - rawDt * 24);
    gameState.camShake *= Math.max(0, 1 - rawDt * 14);
    if (gameState.damageFlash > 0) {
      gameState.damageFlash = Math.max(0, gameState.damageFlash - rawDt * 2.8);
      damageFlashEl.style.opacity = gameState.damageFlash.toFixed(2);
    }
    if (gameState.hitmarkerTimer > 0) {
      gameState.hitmarkerTimer -= rawDt;
      hitmarkerEl.style.opacity = gameState.hitmarkerTimer > 0 ? "1" : "0";
    }

    for (let i = gameState.tracers.length - 1; i >= 0; i--) {
      const tr = gameState.tracers[i];
      tr.life -= dt;
      tr.alpha = Math.max(0, tr.life / tr.maxLife);
      if (tr.life <= 0) gameState.tracers.splice(i, 1);
    }
    for (let i = gameState.particles.length - 1; i >= 0; i--) {
      const pt = gameState.particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
      pt.vy -= 9.5 * dt;
      if (pt.y < 0.02) { pt.y = 0.02; pt.vy *= -0.3; }
      pt.life -= dt;
      pt.alpha = Math.max(0, pt.life / pt.maxLife);
      if (pt.life <= 0) gameState.particles.splice(i, 1);
    }
    for (let i = gameState.casings.length - 1; i >= 0; i--) {
      const cs = gameState.casings[i];
      cs.x += cs.vx * dt; cs.y += cs.vy * dt; cs.z += cs.vz * dt;
      cs.vy -= 11.0 * dt;
      cs.rot += 12 * dt;
      if (cs.y < 0.02) { cs.y = 0.02; cs.vy *= -0.35; cs.vx *= 0.6; cs.vz *= 0.6; }
      cs.life -= dt;
      if (cs.life <= 0) gameState.casings.splice(i, 1);
    }

    // Zone caption update
    for (const z of map.zones) {
      if (p.z >= z.bounds.z0 && p.z <= z.bounds.z1) {
        if (z.id !== gameState.lastZone) {
          gameState.lastZone = z.id;
          zoneLineEl.textContent = z.code;
        }
        break;
      }
    }

    syncHud();
  }

  // --- Main Render Loop ---
  let lastNow = performance.now();
  function frame(now) {
    const rawDt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;

    update(rawDt);

    const cam = computeCamera();
    const dynamicBoxes = [];
    buildPlayerMeshes(dynamicBoxes);
    buildEnemyMeshes(dynamicBoxes);
    buildBossMeshes(dynamicBoxes);
    buildD5wMeshes(dynamicBoxes);
    buildRocketMeshes(dynamicBoxes);
    buildBatteryMeshes(dynamicBoxes);

    // Painkiller glowing boxes
    for (const pk of map.pickups) {
      if (pk.collected) continue;
      const bob = Math.sin(now * 0.005) * 0.05;
      dynamicBoxes.push({ x: pk.x, y: pk.y + bob, z: pk.z, w: 0.24, h: 0.14, d: 0.16, ry: now * 0.002, color: [0.22, 0.92, 0.48], emissive: 0.85 });
    }
    // Brass shell casings
    for (const cs of gameState.casings) {
      dynamicBoxes.push({ x: cs.x, y: cs.y, z: cs.z, w: 0.022, h: 0.016, d: 0.045, ry: cs.rot, rx: cs.rot * 0.7, color: [0.95, 0.78, 0.30], emissive: 0.3 });
    }

    // Build visible enemy projectile tracer beams + M20 Pro lock-on laser + D5W dual-pistol alert sightlines!
    const allTracers = gameState.tracers.slice();
    if (gameState.boss && gameState.boss.alive && gameState.boss.chargeTimer > 0) {
      const b = gameState.boss;
      const p = gameState.player;
      const mx = b.x + Math.sin(b.turretYaw) * 1.05;
      const mz = b.z + Math.cos(b.turretYaw) * 1.05;
      allTracers.push({
        p0: [mx, 1.66, mz],
        p1: [p.x, p.y + 1.05, p.z],
        color: [1.0, 0.14, 0.14],
        thick: 0.018,
        alpha: 0.75,
      });
    }
    if (gameState.d5w && gameState.d5w.alive && gameState.d5w.pistolAlertTimer > 0) {
      // Twin pulsing warning laser sightlines from D5W's 2 installed pistols during indicator light alert!
      const d = gameState.d5w;
      const p = gameState.player;
      const fx = Math.sin(d.aimYaw), fz = Math.cos(d.aimYaw);
      const rx = Math.cos(d.aimYaw), rz = -Math.sin(d.aimYaw);
      const strobe = Math.sin(gameState.simTime * 38) > 0;
      const beamCol = strobe ? [1.0, 0.14, 0.18] : [1.0, 0.85, 0.18];
      for (const side of [-1, 1]) {
        const px = d.x + rx * (0.45 * side) + fx * 0.62;
        const pz = d.z + rz * (0.45 * side) + fz * 0.62;
        allTracers.push({
          p0: [px, 1.08, pz],
          p1: [p.x, p.y + 1.02, p.z],
          color: beamCol,
          thick: strobe ? 0.020 : 0.012,
          alpha: strobe ? 0.88 : 0.45,
        });
      }
    }
    for (const b of gameState.enemyBullets) {
      const len = Math.hypot(b.vx, b.vy, b.vz) || 1;
      const tail = b.fromD5w ? 0.88 : 0.75;
      allTracers.push({
        p0: [b.x - (b.vx / len) * tail, b.y - (b.vy / len) * tail, b.z - (b.vz / len) * tail],
        p1: [b.x, b.y, b.z],
        color: b.color || [1.0, 0.38, 0.22],
        thick: b.fromD5w ? 0.030 : 0.026,
        alpha: 0.95,
      });
    }

    engine.render(cam, gameState.simTime, {
      daylight: gameState.daylight,
      bulletTimeFactor: gameState.bulletTime.blend,
      muzzleLight: gameState.muzzleLight,
      rocketLight: gameState.rocketLight,
      alertLight: gameState.alertLight,
      dynamicBoxes,
      decals: gameState.decals,
      tracers: allTracers,
      particles: gameState.particles,
    });

    drawMinimap(miniCtx, map, gameState.player, gameState.enemies, gameState.boss, gameState.rockets, gameState.d5w, gameState.batteries);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
