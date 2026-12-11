/**
 * Procedural Canvas Texture Generator for Max Payne 2: Office Noir (Stage 1)
 * Generates crisp, tiled, gritty architectural textures directly from IMG_1476.MOV details
 * with zero external image dependencies.
 */
(function (global) {
  function makeTexCanvas(size, drawFn) {
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    drawFn(ctx, size);
    return c;
  }

  function addGrimeNoise(ctx, size, amount = 18, alpha = 0.06) {
    for (let i = 0; i < size * amount; i++) {
      const x = (i * 73 + 19) % size;
      const y = (i * 137 + 41) % size;
      const v = (i * 29) % 255;
      ctx.fillStyle = `rgba(${v},${v},${v},${alpha})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  function buildTextureAtlasData() {
    const defs = {};

    // 1. Dark slate-grey central corridor tiles (seen 00:14-00:57)
    defs.floorDark = makeTexCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#52555a";
      ctx.fillRect(0, 0, s, s);
      // Subtle cloudy concrete/porcelain mottling
      for (let i = 0; i < 60; i++) {
        const x = (i * 43) % s;
        const y = (i * 71) % s;
        const r = 18 + (i % 34);
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.05)";
        ctx.fillRect(x - r / 2, y - r / 2, r, r);
      }
      addGrimeNoise(ctx, s, 14, 0.05);
      // Tile grout grid (2x2 large square tiles)
      ctx.strokeStyle = "#34373c";
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, s / 2 - 3, s / 2 - 3);
      ctx.strokeRect(s / 2 + 1.5, 1.5, s / 2 - 3, s / 2 - 3);
      ctx.strokeRect(1.5, s / 2 + 1.5, s / 2 - 3, s / 2 - 3);
      ctx.strokeRect(s / 2 + 1.5, s / 2 + 1.5, s / 2 - 3, s / 2 - 3);
    });

    // 2. Light warm-grey pantry & cubicle bay tiles (seen 00:00-00:13 & cubicle floors)
    defs.floorLight = makeTexCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#9d9c96";
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 50; i++) {
        const x = (i * 53) % s;
        const y = (i * 89) % s;
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.04)" : "rgba(40,38,32,0.045)";
        ctx.fillRect(x, y, 26, 26);
      }
      addGrimeNoise(ctx, s, 10, 0.045);
      ctx.strokeStyle = "#777670";
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, s / 2 - 2, s / 2 - 2);
      ctx.strokeRect(s / 2 + 1, 1, s / 2 - 2, s / 2 - 2);
      ctx.strokeRect(1, s / 2 + 1, s / 2 - 2, s / 2 - 2);
      ctx.strokeRect(s / 2 + 1, s / 2 + 1, s / 2 - 2, s / 2 - 2);
    });

    // 3. White plastered office wall with subtle baseboard
    defs.wallWhite = makeTexCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#d9d8d2";
      ctx.fillRect(0, 0, s, s);
      addGrimeNoise(ctx, s, 12, 0.035);
      // Slight noir floor-edge shadow gradient
      const g = ctx.createLinearGradient(0, s - 48, 0, s);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,0.22)");
      ctx.fillStyle = g;
      ctx.fillRect(0, s - 48, s, 48);
      // Baseboard trim
      ctx.fillStyle = "#6c6e72";
      ctx.fillRect(0, s - 10, s, 10);
    });

    // 4. Pantry turquoise / teal accent wall (seen 00:02-00:12)
    defs.wallTeal = makeTexCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#56b8b6";
      ctx.fillRect(0, 0, s, s);
      addGrimeNoise(ctx, s, 10, 0.04);
      const g = ctx.createLinearGradient(0, s - 48, 0, s);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,25,30,0.26)");
      ctx.fillStyle = g;
      ctx.fillRect(0, s - 48, s, 48);
    });

    // 5. Dark charcoal accent wall (seen behind pantry dining table & utility partition 00:00, 00:10)
    defs.wallCharcoal = makeTexCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#3c3e42";
      ctx.fillRect(0, 0, s, s);
      addGrimeNoise(ctx, s, 14, 0.05);
      ctx.fillStyle = "#25272b";
      ctx.fillRect(0, s - 10, s, 10);
    });

    // 6. Exposed industrial office ceiling (pipes, HVAC duct, concrete slab)
    defs.ceiling = makeTexCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#adb0b4";
      ctx.fillRect(0, 0, s, s);
      // Conduit & grid lines
      ctx.fillStyle = "#8a8e94";
      for (let i = 0; i < s; i += 32) {
        ctx.fillRect(0, i, s, 2);
      }
      ctx.fillStyle = "#c8cbd0";
      ctx.fillRect(0, 96, s, 22);
      ctx.fillRect(0, 140, s, 8);
      addGrimeNoise(ctx, s, 10, 0.04);
    });

    // 7. Off-white / beige aluminum-framed office cubicle panel (seen 00:13-00:57)
    defs.cubicle = makeTexCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#cfc9bc";
      ctx.fillRect(0, 0, s, s);
      // Fabric weave texture
      ctx.fillStyle = "rgba(90,82,70,0.08)";
      for (let y = 0; y < s; y += 4) ctx.fillRect(0, y, s, 1);
      for (let x = 0; x < s; x += 6) ctx.fillRect(x, 0, 1, s);
      // Aluminum perimeter frame
      ctx.strokeStyle = "#8d9299";
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, s - 10, s - 10);
      // Horizontal mid seam
      ctx.fillStyle = "#9da1a8";
      ctx.fillRect(0, s * 0.45, s, 4);
    });

    // 8. Frosted-teal glass conference partition (seen 00:29-00:41)
    defs.frostedGlass = makeTexCanvas(256, (ctx, s) => {
      // Top clear dark-noir transom
      ctx.fillStyle = "#354952";
      ctx.fillRect(0, 0, s, 60);
      // Middle frosted cyan/teal glass band
      const g = ctx.createLinearGradient(0, 60, 0, 178);
      g.addColorStop(0, "#7ebbb8");
      g.addColorStop(0.5, "#92ceca");
      g.addColorStop(1, "#6ea8a6");
      ctx.fillStyle = g;
      ctx.fillRect(0, 60, s, 118);
      // Lower white drywall base
      ctx.fillStyle = "#d8d7d1";
      ctx.fillRect(0, 178, s, 78);
      // Aluminum frames & vertical mullions
      ctx.fillStyle = "#6c7278";
      ctx.fillRect(0, 56, s, 6);
      ctx.fillRect(0, 176, s, 6);
      ctx.fillRect(0, 0, 5, s);
      ctx.fillRect(s - 5, 0, 5, s);
      ctx.fillRect(s / 2 - 2, 0, 4, 180);
      addGrimeNoise(ctx, s, 8, 0.03);
    });

    // 9. Brushed stainless steel (Suprema optical security turnstiles 00:15-00:16)
    defs.steel = makeTexCanvas(256, (ctx, s) => {
      const g = ctx.createLinearGradient(0, 0, s, s);
      g.addColorStop(0, "#9aa0a8");
      g.addColorStop(0.35, "#c5cbd3");
      g.addColorStop(0.65, "#7d848d");
      g.addColorStop(1, "#aeb4bc");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      // Brushed horizontal streaks
      for (let y = 0; y < s; y += 2) {
        ctx.fillStyle = y % 4 === 0 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";
        ctx.fillRect(0, y, s, 1);
      }
      ctx.strokeStyle = "#3e434a";
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, s - 4, s - 4);
      // Dark optical sensor slot strip
      ctx.fillStyle = "#141820";
      ctx.fillRect(28, 90, s - 56, 18);
    });

    // 10. Cardboard shipping boxes (seen everywhere in lab, storage & cross-aisle)
    defs.cardboard = makeTexCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#a88255";
      ctx.fillRect(0, 0, s, s);
      addGrimeNoise(ctx, s, 12, 0.05);
      // Packing tape strip
      ctx.fillStyle = "#c8a878";
      ctx.fillRect(0, 26, s, 20);
      ctx.fillStyle = "#82613b";
      ctx.fillRect(0, 124, s, 5);
      // Shipping label
      ctx.fillStyle = "#e6e2d8";
      ctx.fillRect(24, 62, 74, 46);
      ctx.fillStyle = "#222";
      for (let i = 0; i < 14; i++) {
        ctx.fillRect(30 + i * 4, 84, i % 3 === 0 ? 2 : 1, 16);
      }
      ctx.strokeStyle = "#6c4e2e";
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, s - 4, s - 4);
    });

    // 11. Pantry whiteboard with colorful sticky notes (00:02-00:03)
    defs.whiteboard = makeTexCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#e8ecef";
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = "#6b7280";
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, s - 10, s - 10);
      // Hand-drawn chart lines & schedule notes
      ctx.fillStyle = "#334155";
      for (let y = 30; y < 210; y += 26) {
        ctx.fillRect(22, y, 160 + ((y * 13) % 50), 3);
      }
      // Red/green/yellow magnets & sticky notes
      const notes = [
        [30, 44, "#ffd166"], [72, 44, "#ef476f"], [118, 44, "#06d6a0"],
        [44, 126, "#4cc9f0"], [166, 98, "#ffd166"], [192, 148, "#ef476f"],
      ];
      for (const [nx, ny, col] of notes) {
        ctx.fillStyle = col;
        ctx.fillRect(nx, ny, 22, 22);
      }
    });

    // 12. Rain-streaked Hong Kong night office window (exterior left wall)
    defs.windowNight = makeTexCanvas(256, (ctx, s) => {
      const g = ctx.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, "#0b1322");
      g.addColorStop(0.55, "#142238");
      g.addColorStop(1, "#1c2838");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      // Distant Hong Kong high-rise skyline lights
      ctx.fillStyle = "#090f19";
      ctx.fillRect(16, 110, 44, 146);
      ctx.fillRect(72, 86, 54, 170);
      ctx.fillRect(142, 124, 48, 132);
      ctx.fillRect(200, 96, 44, 160);
      const winCols = ["#ffd166", "#72efdd", "#ff6b6b", "#ffffff"];
      for (let i = 0; i < 65; i++) {
        ctx.fillStyle = winCols[i % winCols.length];
        const wx = 20 + ((i * 37) % 216);
        const wy = 100 + ((i * 23) % 136);
        ctx.fillRect(wx, wy, 4, 3);
      }
      // Subtle rain streaks
      ctx.fillStyle = "rgba(180,210,240,0.16)";
      for (let i = 0; i < 40; i++) {
        ctx.fillRect((i * 19) % s, (i * 41) % s, 1, 18);
      }
      // Rolled white blind at top + dark mullion frame
      ctx.fillStyle = "#cfd4da";
      ctx.fillRect(0, 0, s, 26);
      ctx.strokeStyle = "#3c4149";
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, s - 10, s - 10);
      ctx.fillStyle = "#3c4149";
      ctx.fillRect(s / 2 - 4, 0, 8, s);
    });

    // 13. Dark office door with metallic handle (00:42-00:55)
    defs.doorDark = makeTexCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#2a2320";
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = "#161210";
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, s - 14, s - 14);
      ctx.strokeStyle = "#3b322e";
      ctx.lineWidth = 3;
      ctx.strokeRect(26, 26, s - 52, s - 52);
      // Lever handle
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(s - 48, s * 0.52, 26, 7);
    });

    // 14. Back security metal grille gate (00:00)
    defs.metalGrille = makeTexCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#4a4e54";
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = "#9aa0a8";
      for (let x = 18; x < s; x += 26) ctx.fillRect(x, 0, 8, s);
      for (let y = 32; y < s; y += 64) ctx.fillRect(0, y, s, 10);
      ctx.strokeStyle = "#6c727a";
      ctx.lineWidth = 12;
      ctx.strokeRect(6, 6, s - 12, s - 12);
    });

    // 15. White wall cabinets (pantry & right office wall 00:23-00:57)
    defs.cabinetWhite = makeTexCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#dce0e4";
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = "#8a9099";
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, s / 2 - 4, s - 4);
      ctx.strokeRect(s / 2 + 2, 2, s / 2 - 4, s - 4);
      // Handles
      ctx.fillStyle = "#525861";
      ctx.fillRect(s / 2 - 16, s - 46, 5, 28);
      ctx.fillRect(s / 2 + 11, s - 46, 5, 28);
    });

    // 16. Glowing PC monitor screen
    defs.screenGlow = makeTexCanvas(128, (ctx, s) => {
      ctx.fillStyle = "#11161f";
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = "#1d3557";
      ctx.fillRect(8, 8, s - 16, s - 16);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(14, 16, 48, 8);
      ctx.fillStyle = "#f97316";
      ctx.fillRect(14, 30, 74, 32); // orange dashboard window like 00:49!
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(14, 68, 92, 6);
      ctx.fillRect(14, 80, 66, 6);
      ctx.fillRect(14, 92, 82, 6);
    });

    // 17. Server / Archive shelf with binders & red bags (00:47)
    defs.archiveShelf = makeTexCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#282c34";
      ctx.fillRect(0, 0, s, s);
      const colors = ["#b5171e", "#e5e7eb", "#1d4ed8", "#1f2937", "#d97706"];
      for (let shelf = 0; shelf < 4; shelf++) {
        const y = shelf * 62;
        ctx.fillStyle = "#64748b";
        ctx.fillRect(0, y + 54, s, 8);
        for (let b = 0; b < 12; b++) {
          ctx.fillStyle = colors[(shelf * 5 + b) % colors.length];
          ctx.fillRect(8 + b * 20, y + 10, 15, 44);
          ctx.fillStyle = "#f8fafc";
          ctx.fillRect(11 + b * 20, y + 18, 9, 8);
        }
      }
    });

    // 18. Fluorescent ceiling light strip (emissive white/cyan)
    defs.lightFixture = makeTexCanvas(64, (ctx, s) => {
      ctx.fillStyle = "#f0f9ff";
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, s - 4, s - 4);
    });

    // 19. Solid tinted utility material (tinted via per-box color multiplier!)
    defs.solid = makeTexCanvas(64, (ctx, s) => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, s, s);
      addGrimeNoise(ctx, s, 6, 0.04);
    });

    // 20. Persistent 3D bullet hole decal (crater + dark scorch + splinter ring)
    defs.bulletHole = makeTexCanvas(64, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      const cx = s / 2, cy = s / 2;
      // Outer splinter / scorch halo
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 26);
      g.addColorStop(0, "rgba(10,10,12,0.98)");
      g.addColorStop(0.35, "rgba(25,22,20,0.92)");
      g.addColorStop(0.65, "rgba(110,98,84,0.65)");
      g.addColorStop(1, "rgba(60,55,50,0.0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.fill();
      // Jagged radial crack lines
      ctx.strokeStyle = "rgba(15,15,18,0.85)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.3;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6);
        ctx.lineTo(cx + Math.cos(a) * (16 + (i % 3) * 5), cy + Math.sin(a) * (16 + (i % 3) * 5));
        ctx.stroke();
      }
      // Deep center pitch-black core
      ctx.fillStyle = "#050507";
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.fill();
    });

    // 21. Showroom warm wood-slat linear baffle ceiling (WhatsApp Video 00:12-00:20)
    defs.woodSlatCeiling = makeTexCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#26211c";
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 16) {
        ctx.fillStyle = "#b59168";
        ctx.fillRect(x + 2, 0, 10, s);
        ctx.fillStyle = "#8a6845";
        ctx.fillRect(x + 10, 0, 2, s);
      }
      addGrimeNoise(ctx, s, 6, 0.04);
    });

    // 22. Showroom pale grey-beige marble porcelain floor tiles (00:09-00:19)
    defs.marbleFloor = makeTexCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#c4c1b8";
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 45; i++) {
        const x = (i * 59) % s;
        const y = (i * 83) % s;
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.06)" : "rgba(85,80,72,0.05)";
        ctx.fillRect(x, y, 36, 18);
      }
      ctx.strokeStyle = "#9c988e";
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, s / 2 - 2, s / 2 - 2);
      ctx.strokeRect(s / 2 + 1, 1, s / 2 - 2, s / 2 - 2);
      ctx.strokeRect(1, s / 2 + 1, s / 2 - 2, s / 2 - 2);
      ctx.strokeRect(s / 2 + 1, s / 2 + 1, s / 2 - 2, s / 2 - 2);
    });

    // 23. Frosted glass door with horizontal clear stripe bands (00:05-00:08!)
    defs.frostedDoorStripes = makeTexCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#c5cdd2";
      ctx.fillRect(0, 0, s, s);
      // Clear horizontal vision stripes just like 00:06!
      ctx.fillStyle = "#52636e";
      ctx.fillRect(0, 54, s, 10);
      ctx.fillRect(0, 134, s, 10);
      ctx.fillRect(0, 212, s, 12);
      // Subtle frosted sheen
      const g = ctx.createLinearGradient(0, 0, s, s);
      g.addColorStop(0, "rgba(255,255,255,0.22)");
      g.addColorStop(0.5, "rgba(255,255,255,0.0)");
      g.addColorStop(1, "rgba(180,210,220,0.16)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = "#7a848c";
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, s - 6, s - 6);
    });

    // 24. Showroom glowing "↑ 888" LED ceiling sign (00:12, 00:16-00:18!)
    defs.ledSign888 = makeTexCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#121318";
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, s - 8, s - 8);
      // Green up arrow
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(36, 92, 16, 86);
      ctx.beginPath();
      ctx.moveTo(44, 54); ctx.lineTo(18, 102); ctx.lineTo(70, 102); ctx.closePath();
      ctx.fill();
      // Red glowing "888" LED digits
      ctx.fillStyle = "#ef4444";
      ctx.font = "bold 92px Consolas, monospace";
      ctx.fillText("888", 88, 162);
    });

    // 25. Pepsi cooler fridge front (00:13, 00:15!)
    defs.pepsiCooler = makeTexCanvas(128, (ctx, s) => {
      ctx.fillStyle = "#0b2e6f";
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = "#1449a8";
      ctx.fillRect(10, 10, s - 20, s - 20);
      // Iconic Pepsi red/white/blue circle emblem
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(64, 52, 28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#e11d48";
      ctx.beginPath(); ctx.arc(64, 48, 24, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#1d4ed8";
      ctx.beginPath(); ctx.arc(64, 56, 24, 0, Math.PI); ctx.fill();
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(18, 92, s - 36, 24);
    });

    // 26. Dark tinted glass showroom lounge wall (00:14, 00:20!)
    defs.darkGlass = makeTexCanvas(256, (ctx, s) => {
      const g = ctx.createLinearGradient(0, 0, s, s);
      g.addColorStop(0, "#1d242b");
      g.addColorStop(0.45, "#2f3a44");
      g.addColorStop(1, "#181e24");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      // Soft interior lounge reflections
      ctx.fillStyle = "rgba(255,240,210,0.08)";
      ctx.fillRect(28, 24, 24, 180);
      ctx.fillRect(156, 36, 16, 160);
      ctx.strokeStyle = "#0e1217";
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, s - 8, s - 8);
      ctx.fillStyle = "#0e1217";
      ctx.fillRect(s / 2 - 3, 0, 6, s);
    });

    // 27. Demo Bar hexagon geometric backsplash wall (00:09-00:10!)
    defs.hexWall = makeTexCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#7c7a74";
      ctx.fillRect(0, 0, s, s);
      const shades = ["#686660", "#8e8b84", "#b2afa7", "#595752"];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          ctx.fillStyle = shades[(r * 3 + c * 5) % shades.length];
          ctx.fillRect(c * 32 + (r % 2) * 16, r * 32, 28, 28);
        }
      }
      addGrimeNoise(ctx, s, 8, 0.04);
    });

    // 28. M20 Pro Boss white/slate robotic armor panel
    defs.m20Armor = makeTexCanvas(128, (ctx, s) => {
      ctx.fillStyle = "#e8ecf0";
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = "#333a45";
      ctx.fillRect(0, 74, s, 34);
      ctx.fillStyle = "#1e232b";
      ctx.fillRect(16, 82, 40, 18);
      ctx.fillRect(72, 82, 40, 18);
      ctx.fillStyle = "#f97316";
      ctx.fillRect(10, 18, 26, 6);
      ctx.strokeStyle = "#525b68";
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, s - 4, s - 4);
    });

    // 29. PUDU D5W brushed silver metallic quadruped chassis panel (from D5W.png)
    defs.d5wArmor = makeTexCanvas(128, (ctx, s) => {
      const g = ctx.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, "#e5e9ee");
      g.addColorStop(0.5, "#cfd6de");
      g.addColorStop(1, "#aeb7c2");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      // Brushed aluminum streaks
      for (let y = 0; y < s; y += 3) {
        ctx.fillStyle = y % 6 === 0 ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.05)";
        ctx.fillRect(0, y, s, 1);
      }
      // Side recessed vent slots & dark mechanical seam
      ctx.fillStyle = "#2b323c";
      ctx.fillRect(18, 66, 92, 16);
      ctx.fillStyle = "#475569";
      for (let vx = 24; vx < 104; vx += 12) {
        ctx.fillRect(vx, 70, 6, 8);
      }
      // Signature cyan status accent + small red E-stop marker like D5W.png
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(14, 20, 34, 5);
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(92, 18, 16, 10);
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, s - 4, s - 4);
    });

    // 30. PUDU D5W Removable Battery Expansion Bay (bottom-center of D5W.png)
    defs.d5wBattery = makeTexCanvas(128, (ctx, s) => {
      ctx.fillStyle = "#e6e9ec";
      ctx.fillRect(0, 0, s, s);
      // Subtle molded rib ridges
      ctx.fillStyle = "#cbd2d9";
      ctx.fillRect(0, 0, s, 18);
      ctx.fillRect(0, s - 18, s, 18);
      // Dark carry handle bar across front/top
      ctx.fillStyle = "#181c22";
      ctx.fillRect(26, 46, 76, 18);
      ctx.fillStyle = "#334155";
      ctx.fillRect(34, 50, 60, 10);
      // Power connector port + glowing cyan battery level LEDs
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(48, 82, 32, 20);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(14, 78, 10, 6);
      ctx.fillRect(14, 88, 10, 6);
      ctx.fillStyle = "#22d3ee";
      ctx.fillRect(102, 78, 12, 12);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, s - 4, s - 4);
    });

    return defs;
  }

  global.NoirTextures = { buildTextureAtlasData };
})(window);
