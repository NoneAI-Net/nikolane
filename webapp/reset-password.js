// docker compose exec webapp node reset-password.js <name>
import auth from './auth.js';
const a = await auth(process.env.AUTH_DB || '/data/auth.db'), name = process.argv[2];
if (!name) { console.log('Accounts: ' + a.users().map(u => `${u.name} (${u.role})`).join(', ') + '\nUsage: node reset-password.js <name>'); process.exit(1); }
const pw = await a.reset(name).catch(() => null);
console.log(pw ? `New password for ${name}: ${pw}\nPlease change it in the app's settings.` : 'No such account.');
process.exit(pw ? 0 : 1);
