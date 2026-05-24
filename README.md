# 🚀 Solar Voyager — HTML5 Canvas Graphics Pipeline Demo

An interactive space exploration game built with **HTML5 Canvas + CSS + JavaScript** that demonstrates the three stages of the graphics rendering pipeline.

## 🎮 How to Play

- **⬆ Arrow / W** — Thrust forward
- **⬅ ➡ Arrows / A D** — Rotate ship
- **SPACE** — Shoot
- **P** — Pause

**Objective:** Collect ⭐ stars for points, shoot and dodge 🪨 asteroids, survive as long as possible!

## 🔧 Graphics Pipeline Stages

### 1. Application Stage (`game.js` — `updateApplication()`)
- Handles user input (keyboard events)
- Runs physics simulation (velocity, friction, screen wrapping)
- Performs collision detection (ship↔asteroid, bullet↔asteroid, ship↔star)
- Manages game state (score, lives, levels, spawning)

### 2. Geometry Stage (`game.js` — `transformVertices()`)
- Transforms object vertices from **model/local space** to **world/screen space**
- Applies 2D rotation matrix: `[cos θ, -sin θ; sin θ, cos θ]`
- Applies translation (world position) and uniform scaling
- Used for: ship polygon, asteroid irregular polygons, star shapes

### 3. Rasterization Stage (`game.js` — `rasterize*()` functions)
- Converts transformed geometry into actual **pixels** on the canvas
- Fills polygons using `fill()` and `stroke()` calls
- Applies radial/linear gradients for lighting effects
- Renders particle systems, glowing effects, and UI overlays

## 📁 Files

| File | Description |
|------|-------------|
| `index.html` | Main HTML page with canvas element |
| `style.css` | Space-themed dark UI with glassmorphism |
| `game.js` | Core game logic with pipeline stage comments |

## 🌐 Live Demo

[GitHub Pages Link](https://eoringe.github.io/multimedia-graphics/)

## 🛠 Technologies

- HTML5 Canvas API
- Vanilla CSS (Orbitron + Exo 2 fonts)
- Vanilla JavaScript (no libraries or frameworks)
