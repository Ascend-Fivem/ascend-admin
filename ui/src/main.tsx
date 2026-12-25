import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';
import { inBrowser } from './nui/fetchNui';
import { AdminProvider } from './state';

const Preview = lazy(() => import('./mocks/Preview'));

const root = document.getElementById('root');
if (!root) throw new Error('The page has no #root element.');

createRoot(root).render(
  <StrictMode>
    <AdminProvider>
      <App />
      {inBrowser && (
        <Suspense>
          <Preview />
        </Suspense>
      )}
    </AdminProvider>
  </StrictMode>,
);
