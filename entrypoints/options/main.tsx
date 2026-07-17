import { createRoot } from 'react-dom/client';
import Options from './Options';
import '../../assets/tailwind.css';

// Title shown by Chrome for the options page (tab / Extension options dialog),
// including the current extension version from the manifest.
document.title = `AI Writing Assistant v${chrome.runtime.getManifest().version}`;

// Entry point: mounting lives here, separate from the component, so React Refresh can
// hot-swap Options (and its Tailwind classes) without re-executing this module.
createRoot(document.getElementById('root')!).render(<Options />);
