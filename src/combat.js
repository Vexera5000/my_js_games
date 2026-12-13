import * as THREE from 'three';

const WEAPONS = [
  { type: 'gun', name: 'Carbine', damage: 24, rate: 8, magazine: 30, reserve: 120 },
  { type: 'gun', name: 'Pulse Sidearm', damage: 38, rate: 3, magazine: 12, reserve: 48 },
  { type: 'sword', name: 'Plasma Sword', damage: 48, range: 2.5 },
  { type: 'knife', name: 'Combat Knife', damage: 32, range: 1.8 },
  { type: 'grenade', name: 'Frag Grenade', damage: 80, color: 0xa2c866 },
  { type: 'grenade', name: 'Pulse Grenade', damage: 52, color: 0x63d9ff },
  { type: 'grenade', name: 'Smoke Grenade', damage: 0, color: 0xb8c3c6 }
];

export class Combat {
  constructor(scene, camera, player, targets) {
    this.scene = scene;
    this.camera = camera;
    this.player = player;
    this.targets = targets;
    this.weaponType = 'gun';
    this.gunIndex = 0;
    this.meleeIndex = 2;
    this.grenadeIndex = 4;
    this.gunAmmo = [30, 12];
    this.gunReserve = [120, 48];
    this.lastAttack = 0;
    this.projectiles = [];
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 100;
    this.viewModel = this.createViewModel();
    this.camera.add(this.viewModel);
    this.scene.add(this.camera);
    this.setupInput();
    this.updateHud();
  }

  get currentWeapon() {
    if (this.weaponType === 'gun') return WEAPONS[this.gunIndex];
    if (this.weaponType === 'sword' || this.weaponType === 'knife') return WEAPONS[this.meleeIndex];
    return WEAPONS[this.grenadeIndex];
  }

  createViewModel() {
    const group = new THREE.Group();
    const gun = new THREE.Group();
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x202b31, metalness: .8, roughness: .26 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(.17, .16, .62), darkMetal);
    body.position.set(.32, -.28, -.58);
    gun.add(body);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.035, .045, .32, 10), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(.32, -.25, -.98);
    gun.add(barrel);
    group.add(gun);
    group.userData.gun = gun;

    const sword = new THREE.Group();
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(.045, .055, .96),
      new THREE.MeshStandardMaterial({ color: 0xbdeeff, emissive: 0x2588a8, emissiveIntensity: .8, metalness: .9, roughness: .16 })
    );
    blade.position.set(.34, -.22, -.72);
    sword.add(blade);
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(.2, .07, .12), darkMetal);
    hilt.position.set(.34, -.23, -.28);
    sword.add(hilt);
    group.add(sword);
    group.userData.sword = sword;

    const knife = new THREE.Group();
    const knifeBlade = new THREE.Mesh(new THREE.ConeGeometry(.075, .52, 4), new THREE.MeshStandardMaterial({ color: 0xd8e8ec, metalness: .9, roughness: .15 }));
    knifeBlade.rotation.x = Math.PI / 2;
    knifeBlade.position.set(.34, -.24, -.58);
    knife.add(knifeBlade);
    group.add(knife);
    group.userData.knife = knife;
    return group;
  }

  setupInput() {
    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      if (event.code === 'Digit1') this.selectCategory('gun');
      if (event.code === 'Digit2') this.selectCategory('sword');
      if (event.code === 'Digit3') this.selectCategory('grenade');
      if (event.code === 'KeyV') this.cycleWeapon();
      if (event.code === 'KeyG') this.cycleGrenade();
      if (event.code === 'KeyR') this.reload();
      if (event.code === 'KeyF') this.throwGrenade();
    });
    window.addEventListener('mousedown', (event) => {
      if (event.button === 0 && document.pointerLockElement && !this.player.interaction) this.attack();
    });
    window.addEventListener('holster-change', () => this.updateHud());
  }

  selectCategory(category) {
    if (this.player.holstered || this.player.interaction) return;
    this.weaponType = category;
    this.updateHud();
  }

  cycleWeapon() {
    if (this.player.holstered) return;
    if (this.weaponType === 'gun') {
      this.gunIndex = (this.gunIndex + 1) % 2;
    } else if (this.weaponType === 'sword' || this.weaponType === 'knife') {
      this.meleeIndex = this.meleeIndex === 2 ? 3 : 2;
      this.weaponType = WEAPONS[this.meleeIndex].type;
    } else {
      this.cycleGrenade();
      return;
    }
    this.updateHud();
  }

  cycleGrenade() {
    if (this.player.holstered) return;
    this.grenadeIndex = this.grenadeIndex === 6 ? 4 : this.grenadeIndex + 1;
    if (this.weaponType === 'grenade') this.updateHud();
  }

  attack() {
    if (this.player.holstered || this.player.interaction) return;
    if (this.weaponType === 'gun') this.fire();
    else if (this.weaponType === 'sword' || this.weaponType === 'knife') this.melee();
  }

  castAtTargets(range = 100) {
    this.raycaster.far = range;
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const hit = this.raycaster.intersectObjects(this.targets, true)
      .find((intersection) => intersection.object.userData.damageable);
    return hit?.object.userData.damageable ?? null;
  }

  fire() {
    const now = performance.now();
    const gun = WEAPONS[this.gunIndex];
    if (now - this.lastAttack < 1000 / gun.rate) return;
    if (this.gunAmmo[this.gunIndex] <= 0) {
      this.reload();
      return;
    }
    this.lastAttack = now;
    this.gunAmmo[this.gunIndex]--;
    this.viewModel.position.z = .08;
    setTimeout(() => { this.viewModel.position.z = 0; }, 65);
    const target = this.castAtTargets();
    if (target) this.applyDamage(target, gun.damage);
    this.updateHud();
  }

  melee() {
    const weapon = this.currentWeapon;
    const now = performance.now();
    if (now - this.lastAttack < 520) return;
    this.lastAttack = now;
    this.viewModel.rotation.x = -.55;
    this.viewModel.rotation.y = weapon.type === 'knife' ? -.28 : .34;
    setTimeout(() => {
      this.viewModel.rotation.set(0, 0, 0);
    }, 210);
    const target = this.castAtTargets(weapon.range);
    if (target) this.applyDamage(target, weapon.damage);
  }

  applyDamage(target, amount) {
    if (target.userData.health <= 0) return;
    target.userData.health = Math.max(0, target.userData.health - amount);
    const flash = document.getElementById('hit-flash');
    flash.classList.add('visible');
    setTimeout(() => flash.classList.remove('visible'), 90);
    target.traverse((part) => {
      if (!part.material?.color) return;
      const original = part.material.color.clone();
      part.material.color.set(0xffffff);
      setTimeout(() => part.material.color.copy(original), 100);
    });
    if (target.userData.health === 0) {
      target.userData.health = target.userData.maxHealth;
      target.userData.respawnAt = performance.now() + 700;
      target.visible = false;
      setTimeout(() => {
        target.visible = true;
      }, 700);
    }
  }

  reload() {
    if (this.weaponType !== 'gun') return;
    const capacity = this.gunIndex === 0 ? 30 : 12;
    const needed = capacity - this.gunAmmo[this.gunIndex];
    const amount = Math.min(needed, this.gunReserve[this.gunIndex]);
    this.gunAmmo[this.gunIndex] += amount;
    this.gunReserve[this.gunIndex] -= amount;
    this.updateHud();
  }

  throwGrenade() {
    if (this.player.holstered || this.player.interaction) return;
    this.weaponType = 'grenade';
    const grenadeData = WEAPONS[this.grenadeIndex];
    const grenade = new THREE.Mesh(
      new THREE.SphereGeometry(.13, 14, 10),
      new THREE.MeshStandardMaterial({ color: grenadeData.color, emissive: grenadeData.color, emissiveIntensity: .12, metalness: .4 })
    );
    grenade.position.copy(this.camera.position);
    const direction = this.camera.getWorldDirection(new THREE.Vector3());
    grenade.userData.velocity = direction.multiplyScalar(10).add(new THREE.Vector3(0, 3.8, 0));
    grenade.userData.fuse = 2.1;
    grenade.userData.damage = grenadeData.damage;
    grenade.userData.color = grenadeData.color;
    grenade.castShadow = true;
    this.scene.add(grenade);
    this.projectiles.push(grenade);
    this.updateHud();
  }

  update(dt) {
    const held = !this.player.holstered && !this.player.interaction;
    this.viewModel.visible = held;
    this.viewModel.userData.gun.visible = this.weaponType === 'gun';
    this.viewModel.userData.sword.visible = this.weaponType === 'sword';
    this.viewModel.userData.knife.visible = this.weaponType === 'knife';

    for (const grenade of [...this.projectiles]) {
      grenade.userData.fuse -= dt;
      grenade.userData.velocity.y -= 9.8 * dt;
      grenade.position.addScaledVector(grenade.userData.velocity, dt);
      if (grenade.position.y < .13) {
        grenade.position.y = .13;
        grenade.userData.velocity.y = Math.abs(grenade.userData.velocity.y) * .34;
        grenade.userData.velocity.x *= .75;
        grenade.userData.velocity.z *= .75;
      }
      if (grenade.userData.fuse <= 0) this.detonate(grenade);
    }
  }

  detonate(grenade) {
    const center = grenade.position.clone();
    const burst = new THREE.Mesh(
      new THREE.SphereGeometry(.35, 16, 12),
      new THREE.MeshBasicMaterial({ color: grenade.userData.color, transparent: true, opacity: .8 })
    );
    burst.position.copy(center);
    this.scene.add(burst);
    const started = performance.now();
    const finish = () => {
      const progress = Math.min(1, (performance.now() - started) / 300);
      burst.scale.setScalar(1 + progress * 7);
      burst.material.opacity = .8 * (1 - progress);
      if (progress < 1) requestAnimationFrame(finish);
      else {
        this.scene.remove(burst);
        burst.geometry.dispose();
        burst.material.dispose();
      }
    };
    requestAnimationFrame(finish);
    if (grenade.userData.damage > 0) {
      for (const target of this.targets) {
        if (target.visible && target.position.distanceTo(center) < 4.2) this.applyDamage(target, grenade.userData.damage);
      }
    }
    this.scene.remove(grenade);
    grenade.geometry.dispose();
    grenade.material.dispose();
    this.projectiles = this.projectiles.filter((item) => item !== grenade);
  }

  updateHud() {
    const weapon = this.currentWeapon;
    document.getElementById('weapon-name').textContent = weapon.name;
    const detail = document.getElementById('weapon-detail');
    if (weapon.type === 'gun') {
      detail.innerHTML = `${this.gunAmmo[this.gunIndex]} <small>/ ${this.gunReserve[this.gunIndex]} &nbsp; R RELOAD</small>`;
    } else if (weapon.type === 'grenade') {
      detail.innerHTML = '<small>F THROW &nbsp; G TYPE</small>';
    } else {
      detail.innerHTML = '<small>LEFT CLICK ATTACK &nbsp; V CYCLE</small>';
    }
  }
}
