# The website of Ruina

The page for [Ruina](https://github.com/syulze/ruina), an e-book reader for Android. Plain HTML, CSS and JavaScript: open `public/index.html` in a browser, there is nothing to build.

| File in `public` | What it is |
| --- | --- |
| `opening.js` | The first visit: the book of the icon breaks, and the way goes through its corner |
| `night.js` | The walker with the lantern, the way they go, and the house |
| `books.js` | The books on the shelf |
| `page.js` | The banner, the colors, and what happens when |
| `drawings.js` | Made by `tools/drawings.py` from the banners in the repository of the app. Don't edit it by hand |

The opening is shown once. `index.html?opening` shows it again, and `?color=linen` begins with another color.

The page loads nothing from other servers and has no cookies. The browser remembers two things, and keeps them to itself: that the opening has been seen, and the chosen color.

GPL 3 or later, see [LICENSE](LICENSE). The font is [EB Garamond](https://github.com/octaviopardo/EBGaramond12), under the SIL Open Font License.
