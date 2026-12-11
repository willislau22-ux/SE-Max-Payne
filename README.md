# MAX PAYNE: OFFICE NOIR — Stage 1 & Stage 2

A third-person neo-noir shooter inspired by **Max Payne 2**, built on the spatial layout of `IMG_1476.MOV` (Pantry/Break Area → Suprema Turnstile Speed Gates & Delivery Robot → Long Narrow Corridor → Frosted-Glass Conference Room & Waist-High Cubicle Maze → Archive Wing).

## How to Play

Double-click `index.html` in Chrome, Edge, or Firefox — zero build step or server required.

## Controls

| Action | Input |
| :--- | :--- |
| Move | `W` `A` `S` `D` |
| Aim (360° including mid-air) | Mouse |
| Fire | `Left-Click` |
| **Shootdodge (Max Payne Forward/Directional Dive)** | `Right-Click`, `F`, or **`Space` while in Bullet Time** *(leaps forward/WASD in 0.3x slow-mo with 360° air aim & prone recovery)* |
| **3rd-Person Shoot Angle** | `V` *(cycle Over-Shoulder Right / Over-Shoulder Left / Classic Wide 3rd-Person)* · `X` *(quick shoulder swap)* |
| **Bullet Time Toggle (0.3x Slow-Mo)** | `Shift` or `Q` |
| **Jump** | `Space` |
| **Crouch (Full Cubicle Cover)** | `C` *(toggle)* or `Ctrl` *(hold)* |
| **Switch Weapons** | `1` Pistol · `2` Pump Shotgun · `3` Ingram SMG *(or Mouse Scroll Wheel)* |
| **Reload** | `R` *(also auto-reloads on empty)* |
| **Noir Night / Daylight Toggle** | `L` |

## Implemented Mechanics (Stage 1 + Stage 2)

- **Clutter-Free Neo-Noir Office Map:** Preserves the pantry break room (water dispenser, teal wall, TV, whiteboard), Suprema speed gates, delivery robots, frosted-glass conference room with flank door, archive room, and strategic cardboard box stacks while keeping lanes clean for Shootdodge combat.
- **Half-Height Bullet-Blocking Cubicle Cover + Persistent Bullet Holes:** Office cubicle partitions (`1.15m`) block both player and enemy rounds and accumulate persistent 3D bullet-hole decals on impact. Standing (`1.72m`) fires over them; crouching (`0.96m`) takes full cover behind them.
- **Bullet Time & Shootdodge:** Dedicated Bullet Time meter drains when active, regenerates slowly, and refills faster on enemy hits (`+5.5`) and eliminations (`+22`). Slows world time to `0.3x` while keeping aim responsive, with Web Audio low-pass filtering (`460 Hz`), heartbeat, noir desaturation/vignette, and glowing golden bullet trails.
- **3 Distinct Weapons:** 9mm Beretta (fast semi-auto, high accuracy, quick reload), Pump Shotgun (8-pellet close burst, strong knockback, pump rack SFX), Ingram SMG (high-ROF full-auto, 32-round mag).
- **5-Segment Health System + Passive Regen:** 5-bar crimson health HUD with red edge damage flash, camera punch, audio thump, **slow passive health regeneration** (`+1` bar every `4.0s` after `4.5s` without taking damage), plus 4 glowing green Painkiller pickups (`+2` bars each).
- **Tactical Enemy AI (Stage 1):** 10 armed hostiles (featuring custom faces from `enemy1.png` & `enemy2.png`) that patrol, take cover behind cubicle partitions, peek out to fire dodgable physical tracer rounds, flank through side corridors, stagger on impact, and collapse on elimination.
- **Stage 2 — Robot Showroom & Coordinated Boss Duo (`Lynx M20 Pro` + `Pudu D5W`):**
  - Connected right past the striped frosted glass door at the end of the corridor (`z = 44.0..60.5`), featuring the warm wood-slat ceiling, marble tiles, Demo Bar with tan stools & 3 POS screens, glowing `↑ 888` LED sign, parked Gausium cleaning robots, rocket-shield display pillars, dark tinted glass lounge with cream armchairs, and Pepsi cooler.
  - **Dual Health Bars & Rebalanced HP (900 HP Combined):**
    - **Boss 1 — LYNX M20 PRO (500 HP, reduced from 900 HP):** High-speed aggressive wheeled quadruped (`3.8 m/s` normal / `5.0 m/s` Overdrive) with a **360°-rotating Rocket Launcher** (`1.6x` critical weakpoint) firing 2–3 rocket salvos (`6.2–7.0 m/s`) that can be dodged or shot mid-air for Bullet Time.
    - **Boss 2 — PUDU D5W (400 HP, modeled from `D5W.png`):** Sleek brushed-silver wheeled quadruped (`4.2 m/s` normal / `5.4 m/s` Overdrive) with a `1.5x` top weakpoint and **2 distinct attacks**:
      1. **Battery Expansion Bay Launcher:** Ejects its removable white/silver battery pack in a ballistic arc over cover that bounces and detonates in a high-voltage EMP blast (shoot it mid-air for Bullet Time and bonus EMP splash against nearby bosses!).
      2. **Dual Installed Pistols + Indicator Light Alert:** Strobes a bright red/amber top beacon light, casts warning laser sightlines, flashes its HUD alert lamp, and emits a triple-chirp alert before firing rapid alternating 6–8 round twin-pistol bursts.
  - **Coordinated Duo AI & Overdrive:** M20 Pro and D5W flank from opposite angles (~120° pincer crossfire) and cycle synchronized maneuvers (**Pincer Crossfire**, **Flush & Pin**, **Artillery Converge**). Destroying one unit triggers **Full Overdrive** in the surviving boss.
  - Unlocks automatically upon clearing Stage 1, or click **`STAGE 2: DUO BOSS`** anytime to jump straight to the Showroom glass door!
