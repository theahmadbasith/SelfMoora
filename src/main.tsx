import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { startTheme } from './lib/theme';

// Apply saved theme on initial load
const savedTheme = localStorage.getItem('moora_darkMode');
if (savedTheme === 'dark' || savedTheme === 'true') {
  document.documentElement.classList.add('dark');
} else if (!savedTheme) {
  if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
    document.documentElement.classList.add('dark');
    localStorage.setItem('moora_darkMode', 'true');
  }
}

window.addEventListener('vite:preloadError', () => {
  window.location.reload();
});

startTheme();

// Mount app immediately
createRoot(document.getElementById('root')!).render(<App />);
