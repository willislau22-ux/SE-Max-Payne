/**
 * STAGE 1 (REFINED FOR STAGE 2 COMBAT): MAX PAYNE 2 OFFICE MAP
 * Preserves the exact spatial flow of IMG_1476.MOV while removing minor clutter
 * for smooth 3rd-person movement, clean sightlines, waist-high bullet-blocking cubicle
 * cover (1.15m), persistent bullet-hole decals, flickering fluorescents, and strategic props.
 */
(function (global) {
  const CEIL_H = 3.2;
  const COVER_H = 1.15; // Waist/chest-high cover: standing (1.72m) shoots over, crouched (0.95m) gets FULL cover!

  const ZONES = [
    { id: "A", code: "STAGE 1 // ZONE A: PANTRY & BREAK AREA", bounds: { z0: -3.2, z1: 9.5 } },
    { id: "B", code: "STAGE 1 // ZONE B: TURNSTILE GATE & ROBOT LAB", bounds: { z0: 9.5, z1: 18.5 } },
    { id: "C", code: "STAGE 1 // ZONE C: FROSTED GLASS & CUBICLE MAZE", bounds: { z0: 18.5, z1: 31.0 } },
    { id: "D", code: "STAGE 1 // ZONE D: ARCHIVE & CORRIDOR END", bounds: { z0: 31.0, z1: 44.0 } },
    { id: "E", code: "STAGE 2 // ROBOT SHOWROOM — M20 PRO + D5W DUO ARENA", bounds: { z0: 44.0, z1: 61.0 } },
  ];

  function buildOfficeMap() {
    const boxes = [];
    const colliders = [];
    const lights = [];
    const robots = [];
    const coverNodes = [];
    const enemySpawns = [];
    const pickups = [];
    const interactables = [];

    function addBox(opts) {
      const {
        x, y, z, w, h, d,
        tex = "wallWhite",
        color = [1, 1, 1],
        uvScale = 1,
        emissive = 0,
        solid = true,
        blocksBullets = solid,
        cover = false,
        metal = false,
        tag = "",
      } = opts;

      const box = { x, y, z, w, h, d, tex, color, uvScale, emissive, cover, tag };
      boxes.push(box);

      if (solid || blocksBullets) {
        const col = {
          x0: x - w / 2,
          x1: x + w / 2,
          y0: y,
          y1: y + h,
          z0: z - d / 2,
          z1: z + d / 2,
          solid,
          blocksBullets,
          cover,
          metal,
          tag,
        };
        colliders.push(col);
        box.collider = col;
      }
      if (cover) coverNodes.push({ x, z, w, d, h, tag });
      return box;
    }

    function addFloor(x0, x1, z0, z1, tex) {
      addBox({
        x: (x0 + x1) / 2, y: -0.1, z: (z0 + z1) / 2,
        w: x1 - x0, h: 0.1, d: z1 - z0,
        tex, uvScale: 1.15, solid: false, blocksBullets: true, tag: "floor",
      });
    }

    function addCeiling(x0, x1, z0, z1) {
      addBox({
        x: (x0 + x1) / 2, y: CEIL_H, z: (z0 + z1) / 2,
        w: x1 - x0, h: 0.12, d: z1 - z0,
        tex: "ceiling", uvScale: 1.4, solid: false, blocksBullets: true, tag: "ceiling",
      });
    }

    function addWall(x0, x1, z0, z1, tex = "wallWhite", h = CEIL_H, y = 0, color = [1, 1, 1], metal = false) {
      return addBox({
        x: (x0 + x1) / 2, y, z: (z0 + z1) / 2,
        w: Math.max(0.10, x1 - x0), h, d: Math.max(0.10, z1 - z0),
        tex, color, uvScale: 1.2, solid: y < 2.2, blocksBullets: true, metal, tag: "wall",
      });
    }

    function addCubiclePartition(x, z, w, d) {
      return addBox({
        x, y: 0, z, w, h: COVER_H, d,
        tex: "cubicle", color: [0.95, 0.93, 0.89],
        solid: true, blocksBullets: true, cover: true, tag: "cubicle",
      });
    }

    function addCleanDesk(x, z, hasGlowMonitor = true) {
      addBox({
        x, y: 0.72, z, w: 1.25, h: 0.05, d: 0.62,
        tex: "solid", color: [0.80, 0.79, 0.76],
        solid: true, blocksBullets: true, cover: false, tag: "desk",
      });
      addBox({
        x: x + 0.40, y: 0, z, w: 0.36, h: 0.72, d: 0.54,
        tex: "solid", color: [0.68, 0.69, 0.68], solid: false, blocksBullets: true,
      });
      if (hasGlowMonitor) {
        addBox({ x: x - 0.12, y: 0.77, z, w: 0.48, h: 0.30, d: 0.05, tex: "solid", color: [0.10, 0.11, 0.14], solid: false, blocksBullets: false });
        addBox({ x: x - 0.12, y: 0.80, z: z + 0.03, w: 0.42, h: 0.24, d: 0.015, tex: "screenGlow", color: [0.75, 0.90, 1.0], emissive: 0.65, solid: false, blocksBullets: false });
      }
    }

    function addCardboardCover(x, z, w = 0.62, h = 0.96, d = 0.56) {
      addBox({
        x, y: 0, z, w, h: h * 0.56, d,
        tex: "cardboard", solid: true, blocksBullets: true, cover: true, tag: "boxes",
      });
      addBox({
        x: x + 0.04, y: h * 0.56, z: z - 0.02, w: w * 0.82, h: h * 0.44, d: d * 0.82,
        tex: "cardboard", solid: false, blocksBullets: true, cover: false, tag: "boxes",
      });
    }

    function addDeliveryRobot(x, z, openFrame = false) {
      robots.push({ x, z, openFrame });
      if (openFrame) {
        addBox({ x, y: 0, z, w: 0.56, h: 1.15, d: 0.58, tex: "solid", color: [0.24, 0.26, 0.30], solid: true, blocksBullets: true, cover: true, metal: true, tag: "robot" });
        addBox({ x, y: 1.15, z, w: 0.44, h: 0.22, d: 0.30, tex: "solid", color: [0.85, 0.87, 0.90], solid: false, blocksBullets: false });
        addBox({ x, y: 1.22, z: z + 0.16, w: 0.26, h: 0.06, d: 0.02, tex: "solid", color: [0.18, 0.88, 1.0], emissive: 0.95, solid: false, blocksBullets: false });
      } else {
        addBox({ x, y: 0, z, w: 0.52, h: 1.05, d: 0.52, tex: "solid", color: [0.90, 0.92, 0.95], solid: true, blocksBullets: true, cover: true, metal: true, tag: "robot" });
        addBox({ x, y: 0.55, z, w: 0.54, h: 0.06, d: 0.50, tex: "solid", color: [0.18, 0.20, 0.24], solid: false, blocksBullets: false });
        addBox({ x, y: 1.05, z, w: 0.38, h: 0.24, d: 0.12, tex: "solid", color: [0.10, 0.12, 0.16], solid: false, blocksBullets: false });
        addBox({ x, y: 1.10, z: z - 0.07, w: 0.30, h: 0.14, d: 0.02, tex: "solid", color: [0.22, 0.88, 1.0], emissive: 0.92, solid: false, blocksBullets: false });
      }
    }

    function addCeilingLight(x, z, color = [0.76, 0.90, 1.0], intensity = 1.15, flicker = false, radius = 10.5) {
      addBox({
        x, y: CEIL_H - 0.07, z, w: 0.22, h: 0.06, d: 1.35,
        tex: "lightFixture", color, emissive: 0.95, solid: false, blocksBullets: false,
      });
      lights.push({ x, y: CEIL_H - 0.22, z, color, intensity, flicker, radius });
    }

    // =========================================================================
    // 1. FLOORS & CEILINGS
    // =========================================================================
    addFloor(-2.4, 5.2, -3.0, 9.5, "floorLight");          // Pantry / Break Area
    addCeiling(-2.4, 5.2, -3.0, 9.5);

    addFloor(-1.25, 1.25, 9.5, 44.0, "floorDark");         // Long Narrow Central Spine Corridor
    addFloor(-6.8, -1.25, 9.5, 44.0, "floorLight");        // Left Bays / Conference / Archive
    addFloor(1.25, 7.6, 9.5, 44.0, "floorLight");          // Right Open Cubicle Workspace
    addFloor(1.25, 7.6, 31.0, 33.4, "floorDark");          // Right Cross-Aisle
    addCeiling(-6.8, 7.6, 9.5, 44.0);

    // Industrial exposed HVAC ceiling ducting
    addBox({ x: -0.82, y: CEIL_H - 0.28, z: 21.0, w: 0.44, h: 0.24, d: 45.0, tex: "solid", color: [0.68, 0.71, 0.74], solid: false, blocksBullets: false });

    // =========================================================================
    // 2. ZONE A — PANTRY / BREAK AREA START (CLEANED UP FOR ACTION)
    // =========================================================================
    addWall(-2.4, 1.4, -3.05, -2.95, "wallWhite");         // Back alcove wall
    addWall(-2.45, -2.35, -3.0, 3.2, "wallWhite");         // Left wall
    addBox({ x: -2.33, y: 0, z: -2.0, w: 0.08, h: 2.3, d: 1.4, tex: "metalGrille", solid: false, blocksBullets: false });
    addBox({ x: -2.33, y: 1.15, z: 1.6, w: 0.05, h: 1.1, d: 1.7, tex: "whiteboard", solid: false, blocksBullets: false });

    // Rain-streaked exterior night windows on left pantry wall
    addWall(-2.45, -2.35, 3.2, 9.5, "wallWhite", 0.90, 0);
    addBox({ x: -2.4, y: 0.90, z: 6.35, w: 0.10, h: 1.90, d: 6.3, tex: "windowNight", emissive: 0.25, solid: true, blocksBullets: true });
    addWall(-2.45, -2.35, 3.2, 9.5, "wallWhite", 0.40, 2.8);

    // Water Dispenser & Blue Water Jugs (iconic prop from 00:00!)
    addBox({ x: -1.85, y: 0, z: -2.35, w: 0.44, h: 0.96, d: 0.44, tex: "solid", color: [0.88, 0.90, 0.92], solid: true, blocksBullets: true, cover: true, metal: true, tag: "water_dispenser" });
    addBox({ x: -1.85, y: 0.96, z: -2.35, w: 0.30, h: 0.44, d: 0.30, tex: "solid", color: [0.22, 0.62, 0.92], emissive: 0.15, solid: false, blocksBullets: false });
    addBox({ x: -1.32, y: 0, z: -2.55, w: 0.30, h: 0.46, d: 0.30, tex: "solid", color: [0.20, 0.56, 0.85], solid: true, blocksBullets: true });
    addBox({ x: -0.95, y: 0, z: -2.50, w: 0.30, h: 0.46, d: 0.30, tex: "solid", color: [0.20, 0.56, 0.85], solid: true, blocksBullets: true });
    // Red fire extinguisher
    addBox({ x: -2.15, y: 0, z: -0.75, w: 0.20, h: 0.56, d: 0.20, tex: "solid", color: [0.84, 0.12, 0.12], solid: true, blocksBullets: true, metal: true });

    // Pantry Right Wall, Sleek Counter (waist-high cover!), Teal Accent Wall & TV
    addWall(1.3, 1.44, -3.0, -0.3, "wallCharcoal");
    addWall(1.3, 5.2, -0.35, -0.22, "wallWhite");
    addBox({ x: 1.68, y: 0, z: 2.25, w: 0.82, h: 0.94, d: 3.9, tex: "solid", color: [0.90, 0.90, 0.88], solid: true, blocksBullets: true, cover: true, tag: "pantry_counter" });
    addBox({ x: 1.68, y: 0.93, z: 1.85, w: 0.48, h: 0.03, d: 0.66, tex: "steel", solid: false, blocksBullets: false });
    addBox({ x: 1.85, y: 1.92, z: 1.7, w: 0.44, h: 0.90, d: 2.5, tex: "cabinetWhite", solid: false, blocksBullets: false });

    // Turquoise Accent Wall + Flatscreen TV + Open Break Nook
    addWall(1.22, 1.38, 5.1, 9.5, "wallTeal");
    addBox({ x: 1.42, y: 1.38, z: 7.2, w: 0.08, h: 0.82, d: 1.45, tex: "solid", color: [0.08, 0.09, 0.12], solid: false, blocksBullets: false });
    addBox({ x: 1.47, y: 1.42, z: 7.2, w: 0.02, h: 0.74, d: 1.36, tex: "screenGlow", color: [0.48, 0.75, 0.85], emissive: 0.38, solid: false, blocksBullets: false });
    addWall(5.12, 5.26, -0.3, 9.5, "wallCharcoal");
    addWall(1.35, 5.2, 9.40, 9.54, "wallWhite");
    // Clean break table as cover inside nook
    addBox({ x: 3.35, y: 0, z: 6.3, w: 1.35, h: 0.76, d: 1.6, tex: "solid", color: [0.88, 0.88, 0.86], solid: true, blocksBullets: true, cover: true, tag: "break_table" });

    // Threshold into Main Corridor (wide clean opening x = -1.25..1.25)
    addWall(-2.45, -1.25, 9.38, 9.60, "wallWhite");

    // =========================================================================
    // 3. OUTER PERIMETER OF MAIN OFFICE HALL (Z = 9.5 .. 44.0)
    // =========================================================================
    addWall(-6.8, -2.4, 9.42, 9.58, "wallWhite");
    addWall(5.2, 7.6, 9.42, 9.58, "wallWhite");

    // Left exterior wall with rainy Hong Kong night windows
    addWall(-6.85, -6.72, 9.5, 44.0, "wallWhite", 0.92, 0);
    addBox({ x: -6.78, y: 0.92, z: 16.5, w: 0.12, h: 1.9, d: 14.0, tex: "windowNight", emissive: 0.25, solid: true, blocksBullets: true });
    addBox({ x: -6.78, y: 0.92, z: 33.5, w: 0.12, h: 1.9, d: 20.0, tex: "windowNight", emissive: 0.22, solid: true, blocksBullets: true });
    addWall(-6.85, -6.72, 9.5, 44.0, "wallWhite", 0.40, 2.8);

    // Right exterior wall + overhead white cabinets + cross-aisle exit door
    addWall(7.55, 7.68, 9.5, 44.0, "wallWhite");
    addBox({ x: 7.34, y: 1.98, z: 27.5, w: 0.40, h: 0.96, d: 31.0, tex: "cabinetWhite", uvScale: 0.6, solid: false, blocksBullets: false });
    addBox({ x: 7.52, y: 0, z: 32.2, w: 0.08, h: 2.25, d: 1.15, tex: "doorDark", solid: false, blocksBullets: false });

    // =========================================================================
    // 3.5 STAGE 1 -> STAGE 2 FROSTED GLASS SHOWROOM DOOR (Z = 44.0, Video 00:05-00:08!)
    // =========================================================================
    // Side walls framing the corridor doorway into the Stage 2 Robot Showroom
    addWall(-6.8, -1.25, 43.92, 44.08, "wallWhite");
    addWall(1.25, 7.6, 43.92, 44.08, "wallWhite");
    // Transom above the frosted door
    addWall(-1.25, 1.25, 43.92, 44.08, "frostedDoorStripes", 0.75, 2.45);
    // Glowing Suprema card reader beside the Showroom glass door (00:06)
    addBox({ x: -1.19, y: 1.26, z: 43.75, w: 0.05, h: 0.18, d: 0.10, tex: "solid", color: [0.10, 0.11, 0.14], solid: false, blocksBullets: false });
    const showroomReaderLed = addBox({ x: -1.16, y: 1.30, z: 43.75, w: 0.02, h: 0.06, d: 0.06, tex: "solid", color: [0.95, 0.18, 0.22], emissive: 0.95, solid: false, blocksBullets: false });
    // Striped Frosted Glass Door (slides open with electronic beep when Stage 2 unlocks!)
    const showroomDoor = addBox({
      x: 0.0, y: 0.0, z: 44.0, w: 2.48, h: 2.45, d: 0.08,
      tex: "frostedDoorStripes", solid: true, blocksBullets: true, tag: "showroom_door",
    });
    interactables.push({
      type: "showroom_door",
      x: 0.0, z: 44.0,
      unlocked: false,
      open: false,
      progress: 0,
      mesh: showroomDoor,
      collider: showroomDoor.collider,
      led: showroomReaderLed,
    });

    // =========================================================================
    // 3.6 STAGE 2: ROBOT SHOWROOM BOSS ARENA (WhatsApp Video 00:09 - 00:20!)
    //     Z = 44.0 .. 60.5, X = -8.4 .. +8.4
    // =========================================================================
    // Pale grey-beige marble porcelain floor + warm wood-slat baffle ceiling!
    addFloor(-8.4, 8.4, 44.0, 60.5, "marbleFloor");
    addBox({
      x: 0.0, y: CEIL_H + 0.15, z: 52.25, w: 16.8, h: 0.14, d: 16.5,
      tex: "woodSlatCeiling", uvScale: 0.85, solid: false, blocksBullets: true, tag: "ceiling",
    });
    // Showroom perimeter walls
    addWall(-8.45, -8.32, 44.0, 60.5, "wallWhite", CEIL_H + 0.2);          // Left showroom wall
    addWall(-8.4, -6.8, 43.92, 44.08, "wallWhite", CEIL_H + 0.2);          // Front-left extension
    addWall(7.6, 8.4, 43.92, 44.08, "wallWhite", CEIL_H + 0.2);            // Front-right extension
    addWall(8.32, 8.45, 44.0, 60.5, "darkGlass", CEIL_H + 0.2);            // Right full-height dark tinted glass lounge wall (00:14, 00:20!)
    addWall(-8.4, 8.4, 60.45, 60.6, "wallWhite", CEIL_H + 0.2);            // Back showroom wall (DDS demo & exit)

    // Front-Left Demo Bar + Hex Backsplash + 3 Glowing POS Kiosk Monitors (00:09-00:11!)
    addBox({ x: -7.1, y: 0, z: 46.2, w: 2.3, h: CEIL_H, d: 0.55, tex: "hexWall", solid: true, blocksBullets: true, tag: "demo_wall" });
    addBox({ x: -7.1, y: 0, z: 46.85, w: 2.2, h: 0.90, d: 0.72, tex: "solid", color: [0.64, 0.63, 0.60], solid: true, blocksBullets: true, cover: true });
    for (const [mx, col] of [[-7.7, [0.35, 0.75, 1.0]], [-7.05, [0.95, 0.82, 0.55]], [-6.35, [0.38, 0.85, 0.95]]]) {
      addBox({ x: mx, y: 0.92, z: 46.78, w: 0.44, h: 0.30, d: 0.06, tex: "screenGlow", color: col, emissive: 0.75, solid: false, blocksBullets: false });
    }
    // White-topped Demo Bar Island (waist-high hard rocket cover!) + Tan-Orange Barstools
    addBox({ x: -4.8, y: 0, z: 47.6, w: 2.2, h: 1.05, d: 0.95, tex: "solid", color: [0.88, 0.87, 0.84], solid: true, blocksBullets: true, cover: true, tag: "demo_bar" });
    for (const sx of [-5.4, -4.75, -4.1]) {
      addBox({ x: sx, y: 0.62, z: 48.32, w: 0.40, h: 0.32, d: 0.38, tex: "solid", color: [0.76, 0.46, 0.28], solid: false, blocksBullets: false });
      addBox({ x: sx, y: 0, z: 48.32, w: 0.08, h: 0.62, d: 0.08, tex: "solid", color: [0.18, 0.19, 0.22], solid: false, blocksBullets: false });
    }

    // Left Wall: Glowing "↑ 888" LED Sign + Gausium Floor-Cleaning Robots + Big Display TV (00:12, 00:16-00:18!)
    addBox({ x: -7.8, y: 2.48, z: 51.6, w: 0.14, h: 0.48, d: 1.15, tex: "ledSign888", emissive: 0.95, solid: false, blocksBullets: false });
    // 2 Parked Industrial Floor-Cleaning Scrubber Robots on left (cover!)
    for (const rz of [50.8, 52.7]) {
      addBox({ x: -6.9, y: 0, z: rz, w: 0.76, h: 1.12, d: 0.88, tex: "solid", color: [0.46, 0.49, 0.54], solid: true, blocksBullets: true, cover: true, metal: true, tag: "scrubber_bot" });
      addBox({ x: -6.5, y: 0.96, z: rz, w: 0.06, h: 0.18, d: 0.32, tex: "screenGlow", color: [0.7, 0.95, 1.0], emissive: 0.6, solid: false, blocksBullets: false });
    }
    // Large dark display screen on left wall
    addBox({ x: -8.28, y: 1.35, z: 56.2, w: 0.08, h: 1.35, d: 2.6, tex: "solid", color: [0.06, 0.07, 0.09], solid: false, blocksBullets: false });
    addBox({ x: -7.9, y: 0, z: 56.2, w: 0.68, h: 0.84, d: 2.8, tex: "cabinetWhite", solid: true, blocksBullets: true, cover: true });

    // Center Arena Rocket-Shield Pillars (plastic-wrapped robot display pedestals from 00:12-00:13!)
    addBox({ x: -3.6, y: 0, z: 53.6, w: 1.05, h: 2.15, d: 1.05, tex: "solid", color: [0.78, 0.81, 0.85], solid: true, blocksBullets: true, cover: true, tag: "showroom_pillar" });
    addBox({ x: 3.8, y: 0, z: 52.8, w: 1.05, h: 2.15, d: 1.05, tex: "solid", color: [0.78, 0.81, 0.85], solid: true, blocksBullets: true, cover: true, tag: "showroom_pillar" });

    // Back Wall: DDS Access Demo Wall + Iconic Pepsi Cooler + Compact Delivery Pods + Exit Door (00:13, 00:15!)
    addBox({ x: -1.1, y: 0, z: 59.85, w: 0.90, h: 1.85, d: 0.78, tex: "pepsiCooler", emissive: 0.18, solid: true, blocksBullets: true, cover: true, metal: true, tag: "pepsi_cooler" });
    addBox({ x: 1.4, y: 1.45, z: 60.38, w: 2.6, h: 1.15, d: 0.08, tex: "whiteboard", color: [0.85, 0.88, 0.92], solid: false, blocksBullets: false });
    for (const px of [1.2, 2.3, 3.4]) {
      addBox({ x: px, y: 0, z: 59.65, w: 0.62, h: 0.96, d: 0.62, tex: "solid", color: [0.22, 0.25, 0.30], solid: true, blocksBullets: true, cover: true, metal: true });
      addBox({ x: px, y: 0.96, z: 59.65, w: 0.56, h: 0.12, d: 0.56, tex: "solid", color: [0.88, 0.90, 0.92], solid: false, blocksBullets: false });
    }
    addBox({ x: 6.4, y: 0, z: 60.38, w: 1.6, h: 2.35, d: 0.08, tex: "frostedDoorStripes", solid: false, blocksBullets: false });

    // Right Showroom Area: Heavy Commercial Scrubber Robot (with orange beacon!) + Cream Lounge Armchairs (00:14, 00:20!)
    addBox({ x: 4.5, y: 0, z: 47.4, w: 0.96, h: 1.05, d: 1.25, tex: "solid", color: [0.40, 0.43, 0.48], solid: true, blocksBullets: true, cover: true, metal: true, tag: "scrubber_beacon" });
    addBox({ x: 4.5, y: 1.05, z: 47.2, w: 0.16, h: 0.16, d: 0.16, tex: "solid", color: [1.0, 0.55, 0.08], emissive: 0.95, solid: false, blocksBullets: false });
    // Cream-white lounge armchairs & coffee table near right tinted glass
    addBox({ x: 6.6, y: 0, z: 49.4, w: 0.90, h: 0.46, d: 0.90, tex: "solid", color: [0.86, 0.85, 0.82], solid: true, blocksBullets: true });
    for (const [ax, az] of [[6.5, 48.1], [6.6, 50.8]]) {
      addBox({ x: ax, y: 0, z: az, w: 0.82, h: 0.78, d: 0.82, tex: "solid", color: [0.88, 0.84, 0.78], solid: true, blocksBullets: true, cover: true });
    }

    // =========================================================================
    // 4. ZONE B — TURNSTILE SPEED GATES & DELIVERY ROBOTS
    // =========================================================================
    // Brushed steel optical security turnstiles (clean wide gap between -0.82 and +0.82 for Shootdodge!)
    addBox({ x: -1.04, y: 0, z: 12.0, w: 0.34, h: 1.04, d: 1.46, tex: "steel", solid: true, blocksBullets: true, cover: true, metal: true, tag: "turnstile" });
    addBox({ x: 1.04, y: 0, z: 12.0, w: 0.34, h: 1.04, d: 1.46, tex: "steel", solid: true, blocksBullets: true, cover: true, metal: true, tag: "turnstile" });
    // Suprema facial biometric terminal on left turnstile
    addBox({ x: -1.0, y: 1.04, z: 11.55, w: 0.06, h: 0.44, d: 0.06, tex: "steel", solid: false, blocksBullets: false });
    addBox({ x: -1.0, y: 1.38, z: 11.55, w: 0.14, h: 0.24, d: 0.08, tex: "solid", color: [0.08, 0.09, 0.12], solid: false, blocksBullets: false });
    addBox({ x: -1.0, y: 1.44, z: 11.50, w: 0.10, h: 0.12, d: 0.02, tex: "solid", color: [0.15, 0.88, 1.0], emissive: 0.95, solid: false, blocksBullets: false });

    const gateL = addBox({ x: -0.44, y: 0.20, z: 12.0, w: 0.68, h: 0.76, d: 0.04, tex: "solid", color: [0.40, 0.84, 0.96], emissive: 0.16, solid: false, blocksBullets: false });
    const gateR = addBox({ x: 0.44, y: 0.20, z: 12.0, w: 0.68, h: 0.76, d: 0.04, tex: "solid", color: [0.40, 0.84, 0.96], emissive: 0.16, solid: false, blocksBullets: false });
    interactables.push({ type: "turnstile", x: 0, z: 12.0, progress: 0, leftWing: gateL, rightWing: gateR });

    // Strategic Props: Delivery Robot parked at corridor edge + Tech Robot in side bay + Strategic Box Stacks
    addDeliveryRobot(1.75, 16.0, false);   // Iconic white delivery robot!
    addDeliveryRobot(-2.35, 14.9, true);   // Open-frame hardware robot in left bay
    addCardboardCover(-2.05, 16.7, 0.68, 1.05, 0.62);
    addCardboardCover(-4.4, 12.4, 0.74, 1.02, 0.68);

    // Front-Left Half-Height Cubicle Cover
    addCubiclePartition(-3.5, 11.2, 3.0, 0.10);
    addCleanDesk(-3.5, 10.65, true);

    // First Right Cubicle Row (clean aisles for flanking!)
    addCubiclePartition(1.30, 14.2, 0.10, 2.5);
    addCubiclePartition(4.2, 14.2, 4.4, 0.10);
    addCleanDesk(2.8, 13.7, true);
    addCleanDesk(5.2, 14.7, false);

    // =========================================================================
    // 5. ZONE C — STRUCTURAL PILLAR, FROSTED-GLASS CONFERENCE & CUBICLE MAZE
    // =========================================================================
    // Big white pillar + clean left flank alcove
    addWall(-2.55, -1.25, 18.0, 19.9, "wallWhite");
    addCubiclePartition(-4.5, 20.6, 2.8, 0.10);
    addCardboardCover(-5.6, 22.8, 0.72, 1.04, 0.68);

    // Signature Frosted-Teal Glass Conference Room Wall with Side Door!
    addWall(-1.35, -1.23, 21.8, 25.0, "frostedGlass");
    // Side doorway into Frosted Conference Room (z = 25.0..26.3) so player or flankers can duck inside!
    addWall(-1.35, -1.23, 26.3, 30.8, "frostedGlass");
    addWall(-6.8, -1.25, 21.8, 21.94, "wallWhite");
    addWall(-6.8, -1.25, 30.68, 30.82, "wallWhite");
    // Conference Table inside (solid waist-high cover!)
    addBox({ x: -4.1, y: 0, z: 26.3, w: 1.5, h: 0.78, d: 4.2, tex: "solid", color: [0.84, 0.84, 0.82], solid: true, blocksBullets: true, cover: true, tag: "conf_table" });

    // Right Open Workspace — 3 Clean Tactical Cubicle Rows (waist-high 1.15m cover!)
    const mazeRows = [19.4, 24.2, 28.8];
    mazeRows.forEach((rz, idx) => {
      // Corridor-side waist-high partition (blocks bullets & takes bullet holes!)
      addCubiclePartition(1.30, rz, 0.10, 2.7);
      // Cross-partition dividing north/south desks (with wide flank gap near x=6.6!)
      addCubiclePartition(3.75, rz, 4.4, 0.10);
      addCleanDesk(2.6, rz - 0.55, idx !== 1);
      addCleanDesk(4.8, rz + 0.55, idx === 1);
    });
    // Strategic box stack in middle right aisle
    addCardboardCover(6.35, 22.0, 0.66, 1.0, 0.62);

    // =========================================================================
    // 6. ZONE D — ARCHIVE SIDE DOOR, BOX CROSS-AISLE & FAR CORRIDOR
    // =========================================================================
    // Strategic cardboard cover along wide right cross-aisle (00:43-00:44)
    addCardboardCover(2.35, 31.4, 0.68, 1.04, 0.60);
    addCardboardCover(4.45, 31.4, 0.68, 1.04, 0.60);

    // Left Archive / Server Room with Frosted/Dark Side Door & Suprema Reader
    addWall(-1.35, -1.23, 30.8, 32.7, "wallWhite");
    addWall(-1.35, -1.23, 34.0, 44.0, "wallWhite");
    addWall(-6.8, -1.25, 36.4, 36.54, "wallWhite");
    // Glowing crimson Suprema wall card reader
    addBox({ x: -1.19, y: 1.28, z: 32.55, w: 0.05, h: 0.18, d: 0.10, tex: "solid", color: [0.10, 0.11, 0.14], solid: false, blocksBullets: false });
    addBox({ x: -1.16, y: 1.32, z: 32.55, w: 0.02, h: 0.06, d: 0.06, tex: "solid", color: [0.95, 0.18, 0.22], emissive: 0.95, solid: false, blocksBullets: false });
    // Archive shelves inside
    addBox({ x: -3.9, y: 0, z: 33.6, w: 0.64, h: 2.35, d: 3.4, tex: "archiveShelf", solid: true, blocksBullets: true, cover: true, tag: "archive" });
    // Far left dark doors along corridor
    for (const dz of [37.4, 40.4]) {
      addBox({ x: -1.20, y: 0, z: dz, w: 0.06, h: 2.25, d: 1.05, tex: "doorDark", solid: false, blocksBullets: false });
    }

    // Far Right Cubicle Blocks (clean combat lanes!)
    for (const rz of [35.4, 39.8]) {
      addCubiclePartition(1.30, rz, 0.10, 2.4);
      addCubiclePartition(3.75, rz, 4.4, 0.10);
      addCleanDesk(2.6, rz - 0.55, true);
      addCleanDesk(4.8, rz + 0.55, true);
    }
    addCardboardCover(2.1, 42.4, 0.72, 1.08, 0.64);

    // =========================================================================
    // 7. HIGH-CONTRAST MAX PAYNE 2 NOIR LIGHTING RIG (WITH FLICKER)
    // =========================================================================
    addCeilingLight(-0.5, -1.4, [1.0, 0.74, 0.44], 1.25, true, 8.5);    // Warm flickering pantry alcove
    addCeilingLight(-0.3, 4.2, [0.95, 0.88, 0.74], 1.15, false, 10.0);  // Pantry counter light
    addCeilingLight(3.2, 6.2, [0.58, 0.92, 0.92], 0.95, false, 9.0);    // Teal break lounge glow
    addCeilingLight(0.0, 12.0, [0.70, 0.90, 1.0], 1.25, false, 10.5);   // Cold turnstile spotlight
    addCeilingLight(-3.2, 15.2, [0.64, 0.84, 1.0], 1.05, true, 10.0);   // Flickering robot bay
    addCeilingLight(3.6, 15.0, [0.82, 0.88, 0.96], 0.85, false, 9.5);
    addCeilingLight(0.0, 19.8, [0.78, 0.88, 1.0], 1.05, false, 11.0);   // Central spine mid
    addCeilingLight(-3.8, 26.2, [0.58, 0.94, 0.92], 1.05, true, 9.5);   // Frosted conference eerie teal
    addCeilingLight(0.0, 27.0, [0.78, 0.90, 0.98], 1.05, true, 10.5);   // Flickering spine fluorescent
    addCeilingLight(3.8, 24.4, [0.85, 0.88, 0.94], 0.85, false, 10.5);  // Cubicle sea overhead
    addCeilingLight(0.0, 33.4, [1.0, 0.78, 0.62], 1.15, false, 10.5);   // Warm cross-aisle intersection
    addCeilingLight(-3.0, 33.4, [0.98, 0.24, 0.22], 1.05, true, 8.0);   // Crimson archive alarm glow!
    addCeilingLight(0.0, 40.5, [0.76, 0.90, 1.0], 1.25, false, 11.5);   // Far glass corridor backlight
    addCeilingLight(3.8, 38.2, [0.82, 0.86, 0.94], 0.82, false, 9.5);

    // Stage 2 Robot Showroom Dramatic Overhead Spotlights (warm wood-baffle + cold steel contrast!)
    addCeilingLight(0.0, 47.5, [1.0, 0.86, 0.68], 1.25, false, 13.0);
    addCeilingLight(-5.2, 48.5, [0.95, 0.82, 0.62], 1.10, false, 11.5);
    addCeilingLight(5.2, 49.0, [0.78, 0.88, 1.0], 1.05, false, 11.5);
    addCeilingLight(0.0, 54.2, [0.92, 0.92, 1.0], 1.35, true, 14.5);    // Flickering arena center spotlight on M20 Pro!
    addCeilingLight(-5.4, 56.0, [1.0, 0.56, 0.42], 1.00, true, 11.0);   // Red-amber LED sign glow
    addCeilingLight(4.8, 57.0, [0.72, 0.88, 1.0], 1.10, false, 12.0);

    // =========================================================================
    // 8. PAINKILLER PICKUPS (+2 HEALTH BARS)
    // =========================================================================
    pickups.push(
      { id: "med1", x: 3.35, y: 0.78, z: 6.3, collected: false, heal: 2 },   // Stage 1: Pantry break table
      { id: "med2", x: -2.4, y: 0.25, z: 33.4, collected: false, heal: 2 },  // Stage 1: Archive room
      { id: "med3", x: -4.8, y: 1.07, z: 47.6, collected: false, heal: 2 },  // Stage 2: Showroom Demo Bar
      { id: "med4", x: -1.1, y: 0.25, z: 58.6, collected: false, heal: 2 }   // Stage 2: By Pepsi Cooler
    );

    // =========================================================================
    // 9. PLAYER SPAWN & 10 TACTICAL STAGE-1 ENEMY SPAWNS (PATROL + COVER + FLANK)
    // =========================================================================
    const playerSpawn = { x: -0.25, y: 0, z: 1.0, yaw: 0.0 };

    enemySpawns.push(
      { id: "e1", x: 0.0, z: 13.8, weapon: "pistol", face: "enemyFace1", patrol: [[0.0, 13.8], [0.0, 16.5]], coverX: -1.04, coverZ: 12.9 },
      { id: "e2", x: -3.6, z: 16.2, weapon: "smg", face: "enemyFace2", patrol: [[-3.6, 16.2], [-3.6, 13.5]], coverX: -2.05, coverZ: 17.5 },
      { id: "e3", x: 3.4, z: 15.8, weapon: "pistol", face: "enemyFace1", patrol: [[2.5, 15.8], [5.8, 15.8]], coverX: 3.4, coverZ: 14.9 },
      { id: "e4", x: -4.2, z: 21.8, weapon: "shotgun", face: "enemyFace2", patrol: [[-4.2, 21.8], [-3.4, 19.0]], coverX: -4.5, coverZ: 21.3 },
      { id: "e5", x: 2.6, z: 21.6, weapon: "smg", face: "enemyFace1", patrol: [[2.4, 21.6], [6.0, 21.6]], coverX: 2.8, coverZ: 20.1 },
      { id: "e6", x: -3.2, z: 26.2, weapon: "pistol", face: "enemyFace2", patrol: [[-2.6, 26.2], [-5.2, 27.6]], coverX: -3.1, coverZ: 26.3 },
      { id: "e7", x: 3.4, z: 26.4, weapon: "shotgun", face: "enemyFace1", patrol: [[2.4, 26.4], [5.8, 26.4]], coverX: 3.4, coverZ: 25.0 },
      { id: "e8", x: 4.5, z: 32.3, weapon: "smg", face: "enemyFace2", patrol: [[1.6, 32.3], [6.4, 32.3]], coverX: 4.45, coverZ: 32.2 },
      { id: "e9", x: -2.2, z: 34.4, weapon: "shotgun", face: "enemyFace1", patrol: [[-2.2, 34.4], [-2.2, 32.4]], coverX: -2.4, coverZ: 34.4 },
      { id: "e10", x: 0.0, z: 41.2, weapon: "smg", face: "enemyFace2", patrol: [[-0.5, 41.2], [2.4, 38.0]], coverX: 2.1, coverZ: 43.1 }
    );

    const bossSpawn = {
      name: "LYNX M20 PRO",
      x: -1.8,
      z: 55.6,
      maxHp: 500,
      arena: { x0: -6.2, x1: 6.2, z0: 46.8, z1: 58.0 },
    };

    const d5wSpawn = {
      name: "PUDU D5W",
      x: 2.0,
      z: 55.2,
      maxHp: 400,
      arena: { x0: -6.4, x1: 6.4, z0: 46.6, z1: 58.2 },
    };

    return {
      bounds: { x0: -8.4, x1: 8.4, z0: -3.0, z1: 60.5, h: CEIL_H },
      corridorBounds: { x0: -6.8, x1: 7.6, z0: -3.0, z1: 44.0 },
      zones: ZONES,
      boxes,
      colliders,
      lights,
      robots,
      coverNodes,
      pickups,
      interactables,
      playerSpawn,
      stage2Spawn: { x: 0.0, y: 0, z: 42.2, yaw: 0.0 },
      enemySpawns,
      bossSpawn,
      d5wSpawn,
    };
  }

  global.OfficeMapData = { ZONES, buildOfficeMap };
})(window);
