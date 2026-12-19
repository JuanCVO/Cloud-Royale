import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { resolveGameAssetUrl } from './game/assets/assetManager';
import './index.css';
import './arena.css';

// Keep a bundled cover when the optional CloudFront asset is unavailable.
if (import.meta.env.VITE_ASSETS_URL) {
  const cover = new Image();
  cover.onload = () => document.documentElement.style.setProperty('--cover-art', 'url(' + JSON.stringify(cover.src) + ')');
  cover.src = resolveGameAssetUrl('assets/sector-zero.png');
}

createRoot(document.getElementById('root')!).render(<App />);
