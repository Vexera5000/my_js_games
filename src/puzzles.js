import * as THREE from 'three';

export class PuzzleInteractions {
  constructor(scene, camera, player, stations) {
    this.scene = scene;
    this.camera = camera;
    this.player = player;
    this.stations = stations;
    this.nearby = null;
    this.raycaster = new THREE.Raycaster();
    this.setupInput();
  }

  setupInput() {
    window.addEventListener('keydown', (event) => {
      if (event.code === 'KeyE') {
        if (this.player.interaction) this.exit();
        else if (this.nearby) this.enter(this.nearby);
      }
      if (event.code === 'Escape' && this.player.interaction) this.exit();
    });
    window.addEventListener('mousedown', (event) => {
      if (!this.player.interaction || event.button !== 0) return;
      this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
      const components = this.player.interaction.children;
      const hit = this.raycaster.intersectObjects(components, true)
        .find((intersection) => intersection.object.userData.kind === 'puzzle-component');
      if (hit) this.activate(hit.object);
    });
  }

  enter(station) {
    if (!this.player.holstered) {
      this.setPrompt('Holster your weapon with Q before interacting');
      return;
    }
    this.player.beginInteraction(station);
    this.setPrompt(`${station.userData.puzzleName} station — click components · E to exit`);
  }

  exit() {
    this.player.endInteraction();
    this.setPrompt('');
  }

  activate(component) {
    component.userData.step = (component.userData.step + 1) % 4;
    component.rotation.z += Math.PI / 2;
    component.material.emissiveIntensity = .15 + component.userData.step * .22;
    const station = component.userData.puzzleStation;
    const solved = station.children
      .filter((child) => child.userData.kind === 'puzzle-component' && child.userData.component > 0)
      .every((child) => child.userData.step === 2);
    const prompt = solved
      ? `${station.userData.puzzleName} sequence restored`
      : `${station.userData.puzzleName} component ${component.userData.component ?? 'screen'} adjusted`;
    this.setPrompt(prompt);
  }

  setPrompt(text) {
    const prompt = document.getElementById('prompt');
    prompt.textContent = text;
    prompt.classList.toggle('visible', Boolean(text));
  }

  update() {
    if (this.player.interaction) return;
    const position = this.player.position;
    this.nearby = this.stations
      .map((station) => ({ station, distance: station.position.distanceTo(position) }))
      .filter(({ distance }) => distance < 3.2)
      .sort((a, b) => a.distance - b.distance)[0]?.station ?? null;

    if (this.nearby) {
      this.setPrompt(this.player.holstered
        ? `E — interact with ${this.nearby.userData.puzzleName}`
        : `Q to holster · then E to use ${this.nearby.userData.puzzleName}`);
    } else {
      this.setPrompt('');
    }
  }
}
