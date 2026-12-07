import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ThemeProvider } from './theme';
import './styles.css';
import './liquid.css';
import './features.css';
import './editorial.css';
import './mushaf.css';
import './theme.css';

createRoot(document.getElementById('root')).render(<ThemeProvider><App/></ThemeProvider>);
