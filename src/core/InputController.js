import * as THREE from 'three';

/**
 * Modular keyboard, mouse drag/wheel, and mobile touch joystick/button controller.
 * Cleanly separates input event handling from rendering and physics.
 */
export class InputController {
  constructor(options = {}) {
    this.canvas = options.canvas || null;
    this.keys = {};
    this.touchJoy = { x: 0, y: 0 };
    this.isDragging = false;
    this.lastMouse = { x: 0, y: 0 };
    this.callbacks = options;
    this._bound = false;
  }

  bind() {
    if (this._bound || typeof window === 'undefined') return;
    this._bound = true;

    window.addEventListener('pointerdown', () => this.callbacks.onPointerEngage?.());

    window.addEventListener('keydown', (e) => {
      this.callbacks.onPointerEngage?.();
      if ((e.key === 'Escape' || e.code === 'Escape') && this.callbacks.isStarted?.()) {
        this.callbacks.onEscape?.();
        return;
      }
      if (document.activeElement && document.activeElement.tagName === 'INPUT') {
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
      }
      if (document.activeElement && document.activeElement.tagName === 'BUTTON') {
        document.activeElement.blur();
      }
      this.keys[e.code] = true;
      if (!this.callbacks.isStarted?.()) return;
      if (e.repeat && ['KeyF', 'KeyE', 'KeyV', 'KeyM', 'KeyR', 'KeyH', 'Tab', 'KeyG'].includes(e.code)) return;

      this.callbacks.onActionKey?.(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    if (this.canvas) {
      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      this.canvas.addEventListener('mousedown', (e) => {
        if (e.button === 0 || e.button === 2) {
          this.isDragging = true;
          this.lastMouse = { x: e.clientX, y: e.clientY };
        }
      });
      window.addEventListener('mouseup', () => {
        this.isDragging = false;
      });
      window.addEventListener('mousemove', (e) => {
        if (!this.isDragging || !this.callbacks.isStarted?.()) return;
        const dx = e.clientX - this.lastMouse.x;
        const dy = e.clientY - this.lastMouse.y;
        this.lastMouse = { x: e.clientX, y: e.clientY };
        this.callbacks.onCameraDrag?.(dx, dy);
      });
      this.canvas.addEventListener(
        'touchstart',
        (e) => {
          if (e.touches.length === 1 && !e.target.closest?.('#touch-controls')) {
            this.lastMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
          }
        },
        { passive: true }
      );
      this.canvas.addEventListener(
        'touchmove',
        (e) => {
          if (!this.callbacks.isStarted?.() || e.touches.length !== 1 || e.target.closest?.('#touch-controls')) return;
          const dx = e.touches[0].clientX - this.lastMouse.x;
          const dy = e.touches[0].clientY - this.lastMouse.y;
          this.lastMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
          this.callbacks.onCameraDrag?.(dx * 1.15, dy * 1.15);
        },
        { passive: true }
      );
      this.canvas.addEventListener(
        'wheel',
        (e) => {
          this.callbacks.onCameraZoom?.(e.deltaY);
        },
        { passive: true }
      );
    }

    const joyZone = typeof document !== 'undefined' ? document.getElementById('touch-joystick-zone') : null;
    const knob = typeof document !== 'undefined' ? document.getElementById('joystick-knob') : null;
    if (joyZone && knob) {
      const updateJoy = (clientX, clientY) => {
        const rect = joyZone.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const maxR = rect.width / 2 - 16;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const d = Math.hypot(dx, dy);
        if (d > maxR) {
          dx = (dx / d) * maxR;
          dy = (dy / d) * maxR;
        }
        knob.style.left = `${40 + dx}px`;
        knob.style.top = `${40 + dy}px`;
        this.touchJoy.x = dx / maxR;
        this.touchJoy.y = -dy / maxR;
      };
      joyZone.addEventListener('touchstart', (e) => {
        e.preventDefault();
        updateJoy(e.touches[0].clientX, e.touches[0].clientY);
      });
      joyZone.addEventListener('touchmove', (e) => {
        e.preventDefault();
        updateJoy(e.touches[0].clientX, e.touches[0].clientY);
      });
      joyZone.addEventListener('touchend', () => {
        knob.style.left = '40px';
        knob.style.top = '40px';
        this.touchJoy.x = 0;
        this.touchJoy.y = 0;
      });
    }

    if (typeof document !== 'undefined') {
      document.querySelectorAll('.t-btn').forEach((btn) => {
        const pressBtn = (e) => {
          e.preventDefault();
          const code = btn.dataset.key;
          this.keys[code] = true;
          this.callbacks.onTouchAction?.(code);
        };
        const releaseBtn = () => {
          this.keys[btn.dataset.key] = false;
        };
        btn.addEventListener('touchstart', pressBtn);
        btn.addEventListener('mousedown', pressBtn);
        btn.addEventListener('touchend', releaseBtn);
        btn.addEventListener('mouseup', releaseBtn);
        btn.addEventListener('mouseleave', releaseBtn);
      });
    }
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
        jump: false,
        joyX: 0,
        joyY: 0,
      };
    }
    return {
      forward: Boolean(this.keys.KeyW || this.keys.ArrowUp || this.touchJoy.y > 0.25),
      backward: Boolean(this.keys.KeyS || this.keys.ArrowDown || this.touchJoy.y < -0.25),
      left: Boolean(this.keys.KeyA || this.keys.ArrowLeft || this.touchJoy.x < -0.25),
      right: Boolean(this.keys.KeyD || this.keys.ArrowRight || this.touchJoy.x > 0.25),
      brake: Boolean(this.keys.Space),
      sprint: Boolean(this.keys.ShiftLeft || this.keys.ShiftRight),
      crouch: Boolean(this.keys.KeyC || this.keys.ControlLeft),
      up: Boolean(this.keys.KeyE || this.keys.Space || this.keys.ShiftLeft || this.keys.ShiftRight),
      jump: Boolean(this.keys.Space),
      down: Boolean(this.keys.KeyQ || this.keys.KeyC || this.keys.ControlLeft),
      joyX: THREE.MathUtils.clamp(this.touchJoy.x, -1, 1),
      joyY: THREE.MathUtils.clamp(this.touchJoy.y, -1, 1),
    };
  }
}
