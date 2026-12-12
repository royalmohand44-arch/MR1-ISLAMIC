import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ThemeProvider } from './theme';
import { registerServiceWorker } from './offline';
import './tokens.css';
import './styles.css';
import './liquid.css';
import './features.css';
import './editorial.css';
import './mushaf.css';
import './theme.css';
import './polish.css';
import './quran-experience.css';

registerServiceWorker();

createRoot(document.getElementById('root')).render(<ThemeProvider><App/></ThemeProvider>);
