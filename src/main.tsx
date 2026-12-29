import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (!('Capacitor' in window && (window as any).Capacitor.isNativePlatform())) {
  registerSW({immediate: true});
}

createRoot(document.getElementById('root')!).render(<App />);
