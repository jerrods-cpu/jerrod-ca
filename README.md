# jerrod.ca

Astro builds the site in `dist/`. Cloudflare Worker `jerrod-ca` serves that
directory. The public repository includes the source, the dependency lockfile,
verified soccer snapshots, and the How Big bundle. Keep all credentials,
browser captures, source exports and local backups outside `public/`.

## Build and verify

Use Node.js 22.12 or later with npm. The following commands use saved soccer
snapshots. The build restores missing publication files as described below.

```sh
npm ci
npm run build
npm run verify
```

The checks cover all seven Flight 1 divisions, rendered standings, both State
Cup pages, How Big checksums, the Close button, indexing and Worker routing.
Use `npm run preview` to review the HTML locally. For development, run
`npm run astro -- dev --background` and `npm run astro -- dev stop`.
The [favicon guide](scripts/favicons/DEPLOYMENT.md) covers optional regeneration.

### Publication PDFs

The publication links point at root-level PDFs. Keep the originals in private
storage. Git tracks their names and hashes in `scripts/publications.sha256`.
The build verifies existing copies in `public/` and fetches missing files from
the matching HTTPS paths on jerrod.ca. For an offline rebuild after installing
dependencies, point `PUBLICATIONS_DIR` at a directory of verified originals.

```sh
PUBLICATIONS_DIR=/path/to/backup/site/public npm run build
sha256sum --check scripts/publications.sha256
```

A checksum mismatch stops the build and preserves the local copy. When
updating a publication, review the file and distribution permission, archive
the approved copy separately, then update the link and manifest together.

### Routes and search indexing

The sitemap lists the homepage, CV, research, publications and patents.
Keep the two Home Backups OAuth information pages, Flight 1, State Cup and
How Big out of the sitemap. Their HTML includes a robots directive. Anyone
with the URL can access these pages.

How Big lives under `public/howbig/`. Keep playtest access enabled. Cloudflare
canonicalizes `/howbig` and `/howbig/index.html` to `/howbig/`. The Worker
checks the hostname before serving the game, its aliases or its assets.
Other paths use the static asset service and its 404 behavior. The
`public/_headers` rule adds the game-specific robots header. To update
the manifest after reviewing a game change, run this from the repository root.

```sh
find public/howbig -type f | LC_ALL=C sort | xargs sha256sum | sed 's|  public/howbig/|  www/|' > scripts/howbig/www.sha256
```

## Deployment and rollback

Check the GitHub automation settings and Cloudflare build triggers before
pushing if a release must wait. The manual release uses the local checkout,
including untracked files under `public/`. Review the working tree and compare
the build against the last known good release. Record the Git commit and
the active Worker **version ID** from the deployment list.

```sh
git status --short --branch
git rev-parse HEAD
npm run build
npm run verify
npx wrangler deployments list
```

Run `npm run deploy` for an approved production release. It rebuilds the site
and invokes Wrangler. Record the new version ID and verify the live site.

```sh
curl --fail --silent --show-error --output /dev/null https://jerrod.ca/
curl --fail --silent --show-error --output /dev/null https://jerrod.ca/f1sd/
bash scripts/howbig/verify-static.sh
node scripts/verify-statecup.mjs https://jerrod.ca
```

Check the canonical game redirect, an existing publication PDF and a missing
URL. Check that the workers.dev and version preview hosts return 404 for
the game and its files, and still serve the homepage. Test the calendar,
stats and help dialogs in Firefox and reload an unfinished daily game.

To restore service after a regression, run
`npx wrangler rollback <previous-version-id>` from the site checkout.
Confirm the active version with `npx wrangler deployments list` and repeat the
live checks. Reconcile the source separately before the next release.

## Recovery

Keep a private snapshot outside the checkout before reconciling a dirty
tree. Copy the entire directory including `.git/`, its index, ignored files,
and untracked work. Protect the parent directory with mode 0700. Record the
current refs and status and verify the snapshot with checksums and
`git fsck --full` before changing the checkout.

For a snapshot containing `site/` and a `SHA256SUMS` file relative to
`site/`, run the following in a private recovery directory. Use a new
destination and keep the original snapshot intact.

```sh
(cd site && sha256sum --quiet --check ../SHA256SUMS)
test ! -e restored && cp -a site restored
git -C restored fsck --full
git -C restored status --short --branch
```

Compare the restored status and refs to the recorded versions. For a clean
source recovery, clone the required Git commit into a new directory, run
`npm ci`, restore the publication files using `PUBLICATIONS_DIR`, and run
the build and local checks. Rebuilding and testing are separate from publishing.

## BU10 Flight 1 standings

The unofficial `/f1sd/` page shows separate standings for seven divisions of
SOCAL Fall League 2026–27, event 48745. Each division has its own snapshot,
source time, results, and match-status overrides. The first is the original
F1 SD snapshot. The six Los Angeles area exports were imported from saved HTML files.

| Division | Group | Saved HTML input | Snapshot |
| --- | --- | --- | --- |
| BU10 - F1 SD | 526946 | `111426_GotSport.html` | `src/data/f1sd-matches.json` |
| BU10 - F1 Central | 523870 | `111426_F1Central_GotSport.html` | `src/data/f1-central-matches.json` |
| BU10 - F1 East | 523865 | `111426_F1East_GotSport.html` | `src/data/f1-east-matches.json` |
| BU10 - F1 North | 523861 | `111426_F1North_GotSport.html` | `src/data/f1-north-matches.json` |
| BU10 - F1 North II | 523863 | `111426_F1North2_GotSport.html` | `src/data/f1-north-ii-matches.json` |
| BU10 - F1 South | 523867 | `111426_F1South_GotSport.html` | `src/data/f1-south-matches.json` |
| BU10 - F1 West | 523868 | `111426_F1West_GotSport.html` | `src/data/f1-west-matches.json` |

To refresh one or several divisions, save each division's **View All Matches**
page after the whole schedule loads, then pass one or more files.

```sh
npm run import:f1sd -- 111426_F1Central_GotSport.html
npm run import:f1sd -- 111426_F1East_GotSport.html 111426_F1North_GotSport.html
```

The importer identifies the division by event and group in the page, checks its
heading and match rows, deduplicates match numbers, and validates every input
before writing. Each source file's modification time is recorded as a proxy
for the source time. Copying a file may change that timestamp. Import time
is recorded separately. The
existing F1 SD snapshot retains its previously recorded capture time. Saved
HTML and asset folders are local inputs and must not be committed.

All seven current sources include future fixtures and twelve matches per team.
A schedule is considered complete only when the page is filtered to all dates,
the expected division roster size is present, and each team has twelve match
rows. If a new division snapshot is incomplete, its Remaining SOS and SOS
Rank are unavailable. An incomplete replacement of an existing snapshot is
rejected, as is a replacement missing existing match numbers. Recheck the
roster and match-count assumptions in `src/lib/f1-divisions.mjs` if the league
changes its format. No remaining opponents are inferred from result rows.

Reconciliation is limited to the same event/group and match number. A score
supersedes a cancellation or postponement. An unblocked changed future date
supersedes an old override. Explicit current cancellations or postponements
are retained, including on future-dated rows. Past unscored matches without a
clear status are pending. SOS is the mean points per
game of future scheduled opponents, calculated separately per division. Blocked games are excluded, ties in SOS use shared competition ranks, and 1
means the hardest remaining schedule. Match 4402 in F1 SD remains postponed because the source lists November 22 as “Other” without a kickoff time.

F1 SD can also be refreshed using Firefox and `geckodriver`.

```sh
npm run refresh:f1sd
```

The browser refresh stops without replacing its snapshot if GotSport returns a
CAPTCHA or the complete schedule cannot be validated.

Verify the snapshots, standings, SOS, and available saved source files.
The division verifier reads optional saved HTML from the repository root.

```sh
npm run verify:f1sd
npm run build
node scripts/verify-f1-page.mjs
```

## BU10 State Cup schedules

The unlinked `/statecup/elite-1/` and `/statecup/elite-2/` routes use the official
division names printed in the supplied PDFs. `EliteStateCup_schedule_pdf.pdf`
is **Boys U10 Super Cup**, and `Elite2StateCup_schedule_pdf.pdf` is **Boys U10
Super Cup II**. Both are from SOCAL State Cup 2027 – Youngers, GotSport event
59550. To refresh the schedules, export both division schedules as PDFs. Use
the same local filenames or pass both new paths to the importer. It identifies
the division by the PDF heading and validates match numbers across both text
extractions. Install Poppler for `pdftotext` and `pdfinfo`.

```sh
node scripts/import-statecup.mjs
node scripts/import-statecup-fall.mjs
```

The second command rebuilds `src/data/statecup-fall-records.json` from the
seven December 29 Flight 1 PDFs, their saved HTML team IDs and fixture
snapshots, and the December 29 Pre-Elite 7v7 PDF. For new exports, pass all
eight PDF paths in any order. The sources supply the displayed as-of date.
Flight 1 match numbers and ordered team pairs must agree with the existing
division snapshot. Unscored fixtures earn no points and remain eligible to
make placement provisional unless marked cancelled. A posted score clears a
stale override for this calculation. The newer 6–1 for West match 4289 is
used provisionally over November's 7–0. Both scores give the same result and
do not change any ranks in the current data. The Pre-Elite semifinal and
final rows (31560–31562) are excluded from the regular-season annotations.

Both pages use `src/data/statecup-team-mappings.json`. Review changes in a
team's age, coach, and squad designation before editing its mapping. The
current Cup PDFs have no team IDs. Confirmed mappings record the original
Fall League division and exact team name, plus the league event's team ID
where available. If team IDs differ between events, compare the team details before
recording the equivalent league team. Use an `unavailable` entry when the
identity or Fall League export is missing. Cup bracket placeholders need no
entry. Short division labels come from the Fall League records dataset.

Check refreshed records and schedules against the originals. Then verify the
built pages, including placements, annotations, robots metadata, and sitemap.

```sh
node scripts/import-statecup.mjs --check
node scripts/import-statecup-fall.mjs --check
npm run build
node scripts/verify-statecup.mjs
```
