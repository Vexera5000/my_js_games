import * as THREE from 'three';
import './style.css';
import { createRoom } from './room.js';
import { Player } from './player.js';
import { Combat } from './combat.js';
import { PuzzleInteractions } from './puzzles.js';

const root = document.getElementById('app');
root.innerHTML = `
  <div id="hud">
    <div id="topline"><strong>2.0 SOLDIER</strong> &nbsp; / &nbsp; TESTING FACILITY</div>
    <div id="crosshair"></div>
    <div id="hit-flash"></div>
    <div id="prompt"></div>
    <div id="health-panel" class="panel">
      <span class="label">VITALS</span><span id="health-value">100</span>
      <div id="health-track"><div id="health-fill"></div></div>
    </div>
    <div id="weapon-panel" class="panel">
      <div class="label">SELECTED EQUIPMENT</div>
      <div id="weapon-name"></div>
      <div id="weapon-detail"></div>
    </div>
  </div>
  <div id="start-screen">
    <div id="start-card">
      <div id="eyebrow">SIMULATION CHAMBER 01</div>
      <h1>TESTING FACILITY</h1>
      <p>2.0 Soldier core mechanics prototype</p>
      <div id="controls">
        <span><strong>W A S D</strong> Move</span><span><strong>MOUSE</strong> Look</span>
        <span><strong>SPACE</strong> Jump</span><span><strong>SHIFT</strong> Sprint</span>
        <span><strong>CTRL</strong> Crouch</span><span><strong>Q</strong> Holster / equip</span>
        <span><strong>1 / 2 / 3</strong> Firearms / melee / cycle grenade</span><span><strong>V</strong> Cycle weapon</span>
        <span><strong>LMB</strong> Fire / melee</span><span><strong>RMB</strong> Aim</span>
        <span><strong>R</strong> Reload</span><span><strong>F</strong> Throw selected grenade</span>
        <span><strong>E</strong> Puzzle interaction</span><span><strong>E / ESC</strong> Exit puzzle</span>
      </div>
      <button id="enter-button">ENTER SIMULATION</button>
    </div>
  </div>
`;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x09111a);
scene.fog = new THREE.Fog(0x09111a, 32, 58);

const camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, .05, 100);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
root.prepend(renderer.domElement);

const room = createRoom(scene);
const player = new Player(scene, camera, renderer.domElement, room.bounds);
const combat = new Combat(scene, camera, player, room.targets);
const puzzles = new PuzzleInteractions(scene, camera, player, room.puzzles);
let previousFrameTime = performance.now();

document.getElementById('enter-button').addEventListener('click', () => {
  renderer.domElement.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => {
  document.getElementById('start-screen').classList.toggle(
    'hidden',
    document.pointerLockElement === renderer.domElement
  );
});
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function frame(now = performance.now()) {
  const dt = Math.min((now - previousFrameTime) / 1000, .05);
  previousFrameTime = now;
  player.update(dt);
  combat.update(dt);
  puzzles.update();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

frame();
