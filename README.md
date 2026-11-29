# MAXX Fitness staff console

React, TypeScript, Tailwind CSS, and Vite. Staff can enroll members, issue Member IDs, manage trainers and photos, set slot capacity, and review or cancel bookings.

## Development

Use Node 22.12+ and run `npm ci`, then `npm run dev`. Vite serves the console at `http://127.0.0.1:5174`. Copy `.env.example` to `.env.local` to change the API URL. Run the shared backend in the public checkout on port 8788. Use `127.0.0.1` for both apps so the browser can send the host-scoped session cookie.

Run `npm run lint`, `npm run typecheck`, and `npm run build` from this directory. [Shared API contract](https://github.com/tz-thantzin/maxx_fitness_web/blob/main/API.md).

Staff sign in with their email and password. Enroll members under Members and share their pending-activation Member ID. Members set passwords using a code sent to their registered email or phone. The backend provisions trusted staff roles in Supabase. See the public project's README for the bootstrap command. Trainer uploads are resized to at most 1000 px on the longest side and compressed at JPEG quality 0.5 before upload. The output file size depends on the source image.

## Cloudflare Pages

Build with Node 22 and `npm run build`. Deploy from this directory with `wrangler pages deploy dist --project-name maxx-fitness-admin --branch main` so the API forwarding function is included. The production browser uses `/api/v1` on its own origin. The Pages Function forwards staff requests to the public backend configured by `MAXX_API_ORIGIN` in `wrangler.jsonc`. Add the exact admin origin to the public project's `ALLOWED_ORIGINS`. Cloudflare Pages uses its SPA fallback for direct route visits. [Cloudflare Pages SPA routing](https://developers.cloudflare.com/pages/configuration/serving-pages/).

The language selector remembers the chosen language. Edit English and Myanmar strings in `src/locales/en.ts` and `src/locales/my.ts`. Trainer names and bios are kept as entered in Supabase.
