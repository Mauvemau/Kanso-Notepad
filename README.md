# Kanso Notepad

Kanso Notepad is a browser-based notepad designed for Japanese learners.

If you would like to write and save notes in Japanese without setting up your operating system for Japanese input, it may be useful as a lightweight alternative. No download or installation required.

## Features

- **Kana input:** write hiragana and katakana using your keyboard.
- **Smart kana-to-kanji conversion:** choose suggestions as you type.
- **Furigana:** displays the readings you used above or below kanji.
- **A familiar notepad:** tabs, saving, and file management.
- **Browser and desktop support:** use it online or as a desktop app.
- **Session restore:** return to your open notes where you left off.

## Usage

Requires Node.js 22.12 or newer. Run commands from the project root.

Install dependencies:

```sh
npm ci
```

### Development

| Target                        | Command               |
| ----------------------------- | --------------------- |
| Desktop app                   | `npm run dev`         |
| Browser app with live updates | `npm run dev:browser` |

The browser app runs at [http://127.0.0.1:5173/](http://127.0.0.1:5173/).

### Shipping

| Package                            | Command                  |
| ---------------------------------- | ------------------------ |
| All supported packages for your OS | `npm run ship`           |
| Windows portable                   | `npm run ship:windows`   |
| Windows installer                  | `npm run ship:installer` |
| Linux AppImage                     | `npm run ship:linux`     |
| Deployable browser version         | `npm run ship:browser`   |

Build Windows packages on Windows and AppImages on Linux. `npm run ship` includes the browser package and all desktop packages supported on the current OS.

To target a different architecture, append `-- --arch=x64` or `-- --arch=arm64` to a shipping command.

For a local production preview, run `npm run build`, then `npm run preview`, and open [http://127.0.0.1:4173/](http://127.0.0.1:4173/). Rebuild to include source changes.
