# Digital Home website (ORVIBO)

The company website of Digital Home, official ORVIBO distributor in Iraq, with a separate admin panel.

**Pages.** The **home page** sells: hero and promises → product categories → picks → solutions by kind of place →
the official agency → live scenes to try (lighting, colour quality, MixPad, lock, curtains, climate, phone) → ORVIBO and
the comparison → how we work → projects → about → warranty → questions → contact. The **products page** (`/products`)
is the whole catalogue: search in Arabic or English (also by model number and everyday words such as «سويج»),
nine categories, colours, details, and a link for every category (`?c=`), search (`?q=`) and product (`?p=`).

**Requests.** There are no prices. Visitors add products to a list and send it with their name and phone number, ask for
a free consultation or a showroom visit, or have a serial number checked. Requests are stored on the server and
appear in the admin panel under **Customer requests**, where they can be answered by phone or WhatsApp, marked as
answered, downloaded as a table or deleted. They are deleted automatically after a year. WhatsApp buttons appear
across the site as soon as a WhatsApp number is entered in **Contact & branches**.

**Sharing and search engines.** The Worker writes the title, description, preview picture and structured data
(branches, questions, products) of each address into the page, and serves `/sitemap.xml` and `/robots.txt`.
Preview pictures for the built-in products are in `public/img/og/`.

Every product section is a **real photo of a real room, relit live** as the visitor uses the controls:
lamps and LED lines fade and change colour, night falls, curtains slide across the window, the TV
plays, the AC blows air and the room cools, the front door swings open onto the street. Curtains, TV
screens and the AC follow the angle of the wall in the photo and pass behind the furniture in front of
them; lights fade, the motor speeds up and slows down, and dusk falls gradually. The controls sit
beside the photo (just below it on phones), so the picture and its controls move together and every
change is seen as it happens. Tapping a lamp, the AC, the TV or the curtain in
the photo works too. The phone section is an app in the style of ORVIBO Home (`js/app.js`) with four
working tabs. **Home** has the whole-home summary, favourite scenes, groups, rooms and devices. **Scenes** has ready
scenes (some for the whole home, some for the room shown), automations that can be switched on and tried, and groups
of devices that move together; visitors can save scenes and groups of their own, kept in their browser. **Security**
has arming modes with a countdown, sensors to try, an alarm and a log, linked to the smart lock demo. **Me** has the
family, rooms and devices, messages, voice assistants and settings. It is a simulation and says so. On the home tab,
tapping any device opens its control screen at once (a brightness bar and white tone for
lights, the opening of curtains, a temperature dial with mode and fan for the AC, a remote for the TV,
and unlock, one-time code, doorbell camera and history for the lock), while the round button on a card
switches it on or off. The photo beside the phone shows the room chosen in the app, and every change
also reaches that room's own section. In the colour quality section the visitor drags a line across a real still life
to compare ORVIBO light with an ordinary one, and can switch on a "slow-motion camera" that shows
flicker.

The ORVIBO devices are shown with their **official product photos** from ORVIBO's global website
(`public/img/products/`): the MixPad 12, 7 and 4 panels (with the live screen laid on the real glass),
the V5 and C1 smart locks (the inside of the lock is fitted on the door in the photo, the outside is
the touchable keypad), SOPRO and Gauss lights, the G1 curtain motor, TS41 thermostat, Magic Dot IR
controller, MixSwitch, MixSense S361 and the sensors, camera and button. The full current ORVIBO range is in the
catalogue with photos and specifications: five MixPad panels, two locks, eight SOPRO / Gauss / ceiling
lights, four switch families, seven sensors and buttons, two cameras, the TS41 thermostat, Magic Dot
and five MixStation climate and hot-water systems; "More products" groups them under headings.
Descriptions are written for this site; specifications follow ORVIBO's product pages. Track lights, LED strips,
pendants and wall washers have no photo on ORVIBO's site and keep a drawing; upload a photo for any
product in the admin panel and it replaces the default everywhere.

Arabic and English, light and dark mode, phones to desktops.

## Admin panel — `/admin.html`

Sign in with a username and password, then edit:

- **customer requests** (see above)
- **marketing sections**: promises, category names and photos, solutions and their products, the agency and its
  certificate photo, the steps, and the questions and answers
- brand, colours and the hero text
- About us, the ORVIBO text, advantages and the comparison table
- the colour-quality comparison (Ra values, labels, points)
- which sections show and in what order, and every section title
- **scene photos**: replace the photo of any scene with one from your own projects, then click on it to
  place the lamps (and where their light lands), LED lines, windows with curtains, the TV, the AC, the
  door, the lock and wall screens; drag the markers to adjust them, and drag the four corners of a
  window, TV or AC to match the angle of the wall
- products: add, edit, hide, delete or reorder; name, description and specifications in both
  languages, photos, colours, category, the “new” mark, the home-page picks, and where it appears in the live scenes
- our work: projects with location, type, year, description, devices used and photos
- branches (phones, WhatsApp, map link) and contact details
- the admin username and password
- backup (download / restore the content) and reset to defaults

Press **Save** to publish the changes.

## Content from the ORVIBO 2026 catalogue

Company profile, branches, projects, warranty, product specifications and the pictures added in December
2026 come from the unified ORVIBO 2026 catalogue. [catalogue/orvibo-2026.md](catalogue/orvibo-2026.md) lists
all of it in one place, and [catalogue/digital-home-page.md](catalogue/digital-home-page.md) lists what was added from
Digital Home's own product page. Everything can be edited in the admin panel, including the branches, the warranty
periods, the ORVIBO figures and the reference projects.

## Deploy on Cloudflare Workers

1. Cloudflare dashboard → **Workers & Pages → Create → Import a repository** → choose this
   repository. Name the Worker `digital-home-photo`, set the **production branch** to `photo-scenes` and the
   **Root directory** to `web`, and keep the deploy command `npx wrangler deploy`. Deploy.
   This version is a website of its own: it does not replace the simulator site (`orvibo-smart-home`).
2. The content storage (a KV namespace bound as `CONTENT`) is created automatically on the first
   deploy.
3. Open the Worker → **Settings → Variables and Secrets** and add two **secrets**:
   `ADMIN_USER` and `ADMIN_PASSWORD` (at least 8 characters). Redeploy if asked.
4. Go to `https://<your-worker>.workers.dev/admin.html` and sign in.

After the first sign-in you can change the username and password from **Account**; the new ones
are stored hashed in KV and take over from the secrets.

From a computer with Node.js instead:

```bash
cd web
npx wrangler deploy
npx wrangler secret put ADMIN_USER
npx wrangler secret put ADMIN_PASSWORD
```

## How it is built

| Path | Purpose |
| --- | --- |
| `public/index.html`, `public/js/site.js` | The website |
| `public/js/photo.js` | The live photo scenes: relighting, curtains, TV, AC, door, colour comparison |
| `public/js/devices.js` | Drawings of the ORVIBO devices, used when no product photo is uploaded |
| `public/img/` | The default room photos |
| `public/js/content.js` | Default content (Arabic and English) |
| `public/js/store.js` | Loads and saves content, photos and the admin sign-in |
| `public/admin.html`, `public/js/admin.js` | The admin panel |
| `src/worker.js` | Cloudflare Worker: content, photos, sign-in |
| `wrangler.jsonc` | Cloudflare configuration |

Security: passwords are stored as PBKDF2 hashes; the session is a signed, HTTP-only, SameSite
cookie that expires after 12 hours and is invalidated when the password changes; every change
request must carry a custom header; sign-in is locked for 15 minutes after 10 wrong attempts from the
same address.

Opened as plain files (without the Worker), the site still works in a preview mode: the admin
account and the edits are kept in that browser only.

## Notes

- Product descriptions and specifications are starting content written for this site, not copied
  from ORVIBO data sheets; check them in the admin panel before going live.
- The colour comparison is an illustration of the difference between high and ordinary colour
  rendering; the Ra values shown are editable.
- The three projects in "Our work" are marked as examples; replace them with real ones.
- The default room photos come from Pexels (free for commercial use, no attribution required). Replace
  them with photos of your own projects from **Scene photos** in the admin panel.
