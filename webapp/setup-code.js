// docker compose exec webapp node setup-code.js : the code for creating the first account
import auth from './auth.js';
const code = (await auth(process.env.AUTH_DB || '/data/auth.db')).setupCode();
if (code) console.log(code); else console.error('The first account exists already. For a forgotten password: node reset-password.js <name>');
process.exit(code ? 0 : 1);
