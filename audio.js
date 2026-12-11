/**
 * Max Payne 2 Noir Web Audio Engine
 * - Master low-pass filter that dynamically sweeps down to ~460 Hz during Bullet Time!
 * - Distinct weapon SFX: 9mm Pistol, Pump Shotgun (+ pump rack!), Ingram SMG
 * - Bullet impacts (cubicle thud, metallic ping), Shootdodge dive whoosh, slow-mo heartbeat, damage thud
 */
(function (global) {
  class NoirAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.lpFilter = null;
      this.enabled = true;
      this.bulletTimeActive = false;
      this.heartbeatTimer = null;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.lpFilter = this.ctx.createBiquadFilter();
        this.lpFilter.type = "lowpass";
        this.lpFilter.frequency.value = 18000;
        this.lpFilter.Q.value = 1.1;

        this.master = this.ctx.createGain();
        this.master.gain.value = 0.85;

        this.lpFilter.connect(this.master);
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    toggle() {
      this.enabled = !this.enabled;
      if (this.master) this.master.gain.value = this.enabled ? 0.85 : 0.0;
      return this.enabled;
    }

    setBulletTime(active) {
      if (active === this.bulletTimeActive) return;
      this.bulletTimeActive = active;
      if (!this.ctx || !this.lpFilter) return;
      const now = this.ctx.currentTime;
      this.lpFilter.frequency.cancelScheduledValues(now);
      this.lpFilter.frequency.setValueAtTime(this.lpFilter.frequency.value, now);
      this.lpFilter.frequency.exponentialRampToValueAtTime(active ? 460 : 18000, now + 0.16);

      if (active) {
        // Deep Max Payne bullet-time drop whoosh
        this._tone(180, 0.28, "sine", 0.22, 46, 0, true);
        this._startHeartbeat();
      } else {
        this._tone(75, 0.16, "sine", 0.14, 210, 0, true);
        this._stopHeartbeat();
      }
    }

    _startHeartbeat() {
      if (this.heartbeatTimer) return;
      const beat = () => {
        if (!this.bulletTimeActive || !this.enabled || !this.ctx) return;
        this._tone(62, 0.12, "sine", 0.18, 38, 0, true);
        this._tone(54, 0.14, "sine", 0.14, 32, 0.18, true);
      };
      beat();
      this.heartbeatTimer = setInterval(beat, 820);
    }

    _stopHeartbeat() {
      if (this.heartbeatTimer) {
        clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = null;
      }
    }

    _dest(bypassFilter = false) {
      return bypassFilter ? this.master : this.lpFilter;
    }

    _tone(freq, dur, type = "sine", vol = 0.12, endFreq = null, delay = 0, bypass = false) {
      if (!this.ctx || !this.enabled) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(18, endFreq), now + dur);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(this._dest(bypass));
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    _noise(dur, vol = 0.2, filterType = "bandpass", freq = 1400, q = 0.9, delay = 0, bypass = false) {
      if (!this.ctx || !this.enabled) return;
      const now = this.ctx.currentTime + delay;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const f = this.ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.setValueAtTime(freq, now);
      f.Q.value = q;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(f);
      f.connect(g);
      g.connect(this._dest(bypass));
      src.start(now);
    }

    playWeaponShot(weaponId, isEnemy = false) {
      const s = isEnemy ? 0.42 : 1.0;
      const pitchScale = this.bulletTimeActive ? 0.65 : 1.0;
      if (weaponId === "pistol") {
        this._noise(0.13, 0.28 * s, "bandpass", 1700 * pitchScale, 0.7);
        this._tone(260 * pitchScale, 0.09, "triangle", 0.24 * s, 58);
      } else if (weaponId === "shotgun") {
        this._noise(0.28, 0.46 * s, "lowpass", 1400 * pitchScale, 0.6);
        this._noise(0.14, 0.28 * s, "highpass", 1900 * pitchScale, 0.8);
        this._tone(145 * pitchScale, 0.22, "sawtooth", 0.30 * s, 32);
        if (!isEnemy) {
          // Iconic pump-action rack!
          const d = this.bulletTimeActive ? 0.34 : 0.22;
          this._noise(0.05, 0.11, "bandpass", 2400, 2.2, d);
          this._noise(0.05, 0.11, "bandpass", 3100, 2.5, d + 0.08);
        }
      } else {
        // Ingram SMG
        this._noise(0.08, 0.22 * s, "bandpass", 2200 * pitchScale, 0.9);
        this._tone(340 * pitchScale, 0.06, "square", 0.14 * s, 85);
      }
    }

    playImpact(isMetal = false) {
      if (isMetal) {
        this._tone(1950, 0.11, "triangle", 0.08, 1200);
        this._noise(0.05, 0.07, "highpass", 3200, 1.2);
      } else {
        this._noise(0.06, 0.09, "lowpass", 950, 1.0);
        this._tone(150, 0.06, "sine", 0.07, 60);
      }
    }

    playHitEnemy(killed = false) {
      this._tone(killed ? 520 : 720, 0.07, "triangle", 0.14, killed ? 180 : 480, 0, true);
      if (killed) this._noise(0.12, 0.12, "lowpass", 700, 0.9, 0.02);
    }

    playPlayerDamage() {
      this._tone(110, 0.22, "sawtooth", 0.28, 36, 0, true);
      this._noise(0.16, 0.22, "lowpass", 650, 0.9, 0, true);
    }

    playShootdodge() {
      this._noise(0.24, 0.18, "bandpass", 900, 0.8, 0, true);
      this._tone(240, 0.24, "sine", 0.15, 72, 0, true);
    }

    playReload() {
      this._noise(0.05, 0.10, "bandpass", 2600, 2.0, 0.05, true);
      this._noise(0.06, 0.12, "bandpass", 3400, 2.4, 0.26, true);
    }

    playEmptyClick() {
      this._tone(1200, 0.03, "square", 0.07, 600, 0, true);
    }

    playHeal() {
      this._tone(440, 0.12, "triangle", 0.12, 660, 0, true);
      this._tone(660, 0.14, "triangle", 0.12, 880, 0.1, true);
    }

    playDoorBeep() {
      // Electronic access-control unlock beep (like WhatsApp video 00:08!)
      this._tone(1760, 0.09, "sine", 0.12, 1760, 0, true);
      this._tone(2340, 0.12, "sine", 0.10, 2340, 0.11, true);
    }

    playRocketLock() {
      this._tone(680, 0.07, "square", 0.08, 920, 0, true);
      this._tone(920, 0.08, "square", 0.08, 1180, 0.09, true);
    }

    playRocketLaunch() {
      const ps = this.bulletTimeActive ? 0.62 : 1.0;
      this._noise(0.55, 0.34, "bandpass", 520 * ps, 0.6);
      this._tone(190 * ps, 0.42, "sawtooth", 0.24, 52);
    }

    playRocketExplosion() {
      const ps = this.bulletTimeActive ? 0.65 : 1.0;
      this._noise(0.75, 0.52, "lowpass", 420 * ps, 0.7);
      this._tone(110 * ps, 0.62, "sawtooth", 0.34, 24);
      this._tone(65 * ps, 0.50, "sine", 0.30, 22, 0.05);
    }

    playBossMetalHit() {
      this._tone(980, 0.08, "triangle", 0.13, 420, 0, true);
      this._noise(0.05, 0.09, "highpass", 2400, 1.4);
    }

    playD5wAlert() {
      // High-visibility triple-chirp alert when D5W's pistol indicator light flashes!
      this._tone(1180, 0.06, "square", 0.09, 1480, 0, true);
      this._tone(1480, 0.06, "square", 0.09, 1760, 0.08, true);
      this._tone(1760, 0.07, "square", 0.08, 1980, 0.16, true);
    }

    playD5wPistol() {
      const ps = this.bulletTimeActive ? 0.65 : 1.0;
      this._noise(0.09, 0.22, "bandpass", 2150 * ps, 0.9);
      this._tone(360 * ps, 0.065, "sawtooth", 0.16, 95);
    }

    playBatteryLaunch() {
      const ps = this.bulletTimeActive ? 0.65 : 1.0;
      // Mechanical pneumatic eject + electric charge hum
      this._tone(220 * ps, 0.22, "triangle", 0.22, 540 * ps);
      this._noise(0.18, 0.24, "bandpass", 920 * ps, 1.1);
      this._tone(780 * ps, 0.14, "sine", 0.12, 340 * ps, 0.06);
    }

    playBatteryExplosion() {
      const ps = this.bulletTimeActive ? 0.65 : 1.0;
      // Crackling EMP / lithium battery burst
      this._noise(0.55, 0.44, "bandpass", 880 * ps, 0.8);
      this._tone(160 * ps, 0.48, "sawtooth", 0.28, 34);
      this._tone(920 * ps, 0.24, "square", 0.11, 140 * ps, 0.02);
    }
  }

  global.NoirAudio = NoirAudio;
})(window);
