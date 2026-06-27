# IPL-Score-Analyser
🏏 A ball-by-ball IPL score analyser powered by a prefix-sum engine — scrub to any ball for an instant score ⚡, or get run-rate between any two overs in O(1) 📊

## ✨ Features
- 🎯 **Ball Scrubber** — drag to any ball, get the exact score instantly (O(1) lookup)
- 📊 **Range Query Tool** — runs/run-rate between any two overs via one prefix-sum subtraction, zero loops
- 📈 Live worm chart, runs-per-over bar chart, powerplay/middle/death phase breakdown
- 🔥 Wicket log, best over, fours/sixes, projected score
- ✏️ Manual ball-by-ball entry (runs, wide, no-ball, wicket) + undo/reset

## 🛠️ Tech Stack
HTML · CSS · Vanilla JS · Chart.js

## 💡 Why prefix sums?
Instead of looping over every ball for each score or range query, the app keeps a running prefix-sum array — turning expensive recomputation into a single instant lookup or subtraction.

## 🚀 Getting Started
1. Clone or download this repo
2. Open `index.html` in your browser (or use a live server)
3. Click **"Load sample over set"** to see it in action, or add deliveries manually
