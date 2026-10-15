import { mergeConfig } from 'vite';
import { officeViteConfig } from '@pixel-office/assets/vite';
const proxy = { '/api/agents': { target: 'http://127.0.0.1:5198', changeOrigin: true } };
export default mergeConfig(officeViteConfig(), { server: { proxy }, preview: { proxy } });
