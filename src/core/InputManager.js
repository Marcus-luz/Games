export class InputManager {
  constructor(domElement, callbacks = {}) {
    this.domElement = domElement;
    this.callbacks = callbacks;
    this.keys = new Set();
    this.isLocked = false;
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.sensitivity = 0.0021;

    // Estado touch/mobile
    this.isTouchDevice = this._detectTouchDevice();
    this.touchForward = 0;
    this.touchRight = 0;
    this.touchSprint = false;

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onMouseMove = this._handleMouseMove.bind(this);
    this._onMouseDown = this._handleMouseDown.bind(this);
    this._onPointerLockChange = this._handlePointerLockChange.bind(this);
    this._onBlur = this._handleBlur.bind(this);
    this._onFirstTouch = this._handleFirstTouch.bind(this);
    this._onContextMenu = (e) => {
      if (this.isLocked || e.target === this.domElement) {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('blur', this._onBlur);
    window.addEventListener('contextmenu', this._onContextMenu);
    window.addEventListener('touchstart', this._onFirstTouch, { passive: true });
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
  }

  _detectTouchDevice() {
    const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
    return coarse || 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
  }

  _handleFirstTouch() {
    if (!this.isTouchDevice) {
      this.isTouchDevice = true;
      this.exitPointerLock();
      this.callbacks.onTouchModeDetected?.(true);
    }
  }

  setTouchMove(forward, right) {
    this.touchForward = Math.max(-1, Math.min(1, forward));
    this.touchRight = Math.max(-1, Math.min(1, right));
  }

  setTouchSprint(active) {
    this.touchSprint = Boolean(active);
  }

  addLookDelta(dx, dy) {
    this.mouseDeltaX += dx;
    this.mouseDeltaY += dy;
  }

  requestPointerLock() {
    // Dispositivos touch usam arraste de tela em vez de Pointer Lock
    if (this.isTouchDevice) return;
    if (document.pointerLockElement === this.domElement) return;
    try {
      const promise = this.domElement.requestPointerLock?.();
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {});
      }
    } catch {
      // Alguns navegadores bloqueiam requestPointerLock fora de gesto direto
    }
  }

  exitPointerLock() {
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // Ignora se já desbloqueado
      }
    }
  }

  consumeMouseDelta() {
    const dx = this.mouseDeltaX;
    const dy = this.mouseDeltaY;
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    return { dx, dy };
  }

  isDown(code) {
    return this.keys.has(code);
  }

  getMoveAxes() {
    let forward = this.touchForward;
    let right = this.touchRight;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) right += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) right -= 1;
    return {
      forward: Math.max(-1, Math.min(1, forward)),
      right: Math.max(-1, Math.min(1, right)),
    };
  }

  isSprinting() {
    return this.touchSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  clearKeys() {
    this.keys.clear();
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.touchForward = 0;
    this.touchRight = 0;
    this.touchSprint = false;
  }

  _handleKeyDown(e) {
    if (e.repeat) return;
    this.keys.add(e.code);

    if (e.code === 'KeyE') {
      this.callbacks.onInteract?.();
    } else if (e.code === 'KeyF') {
      this.callbacks.onFlashlight?.();
    } else if (e.code === 'KeyQ') {
      this.callbacks.onStun?.();
    } else if (e.code === 'Space') {
      this.callbacks.onSkip?.();
    } else if (e.code === 'Escape') {
      this.callbacks.onEscape?.();
    }
  }

  _handleKeyUp(e) {
    this.keys.delete(e.code);
  }

  _handleMouseMove(e) {
    if (!this.isLocked) return;
    // Filtra picos raros de movementX/Y do navegador ao entrar em pointer lock
    const mx = Math.max(-180, Math.min(180, e.movementX || 0));
    const my = Math.max(-180, Math.min(180, e.movementY || 0));
    this.mouseDeltaX += mx * this.sensitivity;
    this.mouseDeltaY += my * this.sensitivity;
  }

  _handleMouseDown(e) {
    if (this.isTouchDevice) return;
    if (e.button === 2) {
      if (this.isLocked) {
        this.callbacks.onStun?.();
      }
      return;
    }
    if (e.button !== 0) return;
    if (this.isLocked) {
      this.callbacks.onShoot?.();
    } else {
      this.callbacks.onCanvasClickUnlocked?.(e);
    }
  }

  _handlePointerLockChange() {
    this.isLocked = document.pointerLockElement === this.domElement;
    if (!this.isLocked) {
      this.clearKeys();
    }
    this.callbacks.onPointerLockChange?.(this.isLocked);
  }

  _handleBlur() {
    this.clearKeys();
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('blur', this._onBlur);
    window.removeEventListener('contextmenu', this._onContextMenu);
    window.removeEventListener('touchstart', this._onFirstTouch);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
  }
}
