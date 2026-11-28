# sujaltaneja.com

My personal site. Astro, static, deployed on Vercel.

## Run it

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # outputs dist/
npm run preview  # serves dist/
```

## Deploy

1. Push this folder to a GitHub repo.
2. In Vercel, import the repo. It detects Astro; keep the defaults.
3. Add the domain `sujaltaneja.com` in Vercel → Settings → Domains.
4. In Cloudflare DNS, add the records Vercel shows you, with the proxy off (grey cloud).

## Where things are

| Path | What it is |
| --- | --- |
| `src/pages/` | One file per page: `index`, `work`, `short` (in short), `projects`, `notes`, `about`, `404`, and `rss.xml.js` |
| `src/layouts/Base.astro` | Header, nav, theme toggle, footer clock, and every SEO tag (meta, Open Graph, JSON-LD) |
| `src/styles/global.css` | The two palettes (warm black and Linen) and shared type styles |
| `src/data/site.js` | Name, tagline, links and nav, used everywhere. Change facts here once. |
| `src/components/Cube3D.astro` | The turnable cube on the home page, and its tooltip |
| `src/scripts/cube-stage.js` | The WebGL renderer for the cube (no libraries) |
| `public/cube.bin` | The cube model, exported from Autodesk Fusion as OBJ and packed by `src/scripts/convert-obj.py` |
| `src/components/Wip.astro` | The "Still solving this one" page used by projects, notes and about |
| `public/` | robots.txt, llms.txt, favicons, web manifest and the Open Graph image (`og.png`) |

## Analytics

Vercel Web Analytics is wired in (`<Analytics />` in `Base.astro`). Turn it on in Vercel → your project → Analytics. It does nothing locally, so a 404 for `/_vercel/insights/script.js` in local preview is expected.

## SEO

- `sitemap-index.xml` is generated at build by `@astrojs/sitemap`.
- `robots.txt` allows everything and points at the sitemap.
- `llms.txt` is a plain summary of the site for AI tools. Update it when the work or projects change.
- `rss.xml` is empty until the first note ships. See the comment in `src/pages/rss.xml.js`.
- Each page passes its own `title` and `description` to `Base.astro`.

## When something ships

- **Resume:** replace the `<span class="muted-link">resume</span>` items in `index.astro`, `work.astro` and `short.astro` with a link to `/resume.pdf`, and put the file in `public/`.
- **A project or note:** replace the `Wip` component on that page with the real content, and add notes to the RSS feed.
- **A new cube model:** export OBJ from Fusion and run `python3 src/scripts/convert-obj.py model.obj public/cube.bin`.
