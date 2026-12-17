export class InputManager {
  constructor() {
    this.keys = new Set();
    this.justPressed = new Set();
    this.justReleased = new Set();
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onBlur = this._onBlur.bind(this);
  }

  attach() {
    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  detach() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }

  _onKeyDown(e) {
    const code = e.code;
    if (
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }
    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);
  }

  _onKeyUp(e) {
    const code = e.code;
    if (this.keys.has(code)) {
      this.justReleased.add(code);
    }
    this.keys.delete(code);
  }

  _onBlur() {
    this.keys.clear();
    this.justPressed.clear();
    this.justReleased.clear();
  }

  endFrame() {
    this.justPressed.clear();
    this.justReleased.clear();
  }

  isDown(codes) {
    for (let i = 0; i < codes.length; i++) {
      if (this.keys.has(codes[i])) return true;
    }
    return false;
  }

  wasPressed(codes) {
    for (let i = 0; i < codes.length; i++) {
      if (this.justPressed.has(codes[i])) return true;
    }
    return false;
  }

  wasReleased(codes) {
    for (let i = 0; i < codes.length; i++) {
      if (this.justReleased.has(codes[i])) return true;
    }
    return false;
  }

  get left() {
    return this.isDown(['ArrowLeft', 'KeyA']);
  }

  get right() {
    return this.isDown(['ArrowRight', 'KeyD']);
  }

  get jumpHeld() {
    return this.isDown(['Space', 'ArrowUp', 'KeyW']);
  }

  get jumpPressed() {
    return this.wasPressed(['Space', 'ArrowUp', 'KeyW']);
  }

  get jumpReleased() {
    return this.wasReleased(['Space', 'ArrowUp', 'KeyW']);
  }

  get pausePressed() {
    return this.wasPressed(['Escape', 'KeyP']);
  }

  get restartPressed() {
    return this.wasPressed(['KeyR']);
  }

  get mutePressed() {
    return this.wasPressed(['KeyM']);
  }

  get attackPressed() {
    return this.wasPressed(['KeyX', 'KeyJ', 'KeyF', 'ShiftLeft', 'ShiftRight']);
  }

  get confirmPressed() {
    return this.wasPressed(['Enter', 'Space']);
  }
}
