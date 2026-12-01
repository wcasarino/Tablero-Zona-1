import { readFile } from 'node:fs/promises';
import type { Config } from '@netlify/server';
import { downloadGoogleSheet, sheetDownloadError } from './google-sheets.ts';

export const config: Config = { path: '/api/sheets/fetch' };

export default async function handleRequest(request: Request): Promise<Response> {
  if (new URL(request.url).pathname !== '/api/sheets/fetch') {
    return sheetDownloadError('Ruta no encontrada.', 404);
  }
  if (request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  }

  const sheetLink = await readFile(new URL('../../link.txt', import.meta.url), 'utf8').catch(() => null);
  if (sheetLink === null) {
    return sheetDownloadError('No se encontró el archivo link.txt en el servidor.', 500);
  }
  return downloadGoogleSheet(sheetLink);
}
