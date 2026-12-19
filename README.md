# PF2e Phone Controller

A lightweight, photo-less mobile controller module for **Foundry VTT (v14+)** and **Pathfinder 2e**.

Designed for in-person table play with a projector or shared map screen—players log into Foundry from their phone browser using their normal player account and get a fast, touch-friendly controller without loading the heavy desktop canvas.

## Features
- **Zero-Config Character Sync:** Automatically reads `game.user.character` on login (works for martials, casters, and any party member).
- **Battery & RAM Friendly:** Disables the heavy PixiJS canvas and suppresses small-screen warnings on viewports `<= 768px` while leaving desktop/laptop views untouched.
- **5-Page Touch Interface:**
  1. **Move:** 8-way grid D-pad (1 square per tap), `TOKEN` switcher, and pause detection.
  2. **Combat:** Equipped strikes with **Strike**, **MAP (-5 / -10)**, **Damage**, and **Critical** roll buttons, plus expandable PF2e Actions.
  3. **Spells:** Focus point `+/-` tracker, spellcasting DC/Attack headers, one-tap **Cast**, and expandable spell rules.
  4. **Skills:** One-tap rolls for **Perception**, **Fortitude / Reflex / Will** saves, and all **Core & Lore Skills**.
  5. **Feats:** Full list of class features and feats with tap-to-expand rules and **Send to Chat**.

## Demo

| Movement (D-Pad) | Combat & Strikes |
| :---: | :---: |
| ![Move Tab](screenshots/move.png) | ![Combat Tab](screenshots/combat.png) |

## Installation (Foundry VTT / The Forge)
1. Open Foundry VTT and go to **Add-on Modules** -> **Install Module**.
2. Paste this **Manifest URL** into the **Manifest URL** field at the bottom and click **Install**:
   `https://raw.githubusercontent.com/nc361pf2e-phone-controller/main/module.json`
3. Launch your Pathfinder 2e world, open **Manage Modules**, and enable **PF2e Phone Controller**.
4. Open the game link on any phone browser (or resize a desktop browser to `<= 768px`) and log in as a player.
