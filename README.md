# Nashville Apartment Locator site (findyournashvilleapartment.com rebuild)

Astro static site, deployed by Netlify on every push to `main`.

- Content lives in Airtable (NashApts). Make writes it into `src/data/*.json`; a push rebuilds the site.
- Test mode (`NAL_TEST=1` in netlify.toml): every page is noindex and the lead form posts with `source=TEST` (Make 4974723 sends those to Blocked Form Submissions, never Leads).
- Design is not final: the look will follow the home-page people test (website.md → Design direction test).
- Docs: claude/website.md in the Business · NAL project.
