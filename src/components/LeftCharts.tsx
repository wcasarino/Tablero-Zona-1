import React, { useMemo, useRef } from 'react';
import { Turno, Profesional } from '../types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, LabelList } from 'recharts';
import { cn, getDiaSemanaName } from '../lib/utils';
import DownloadPdfButton from './DownloadPdfButton';
import { parseISO, format } from 'date-fns';

const COLORS = [
  '#3b82f6', // Azul
  '#10b981', // Verde
  '#f59e0b', // Amarillo/Naranja
  '#ef4444', // Rojo
  '#8b5cf6', // Violeta
  '#06b6d4', // Celeste
  '#f97316', // Naranja fuerte
  '#ec4899', // Rosado
  '#14b8a6', // Trullo
  '#6366f1'  // Indigo
];

const PROGRAMADOS_COLORS: Record<string, string> = {
  CAPS: '#6366f1', // Indigo
  BOT: '#3b82f6',  // Azul
  CALL: '#8b5cf6', // Violeta
};

interface ContainerProps {
  children: React.ReactElement;
  height: number;
  isPrinting: boolean;
  width?: number;
}

function PrintOptimizedContainer({ children, height, isPrinting, width = 360 }: ContainerProps) {
  if (isPrinting) {
    return (
      <div style={{ width: '100%', height: `${height}px` }} className="flex justify-center items-center bg-white overflow-visible">
        {React.cloneElement(children, { width, height })}
      </div>
    );
  }
  return (
    <ResponsiveContainer width="100%" height={height}>
      {children}
    </ResponsiveContainer>
  );
}

function countByProperty(data: any[], prop: string, sortDesc = true, weightProp = 'atenciones') {
  const map = new Map<string, number>();
  data.forEach(d => {
    const val = String(d[prop] || 'Desconocido');
    const weight = Number(d[weightProp]) || 1;
    map.set(val, (map.get(val) || 0) + weight);
  });
  const result = Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  if (sortDesc) result.sort((a, b) => b.count - a.count);
  return result;
}

function groupAges(data: any[]) {
  // Check if new aggregated age columns exist
  let b0_18 = 0, b18_29 = 0, b30_49 = 0, b50_64 = 0, b65 = 0;
  let hasNewAge = false;
  data.forEach(d => {
    if (d.f_0_18 !== undefined || d.m_0_18 !== undefined) {
      hasNewAge = true;
      b0_18 += (Number(d.f_0_18) || 0) + (Number(d.m_0_18) || 0);
      b18_29 += (Number(d.f_18_29) || 0) + (Number(d.m_18_29) || 0);
      b30_49 += (Number(d.f_30_49) || 0) + (Number(d.m_30_49) || 0);
      b50_64 += (Number(d.f_50_64) || 0) + (Number(d.m_50_64) || 0);
      b65 += (Number(d.f_65_plus) || 0) + (Number(d.m_65_plus) || 0);
    }
  });

  if (hasNewAge) {
    return [
      { name: '0-18 años', count: b0_18 },
      { name: '18-29 años', count: b18_29 },
      { name: '30-49 años', count: b30_49 },
      { name: '50-64 años', count: b50_64 },
      { name: '65+ años', count: b65 },
    ];
  }

  const bins = { '0-18': 0, '18-29': 0, '30-49': 0, '50-64': 0, '65+': 0 };
  data.forEach(d => {
    const age = Number(d.edad || 0);
    const weight = Number(d.atenciones) || 1;
    if (age <= 18) bins['0-18'] += weight;
    else if (age <= 29) bins['18-29'] += weight;
    else if (age <= 49) bins['30-49'] += weight;
    else if (age <= 64) bins['50-64'] += weight;
    else bins['65+'] += weight;
  });
  return Object.entries(bins).map(([name, count]) => ({ name: `${name} años`, count }));
}

function DiaSemanaTooltip({ active, payload, label, prefix = 'Atenciones' }: any) {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    const promedio = data?.count ?? data?.promedio ?? 0;
    const dias = data?.diasTrabajados ?? 0;
    return (
      <div className="bg-slate-800 text-white text-xs rounded px-2.5 py-1.5 shadow-md border border-slate-700">
        <p className="font-semibold text-slate-200">{label}</p>
        <p className="text-white mt-0.5">
          <span className="text-slate-300">{prefix}: </span>
          <span className="font-bold">{promedio}</span>
          <span className="text-slate-400"> (Días: {dias})</span>
        </p>
      </div>
    );
  }
  return null;
}

interface LeftChartsProps {
  data: any[];
  isPrinting?: boolean;
  activeTab?: 'AMBULATORIO' | 'GUARDIA';
  profesionales?: Profesional[];
}

export default function LeftCharts({ 
  data, 
  isPrinting = false, 
  activeTab = 'AMBULATORIO',
  profesionales = []
}: LeftChartsProps) {
  const [selectedCanales, setSelectedCanales] = React.useState<Array<'CAPS' | 'BOT' | 'CALL'>>([
    'CAPS',
    'BOT',
    'CALL',
  ]);

  const toggleCanal = (canal: 'CAPS' | 'BOT' | 'CALL') => {
    setSelectedCanales((prev) =>
      prev.includes(canal) ? prev.filter((c) => c !== canal) : [...prev, canal]
    );
  };

  // --- AMBULATORIO CHARTS ---
  const ambPorTurno = useMemo(() => {
    let m = 0, t = 0, n = 0;
    let hasNew = false;
    data.forEach(d => {
      if (d.turnoM !== undefined || d.turnoT !== undefined || d.turnoN !== undefined) {
        hasNew = true;
        m += Number(d.turnoM) || 0;
        t += Number(d.turnoT) || 0;
        n += Number(d.turnoN) || 0;
      }
    });
    if (hasNew) {
      return [
        { name: 'Mañana (M)', count: m },
        { name: 'Tarde (T)', count: t },
        { name: 'Noche (N)', count: n },
      ].filter(x => x.count > 0);
    }
    return countByProperty(data, 'turno');
  }, [data]);

  const ambTopPacDpto = useMemo(() => countByProperty(data, 'pacDpto').filter(x => x.name !== 'Desconocido').slice(0, 5), [data]);
  const ambTopCobertura = useMemo(() => countByProperty(data, 'coberturaSocial').filter(x => x.name !== 'Desconocido' && x.name !== 'Sin Cobertura').slice(0, 5), [data]);
  const ambEdades = useMemo(() => groupAges(data), [data]);

  const ambDiasSemana = useMemo(() => {
    const days = [
      { name: 'Lunes', total: 0, dates: new Set<string>() },
      { name: 'Martes', total: 0, dates: new Set<string>() },
      { name: 'Miércoles', total: 0, dates: new Set<string>() },
      { name: 'Jueves', total: 0, dates: new Set<string>() },
      { name: 'Viernes', total: 0, dates: new Set<string>() },
      { name: 'Sábado', total: 0, dates: new Set<string>() },
      { name: 'Domingo', total: 0, dates: new Set<string>() },
    ];

    data.forEach(d => {
      if (!d.fecha) return;
      const weight = Number(d.atenciones) || 1;
      const diaName = getDiaSemanaName(d.diaSemana, d.fecha);
      const targetDay = days.find(day => day.name === diaName);
      if (targetDay) {
        targetDay.total += weight;
        const dateKey = typeof d.fecha === 'string' ? d.fecha.trim() : format(d.fecha, 'yyyy-MM-dd');
        targetDay.dates.add(dateKey);
      }
    });

    return days.map(d => {
      const diasTrabajados = d.dates.size;
      const promedio = diasTrabajados > 0 ? Math.round(d.total / diasTrabajados) : 0;
      return {
        name: d.name,
        count: promedio,
        promedio: promedio,
        total: d.total,
        diasTrabajados: diasTrabajados,
      };
    });
  }, [data]);

  const ambSexos = useMemo(() => {
    let fem = 0, masc = 0;
    let hasNew = false;
    data.forEach(d => {
      if (d.fem !== undefined || d.masc !== undefined) {
        hasNew = true;
        fem += Number(d.fem) || 0;
        masc += Number(d.masc) || 0;
      }
    });
    if (hasNew) {
      return [
        { name: 'F', count: fem },
        { name: 'M', count: masc },
      ].filter(x => x.count > 0);
    }
    return countByProperty(data, 'sexo');
  }, [data]);

  const ambConAgendas = useMemo(() => {
    if (activeTab !== 'AMBULATORIO' || !data || data.length === 0) return [];

    const isSi = (val?: string) => {
      const v = String(val || '').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      return v === 'SI';
    };

    const profAgendaMap = new Map<string, boolean>();

    data.forEach((d) => {
      const name = String(d.profesional || 'Desconocido').trim();
      const dni = String(d.dniPro || '-').trim();
      const key = `${dni}_${name}`;

      if (!profAgendaMap.has(key)) {
        profAgendaMap.set(key, false);
      }
      if (isSi(d.agenda)) {
        profAgendaMap.set(key, true);
      }
    });

    let siCount = 0;
    let noCount = 0;

    profAgendaMap.forEach((hasSi) => {
      if (hasSi) {
        siCount++;
      } else {
        noCount++;
      }
    });

    return [
      { name: 'SI', count: siCount },
      { name: 'NO', count: noCount },
    ].filter(x => x.count > 0);
  }, [data, activeTab]);
  
  const ambPorTipoAtencion = useMemo(() => {
    let conTurno = 0, sinTurno = 0;
    let hasNew = false;
    data.forEach(d => {
      if (d.conTurno !== undefined || d.sinTurno !== undefined) {
        hasNew = true;
        conTurno += Number(d.conTurno) || 0;
        sinTurno += Number(d.sinTurno) || 0;
      }
    });
    if (hasNew) {
      return [
        { name: 'Con Turno', count: conTurno },
        { name: 'Sin Turno', count: sinTurno },
      ].filter(x => x.count > 0);
    }
    return countByProperty(data, 'tipo');
  }, [data]);

  const ambPorAnotador = useMemo(() => {
    let caps = 0, bot = 0, call = 0;
    let hasNew = false;
    data.forEach(d => {
      if (d.canalCaps !== undefined || d.canalBot !== undefined || d.canalCall !== undefined) {
        hasNew = true;
        caps += Number(d.canalCaps) || 0;
        bot += Number(d.canalBot) || 0;
        call += Number(d.canalCall) || 0;
      }
    });
    if (hasNew) {
      return [
        { name: 'CAPS', count: caps },
        { name: 'BOT', count: bot },
        { name: 'CALL', count: call },
      ].filter(x => x.count > 0);
    }
    const raw = countByProperty(data, 'anotador');
    return raw.map(entry => ({
      name: entry.name === 'Desconocido' || !entry.name.trim() ? 'Sin Anotador' : entry.name,
      count: entry.count
    }));
  }, [data]);

  const ambProgramados = useMemo(() => {
    let conTurnoTotal = 0;
    let botTotal = 0;
    let callTotal = 0;

    data.forEach(d => {
      if (typeof d.conTurno === 'number') {
        conTurnoTotal += Number(d.conTurno) || 0;
      } else {
        const t = String(d.tipo || '').trim().toLowerCase();
        if (
          t === 'con turno' ||
          t === 'con_turno' ||
          t === 'con-turno' ||
          t === 'programado' ||
          t === 'sobreturno' ||
          t === 'sobre turno' ||
          (t.includes('con turno') || (!t.includes('sin turno') && (t.includes('program') || t.includes('sobre'))))
        ) {
          conTurnoTotal += Number(d.atenciones) || 1;
        }
      }

      if (d.canalBot !== undefined) {
        botTotal += Number(d.canalBot) || 0;
      } else if (String(d.anotador || '').toUpperCase().includes('BOT')) {
        botTotal += Number(d.atenciones) || 1;
      }

      if (d.canalCall !== undefined) {
        callTotal += Number(d.canalCall) || 0;
      } else if (String(d.anotador || '').toUpperCase().includes('CALL')) {
        callTotal += Number(d.atenciones) || 1;
      }
    });

    const capsTotal = Math.max(0, conTurnoTotal - botTotal - callTotal);

    return [
      { name: 'CAPS', count: capsTotal },
      { name: 'BOT', count: botTotal },
      { name: 'CALL', count: callTotal },
    ].filter(x => x.count > 0);
  }, [data]);

  const ambProgramadosDiasAtendidos = useMemo(() => {
    if (activeTab !== 'AMBULATORIO' || !data) return [];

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

    const botAte = rowsConAtenciones.reduce((acc, d) => {
      if (d.canalBot !== undefined) return acc + (Number(d.canalBot) || 0);
      if (String(d.anotador || '').toUpperCase().includes('BOT')) return acc + (Number(d.atenciones) || 1);
      return acc;
    }, 0);

    const callAte = rowsConAtenciones.reduce((acc, d) => {
      if (d.canalCall !== undefined) return acc + (Number(d.canalCall) || 0);
      if (String(d.anotador || '').toUpperCase().includes('CALL')) return acc + (Number(d.atenciones) || 1);
      return acc;
    }, 0);

    const capsAte = Math.max(0, conTurnoProgramadosRaw - botAte - callAte);

    const capsNoAte = rowsConAtenciones.reduce((acc, d) => acc + (Number(d.capsNoAtendido) || 0), 0);
    const capsAuse = rowsConAtenciones.reduce((acc, d) => acc + (Number(d.capsAusente) || 0), 0);
    const capsSusp = rowsConAtenciones.reduce((acc, d) => acc + (Number(d.capsSuspendido) || 0), 0);

    const botNoAte = rowsConAtenciones.reduce((acc, d) => acc + (Number(d.botNoAtendido) || 0), 0);
    const botAuse = rowsConAtenciones.reduce((acc, d) => acc + (Number(d.botAusente) || 0), 0);
    const botSusp = rowsConAtenciones.reduce((acc, d) => acc + (Number(d.botSuspendido) || 0), 0);

    const callNoAte = rowsConAtenciones.reduce((acc, d) => acc + (Number(d.callNoAtendido) || 0), 0);
    const callAuse = rowsConAtenciones.reduce((acc, d) => acc + (Number(d.callAusente) || 0), 0);
    const callSusp = rowsConAtenciones.reduce((acc, d) => acc + (Number(d.callSuspendido) || 0), 0);

    const hasCaps = selectedCanales.includes('CAPS');
    const hasBot = selectedCanales.includes('BOT');
    const hasCall = selectedCanales.includes('CALL');

    const ate = (hasCaps ? capsAte : 0) + (hasBot ? botAte : 0) + (hasCall ? callAte : 0);
    const noAte = (hasCaps ? capsNoAte : 0) + (hasBot ? botNoAte : 0) + (hasCall ? callNoAte : 0);
    const ause = (hasCaps ? capsAuse : 0) + (hasBot ? botAuse : 0) + (hasCall ? callAuse : 0);
    const susp = (hasCaps ? capsSusp : 0) + (hasBot ? botSusp : 0) + (hasCall ? callSusp : 0);
    const anot = ate + noAte + ause + susp;

    const fmtIntPct = (num: number, den: number) =>
      den > 0 ? Math.round((num / den) * 100) + '%' : '0%';

    const atePct = fmtIntPct(ate, anot);
    const noAtePct = fmtIntPct(noAte, anot);
    const ausePct = fmtIntPct(ause, anot);
    const suspPct = fmtIntPct(susp, anot);

    return [
      {
        name: 'ANOT',
        count: anot,
        pct: anot > 0 ? '100%' : '0%',
        barLabel: anot.toLocaleString('es-AR'),
        fill: '#6366f1',
      },
      {
        name: 'Atendidos',
        count: ate,
        pct: atePct,
        barLabel: `${ate.toLocaleString('es-AR')} (${atePct})`,
        fill: '#10b981',
      },
      {
        name: 'No Ate',
        count: noAte,
        pct: noAtePct,
        barLabel: `${noAte.toLocaleString('es-AR')} (${noAtePct})`,
        fill: '#f59e0b',
      },
      {
        name: 'Ause',
        count: ause,
        pct: ausePct,
        barLabel: `${ause.toLocaleString('es-AR')} (${ausePct})`,
        fill: '#ef4444',
      },
      {
        name: 'Susp',
        count: susp,
        pct: suspPct,
        barLabel: `${susp.toLocaleString('es-AR')} (${suspPct})`,
        fill: '#64748b',
      },
    ];
  }, [data, activeTab, selectedCanales]);

  const ambPorCAPS = useMemo(() => countByProperty(data, 'caps').slice(0, 10), [data]);

  const ambDiasAnotados = useMemo(() => {
    if (!data || data.length === 0) return [];

    let enElDia = 0, diaAnterior = 0, enLaSemana = 0, resto = 0;
    let hasNewAnticipacion = false;
    data.forEach(d => {
      if (d.enElDia !== undefined || d.diaAnterior !== undefined || d.enLaSemana !== undefined || d.resto !== undefined) {
        hasNewAnticipacion = true;
        enElDia += Number(d.enElDia) || 0;
        diaAnterior += Number(d.diaAnterior) || 0;
        enLaSemana += Number(d.enLaSemana) || 0;
        resto += Number(d.resto) || 0;
      }
    });

    if (hasNewAnticipacion) {
      return [
        { name: 'En el Día', fullLabel: 'En el Día (0 días)', dias: 0, count: enElDia },
        { name: 'Día Anterior', fullLabel: 'El día anterior (1 día)', dias: 1, count: diaAnterior },
        { name: 'En la Semana', fullLabel: 'En la Semana (2-7 días)', dias: 2, count: enLaSemana },
        { name: 'Resto (>7 d)', fullLabel: 'Resto (> 7 días)', dias: 3, count: resto },
      ];
    }

    const isConTurno = (tipo?: string) => {
      const t = String(tipo || '').trim().toLowerCase();
      if (t === 'con turno' || t === 'con_turno' || t === 'con-turno') return true;
      if (t === 'sin turno' || t === 'sin_turno' || t === 'sin-turno') return false;
      if (t === 'programado' || t === 'sobreturno' || t === 'sobre turno') return true;
      if (t === 'atención inmediata' || t === 'atencion inmediata' || t === 'inmediata' || t === 'espontánea' || t === 'espontanea') return false;
      return t.includes('con turno') || (!t.includes('sin turno') && (t.includes('program') || t.includes('sobre')));
    };

    const conTurnoRecords = data.filter(d => isConTurno(d.tipo));
    const countsMap = new Map<number, number>();

    conTurnoRecords.forEach(d => {
      const rawDias = Number(d.dias);
      const diasVal = !isNaN(rawDias) ? rawDias : 0;
      countsMap.set(diasVal, (countsMap.get(diasVal) || 0) + (Number(d.atenciones) || 1));
    });

    const sortedDays = Array.from(countsMap.keys()).sort((a, b) => a - b);

    return sortedDays.map(dias => ({
      name: `${dias}`,
      fullLabel: `${dias} ${dias === 1 ? 'día' : 'días'}`,
      dias,
      count: countsMap.get(dias) || 0
    }));
  }, [data]);

  // --- GUARDIA CHARTS ---
  const guardiaEdades = useMemo(() => groupAges(data), [data]);
  const guardiaDiasSemana = ambDiasSemana; // Same logic as ambulatoy
  const guardiaPorCAPS = useMemo(() => countByProperty(data, 'caps').slice(0, 10), [data]);
  const guardiaPorEgreso = useMemo(() => countByProperty(data, 'egreso'), [data]);

  if (activeTab === 'GUARDIA') {
    return (
      <div className="flex flex-col gap-2">
        <ChartCard title="Distribución por Rango Etario" isPrinting={isPrinting}>
          <PrintOptimizedContainer height={140} isPrinting={isPrinting} width={370}>
            <BarChart data={guardiaEdades} margin={{ top: 5, right: 10, left: -25, bottom: -10 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <RechartsTooltip cursor={{ fill: '#f1f5f9' }} contentStyle={{ borderRadius: '4px', border: 'none', padding: '4px' }} />
              <Bar dataKey="count" fill="#4f46e5" radius={[2, 2, 0, 0]} name="Pacientes" />
            </BarChart>
          </PrintOptimizedContainer>
        </ChartCard>

        <ChartCard title="Promedio de Atenciones por Día" isPrinting={isPrinting}>
          <PrintOptimizedContainer height={140} isPrinting={isPrinting} width={370}>
            <BarChart data={guardiaDiasSemana} margin={{ top: 12, right: 10, left: -25, bottom: -10 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <RechartsTooltip 
                cursor={{ fill: '#f1f5f9' }} 
                content={<DiaSemanaTooltip prefix="Promedio" />} 
              />
              <Bar dataKey="count" fill="#3b82f6" radius={[2, 2, 0, 0]} name="Promedio">
                <LabelList dataKey="count" position="top" fill="#334155" fontSize={10} fontWeight="bold" />
              </Bar>
            </BarChart>
          </PrintOptimizedContainer>
        </ChartCard>

        {/* Por CAPS y Por Egreso uno al lado del otro */}
        <div className="grid grid-cols-2 gap-2">
          <ChartCard title="Por CAPS" isPrinting={isPrinting}>
            <PrintOptimizedContainer height={140} isPrinting={isPrinting} width={180}>
              <BarChart data={guardiaPorCAPS} margin={{ top: 12, right: 5, left: -25, bottom: -10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis 
                  dataKey="name" 
                  tick={{ fontSize: 8 }} 
                  interval={0}
                  tickFormatter={(v) => typeof v === 'string' && v.length > 6 ? v.slice(0, 5) + '..' : v} 
                />
                <YAxis tick={{ fontSize: 9 }} />
                <RechartsTooltip cursor={{ fill: '#f1f5f9' }} contentStyle={{ borderRadius: '4px', border: 'none', padding: '4px', fontSize: '10px' }} />
                <Bar dataKey="count" fill="#14b8a6" radius={[2, 2, 0, 0]} name="Atenciones">
                  <LabelList dataKey="count" position="top" fill="#334155" fontSize={8} fontWeight="bold" />
                </Bar>
              </BarChart>
            </PrintOptimizedContainer>
          </ChartCard>

          <ChartCard title="Por Egreso" isPrinting={isPrinting}>
            <PrintOptimizedContainer height={140} isPrinting={isPrinting} width={180}>
              <PieChart margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <Pie data={guardiaPorEgreso} innerRadius={18} outerRadius={38} paddingAngle={2} dataKey="count">
                  {guardiaPorEgreso.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip contentStyle={{ borderRadius: '4px', border: 'none', padding: '4px', fontSize: '10px' }} />
                <Legend verticalAlign="bottom" height={20} iconType="circle" wrapperStyle={{ fontSize: "9px" }} />
              </PieChart>
            </PrintOptimizedContainer>
          </ChartCard>
        </div>
      </div>
    );
  }

  // --- AMBULATORIO VIEW (ORIGINAL RENDERING PRESERVED) ---
  return (
    <div className="flex flex-col gap-2">
      {/* Gráfico de barras PROGRAMADOS en Días ATENDIDOS con filtro por Canal */}
      <ChartCard
        title="PROGRAMADOS en Días ATENDIDOS"
        preserveTitleCase
        isPrinting={isPrinting}
        headerExtra={
          !isPrinting ? (
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-[9.5px] font-bold uppercase text-slate-500 mr-0.5">
                Canal:
              </span>
              {(['CAPS', 'BOT', 'CALL'] as const).map((canal) => {
                const checked = selectedCanales.includes(canal);
                return (
                  <label
                    key={canal}
                    className={cn(
                      'inline-flex items-center gap-1 cursor-pointer select-none text-[9.5px] font-semibold border rounded px-1.5 py-0.5 transition-colors',
                      checked
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                        : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800'
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCanal(canal)}
                      className="w-2.5 h-2.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <span>{canal}</span>
                  </label>
                );
              })}
            </div>
          ) : undefined
        }
      >
        <PrintOptimizedContainer height={165} isPrinting={isPrinting} width={370}>
          <BarChart
            data={ambProgramadosDiasAtendidos}
            margin={{ top: 20, right: 12, left: -20, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} />
            <YAxis
              tick={{ fontSize: 9 }}
              domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.18)]}
            />
            <RechartsTooltip
              cursor={{ fill: '#f1f5f9' }}
              contentStyle={{
                borderRadius: '6px',
                border: 'none',
                boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                padding: '6px 8px',
                fontSize: '10px',
              }}
              formatter={(value: any, _name: any, props: any) => {
                const item = props?.payload;
                if (item?.name === 'ANOT') {
                  return [Number(value).toLocaleString('es-AR'), 'Total ANOT'];
                }
                return [
                  `${Number(value).toLocaleString('es-AR')} (${item?.pct || '0%'})`,
                  '% s/ ANOT',
                ];
              }}
            />
            <Bar dataKey="count" radius={[3, 3, 0, 0]} name="Turnos">
              {ambProgramadosDiasAtendidos.map((entry) => (
                <Cell key={entry.name} fill={entry.fill} />
              ))}
              <LabelList
                dataKey="barLabel"
                position="top"
                fill="#334155"
                fontSize={8.5}
                fontWeight="bold"
              />
            </Bar>
          </BarChart>
        </PrintOptimizedContainer>
      </ChartCard>

      {/* 0. Por Anotador y PROGRAMADOS (Lado a Lado) */}
      <div className="grid grid-cols-2 gap-2">
        <ChartCard title="Por Anotador" isPrinting={isPrinting}>
          <PrintOptimizedContainer height={140} isPrinting={isPrinting} width={180}>
            <PieChart margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
              <Pie data={ambPorAnotador} innerRadius={15} outerRadius={35} paddingAngle={2} dataKey="count">
                {ambPorAnotador.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[(index + 1) % COLORS.length]} />
                ))}
              </Pie>
              <RechartsTooltip contentStyle={{ borderRadius: '4px', border: 'none', padding: '4px', fontSize: '10px' }} />
              <Legend verticalAlign="bottom" height={20} iconType="circle" wrapperStyle={{ fontSize: "9px" }} />
            </PieChart>
          </PrintOptimizedContainer>
        </ChartCard>

        <ChartCard title="PROGRAMADOS" isPrinting={isPrinting}>
          <PrintOptimizedContainer height={140} isPrinting={isPrinting} width={180}>
            <PieChart margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
              <Pie data={ambProgramados} innerRadius={15} outerRadius={35} paddingAngle={2} dataKey="count">
                {ambProgramados.map((entry, index) => (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={PROGRAMADOS_COLORS[entry.name] || COLORS[(index + 5) % COLORS.length]} 
                  />
                ))}
              </Pie>
              <RechartsTooltip contentStyle={{ borderRadius: '4px', border: 'none', padding: '4px', fontSize: '10px' }} />
              <Legend verticalAlign="bottom" height={20} iconType="circle" wrapperStyle={{ fontSize: "9px" }} />
            </PieChart>
          </PrintOptimizedContainer>
        </ChartCard>
      </div>

      {/* 0.b Por Atención y Por Turno (Lado a Lado abajo de la fila anterior) */}
      <div className="grid grid-cols-2 gap-2">
        <ChartCard title="Por Atención" isPrinting={isPrinting}>
          <PrintOptimizedContainer height={140} isPrinting={isPrinting} width={180}>
            <PieChart margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
              <Pie data={ambPorTipoAtencion} innerRadius={15} outerRadius={35} paddingAngle={2} dataKey="count">
                {ambPorTipoAtencion.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[(index + 4) % COLORS.length]} />
                ))}
              </Pie>
              <RechartsTooltip contentStyle={{ borderRadius: '4px', border: 'none', padding: '4px', fontSize: '10px' }} />
              <Legend verticalAlign="bottom" height={20} iconType="circle" wrapperStyle={{ fontSize: "9px" }} />
            </PieChart>
          </PrintOptimizedContainer>
        </ChartCard>

        <ChartCard title="Por Turno" isPrinting={isPrinting}>
          <PrintOptimizedContainer height={140} isPrinting={isPrinting} width={180}>
            <PieChart margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
              <Pie data={ambPorTurno} innerRadius={15} outerRadius={35} paddingAngle={4} dataKey="count">
                {ambPorTurno.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[(index + 3) % COLORS.length]} />
                ))}
              </Pie>
              <RechartsTooltip contentStyle={{ borderRadius: '4px', border: 'none', padding: '4px', fontSize: '10px' }} />
              <Legend verticalAlign="bottom" height={20} iconType="circle" wrapperStyle={{ fontSize: "9px" }} />
            </PieChart>
          </PrintOptimizedContainer>
        </ChartCard>
      </div>

      {/* 1. Promedio de Atenciones por Día */}
      <ChartCard title="Promedio de Atenciones por Día" isPrinting={isPrinting}>
        <PrintOptimizedContainer height={140} isPrinting={isPrinting} width={370}>
          <BarChart data={ambDiasSemana} margin={{ top: 15, right: 10, left: -25, bottom: -10 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="name" tick={{ fontSize: 10 }} />
            <YAxis tick={{ fontSize: 10 }} domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.15)]} />
            <RechartsTooltip 
              cursor={{ fill: '#f1f5f9' }} 
              content={<DiaSemanaTooltip prefix="Promedio" />} 
            />
            <Bar dataKey="count" fill="#3b82f6" radius={[2, 2, 0, 0]} name="Promedio">
              <LabelList dataKey="count" position="top" fill="#334155" fontSize={10} fontWeight="bold" />
            </Bar>
          </BarChart>
        </PrintOptimizedContainer>
      </ChartCard>

      {/* 1.b Distribución por Rango Etario */}
      <ChartCard title="Distribución por Rango Etario" isPrinting={isPrinting}>
        <PrintOptimizedContainer height={140} isPrinting={isPrinting} width={370}>
          <BarChart data={ambEdades} margin={{ top: 15, right: 10, left: -25, bottom: -10 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="name" tick={{ fontSize: 10 }} />
            <YAxis tick={{ fontSize: 10 }} domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.15)]} />
            <RechartsTooltip cursor={{ fill: '#f1f5f9' }} contentStyle={{ borderRadius: '4px', border: 'none', padding: '4px' }} />
            <Bar dataKey="count" fill="#4f46e5" radius={[2, 2, 0, 0]} name="Pacientes">
              <LabelList dataKey="count" position="top" fill="#334155" fontSize={10} fontWeight="bold" />
            </Bar>
          </BarChart>
        </PrintOptimizedContainer>
      </ChartCard>

      {/* 2. Por Sexo y CON AGENDAS (Lado a Lado) */}
      <div className="grid grid-cols-2 gap-2">
        <ChartCard title="Por Sexo" isPrinting={isPrinting}>
          <PrintOptimizedContainer height={140} isPrinting={isPrinting} width={180}>
            <PieChart margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
              <Pie data={ambSexos} innerRadius={18} outerRadius={38} paddingAngle={4} dataKey="count">
                {ambSexos.map((entry, index) => (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={entry.name === 'F' ? '#ec4899' : '#3b82f6'} 
                  />
                ))}
              </Pie>
              <RechartsTooltip contentStyle={{ borderRadius: '4px', border: 'none', padding: '4px', fontSize: '10px' }} />
              <Legend verticalAlign="bottom" height={20} iconType="circle" wrapperStyle={{ fontSize: "9px" }} formatter={(val) => val === 'F' ? 'Fem' : 'Masc'} />
            </PieChart>
          </PrintOptimizedContainer>
        </ChartCard>

        <ChartCard title="CON AGENDAS" isPrinting={isPrinting}>
          <PrintOptimizedContainer height={140} isPrinting={isPrinting} width={180}>
            <PieChart margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
              <Pie data={ambConAgendas} innerRadius={18} outerRadius={38} paddingAngle={4} dataKey="count">
                {ambConAgendas.map((entry) => (
                  <Cell 
                    key={`cell-${entry.name}`} 
                    fill={entry.name === 'SI' ? '#10b981' : '#f59e0b'} 
                  />
                ))}
              </Pie>
              <RechartsTooltip 
                contentStyle={{ borderRadius: '4px', border: 'none', padding: '4px', fontSize: '10px' }}
                formatter={(value: any, name: any) => [`${value} profesionales`, `Agenda: ${name}`]}
              />
              <Legend verticalAlign="bottom" height={20} iconType="circle" wrapperStyle={{ fontSize: "9px" }} />
            </PieChart>
          </PrintOptimizedContainer>
        </ChartCard>
      </div>

      {/* Dias de anotados (debajo de Por Sexo) */}
      <ChartCard title="Dias de anotados" isPrinting={isPrinting}>
        <PrintOptimizedContainer height={150} isPrinting={isPrinting} width={370}>
          <BarChart data={ambDiasAnotados} margin={{ top: 15, right: 10, left: -25, bottom: -5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="name" tick={{ fontSize: 10 }} />
            <YAxis tick={{ fontSize: 10 }} domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.15)]} />
            <RechartsTooltip
              cursor={{ fill: '#f1f5f9' }}
              formatter={(value: any) => [`${value} turnos`, 'Cantidad']}
              labelFormatter={(label: any) =>
                isNaN(Number(label)) ? String(label) : `${label} ${Number(label) === 1 ? 'día' : 'días'}`
              }
              contentStyle={{ borderRadius: '4px', border: 'none', padding: '4px', fontSize: '10px' }}
            />
            <Bar dataKey="count" fill="#10b981" radius={[3, 3, 0, 0]} name="Turnos Con Turno">
              <LabelList dataKey="count" position="top" fill="#334155" fontSize={10} fontWeight="bold" />
            </Bar>
          </BarChart>
        </PrintOptimizedContainer>
      </ChartCard>

      {/* Top 5: Origen del Paciente (Dpto) (si existe en los datos) */}
      {ambTopPacDpto.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          <ChartCard title="Top 5 Dpto Pac." isPrinting={isPrinting}>
            <PrintOptimizedContainer height={140} isPrinting={isPrinting} width={180}>
              <PieChart margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <Pie data={ambTopPacDpto} innerRadius={15} outerRadius={35} paddingAngle={2} dataKey="count">
                  {ambTopPacDpto.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip contentStyle={{ borderRadius: '4px', border: 'none', padding: '4px', fontSize: '10px' }} />
                <Legend verticalAlign="bottom" height={20} iconType="circle" wrapperStyle={{ fontSize: "9px" }} />
              </PieChart>
            </PrintOptimizedContainer>
          </ChartCard>
        </div>
      )}

      {/* Top 5: Cobertura Social (si existe en los datos) */}
      {ambTopCobertura.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          <ChartCard title="Top 5 OS" isPrinting={isPrinting}>
            <PrintOptimizedContainer height={140} isPrinting={isPrinting} width={180}>
              <PieChart margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <Pie data={ambTopCobertura} innerRadius={15} outerRadius={35} paddingAngle={2} dataKey="count">
                  {ambTopCobertura.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[(index + 2) % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip contentStyle={{ borderRadius: '4px', border: 'none', padding: '4px', fontSize: '10px' }} />
                <Legend verticalAlign="bottom" height={20} iconType="circle" wrapperStyle={{ fontSize: "9px" }} />
              </PieChart>
            </PrintOptimizedContainer>
          </ChartCard>
        </div>
      )}

    </div>
  );
}

function ChartCard({
  title,
  headerExtra,
  preserveTitleCase = false,
  children,
  isPrinting = false,
}: {
  title: string;
  headerExtra?: React.ReactNode;
  preserveTitleCase?: boolean;
  children: React.ReactNode;
  isPrinting?: boolean;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  return (
    <div ref={cardRef} className={cn(
      "bg-white border border-slate-200 rounded p-2 shadow-sm",
      isPrinting ? "h-auto overflow-visible block" : "flex flex-col shrink-0"
    )}>
      <div className="flex justify-between items-start gap-2 mb-2 shrink-0">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <h3 className={cn("text-[10px] font-bold text-slate-500", !preserveTitleCase && "uppercase")}>{title}</h3>
          {headerExtra}
        </div>
        {!isPrinting && <DownloadPdfButton targetRef={cardRef} filename={title.replace(/\s+/g, '-').toLowerCase()} />}
      </div>
      <div className={cn(isPrinting ? "w-full overflow-visible h-auto block" : "flex-1 w-full bg-white relative")}>
        {children}
      </div>
    </div>
  );
}
