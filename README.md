# Abhishek Anand · Portfolio

A responsive portfolio built with HTML, CSS and JavaScript. The public site includes an interactive point cloud, illustrated project case studies, education and internship history, writing samples and a contact form. An Express server manages the project catalogue and private inbox.

## Local setup

Use Node.js 24 or later and npm. In the project folder run

```sh
cd backend
npm ci
npm run preview
```

Open [the portfolio](http://127.0.0.1:3000) or [owner sign-in](http://127.0.0.1:3000/login.html). The first preview creates a local `.env` file with a random password and a placeholder owner email. Find `ADMIN_EMAIL` and `ADMIN_PASSWORD` there. You can replace both locally and restart. The preview never overwrites an existing file.

- This preview only listens on the local computer. It saves data in `backend/.local/portfolio.sqlite` and does not need MongoDB.
- Press Ctrl+C to stop. Run `npm run preview` again to reopen the site with saved changes.
- The owner can create, edit and remove projects. The inbox supports read status, removal and replies through the owner's email app.
- A submitted message goes into the dashboard inbox. The application does not send notification emails.

For a quick visual tour, open [frontend/index.html](frontend/index.html) directly. The root HTML file also forwards static hosts to that page. Static copies show the original projects and GitHub link. Sign-in, form delivery and database changes require the Express server.

## Personalising the site

| File | Purpose |
| --- | --- |
| `frontend/index.html` | Introduction, experience, education, skills, writing and profile links |
| `frontend/css/style.css` | Public layout, colours, typography and breakpoints |
| `frontend/js/sculpture.js` | Interactive trefoil. Drag or use arrow keys, Home to reset, or pause the motion. |
| `frontend/js/catalog.js` | Projects for the static preview and the first database startup |
| `frontend/assets/` | Original SVG artwork and locally served fonts |
| `frontend/login.html`, `frontend/admin.html` | Owner sign-in, editor and inbox |
| `backend/config/db.js` | MongoDB storage and the local preview adapter |

After initial setup the dashboard is the source of project data for that server. Changes persist across restarts. The static catalogue stays separate, and edits to it do not overwrite a populated database.

## Run with MongoDB

1. Keep the repository layout intact so the server can locate `frontend`. Install packages in `backend` using `npm ci`.
2. Use the hosting platform’s private environment settings or, locally, copy `backend/.env.example` to `backend/.env`. Use a dedicated database and set `MONGODB_URI`. Set `LOCAL_PREVIEW=false`.
3. Set `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` of 14 to 128 characters. Use separate credentials for development and production. A credential change takes effect on restart and invalidates the existing session.
4. For a public server set `NODE_ENV=production` and `PUBLIC_ORIGIN` to the exact HTTPS origin with no path. Route requests for the frontend and API through the same origin. Use `TRUST_PROXY=1` only behind exactly one trusted proxy that overwrites forwarded headers. The platform may supply `PORT`.
5. Start with `npm start` from `backend`. Verify a test message appears in the inbox and sign out.

The server serves only the frontend. Keep `.env`, databases and other secrets outside public folders and version control. The server hashes owner passwords with scrypt, stores session digests and expires sessions after eight hours. Login and form submission have per-process rate limits. Use a shared limiter before running multiple replicas.

## Verification

Run `npm test` in `backend` for tests covering authentication, origin checks, rate limits, persistence, input validation and inbox permissions. The tests use isolated local storage.

## Credits

Manrope and IBM Plex Mono are distributed under the SIL Open Font License. The licence files are in [frontend/assets/fonts](frontend/assets/fonts/).
