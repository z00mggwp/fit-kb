> **Note:** This project is no longer actively developed. The code and releases stay available.

# fit-kb

[![CI](https://github.com/z00mggwp/fit-kb/actions/workflows/ci.yml/badge.svg)](https://github.com/z00mggwp/fit-kb/actions/workflows/ci.yml)

**"Photo must be under 200 KB." Type the limit, get the sharpest photo that fits.**

**[Open fit-kb →](https://z00mggwp.github.io/fit-kb/)**

Job applications, exam registrations, visa forms and school portals reject photos over some small limit. Most compressors give you a quality slider and let you guess. fit-kb takes the limit itself.

- Any limit: 50 KB, 200 KB, 1.5 MB, with an optional minimum
- Exact pixel sizes for ID photos (cropped from the centre, never stretched)
- Many photos at once; choose, drop or paste
- JPG or WebP output
- Photos never leave your device, and location data is dropped from the result

## How it picks the result

It keeps the full pixel size and searches for the highest quality under the limit. Only when the quality would look bad does it reduce the pixel size and search again. 1 KB is counted as 1000 bytes, so the result also passes forms that count 1024.

For a form that accepts a range such as 20–50 KB, set **Minimum size** to
`20 KB` and **Maximum size** to `50 KB`. Leave the minimum blank if you only
have an upper limit. If no result fits the requested range, fit-kb shows an
error instead of offering an out-of-range file.

The **Printed photo size** menu fills the width and height in pixels for a
printed size at 300 DPI. Choose **Custom**, or edit either dimension, to
keep using your own pixel values.

| Printed photo reference | Width × height | Pixels at 300 DPI |
| --- | --- | --- |
| [UK passport, paper application](https://www.gov.uk/photos-for-passports/photo-requirements) | 35 × 45 mm | 413 × 531 |
| [US passport, printed photo](https://travel.state.gov/en/passports/apply/help/photos.html) | 2 × 2 in (50.8 × 50.8 mm) | 600 × 600 |
| [Canadian passport, in person or by mail](https://www.canada.ca/en/immigration-refugees-citizenship/services/canadian-passports/photos.html) | 50 × 70 mm | 591 × 827 |

These are size references, not digital upload requirements. fit-kb does not
set DPI metadata or check whether a photo is eligible for submission. It
resizes and re-encodes images and can crop them; follow the linked authority's
rules on edits and submission.

HEIC photos work only in browsers that can open them (Safari).

## Develop

```sh
npm test
npm run serve   # http://localhost:8120
```

The search is in `site/fit.js`, the page in `site/app.js`. No dependencies, no build step.

## License

MIT
