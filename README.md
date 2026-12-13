# 2.0 Soldier Testing Facility

A browser-based Three.js prototype for testing first-person controls and combat in one enclosed facility. The room has a target range, a melee dummy, and seven interactive puzzle stations.

## Run locally

```sh
npx vite --host 0.0.0.0
```

Open the local address printed by Vite. Click **Enter Simulation** to capture the mouse. Dependencies are already declared in the existing package files.

## Controls

- **W/A/S/D** move; mouse looks
- **Space** jump; **Shift** sprint; **Ctrl** crouch
- **Q** holster/equip (holstered view follows in third person)
- **1 / 2 / 3** select guns / melee / grenades
- **V** cycle selected gun or melee weapon; **G** cycle grenade types
- **Left mouse** fire or attack; **Right mouse** aim
- **R** reload; **F** throw selected grenade
- **E** interact with a nearby puzzle; **E / Escape** exit

Puzzle interactions require the weapon to be holstered. Click a station component to change its state.