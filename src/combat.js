import * as THREE from 'three';

const WEAPONS = [
  { type: 'gun', name: 'Assault Rifle', damage: 24, rate: 8, magazine: 90, reserve: Infinity, reloadTime: 900 },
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
    return WEAPONS[this.meleeIndex];
  }

  createViewModel() {
    const group = new THREE.Group();
    const gun = new THREE.Group();
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x202b31, metalness: .8, roughness: .26 });
    const carbineDarkMetal = new THREE.MeshStandardMaterial({ color: 0x37444b, metalness: .52, roughness: .38 });
    const recess = new THREE.MeshStandardMaterial({ color: 0x101a20, metalness: .24, roughness: .52 });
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
    const sidearmRed = new THREE.MeshStandardMaterial({ color: 0x9f2029, metalness: .68, roughness: .3 });
    const sidearmBrightRed = new THREE.MeshStandardMaterial({
      color: 0xff3945,
      emissive: 0xb80e20,
      emissiveIntensity: 1.15,
      metalness: .42,
      roughness: .26
    });
    const sidearmBlack = new THREE.MeshStandardMaterial({ color: 0x11171b, metalness: .48, roughness: .58 });
    const sidearmEdge = new THREE.MeshStandardMaterial({ color: 0x566168, metalness: .78, roughness: .28 });
    const sidearmBox = (size, position, material, rotation = [0, 0, 0]) =>
      box(sidearm, size, position, material, rotation);

    // A compact red armored slide wraps the dark receiver and forward barrel.
    sidearmBox([.22, .17, .57], [.32, -.235, -.59], sidearmRed);
    sidearmBox([.18, .07, .46], [.32, -.145, -.63], sidearmBlack);
    sidearmBox([.235, .035, .34], [.32, -.185, -.68], sidearmBrightRed);
    sidearmBox([.17, .025, .24], [.32, -.157, -.66], sidearmRed);
    const sidearmBarrel = new THREE.Mesh(new THREE.CylinderGeometry(.04, .05, .32, 12), sidearmEdge);
    sidearmBarrel.rotation.x = Math.PI / 2;
    sidearmBarrel.position.set(.32, -.25, -.99);
    sidearm.add(sidearmBarrel);

    const sidearmMuzzle = new THREE.Mesh(new THREE.TorusGeometry(.046, .012, 8, 16), sidearmBrightRed);
    sidearmMuzzle.position.set(.32, -.25, -1.15);
    sidearm.add(sidearmMuzzle);
    const sidearmBore = new THREE.Mesh(new THREE.CircleGeometry(.032, 12), sidearmBlack);
    sidearmBore.position.set(.32, -.25, -1.157);
    sidearm.add(sidearmBore);

    // Shallow side vents, a serrated top rail, and a compact optic define the upper housing.
    for (let i = 0; i < 4; i++) {
      sidearmBox([.014, .022, .075], [.438, -.2, -.82 + i * .065], sidearmBlack, [0, 0, -.18]);
    }
    sidearmBox([.1, .025, .44], [.32, -.105, -.63], sidearmEdge);
    for (let i = 0; i < 6; i++) {
      sidearmBox([.075, .018, .035], [.32, -.083, -.43 - i * .07], brightSilver);
    }
    sidearmBox([.13, .075, .13], [.32, -.045, -.52], sidearmBlack);
    sidearmBox([.095, .035, .08], [.32, .01, -.52], sidearmRed);
    sidearmBox([.07, .012, .04], [.32, .032, -.52], sidearmBrightRed);

    // The stippled grip angles back from the trigger and is wrapped in raised traction ribs.
    sidearmBox([.15, .34, .18], [.32, -.49, -.34], sidearmBlack, [0, 0, -.2]);
    for (let i = 0; i < 5; i++) {
      sidearmBox([.16, .018, .17], [.32, -.36 - i * .055, -.34], sidearmEdge, [0, 0, -.2]);
    }
    for (let i = 0; i < 3; i++) {
      sidearmBox([.012, .018, .12], [.405, -.4 - i * .065, -.34], sidearmRed, [0, 0, -.2]);
    }

    const sidearmGuard = new THREE.CatmullRomCurve3([
      new THREE.Vector3(.425, -.32, -.4),
      new THREE.Vector3(.425, -.43, -.43),
      new THREE.Vector3(.425, -.47, -.3),
      new THREE.Vector3(.425, -.42, -.2),
      new THREE.Vector3(.425, -.32, -.22)
    ]);
    sidearm.add(new THREE.Mesh(new THREE.TubeGeometry(sidearmGuard, 20, .012, 6, false), sidearmEdge));
    sidearmBox([.018, .1, .025], [.4, -.39, -.31], sidearmBrightRed, [0, 0, .18]);

    const sidearmAccent = new THREE.PointLight(0xff2638, .38, .55, 2);
    sidearmAccent.position.set(.45, -.22, -.65);
    sidearm.add(sidearmAccent);
    sidearm.scale.setScalar(.38);
    sidearm.position.set(.34, -.13, -.78);

    gun.add(sidearm);
    gun.userData.sidearm = sidearm;

    const carbine = new THREE.Group();
    const armor = new THREE.MeshStandardMaterial({ color: 0xd7d9d6, metalness: .48, roughness: .4 });
    const armorEdge = new THREE.MeshStandardMaterial({ color: 0xf0f1ed, metalness: .42, roughness: .32 });
    const coreMetal = new THREE.MeshStandardMaterial({ color: 0x9ca7aa, metalness: .88, roughness: .22 });
    const glow = new THREE.MeshStandardMaterial({
      color: 0x9beeff,
      emissive: 0x47d7ff,
      emissiveIntensity: 1.5,
      metalness: .25,
      roughness: .24
    });

    const beamYZ = (parent, x, start, end, width, depth, material) => {
      const dy = end[0] - start[0];
      const dz = end[1] - start[1];
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(depth, width, Math.hypot(dy, dz)), material);
      mesh.position.set(x, (start[0] + end[0]) / 2, (start[1] + end[1]) / 2);
      mesh.rotation.x = Math.atan2(-dy, dz);
      parent.add(mesh);
      return mesh;
    };

    const line = (points, radius, material) => {
      const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      carbine.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, radius, 6, false), material));
    };

    // The reinforced skeletal stock leaves a clear opening behind the receiver.
    for (const x of [.235, .405]) {
      beamYZ(carbine, x, [-.08, .03], [-.07, .43], .075, .065, armorEdge);
      beamYZ(carbine, x, [-.46, .03], [-.38, .29], .075, .065, armor);
      beamYZ(carbine, x, [-.38, .29], [-.13, .43], .075, .065, armorEdge);
    }
    box(carbine, [.24, .43, .1], [.32, -.255, .43], carbineDarkMetal);
    box(carbine, [.19, .32, .035], [.32, -.25, .375], recess);
    beamYZ(carbine, .32, [-.45, .04], [-.1, .34], .045, .14, brightSilver);

    // A deep chassis supports broad pale armor and the exposed energy assembly.
    box(carbine, [.24, .46, 1.62], [.32, -.29, -.68], carbineDarkMetal);
    box(carbine, [.018, .29, .82], [.32, -.29, -.69], recess);

    const receiverShape = new THREE.Shape();
    receiverShape.moveTo(0, .14);
    receiverShape.lineTo(.1, .22);
    receiverShape.lineTo(.3, .22);
    receiverShape.lineTo(.42, .16);
    receiverShape.lineTo(1.27, .18);
    receiverShape.lineTo(1.46, .11);
    receiverShape.lineTo(1.55, .05);
    receiverShape.lineTo(1.55, -.11);
    receiverShape.lineTo(1.42, -.19);
    receiverShape.lineTo(1.16, -.2);
    receiverShape.lineTo(.62, -.21);
    receiverShape.lineTo(.48, -.16);
    receiverShape.lineTo(.14, -.16);
    receiverShape.lineTo(0, -.08);
    receiverShape.closePath();

    const coreOpening = new THREE.Path();
    coreOpening.moveTo(.39, .105);
    coreOpening.lineTo(.95, .12);
    coreOpening.lineTo(1.08, .055);
    coreOpening.lineTo(1.08, -.055);
    coreOpening.lineTo(.96, -.12);
    coreOpening.lineTo(.4, -.115);
    coreOpening.lineTo(.34, -.045);
    coreOpening.lineTo(.34, .05);
    coreOpening.closePath();
    receiverShape.holes.push(coreOpening);

    const receiverPanelGeometry = new THREE.ExtrudeGeometry(receiverShape, {
      depth: .045,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: .009,
      bevelThickness: .009,
      steps: 1
    });
    receiverPanelGeometry.rotateY(Math.PI / 2);
    for (const x of [.405, .19]) {
      const panel = new THREE.Mesh(receiverPanelGeometry, armor);
      panel.position.set(x, -.29, .12);
      carbine.add(panel);
    }

    // A long fluted metal core fills the receiver window.
    const core = new THREE.Mesh(new THREE.CylinderGeometry(.115, .115, .66, 16), coreMetal);
    core.rotation.x = Math.PI / 2;
    core.position.set(.32, -.29, -.69);
    carbine.add(core);
    for (let i = 0; i < 8; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(.114, .026, 8, 16), armorEdge);
      rib.position.set(.32, -.29, -.4 - i * .083);
      carbine.add(rib);
    }
    for (const z of [-.31, -1.07]) {
      const endCap = new THREE.Mesh(new THREE.ConeGeometry(.12, .17, 12), coreMetal);
      endCap.rotation.x = z < -.5 ? -Math.PI / 2 : Math.PI / 2;
      endCap.position.set(.32, -.29, z);
      carbine.add(endCap);
    }
    box(carbine, [.028, .035, .48], [.433, -.29, -.69], blueMetal);

    // Cyan channels, circular status nodes, and angled vent slots sit on the side plates.
    for (const sideX of [.465, .205]) {
      line([
        [sideX, -.36, -1.37],
        [sideX, -.48, -1.22],
        [sideX, -.49, -.96],
        [sideX, -.43, -.83],
        [sideX, -.42, -.31],
        [sideX, -.33, -.12],
        [sideX, -.27, -.08]
      ], .009, glow);
      line([
        [sideX, -.08, -1.39],
        [sideX, -.055, -.44],
        [sideX, -.09, -.12]
      ], .008, glow);

      for (const [y, z] of [[-.27, -.23], [-.28, .02], [-.27, -1.28]]) {
        const node = new THREE.Mesh(new THREE.TorusGeometry(.043, .012, 8, 18), armorEdge);
        node.rotation.y = Math.PI / 2;
        node.position.set(sideX, y, z);
        carbine.add(node);
        const lamp = new THREE.Mesh(new THREE.CircleGeometry(.025, 12), glow);
        lamp.rotation.y = Math.PI / 2;
        lamp.position.set(sideX + (sideX > .3 ? .012 : -.012), y, z);
        carbine.add(lamp);
      }

      for (let i = 0; i < 4; i++) {
        box(carbine, [.018, .018, .17], [sideX, -.1, -1.12 + i * .07], carbineDarkMetal, [0, 0, -.55]);
      }
    }

    for (const z of [-.22, -.04, -1.32]) {
      const fastener = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .025, 10), coreMetal);
      fastener.rotation.z = Math.PI / 2;
      fastener.position.set(.47, -.16, z);
      carbine.add(fastener);
      box(carbine, [.012, .006, .03], [.485, -.16, z], recess);
    }

    // Top rail, sight blocks, and raised armor ridges establish the rifle's long upper edge.
    box(carbine, [.15, .045, 1.5], [.32, -.025, -.68], carbineDarkMetal);
    for (let i = 0; i < 14; i++) {
      box(carbine, [.105, .025, .035], [.32, .01, -.04 - i * .105], armorEdge);
    }
    box(carbine, [.12, .1, .12], [.32, .045, -.12], carbineDarkMetal);
    box(carbine, [.1, .12, .13], [.32, .055, -1.25], armorEdge);
    box(carbine, [.06, .04, .08], [.32, .12, -1.25], blueMetal);

    // The armored muzzle and short exposed barrel emerge from an integrated dark handguard.
    box(carbine, [.22, .23, .64], [.32, -.48, -1.13], recess);
    for (let i = 0; i < 7; i++) {
      box(carbine, [.235, .027, .045], [.32, -.585, -.88 - i * .075], carbineDarkMetal);
    }
    box(carbine, [.24, .26, .15], [.32, -.29, -1.53], armorEdge);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.061, .07, .5, 14), carbineDarkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(.32, -.29, -1.58);
    carbine.add(barrel);
    const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(.075, .018, 8, 16), glow);
    muzzleRing.position.set(.32, -.29, -1.82);
    carbine.add(muzzleRing);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(.085, .075, .12, 12), coreMetal);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(.32, -.29, -1.83);
    carbine.add(muzzle);
    const bore = new THREE.Mesh(new THREE.CircleGeometry(.048, 12), recess);
    bore.position.set(.32, -.29, -1.895);
    carbine.add(bore);

    // A rearward-angled, grooved grip and open trigger guard replace the boxy lower shapes.
    beamYZ(carbine, .32, [-.48, -.04], [-.9, .18], .2, .17, carbineDarkMetal);
    for (let i = 0; i < 4; i++) {
      beamYZ(carbine, .42, [-.57 - i * .065, .005 + i * .035], [-.59 - i * .065, .075 + i * .035], .025, .025, armorEdge);
    }
    const guardCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(.445, -.39, -.28),
      new THREE.Vector3(.445, -.55, -.3),
      new THREE.Vector3(.445, -.59, -.2),
      new THREE.Vector3(.445, -.57, -.035),
      new THREE.Vector3(.445, -.42, -.01)
    ]);
    carbine.add(new THREE.Mesh(new THREE.TubeGeometry(guardCurve, 24, .014, 7, false), armorEdge));
    beamYZ(carbine, .405, [-.43, -.24], [-.53, -.21], .025, .025, coreMetal);

    const accentLight = new THREE.PointLight(0x42dfff, .65, .95, 2);
    accentLight.position.set(.48, -.29, -.68);
    carbine.add(accentLight);

    carbine.scale.setScalar(.52);
    carbine.rotation.y = Math.PI / 4;
    carbine.position.set(.34, -.13, -.90);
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
      if (event.code === 'Digit3') this.cycleGrenade();
      if (event.code === 'KeyV') this.cycleWeapon();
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
    if (category === 'grenade') return;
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
    }
    this.updateHud();
  }

  cycleGrenade() {
    if (this.player.holstered) return;
    this.grenadeIndex = this.grenadeIndex === 6 ? 4 : this.grenadeIndex + 1;
    this.updateHud();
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
    const grenade = WEAPONS[this.grenadeIndex];
    document.getElementById('weapon-name').textContent = weapon.name;
    const detail = document.getElementById('weapon-detail');
    if (weapon.type === 'gun') {
      const reserve = Number.isFinite(this.gunReserve[this.gunIndex])
        ? this.gunReserve[this.gunIndex]
        : '∞';
      detail.innerHTML = this.reloadingGuns.has(this.gunIndex)
        ? `<small>RELOADING &nbsp;|&nbsp; ${grenade.name} &nbsp; 3 CYCLE &nbsp; F THROW</small>`
        : `${this.gunAmmo[this.gunIndex]} <small>/ ${reserve} &nbsp; R RELOAD &nbsp;|&nbsp; ${grenade.name} &nbsp; 3 CYCLE &nbsp; F THROW</small>`;
    } else {
      detail.innerHTML = `<small>LEFT CLICK ATTACK &nbsp; V CYCLE &nbsp;|&nbsp; ${grenade.name} &nbsp; 3 CYCLE &nbsp; F THROW</small>`;
    }
  }
}
