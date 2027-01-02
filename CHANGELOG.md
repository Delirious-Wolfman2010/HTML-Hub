# Changelog

All notable changes to **HTML Hub** and **INKBOUND** are documented here.



## [2027.01.02]
### Changed
- Add link to TAS preview for Inkbound (`780b6a9`)
### Fixed
- **readme**: Build TAS badge URL from Play Inkbound badge (`4ddb846`)
### Changed
- **readme**: Add See a TAS beat Inkbound! badge (`67bcf4c`)
### Fixed
- **tas**: Reset all 3 moving platforms to exact initial coordinates (`b685aef`)
### Fixed
- **tas**: Include act1-4 and tutorial scripts in tas_preview.html (`85f7918`)
### Fixed
- **tas**: Capture separate Any% and 100% replay globals and guard startup init (`553471a`)
### Changed
- **pages**: Include inkbound/tas_preview.html in GitHub Pages deployment (`4382bcd`)
## [2027.01.01]
### Added
- **hub**: Sort project pills alphanumerically (`84bb37f`)
### Added
- **hub**: Auto-sync PROJECTS strictly from folders containing .html files (`4b48346`)
### Fixed
- **hub**: Apply formatPillName to rendered project pill text (`1a9e641`)
### Added
- **hub**: Format camelCase folder names into space-separated lowercase pill labels (`3aea192`)
### Added
- **solitaire**: Add Undo button and Cmd/Ctrl+Z shortcut that reverts state and increments moves (`156461d`)
### Added
- **solitaire**: Automatically detect dead-end states with no remaining productive moves (`cec3a1c`)
### Added
- **solitaire**: Auto-send Aces and next suit cards on click while allowing foundation cards to be pulled back out (`78f9163`)
### Added
- **solitaire**: Render 3D stacked card deck and add card draw, flip, recycle, and foundation animations (`4e076af`)
### Added
- **sudoku**: Add live stopwatch timer in top bar (`cd3044d`)
### Added
- **sudoku**: Add Write vs Notes pencil-mark toggle with 3x3 candidate grid and auto-cleanup (`1298e74`)
### Added
- **tetris**: Add independent DAS/ARR key tracking so holding Down + moving Left/Right works simultaneously (`21f8fe0`)
### Added
- **tetris**: Add 500ms lock delay with 15-move reset and grounded lock pulse (`a558e3d`)
### Added
- **snake**: Implement true arc-length path following, smooth head rotation, and Google Snake body taper (`f01a869`)
### Added
- **snake**: Add 135ms wall/body collision grace window and reset apple high score counter (`3e0911e`)
### Fixed
- **snake**: Restore steady grid movement speed and clean body spline (`9281e6f`)
### Added
- **snake**: Polish Google Snake visuals with corner-preserving spline, slither wave, dorsal bands, nostrils, and apple particles (`ab39377`)
### Fixed
- **snake**: Add 4-input turn buffer and instant early-turn snap for rapid combos (`610d504`)
### Added
- **snake**: Add Google Snake-style smooth interpolation, tapered body, tracking eyes, and checkerboard board (`44d591b`)
### Fixed
- **2048**: Lock 4x4 grid row height on Safari and add 220ms sliding tile lerp (`c20d5ea`)
### Added
- Add 2048, Snake, Tetris, Sudoku, and Solitaire with full mobile support (`7cca45d`)
### Added
- **mobile**: Add portrait and landscape responsive layouts and touch controls (`ba3b6a9`)
### Added
- Add Minesweeper, Web Audio SFX, and refine release notes (`e6fa81d`)
### Changed
- Add mini-games shoutouts and restrict release zip to launcher files (`2f2c468`)
### Changed
- Fix link for 'Play Inkbound!' in README (`31977f3`)
### Changed
- Add Memory Tiles pair-matching game (`18c8ff3`)
### Changed
- Add Blackjack mini-game with realistic dealing and chip stacks (`ebf38d1`)
### Changed
- **ai**: Remove obsolete JS prototype trainers (`53225d3`)
### Changed
- **readme**: Restore full GitHub Pages (#inkbound) and Releases URLs (`863beba`)
### Added
- **hub**: Upgrade generic HTML Hub UI, deploy full hub to Pages, and restructure README (`f559f53`)
### Changed
- Ci: chain TAS optimizer via relay for continuous 24/7 cloud grinding (`0ad3222`)
### Changed
- Ci: add scheduled cloud TAS speedrun optimizer for Any% and 100% (`4f3f840`)
### Changed
- Add verified 100% Origami Grand Master TAS replay (14516f / 241.933s, 20/20 seals & achievements) (`6f826cd`)
### Fixed
- **ai**: Trained a little longer, and also fixed the i18n.js to remove the DUEL sections (`7796b24`)
## [2026.12.30]
### Changed
- Ci(changelog): auto-update CHANGELOG.md from commits on push to main (`e10f3d8`)
### Added
- **inkbound**: Make tutorial popups non-blocking and dismissible via any keyboard key, gamepad button, or mobile/desktop screen tap (`92de938`)

### Changed
- **Codebase Comments & Readability**: Rewrote inline and header comments across all `INKBOUND` modules (`game.js`, `main.js`, `render.js`, `models.js`, `audio.js`, `tutorial.js`, `world.js`, `acts/*.js`, `ai/*.js`, `index.html`, `style.css`, and `tas_preview.html`).
- **Documentation & Release Notes**: Added a copyright footer to `README.md` synced with `maintain-repo.yml` and updated the `DOWNLOAD HERE` release workflow notes to link directly to the live GitHub Pages deployment.

### Removed
- **Root Hub Launcher**: Removed the stale `origami duel (2p)` project entry from the root `index.html` launcher.

## [2026.12.26]
### Added
- **INKBOUND TAS AI Trainer & Replay Preview (`inkbound/ai/`, `inkbound/tas_preview.html`)**: Deterministic physics simulator, multi-stage beam/waypoint optimizer, Any% (`replay_any.js`) and 100% 20/20 Achievement (`replay_100%.js`) replays, and live browser preview viewer.

### Changed
- **Release Packaging**: Excluded `inkbound/` from `HTML-Hub.zip` in the automated `DOWNLOAD HERE` release workflow while continuing to deploy `INKBOUND` live on GitHub Pages.
- **Documentation**: Updated `README.md` across all 12 languages to reflect 20 achievements (8 secret) and online GitHub Pages hosting for `INKBOUND`.

### Removed
- **Origami Duel (2P Arena)**: Removed the 2-player duel mode from `INKBOUND`, the root hub launcher, and documentation.

### Fixed
- **Mobile Viewport & Responsive Layout**: Prevented iOS/Android input auto-zoom (`16px` mobile inputs, `viewport-fit=cover`, `100dvh` sizing, `touch-action: manipulation`).

## [2026.12.23]
- Created **INKBOUND** 2D Origami & Ink Adventure across 6 regions including The Celestial Paper Realm.
