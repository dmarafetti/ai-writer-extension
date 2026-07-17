import { createRoot } from 'react-dom/client';
import Popup from './Popup';
import '../../assets/tailwind.css';

// Entry point: mounting lives here, separate from the component, so React Refresh can
// hot-swap Popup (and its Tailwind classes) without re-executing this module.
createRoot(document.getElementById('root')!).render(<Popup />);
