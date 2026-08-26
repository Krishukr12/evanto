import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Providers } from '@/components/providers';
import { App } from '@/App';
import './index.css';

document.documentElement.style.setProperty(
  '--font-display',
  '"Cormorant Garamond", Georgia, serif',
);
document.documentElement.style.setProperty(
  '--font-body',
  '"IBM Plex Sans", Arial, sans-serif',
);
document.documentElement.style.setProperty(
  '--font-mono',
  '"IBM Plex Mono", ui-monospace, monospace',
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Providers>
        <App />
      </Providers>
    </BrowserRouter>
  </StrictMode>,
);
