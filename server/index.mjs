import { createApp } from './app.mjs';

const demo = process.argv.includes('--demo');
const port = Number(process.env.PORT || 4100);
const { app } = createApp({
  file: process.env.PRESSING_DB || (demo ? 'data/demo.sqlite' : 'data/pressing.sqlite'),
  demo,
  staffEmail: process.env.STAFF_EMAIL,
  staffPassword: process.env.STAFF_PASSWORD,
});
app.listen(port, '0.0.0.0', () => console.log(`Pressing Suivi · http://localhost:${port}${demo ? ' · mode démonstration' : ''}`));
