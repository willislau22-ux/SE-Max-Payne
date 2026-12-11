/**
 * Max Payne 2 WebGL 3D Noir Renderer, Raycaster, Decals, Tracers & Minimap
 * Zero external dependencies — supports articulated rotated 3D characters,
 * persistent bullet holes, glowing bullet-time trails, dynamic muzzle flash light,
 * and accurate 3D ray-vs-AABB physics.
 */
(function (global) {
  const MAX_LIGHTS = 16;

  const VS_SOURCE = `
    attribute vec3 aPos;
    attribute vec3 aNormal;
    attribute vec2 aUv;

    uniform mat4 uViewProj;
    uniform mat4 uModel;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUv;

    void main() {
      vec4 worldPos = uModel * vec4(aPos, 1.0);
      vWorldPos = worldPos.xyz;
      vNormal = normalize(mat3(uModel) * aNormal);
      vUv = aUv;
      gl_Position = uViewProj * worldPos;
    }
  `;

  const FS_SOURCE = `
    precision mediump float;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUv;

    uniform sampler2D uTex;
    uniform vec2 uUvRepeat;
    uniform vec3 uColor;
    uniform float uAlpha;
    uniform float uEmissive;
    uniform vec3 uCamPos;
    uniform float uDaylight;
    uniform float uBulletTime;

    uniform int uLightCount;
    uniform vec3 uLightPos[${MAX_LIGHTS}];
    uniform vec3 uLightCol[${MAX_LIGHTS}];
    uniform float uLightRad[${MAX_LIGHTS}];

    void main() {
      vec2 uv = fract(vUv * uUvRepeat);
      vec4 texel = texture2D(uTex, uv);
      float outAlpha = texel.a * uAlpha;
      if (outAlpha < 0.04) discard;

      vec3 baseCol = texel.rgb * uColor;
      vec3 N = normalize(vNormal);
      vec3 V = normalize(uCamPos - vWorldPos);

      // High-contrast Max Payne 2 noir ambient vs daylight audit
      vec3 ambNoir = vec3(0.075, 0.088, 0.115);
      vec3 ambDay  = vec3(0.56, 0.57, 0.59);
      vec3 lit = baseCol * mix(ambNoir, ambDay, uDaylight);

      float upBias = max(N.y * 0.5 + 0.5, 0.0);
      lit += baseCol * mix(vec3(0.035, 0.04, 0.055), vec3(0.18, 0.18, 0.19), uDaylight) * upBias;

      for (int i = 0; i < ${MAX_LIGHTS}; i++) {
        if (i >= uLightCount) break;
        vec3 Lvec = uLightPos[i] - vWorldPos;
        float dist = length(Lvec);
        float rad = uLightRad[i];
        if (dist < rad) {
          vec3 L = Lvec / max(dist, 0.001);
          float atten = 1.0 - (dist / rad);
          atten = atten * atten;
          float ndl = max(dot(N, L), 0.16);
          float boost = mix(1.08, 0.45, uDaylight);
          lit += baseCol * uLightCol[i] * ndl * atten * boost;

          if (N.y > 0.8) {
            vec3 H = normalize(L + V);
            float spec = pow(max(dot(N, H), 0.0), 26.0);
            lit += uLightCol[i] * spec * atten * mix(0.32, 0.09, uDaylight);
          }
        }
      }

      lit += baseCol * uEmissive;

      float camDist = length(uCamPos - vWorldPos);
      float fogDensity = mix(0.040, 0.011, uDaylight);
      float fogFactor = clamp(1.0 - exp(-camDist * fogDensity), 0.0, 0.93);
      vec3 fogCol = mix(vec3(0.028, 0.036, 0.058), vec3(0.76, 0.79, 0.82), uDaylight);
      vec3 finalCol = mix(lit, fogCol, fogFactor);

      // Noir color grade + subtle Bullet Time warm sepia/desat shift
      if (uDaylight < 0.5) {
        float luma = dot(finalCol, vec3(0.299, 0.587, 0.114));
        float sat = mix(0.84, 0.52, uBulletTime);
        finalCol = mix(vec3(luma), finalCol, sat);
        finalCol *= mix(vec3(1.0, 1.0, 1.0), vec3(1.12, 1.01, 0.86), uBulletTime);
        finalCol = pow(max(finalCol, 0.0), vec3(0.94));
      }

      gl_FragColor = vec4(finalCol, outAlpha);
    }
  `;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error("Shader compile error: " + gl.getShaderInfoLog(sh));
    }
    return sh;
  }

  // Unit cube x:[-0.5..0.5], y:[0..1], z:[-0.5..0.5]
  function createUnitBoxMesh(gl) {
    const verts = [];
    const pushQuad = (p0, p1, p2, p3, n) => {
      const pts = [
        [...p0, ...n, 0, 1],
        [...p1, ...n, 1, 1],
        [...p2, ...n, 1, 0],
        [...p0, ...n, 0, 1],
        [...p2, ...n, 1, 0],
        [...p3, ...n, 0, 0],
      ];
      for (const v of pts) verts.push(...v);
    };
    pushQuad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0.5], [-0.5, 1, 0.5], [0, 0, 1]);
    pushQuad([0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, -0.5], [0.5, 1, -0.5], [0, 0, -1]);
    pushQuad([0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, -0.5], [0.5, 1, 0.5], [1, 0, 0]);
    pushQuad([-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 1, 0.5], [-0.5, 1, -0.5], [-1, 0, 0]);
    pushQuad([-0.5, 1, 0.5], [0.5, 1, 0.5], [0.5, 1, -0.5], [-0.5, 1, -0.5], [0, 1, 0]);
    pushQuad([-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5], [0, -1, 0]);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    return { buffer: buf, count: verts.length / 8 };
  }

  // Build column-major TRS model matrix: Translate(x,y,z) * RotY(ry) * RotX(rx) * RotZ(rz) * Scale(sx,sy,sz)
  function makeModelMatrix(x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
    const cy = Math.cos(ry), syr = Math.sin(ry);
    const cx = Math.cos(rx), sxr = Math.sin(rx);
    const cz = Math.cos(rz), szr = Math.sin(rz);

    // R = Ry * Rx * Rz
    const r00 = cy * cz + syr * sxr * szr;
    const r01 = -cy * szr + syr * sxr * cz;
    const r02 = syr * cx;

    const r10 = cx * szr;
    const r11 = cx * cz;
    const r12 = -sxr;

    const r20 = -syr * cz + cy * sxr * szr;
    const r21 = syr * szr + cy * sxr * cz;
    const r22 = cy * cx;

    return new Float32Array([
      r00 * sx, r10 * sx, r20 * sx, 0,
      r01 * sy, r11 * sy, r21 * sy, 0,
      r02 * sz, r12 * sz, r22 * sz, 0,
      x, y, z, 1,
    ]);
  }

  // Oriented beam matrix from p0 to p1 with thickness `thick`
  function makeBeamMatrix(p0, p1, thick) {
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const dz = p1[2] - p0[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.001) return makeModelMatrix(p0[0], p0[1], p0[2], 0, 0, 0);

    // Y axis of unit cube goes 0..1 -> align +Y along (p1 - p0)!
    const ux = dx / len, uy = dy / len, uz = dz / len;
    // Choose arbitrary helper vector not parallel to u
    const hx = Math.abs(uy) > 0.9 ? 1 : 0;
    const hy = Math.abs(uy) > 0.9 ? 0 : 1;
    const hz = 0;
    // side1 = normalize(cross(h, u))
    let s1x = hy * uz - hz * uy;
    let s1y = hz * ux - hx * uz;
    let s1z = hx * uy - hy * ux;
    const s1l = Math.hypot(s1x, s1y, s1z) || 1;
    s1x /= s1l; s1y /= s1l; s1z /= s1l;
    // side2 = cross(u, side1)
    const s2x = uy * s1z - uz * s1y;
    const s2y = uz * s1x - ux * s1z;
    const s2z = ux * s1y - uy * s1x;

    return new Float32Array([
      s1x * thick, s1y * thick, s1z * thick, 0,
      ux * len, uy * len, uz * len, 0,
      s2x * thick, s2y * thick, s2z * thick, 0,
      p0[0], p0[1], p0[2], 1,
    ]);
  }

  function buildViewProj(eye, yaw, pitch, aspect, fovDeg = 66, near = 0.08, far = 75.0) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);

    const fx = sy * cp, fy = sp, fz = cy * cp;
    const rx = cy, ry = 0, rz = -sy;
    const ux = fy * rz - fz * ry;
    const uy = fz * rx - fx * rz;
    const uz = fx * ry - fy * rx;

    const f = 1.0 / Math.tan((fovDeg * Math.PI) / 360);
    const a = f / aspect;
    const b = f;
    const c = (far + near) / (far - near);
    const d = (-2 * far * near) / (far - near);

    const tx = -(rx * eye[0] + ry * eye[1] + rz * eye[2]);
    const ty = -(ux * eye[0] + uy * eye[1] + uz * eye[2]);
    const tz = -(fx * eye[0] + fy * eye[1] + fz * eye[2]);

    return new Float32Array([
      a * rx, b * ux, c * fx, fx,
      a * ry, b * uy, c * fy, fy,
      a * rz, b * uz, c * fz, fz,
      a * tx, b * ty, c * tz + d, tz,
    ]);
  }

  /**
   * Accurate 3D Ray-vs-AABB slab intersection returning closest hit { t, point, normal, collider }
   */
  function raycastWorld(map, origin, dir, maxDist = 60, bulletsOnly = true) {
    let bestT = maxDist;
    let bestCol = null;
    let bestNorm = [0, 1, 0];

    const ox = origin[0], oy = origin[1], oz = origin[2];
    const dx = dir[0], dy = dir[1], dz = dir[2];
    const invX = Math.abs(dx) > 1e-7 ? 1 / dx : 1e9;
    const invY = Math.abs(dy) > 1e-7 ? 1 / dy : 1e9;
    const invZ = Math.abs(dz) > 1e-7 ? 1 / dz : 1e9;

    for (const c of map.colliders) {
      if (bulletsOnly && !c.blocksBullets) continue;
      if (!bulletsOnly && !c.solid) continue;

      let tx1 = (c.x0 - ox) * invX;
      let tx2 = (c.x1 - ox) * invX;
      let tmin = Math.min(tx1, tx2);
      let tmax = Math.max(tx1, tx2);
      let hitAxis = 0;
      let hitSign = dx > 0 ? -1 : 1;

      let ty1 = (c.y0 - oy) * invY;
      let ty2 = (c.y1 - oy) * invY;
      const tymin = Math.min(ty1, ty2);
      const tymax = Math.max(ty1, ty2);
      if (tymin > tmin) {
        tmin = tymin;
        hitAxis = 1;
        hitSign = dy > 0 ? -1 : 1;
      }
      tmax = Math.min(tmax, tymax);

      let tz1 = (c.z0 - oz) * invZ;
      let tz2 = (c.z1 - oz) * invZ;
      const tzmin = Math.min(tz1, tz2);
      const tzmax = Math.max(tz1, tz2);
      if (tzmin > tmin) {
        tmin = tzmin;
        hitAxis = 2;
        hitSign = dz > 0 ? -1 : 1;
      }
      tmax = Math.min(tmax, tzmax);

      if (tmax >= Math.max(tmin, 0.002) && tmin > 0.002 && tmin < bestT) {
        bestT = tmin;
        bestCol = c;
        bestNorm = hitAxis === 0 ? [hitSign, 0, 0] : hitAxis === 1 ? [0, hitSign, 0] : [0, 0, hitSign];
      }
    }

    if (!bestCol) return null;
    return {
      t: bestT,
      point: [ox + dx * bestT, oy + dy * bestT, oz + dz * bestT],
      normal: bestNorm,
      collider: bestCol,
    };
  }

  function resolveMovement(map, x, z, dx, dz, radius = 0.30, playerY = 0) {
    const collides = (nx, nz) => {
      if (nx < map.bounds.x0 + radius || nx > map.bounds.x1 - radius) return true;
      if (nz < map.bounds.z0 + radius || nz > map.bounds.z1 - radius) return true;
      for (const c of map.colliders) {
        if (!c.solid) continue;
        if (c.y1 <= playerY + 0.14 || c.y0 >= playerY + 1.75) continue;
        if (nx + radius > c.x0 && nx - radius < c.x1 && nz + radius > c.z0 && nz - radius < c.z1) {
          return true;
        }
      }
      return false;
    };
    let rx = x, rz = z;
    if (!collides(rx + dx, rz)) rx += dx;
    if (!collides(rx, rz + dz)) rz += dz;
    return { x: rx, z: rz };
  }

  class NoirEngine3D {
    constructor(canvas, map) {
      this.canvas = canvas;
      this.map = map;
      this.gl = canvas.getContext("webgl", { antialias: true, alpha: false });
      if (!this.gl) throw new Error("WebGL is not supported.");

      const gl = this.gl;
      const vs = compileShader(gl, gl.VERTEX_SHADER, VS_SOURCE);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FS_SOURCE);
      this.prog = gl.createProgram();
      gl.attachShader(this.prog, vs);
      gl.attachShader(this.prog, fs);
      gl.linkProgram(this.prog);
      if (!gl.getProgramParameter(this.prog, gl.LINK_STATUS)) {
        throw new Error("Program link error: " + gl.getProgramInfoLog(this.prog));
      }
      gl.useProgram(this.prog);

      this.boxMesh = createUnitBoxMesh(gl);
      this.loc = {
        aPos: gl.getAttribLocation(this.prog, "aPos"),
        aNormal: gl.getAttribLocation(this.prog, "aNormal"),
        aUv: gl.getAttribLocation(this.prog, "aUv"),
        uViewProj: gl.getUniformLocation(this.prog, "uViewProj"),
        uModel: gl.getUniformLocation(this.prog, "uModel"),
        uTex: gl.getUniformLocation(this.prog, "uTex"),
        uUvRepeat: gl.getUniformLocation(this.prog, "uUvRepeat"),
        uColor: gl.getUniformLocation(this.prog, "uColor"),
        uAlpha: gl.getUniformLocation(this.prog, "uAlpha"),
        uEmissive: gl.getUniformLocation(this.prog, "uEmissive"),
        uCamPos: gl.getUniformLocation(this.prog, "uCamPos"),
        uDaylight: gl.getUniformLocation(this.prog, "uDaylight"),
        uBulletTime: gl.getUniformLocation(this.prog, "uBulletTime"),
        uLightCount: gl.getUniformLocation(this.prog, "uLightCount"),
        uLightPos: gl.getUniformLocation(this.prog, "uLightPos[0]"),
        uLightCol: gl.getUniformLocation(this.prog, "uLightCol[0]"),
        uLightRad: gl.getUniformLocation(this.prog, "uLightRad[0]"),
      };

      this.textures = {};
      const atlas = global.NoirTextures.buildTextureAtlasData();
      for (const [name, imgCanvas] of Object.entries(atlas)) {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imgCanvas);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        const clamp = name === "bulletHole";
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT);
        this.textures[name] = tex;
      }

      // Load custom enemy face textures from enemyFaces.js (enemy1.png & enemy2.png, CORS-safe data URIs)
      if (global.EnemyFaceData) {
        for (const [key, dataUri] of Object.entries(global.EnemyFaceData)) {
          const tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([220, 195, 175, 255]));
          this.textures[key] = tex;

          const img = new Image();
          img.onload = () => {
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          };
          img.src = dataUri;
        }
      }

      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);

      this.lightPosBuf = new Float32Array(MAX_LIGHTS * 3);
      this.lightColBuf = new Float32Array(MAX_LIGHTS * 3);
      this.lightRadBuf = new Float32Array(MAX_LIGHTS);
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.gl.viewport(0, 0, w, h);
    }

    _bindTex(name) {
      const key = this.textures[name] ? name : "solid";
      if (key !== this._lastTex) {
        this.gl.activeTexture(this.gl.TEXTURE0);
        this.gl.bindTexture(this.gl.TEXTURE_2D, this.textures[key]);
        this._lastTex = key;
      }
    }

    _drawMatrix(mat, tex, color, uvRep = [1, 1], emissive = 0, alpha = 1) {
      const gl = this.gl;
      this._bindTex(tex);
      gl.uniformMatrix4fv(this.loc.uModel, false, mat);
      gl.uniform2f(this.loc.uUvRepeat, uvRep[0], uvRep[1]);
      gl.uniform3f(this.loc.uColor, color[0], color[1], color[2]);
      gl.uniform1f(this.loc.uEmissive, emissive);
      gl.uniform1f(this.loc.uAlpha, alpha);
      gl.drawArrays(gl.TRIANGLES, 0, this.boxMesh.count);
    }

    render(camera, timeSec, scene) {
      const gl = this.gl;
      this.resize();
      const daylight = scene.daylight ? 1.0 : 0.0;
      const btAmt = scene.bulletTimeFactor || 0.0;

      if (scene.daylight) gl.clearColor(0.76, 0.79, 0.82, 1.0);
      else gl.clearColor(0.025, 0.032, 0.052, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.useProgram(this.prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.boxMesh.buffer);
      const stride = 8 * 4;
      gl.enableVertexAttribArray(this.loc.aPos);
      gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(this.loc.aNormal);
      gl.vertexAttribPointer(this.loc.aNormal, 3, gl.FLOAT, false, stride, 3 * 4);
      gl.enableVertexAttribArray(this.loc.aUv);
      gl.vertexAttribPointer(this.loc.aUv, 2, gl.FLOAT, false, stride, 6 * 4);

      const aspect = this.canvas.width / Math.max(1, this.canvas.height);
      const viewProj = buildViewProj(camera.eye, camera.yaw, camera.pitch, aspect, camera.fov || 66);
      gl.uniformMatrix4fv(this.loc.uViewProj, false, viewProj);
      gl.uniform3fv(this.loc.uCamPos, camera.eye);
      gl.uniform1f(this.loc.uDaylight, daylight);
      gl.uniform1f(this.loc.uBulletTime, btAmt);
      gl.uniform1i(this.loc.uTex, 0);

      // Dynamically pick the 13 closest overhead lights to camera (+ muzzle flash + rocket glow + D5W indicator/battery light!)
      const lights = this.map.lights;
      const sortedLights = lights
        .map((l, origIdx) => ({
          l,
          origIdx,
          distSq: (l.x - camera.eye[0]) ** 2 + (l.z - camera.eye[2]) ** 2,
        }))
        .sort((a, b) => a.distSq - b.distSq);

      let lCount = Math.min(MAX_LIGHTS - 3, sortedLights.length);
      for (let i = 0; i < lCount; i++) {
        const { l, origIdx } = sortedLights[i];
        let mult = l.intensity;
        if (l.flicker && !scene.daylight) {
          const w = Math.sin(timeSec * 21.0 + origIdx * 7.3) * Math.sin(timeSec * 47.0 + origIdx * 2.1);
          if (w > 0.68) mult *= 0.28;
        }
        this.lightPosBuf[i * 3 + 0] = l.x;
        this.lightPosBuf[i * 3 + 1] = l.y;
        this.lightPosBuf[i * 3 + 2] = l.z;
        this.lightColBuf[i * 3 + 0] = l.color[0] * mult;
        this.lightColBuf[i * 3 + 1] = l.color[1] * mult;
        this.lightColBuf[i * 3 + 2] = l.color[2] * mult;
        this.lightRadBuf[i] = l.radius;
      }
      if (scene.muzzleLight && scene.muzzleLight.intensity > 0.02 && lCount < MAX_LIGHTS) {
        const ml = scene.muzzleLight;
        this.lightPosBuf[lCount * 3 + 0] = ml.x;
        this.lightPosBuf[lCount * 3 + 1] = ml.y;
        this.lightPosBuf[lCount * 3 + 2] = ml.z;
        this.lightColBuf[lCount * 3 + 0] = 1.0 * ml.intensity;
        this.lightColBuf[lCount * 3 + 1] = 0.72 * ml.intensity;
        this.lightColBuf[lCount * 3 + 2] = 0.28 * ml.intensity;
        this.lightRadBuf[lCount] = 7.5;
        lCount++;
      }
      if (scene.rocketLight && scene.rocketLight.intensity > 0.02 && lCount < MAX_LIGHTS) {
        const rl = scene.rocketLight;
        const rcol = rl.color || [1.0, 0.42, 0.12];
        this.lightPosBuf[lCount * 3 + 0] = rl.x;
        this.lightPosBuf[lCount * 3 + 1] = rl.y;
        this.lightPosBuf[lCount * 3 + 2] = rl.z;
        this.lightColBuf[lCount * 3 + 0] = rcol[0] * rl.intensity;
        this.lightColBuf[lCount * 3 + 1] = rcol[1] * rl.intensity;
        this.lightColBuf[lCount * 3 + 2] = rcol[2] * rl.intensity;
        this.lightRadBuf[lCount] = rl.radius || 9.0;
        lCount++;
      }
      if (scene.alertLight && scene.alertLight.intensity > 0.02 && lCount < MAX_LIGHTS) {
        const al = scene.alertLight;
        const acol = al.color || [1.0, 0.18, 0.18];
        this.lightPosBuf[lCount * 3 + 0] = al.x;
        this.lightPosBuf[lCount * 3 + 1] = al.y;
        this.lightPosBuf[lCount * 3 + 2] = al.z;
        this.lightColBuf[lCount * 3 + 0] = acol[0] * al.intensity;
        this.lightColBuf[lCount * 3 + 1] = acol[1] * al.intensity;
        this.lightColBuf[lCount * 3 + 2] = acol[2] * al.intensity;
        this.lightRadBuf[lCount] = al.radius || 8.5;
        lCount++;
      }
      gl.uniform1i(this.loc.uLightCount, lCount);
      gl.uniform3fv(this.loc.uLightPos, this.lightPosBuf);
      gl.uniform3fv(this.loc.uLightCol, this.lightColBuf);
      gl.uniform1fv(this.loc.uLightRad, this.lightRadBuf);

      this._lastTex = null;
      gl.disable(gl.BLEND);
      gl.depthMask(true);

      // 1. Static & interactive map architecture
      for (const box of this.map.boxes) {
        const repU = box.tex === "floorDark" || box.tex === "floorLight" || box.tex === "ceiling"
          ? Math.max(1, box.w * 0.65)
          : Math.max(1, Math.round(Math.max(box.w, box.d) * (box.uvScale || 1) * 0.5));
        const repV = box.tex === "floorDark" || box.tex === "floorLight" || box.tex === "ceiling"
          ? Math.max(1, box.d * 0.65)
          : Math.max(1, Math.round(Math.max(box.h, 0.5) * (box.uvScale || 1) * 0.5));
        const mat = makeModelMatrix(box.x, box.y, box.z, box.w, box.h, box.d);
        this._drawMatrix(mat, box.tex, box.color, [repU, repV], box.emissive || 0, 1.0);
      }

      // 2. Dynamic opaque parts (Max Payne 3rd-person rig, enemies, painkillers, shell casings)
      if (scene.dynamicBoxes) {
        for (const d of scene.dynamicBoxes) {
          const mat = d.mat || makeModelMatrix(d.x, d.y, d.z, d.w, d.h, d.d, d.ry || 0, d.rx || 0, d.rz || 0);
          this._drawMatrix(mat, d.tex || "solid", d.color || [1, 1, 1], [1, 1], d.emissive || 0, 1.0);
        }
      }

      // 3. Alpha-blended pass: Persistent Bullet Holes, Contact Shadows, Glowing Bullet Trails, Particles
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);

      if (scene.decals) {
        for (const dec of scene.decals) {
          this._drawMatrix(dec.mat, dec.tex || "bulletHole", dec.color || [1, 1, 1], [1, 1], 0, dec.alpha || 0.95);
        }
      }

      if (scene.tracers) {
        for (const tr of scene.tracers) {
          const mat = makeBeamMatrix(tr.p0, tr.p1, tr.thick || 0.022);
          this._drawMatrix(mat, "solid", tr.color, [1, 1], 1.0, tr.alpha);
        }
      }

      if (scene.particles) {
        for (const pt of scene.particles) {
          const mat = makeModelMatrix(pt.x, pt.y, pt.z, pt.size, pt.size, pt.size, pt.rot || 0);
          this._drawMatrix(mat, "solid", pt.color, [1, 1], pt.emissive || 0.5, pt.alpha);
        }
      }

      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  }

  /**
   * Live 2D Tactical Radar Minimap (Stage 1 Corridor + Stage 2 Showroom + M20 Pro & D5W Duo + Projectiles)
   */
  function drawMinimap(ctx, map, player, enemies, boss, rockets, d5w, batteries) {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    ctx.fillStyle = "#0a0e16";
    ctx.fillRect(0, 0, w, h);

    const b = map.bounds;
    const pad = 6;
    const scale = Math.min((w - pad * 2) / (b.x1 - b.x0), (h - pad * 2) / (b.z1 - b.z0));
    const ox = (w - (b.x1 - b.x0) * scale) / 2;
    const oz = (h - (b.z1 - b.z0) * scale) / 2;
    const toX = (wx) => ox + (wx - b.x0) * scale;
    const toY = (wz) => oz + (b.z1 - wz) * scale;

    // Stage 2 Showroom floor highlight
    ctx.fillStyle = "#1d222e";
    ctx.fillRect(toX(-8.4), toY(60.5), 16.8 * scale, 16.5 * scale);
    // Dark spine corridor floor
    ctx.fillStyle = "#172030";
    ctx.fillRect(toX(-1.25), toY(44.0), 2.5 * scale, 34.5 * scale);

    // Walls & waist-high cubicle cover
    for (const c of map.colliders) {
      if (!c.solid || c.y0 >= 1.8) continue;
      ctx.fillStyle = c.cover ? "#8a6d3b" : "#64748b";
      ctx.fillRect(toX(c.x0), toY(c.z1), Math.max(1.5, (c.x1 - c.x0) * scale), Math.max(1.5, (c.z1 - c.z0) * scale));
    }

    // Painkiller pickups
    for (const pk of map.pickups) {
      if (pk.collected) continue;
      ctx.fillStyle = "#4ade80";
      ctx.fillRect(toX(pk.x) - 2, toY(pk.z) - 2, 4, 4);
    }

    // Enemies
    for (const en of enemies) {
      if (!en.alive) {
        ctx.fillStyle = "rgba(148,163,184,0.35)";
        ctx.fillRect(toX(en.x) - 1.5, toY(en.z) - 1.5, 3, 3);
        continue;
      }
      ctx.fillStyle = en.state === "patrol" ? "#f59e0b" : "#ef4444";
      ctx.beginPath();
      ctx.arc(toX(en.x), toY(en.z), 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // M20 Pro Boss marker (orange dot with white ring)
    if (boss && boss.alive) {
      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.arc(toX(boss.x), toY(boss.z), 5.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // PUDU D5W Boss marker (cyan dot; pulses bright red when pistol indicator alert is active!)
    if (d5w && d5w.alive) {
      ctx.fillStyle = d5w.pistolAlertTimer > 0 ? "#ef4444" : "#38bdf8";
      ctx.beginPath();
      ctx.arc(toX(d5w.x), toY(d5w.z), 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = d5w.pistolAlertTimer > 0 ? "#fde047" : "#ffffff";
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    // Live flying slow rockets on radar!
    if (rockets) {
      for (const rk of rockets) {
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(toX(rk.x), toY(rk.z), 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Live flying D5W batteries on radar!
    if (batteries) {
      for (const bt of batteries) {
        ctx.fillStyle = "#22d3ee";
        ctx.fillRect(toX(bt.x) - 2.6, toY(bt.z) - 2.6, 5.2, 5.2);
      }
    }

    // Max Payne player arrow + sight cone
    const px = toX(player.x);
    const py = toY(player.z);
    const fx = Math.sin(player.yaw);
    const fz = Math.cos(player.yaw);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + fx * 14, py - fz * 14);
    ctx.stroke();

    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(px, py, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  global.NoirEngine = {
    NoirEngine3D,
    makeModelMatrix,
    raycastWorld,
    resolveMovement,
    drawMinimap,
  };
})(window);
