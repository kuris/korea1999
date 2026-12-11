(function (global) {
  'use strict';

  function KoreaAudio(src) {
    this.src = src;
    this.audio = null;
    this.unlocked = false;
    this.muted = false;
    this.volume = 0.45;
    this.lastSfxAt = {};
  }

  KoreaAudio.prototype.unlock = function () {
    if (this.unlocked) return;
    this.unlocked = true;
    if (!this.audio) {
      this.audio = new Audio(this.src);
      this.audio.loop = true;
      this.audio.volume = this.muted ? 0 : this.volume;
    }
    this.audio.play().catch(function () {
      // Browser autoplay restriction or missing file before generation
    });
  };

  KoreaAudio.prototype.setVolume = function (val01) {
    this.volume = Math.max(0, Math.min(1, val01));
    if (this.audio && !this.muted) {
      this.audio.volume = this.volume;
    }
  };

  KoreaAudio.prototype.toggleMute = function () {
    this.muted = !this.muted;
    if (this.audio) {
      this.audio.muted = this.muted;
      this.audio.volume = this.muted ? 0 : this.volume;
    }
    return this.muted;
  };

  KoreaAudio.prototype.playSfx = function (name, volScale) {
    if (!this.unlocked || this.muted || this.volume <= 0) return;
    var now = performance.now();
    var minGap = name === 'type' ? 65 : name === 'smoke' ? 350 : 120;
    if (now - (this.lastSfxAt[name] || -Infinity) < minGap) return;
    this.lastSfxAt[name] = now;

    var fx = new Audio('assets/audio/sfx_' + name + '.ogg');
    fx.volume = Math.max(0, Math.min(1, this.volume * (volScale || 1.15)));
    fx.play().catch(function () {});
  };

  global.KoreaAudio = KoreaAudio;
})(window);
