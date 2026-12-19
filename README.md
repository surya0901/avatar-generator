# Avatar generator

**[Live demo](https://surya0901.github.io/avatar-generator/)**

Type a name and get an avatar. The same text always produces the same picture, so nothing needs to be uploaded or stored: a user's avatar can be regenerated from their name or email whenever it is needed.

<img src="docs/face.png" alt="A generated face avatar with a row of avatars for similar names" width="640" />

```
npm start        # python3 -m http.server 8080
npm test
```

The [Codédex avatar tutorial](https://www.codedex.io/projects/build-an-avatar-generator-with-html-css-js) asks a third party API for a random image. This version draws the image itself and makes it deterministic, which is how identicons on sites like GitHub work.

## How text becomes a picture

Everything is in [`src/avatar.js`](src/avatar.js), which has no DOM in it and returns an SVG string.

1. **Hash.** The text is reduced to a 32 bit number with FNV-1a. A good hash sends similar inputs to unrelated outputs, so `sam` and `sam1` look nothing alike. The tests check the function against published FNV-1a values.
2. **Seeded random numbers.** That number seeds a small generator (mulberry32). `Math.random` cannot be seeded, so it could never draw the same thing twice.
3. **Draw.** The generator's output picks every colour and shape. Same seed, same sequence, same picture.

Names are lowercased and trimmed first, so `Sam` and ` sam ` are one person.

## Three styles

- **Grid.** A 5 by 5 pattern mirrored left to right. Only three columns are random and the other two copy them. The symmetry is what makes noise read as a figure. Grids that come out nearly empty or nearly full are nudged, since those are not recognisable.
- **Rings.** Four broken arcs around a dot, each with its own start angle and length.
- **Face.** Eye spacing, eye size, brow tilt and mouth curve all come from the seed.

The style name is mixed into the seed, so one person's three avatars are independent of each other.

## Colour that cannot go wrong

A random RGB triple will sooner or later give grey on grey. Here only the hue is random. Lightness and saturation are fixed: a pale background, a dark foreground of the same hue, and an accent from the opposite side of the colour wheel. Every avatar has the same contrast whatever the seed, and a test checks 200 seeds.

## Other details

- **Output is SVG**, so it is sharp at any size and a few hundred bytes. PNG export draws the SVG onto a canvas.
- **The name is escaped** before it goes into the SVG's title. A name like `"><script>` cannot break out, and there is a test for it.
- **The URL holds the state** (`?name=...&style=...`), so any avatar can be shared as a link and reloads identically.

## Limits

A 32 bit hash has about four billion values, so two different names can collide. For display avatars that is fine. It would not be acceptable anywhere the image had to prove identity.
