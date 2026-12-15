import React, { useMemo } from 'react';
import { cn } from '../lib/utils';

export default function KPICards({ 
  data, 
  activeTab = 'AMBULATORIO',
}: { 
  data: any[]; 
  activeTab?: 'AMBULATORIO' | 'GUARDIA';
}) {
  const metrics = useMemo(() => {
    const totalRecords = data.length;
    
    if (activeTab === 'GUARDIA') {
      const diasTotal = new Set(data.filter(d => d.fecha).map(d => d.fecha)).size;
      const promedioDiario = diasTotal > 0 ? (totalRecords / diasTotal) : 0;
      const ateXDia = Math.round(promedioDiario);

      const triageCounts: Record<string, number> = {
        'Sin asignar': 0,
        'RESUCITACION': 0,
        'EMERGENCIA': 0,
        'URGENCIA': 0,
        'URGENCIA MENOR': 0,
        'SIN URGENCIA': 0,
        'Obito': 0,
      };

      data.forEach(g => {
        const raw = String(g.nivel || '').trim();
        const lower = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (!raw || lower.includes('sin asignar') || lower === 'sin nivel' || lower === 'desconocido' || lower === '-') {
          triageCounts['Sin asignar']++;
        } else if (lower.includes('resucita')) {
          triageCounts['RESUCITACION']++;
        } else if (lower.includes('emergencia')) {
          triageCounts['EMERGENCIA']++;
        } else if (lower.includes('urgencia menor') || lower.includes('menor')) {
          triageCounts['URGENCIA MENOR']++;
        } else if (lower.includes('sin urgencia') || lower.includes('no urgente')) {
          triageCounts['SIN URGENCIA']++;
        } else if (lower === 'urgencia' || lower.includes('urgencia')) {
          triageCounts['URGENCIA']++;
        } else if (lower.includes('obito')) {
          triageCounts['Obito']++;
        } else {
          triageCounts['Sin asignar']++;
        }
      });

      const triageList = [
        { label: 'Sin asignar', count: triageCounts['Sin asignar'], dotColor: 'bg-slate-400' },
        { label: 'RESUCITACION', count: triageCounts['RESUCITACION'], dotColor: 'bg-rose-600' },
        { label: 'EMERGENCIA', count: triageCounts['EMERGENCIA'], dotColor: 'bg-amber-500' },
        { label: 'URGENCIA', count: triageCounts['URGENCIA'], dotColor: 'bg-yellow-500' },
        { label: 'URGENCIA MENOR', count: triageCounts['URGENCIA MENOR'], dotColor: 'bg-emerald-500' },
        { label: 'SIN URGENCIA', count: triageCounts['SIN URGENCIA'], dotColor: 'bg-blue-500' },
        { label: 'Obito', count: triageCounts['Obito'], dotColor: 'bg-slate-800' },
      ].map(item => ({
        ...item,
        pct: totalRecords > 0 ? ((item.count / totalRecords) * 100).toFixed(1) + '%' : '0.0%',
      }));

      return {
        totalGuardias: totalRecords.toLocaleString('es-AR'),
        ateXDia: ateXDia.toLocaleString('es-AR'),
        triageList,
      };
    }

    const totalAtenciones = data.reduce(
      (acc, d) => acc + (d.atenciones !== undefined ? (Number(d.atenciones) || 0) : 1),
      0
    );
    const atencionesExactSum = data.reduce((acc, d) => acc + (Number(d.atenciones) || 0), 0);
    const noAtendidoRaw = data.reduce((acc, d) => acc + (Number(d.noAtendido) || 0), 0);
    const ausenteRaw = data.reduce((acc, d) => acc + (Number(d.ausente) || 0), 0);
    const suspendidoRaw = data.reduce((acc, d) => acc + (Number(d.suspendido) || 0), 0);
    const anotadosRaw = atencionesExactSum + noAtendidoRaw + ausenteRaw + suspendidoRaw;

    const fmtIntPct = (num: number, den: number) =>
      den > 0 ? Math.round((num / den) * 100) + '%' : '0%';

    const totalAtencionesPct = fmtIntPct(atencionesExactSum, anotadosRaw);
    const anotadosPct = anotadosRaw > 0 ? '100%' : '0%';
    const noAtendidoPct = fmtIntPct(noAtendidoRaw, anotadosRaw);
    const ausentePct = fmtIntPct(ausenteRaw, anotadosRaw);
    const suspendidoPct = fmtIntPct(suspendidoRaw, anotadosRaw);

    const conTurnoCountRaw = data.reduce((acc, d) => {
      if (typeof d.conTurno === 'number') return acc + (Number(d.conTurno) || 0);
      const t = String(d.tipo || '').trim().toLowerCase();
      if (t === 'con turno' || t === 'con_turno' || t === 'con-turno') return acc + 1;
      if (t === 'sin turno' || t === 'sin_turno' || t === 'sin-turno') return acc;
      if (t === 'programado' || t === 'sobreturno' || t === 'sobre turno') return acc + 1;
      if (t === 'atención inmediata' || t === 'atencion inmediata' || t === 'inmediata' || t === 'espontánea' || t === 'espontanea') return acc;
      return acc + (t.includes('con turno') || (!t.includes('sin turno') && (t.includes('program') || t.includes('sobre'))) ? 1 : 0);
    }, 0);

    const sinTurnoCountRaw = data.reduce((acc, d) => {
      if (typeof d.sinTurno === 'number') return acc + (Number(d.sinTurno) || 0);
      const t = String(d.tipo || '').trim().toLowerCase();
      if (t === 'sin turno' || t === 'sin_turno' || t === 'sin-turno') return acc + 1;
      if (t === 'con turno' || t === 'con_turno' || t === 'con-turno') return acc;
      if (t === 'atención inmediata' || t === 'atencion inmediata' || t === 'inmediata' || t === 'espontánea' || t === 'espontanea') return acc + 1;
      if (t === 'programado' || t === 'sobreturno' || t === 'sobre turno') return acc;
      return acc + (t.includes('sin turno') || t.includes('inmediat') || t.includes('espont') ? 1 : 0);
    }, 0);

    const conTurnoPct = fmtIntPct(conTurnoCountRaw, totalAtenciones);
    const sinTurnoPct = fmtIntPct(sinTurnoCountRaw, totalAtenciones);

    // KPI PROGRAMADOS en Días ATENDIDOS: sumar solo filas donde columna G Atenciones > 0
    const rowsConAtenciones = data.filter(
      (d) => (d.atenciones !== undefined ? (Number(d.atenciones) || 0) : 1) > 0
    );

    const conTurnoProgramadosRaw = rowsConAtenciones.reduce((acc, d) => {
      if (typeof d.conTurno === 'number') return acc + (Number(d.conTurno) || 0);
      const t = String(d.tipo || '').trim().toLowerCase();
      if (t === 'con turno' || t === 'con_turno' || t === 'con-turno') return acc + 1;
      if (t === 'sin turno' || t === 'sin_turno' || t === 'sin-turno') return acc;
      if (t === 'programado' || t === 'sobreturno' || t === 'sobre turno') return acc + 1;
      if (t === 'atención inmediata' || t === 'atencion inmediata' || t === 'inmediata' || t === 'espontánea' || t === 'espontanea') return acc;
      return acc + (t.includes('con turno') || (!t.includes('sin turno') && (t.includes('program') || t.includes('sobre'))) ? 1 : 0);
    }, 0);

    // Canales BOT y CALL (Atenciones > 0)
    const botCountRaw = rowsConAtenciones.reduce((acc, d) => {
      if (d.canalBot !== undefined) return acc + (Number(d.canalBot) || 0);
      if (String(d.anotador || '').toUpperCase().includes('BOT')) return acc + (Number(d.atenciones) || 1);
      return acc;
    }, 0);

    const callCountRaw = rowsConAtenciones.reduce((acc, d) => {
      if (d.canalCall !== undefined) return acc + (Number(d.canalCall) || 0);
      if (String(d.anotador || '').toUpperCase().includes('CALL')) return acc + (Number(d.atenciones) || 1);
      return acc;
    }, 0);

    // CAPS es la diferencia de las CON TURNO menos BOT y CALL
    const capsCountRaw = Math.max(0, conTurnoProgramadosRaw - botCountRaw - callCountRaw);

    // No Atendido, Ausente y Suspendido por canal (columnas AJ a AR, Atenciones > 0)
    const capsNoAteRaw = rowsConAtenciones.reduce((acc, d) => acc + (Number(d.capsNoAtendido) || 0), 0);
    const capsAuseRaw = rowsConAtenciones.reduce((acc, d) => acc + (Number(d.capsAusente) || 0), 0);
    const capsSuspRaw = rowsConAtenciones.reduce((acc, d) => acc + (Number(d.capsSuspendido) || 0), 0);

    const botNoAteRaw = rowsConAtenciones.reduce((acc, d) => acc + (Number(d.botNoAtendido) || 0), 0);
    const botAuseRaw = rowsConAtenciones.reduce((acc, d) => acc + (Number(d.botAusente) || 0), 0);
    const botSuspRaw = rowsConAtenciones.reduce((acc, d) => acc + (Number(d.botSuspendido) || 0), 0);

    const callNoAteRaw = rowsConAtenciones.reduce((acc, d) => acc + (Number(d.callNoAtendido) || 0), 0);
    const callAuseRaw = rowsConAtenciones.reduce((acc, d) => acc + (Number(d.callAusente) || 0), 0);
    const callSuspRaw = rowsConAtenciones.reduce((acc, d) => acc + (Number(d.callSuspendido) || 0), 0);

    // ANOT por cada canal = Atendidos + No Ate + Ause + Susp
    const capsAnotadoRaw = capsCountRaw + capsNoAteRaw + capsAuseRaw + capsSuspRaw;
    const botAnotadoRaw = botCountRaw + botNoAteRaw + botAuseRaw + botSuspRaw;
    const callAnotadoRaw = callCountRaw + callNoAteRaw + callAuseRaw + callSuspRaw;

    // Porcentajes de Atendidos, No Ate, Ause y Susp respecto a ANOT de cada canal
    const capsPct = fmtIntPct(capsCountRaw, capsAnotadoRaw);
    const capsNoAtePct = fmtIntPct(capsNoAteRaw, capsAnotadoRaw);
    const capsAusePct = fmtIntPct(capsAuseRaw, capsAnotadoRaw);
    const capsSuspPct = fmtIntPct(capsSuspRaw, capsAnotadoRaw);

    const botPct = fmtIntPct(botCountRaw, botAnotadoRaw);
    const botNoAtePct = fmtIntPct(botNoAteRaw, botAnotadoRaw);
    const botAusePct = fmtIntPct(botAuseRaw, botAnotadoRaw);
    const botSuspPct = fmtIntPct(botSuspRaw, botAnotadoRaw);

    const callPct = fmtIntPct(callCountRaw, callAnotadoRaw);
    const callNoAtePct = fmtIntPct(callNoAteRaw, callAnotadoRaw);
    const callAusePct = fmtIntPct(callAuseRaw, callAnotadoRaw);
    const callSuspPct = fmtIntPct(callSuspRaw, callAnotadoRaw);

    // Fila TOTAL del KPI PROGRAMADOS en Días ATENDIDOS
    const progTotalAnotRaw = capsAnotadoRaw + botAnotadoRaw + callAnotadoRaw;
    const progTotalAteRaw = capsCountRaw + botCountRaw + callCountRaw;
    const progTotalNoAteRaw = capsNoAteRaw + botNoAteRaw + callNoAteRaw;
    const progTotalAuseRaw = capsAuseRaw + botAuseRaw + callAuseRaw;
    const progTotalSuspRaw = capsSuspRaw + botSuspRaw + callSuspRaw;

    const progTotalAtePct = fmtIntPct(progTotalAteRaw, progTotalAnotRaw);
    const progTotalNoAtePct = fmtIntPct(progTotalNoAteRaw, progTotalAnotRaw);
    const progTotalAusePct = fmtIntPct(progTotalAuseRaw, progTotalAnotRaw);
    const progTotalSuspPct = fmtIntPct(progTotalSuspRaw, progTotalAnotRaw);

    return {
      totalAtenciones: totalAtenciones.toLocaleString('es-AR'),
      totalAtencionesPct,
      anotadosCount: anotadosRaw.toLocaleString('es-AR'),
      anotadosPct,
      noAtendidoCount: noAtendidoRaw.toLocaleString('es-AR'),
      noAtendidoPct,
      ausenteCount: ausenteRaw.toLocaleString('es-AR'),
      ausentePct,
      suspendidoCount: suspendidoRaw.toLocaleString('es-AR'),
      suspendidoPct,
      conTurnoCount: conTurnoCountRaw.toLocaleString('es-AR'),
      conTurnoPct,
      sinTurnoCount: sinTurnoCountRaw.toLocaleString('es-AR'),
      sinTurnoPct,
      capsAnot: capsAnotadoRaw.toLocaleString('es-AR'),
      capsCount: capsCountRaw.toLocaleString('es-AR'),
      capsPct,
      capsNoAte: capsNoAteRaw.toLocaleString('es-AR'),
      capsNoAtePct,
      capsAuse: capsAuseRaw.toLocaleString('es-AR'),
      capsAusePct,
      capsSusp: capsSuspRaw.toLocaleString('es-AR'),
      capsSuspPct,
      botAnot: botAnotadoRaw.toLocaleString('es-AR'),
      botCount: botCountRaw.toLocaleString('es-AR'),
      botPct,
      botNoAte: botNoAteRaw.toLocaleString('es-AR'),
      botNoAtePct,
      botAuse: botAuseRaw.toLocaleString('es-AR'),
      botAusePct,
      botSusp: botSuspRaw.toLocaleString('es-AR'),
      botSuspPct,
      callAnot: callAnotadoRaw.toLocaleString('es-AR'),
      callCount: callCountRaw.toLocaleString('es-AR'),
      callPct,
      callNoAte: callNoAteRaw.toLocaleString('es-AR'),
      callNoAtePct,
      callAuse: callAuseRaw.toLocaleString('es-AR'),
      callAusePct,
      callSusp: callSuspRaw.toLocaleString('es-AR'),
      callSuspPct,
      progTotalAnot: progTotalAnotRaw.toLocaleString('es-AR'),
      progTotalAte: progTotalAteRaw.toLocaleString('es-AR'),
      progTotalAtePct,
      progTotalNoAte: progTotalNoAteRaw.toLocaleString('es-AR'),
      progTotalNoAtePct,
      progTotalAuse: progTotalAuseRaw.toLocaleString('es-AR'),
      progTotalAusePct,
      progTotalSusp: progTotalSuspRaw.toLocaleString('es-AR'),
      progTotalSuspPct,
    };
  }, [data, activeTab]);

  if (activeTab === 'GUARDIA') {
    return (
      <div className="grid gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 items-stretch">
        {/* 1. TOTAL GUARDIAS */}
        <div className="bg-white border-l-4 border-blue-500 p-3 shadow-xs rounded flex flex-col justify-center min-h-[85px] lg:col-span-2">
          <div className="text-[10px] text-slate-500 font-bold uppercase tracking-tight">TOTAL GUARDIAS</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{metrics.totalGuardias}</div>
        </div>

        {/* 2. ATE x DÍA (entero más cercano) */}
        <div className="bg-white border-l-4 border-teal-500 p-3 shadow-xs rounded flex flex-col justify-center min-h-[85px] lg:col-span-2">
          <div className="text-[10px] text-slate-500 font-bold uppercase tracking-tight">ATE x DÍA</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{metrics.ateXDia}</div>
        </div>

        {/* 3. Nivel de Triage: */}
        <div className="bg-white border-l-4 border-indigo-500 px-3 py-2 shadow-xs rounded flex flex-col justify-between min-h-[85px] sm:col-span-2 lg:col-span-8">
          <div className="flex justify-between items-center mb-1 border-b border-slate-100 pb-1">
            <span className="text-[10px] text-slate-700 font-bold uppercase tracking-wide flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-indigo-600 inline-block"></span>
              Nivel de Triage:
            </span>
            <span className="text-[9px] text-slate-400 font-semibold uppercase tracking-wider">
              Cantidad y % s/ total
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-0.5">
            {/* Columna Izquierda: Sin asignar, RESUCITACION, EMERGENCIA, URGENCIA */}
            <div className="flex flex-col divide-y divide-slate-50">
              {metrics.triageList?.slice(0, 4).map((item: any) => (
                <div key={item.label} className="flex justify-between items-center py-0.5 text-[11px]">
                  <span className="flex items-center gap-1.5 font-medium text-slate-700">
                    <span className={cn("w-2 h-2 rounded-full shrink-0", item.dotColor)} />
                    <span className="truncate max-w-[140px]">{item.label}</span>
                  </span>
                  <div className="flex items-center gap-1.5 font-mono">
                    <span className="font-bold text-slate-800">{item.count.toLocaleString('es-AR')}</span>
                    <span className="text-[10px] text-slate-500 font-semibold min-w-[42px] text-right">({item.pct})</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Columna Derecha: URGENCIA MENOR, SIN URGENCIA, Obito */}
            <div className="flex flex-col divide-y divide-slate-50">
              {metrics.triageList?.slice(4).map((item: any) => (
                <div key={item.label} className="flex justify-between items-center py-0.5 text-[11px]">
                  <span className="flex items-center gap-1.5 font-medium text-slate-700">
                    <span className={cn("w-2 h-2 rounded-full shrink-0", item.dotColor)} />
                    <span className="truncate max-w-[140px]">{item.label}</span>
                  </span>
                  <div className="flex items-center gap-1.5 font-mono">
                    <span className="font-bold text-slate-800">{item.count.toLocaleString('es-AR')}</span>
                    <span className="text-[10px] text-slate-500 font-semibold min-w-[42px] text-right">({item.pct})</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-2 grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* 1. TOTAL ATENCIONES + ANOTADOS / DETALLE */}
      <div className="bg-white border-l-4 border-blue-500 px-3 py-1.5 shadow-xs rounded flex items-center justify-between gap-2.5 min-h-[78px] lg:col-span-4">
        <div className="flex flex-col justify-center shrink-0">
          <div className="text-[10px] text-slate-500 font-bold uppercase tracking-tight">TOTAL ATENCIONES</div>
          <div className="flex items-baseline gap-1 mt-0.5">
            <span className="text-xl xl:text-2xl font-black text-slate-900">{metrics.totalAtenciones}</span>
            <span className="text-[11px] font-mono font-bold text-blue-700">({metrics.totalAtencionesPct})</span>
          </div>
        </div>

        <div className="border-l border-slate-100 pl-3 flex-1 min-w-0">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-100">
                <th className="pb-0.5 text-left text-[10px] text-slate-600 font-bold uppercase tracking-tight">Anotados</th>
                <th className="pb-0.5 text-right text-[11px] font-mono font-extrabold text-blue-700 pr-2">{metrics.anotadosCount}</th>
                <th className="pb-0.5 text-right text-[10px] font-mono font-bold text-blue-700 w-10">{metrics.anotadosPct}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-0.5 text-slate-700 font-bold text-[10px] flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block shrink-0"></span>
                  No Atendidos
                </td>
                <td className="py-0.5 text-right font-mono font-bold text-slate-800 text-[10px] pr-2">
                  {metrics.noAtendidoCount}
                </td>
                <td className="py-0.5 text-right font-mono font-semibold text-amber-700 text-[10px] w-10">
                  {metrics.noAtendidoPct}
                </td>
              </tr>
              <tr>
                <td className="py-0.5 text-slate-700 font-bold text-[10px] flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block shrink-0"></span>
                  Ausentes
                </td>
                <td className="py-0.5 text-right font-mono font-bold text-slate-800 text-[10px] pr-2">
                  {metrics.ausenteCount}
                </td>
                <td className="py-0.5 text-right font-mono font-semibold text-rose-700 text-[10px] w-10">
                  {metrics.ausentePct}
                </td>
              </tr>
              <tr>
                <td className="py-0.5 text-slate-700 font-bold text-[10px] flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-500 inline-block shrink-0"></span>
                  Suspendidos
                </td>
                <td className="py-0.5 text-right font-mono font-bold text-slate-800 text-[10px] pr-2">
                  {metrics.suspendidoCount}
                </td>
                <td className="py-0.5 text-right font-mono font-semibold text-slate-600 text-[10px] w-10">
                  {metrics.suspendidoPct}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. TABLA CON TURNO / SIN TURNO */}
      <div className="bg-white border-l-4 border-emerald-500 px-3 py-1.5 shadow-xs rounded flex flex-col justify-between min-h-[78px] lg:col-span-3">
        <div className="flex justify-between items-center mb-0.5">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-tight">CON / SIN TURNO</span>
          <span className="text-[8.5px] text-slate-400 font-semibold">% S/ TOTAL</span>
        </div>
        <table className="w-full text-xs">
          <tbody className="divide-y divide-slate-100">
            <tr>
              <td className="py-0.5 text-emerald-800 font-bold text-[10.5px] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block shrink-0"></span>
                Con Turno
              </td>
              <td className="py-0.5 text-right font-mono font-bold text-slate-800 text-[10.5px] pr-2">
                {metrics.conTurnoCount}
              </td>
              <td className="py-0.5 text-right font-mono font-semibold text-emerald-700 text-[10.5px] w-12">
                {metrics.conTurnoPct}
              </td>
            </tr>
            <tr>
              <td className="py-0.5 text-amber-800 font-bold text-[10.5px] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block shrink-0"></span>
                Sin Turno
              </td>
              <td className="py-0.5 text-right font-mono font-bold text-slate-800 text-[10.5px] pr-2">
                {metrics.sinTurnoCount}
              </td>
              <td className="py-0.5 text-right font-mono font-semibold text-amber-700 text-[10.5px] w-12">
                {metrics.sinTurnoPct}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* 3. TABLA PROGRAMADOS */}
      <div className="bg-white border-l-4 border-indigo-500 px-2.5 py-1.5 shadow-xs rounded flex flex-col justify-between min-h-[78px] lg:col-span-5">
        <div className="flex justify-between items-center mb-0.5">
          <span className="text-[10px] text-slate-500 font-bold tracking-tight">PROGRAMADOS en Días ATENDIDOS</span>
          <span className="text-[8.5px] text-slate-400 font-semibold">% S/ ANOT</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[9px] text-slate-400 font-bold uppercase tracking-tight">
                <th className="pb-0.5 text-left font-bold pr-1"></th>
                <th className="pb-0.5 text-right font-bold px-1">ANOT</th>
                <th className="pb-0.5 text-right font-bold px-1">Atendidos</th>
                <th className="pb-0.5 text-right font-bold px-1">No Ate</th>
                <th className="pb-0.5 text-right font-bold px-1">Ause</th>
                <th className="pb-0.5 text-right font-bold pl-1">Susp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-0.5 text-indigo-900 font-bold text-[9.5px] pr-1 flex items-center gap-1 whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 inline-block shrink-0"></span>
                  CAPS
                </td>
                <td className="py-0.5 text-right font-mono font-bold text-slate-900 text-[9.5px] px-1 whitespace-nowrap">
                  {metrics.capsAnot}
                </td>
                <td className="py-0.5 text-right font-mono text-[9.5px] px-1 whitespace-nowrap">
                  <span className="font-bold text-slate-800">{metrics.capsCount}</span>
                  <span className="font-semibold text-indigo-700 ml-0.5">({metrics.capsPct})</span>
                </td>
                <td className="py-0.5 text-right font-mono text-[9.5px] px-1 whitespace-nowrap">
                  <span className="font-bold text-amber-800">{metrics.capsNoAte}</span>
                  <span className="font-semibold text-amber-700 ml-0.5">({metrics.capsNoAtePct})</span>
                </td>
                <td className="py-0.5 text-right font-mono text-[9.5px] px-1 whitespace-nowrap">
                  <span className="font-bold text-rose-800">{metrics.capsAuse}</span>
                  <span className="font-semibold text-rose-700 ml-0.5">({metrics.capsAusePct})</span>
                </td>
                <td className="py-0.5 text-right font-mono text-[9.5px] pl-1 whitespace-nowrap">
                  <span className="font-bold text-slate-700">{metrics.capsSusp}</span>
                  <span className="font-semibold text-slate-500 ml-0.5">({metrics.capsSuspPct})</span>
                </td>
              </tr>
              <tr>
                <td className="py-0.5 text-blue-900 font-bold text-[9.5px] pr-1 flex items-center gap-1 whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 inline-block shrink-0"></span>
                  BOT
                </td>
                <td className="py-0.5 text-right font-mono font-bold text-slate-900 text-[9.5px] px-1 whitespace-nowrap">
                  {metrics.botAnot}
                </td>
                <td className="py-0.5 text-right font-mono text-[9.5px] px-1 whitespace-nowrap">
                  <span className="font-bold text-slate-800">{metrics.botCount}</span>
                  <span className="font-semibold text-blue-700 ml-0.5">({metrics.botPct})</span>
                </td>
                <td className="py-0.5 text-right font-mono text-[9.5px] px-1 whitespace-nowrap">
                  <span className="font-bold text-amber-800">{metrics.botNoAte}</span>
                  <span className="font-semibold text-amber-700 ml-0.5">({metrics.botNoAtePct})</span>
                </td>
                <td className="py-0.5 text-right font-mono text-[9.5px] px-1 whitespace-nowrap">
                  <span className="font-bold text-rose-800">{metrics.botAuse}</span>
                  <span className="font-semibold text-rose-700 ml-0.5">({metrics.botAusePct})</span>
                </td>
                <td className="py-0.5 text-right font-mono text-[9.5px] pl-1 whitespace-nowrap">
                  <span className="font-bold text-slate-700">{metrics.botSusp}</span>
                  <span className="font-semibold text-slate-500 ml-0.5">({metrics.botSuspPct})</span>
                </td>
              </tr>
              <tr>
                <td className="py-0.5 text-purple-900 font-bold text-[9.5px] pr-1 flex items-center gap-1 whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500 inline-block shrink-0"></span>
                  CALL
                </td>
                <td className="py-0.5 text-right font-mono font-bold text-slate-900 text-[9.5px] px-1 whitespace-nowrap">
                  {metrics.callAnot}
                </td>
                <td className="py-0.5 text-right font-mono text-[9.5px] px-1 whitespace-nowrap">
                  <span className="font-bold text-slate-800">{metrics.callCount}</span>
                  <span className="font-semibold text-purple-700 ml-0.5">({metrics.callPct})</span>
                </td>
                <td className="py-0.5 text-right font-mono text-[9.5px] px-1 whitespace-nowrap">
                  <span className="font-bold text-amber-800">{metrics.callNoAte}</span>
                  <span className="font-semibold text-amber-700 ml-0.5">({metrics.callNoAtePct})</span>
                </td>
                <td className="py-0.5 text-right font-mono text-[9.5px] px-1 whitespace-nowrap">
                  <span className="font-bold text-rose-800">{metrics.callAuse}</span>
                  <span className="font-semibold text-rose-700 ml-0.5">({metrics.callAusePct})</span>
                </td>
                <td className="py-0.5 text-right font-mono text-[9.5px] pl-1 whitespace-nowrap">
                  <span className="font-bold text-slate-700">{metrics.callSusp}</span>
                  <span className="font-semibold text-slate-500 ml-0.5">({metrics.callSuspPct})</span>
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-300 bg-slate-50/70">
                <td className="py-0.5 text-slate-700 font-extrabold text-[9.5px] pr-1 uppercase whitespace-nowrap">
                  TOTAL
                </td>
                <td className="py-0.5 text-right font-mono font-extrabold text-slate-900 text-[9.5px] px-1 whitespace-nowrap">
                  {metrics.progTotalAnot}
                </td>
                <td className="py-0.5 text-right font-mono text-[9.5px] px-1 whitespace-nowrap">
                  <span className="font-extrabold text-slate-900">{metrics.progTotalAte}</span>
                  <span className="font-bold text-indigo-700 ml-0.5">({metrics.progTotalAtePct})</span>
                </td>
                <td className="py-0.5 text-right font-mono text-[9.5px] px-1 whitespace-nowrap">
                  <span className="font-extrabold text-amber-900">{metrics.progTotalNoAte}</span>
                  <span className="font-bold text-amber-700 ml-0.5">({metrics.progTotalNoAtePct})</span>
                </td>
                <td className="py-0.5 text-right font-mono text-[9.5px] px-1 whitespace-nowrap">
                  <span className="font-extrabold text-rose-900">{metrics.progTotalAuse}</span>
                  <span className="font-bold text-rose-700 ml-0.5">({metrics.progTotalAusePct})</span>
                </td>
                <td className="py-0.5 text-right font-mono text-[9.5px] pl-1 whitespace-nowrap">
                  <span className="font-extrabold text-slate-800">{metrics.progTotalSusp}</span>
                  <span className="font-bold text-slate-600 ml-0.5">({metrics.progTotalSuspPct})</span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

    </div>
  );
}
