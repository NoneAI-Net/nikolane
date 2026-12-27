# Security

**Reporting:** please use *Security → Report a vulnerability* on GitHub, not a public issue. Describe how to repeat it, and leave out real tokens, places and host names. This is a spare-time project: expect an answer within about a week. Only the newest version is corrected.

## What is protected, and how

- **Sign-in to Tesla:** on Tesla's own page, so Nikolane never sees the password. Each sign-in has a secret (PKCE) that stays on the server; without it the address Tesla opens afterwards is worthless. It works once and for ten minutes, and only for the sign-in that an administrator began here. The helper script contains neither password nor token.
- **Tesla token:** stored encrypted in the app's volume, not part of backups, exports or the database page, and never given out again. It is sent only to Tesla. This protects copies of single files; whoever can read the whole volume has the key as well. The VIN is stored only there, too.
- **The car:** the app only reads. It has no code for commands or for waking the car.
- **First account:** needs a code that is shown only on the computer where the app was installed.
- **Logins:** slow password hashes (scrypt), a calculation before each try, a block after ten failures from one address, session cookies that scripts cannot read.
- **Other websites:** unknown host names and foreign origins are refused, and a strict Content-Security-Policy applies.
- **Database page:** only for administrators. Queries run in a process of their own that opens the files read-only, stops after 10 seconds and never gives out password hashes or sign-in tokens. Uploaded files are checked before anything is taken from them.
- **Containers:** the app runs without root, without extra rights and with a read-only file system.

## What you have to look after

- The refresh token may allow others to control your car. Never post it, and revoke it in your Tesla account if it got into the wrong hands.
- The app in your home network without a proxy uses plain HTTP; see the README.
- The volume `nikolane-data` holds the token; `backups/` and the backups made on the database page hold everywhere you have been. Protect both.
- Administrators may choose short passwords. If the app can be reached from the internet, use long ones.
- Every user of the app sees all data of the car, including where it is.
