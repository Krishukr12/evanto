import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import { Providers } from '@/components/providers';
import { AppErrorBoundary } from '@/components/app-error-boundary';
import { App } from '@/App';
import './index.css';

const fontStack = '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';

document.documentElement.classList.add('workspace-app');
document.documentElement.style.setProperty('--font-sans', fontStack);
document.documentElement.style.setProperty('--font-display', fontStack);
document.documentElement.style.setProperty('--font-body', fontStack);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AppErrorBoundary>
        <Providers>
          <App />
        </Providers>
      </AppErrorBoundary>
    </BrowserRouter>
  </StrictMode>,
);
