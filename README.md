# MAXX Fitness staff console

React, TypeScript, Tailwind CSS, and Vite. Staff can enroll members, issue Member IDs, manage trainers and photos, set slot capacity, and review or cancel bookings.

## Development

Run `nvm use` to select this project’s Node version, then run `npm ci`, then `npm run dev`. Vite serves the console at `http://127.0.0.1:5174`. Vite forwards same-origin `/api` requests to the shared backend on port 8788. Run the backend from the public checkout. Set `VITE_API_BASE_URL` only when you need to override the default proxy.

Run `npm run lint`, `npm run typecheck`, and `npm run build` from this directory. [Shared API contract](https://github.com/tz-thantzin/maxx_fitness_web/blob/main/API.md).

Staff sign in with their username and password. Owners and admins can create staff accounts, and all staff can change their own password from My account. Enroll members under Members and share the Member ID and temporary password shown in the dialog. The member chooses a permanent password on first sign-in. Reset password issues a fresh temporary password and signs the member out. Owners and admins can delete members and trainers after their upcoming bookings are cancelled. Trainer uploads are resized to at most 1000 px on the longest side and compressed at JPEG quality 0.5 before upload.

## Cloudflare Pages

Build with Node 22 and `npm run build`. Deploy from this directory with `wrangler pages deploy dist --project-name maxx-fitness-admin --branch main` so the API forwarding function is included. The production browser uses `/api/v1` on its own origin. The Pages Function forwards staff requests to the public backend configured by `MAXX_API_ORIGIN` in `wrangler.jsonc`. Add the exact admin origin to the public project's `ALLOWED_ORIGINS`. Cloudflare Pages uses its SPA fallback for direct route visits. [Cloudflare Pages SPA routing](https://developers.cloudflare.com/pages/configuration/serving-pages/).

The language selector remembers the chosen language. Edit English and Myanmar strings in `src/locales/en.ts` and `src/locales/my.ts`. Trainer names and bios are kept as entered in Supabase.
