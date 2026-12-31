# jerrod.ca favicon deployment

The deployed icons live in `public/`. To regenerate the raster versions,
run `python3 scripts/favicons/generate_favicons.py` with Pillow installed.
Review the results in `scripts/favicons/generated/` before copying them.
Keep the generator and this guide outside the published site.

## Astro deployment

1. Keep these files in the Astro project's `public/` directory.

   - `favicon.svg`
   - `favicon.ico`
   - `favicon-16x16.png`
   - `favicon-32x32.png`
   - `apple-touch-icon.png`
   - `android-chrome-192x192.png`
   - `android-chrome-512x512.png`
   - `site.webmanifest`

2. Check the links in `src/layouts/BaseLayout.astro` against this list.

```html
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="icon" href="/favicon.ico" sizes="any" />
<link rel="icon" href="/favicon-32x32.png" type="image/png" sizes="32x32" />
<link rel="icon" href="/favicon-16x16.png" type="image/png" sizes="16x16" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180" />
<link rel="manifest" href="/site.webmanifest" />
<meta name="theme-color" content="#0B2F6B" />
```

3. Follow the build and deployment instructions in the [site README](../../README.md).

## Verification

After deployment, confirm that each asset returns HTTP 200.

- `https://jerrod.ca/favicon.svg`
- `https://jerrod.ca/favicon.ico`
- `https://jerrod.ca/apple-touch-icon.png`
- `https://jerrod.ca/site.webmanifest`

Browsers cache favicons aggressively. Test in a private window first. If an old icon remains, hard-refresh or clear cached site data; changing the HTML reference temporarily to `/favicon.svg?v=2` also forces a refresh.

## Notes

- `favicon.svg` is the editable master and should be preferred by modern browsers.
- `favicon.ico` contains six sizes from 16 to 256 pixels. The 48-pixel PNG is only a generator output.
- The PNG files provide explicit fallbacks and home-screen icons.
- Keep all icon paths root-relative so they work on every page.
