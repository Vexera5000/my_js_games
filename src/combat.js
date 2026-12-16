import * as THREE from 'three';

const WEAPONS = [
  { type: 'gun', name: 'Carbine', damage: 24, rate: 8, magazine: 90, reserve: Infinity, reloadTime: 900 },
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
    this.gunAmmo = [90, 12];
    this.gunReserve = [Infinity, 48];
    this.reloadingGuns = new Set();
    this.carbineTriggerHeld = false;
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
    const carbineDarkMetal = new THREE.MeshStandardMaterial({ color: 0x37444b, metalness: .52, roughness: .38 });
    const recess = new THREE.MeshStandardMaterial({ color: 0x101a20, metalness: .24, roughness: .52 });
    const silver = new THREE.MeshStandardMaterial({ color: 0xaebbc2, metalness: .54, roughness: .36 });
    const brightSilver = new THREE.MeshStandardMaterial({ color: 0xd0d8dc, metalness: .48, roughness: .32 });
    const blueMetal = new THREE.MeshStandardMaterial({
      color: 0x1684bd,
      emissive: 0x0871c5,
      emissiveIntensity: .8,
      metalness: .42,
      roughness: .32
    });

    const box = (parent, size, position, material, rotation = [0, 0, 0]) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
      mesh.position.set(...position);
      mesh.rotation.set(...rotation);
      parent.add(mesh);
      return mesh;
    };

    const sidearm = new THREE.Group();
    box(sidearm, [.17, .16, .62], [.32, -.28, -.58], darkMetal);
    const sidearmBarrel = new THREE.Mesh(new THREE.CylinderGeometry(.035, .045, .32, 10), darkMetal);
    sidearmBarrel.rotation.x = Math.PI / 2;
    sidearmBarrel.position.set(.32, -.25, -.98);
    sidearm.add(sidearmBarrel);
    gun.add(sidearm);
    gun.userData.sidearm = sidearm;

    const carbine = new THREE.Group();

    // Rear rails and a distinct buttplate form an open stock behind the receiver.
    for (const x of [.235, .405]) {
      box(carbine, [.055, .052, .66], [x, -.085, .035], silver);
      box(carbine, [.055, .052, .66], [x, -.49, .035], carbineDarkMetal);
      box(carbine, [.045, .34, .05], [x, -.285, .36], brightSilver);
      box(carbine, [.065, .075, .12], [x, -.285, -.285], carbineDarkMetal);
    }
    box(carbine, [.21, .075, .075], [.32, -.285, .36], silver);
    box(carbine, [.16, .055, .12], [.32, -.12, -.18], brightSilver);
    box(carbine, [.16, .055, .12], [.32, -.45, -.18], silver);

    // A longer chassis and layered armor form the rifle's central receiver.
    box(carbine, [.22, .23, .84], [.32, -.285, -.62], carbineDarkMetal);
    box(carbine, [.025, .14, .62], [.42, -.285, -.62], recess);
    const receiverShape = new THREE.Shape();
    receiverShape.moveTo(0, .07);
    receiverShape.lineTo(.1, .12);
    receiverShape.lineTo(.6, .12);
    receiverShape.lineTo(.7, .06);
    receiverShape.lineTo(.66, -.095);
    receiverShape.lineTo(.1, -.12);
    receiverShape.lineTo(0, -.07);
    receiverShape.closePath();

    const mechanismOpening = new THREE.Path();
    mechanismOpening.moveTo(.2, -.055);
    mechanismOpening.lineTo(.5, -.055);
    mechanismOpening.lineTo(.55, .035);
    mechanismOpening.lineTo(.2, .045);
    mechanismOpening.closePath();
    receiverShape.holes.push(mechanismOpening);

    const receiverPanelGeometry = new THREE.ExtrudeGeometry(receiverShape, {
      depth: .045,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: .008,
      bevelThickness: .008,
      steps: 1
    });
    receiverPanelGeometry.rotateY(Math.PI / 2);
    const receiverPanel = new THREE.Mesh(receiverPanelGeometry, brightSilver);
    receiverPanel.position.set(.435, -.285, -.27);
    carbine.add(receiverPanel);

    // The mechanism sits behind the open armor window, against its dark recessed backing.
    box(carbine, [.012, .032, .28], [.405, -.285, -.64], blueMetal);
    box(carbine, [.018, .014, .3], [.405, -.25, -.64], silver);
    box(carbine, [.018, .014, .3], [.405, -.32, -.64], silver);

    const gear = new THREE.Mesh(
      new THREE.TorusGeometry(.052, .011, 7, 18),
      brightSilver
    );
    gear.position.set(.445, -.285, -.49);
    gear.rotation.y = Math.PI / 2;
    carbine.add(gear);
    const gearHub = new THREE.Mesh(new THREE.CylinderGeometry(.019, .019, .035, 10), blueMetal);
    gearHub.rotation.z = Math.PI / 2;
    gearHub.position.set(.43, -.285, -.49);
    carbine.add(gearHub);

    const actuator = new THREE.Mesh(new THREE.CylinderGeometry(.028, .028, .15, 10), silver);
    actuator.rotation.z = Math.PI / 2;
    actuator.position.set(.43, -.285, -.84);
    carbine.add(actuator);
    box(carbine, [.035, .018, .035], [.41, -.285, -.93], blueMetal);
    box(carbine, [.035, .018, .035], [.41, -.285, -.75], brightSilver);

    // Raised armor plates, sight rail, and compact optic define the rifle's top line.
    box(carbine, [.17, .055, .84], [.32, -.125, -.62], silver);
    for (let i = 0; i < 5; i++) {
      box(carbine, [.11, .018, .045], [.32, -.088, -.98 + i * .12], brightSilver);
    }
    box(carbine, [.14, .065, .18], [.32, -.045, -.62], carbineDarkMetal);
    box(carbine, [.095, .075, .12], [.32, .005, -.62], silver);
    box(carbine, [.055, .035, .07], [.32, .005, -.62], blueMetal);
    box(carbine, [.13, .07, .14], [.32, -.135, -.96], brightSilver, [0, 0, -.12]);

    // Extended forward barrel, substantial sleeve, and illuminated muzzle collars.
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.052, .067, .84, 12), carbineDarkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(.32, -.285, -1.34);
    carbine.add(barrel);
    const barrelSleeve = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, .32, 12), silver);
    barrelSleeve.rotation.x = Math.PI / 2;
    barrelSleeve.position.set(.32, -.285, -1.11);
    carbine.add(barrelSleeve);
    for (const z of [-1.64, -1.96]) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(.058, .058, .025, 12), blueMetal);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(.32, -.285, z);
      carbine.add(collar);
    }
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(.078, .07, .14, 8), carbineDarkMetal);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(.32, -.285, -2.08);
    carbine.add(muzzle);
    box(carbine, [.14, .035, .11], [.32, -.285, -2.08], silver);
    box(carbine, [.09, .018, .12], [.32, -.235, -2.08], blueMetal);

    // Angled grip, ribbed magazine, and a visible trigger/guard assembly.
    box(carbine, [.15, .3, .16], [.35, -.535, -.32], carbineDarkMetal, [0, 0, .16]);
    for (let i = 0; i < 4; i++) {
      box(carbine, [.157, .018, .145], [.35, -.445 - i * .055, -.32], silver, [0, 0, .16]);
    }
    box(carbine, [.145, .23, .19], [.32, -.55, -.57], carbineDarkMetal, [0, 0, -.08]);
    for (let i = 0; i < 4; i++) {
      box(carbine, [.15, .018, .2], [.32, -.49 - i * .05, -.57], silver);
    }
    const guardCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(.205, -.385, -.31),
      new THREE.Vector3(.19, -.46, -.31),
      new THREE.Vector3(.215, -.535, -.31),
      new THREE.Vector3(.39, -.535, -.31),
      new THREE.Vector3(.425, -.49, -.31),
      new THREE.Vector3(.415, -.39, -.31)
    ]);
    carbine.add(new THREE.Mesh(new THREE.TubeGeometry(guardCurve, 24, .012, 6, false), silver));
    box(carbine, [.018, .105, .02], [.315, -.45, -.32], brightSilver, [0, 0, -.18]);

    const accentLight = new THREE.PointLight(0x168cff, .38, .8, 2);
    accentLight.position.set(.46, -.285, -.51);
    carbine.add(accentLight);

    carbine.scale.setScalar(.46);
    carbine.rotation.y = -.85 + Math.PI / 4;
    carbine.position.set(-.05, -.09, -.85);
    gun.add(carbine);
    gun.userData.carbine = carbine;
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
      if (event.button !== 0 || !document.pointerLockElement || this.player.interaction) return;
      this.carbineTriggerHeld = this.weaponType === 'gun' && this.gunIndex === 0;
      this.attack();
    });
    window.addEventListener('mouseup', (event) => {
      if (event.button === 0) this.carbineTriggerHeld = false;
    });
    window.addEventListener('blur', () => { this.carbineTriggerHeld = false; });
    document.addEventListener('pointerlockchange', () => {
      if (!document.pointerLockElement) this.carbineTriggerHeld = false;
    });
    window.addEventListener('holster-change', () => {
      this.carbineTriggerHeld = false;
      this.updateHud();
    });
  }

  selectCategory(category) {
    if (this.player.holstered || this.player.interaction) return;
    this.carbineTriggerHeld = false;
    this.weaponType = category;
    this.updateHud();
  }

  cycleWeapon() {
    if (this.player.holstered) return;
    this.carbineTriggerHeld = false;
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
    const gunIndex = this.gunIndex;
    const gun = WEAPONS[gunIndex];
    if (this.reloadingGuns.has(gunIndex)) return;
    if (now - this.lastAttack < 1000 / gun.rate) return;
    if (this.gunAmmo[gunIndex] <= 0) {
      this.carbineTriggerHeld = false;
      this.reload();
      return;
    }
    this.lastAttack = now;
    this.gunAmmo[gunIndex]--;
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
    const gunIndex = this.gunIndex;
    if (this.reloadingGuns.has(gunIndex)) return;
    const weapon = WEAPONS[gunIndex];
    const needed = weapon.magazine - this.gunAmmo[gunIndex];
    const reserve = this.gunReserve[gunIndex];
    const amount = Number.isFinite(reserve) ? Math.min(needed, reserve) : needed;
    if (amount <= 0) return;

    if (weapon.reloadTime) {
      this.carbineTriggerHeld = false;
      this.reloadingGuns.add(gunIndex);
      this.updateHud();
      window.setTimeout(() => {
        this.gunAmmo[gunIndex] += amount;
        if (Number.isFinite(reserve)) this.gunReserve[gunIndex] -= amount;
        this.reloadingGuns.delete(gunIndex);
        this.updateHud();
      }, weapon.reloadTime);
      return;
    }

    this.gunAmmo[gunIndex] += amount;
    if (Number.isFinite(reserve)) this.gunReserve[gunIndex] -= amount;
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
    this.viewModel.userData.gun.userData.carbine.visible = this.gunIndex === 0;
    this.viewModel.userData.gun.userData.sidearm.visible = this.gunIndex === 1;
    this.viewModel.userData.sword.visible = this.weaponType === 'sword';
    this.viewModel.userData.knife.visible = this.weaponType === 'knife';

    if (this.carbineTriggerHeld
      && this.weaponType === 'gun'
      && this.gunIndex === 0
      && held) {
      this.fire();
    }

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
      const reserve = Number.isFinite(this.gunReserve[this.gunIndex])
        ? this.gunReserve[this.gunIndex]
        : '∞';
      detail.innerHTML = this.reloadingGuns.has(this.gunIndex)
        ? '<small>RELOADING</small>'
        : `${this.gunAmmo[this.gunIndex]} <small>/ ${reserve} &nbsp; R RELOAD</small>`;
    } else if (weapon.type === 'grenade') {
      detail.innerHTML = '<small>F THROW &nbsp; G TYPE</small>';
    } else {
      detail.innerHTML = '<small>LEFT CLICK ATTACK &nbsp; V CYCLE</small>';
    }
  }
}
