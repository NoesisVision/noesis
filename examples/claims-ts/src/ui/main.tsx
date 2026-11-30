import { createRoot } from 'react-dom/client';
import { App } from './app.tsx';
import { createClient } from './client.ts';

const root = document.getElementById('root');
if (root === null) throw new Error('The page has no #root');

createRoot(root).render(
  <App client={createClient((path, init) => fetch(path, init))} />,
);
