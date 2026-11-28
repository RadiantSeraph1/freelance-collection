# Competition admin prototype

Requires Node.js 20 or newer. No dependencies or database.

From this directory, run `ADMIN_PASSWORD='your-own-long-password' node server.mjs` (choose a unique password of at least 12 characters). Open http://127.0.0.1:3000 and sign in with username `admin` and your chosen password. Set `ADMIN_USER` to override the username.

The dashboard contains fictional sample results only. Sessions and login throttling are held in memory and reset on restart. There is no participant data collection or connection to the simulation. Do not expose this local prototype to the public internet. Before production use, review authentication, HTTPS, secure cookies, session storage, rate limiting and privacy controls. Never commit secrets.
