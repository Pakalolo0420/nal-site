// Pulls site content from the NashApts Airtable base into src/data/*.json before each build.
// Needs AIRTABLE_TOKEN (read-only, set in the host's environment variables, never in the repo).
// Without a token the build uses the committed snapshot in src/data/.
// TODO at cutover: map Neighborhoods, Reviews (Show on Site), Content (Approved blog posts) and Photo Picks (Website URL).
if (!process.env.AIRTABLE_TOKEN) { console.log('No AIRTABLE_TOKEN: using the src/data snapshot.'); process.exit(0); }
console.log('Airtable pull not wired yet for the test build: using the src/data snapshot.');
