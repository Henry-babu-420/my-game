import * as THREE from 'three';

/**
 * Modular keyboard, mouse drag/wheel, and mobile multitouch joystick/button controller.
 * Cleanly separates input event handling from rendering and physics, with full listener cleanup.
 */
export class InputController {
  constructor(options = {}) {
    this.canvas = options.canvas || null;
    this.keys = {};
    this._shiftHeld = false;
    this.mouseFire = { left: false, right: false };
    this._mouseDragDist = 0;
    this.touchJoy = { x: 0, y: 0 };
    this.isDragging = false;
    this.lastMouse = { x: 0, y: 0 };
    this.callbacks = options;
    this._bound = false;
    this._cleanups = [];
    this._joyTouchId = null;
    this._camTouchId = null;
  }

  _listen(target, type, fn, opts) {
    if (!target || typeof target.addEventListener !== 'function') return;
    target.addEventListener(type, fn, opts);
    this._cleanups.push(() => target.removeEventListener(type, fn, opts));
  }

  resetAllInputs() {
    for (const k of Object.keys(this.keys)) {
      this.keys[k] = false;
    }
    this._shiftHeld = false;
    this.isDragging = false;
    this._joyTouchId = null;
    this._camTouchId = null;
    this.touchJoy.x = 0;
    this.touchJoy.y = 0;
    const knob = typeof document !== 'undefined' ? document.getElementById('joystick-knob') : null;
    if (knob) {
      knob.style.left = '38px';
      knob.style.top = '38px';
    }
  }

  bind() {
    if (this._bound || typeof window === 'undefined') return;
    this._bound = true;

    this._listen(window, 'pointerdown', () => this.callbacks.onPointerEngage?.());
    this._listen(window, 'blur', () => this.resetAllInputs());
    if (typeof document !== 'undefined') {
      this._listen(document, 'visibilitychange', () => {
        if (document.hidden) this.resetAllInputs();
      });
    }

    this._listen(window, 'keydown', (e) => {
      this.callbacks.onPointerEngage?.();
      this._shiftHeld = Boolean(e.shiftKey);
      if ((e.key === 'Escape' || e.code === 'Escape') && this.callbacks.isStarted?.()) {
        this.callbacks.onEscape?.();
        return;
      }
      if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) {
        if (e.key === 'Enter' && document.activeElement.id === 'chat-input') {
          this.callbacks.onChatEnter?.();
        } else if (e.key === 'Enter' && document.activeElement.id === 'dlg-input') {
          const inp = document.getElementById('dlg-input');
          if (inp && inp.value.trim()) {
            const msg = inp.value.trim();
            inp.value = '';
            this.callbacks.onDialogueEnter?.(msg);
          }
        }
        return;
      }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
        e.preventDefault();
      } else if (e.shiftKey && (e.code === 'KeyE' || e.key?.toLowerCase() === 'e')) {
        e.preventDefault();
      }
      if (document.activeElement && document.activeElement.tagName === 'BUTTON') {
        document.activeElement.blur();
      }
      this.keys[e.code] = true;
      if (e.key && e.key.toLowerCase() === 'e') this.keys.KeyE = true;
      if (!this.callbacks.isStarted?.()) return;
      if (e.repeat && ['KeyF', 'KeyE', 'KeyV', 'KeyM', 'KeyR', 'KeyH', 'Tab', 'KeyG'].includes(e.code)) return;

      this.callbacks.onActionKey?.(e.code);
    });

    this._listen(window, 'keyup', (e) => {
      this._shiftHeld = Boolean(e.shiftKey);
      this.keys[e.code] = false;
      if (e.key && e.key.toLowerCase() === 'e') this.keys.KeyE = false;
    });

    if (this.canvas) {
      this._listen(this.canvas, 'contextmenu', (e) => e.preventDefault());
      this._listen(this.canvas, 'mousedown', (e) => {
        if (e.button === 0 || e.button === 2) {
          this.isDragging = true;
          this._mouseDragDist = 0;
          this.lastMouse = { x: e.clientX, y: e.clientY };
          if (e.button === 0) this.mouseFire.left = true;
          if (e.button === 2) this.mouseFire.right = true;
        }
      });
      this._listen(window, 'mouseup', (e) => {
        this.isDragging = false;
        if (e.button === 0) this.mouseFire.left = false;
        if (e.button === 2) {
          this.mouseFire.right = false;
          if (this._mouseDragDist < 8 && this.callbacks.isStarted?.()) {
            this.callbacks.onActionKey?.('RightClick');
          }
        }
      });
      this._listen(window, 'mousemove', (e) => {
        if (!this.isDragging || !this.callbacks.isStarted?.()) return;
        const dx = e.clientX - this.lastMouse.x;
        const dy = e.clientY - this.lastMouse.y;
        this._mouseDragDist += Math.hypot(dx, dy);
        this.lastMouse = { x: e.clientX, y: e.clientY };
        this.callbacks.onCameraDrag?.(dx, dy);
      });
      this._listen(
        this.canvas,
        'touchstart',
        (e) => {
          for (const t of e.changedTouches) {
            if (this._camTouchId === null) {
              this._camTouchId = t.identifier;
              this.lastMouse = { x: t.clientX, y: t.clientY };
              break;
            }
          }
        },
        { passive: true }
      );
      this._listen(
        this.canvas,
        'touchmove',
        (e) => {
          if (!this.callbacks.isStarted?.() || this._camTouchId === null) return;
          for (const t of e.changedTouches) {
            if (t.identifier === this._camTouchId) {
              const dx = t.clientX - this.lastMouse.x;
              const dy = t.clientY - this.lastMouse.y;
              this.lastMouse = { x: t.clientX, y: t.clientY };
              this.callbacks.onCameraDrag?.(dx * 1.15, dy * 1.15);
              break;
            }
          }
        },
        { passive: true }
      );
      const clearCamTouch = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this._camTouchId) this._camTouchId = null;
        }
      };
      this._listen(this.canvas, 'touchend', clearCamTouch, { passive: true });
      this._listen(this.canvas, 'touchcancel', clearCamTouch, { passive: true });
      this._listen(
        this.canvas,
        'wheel',
        (e) => {
          this.callbacks.onCameraZoom?.(e.deltaY);
        },
        { passive: true }
      );
    }
  }

  unbind() {
    while (this._cleanups.length) {
      const fn = this._cleanups.pop();
      try { fn(); } catch (_) {}
    }
    this._bound = false;
    this.resetAllInputs();
  }

  isStealthMoving() {
    return (
      Math.abs(this.touchJoy.x) > 0.1 ||
      Math.abs(this.touchJoy.y) > 0.1 ||
      this.keys.KeyW ||
      this.keys.KeyS ||
      this.keys.KeyA ||
      this.keys.KeyD ||
      this.keys.ArrowUp ||
      this.keys.ArrowDown
    );
  }

  getMovementInput(modalOpen = false) {
    if (modalOpen) {
      return {
        forward: false,
        backward: false,
        left: false,
        right: false,
        brake: false,
        sprint: false,
        crouch: false,
        up: false,
        down: false,
        flyUp: false,
        flyDown: false,
        jump: false,
        joyX: 0,
        joyY: 0,
      };
    }
    const spaceHeld = Boolean(this.keys.Space);
    const shiftHeld = Boolean(this.keys.ShiftLeft || this.keys.ShiftRight || this._shiftHeld);
    const eHeld = Boolean(this.keys.KeyE);
    const qHeld = Boolean(this.keys.KeyQ);
    const cOrCtrl = Boolean(this.keys.KeyC || this.keys.ControlLeft);
    return {
      forward: Boolean(this.keys.KeyW || this.keys.ArrowUp || this.touchJoy.y > 0.25),
      backward: Boolean(this.keys.KeyS || this.keys.ArrowDown || this.touchJoy.y < -0.25),
      left: Boolean(this.keys.KeyA || this.keys.ArrowLeft || this.touchJoy.x < -0.25),
      right: Boolean(this.keys.KeyD || this.keys.ArrowRight || this.touchJoy.x > 0.25),
      brake: spaceHeld,
      sprint: shiftHeld,
      shiftBoost: shiftHeld,
      fireCannon: Boolean(spaceHeld || (this.mouseFire.left && this._mouseDragDist < 8)),
      boost: eHeld,
      crouch: cOrCtrl,
      up: Boolean(spaceHeld || shiftHeld || eHeld),
      down: Boolean(qHeld || cOrCtrl),
      flyUp: Boolean(spaceHeld || shiftHeld || eHeld),
      flyDown: Boolean(qHeld || cOrCtrl),
      jump: spaceHeld,
      joyX: THREE.MathUtils.clamp(this.touchJoy.x, -1, 1),
      joyY: THREE.MathUtils.clamp(this.touchJoy.y, -1, 1),
    };
  }
}
