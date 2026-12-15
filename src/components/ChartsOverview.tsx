import React, { useMemo, useRef } from "react";
import { Turno, Profesional, Filters } from "../types";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  LabelList,
} from "recharts";
import { startOfWeek, format, parseISO } from "date-fns";
import { cn } from "../lib/utils";
import DownloadPdfButton from "./DownloadPdfButton";
import DownloadExcelButton from "./DownloadExcelButton";

const COLORS = [
  "#3b82f6", // Azul
  "#10b981", // Verde
  "#f59e0b", // Amarillo/Naranja
  "#ef4444", // Rojo
  "#8b5cf6", // Violeta
  "#06b6d4", // Celeste
  "#f97316", // Naranja fuerte
  "#ec4899", // Rosado
  "#14b8a6", // Trullo
  "#6366f1"  // Indigo
];

interface ContainerProps {
  children: React.ReactElement;
  height: number;
  isPrinting: boolean;
  width?: number;
}

function PrintOptimizedContainer({
  children,
  height,
  isPrinting,
  width = 760,
}: ContainerProps) {
  if (isPrinting) {
    return (
      <div
        style={{ width: "100%", height: `${height}px` }}
        className="flex justify-center items-center bg-white overflow-visible"
      >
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
  data.forEach((d) => {
    const val = String(d[prop] || 'Desconocido');
    const weight = Number(d[weightProp]) || 1;
    map.set(val, (map.get(val) || 0) + weight);
  });
  const result = Array.from(map.entries()).map(([name, count]) => ({
    name,
    count,
  }));
  if (sortDesc) result.sort((a, b) => b.count - a.count);
  return result;
}

const normalizeToYyyyMmDd = (val: string): string | null => {
  if (!val) return null;
  const trimmed = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  if (trimmed.includes('T')) return trimmed.split('T')[0];
  if (trimmed.includes('/')) {
    const parts = trimmed.split('/');
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
      } else if (parts[2].length === 4) {
        return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
      }
    }
  }
  const dateObj = parseISO(trimmed);
  if (!isNaN(dateObj.getTime())) {
    return format(dateObj, 'yyyy-MM-dd');
  }
  return null;
};

const parseHourFromRow = (rawHora: any): number | null => {
  if (rawHora === undefined || rawHora === null) return null;
  const str = String(rawHora).trim();
  if (!str || str === '-') return null;

  const timeMatch = str.match(/(\d{1,2}):(\d{1,2})/);
  if (timeMatch) {
    let hour = parseInt(timeMatch[1], 10);
    const isPM = /pm/i.test(str);
    const isAM = /am/i.test(str);
    if (isPM && hour < 12) hour += 12;
    if (isAM && hour === 12) hour = 0;
    return hour;
  }

  const num = Number(str);
  if (!isNaN(num)) {
    if (num >= 0 && num < 1) {
      return Math.floor(num * 24);
    }
    if (num >= 1 && num <= 24) {
      return Math.floor(num) % 24;
    }
  }

  if (str.includes('T')) {
    const timePart = str.split('T')[1];
    const match = timePart.match(/(\d{1,2}):(\d{1,2})/);
    if (match) return parseInt(match[1], 10);
  }

  return null;
};

export default function ChartsOverview({
  data,
  profesionales = [],
  isPrinting = false,
  activeTab = "AMBULATORIO",
  setFilters,
  filters,
}: {
  data: any[];
  profesionales?: Profesional[];
  isPrinting?: boolean;
  activeTab?: "AMBULATORIO" | "GUARDIA";
  setFilters?: React.Dispatch<React.SetStateAction<Filters>>;
  filters?: Filters;
}) {
  const handleChartDoubleClick = (stateOrData: any) => {
    if (!setFilters) return;
    let rawDate: string | null = null;
    if (stateOrData?.activePayload && stateOrData.activePayload.length > 0) {
      const payload = stateOrData.activePayload[0].payload;
      rawDate = payload?.sortKey || payload?.name || null;
    } else if (stateOrData) {
      rawDate = stateOrData.sortKey || stateOrData.payload?.sortKey || stateOrData.name || stateOrData.payload?.name || null;
    }
    if (rawDate) {
      const formatted = normalizeToYyyyMmDd(rawDate);
      if (formatted) {
        setFilters(prev => ({ ...prev, dateFrom: formatted, dateTo: formatted }));
      }
    }
  };

  const [hoveredDateKey, setHoveredDateKey] = React.useState<string | null>(null);
  const [hoveredDateLabel, setHoveredDateLabel] = React.useState<string | null>(null);
  const [includeWeekend, setIncludeWeekend] = React.useState<boolean>(true);
  const [includeWeekendEstados, setIncludeWeekendEstados] = React.useState<boolean>(true);
  const [includeDiaAtendido, setIncludeDiaAtendido] = React.useState<boolean>(true);
  const [includeDiaNoAtendido, setIncludeDiaNoAtendido] = React.useState<boolean>(true);
  const [selectedEstadosDay, setSelectedEstadosDay] = React.useState<string | null>(null);
  const [selectedAtencionesDay, setSelectedAtencionesDay] = React.useState<string | null>(null);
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

  React.useEffect(() => {
    setSelectedEstadosDay(null);
    setSelectedAtencionesDay(null);
  }, [filters, activeTab]);

  const handleBarChartMouseMove = (state: any) => {
    if (state && state.isTooltipActive && state.activePayload && state.activePayload.length > 0) {
      const payload = state.activePayload[0].payload;
      if (payload) {
        const key = payload.sortKey || payload.name;
        const label = payload.name || payload.sortKey;
        setHoveredDateKey(key);
        setHoveredDateLabel(label);
        return;
      }
    }
    setHoveredDateKey(null);
    setHoveredDateLabel(null);
  };

  const handleBarChartMouseLeave = () => {
    setHoveredDateKey(null);
    setHoveredDateLabel(null);
  };

  const aggregatedData = useMemo(() => {
    if (!data || data.length === 0) {
      return {
        turnosPorDiaGrouped: [],
        turnosEstadosPorDiaGrouped: [],
        levelsPorDiaGrouped: [],
        allLevels: [],
        grouping: "day" as const,
      };
    }

    // Determine grouping based on min and max dates
    let minDate: Date | null = null;
    let maxDate: Date | null = null;

    data.forEach((d) => {
      if (!d.fecha) return;
      const date = new Date(d.fecha + "T12:00:00");
      if (isNaN(date.getTime())) return;

      if (!minDate || date < minDate) minDate = date;
      if (!maxDate || date > maxDate) maxDate = date;
    });

    let grouping: "day" | "week" | "month" = "day";
    if (activeTab === "GUARDIA" && minDate && maxDate) {
      const diffTime = Math.abs(maxDate.getTime() - minDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays < 29) {
        grouping = "day";
      } else if (diffDays >= 29 && diffDays < 60) {
        grouping = "week";
      } else {
        grouping = "month";
      }
    }

    const getGroupProps = (fechaStr: string) => {
      const date = new Date(fechaStr + "T12:00:00");
      if (grouping === "day") {
        return { sortKey: fechaStr, label: fechaStr };
      } else if (grouping === "week") {
        const mon = startOfWeek(date, { weekStartsOn: 1 });
        const sortKey = format(mon, "yyyy-MM-dd");
        const label = `Sem. ${format(mon, "dd/MM")}`;
        return { sortKey, label };
      } else {
        const sortKey = format(date, "yyyy-MM");
        const monthNames = [
          "Ene",
          "Feb",
          "Mar",
          "Abr",
          "May",
          "Jun",
          "Jul",
          "Ago",
          "Sep",
          "Oct",
          "Nov",
          "Dic",
        ];
        const label = `${monthNames[date.getMonth()]} ${date.getFullYear()}`;
        return { sortKey, label };
      }
    };

    // a) Evolución de Guardias/Turnos por día (dynamically grouped)
    const diaMap = new Map<
      string,
      {
        sortKey: string;
        name: string;
        count: number;
        conTurno: number;
        sinTurno: number;
        totalStack: number;
        ate: number;
        noAte: number;
        ause: number;
        susp: number;
        totalEstados: number;
        zero: number;
      }
    >();

    const isConTurno = (tipo?: string) => {
      const t = String(tipo || '').trim().toLowerCase();
      if (t === 'con turno' || t === 'con_turno' || t === 'con-turno') return true;
      if (t === 'sin turno' || t === 'sin_turno' || t === 'sin-turno') return false;
      if (t === 'programado' || t === 'sobreturno' || t === 'sobre turno') return true;
      if (t === 'atención inmediata' || t === 'atencion inmediata' || t === 'inmediata' || t === 'espontánea' || t === 'espontanea') return false;
      return t.includes('con turno') || (!t.includes('sin turno') && (t.includes('program') || t.includes('sobre')));
    };

    const isSinTurno = (tipo?: string) => {
      const t = String(tipo || '').trim().toLowerCase();
      if (t === 'sin turno' || t === 'sin_turno' || t === 'sin-turno') return true;
      if (t === 'con turno' || t === 'con_turno' || t === 'con-turno') return false;
      if (t === 'atención inmediata' || t === 'atencion inmediata' || t === 'inmediata' || t === 'espontánea' || t === 'espontanea') return true;
      if (t === 'programado' || t === 'sobreturno' || t === 'sobre turno') return false;
      return t.includes('sin turno') || t.includes('inmediat') || t.includes('espont');
    };

    data.forEach((d) => {
      if (!d.fecha) return;
      const { sortKey, label } = getGroupProps(d.fecha);
      if (!diaMap.has(sortKey)) {
        diaMap.set(sortKey, {
          sortKey,
          name: label,
          count: 0,
          conTurno: 0,
          sinTurno: 0,
          totalStack: 0,
          ate: 0,
          noAte: 0,
          ause: 0,
          susp: 0,
          totalEstados: 0,
          zero: 0,
        });
      }
      const entry = diaMap.get(sortKey)!;
      const atenciones = activeTab !== 'GUARDIA'
        ? (d.atenciones !== undefined ? (Number(d.atenciones) || 0) : 1)
        : (Number(d.atenciones) || 1);
      entry.count += atenciones;
      if (activeTab !== 'GUARDIA') {
        const noAteVal = Number(d.noAtendido) || 0;
        const auseVal = Number(d.ausente) || 0;
        const suspVal = Number(d.suspendido) || 0;
        entry.ate += atenciones;
        entry.noAte += noAteVal;
        entry.ause += auseVal;
        entry.susp += suspVal;
        entry.totalEstados = entry.ate + entry.noAte + entry.ause + entry.susp;
      }
      if (d.conTurno !== undefined || d.sinTurno !== undefined) {
        entry.conTurno += Number(d.conTurno || 0);
        entry.sinTurno += Number(d.sinTurno || 0);
      } else if (isConTurno(d.tipo)) {
        entry.conTurno += atenciones;
      } else if (isSinTurno(d.tipo)) {
        entry.sinTurno += atenciones;
      } else {
        entry.sinTurno += atenciones;
      }
      entry.totalStack = entry.conTurno + entry.sinTurno;
    });
    const turnosPorDiaGrouped = Array.from(diaMap.values()).sort((a, b) =>
      a.sortKey.localeCompare(b.sortKey),
    );
    const turnosEstadosPorDiaGrouped = turnosPorDiaGrouped;

    // e) Líneas por Nivel y día
    const levelsMap = new Map<
      string,
      { sortKey: string; name: string; [level: string]: any }
    >();
    const allLevels = new Set<string>();

    data.forEach((d) => {
      if (!d.fecha) return;
      const lvl = String(d.nivel || "Sin Nivel");
      allLevels.add(lvl);
      const { sortKey, label } = getGroupProps(d.fecha);
      if (!levelsMap.has(sortKey)) {
        levelsMap.set(sortKey, { sortKey, name: label });
      }
      const bucket = levelsMap.get(sortKey)!;
      bucket[lvl] = (bucket[lvl] || 0) + 1;
    });

    const levelsPorDiaGrouped = Array.from(levelsMap.values()).sort((a, b) =>
      a.sortKey.localeCompare(b.sortKey),
    );

    return {
      turnosPorDiaGrouped,
      turnosEstadosPorDiaGrouped,
      levelsPorDiaGrouped,
      allLevels: Array.from(allLevels).sort(),
      grouping,
    };
  }, [data, activeTab]);

  const displayedTurnosPorDia = useMemo(() => {
    if (activeTab === "GUARDIA") {
      return aggregatedData.turnosPorDiaGrouped;
    }
    return aggregatedData.turnosPorDiaGrouped.filter((entry) => {
      if (entry.count <= 0) return false;
      if (!includeWeekend) {
        const date = new Date(entry.sortKey + "T12:00:00");
        if (!isNaN(date.getTime())) {
          const day = date.getDay();
          if (day < 1 || day > 5) return false;
        }
      }
      return true;
    });
  }, [aggregatedData.turnosPorDiaGrouped, activeTab, includeWeekend]);

  const displayedTurnosEstadosPorDia = useMemo(() => {
    if (activeTab === "GUARDIA") {
      return [];
    }
    return aggregatedData.turnosEstadosPorDiaGrouped.filter((entry) => {
      const isAtendido = entry.ate > 0;
      if (isAtendido && !includeDiaAtendido) return false;
      if (!isAtendido && !includeDiaNoAtendido) return false;

      if (!includeWeekendEstados) {
        const date = new Date(entry.sortKey + "T12:00:00");
        if (!isNaN(date.getTime())) {
          const day = date.getDay();
          if (day < 1 || day > 5) return false;
        }
      }
      return true;
    });
  }, [
    aggregatedData.turnosEstadosPorDiaGrouped,
    activeTab,
    includeWeekendEstados,
    includeDiaAtendido,
    includeDiaNoAtendido,
  ]);

  React.useEffect(() => {
    if (
      selectedEstadosDay &&
      !displayedTurnosEstadosPorDia.some((entry) => entry.sortKey === selectedEstadosDay)
    ) {
      setSelectedEstadosDay(null);
      setSelectedAtencionesDay(null);
    }
  }, [displayedTurnosEstadosPorDia, selectedEstadosDay]);

  const handleAtencionesDayClick = (state: any) => {
    if (activeTab === 'GUARDIA') return;
    const payload = state?.activePayload?.[0]?.payload;
    const dayKey: string | null =
      payload?.sortKey || (typeof state?.activeLabel === 'string' ? state.activeLabel : null);
    if (!dayKey) return;
    if (selectedAtencionesDay === dayKey) {
      setSelectedAtencionesDay(null);
      setSelectedEstadosDay(null);
    } else {
      setSelectedAtencionesDay(dayKey);
      setSelectedEstadosDay(dayKey);
    }
  };

  const handleEstadosDayClick = (state: any) => {
    if (activeTab === 'GUARDIA') return;
    const payload = state?.activePayload?.[0]?.payload;
    const dayKey: string | null =
      payload?.sortKey || (typeof state?.activeLabel === 'string' ? state.activeLabel : null);
    if (!dayKey) return;
    if (selectedEstadosDay === dayKey) {
      setSelectedEstadosDay(null);
      setSelectedAtencionesDay(null);
    } else {
      setSelectedEstadosDay(dayKey);
      const existsInAtenciones = displayedTurnosPorDia.some((entry) => entry.sortKey === dayKey);
      setSelectedAtencionesDay(existsInAtenciones ? dayKey : null);
    }
  };

  const turnosResumenEstados = useMemo(() => {
    if (activeTab === 'GUARDIA' || !data) return [];
    const sourceRows = selectedEstadosDay
      ? data.filter((d) => d.fecha && d.fecha.split('T')[0] === selectedEstadosDay)
      : data;

    let ate = 0;
    let noAte = 0;
    let ause = 0;
    let susp = 0;

    sourceRows.forEach((d) => {
      const ateVal = d.atenciones !== undefined ? (Number(d.atenciones) || 0) : 1;
      const noAteVal = Number(d.noAtendido) || 0;
      const auseVal = Number(d.ausente) || 0;
      const suspVal = Number(d.suspendido) || 0;
      ate += ateVal;
      noAte += noAteVal;
      ause += auseVal;
      susp += suspVal;
    });

    const anot = ate + noAte + ause + susp;

    return [
      { name: 'ANOT', count: anot, fill: '#6366f1' },
      { name: 'ATE', count: ate, fill: '#10b981' },
      { name: 'NOATE', count: noAte, fill: '#f59e0b' },
      { name: 'AUSE', count: ause, fill: '#ef4444' },
      { name: 'SUSP', count: susp, fill: '#64748b' },
    ];
  }, [data, activeTab, selectedEstadosDay]);

  const turnosResumenCanalEstados = useMemo(() => {
    if (activeTab === 'GUARDIA' || !data) return [];
    const sourceRows = selectedEstadosDay
      ? data.filter((d) => d.fecha && d.fecha.split('T')[0] === selectedEstadosDay)
      : data;

    const hasCaps = selectedCanales.includes('CAPS');
    const hasBot = selectedCanales.includes('BOT');
    const hasCall = selectedCanales.includes('CALL');
    const allSelected = hasCaps && hasBot && hasCall;

    let ate = 0;
    let noAte = 0;
    let ause = 0;
    let susp = 0;

    sourceRows.forEach((d) => {
      if (allSelected) {
        ate += d.atenciones !== undefined ? (Number(d.atenciones) || 0) : 1;
        noAte += Number(d.noAtendido) || 0;
        ause += Number(d.ausente) || 0;
        susp += Number(d.suspendido) || 0;
      } else {
        if (hasCaps) {
          ate += Number(d.canalCaps) || 0;
          noAte += Number(d.capsNoAtendido) || 0;
          ause += Number(d.capsAusente) || 0;
          susp += Number(d.capsSuspendido) || 0;
        }
        if (hasBot) {
          ate += Number(d.canalBot) || 0;
          noAte += Number(d.botNoAtendido) || 0;
          ause += Number(d.botAusente) || 0;
          susp += Number(d.botSuspendido) || 0;
        }
        if (hasCall) {
          ate += Number(d.canalCall) || 0;
          noAte += Number(d.callNoAtendido) || 0;
          ause += Number(d.callAusente) || 0;
          susp += Number(d.callSuspendido) || 0;
        }
      }
    });

    return [
      { name: 'ATE', count: ate, fill: '#10b981' },
      { name: 'NOATE', count: noAte, fill: '#f59e0b' },
      { name: 'AUSE', count: ause, fill: '#ef4444' },
      { name: 'SUSP', count: susp, fill: '#64748b' },
    ];
  }, [data, activeTab, selectedEstadosDay, selectedCanales]);

  const groupLabel = useMemo(() => {
    if (aggregatedData.grouping === "week") return "Semana";
    if (aggregatedData.grouping === "month") return "Mes";
    return "Día";
  }, [aggregatedData.grouping]);

  // --- AMBULATORIO EXTRA CHARTS ---
  const turnosPorTipoAtencion = useMemo(() => {
    if (activeTab !== 'AMBULATORIO' || !data) return [];
    return countByProperty(data, 'tipo');
  }, [data, activeTab]);

  const turnosPorCAPS = useMemo(() => {
    if (activeTab !== 'AMBULATORIO' || !data) return [];
    return countByProperty(data, 'caps').slice(0, 5);
  }, [data, activeTab]);

  const { turnosProfSemana, top5ProfsList } = useMemo(() => {
    if (activeTab !== 'AMBULATORIO' || !data || data.length === 0) {
      return { turnosProfSemana: [], top5ProfsList: [] };
    }
    
    // 1. Find globally top 5 professionals in current filtered dataset
    const profCounts = new Map<string, number>();
    data.forEach(d => {
      const prof = d.profesional || 'Desconocido';
      profCounts.set(prof, (profCounts.get(prof) || 0) + (Number(d.atenciones) || 1));
    });
    const top5 = Array.from(profCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(entry => entry[0]);
      
    // 2. Group by week
    const weekMap = new Map<string, { label: string; totalWeek: number; zero: number; [prof: string]: any }>();
    data.forEach(d => {
      if (!d.fecha) return;
      try {
        const parsed = parseISO(d.fecha.split('T')[0]);
        if (isNaN(parsed.getTime())) return;
        const mon = startOfWeek(parsed, { weekStartsOn: 1 });
        const sortKey = format(mon, 'yyyy-MM-dd');
        const label = `Sem. ${format(mon, 'dd-MM')}`;
        
        if (!weekMap.has(sortKey)) {
          const initialMap: Record<string, number> = { Otros: 0 };
          top5.forEach(p => { initialMap[p] = 0; });
          weekMap.set(sortKey, { label, totalWeek: 0, zero: 0, ...initialMap });
        }
        
        const bucket = weekMap.get(sortKey)!;
        const prof = d.profesional || 'Desconocido';
        const atenciones = Number(d.atenciones) || 1;
        if (top5.includes(prof)) {
          bucket[prof] += atenciones;
        } else {
          bucket['Otros'] += atenciones;
        }
        bucket.totalWeek += atenciones;
      } catch {
        // ignore parsing errors
      }
    });
    
    // Sort weeks chronologically
    const sorted = Array.from(weekMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([_, val]) => val);
      
    return {
      turnosProfSemana: sorted,
      top5ProfsList: [...top5, 'Otros']
    };
  }, [data, activeTab]);

  const guardiaPorUrgencia = useMemo(() => {
    if (activeTab !== 'GUARDIA' || !data) return [];
    return countByProperty(data, 'urgencia');
  }, [data, activeTab]);

  const guardiaPorTriage = useMemo(() => {
    if (activeTab !== 'GUARDIA' || !data) return [];
    return countByProperty(data, 'nivel');
  }, [data, activeTab]);

  const guardiaPorHorario = useMemo(() => {
    if (activeTab !== 'GUARDIA' || !data) return [];
    let de20a07 = 0;
    let de07a13 = 0;
    let de14a20 = 0;

    data.forEach((d: any) => {
      const h = parseHourFromRow(d.hora);
      if (h === null) return;
      const count = Number(d.atenciones) || 1;

      if (h >= 20 || h < 7) {
        de20a07 += count;
      } else if (h >= 7 && h < 14) {
        de07a13 += count;
      } else if (h >= 14 && h < 20) {
        de14a20 += count;
      }
    });

    return [
      { name: 'De 20 a 07', count: de20a07 },
      { name: 'De 07 a 13', count: de07a13 },
      { name: 'De 14 a 20', count: de14a20 },
    ];
  }, [data, activeTab]);

  const guardiaPorMinutosEspera = useMemo(() => {
    if (activeTab !== 'GUARDIA' || !data) return [];
    let menor10 = 0;
    let de10a30 = 0;
    let de30a60 = 0;
    let de60a120 = 0;
    let mayor120 = 0;

    data.forEach((d: any) => {
      if (d.minutosEspera === undefined || d.minutosEspera === null || String(d.minutosEspera).trim() === '') return;
      const m = Number(d.minutosEspera);
      if (isNaN(m)) return;
      const count = Number(d.atenciones) || 1;

      if (m < 10) {
        menor10 += count;
      } else if (m < 31) {
        de10a30 += count;
      } else if (m < 60) {
        de30a60 += count;
      } else if (m < 120) {
        de60a120 += count;
      } else {
        mayor120 += count;
      }
    });

    return [
      { name: '< 10', count: menor10 },
      { name: 'De 10 a 30', count: de10a30 },
      { name: 'De 30 a 60', count: de30a60 },
      { name: 'De 60 a 120', count: de60a120 },
      { name: '> 120', count: mayor120 },
    ];
  }, [data, activeTab]);

  const guardiaPorDpto = useMemo(() => {
    if (activeTab !== 'GUARDIA' || !data) return [];
    const all = countByProperty(data, 'dpto', true).filter(x => x.name !== 'Desconocido' && x.name.trim() !== '');
    if (all.length <= 10) {
      return all;
    }
    const top9 = all.slice(0, 9);
    const rest = all.slice(9);
    const sumRest = rest.reduce((acc, curr) => acc + curr.count, 0);
    return [
      ...top9,
      { name: 'Otros', count: sumRest }
    ];
  }, [data, activeTab]);

  const turnosPorProfesional = useMemo(() => {
    if (activeTab !== 'AMBULATORIO' || !data) return [];

    const isConTurno = (tipo?: string) => {
      const t = String(tipo || '').trim().toLowerCase();
      if (t === 'con turno' || t === 'con_turno' || t === 'con-turno') return true;
      if (t === 'sin turno' || t === 'sin_turno' || t === 'sin-turno') return false;
      if (t === 'programado' || t === 'sobreturno' || t === 'sobre turno') return true;
      if (t === 'atención inmediata' || t === 'atencion inmediata' || t === 'inmediata' || t === 'espontánea' || t === 'espontanea') return false;
      return t.includes('con turno') || (!t.includes('sin turno') && (t.includes('program') || t.includes('sobre')));
    };

    const isSinTurno = (tipo?: string) => {
      const t = String(tipo || '').trim().toLowerCase();
      if (t === 'sin turno' || t === 'sin_turno' || t === 'sin-turno') return true;
      if (t === 'con turno' || t === 'con_turno' || t === 'con-turno') return false;
      if (t === 'atención inmediata' || t === 'atencion inmediata' || t === 'inmediata' || t === 'espontánea' || t === 'espontanea') return true;
      if (t === 'programado' || t === 'sobreturno' || t === 'sobre turno') return false;
      return t.includes('sin turno') || t.includes('inmediat') || t.includes('espont');
    };

    const profMap = new Map<string, { name: string; conTurno: number; sinTurno: number; count: number; zero: number }>();

    data.forEach((d) => {
      const prof = String(d.profesional || '').trim();
      if (!prof || prof.toLowerCase() === 'desconocido' || prof === '-') return;

      if (!profMap.has(prof)) {
        profMap.set(prof, { name: prof, conTurno: 0, sinTurno: 0, count: 0, zero: 0 });
      }
      const entry = profMap.get(prof)!;
      const atenciones = Number(d.atenciones) || 1;

      if (d.conTurno !== undefined || d.sinTurno !== undefined) {
        const ct = Number(d.conTurno) || 0;
        const st = Number(d.sinTurno) || 0;
        entry.conTurno += ct;
        entry.sinTurno += st;
        if (ct === 0 && st === 0 && atenciones > 0) {
          entry.sinTurno += atenciones;
        }
        entry.count += (ct + st > 0 ? (ct + st) : atenciones);
      } else if (isConTurno(d.tipo)) {
        entry.conTurno += atenciones;
        entry.count += atenciones;
      } else if (isSinTurno(d.tipo)) {
        entry.sinTurno += atenciones;
        entry.count += atenciones;
      } else {
        entry.sinTurno += atenciones;
        entry.count += atenciones;
      }
    });

    return Array.from(profMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [data, activeTab]);

  return (
    <div
      className={cn(
        "flex flex-col gap-2",
        isPrinting && "h-auto overflow-visible",
      )}
    >
      {/* Atenciones por Día / Atenciones por Día o Semana (Full Width) */}
      <ChartCard
        title={
          activeTab === 'GUARDIA'
            ? aggregatedData.grouping === 'week'
              ? 'Atenciones por Semana'
              : aggregatedData.grouping === 'month'
              ? 'Atenciones por Mes'
              : 'Atenciones por Día'
            : 'Atenciones por Día'
        }
        headerExtra={
          activeTab !== 'GUARDIA' && !isPrinting ? (
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-[10px] font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 border border-slate-200 rounded px-2 py-0.5">
              <input
                type="checkbox"
                checked={includeWeekend}
                onChange={(e) => setIncludeWeekend(e.target.checked)}
                className="w-3 h-3 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
              />
              <span>Incluye fin de semana</span>
            </label>
          ) : undefined
        }
        fullWidth
        isPrinting={isPrinting}
      >
        <PrintOptimizedContainer
          height={180}
          isPrinting={isPrinting}
          width={760}
        >
          <BarChart
            data={displayedTurnosPorDia}
            margin={{ top: activeTab !== 'GUARDIA' ? 16 : 5, right: 10, left: -25, bottom: 0 }}
            onClick={activeTab !== 'GUARDIA' ? handleAtencionesDayClick : undefined}
            onDoubleClick={handleChartDoubleClick}
            className={activeTab !== 'GUARDIA' || setFilters ? "cursor-pointer" : undefined}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="#e2e8f0"
            />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 12 }}
              tickFormatter={(val) => {
                if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
                  const parts = val.split("-");
                  return `${parts[2]}-${parts[1]}`;
                }
                return val;
              }}
            />
            <YAxis
              tick={{ fontSize: 12 }}
              domain={activeTab !== 'GUARDIA' ? [0, (dataMax: number) => Math.ceil(dataMax * 1.15)] : undefined}
            />
            <RechartsTooltip
              cursor={{ fill: "#f1f5f9" }}
              contentStyle={{
                borderRadius: "8px",
                border: "none",
                boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
              }}
              formatter={
                activeTab === 'GUARDIA'
                  ? (value: any) => [`${value} atenciones`, 'Cantidad']
                  : undefined
              }
            />
            {activeTab !== 'GUARDIA' && (
              <Legend
                verticalAlign="top"
                align="right"
                height={22}
                iconType="circle"
                wrapperStyle={{ fontSize: "11px", paddingBottom: "4px" }}
              />
            )}
            {activeTab === 'GUARDIA' ? (
              <Bar
                dataKey="count"
                fill="#3b82f6"
                radius={[4, 4, 0, 0]}
                name="Atenciones"
                onDoubleClick={handleChartDoubleClick}
                className={setFilters ? "cursor-pointer" : undefined}
              />
            ) : (
              <>
                <Bar
                  dataKey="conTurno"
                  stackId="turnos"
                  fill="#10b981"
                  name="Con Turno"
                  onDoubleClick={handleChartDoubleClick}
                  className="cursor-pointer"
                >
                  {displayedTurnosPorDia.map((entry) => (
                    <Cell
                      key={`ct-${entry.sortKey}`}
                      fill="#10b981"
                      fillOpacity={!selectedAtencionesDay || selectedAtencionesDay === entry.sortKey ? 1 : 0.3}
                    />
                  ))}
                </Bar>
                <Bar
                  dataKey="sinTurno"
                  stackId="turnos"
                  fill="#f59e0b"
                  radius={[4, 4, 0, 0]}
                  name="Sin Turno"
                  onDoubleClick={handleChartDoubleClick}
                  className="cursor-pointer"
                >
                  {displayedTurnosPorDia.map((entry) => (
                    <Cell
                      key={`st-${entry.sortKey}`}
                      fill="#f59e0b"
                      fillOpacity={!selectedAtencionesDay || selectedAtencionesDay === entry.sortKey ? 1 : 0.3}
                    />
                  ))}
                </Bar>
                <Bar
                  dataKey="zero"
                  stackId="turnos"
                  shape={() => <g />}
                  legendType="none"
                  tooltipType="none"
                  isAnimationActive={false}
                >
                  <LabelList
                    dataKey="totalStack"
                    position="top"
                    fill="#334155"
                    fontSize={9}
                    fontWeight="bold"
                    formatter={(v: any) => (Number(v) > 0 ? v : '')}
                  />
                </Bar>
              </>
            )}
          </BarChart>
        </PrintOptimizedContainer>
      </ChartCard>

      {/* Turnos por Día: ATE, NOATE, AUSE y SUSP (incluye días con G Atenciones = 0) - Solo ATENCIONES */}
      {activeTab !== 'GUARDIA' && (
        <ChartCard
          title="Turnos por Día (ATE / NOATE / AUSE / SUSP)"
          headerExtra={
            !isPrinting ? (
              <div className="flex items-center gap-1.5 flex-wrap">
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-[10px] font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 border border-slate-200 rounded px-2 py-0.5">
                  <input
                    type="checkbox"
                    checked={includeWeekendEstados}
                    onChange={(e) => setIncludeWeekendEstados(e.target.checked)}
                    className="w-3 h-3 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                  <span>Incluye fin de semana</span>
                </label>
                <label
                  className={cn(
                    "inline-flex items-center gap-1.5 cursor-pointer select-none text-[10px] font-semibold border rounded px-2 py-0.5 transition-colors",
                    includeDiaAtendido
                      ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                      : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={includeDiaAtendido}
                    onChange={(e) => setIncludeDiaAtendido(e.target.checked)}
                    className="w-3 h-3 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                  <span>Día Atendido</span>
                </label>
                <label
                  className={cn(
                    "inline-flex items-center gap-1.5 cursor-pointer select-none text-[10px] font-semibold border rounded px-2 py-0.5 transition-colors",
                    includeDiaNoAtendido
                      ? "bg-amber-50 border-amber-300 text-amber-800"
                      : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={includeDiaNoAtendido}
                    onChange={(e) => setIncludeDiaNoAtendido(e.target.checked)}
                    className="w-3 h-3 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                  />
                  <span>Día No Atendido</span>
                </label>
              </div>
            ) : undefined
          }
          fullWidth
          isPrinting={isPrinting}
        >
          <PrintOptimizedContainer
            height={180}
            isPrinting={isPrinting}
            width={760}
          >
            <BarChart
              data={displayedTurnosEstadosPorDia}
              margin={{ top: 16, right: 10, left: -25, bottom: 0 }}
              onClick={handleEstadosDayClick}
              onDoubleClick={handleChartDoubleClick}
              className="cursor-pointer"
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#e2e8f0"
              />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 12 }}
                tickFormatter={(val) => {
                  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
                    const parts = val.split("-");
                    return `${parts[2]}-${parts[1]}`;
                  }
                  return val;
                }}
              />
              <YAxis
                tick={{ fontSize: 12 }}
                domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.15)]}
              />
              <RechartsTooltip
                cursor={{ fill: "#f1f5f9" }}
                contentStyle={{
                  borderRadius: "8px",
                  border: "none",
                  boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                }}
              />
              <Legend
                verticalAlign="top"
                align="right"
                height={22}
                iconType="circle"
                wrapperStyle={{ fontSize: "11px", paddingBottom: "4px" }}
              />
              <Bar
                dataKey="ate"
                stackId="estados"
                fill="#10b981"
                name="ATE"
                className="cursor-pointer"
              >
                {displayedTurnosEstadosPorDia.map((entry) => (
                  <Cell
                    key={`ate-${entry.sortKey}`}
                    fill="#10b981"
                    fillOpacity={!selectedEstadosDay || selectedEstadosDay === entry.sortKey ? 1 : 0.3}
                  />
                ))}
              </Bar>
              <Bar
                dataKey="noAte"
                stackId="estados"
                fill="#f59e0b"
                name="NOATE"
                className="cursor-pointer"
              >
                {displayedTurnosEstadosPorDia.map((entry) => (
                  <Cell
                    key={`noAte-${entry.sortKey}`}
                    fill="#f59e0b"
                    fillOpacity={!selectedEstadosDay || selectedEstadosDay === entry.sortKey ? 1 : 0.3}
                  />
                ))}
              </Bar>
              <Bar
                dataKey="ause"
                stackId="estados"
                fill="#ef4444"
                name="AUSE"
                className="cursor-pointer"
              >
                {displayedTurnosEstadosPorDia.map((entry) => (
                  <Cell
                    key={`ause-${entry.sortKey}`}
                    fill="#ef4444"
                    fillOpacity={!selectedEstadosDay || selectedEstadosDay === entry.sortKey ? 1 : 0.3}
                  />
                ))}
              </Bar>
              <Bar
                dataKey="susp"
                stackId="estados"
                fill="#64748b"
                radius={[4, 4, 0, 0]}
                name="SUSP"
                className="cursor-pointer"
              >
                {displayedTurnosEstadosPorDia.map((entry) => (
                  <Cell
                    key={`susp-${entry.sortKey}`}
                    fill="#64748b"
                    fillOpacity={!selectedEstadosDay || selectedEstadosDay === entry.sortKey ? 1 : 0.3}
                  />
                ))}
              </Bar>
              <Bar
                dataKey="zero"
                stackId="estados"
                shape={() => <g />}
                legendType="none"
                tooltipType="none"
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="totalEstados"
                  position="top"
                  fill="#334155"
                  fontSize={9}
                  fontWeight="bold"
                  formatter={(v: any) => (Number(v) > 0 ? v : '')}
                />
              </Bar>
            </BarChart>
          </PrintOptimizedContainer>
        </ChartCard>
      )}

      {/* Gráficos Por Urgencia y Por Nivel (Triage) - Solo en el tablero GUARDIA debajo de Atenciones por Día o Semana */}
      {activeTab === 'GUARDIA' && (
        <div className="grid grid-cols-2 gap-2">
          <ChartCard title="Por Urgencia" isPrinting={isPrinting}>
            <PrintOptimizedContainer height={160} isPrinting={isPrinting} width={360}>
              <PieChart margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <Pie data={guardiaPorUrgencia} innerRadius={20} outerRadius={50} paddingAngle={2} dataKey="count">
                  {guardiaPorUrgencia.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[(index + 3) % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip contentStyle={{ borderRadius: '4px', border: 'none', padding: '4px', fontSize: '10px' }} />
                <Legend verticalAlign="bottom" height={22} iconType="circle" wrapperStyle={{ fontSize: "9px" }} />
              </PieChart>
            </PrintOptimizedContainer>
          </ChartCard>

          <ChartCard title="Por Nivel (Triage)" isPrinting={isPrinting}>
            <PrintOptimizedContainer height={160} isPrinting={isPrinting} width={360}>
              <PieChart margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <Pie data={guardiaPorTriage} innerRadius={20} outerRadius={50} paddingAngle={2} dataKey="count">
                  {guardiaPorTriage.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[(index + 4) % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip contentStyle={{ borderRadius: '4px', border: 'none', padding: '4px', fontSize: '10px' }} />
                <Legend verticalAlign="bottom" height={22} iconType="circle" wrapperStyle={{ fontSize: "9px" }} />
              </PieChart>
            </PrintOptimizedContainer>
          </ChartCard>
        </div>
      )}

      {/* Gráficos Por Horario y Por Minutos de Espera - Solo en el tablero GUARDIA en la parte inferior */}
      {activeTab === 'GUARDIA' && (
        <div className="grid grid-cols-2 gap-2">
          <ChartCard 
            title="Por Horario" 
            isPrinting={isPrinting}
            excelData={guardiaPorHorario.map(d => ({ Horario: d.name, Cantidad: d.count }))}
          >
            <PrintOptimizedContainer height={160} isPrinting={isPrinting} width={360}>
              <BarChart data={guardiaPorHorario} margin={{ top: 15, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <RechartsTooltip 
                  cursor={{ fill: '#f1f5f9' }} 
                  contentStyle={{ borderRadius: '4px', border: 'none', padding: '4px', fontSize: '10px' }} 
                  formatter={(value: any) => [`${value} guardias`, 'Cantidad']}
                />
                <Bar dataKey="count" fill="#6366f1" radius={[3, 3, 0, 0]} name="Guardias">
                  <LabelList dataKey="count" position="top" fill="#334155" fontSize={10} fontWeight="bold" />
                </Bar>
              </BarChart>
            </PrintOptimizedContainer>
          </ChartCard>

          <ChartCard 
            title="Por Minutos de Espera" 
            isPrinting={isPrinting}
            excelData={guardiaPorMinutosEspera.map(d => ({ 'Minutos de Espera': d.name, Cantidad: d.count }))}
          >
            <PrintOptimizedContainer height={160} isPrinting={isPrinting} width={360}>
              <BarChart data={guardiaPorMinutosEspera} margin={{ top: 15, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 9 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <RechartsTooltip 
                  cursor={{ fill: '#f1f5f9' }} 
                  contentStyle={{ borderRadius: '4px', border: 'none', padding: '4px', fontSize: '10px' }} 
                  formatter={(value: any) => [`${value} guardias`, 'Cantidad']}
                />
                <Bar dataKey="count" fill="#0ea5e9" radius={[3, 3, 0, 0]} name="Guardias">
                  <LabelList dataKey="count" position="top" fill="#334155" fontSize={10} fontWeight="bold" />
                </Bar>
              </BarChart>
            </PrintOptimizedContainer>
          </ChartCard>
        </div>
      )}

      {/* Gráfico Por Departamento - Solo en el tablero GUARDIA abajo del gráfico Por Horario y Por Minutos de Espera */}
      {activeTab === 'GUARDIA' && (
        <ChartCard 
          title="Por Departamento" 
          fullWidth
          isPrinting={isPrinting}
          excelData={guardiaPorDpto.map(d => ({ Departamento: d.name, Cantidad: d.count }))}
        >
          <PrintOptimizedContainer height={180} isPrinting={isPrinting} width={760}>
            <BarChart data={guardiaPorDpto} margin={{ top: 15, right: 15, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis 
                dataKey="name" 
                tick={{ fontSize: 10 }} 
                interval={0}
                tickFormatter={(v) => typeof v === 'string' && v.length > 12 ? v.slice(0, 11) + '..' : v}
              />
              <YAxis tick={{ fontSize: 11 }} />
              <RechartsTooltip cursor={{ fill: '#f1f5f9' }} contentStyle={{ borderRadius: '4px', border: 'none', padding: '4px', fontSize: '10px' }} />
              <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} name="Atenciones">
                <LabelList dataKey="count" position="top" fill="#334155" fontSize={10} fontWeight="bold" />
              </Bar>
            </BarChart>
          </PrintOptimizedContainer>
        </ChartCard>
      )}

      {/* Resumen de Estados (ANOT, ATE, NOATE, AUSE, SUSP) a la izquierda de Dias de anotados - Solo ATENCIONES */}
      {activeTab !== "GUARDIA" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <ChartCard
            title="Turnos: ANOT / ATE / NOATE / AUSE / SUSP"
            headerExtra={
              selectedEstadosDay ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEstadosDay(null);
                    setSelectedAtencionesDay(null);
                  }}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded px-1.5 py-0.5 hover:bg-indigo-100 transition-colors cursor-pointer"
                  title="Quitar filtro de día"
                >
                  <span>
                    {(() => {
                      const p = selectedEstadosDay.split('-');
                      return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : selectedEstadosDay;
                    })()}
                  </span>
                  <span className="font-bold">×</span>
                </button>
              ) : undefined
            }
            isPrinting={isPrinting}
            excelData={turnosResumenEstados.map((d) => ({ Estado: d.name, Cantidad: d.count }))}
          >
            <PrintOptimizedContainer
              height={180}
              isPrinting={isPrinting}
              width={360}
            >
              <BarChart
                data={turnosResumenEstados}
                margin={{ top: 18, right: 10, left: -20, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10 }}
                  interval={0}
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.15)]}
                />
                <RechartsTooltip
                  cursor={{ fill: "#f1f5f9" }}
                  formatter={(value: any) => [`${value} turnos`, 'Cantidad']}
                  contentStyle={{
                    borderRadius: "8px",
                    border: "none",
                    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                  }}
                />
                <Bar
                  dataKey="count"
                  radius={[4, 4, 0, 0]}
                  name="Turnos"
                >
                  {turnosResumenEstados.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                  <LabelList
                    dataKey="count"
                    position="top"
                    fill="#334155"
                    fontSize={10}
                    fontWeight="bold"
                  />
                </Bar>
              </BarChart>
            </PrintOptimizedContainer>
          </ChartCard>

          <ChartCard
            title="Turnos: ATE / NOATE / AUSE / SUSP por CANAL"
            headerExtra={
              !isPrinting ? (
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-[10px] font-bold uppercase text-slate-500 mr-0.5">
                    Canal:
                  </span>
                  {(['CAPS', 'BOT', 'CALL'] as const).map((canal) => {
                    const checked = selectedCanales.includes(canal);
                    return (
                      <label
                        key={canal}
                        className={cn(
                          "inline-flex items-center gap-1 cursor-pointer select-none text-[10px] font-semibold border rounded px-1.5 py-0.5 transition-colors",
                          checked
                            ? "bg-indigo-50 border-indigo-300 text-indigo-700"
                            : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800"
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCanal(canal)}
                          className="w-3 h-3 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                        <span>{canal}</span>
                      </label>
                    );
                  })}
                  {selectedEstadosDay && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedEstadosDay(null);
                        setSelectedAtencionesDay(null);
                      }}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded px-1.5 py-0.5 hover:bg-indigo-100 transition-colors cursor-pointer"
                      title="Quitar filtro de día"
                    >
                      <span>
                        {(() => {
                          const p = selectedEstadosDay.split('-');
                          return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : selectedEstadosDay;
                        })()}
                      </span>
                      <span className="font-bold">×</span>
                    </button>
                  )}
                </div>
              ) : undefined
            }
            isPrinting={isPrinting}
            excelData={turnosResumenCanalEstados.map((d) => ({
              Estado: d.name,
              Canal: selectedCanales.join(', ') || 'Ninguno',
              Cantidad: d.count,
            }))}
          >
            <PrintOptimizedContainer
              height={180}
              isPrinting={isPrinting}
              width={360}
            >
              <BarChart
                data={turnosResumenCanalEstados}
                margin={{ top: 18, right: 10, left: -20, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10 }}
                  interval={0}
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.15)]}
                />
                <RechartsTooltip
                  cursor={{ fill: "#f1f5f9" }}
                  formatter={(value: any) => [`${value} turnos`, 'Cantidad']}
                  contentStyle={{
                    borderRadius: "8px",
                    border: "none",
                    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                  }}
                />
                <Bar
                  dataKey="count"
                  radius={[4, 4, 0, 0]}
                  name="Turnos"
                >
                  {turnosResumenCanalEstados.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                  <LabelList
                    dataKey="count"
                    position="top"
                    fill="#334155"
                    fontSize={10}
                    fontWeight="bold"
                  />
                </Bar>
              </BarChart>
            </PrintOptimizedContainer>
          </ChartCard>
        </div>
      )}

      {/* Turnos por Profesional por Semana (Full Width) - Oculto solo en el tablero GUARDIA */}
      {activeTab !== "GUARDIA" && (
        <ChartCard
          title="Turnos por Profesional por Semana"
          fullWidth
          isPrinting={isPrinting}
        >
          <PrintOptimizedContainer
            height={180}
            isPrinting={isPrinting}
            width={760}
          >
            <BarChart
              data={turnosProfSemana}
              margin={{ top: 18, right: 10, left: -25, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.15)]} />
              <RechartsTooltip contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)" }} />
              <Legend verticalAlign="top" height={24} iconType="circle" wrapperStyle={{ fontSize: "10px" }} />
              {top5ProfsList.map((prof, idx) => (
                <Bar
                  key={prof}
                  dataKey={prof}
                  stackId="a"
                  fill={COLORS[idx % COLORS.length]}
                  name={prof}
                />
              ))}
              <Bar
                dataKey="zero"
                stackId="a"
                shape={() => <g />}
                legendType="none"
                tooltipType="none"
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="totalWeek"
                  position="top"
                  fill="#334155"
                  fontSize={10}
                  fontWeight="bold"
                  formatter={(v: any) => (Number(v) > 0 ? v : '')}
                />
              </Bar>
            </BarChart>
          </PrintOptimizedContainer>
        </ChartCard>
      )}

      {/* Top 5: Turnos por CAPS (Barras Verticales) - Oculto solo en el tablero GUARDIA */}
      {activeTab !== "GUARDIA" && (
        <ChartCard
          title="Top 5: Turnos por CAPS"
          fullWidth
          isPrinting={isPrinting}
        >
          <PrintOptimizedContainer
            height={180}
            isPrinting={isPrinting}
            width={760}
          >
            <BarChart
              data={turnosPorCAPS}
              margin={{ top: 18, right: 10, left: -20, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} />
              <YAxis tick={{ fontSize: 11 }} domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.15)]} />
              <RechartsTooltip cursor={{ fill: "#f1f5f9" }} contentStyle={{ borderRadius: "4px", border: "none", padding: "4px" }} />
              <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} name="Turnos">
                <LabelList dataKey="count" position="top" fill="#334155" fontSize={10} fontWeight="bold" />
              </Bar>
            </BarChart>
          </PrintOptimizedContainer>
        </ChartCard>
      )}

      {/* Top 5: Turnos por Profesional (Barras Verticales) - Solo en el tablero ATENCIONES abajo de Top 5: Turnos por CAPS */}
      {activeTab === "AMBULATORIO" && (
        <ChartCard
          title="Top 5: Turnos por Profesional"
          fullWidth
          isPrinting={isPrinting}
          excelData={turnosPorProfesional.map(d => ({
            Profesional: d.name,
            'Con Turno': d.conTurno,
            'Sin Turno': d.sinTurno,
            'Total Turnos': d.count
          }))}
        >
          <PrintOptimizedContainer
            height={180}
            isPrinting={isPrinting}
            width={760}
          >
            <BarChart
              data={turnosPorProfesional}
              margin={{ top: 18, right: 15, left: -20, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis 
                dataKey="name" 
                tick={{ fontSize: 10 }} 
                interval={0}
                tickFormatter={(val) => typeof val === 'string' && val.length > 20 ? val.slice(0, 18) + '..' : val}
              />
              <YAxis tick={{ fontSize: 11 }} domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.15)]} />
              <RechartsTooltip 
                cursor={{ fill: "#f1f5f9" }} 
                contentStyle={{ borderRadius: "6px", border: "none", boxShadow: "0 2px 4px rgba(0,0,0,0.1)", fontSize: "10px", padding: "6px" }}
                formatter={(value: any, name: any) => [`${value} turnos`, name]}
                labelFormatter={(label: any) => `Profesional: ${label}`}
              />
              <Legend 
                verticalAlign="top" 
                align="right" 
                height={22} 
                iconType="circle" 
                wrapperStyle={{ fontSize: "10px", paddingBottom: "4px" }} 
              />
              <Bar
                dataKey="conTurno"
                stackId="turnos"
                fill="#10b981"
                name="Con Turno"
              />
              <Bar
                dataKey="sinTurno"
                stackId="turnos"
                fill="#f59e0b"
                radius={[4, 4, 0, 0]}
                name="Sin Turno"
              />
              <Bar
                dataKey="zero"
                stackId="turnos"
                shape={() => <g />}
                legendType="none"
                tooltipType="none"
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="count"
                  position="top"
                  fill="#334155"
                  fontSize={10}
                  fontWeight="bold"
                  formatter={(v: any) => (Number(v) > 0 ? v : '')}
                />
              </Bar>
            </BarChart>
          </PrintOptimizedContainer>
        </ChartCard>
      )}

    </div>
  );
}

function ChartCard({
  title,
  headerExtra,
  children,
  fullWidth = false,
  isPrinting = false,
  excelData,
  onDownloadExcel,
}: {
  title: string;
  headerExtra?: React.ReactNode;
  children: React.ReactNode;
  fullWidth?: boolean;
  isPrinting?: boolean;
  excelData?: any[];
  onDownloadExcel?: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={cardRef}
      className={cn(
        "bg-white border border-slate-200 rounded p-2 shadow-sm",
        fullWidth ? "col-span-1 lg:col-span-2" : "",
        isPrinting ? "h-auto overflow-visible block" : "flex flex-col",
      )}
    >
      <div className="flex justify-between items-center mb-2 shrink-0 gap-2">
        <div className="flex items-center gap-3 flex-wrap">
          <h3 className="text-[10px] font-bold uppercase text-slate-500">
            {title}
          </h3>
          {headerExtra}
        </div>
        {!isPrinting && (
          <div className="flex items-center gap-1">
            {(excelData || onDownloadExcel) && (
              <DownloadExcelButton
                data={excelData}
                onClick={onDownloadExcel}
                filename={title.replace(/\s+/g, "-").toLowerCase()}
                sheetName={title}
              />
            )}
            <DownloadPdfButton
              targetRef={cardRef}
              filename={title.replace(/\s+/g, "-").toLowerCase()}
            />
          </div>
        )}
      </div>
      <div
        className={cn(
          isPrinting
              ? "w-full overflow-visible h-auto block"
              : "flex-1 w-full bg-white relative",
        )}
      >
        {children}
      </div>
    </div>
  );
}

