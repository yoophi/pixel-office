import { homedir } from 'node:os';
import { join } from 'node:path';
export const connectionFile = () => process.env.PIXEL_OFFICE_CONNECTION_FILE || join(homedir(), '.local', 'state', 'pixel-office', 'connection.json');
