import { copyFile, mkdir } from 'node:fs/promises';
await mkdir('public', { recursive: true });
await Promise.all(['index.html', 'style.css', 'app.js', 'sync.js'].map(file => copyFile(file, 'public/' + file)));
