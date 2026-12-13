// Try Apply for me safely: the app on a throwaway in-memory database plus the practice
// sponsor. Nothing touches .data/ or any outside organization.
//   npm run apply:demo   then open http://127.0.0.1:4279/dashboard/search
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';
import { startProvider } from '../provider.mjs';
import { makeCatalog } from '../public/catalog.mjs';
import { startSandbox } from './sandbox.mjs';

const sandbox = await startSandbox({ port: Number(process.env.AWARD_APPLY_SANDBOX_PORT || '4180') });
const catalog = [...makeCatalog(), sandbox.award('sandbox-sponsor'), sandbox.award('sandbox-network')];
const provider = await startProvider({ catalog });
const server = createApp({ catalog, provider, apply: { recipes: join(dirname(fileURLToPath(import.meta.url)), 'recipes') } });
server.listen(Number(process.env.PORT || '4279'), '127.0.0.1', () => {
  console.log('Apply for me demo: http://127.0.0.1:' + server.address().port + '/dashboard/search');
  console.log('Practice sponsor:  ' + sandbox.url('sandbox-sponsor'));
  console.log('Network-style form: ' + sandbox.url('sandbox-network'));
});
