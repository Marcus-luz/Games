export class TouchControls {
  constructor(inputManager, callbacks = {}) {
    this.input = inputManager;
    this.callbacks = callbacks;

    this.root = document.getElementById('mobileControls');
    this.lookZone = document.getElementById('touchLookZone');
    this.joyBase = document.getElementById('joyBase');
    this.joyKnob = document.getElementById('joyKnob');

    this.btnSprint = document.getElementById('btnMobSprint');
    this.btnInteract = document.getElementById('btnMobInteract');
    this.btnStun = document.getElementById('btnMobStun');
    this.btnFlashlight = document.getElementById('btnMobFlashlight');
    this.btnShoot = document.getElementById('btnMobShoot');

    this.enabled = false;
    this.sprintActive = false;

    this.joyTouchId = null;
    this.joyCenterX = 0;
    this.joyCenterY = 0;
    this.joyMaxRadius = 46;

    this.lookTouchId = null;
    this.lastLookX = 0;
    this.lastLookY = 0;
    this.lookSensitivity = 0.0048;

    this._bindEvents();
  }

  _bindEvents() {
    if (this.joyBase) {
      this.joyBase.addEventListener('touchstart', (e) => this._onJoyStart(e), { passive: false });
      this.joyBase.addEventListener('touchmove', (e) => this._onJoyMove(e), { passive: false });
      this.joyBase.addEventListener('touchend', (e) => this._onJoyEnd(e), { passive: false });
      this.joyBase.addEventListener('touchcancel', (e) => this._onJoyEnd(e), { passive: false });
    }

    if (this.lookZone) {
      this.lookZone.addEventListener('touchstart', (e) => this._onLookStart(e), { passive: false });
      this.lookZone.addEventListener('touchmove', (e) => this._onLookMove(e), { passive: false });
      this.lookZone.addEventListener('touchend', (e) => this._onLookEnd(e), { passive: false });
      this.lookZone.addEventListener('touchcancel', (e) => this._onLookEnd(e), { passive: false });
    }

    this._bindActionButton(this.btnSprint, () => {
      this.sprintActive = !this.sprintActive;
      this.input.setTouchSprint(this.sprintActive);
      this.btnSprint?.classList.toggle('active', this.sprintActive);
    });

    this._bindActionButton(this.btnInteract, () => {
      this.callbacks.onInteract?.();
    });

    this._bindActionButton(this.btnStun, () => {
      this.callbacks.onStun?.();
    });

    this._bindActionButton(this.btnFlashlight, () => {
      this.callbacks.onFlashlight?.();
    });

    this._bindActionButton(this.btnShoot, () => {
      this.callbacks.onShoot?.();
    });
  }

  _bindActionButton(el, handler) {
    if (!el) return;
    let handledByTouch = false;

    el.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        handledByTouch = true;
        if (!this.enabled) return;
        handler();
      },
      { passive: false }
    );

    el.addEventListener('click', (e) => {
      if (handledByTouch) {
        handledByTouch = false;
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (!this.enabled) return;
      handler();
    });
  }

  setVisible(visible) {
    this.enabled = Boolean(visible);
    if (this.root) {
      this.root.classList.toggle('hidden', !this.enabled);
    }
    if (!this.enabled) {
      this.reset();
    }
  }

  reset() {
    this.joyTouchId = null;
    this.lookTouchId = null;
    this.sprintActive = false;
    this.input.setTouchMove(0, 0);
    this.input.setTouchSprint(false);
    this.btnSprint?.classList.remove('active');
    if (this.joyKnob) {
      this.joyKnob.style.transform = 'translate(-50%, -50%)';
    }
  }

  _onJoyStart(e) {
    if (!this.enabled) return;
    e.preventDefault();
    e.stopPropagation();
    if (this.joyTouchId !== null) return;

    const touch = e.changedTouches[0];
    if (!touch) return;
    this.joyTouchId = touch.identifier;

    const rect = this.joyBase.getBoundingClientRect();
    this.joyCenterX = rect.left + rect.width / 2;
    this.joyCenterY = rect.top + rect.height / 2;
    this.joyMaxRadius = Math.max(32, rect.width * 0.38);

    this._updateJoystickFromPoint(touch.clientX, touch.clientY);
  }

  _onJoyMove(e) {
    if (!this.enabled || this.joyTouchId === null) return;
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.joyTouchId) {
        this._updateJoystickFromPoint(t.clientX, t.clientY);
        break;
      }
    }
  }

  _onJoyEnd(e) {
    if (this.joyTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.joyTouchId) {
        this.joyTouchId = null;
        this.input.setTouchMove(0, 0);
        if (this.joyKnob) {
          this.joyKnob.style.transform = 'translate(-50%, -50%)';
        }
        break;
      }
    }
  }

  _updateJoystickFromPoint(clientX, clientY) {
    const dx = clientX - this.joyCenterX;
    const dy = clientY - this.joyCenterY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.joyMaxRadius);
    const angle = Math.atan2(dy, dx);

    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;

    if (this.joyKnob) {
      this.joyKnob.style.transform = `translate(calc(-50% + ${ox.toFixed(1)}px), calc(-50% + ${oy.toFixed(1)}px))`;
    }

    const norm = clamped / this.joyMaxRadius;
    if (norm < 0.12) {
      this.input.setTouchMove(0, 0);
      return;
    }

    const right = ox / this.joyMaxRadius;
    const forward = -oy / this.joyMaxRadius;
    this.input.setTouchMove(forward, right);
  }

  _onLookStart(e) {
    if (!this.enabled) return;
    e.preventDefault();
    if (this.lookTouchId !== null) return;

    const touch = e.changedTouches[0];
    if (!touch) return;
    this.lookTouchId = touch.identifier;
    this.lastLookX = touch.clientX;
    this.lastLookY = touch.clientY;
  }

  _onLookMove(e) {
    if (!this.enabled || this.lookTouchId === null) return;
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.lookTouchId) {
        const dx = Math.max(-140, Math.min(140, t.clientX - this.lastLookX));
        const dy = Math.max(-140, Math.min(140, t.clientY - this.lastLookY));
        this.lastLookX = t.clientX;
        this.lastLookY = t.clientY;
        this.input.addLookDelta(dx * this.lookSensitivity, dy * this.lookSensitivity);
        break;
      }
    }
  }

  _onLookEnd(e) {
    if (this.lookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.lookTouchId) {
        this.lookTouchId = null;
        break;
      }
    }
  }
}
