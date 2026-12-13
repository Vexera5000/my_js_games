import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

export class Player {
  constructor(scene, camera, canvas, roomBounds) {
    this.scene = scene;
    this.camera = camera;
    this.canvas = canvas;
    this.bounds = roomBounds;
    this.position = new THREE.Vector3(0, 0, 10);
    this.yaw = 0;
    this.pitch = 0;
    this.velocityY = 0;
    this.grounded = true;
    this.crouched = false;
    this.sprinting = false;
    this.aiming = false;
    this.holstered = false;
    this.interaction = null;
    this.interactionYaw = 0;
    this.interactionPitch = 0;
    this.keys = new Set();
    this.cameraLook = new THREE.Vector3();
    this.health = 100;

    this.character = new THREE.Group();
    const armor = new THREE.MeshStandardMaterial({ color: 0x405e6b, roughness: .52, metalness: .25 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(.38, 1.05, 6, 10), armor);
    body.position.y = 1.05;
    body.castShadow = true;
    this.character.add(body);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(.3, 16, 12), new THREE.MeshStandardMaterial({ color: 0x78949d, metalness: .5 }));
    helmet.position.y = 1.95;
    helmet.castShadow = true;
    this.character.add(helmet);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(.42, .11, .13), new THREE.MeshBasicMaterial({ color: 0x77ddff }));
    visor.position.set(0, 1.98, -.22);
    this.character.add(visor);
    this.character.visible = false;
    scene.add(this.character);

    this.camera.rotation.order = 'YXZ';
    this.previousCameraPosition = new THREE.Vector3();
    this.setupInput();
  }

  setupInput() {
    window.addEventListener('keydown', (event) => {
      this.keys.add(event.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
      if (event.code === 'KeyQ') {
        if (this.interaction) return;
        this.holstered = !this.holstered;
        window.dispatchEvent(new CustomEvent('holster-change', { detail: this.holstered }));
      }
      if (event.code === 'Space' && this.grounded && !this.interaction) {
        this.velocityY = 7.1;
        this.grounded = false;
      }
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());

    document.addEventListener('mousemove', (event) => {
      if (document.pointerLockElement !== this.canvas) return;
      if (this.interaction) {
        this.interactionYaw -= event.movementX * .00215;
        this.interactionPitch = THREE.MathUtils.clamp(
          this.interactionPitch - event.movementY * .00215,
          -1.2,
          1.2
        );
        return;
      }
      this.yaw -= event.movementX * .00215;
      this.pitch = THREE.MathUtils.clamp(this.pitch - event.movementY * .00215, -1.48, 1.48);
    });

    window.addEventListener('mousedown', (event) => {
      if (event.button === 2) this.aiming = true;
    });
    window.addEventListener('mouseup', (event) => {
      if (event.button === 2) this.aiming = false;
    });
    window.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  get weaponDrawn() {
    return !this.holstered;
  }

  beginInteraction(station) {
    if (!this.holstered) return;
    this.interaction = station;
    const position = station.position.clone().add(new THREE.Vector3(-3.2, 2.35, 0));
    const target = station.position.clone().add(new THREE.Vector3(0, 2, 0));
    const direction = target.sub(position).normalize();
    this.interactionYaw = Math.atan2(-direction.x, -direction.z);
    this.interactionPitch = Math.asin(direction.y);
  }

  endInteraction() {
    this.interaction = null;
  }

  update(dt) {
    if (this.interaction) {
      this.updateInteractionCamera(dt);
      return;
    }

    this.crouched = this.keys.has('ControlLeft') || this.keys.has('ControlRight');
    this.sprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && !this.crouched;
    const speed = this.crouched ? 2.25 : this.sprinting ? 8.1 : 5.2;
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const direction = new THREE.Vector3();
    if (this.keys.has('KeyW')) direction.add(forward);
    if (this.keys.has('KeyS')) direction.sub(forward);
    if (this.keys.has('KeyD')) direction.add(right);
    if (this.keys.has('KeyA')) direction.sub(right);
    if (direction.lengthSq()) {
      direction.normalize().multiplyScalar(speed * dt);
      this.position.add(direction);
    }
    this.position.x = THREE.MathUtils.clamp(this.position.x, -this.bounds.x, this.bounds.x);
    this.position.z = THREE.MathUtils.clamp(this.position.z, -this.bounds.z, this.bounds.z);

    this.velocityY -= 18 * dt;
    this.position.y += this.velocityY * dt;
    if (this.position.y <= 0) {
      this.position.y = 0;
      this.velocityY = 0;
      this.grounded = true;
    }

    this.character.position.copy(this.position);
    this.character.rotation.y = this.yaw;
    this.character.visible = this.holstered;

    const eye = this.position.clone().add(new THREE.Vector3(0, this.crouched ? 1.08 : 1.68, 0));
    if (this.holstered) {
      const offset = new THREE.Vector3(0, this.crouched ? 1.45 : 1.9, 4.3).applyAxisAngle(UP, this.yaw);
      const target = this.position.clone().add(new THREE.Vector3(0, 1.15, 0));
      this.camera.position.lerp(this.position.clone().add(offset), 1 - Math.exp(-7 * dt));
      this.cameraLook.lerp(target, 1 - Math.exp(-9 * dt));
      this.camera.lookAt(this.cameraLook);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 76, 8, dt);
      this.camera.updateProjectionMatrix();
    } else {
      this.camera.position.lerp(eye, 1 - Math.exp(-20 * dt));
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.aiming ? 54 : 76, 10, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  updateInteractionCamera(dt) {
    const station = this.interaction;
    const target = station.position.clone().add(new THREE.Vector3(0, 2, 0));
    const position = station.position.clone().add(new THREE.Vector3(-3.2, 2.35, 0));
    this.camera.position.lerp(position, 1 - Math.exp(-5 * dt));
    this.camera.rotation.set(this.interactionPitch, this.interactionYaw, 0, 'YXZ');
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 52, 7, dt);
    this.camera.updateProjectionMatrix();
  }
}
