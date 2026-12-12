# Shadow Route

**Shadow Route** is a 2D top-down stealth game built with HTML5 Canvas, CSS, and JavaScript. Slip through glowing blue shadow safe zones, evade patrolling guards, security cameras, spotlights, and lasers, and reach the exit across 20 unique levels.

## Features
- **20 Unique Levels:** Progressive stealth challenges including patrolling guards, rotating spotlights, oscillating security cameras, moving lasers, power-failure lighting cycles, flickering shadow traps, moving obstacles, and blackout visibility.
- **Intelligent Guard AI:** Guards patrol predefined routes, build detection when you are visible outside shadows (`!`), search your last known location (`?`) if you escape, and return to patrol.
- **Save & High-Score System:** Automatic `localStorage` persistence for unlocked levels, completed levels, best completion times, and total score.
- **Audio & Accessibility:** Autoplay-safe Web Audio API background music and sound effects with independent volume/mute controls, keyboard-accessible menus, responsive layout, and a Reduced Motion option.

## Controls
- **Move:** `W` `A` `S` `D` or `Arrow Keys`
- **Sneak:** Hold `Shift` (slower movement, quieter footsteps, lower energy drain)
- **Pause / Resume:** `Esc` or `P` (or click `⏸` in the HUD)
- **Restart Level:** `R` (on Game Over) or via the Pause / Game Over menu
- **Mute / Unmute Audio:** Click `🔊` / `🔇` in the HUD or adjust Music & SFX in **Settings**

## How to Run
Open `index.html` directly in any modern web browser.
