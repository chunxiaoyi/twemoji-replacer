**English** | [简体中文](README.zh-CN.md)

# Twemoji Replacer

A Chrome MV3 extension that replaces emoji on every page with Twemoji (jdecked fork, v17.0.3).

## Install

1. Download `twemoji-replacer-v*.zip` from [Releases](https://github.com/chunxiaoyi/twemoji-replacer/releases) and unzip it somewhere permanent (if you move the folder later, you will need to load it again)
2. Open `chrome://extensions` and turn on **Developer mode** (top right)
3. Click **Load unpacked** and select the unzipped folder

## Features

- All 4009 SVGs are bundled locally: no CDN, works offline
- A MutationObserver watches the DOM, so emoji in content added later (infinite scroll, SPA navigation, chat messages) are replaced too
- Editable areas (inputs, textareas, contenteditable editors) are never touched, so typing is unaffected
- The original text node stays in place as an empty anchor instead of being swapped out. Frameworks such as React and Vue can still update or remove it without errors, and stale images are cleaned up automatically
- Open shadow roots are handled
- Characters that default to text presentation (© ™ ☺︎ etc.) are left alone
- Click the toolbar icon to turn the extension off or on for the current site (stored per hostname and synced with your Chrome account); the badge shows OFF while disabled
- Add a `data-twemoji-skip` attribute to any element to exclude its whole subtree

## Known limitations

- Emoji in page titles, `<select>` options and the browser's own UI cannot be replaced (they are not DOM text)
- Shadow roots attached after their host element is inserted into the page may be missed
- Page scripts reading `textContent` will not see replaced emoji (an image's alt text is not part of `textContent`)
- The assets are listed under `web_accessible_resources`, so a website could in theory detect that the extension is installed

## Updating Twemoji

```sh
./update-assets.sh 17.0.3   # replace with the new version number
```

The script needs git and npm. It pulls the SVGs for that tag from jdecked/twemoji and the matching `@twemoji/api` from npm. Both versions must match, or the regex and the assets will disagree.

## License

- Twemoji graphics: Copyright Twitter, Inc and other contributors, [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- twemoji.min.js: MIT
- Everything else: [MIT](LICENSE)
