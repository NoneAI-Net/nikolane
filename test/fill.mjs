// Writes 60 invented days into the app's own file, before the app starts. Used by test/run.sh.
import createRecorder from '../recorder.js';
import createSentry from '../sentry.js';
import createPlaces from '../places.js';
import invent, { HOME } from '../invent.js';

const file = '/data/history.db', sentry = createSentry(file), record = createRecorder(file, id => places.price(id)), places = createPlaces(record, { allowed: () => false });
places.save(null, HOME); record.db.exec('PRAGMA synchronous = OFF'); invent(record, null);
