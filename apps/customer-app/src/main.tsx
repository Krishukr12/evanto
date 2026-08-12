import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource/fraunces/400.css';
import '@fontsource/fraunces/500.css';
import '@fontsource/fraunces/600.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import { Providers } from '@/components/providers';
import { App } from '@/App';
import './index.css';

document.documentElement.style.setProperty('--font-fraunces', '"Fraunces", Georgia, serif');
document.documentElement.style.setProperty('--font-plex', '"IBM Plex Sans", system-ui, sans-serif');
document.documentElement.style.setProperty('--font-display', 'var(--font-fraunces)');
document.documentElement.style.setProperty('--font-body', 'var(--font-plex)');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Providers>
        <App />
      </Providers>
    </BrowserRouter>
  </StrictMode>,
);
