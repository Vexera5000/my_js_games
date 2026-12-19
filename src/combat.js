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
    this.effects = [];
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
    sidearm.scale.setScalar(.58);
    sidearm.position.set(.62, -.13, -.78);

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
    carbine.position.set(.62, -.13, -.90);
    gun.add(carbine);
    gun.userData.carbine = carbine;
    group.add(gun);
    group.userData.gun = gun;

    const makePlanarBlade = (points, thickness, material) => {
      const shape = new THREE.Shape();
      points.forEach(([x, y], index) => {
        if (index === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      });
      shape.closePath();
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: .008,
        bevelThickness: .008,
        steps: 1
      });
      geometry.rotateX(Math.PI / 2);
      return new THREE.Mesh(geometry, material);
    };

    const longsword = new THREE.Group();
    const swordSteel = new THREE.MeshStandardMaterial({ color: 0x243443, metalness: .82, roughness: .27 });
    const swordEnergy = new THREE.MeshStandardMaterial({
      color: 0x6adfff,
      emissive: 0x168cff,
      emissiveIntensity: 1.7,
      metalness: .35,
      roughness: .22
    });
    const swordCore = new THREE.MeshStandardMaterial({
      color: 0xd4fbff,
      emissive: 0x62dfff,
      emissiveIntensity: 2.2,
      metalness: .2,
      roughness: .18
    });
    const swordGrip = new THREE.MeshStandardMaterial({ color: 0x101a22, metalness: .38, roughness: .68 });
    const bladeProfile = [
      [-.085, 0], [.085, 0], [.072, -.22], [.062, -.82],
      [.046, -1.16], [0, -1.42], [-.046, -1.16], [-.062, -.82], [-.072, -.22]
    ];
    const swordBlade = makePlanarBlade(bladeProfile, .055, swordEnergy);
    swordBlade.position.set(.34, -.2, -.51);
    longsword.add(swordBlade);
    const swordSpine = makePlanarBlade([
      [-.012, -.08], [.012, -.08], [.009, -1.13], [0, -1.34], [-.009, -1.13]
    ], .012, swordCore);
    swordSpine.position.set(.34, -.169, -.51);
    longsword.add(swordSpine);

    const swordGuard = new THREE.Group();
    box(swordGuard, [.31, .055, .075], [.34, -.2, -.53], swordSteel, [0, 0, -.18]);
    box(swordGuard, [.1, .075, .09], [.34, -.2, -.53], blueMetal, [0, 0, -.18]);
    for (const x of [.19, .49]) {
      const guardNode = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .035, 10), swordCore);
      guardNode.rotation.z = Math.PI / 2;
      guardNode.position.set(x, -.2, -.53);
      swordGuard.add(guardNode);
    }
    longsword.add(swordGuard);

    const swordGripMesh = new THREE.Mesh(new THREE.CylinderGeometry(.043, .052, .34, 10), swordGrip);
    swordGripMesh.rotation.x = Math.PI / 2;
    swordGripMesh.position.set(.34, -.2, -.31);
    longsword.add(swordGripMesh);
    for (let i = 0; i < 7; i++) {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(.046, .008, 6, 12), swordSteel);
      wrap.position.set(.34, -.2, -.45 + i * .045);
      longsword.add(wrap);
    }
    const pommel = new THREE.Mesh(new THREE.CylinderGeometry(.075, .06, .09, 8), swordSteel);
    pommel.rotation.x = Math.PI / 2;
    pommel.position.set(.34, -.2, -.095);
    longsword.add(pommel);
    const pommelLight = new THREE.Mesh(new THREE.SphereGeometry(.027, 10, 8), swordCore);
    pommelLight.position.set(.34, -.2, -.045);
    longsword.add(pommelLight);
    const longswordPose = new THREE.Group();
    longsword.position.set(-.34, .2, .31);
    longswordPose.rotation.set(Math.PI / 2, 0, -.16);
    longswordPose.position.set(.5, -.68, -.76);
    longswordPose.add(longsword);
    group.add(longswordPose);
    group.userData.sword = longswordPose;

    const knife = new THREE.Group();
    const knifeSteel = new THREE.MeshStandardMaterial({ color: 0x20282a, metalness: .88, roughness: .24 });
    const knifeBlack = new THREE.MeshStandardMaterial({ color: 0x101514, metalness: .35, roughness: .72 });
    const knifeGreen = new THREE.MeshStandardMaterial({
      color: 0x39ff68,
      emissive: 0x00d936,
      emissiveIntensity: 1.8,
      metalness: .22,
      roughness: .2
    });
    const knifeBlade = makePlanarBlade([
      [-.07, 0], [.07, 0], [.075, -.1], [.052, -.35],
      [-.005, -.62], [-.12, -.46], [-.09, -.15]
    ], .045, knifeSteel);
    knifeBlade.position.set(.34, -.22, -.48);
    knife.add(knifeBlade);
    const energizedEdge = makePlanarBlade([
      [-.058, -.12], [-.045, -.16], [-.025, -.4], [-.09, -.55], [-.075, -.38]
    ], .012, knifeGreen);
    energizedEdge.position.set(.34, -.194, -.48);
    knife.add(energizedEdge);
    const knifeHandle = new THREE.Mesh(new THREE.CylinderGeometry(.048, .058, .31, 9), knifeBlack);
    knifeHandle.rotation.x = Math.PI / 2;
    knifeHandle.position.set(.34, -.22, -.27);
    knife.add(knifeHandle);
    for (let i = 0; i < 6; i++) {
      const handleWrap = new THREE.Mesh(new THREE.TorusGeometry(.052, .008, 6, 12), knifeSteel);
      handleWrap.position.set(.34, -.22, -.39 + i * .045);
      knife.add(handleWrap);
    }
    box(knife, [.13, .045, .07], [.34, -.22, -.075], knifeSteel);
    const knifePose = new THREE.Group();
    knife.position.set(-.34, .22, .27);
    knifePose.rotation.set(Math.PI / 2, 0, -.24);
    knifePose.position.set(.53, -.68, -.74);
    knifePose.add(knife);
    group.add(knifePose);
    group.userData.knife = knifePose;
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

  createGrenadeModel(grenadeName) {
    const grenade = new THREE.Group();
    const olive = new THREE.MeshStandardMaterial({ color: 0x4b5631, metalness: .48, roughness: .62 });
    const oliveLight = new THREE.MeshStandardMaterial({ color: 0x73784b, metalness: .42, roughness: .55 });
    const charcoal = new THREE.MeshStandardMaterial({ color: 0x171b1c, metalness: .78, roughness: .32 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x697477, metalness: .86, roughness: .26 });
    const red = new THREE.MeshStandardMaterial({
      color: 0xff293a,
      emissive: 0xf00018,
      emissiveIntensity: 1.6,
      metalness: .25,
      roughness: .22
    });
    const orange = new THREE.MeshStandardMaterial({
      color: 0xff8a1f,
      emissive: 0xff4a00,
      emissiveIntensity: 1.4,
      metalness: .2,
      roughness: .2
    });
    const white = new THREE.MeshStandardMaterial({ color: 0xd9e1df, metalness: .38, roughness: .42 });
    const pink = new THREE.MeshStandardMaterial({
      color: 0xff5d9d,
      emissive: 0xff1a68,
      emissiveIntensity: 1.5,
      metalness: .2,
      roughness: .24
    });
    const box = (size, position, material, rotation = [0, 0, 0]) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
      mesh.position.set(...position);
      mesh.rotation.set(...rotation);
      grenade.add(mesh);
      return mesh;
    };
    const cylinder = (top, bottom, height, position, material, segments = 12) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, segments), material);
      mesh.position.set(...position);
      grenade.add(mesh);
      return mesh;
    };

    if (grenadeName === 'Frag Grenade') {
      const body = new THREE.Mesh(new THREE.SphereGeometry(.17, 12, 10), olive);
      body.scale.set(1, 1.12, .88);
      body.position.y = -.01;
      grenade.add(body);
      cylinder(.135, .12, .08, [0, .145, 0], charcoal);
      cylinder(.105, .105, .06, [0, .205, 0], steel);
      cylinder(.105, .105, .035, [0, -.18, 0], charcoal);

      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const radius = .148;
        box([.072, .22, .09], [
          Math.cos(angle) * radius,
          -.01,
          Math.sin(angle) * radius
        ], oliveLight, [0, -angle, .04]);
      }
      cylinder(.174, .174, .018, [0, .055, 0], red);
      for (let i = 0; i < 3; i++) {
        box([.19, .035, .055], [0, .27 + i * .035, 0], steel);
      }
      box([.05, .26, .035], [.19, .13, 0], steel, [0, 0, -.32]);
      box([.045, .23, .025], [.22, .13, .025], charcoal, [0, 0, -.32]);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.065, .009, 6, 14), steel);
      ring.position.set(.2, .28, .04);
      ring.rotation.y = Math.PI / 2;
      grenade.add(ring);
    } else if (grenadeName === 'Pulse Grenade') {
      const starShape = new THREE.Shape();
      const outerRadius = .25;
      const innerRadius = .105;
      for (let i = 0; i < 10; i++) {
        const angle = Math.PI / 2 + i * Math.PI / 5;
        const radius = i % 2 === 0 ? outerRadius : innerRadius;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (i === 0) starShape.moveTo(x, y);
        else starShape.lineTo(x, y);
      }
      starShape.closePath();
      const starGeometry = new THREE.ExtrudeGeometry(starShape, {
        depth: .1,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: .018,
        bevelThickness: .018,
        steps: 1
      });
      starGeometry.translate(0, 0, -.05);
      grenade.add(new THREE.Mesh(starGeometry, charcoal));

      const panelShape = new THREE.Shape();
      panelShape.moveTo(-.055, -.015);
      panelShape.lineTo(0, .18);
      panelShape.lineTo(.055, -.015);
      panelShape.lineTo(.018, -.055);
      panelShape.lineTo(-.018, -.055);
      panelShape.closePath();
      const panelGeometry = new THREE.ExtrudeGeometry(panelShape, { depth: .025, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 1 });
      for (let i = 0; i < 5; i++) {
        const panel = new THREE.Mesh(panelGeometry, steel);
        panel.rotation.z = (i * Math.PI * 2) / 5;
        panel.position.z = .055;
        grenade.add(panel);

        const channel = box([.025, .14, .018], [0, .13, .075], orange);
        channel.rotation.z = (i * Math.PI * 2) / 5;
      }
      const core = new THREE.Mesh(new THREE.SphereGeometry(.072, 14, 12), orange);
      core.position.z = .09;
      grenade.add(core);
      const coreLight = new THREE.PointLight(0xff6a16, .5, .7, 2);
      coreLight.position.z = .12;
      grenade.add(coreLight);
    } else {
      cylinder(.105, .105, .27, [0, -.045, 0], charcoal);
      cylinder(.105, .105, .13, [0, .155, 0], white);
      cylinder(.12, .12, .045, [0, .065, 0], charcoal);
      cylinder(.12, .12, .025, [0, -.19, 0], pink);
      cylinder(.095, .095, .045, [0, .26, 0], steel);
      cylinder(.07, .07, .04, [0, .3, 0], charcoal);
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const rivet = new THREE.Mesh(new THREE.SphereGeometry(.018, 8, 6), pink);
        rivet.position.set(Math.cos(angle) * .105, .13, Math.sin(angle) * .105);
        grenade.add(rivet);
      }
      box([.045, .22, .035], [.135, .13, 0], steel, [0, 0, -.28]);
      box([.035, .17, .025], [.15, .12, .025], charcoal, [0, 0, -.28]);
      const pullRing = new THREE.Mesh(new THREE.TorusGeometry(.055, .008, 6, 14), steel);
      pullRing.position.set(.14, .27, .035);
      pullRing.rotation.y = Math.PI / 2;
      grenade.add(pullRing);
    }

    return grenade;
  }

  throwGrenade() {
    if (this.player.holstered || this.player.interaction) return;
    const grenadeData = WEAPONS[this.grenadeIndex];
    const grenade = this.createGrenadeModel(grenadeData.name);
    grenade.position.copy(this.camera.position);
    const direction = this.camera.getWorldDirection(new THREE.Vector3());
    grenade.userData.velocity = direction.multiplyScalar(10).add(new THREE.Vector3(0, 3.8, 0));
    grenade.userData.spin = new THREE.Vector3(1.7, 2.2, 1.1);
    grenade.userData.fuse = 2.1;
    grenade.userData.damage = grenadeData.damage;
    grenade.userData.color = grenadeData.color;
    grenade.userData.grenadeName = grenadeData.name;
    grenade.castShadow = true;
    this.scene.add(grenade);
    this.projectiles.push(grenade);
    this.updateHud();
  }

  addEffectSphere(group, radius, position, color, opacity = 1, emissive = color) {
    const material = new THREE.MeshStandardMaterial({
      color,
      emissive,
      emissiveIntensity: .65,
      metalness: .08,
      roughness: .5,
      transparent: true,
      opacity,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), material);
    mesh.position.copy(position);
    group.add(mesh);
    return mesh;
  }

  addEffectRing(group, radius, color, opacity = 1, tube = .035) {
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 40), material);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    return ring;
  }

  createFragExplosion(center) {
    const group = new THREE.Group();
    group.position.copy(center);
    const core = this.addEffectSphere(group, .65, new THREE.Vector3(), 0xffd24a, .95, 0xff8a00);
    const shell = this.addEffectSphere(group, 1, new THREE.Vector3(), 0xff5b12, .48, 0xff3300);
    const ring = this.addEffectRing(group, 1, 0xffa52b, .9, .045);
    const dust = [];
    const sparks = [];
    for (let i = 0; i < 12; i++) {
      const direction = new THREE.Vector3(Math.random() - .5, Math.random() - .25, Math.random() - .5).normalize();
      const puff = this.addEffectSphere(group, .24 + Math.random() * .28, direction.clone().multiplyScalar(.18), 0x33271d, .7, 0x33271d);
      dust.push({ type: 'dust', mesh: puff, velocity: direction.multiplyScalar(1.2 + Math.random() * 1.5), baseScale: .7 + Math.random() * .8 });
    }
    for (let i = 0; i < 16; i++) {
      const direction = new THREE.Vector3(Math.random() - .5, Math.random() - .35, Math.random() - .5).normalize();
      const spark = this.addEffectSphere(group, .035 + Math.random() * .025, direction.clone().multiplyScalar(.12), 0xffef9a, 1, 0xff7a00);
      sparks.push({ type: 'spark', mesh: spark, velocity: direction.multiplyScalar(2.5 + Math.random() * 3) });
    }
    this.scene.add(group);
    this.effects.push({ type: 'frag', group, age: 0, duration: 1.8, core, shell, ring, dust, sparks });
  }

  createPulseExplosion(center) {
    const group = new THREE.Group();
    group.position.copy(center);
    const flash = this.addEffectSphere(group, .8, new THREE.Vector3(), 0xffe6a0, .9, 0xff7800);
    const shell = this.addEffectSphere(group, 1, new THREE.Vector3(), 0xff7b1c, .35, 0xff5000);
    const distortion = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffd49a, transparent: true, opacity: .22, wireframe: true, depthWrite: false })
    );
    group.add(distortion);
    const rings = [
      this.addEffectRing(group, 1, 0xffb33e, .95, .04),
      this.addEffectRing(group, 1, 0xff6419, .8, .025),
      this.addEffectRing(group, 1, 0xffd27a, .7, .018)
    ];
    rings[1].rotation.set(.6, 0, .35);
    rings[2].rotation.set(-.45, .3, -.25);
    const particles = [];
    for (let i = 0; i < 28; i++) {
      const angle = Math.random() * Math.PI * 2;
      const y = Math.random() * 2 - 1;
      const direction = new THREE.Vector3(Math.cos(angle), y, Math.sin(angle)).normalize();
      const particle = this.addEffectSphere(group, .025 + Math.random() * .035, direction.clone().multiplyScalar(.2), 0xffdb83, 1, 0xff6a00);
      particles.push({ mesh: particle, velocity: direction.multiplyScalar(2 + Math.random() * 4) });
    }
    this.scene.add(group);
    this.effects.push({ type: 'pulse', group, age: 0, duration: 1.35, flash, shell, distortion, rings, particles });
  }

  createSmokeCloud(center) {
    const group = new THREE.Group();
    group.position.copy(center);
    const puffs = [];
    for (let i = 0; i < 38; i++) {
      const direction = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 1.4 - .3, Math.random() * 2 - 1).normalize();
      const distance = Math.random() * 3.4;
      const radius = .5 + Math.random() * .55;
      const alpha = .42 + Math.random() * .2;
      const puff = this.addEffectSphere(group, radius, direction.clone().multiplyScalar(distance * .16), 0x030405, alpha, 0x030405);
      puff.material.depthWrite = false;
      puffs.push({
        mesh: puff,
        offset: direction.multiplyScalar(distance),
        radius,
        alpha,
        drift: .018 + Math.random() * .025
      });
    }
    this.scene.add(group);
    this.effects.push({ type: 'smoke', group, age: 0, duration: 30, puffs });
  }

  updateEffects(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const effect = this.effects[i];
      effect.age += dt;
      const progress = Math.min(effect.age / effect.duration, 1);

      if (effect.type === 'frag') {
        effect.core.scale.setScalar(.2 + progress * 3.4);
        effect.shell.scale.setScalar(.35 + progress * 4.4);
        effect.ring.scale.setScalar(.25 + progress * 5.2);
        effect.core.material.opacity = .95 * (1 - progress);
        effect.shell.material.opacity = .48 * (1 - progress);
        effect.ring.material.opacity = .9 * (1 - progress);
        for (const particle of [...effect.dust, ...effect.sparks]) {
          particle.mesh.position.addScaledVector(particle.velocity, dt);
          particle.velocity.y -= (particle.type === 'dust' ? .45 : .9) * dt;
          particle.mesh.material.opacity = Math.max(0, 1 - progress);
          if (particle.baseScale) particle.mesh.scale.setScalar(1 + progress * particle.baseScale);
        }
      } else if (effect.type === 'pulse') {
        effect.flash.scale.setScalar(.15 + progress * 2.8);
        effect.shell.scale.setScalar(.25 + progress * 5.4);
        effect.distortion.scale.setScalar(.35 + progress * 6.2);
        effect.flash.material.opacity = .9 * (1 - progress);
        effect.shell.material.opacity = .35 * (1 - progress);
        effect.distortion.material.opacity = .22 * (1 - progress);
        for (let ringIndex = 0; ringIndex < effect.rings.length; ringIndex++) {
          const ring = effect.rings[ringIndex];
          ring.scale.setScalar(.25 + progress * (5.8 + ringIndex * .7));
          ring.material.opacity = (1 - progress) * (.95 - ringIndex * .12);
        }
        for (const particle of effect.particles) {
          particle.mesh.position.addScaledVector(particle.velocity, dt);
          particle.mesh.material.opacity = 1 - progress;
        }
      } else {
        const expansion = .24 + Math.min(effect.age / 4, 1) * .76;
        const fade = effect.age < 24 ? 1 : Math.max(0, (30 - effect.age) / 6);
        for (const puff of effect.puffs) {
          puff.mesh.position.set(
            puff.offset.x * expansion,
            puff.offset.y * expansion + effect.age * puff.drift,
            puff.offset.z * expansion
          );
          const growth = 1 + Math.min(effect.age / 4, 1) * .28;
          puff.mesh.scale.setScalar(growth);
          puff.mesh.material.opacity = puff.alpha * fade;
        }
      }

      if (effect.age >= effect.duration) {
        this.disposeEffectGroup(effect.group);
        this.effects.splice(i, 1);
      }
    }
  }

  disposeEffectGroup(group) {
    const geometries = new Set();
    const materials = new Set();
    group.traverse((object) => {
      if (object.geometry) geometries.add(object.geometry);
      if (Array.isArray(object.material)) object.material.forEach((material) => materials.add(material));
      else if (object.material) materials.add(object.material);
    });
    this.scene.remove(group);
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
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
      grenade.rotation.x += grenade.userData.spin.x * dt;
      grenade.rotation.y += grenade.userData.spin.y * dt;
      grenade.rotation.z += grenade.userData.spin.z * dt;
      if (grenade.position.y < .13) {
        grenade.position.y = .13;
        grenade.userData.velocity.y = Math.abs(grenade.userData.velocity.y) * .34;
        grenade.userData.velocity.x *= .75;
        grenade.userData.velocity.z *= .75;
      }
      if (grenade.userData.fuse <= 0) this.detonate(grenade);
    }
    this.updateEffects(dt);
  }

  detonate(grenade) {
    const center = grenade.position.clone();
    if (grenade.userData.grenadeName === 'Frag Grenade') this.createFragExplosion(center);
    else if (grenade.userData.grenadeName === 'Pulse Grenade') this.createPulseExplosion(center);
    else this.createSmokeCloud(center);
    if (grenade.userData.damage > 0) {
      for (const target of this.targets) {
        if (target.visible && target.position.distanceTo(center) < 4.2) this.applyDamage(target, grenade.userData.damage);
      }
    }
    this.disposeEffectGroup(grenade);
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
