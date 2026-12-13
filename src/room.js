import * as THREE from 'three';

const material = (color, roughness = 0.65, metalness = 0.15) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

export function createRoom(scene) {
  const targets = [];
  const puzzles = [];
  const room = new THREE.Group();
  scene.add(room);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 30), material(0x202c33, 0.92));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  room.add(floor);

  const wallMat = material(0x303d44, 0.82, 0.22);
  const walls = [
    [0, 4, -15, 36, 8, .45],
    [0, 4, 15, 36, 8, .45],
    [-18, 4, 0, .45, 8, 30],
    [18, 4, 0, .45, 8, 30]
  ];
  for (const [x, y, z, w, h, d] of walls) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    wall.position.set(x, y, z);
    wall.receiveShadow = true;
    wall.castShadow = true;
    room.add(wall);
  }

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(36, 30), material(0x1a242a, .86, .3));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 8;
  room.add(ceiling);

  const grid = new THREE.GridHelper(36, 36, 0x426071, 0x2d3b42);
  grid.position.y = .012;
  room.add(grid);

  const trims = new THREE.Group();
  for (const z of [-14.6, 14.6]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(35.5, .15, .16), material(0x527080, .4, .75));
    beam.position.set(0, .12, z);
    trims.add(beam);
  }
  for (const x of [-17.6, 17.6]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(.16, .15, 29.5), material(0x527080, .4, .75));
    beam.position.set(x, .12, 0);
    trims.add(beam);
  }
  room.add(trims);

  addRange(room, targets);
  addDummy(room, targets);
  addPuzzleStations(room, puzzles);
  addRoomLights(scene, room);

  return { targets, puzzles, bounds: { x: 17.3, z: 14.3 } };
}

function addRange(room, targets) {
  const deckMat = material(0x4c5a60, .4, .7);
  const rangeLabel = createLabel('SHOOTING RANGE  /  TARGETS', '#8ee2ff');
  rangeLabel.position.set(-5.4, 2.2, -14.73);
  room.add(rangeLabel);

  for (let i = 0; i < 5; i++) {
    const x = -10 + i * 2.3;
    const z = -11 - (i % 3) * 1.4;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.055, .07, 1.45, 10), deckMat);
    post.position.set(x, .74, z);
    post.castShadow = true;
    room.add(post);

    const targetGroup = new THREE.Group();
    targetGroup.position.set(x, 1.75, z);
    targetGroup.userData.health = 100;
    targetGroup.userData.maxHealth = 100;
    targetGroup.userData.kind = 'target';
    targetGroup.userData.name = `Range target ${i + 1}`;

    const disk = new THREE.Mesh(
      new THREE.CircleGeometry(.46, 32),
      new THREE.MeshStandardMaterial({ color: 0xd3544d, side: THREE.DoubleSide, roughness: .5 })
    );
    disk.rotation.y = Math.PI;
    disk.castShadow = true;
    disk.userData.damageable = targetGroup;
    targetGroup.add(disk);
    for (const radius of [.17, .31]) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius, .022, 6, 32),
        new THREE.MeshStandardMaterial({ color: 0xe9f3f5, metalness: .5 })
      );
      ring.position.z = .012;
      ring.userData.damageable = targetGroup;
      targetGroup.add(ring);
    }

    room.add(targetGroup);
    targets.push(targetGroup);
  }
}

function addDummy(room, targets) {
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.5, .12, 32), material(0x43525a, .45, .55));
  pad.position.set(-11.5, .06, 3.3);
  pad.receiveShadow = true;
  room.add(pad);

  const dummy = new THREE.Group();
  dummy.position.set(-11.5, 0, 3.3);
  dummy.userData.health = 250;
  dummy.userData.maxHealth = 250;
  dummy.userData.kind = 'dummy';
  dummy.userData.name = 'Training dummy';

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.48, .9, 6, 12), material(0x788b91, .55, .28));
  torso.position.y = 1.3;
  torso.castShadow = true;
  torso.userData.damageable = dummy;
  dummy.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(.38, 20, 14), material(0x9ca9aa, .48, .3));
  head.position.y = 2.35;
  head.castShadow = true;
  head.userData.damageable = dummy;
  dummy.add(head);

  const core = new THREE.Mesh(new THREE.SphereGeometry(.11, 12, 8), new THREE.MeshBasicMaterial({ color: 0x75dfff }));
  core.position.set(0, 1.3, -.47);
  dummy.add(core);
  room.add(dummy);
  targets.push(dummy);

  const label = createLabel('MELEE  /  TRAINING DUMMY', '#ffd08a');
  label.position.set(-11.5, 3.25, 3.3);
  label.rotation.y = Math.PI / 4;
  room.add(label);
}

function addPuzzleStations(room, puzzles) {
  const categories = [
    ['MECHANICAL', 0xd7a658], ['ELECTRICAL', 0x63cfff], ['COMPUTER', 0x70e2ae],
    ['LOGIC', 0xb69bff], ['CHEMICAL', 0x9bd871], ['PHYSICAL', 0xff8c78], ['ENVIRONMENTAL', 0xe8d56c]
  ];
  const depths = [-12, -8, -4, 0, 4, 8, 12];

  categories.forEach(([name, color], index) => {
    const station = new THREE.Group();
    station.position.set(16.2, 0, depths[index]);
    station.rotation.y = -Math.PI / 2;
    station.userData.kind = 'puzzle-station';
    station.userData.puzzleName = name;

    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, .25), material(0x26343b, .4, .65));
    panel.position.set(0, 1.8, 0);
    panel.castShadow = true;
    panel.userData.puzzleStation = station;
    station.add(panel);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.92, 1.12),
      new THREE.MeshStandardMaterial({ color: 0x14252c, emissive: new THREE.Color(color), emissiveIntensity: .34, roughness: .4 })
    );
    screen.position.set(0, 2.05, .135);
    screen.userData.puzzleStation = station;
    screen.userData.kind = 'puzzle-component';
    screen.userData.component = 0;
    station.add(screen);

    for (let component = 0; component < 3; component++) {
      const knob = new THREE.Mesh(
        new THREE.CylinderGeometry(.16, .16, .12, 16),
        new THREE.MeshStandardMaterial({ color, emissive: new THREE.Color(color), emissiveIntensity: .18, metalness: .6, roughness: .3 })
      );
      knob.rotation.x = Math.PI / 2;
      knob.position.set(-.7 + component * .7, 1.13, .2);
      knob.userData.puzzleStation = station;
      knob.userData.kind = 'puzzle-component';
      knob.userData.component = component + 1;
      knob.userData.step = 0;
      station.add(knob);
    }

    const title = createLabel(name, `#${new THREE.Color(color).getHexString()}`);
    title.position.set(0, 3.25, .18);
    station.add(title);

    room.add(station);
    puzzles.push(station);
  });

  const heading = createLabel('PUZZLE TEST WALL  /  APPROACH + PRESS E', '#8ee2ff');
  heading.position.set(16.25, 4.1, 0);
  heading.rotation.y = -Math.PI / 2;
  room.add(heading);
}

function addRoomLights(scene, room) {
  const ambient = new THREE.HemisphereLight(0xbde9ff, 0x182028, 1.55);
  scene.add(ambient);

  const key = new THREE.DirectionalLight(0xe4f6ff, 2.25);
  key.position.set(-4, 15, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -22;
  key.shadow.camera.right = 22;
  key.shadow.camera.top = 20;
  key.shadow.camera.bottom = -20;
  scene.add(key);

  for (const [x, z, color] of [
    [-10, -5, 0x5bcaff], [0, -6, 0x76d9ff], [10, 0, 0x63e0b0], [0, 9, 0x78aaff]
  ]) {
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(2.8, .12, .5), new THREE.MeshBasicMaterial({ color: 0xb9edff }));
    fixture.position.set(x, 7.7, z);
    room.add(fixture);
    const light = new THREE.PointLight(color, 38, 15, 2);
    light.position.set(x, 6.7, z);
    scene.add(light);
  }
}

function createLabel(text, color) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  canvas.width = 512;
  canvas.height = 96;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.font = '700 38px sans-serif';
  context.fillStyle = color;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, canvas.width / 2, canvas.height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, .62),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide })
  );
  return label;
}
