import { cp } from 'node:fs/promises';
// standalone 服务需要和服务端入口一起发布静态资源。
await cp('.next/static', '.next/standalone/.next/static', { recursive: true });
await cp('public', '.next/standalone/public', { recursive: true });
