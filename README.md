# CRT Terminal Portfolio

An interactive, `fastfetch`-inspired CRT terminal portfolio built with plain HTML, CSS, JavaScript, and `@webtui/plugin-nf` Nerd Font glyphs.

## Features

- **CRT Monitor Effect** — Barrel-curved screen and text (`#crt-barrel` SVG `feDisplacementMap`), scanlines, vignette, chromatic phosphor glow, and per-frame static noise.
- **Custom In-Screen Retro Cursor** — Pixel arrow, pointing hand, and I-beam cursor distorted inside the CRT screen space.
- **Interactive Shell** — Supports `fastfetch`, `ls`, `cat <file>`, `help`, `contact`, `resume`, `theme`, `sfx`, `clear`, custom commands from `info.md`, `ArrowUp`/`ArrowDown` history, and `Tab` autocomplete.
- **Mechanical Keyboard Audio** — Synthesized tactile switch clicks via the Web Audio API (toggleable with `sfx`).
- **Colorschemes** — Click the ASCII art (or run `theme`) to cycle through `Phosphor Green`, `TokyoNight`, `Catppuccin`, `Gruvbox`, `Everforest`, `Nord`, and `Dracula` in `themes.json`.

## Updating Content (`info.md`)

All profile details, `fastfetch` rows, ASCII art, custom commands, and projects are loaded from `info.md` — no code changes required:

- **Profile & Specs**: Edit `# profile`, `## specs` (`- Label | Value`), and `## ascii`.
- **Add a Project**: Add a `## my_project.md` block under `# projects` with `icon`, `tag`, `title`, `stack`, `github`, and `- bullet` lines. It automatically appears in `ls`, `cat`, and `Tab` completion.
- **Add or Edit Commands**: Add a `## command_name` block under `# commands` with the output lines.

## Structure

- `index.html` — Terminal shell, SVG CRT filter, and noise canvas
- `styles.css` — CRT styling, layout, and retro cursor states
- `script.js` — `info.md` parser, shell interpreter, CRT effects, and Web Audio SFX
- `info.md` — Editable portfolio content, commands, and projects
- `themes.json` — Colorscheme definitions
- `assets/Resume.pdf` — Downloadable résumé

## Run Locally

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`.
