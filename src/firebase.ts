import { Turno, Profesional, Guardia, Agenda, FechaAgenda } from './types';
import sheetLinkRaw from '../link.txt?raw';

const DEFAULT_SHEET_URL = 'https://docs.google.com/spreadsheets/d/17umWewlC-uF4t6zz5q7IGTdajfoLFahZc5e7WEoquSA/edit?usp=sharing';
const XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface ApiErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
}

function handleApiError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: ApiErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path
  };
  console.error('API Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate backend connection
export async function testConnection(): Promise<boolean> {
  try {
    const res = await fetch('/api/test-connection');
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) return false;
    const data = await res.json();
    return Boolean(data.connected);
  } catch {
    return false;
  }
}

// Get Google Sheets configuration
export async function getSheetsConfig(): Promise<{ sheetUrl: string }> {
  try {
    const res = await fetch('/api/sheets/config');
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return { sheetUrl: sheetLinkRaw?.trim() || DEFAULT_SHEET_URL };
    }
    return await res.json();
  } catch {
    return { sheetUrl: sheetLinkRaw?.trim() || DEFAULT_SHEET_URL };
  }
}

// Save Google Sheets configuration
export async function saveSheetsConfig(sheetUrl: string): Promise<void> {
  const apiPath = '/api/sheets/config';
  try {
    const res = await fetch(apiPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sheetUrl })
    });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  } catch (error) {
    handleApiError(error, OperationType.WRITE, apiPath);
  }
}

function extractSheetId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)(?=[/?#]|$)/);
  if (match?.[1]) return match[1];
  if (!trimmed.includes('/') && trimmed.length >= 15) return trimmed;
  return null;
}

async function fetchGoogleSheetDirect(): Promise<ArrayBuffer> {
  const rawLink = sheetLinkRaw?.trim() || DEFAULT_SHEET_URL;
  const sheetId = extractSheetId(rawLink) || extractSheetId(DEFAULT_SHEET_URL);
  if (!sheetId) {
    throw new Error('No se encontró un enlace válido de Google Sheets para sincronizar.');
  }

  const exportUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=xlsx`;
  const response = await fetch(exportUrl);
  const contentType = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();

  if (!response.ok || contentType !== XLSX_CONTENT_TYPE) {
    if (response.status === 404) {
      throw new Error('Google Sheets no encuentra la planilla configurada. Verifique que siga existiendo y que el enlace sea correcto.');
    }
    if ([401, 403].includes(response.status) || (response.ok && contentType === 'text/html')) {
      throw new Error('Google Sheets no permite descargar la planilla con el enlace configurado. Revise sus permisos de lectura y descarga.');
    }
    if (response.status === 429) {
      throw new Error('Google Sheets recibió demasiadas solicitudes. Intente actualizar nuevamente en unos minutos.');
    }
    throw new Error(`No se pudo descargar la planilla de Google Sheets (HTTP ${response.status}).`);
  }

  return response.arrayBuffer();
}

// Fetch Google Sheet binary XLSX through backend proxy, falling back to direct browser CORS download on static hosts (e.g. Cloudflare Workers)
export async function fetchGoogleSheetBuffer(): Promise<ArrayBuffer> {
  let shouldFallbackToDirect = false;

  try {
    const res = await fetch('/api/sheets/fetch', { method: 'POST' });
    const contentType = res.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();

    if (res.ok && contentType === XLSX_CONTENT_TYPE) {
      return res.arrayBuffer();
    }

    if (contentType === 'application/json') {
      const details = await res.json().catch(() => null);
      if (typeof details?.error === 'string') {
        throw new Error(details.error);
      }
    }

    // Static asset hosts (Cloudflare Workers, GitHub Pages, etc.) return 404, 405, or SPA index.html for POST /api/sheets/fetch
    if (res.status === 404 || res.status === 405 || contentType === 'text/html') {
      shouldFallbackToDirect = true;
    } else {
      throw new Error(`El servicio de sincronización no respondió correctamente (HTTP ${res.status}).`);
    }
  } catch (error) {
    if (
      error instanceof TypeError ||
      (error instanceof Error && /failed to fetch|networkerror|load failed/i.test(error.message))
    ) {
      shouldFallbackToDirect = true;
    } else {
      throw error;
    }
  }

  if (shouldFallbackToDirect) {
    return fetchGoogleSheetDirect();
  }

  throw new Error('No se pudo obtener la planilla desde el servicio de sincronización.');
}

// Fetch all turnos
export async function fetchTurnos(): Promise<Turno[]> {
  const apiPath = '/api/turnos';
  try {
    const res = await fetch(apiPath);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    return await res.json();
  } catch (error) {
    handleApiError(error, OperationType.LIST, apiPath);
  }
}

// Save list of turnos in bulk
export async function saveTurnos(newTurnos: Turno[]): Promise<void> {
  const apiPath = '/api/turnos/bulk';
  try {
    const res = await fetch(apiPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ turnos: newTurnos })
    });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  } catch (error) {
    handleApiError(error, OperationType.WRITE, apiPath);
  }
}

// Replace all turnos (deletes existing and sets new)
export async function replaceTurnos(newTurnos: Turno[]): Promise<void> {
  const apiPath = '/api/turnos/replace';
  try {
    const res = await fetch(apiPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ turnos: newTurnos })
    });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  } catch (error) {
    handleApiError(error, OperationType.WRITE, apiPath);
  }
}

// Clear specific turnos by ID
export async function clearAllTurnos(existingIds: string[]): Promise<void> {
  const apiPath = '/api/turnos/clear';
  try {
    const res = await fetch(apiPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: existingIds })
    });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  } catch (error) {
    handleApiError(error, OperationType.DELETE, apiPath);
  }
}

// Fetch all profesionales
export async function fetchProfesionales(): Promise<Profesional[]> {
  const apiPath = '/api/profesionales';
  try {
    const res = await fetch(apiPath);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    return await res.json();
  } catch (error) {
    handleApiError(error, OperationType.LIST, apiPath);
  }
}

// Save list of profesionales in bulk
export async function saveProfesionales(newProf: Profesional[]): Promise<void> {
  const apiPath = '/api/profesionales/bulk';
  try {
    const res = await fetch(apiPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profesionales: newProf })
    });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  } catch (error) {
    handleApiError(error, OperationType.WRITE, apiPath);
  }
}

// Replace all profesionales (deletes existing and sets new)
export async function replaceProfesionales(newProf: Profesional[]): Promise<void> {
  const apiPath = '/api/profesionales/replace';
  try {
    const res = await fetch(apiPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profesionales: newProf })
    });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  } catch (error) {
    handleApiError(error, OperationType.WRITE, apiPath);
  }
}

// Clear specific profesionales
export async function clearAllProfesionales(existingIds: string[]): Promise<void> {
  const apiPath = '/api/profesionales/clear';
  try {
    const res = await fetch(apiPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: existingIds })
    });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  } catch (error) {
    handleApiError(error, OperationType.DELETE, apiPath);
  }
}

// Fetch guardias
export async function fetchGuardias(): Promise<Guardia[]> {
  const apiPath = '/api/guardias';
  try {
    const res = await fetch(apiPath);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    return await res.json();
  } catch (error) {
    handleApiError(error, OperationType.LIST, apiPath);
  }
}

// Replace guardias
export async function replaceGuardias(newGuardias: Guardia[]): Promise<void> {
  const apiPath = '/api/guardias/replace';
  try {
    const res = await fetch(apiPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guardias: newGuardias })
    });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  } catch (error) {
    handleApiError(error, OperationType.WRITE, apiPath);
  }
}

// Clear specific guardias
export async function clearAllGuardias(existingIds: string[]): Promise<void> {
  const apiPath = '/api/guardias/clear';
  try {
    const res = await fetch(apiPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: existingIds })
    });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  } catch (error) {
    handleApiError(error, OperationType.DELETE, apiPath);
  }
}

// Fetch agendas
export async function fetchAgendas(): Promise<Agenda[]> {
  const apiPath = '/api/agendas';
  try {
    const res = await fetch(apiPath);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    return await res.json();
  } catch (error) {
    handleApiError(error, OperationType.LIST, apiPath);
  }
}

// Replace agendas
export async function replaceAgendas(data: Agenda[]): Promise<void> {
  const apiPath = '/api/agendas/replace';
  try {
    const res = await fetch(apiPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data })
    });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  } catch (error) {
    handleApiError(error, OperationType.WRITE, apiPath);
  }
}

// Fetch fecha-agenda
export async function fetchFechaAgenda(): Promise<FechaAgenda | null> {
  const apiPath = '/api/fecha-agenda';
  try {
    const res = await fetch(apiPath);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    return await res.json();
  } catch (error) {
    handleApiError(error, OperationType.LIST, apiPath);
  }
}

// Replace fecha-agenda
export async function replaceFechaAgenda(data: FechaAgenda): Promise<void> {
  const apiPath = '/api/fecha-agenda/replace';
  try {
    const res = await fetch(apiPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data })
    });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  } catch (error) {
    handleApiError(error, OperationType.WRITE, apiPath);
  }
}
