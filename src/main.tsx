import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {registerAppServiceWorker} from './game/pwa.ts';
import './index.css';

registerAppServiceWorker();
createRoot(document.getElementById('root')!).render(<App />);
