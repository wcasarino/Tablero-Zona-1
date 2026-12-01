const XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export function sheetDownloadError(error: string, status: number): Response {
  return Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function downloadGoogleSheet(sheetLink: string): Promise<Response> {
  const sheetId = sheetLink.trim().match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)(?=[/?#]|$)/)?.[1];
  if (!sheetId) {
    return sheetDownloadError('El archivo link.txt no contiene un enlace válido de Google Sheets.', 500);
  }

  const exportUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=xlsx`;

  try {
    const response = await fetch(exportUrl, { signal: AbortSignal.timeout(15_000) });
    const contentType = response.headers.get('content-type')?.split(';')[0];

    if (!response.ok || contentType !== XLSX_CONTENT_TYPE) {
      await response.body?.cancel();
      if (response.status === 404) {
        return sheetDownloadError('Google Sheets no encuentra la planilla configurada. Verifique que siga existiendo y que el enlace sea correcto.', 404);
      }
      if ([401, 403].includes(response.status) || (response.ok && contentType === 'text/html')) {
        return sheetDownloadError('Google Sheets no permite descargar la planilla con el enlace configurado. Revise sus permisos de lectura y descarga.', 403);
      }
      if (response.status === 429) {
        return sheetDownloadError('Google Sheets recibió demasiadas solicitudes. Intente actualizar nuevamente en unos minutos.', 429);
      }
      return sheetDownloadError('Google Sheets no devolvió una planilla Excel válida. Intente actualizar nuevamente.', 502);
    }

    return new Response(await response.arrayBuffer(), {
      headers: {
        'Content-Type': XLSX_CONTENT_TYPE,
        'Content-Disposition': 'attachment; filename="DATOSTABLERO.xlsx"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      return sheetDownloadError('Google Sheets tardó demasiado en responder. Intente actualizar nuevamente.', 504);
    }
    return sheetDownloadError('No se pudo conectar con Google Sheets. Intente actualizar nuevamente.', 502);
  }
}
