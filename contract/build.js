// node contract/build.js : writes openapi.json, the contract as one file in English, for apps in any language.
// It is kept in the repository so that every change of the interface can be seen; test/project.test.js checks that it is up to date.
import { readFileSync, writeFileSync } from 'node:fs';
import openapi from './openapi.js';

const { version } = JSON.parse(readFileSync(new URL('../server/package.json', import.meta.url)));
export const text = JSON.stringify(openapi('en', version), null, 1) + '\n';
if (import.meta.main) writeFileSync(new URL('openapi.json', import.meta.url), text);
