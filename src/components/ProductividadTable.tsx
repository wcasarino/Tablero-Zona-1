import React, { useMemo, useState, useRef } from 'react';
import { Profesional, Filters } from '../types';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { parseISO } from 'date-fns';
import { cn } from '../lib/utils';
import DownloadPdfButton from './DownloadPdfButton';
import DownloadExcelButton from './DownloadExcelButton';

interface Props {
  data: any[];
  profesionales?: Profesional[];
  isPrinting?: boolean;
  activeTab?: string;
  setFilters?: React.Dispatch<React.SetStateAction<Filters>>;
}

const parseDniNumber = (val: unknown): number | null => {
  if (typeof val === 'number') {
    return !isNaN(val) && val > 0 ? Math.trunc(val) : null;
  }
  const raw = String(val ?? '').trim();
  if (!raw || raw === '-') return null;
  const cleaned = raw.replace(/[.\s]/g, '');
  if (/^\d+$/.test(cleaned)) {
    const num = Number(cleaned);
    return !isNaN(num) && num > 0 ? num : null;
  }
  const num = Number(raw);
  return !isNaN(num) && num > 0 ? Math.trunc(num) : null;
};

export default function ProductividadTable({
  data,
  profesionales = [],
  isPrinting = false,
  activeTab = 'AMBULATORIO',
  setFilters,
}: Props) {
  const isGuardia = activeTab === 'GUARDIA';
  const cardRef = useRef<HTMLDivElement>(null);
  const [sortProductividad, setSortProductividad] = useState<{
    field: string;
    order: 'asc' | 'desc';
  }>({ field: 'tot', order: 'desc' });

  const productividad = useMemo(() => {
    if (!data || data.length === 0) return [];

    const profMap = new Map<
      string,
      {
        profesional: string;
        dniPro: string;
        tot: number;
        anot: number;
        ate: number;
        noAte: number;
        ause: number;
        susp: number;
        totHabiles: number;
        conTurno: number;
        conTurnoAtendidos: number;
        sinTurno: number;
        canalCaps: number;
        canalBot: number;
        canalCall: number;
        capsNoAte: number;
        capsAuse: number;
        capsSusp: number;
        botNoAte: number;
        botAuse: number;
        botSusp: number;
        callNoAte: number;
        callAuse: number;
        callSusp: number;
        triageSinAsignar: number;
        triageResucitacion: number;
        triageEmergencia: number;
        triageUrgencia: number;
        triageUrgenciaMenor: number;
        triageSinUrgencia: number;
        triageObito: number;
        fechas: Set<string>;
        fechasHabiles: Set<string>;
        hasAgendaSi: boolean;
      }
    >();

    data.forEach((t) => {
      const name = String(t.profesional || 'Desconocido').trim();
      const dniNum = parseDniNumber(t.dniPro);
      const dni = dniNum !== null ? String(dniNum) : String(t.dniPro || '-').trim();
      const key = `${dni}_${name}`;

      if (!profMap.has(key)) {
        profMap.set(key, {
          profesional: name,
          dniPro: dni,
          tot: 0,
          anot: 0,
          ate: 0,
          noAte: 0,
          ause: 0,
          susp: 0,
          totHabiles: 0,
          conTurno: 0,
          conTurnoAtendidos: 0,
          sinTurno: 0,
          canalCaps: 0,
          canalBot: 0,
          canalCall: 0,
          capsNoAte: 0,
          capsAuse: 0,
          capsSusp: 0,
          botNoAte: 0,
          botAuse: 0,
          botSusp: 0,
          callNoAte: 0,
          callAuse: 0,
          callSusp: 0,
          triageSinAsignar: 0,
          triageResucitacion: 0,
          triageEmergencia: 0,
          triageUrgencia: 0,
          triageUrgenciaMenor: 0,
          triageSinUrgencia: 0,
          triageObito: 0,
          fechas: new Set<string>(),
          fechasHabiles: new Set<string>(),
          hasAgendaSi: false,
        });
      }

      const p = profMap.get(key)!;
      const atenciones = activeTab === 'GUARDIA'
        ? (Number(t.atenciones) || 1)
        : (t.atenciones !== undefined ? (Number(t.atenciones) || 0) : 1);
      p.tot += atenciones;

      if (activeTab !== 'GUARDIA') {
        const noAteVal = Number(t.noAtendido) || 0;
        const auseVal = Number(t.ausente) || 0;
        const suspVal = Number(t.suspendido) || 0;
        p.ate += atenciones;
        p.noAte += noAteVal;
        p.ause += auseVal;
        p.susp += suspVal;
        p.anot += atenciones + noAteVal + auseVal + suspVal;
      }

      const agendaNorm = String(t.agenda || '').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (agendaNorm === 'SI') {
        p.hasAgendaSi = true;
      }

      if (activeTab === 'GUARDIA') {
        const u = String(t.urgencia || '').trim().toLowerCase();
        if (u.includes('urgencia') || u.includes('emergencia')) {
          p.conTurno += atenciones;
        } else {
          p.sinTurno += atenciones;
        }

        const raw = String(t.nivel || '').trim();
        const lower = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (!raw || lower.includes('sin asignar') || lower === 'sin nivel' || lower === 'desconocido' || lower === '-') {
          p.triageSinAsignar += atenciones;
        } else if (lower.includes('resucita')) {
          p.triageResucitacion += atenciones;
        } else if (lower.includes('emergencia')) {
          p.triageEmergencia += atenciones;
        } else if (lower.includes('urgencia menor') || lower.includes('menor')) {
          p.triageUrgenciaMenor += atenciones;
        } else if (lower.includes('sin urgencia') || lower.includes('no urgente')) {
          p.triageSinUrgencia += atenciones;
        } else if (lower === 'urgencia' || lower.includes('urgencia')) {
          p.triageUrgencia += atenciones;
        } else if (lower.includes('obito')) {
          p.triageObito += atenciones;
        } else {
          p.triageSinAsignar += atenciones;
        }
      } else {
        if (t.conTurno !== undefined || t.sinTurno !== undefined) {
          p.conTurno += Number(t.conTurno) || 0;
          p.sinTurno += Number(t.sinTurno) || 0;
        } else {
          const tipo = String(t.tipo || '').toLowerCase();
          if (
            tipo.includes('con turno') ||
            (!tipo.includes('sin turno') && (tipo.includes('program') || tipo.includes('sobre')))
          ) {
            p.conTurno += atenciones;
          } else {
            p.sinTurno += atenciones;
          }
        }

        // Grupo Programados: solo sumar filas donde columna G Atenciones > 0
        if (atenciones > 0) {
          if (t.conTurno !== undefined) {
            p.conTurnoAtendidos += Number(t.conTurno) || 0;
          } else {
            const tipo = String(t.tipo || '').toLowerCase();
            if (
              tipo.includes('con turno') ||
              (!tipo.includes('sin turno') && (tipo.includes('program') || tipo.includes('sobre')))
            ) {
              p.conTurnoAtendidos += atenciones;
            }
          }

          // Canales BOT, CALL
          if (t.canalBot !== undefined && t.canalBot !== null && !isNaN(Number(t.canalBot)) && String(t.canalBot).trim() !== '') {
            p.canalBot += Number(t.canalBot) || 0;
          } else if (String(t.anotador || '').toUpperCase().includes('BOT')) {
            p.canalBot += atenciones;
          }

          if (t.canalCall !== undefined && t.canalCall !== null && !isNaN(Number(t.canalCall)) && String(t.canalCall).trim() !== '') {
            p.canalCall += Number(t.canalCall) || 0;
          } else if (String(t.anotador || '').toUpperCase().includes('CALL')) {
            p.canalCall += atenciones;
          }

          // No Atendido, Ausente y Suspendido por canal (AJ-AR)
          p.capsNoAte += Number(t.capsNoAtendido) || 0;
          p.capsAuse += Number(t.capsAusente) || 0;
          p.capsSusp += Number(t.capsSuspendido) || 0;
          p.botNoAte += Number(t.botNoAtendido) || 0;
          p.botAuse += Number(t.botAusente) || 0;
          p.botSusp += Number(t.botSuspendido) || 0;
          p.callNoAte += Number(t.callNoAtendido) || 0;
          p.callAuse += Number(t.callAusente) || 0;
          p.callSusp += Number(t.callSuspendido) || 0;
        }
      }

      if (t.fecha) {
        const dayOnly = t.fecha.split('T')[0];

        if (activeTab === 'GUARDIA' || atenciones > 0) {
          p.fechas.add(dayOnly);
          try {
            const dayNum = parseISO(dayOnly).getDay();
            if (dayNum >= 1 && dayNum <= 5) {
              p.totHabiles += atenciones;
              p.fechasHabiles.add(dayOnly);
            }
          } catch {}
        }
      }
    });

    const result = Array.from(profMap.values()).map((p) => {
      const proDb = profesionales.find((dbP) => {
        const dbNum = parseDniNumber(dbP.dniPro);
        const pNum = parseDniNumber(p.dniPro);
        if (dbNum !== null && pNum !== null) {
          return dbNum === pNum;
        }
        if (!dbP.dniPro || !p.dniPro) return false;
        return String(dbP.dniPro).trim().toLowerCase() === String(p.dniPro).trim().toLowerCase();
      });
      const resolvedName = proDb?.profesional || p.profesional;
      const dias = p.fechas.size;
      const diasHabiles = p.fechasHabiles.size;

      const fmtIntPct = (num: number, den: number) =>
        den > 0 ? Math.round((num / den) * 100) + '%' : '0%';

      // CAPS = Con Turno menos BOT y CALL (solo filas con Atenciones > 0)
      const canalCaps = Math.max(0, p.conTurnoAtendidos - p.canalBot - p.canalCall);
      const capsAnot = canalCaps + p.capsNoAte + p.capsAuse + p.capsSusp;
      const botAnot = p.canalBot + p.botNoAte + p.botAuse + p.botSusp;
      const callAnot = p.canalCall + p.callNoAte + p.callAuse + p.callSusp;

      const pctCaps = fmtIntPct(canalCaps, capsAnot);
      const pctCapsNoAte = fmtIntPct(p.capsNoAte, capsAnot);
      const pctCapsAuse = fmtIntPct(p.capsAuse, capsAnot);
      const pctCapsSusp = fmtIntPct(p.capsSusp, capsAnot);

      const pctBot = fmtIntPct(p.canalBot, botAnot);
      const pctBotNoAte = fmtIntPct(p.botNoAte, botAnot);
      const pctBotAuse = fmtIntPct(p.botAuse, botAnot);
      const pctBotSusp = fmtIntPct(p.botSusp, botAnot);

      const pctCall = fmtIntPct(p.canalCall, callAnot);
      const pctCallNoAte = fmtIntPct(p.callNoAte, callAnot);
      const pctCallAuse = fmtIntPct(p.callAuse, callAnot);
      const pctCallSusp = fmtIntPct(p.callSusp, callAnot);

      // Porcentajes de Triage respecto a TOT de cada profesional
      const pctSinAsignar = p.tot > 0 ? Math.round((p.triageSinAsignar / p.tot) * 100) + '%' : '0%';
      const pctResucitacion = p.tot > 0 ? Math.round((p.triageResucitacion / p.tot) * 100) + '%' : '0%';
      const pctEmergencia = p.tot > 0 ? Math.round((p.triageEmergencia / p.tot) * 100) + '%' : '0%';
      const pctUrgencia = p.tot > 0 ? Math.round((p.triageUrgencia / p.tot) * 100) + '%' : '0%';
      const pctUrgenciaMenor = p.tot > 0 ? Math.round((p.triageUrgenciaMenor / p.tot) * 100) + '%' : '0%';
      const pctSinUrgencia = p.tot > 0 ? Math.round((p.triageSinUrgencia / p.tot) * 100) + '%' : '0%';
      const pctObito = p.tot > 0 ? Math.round((p.triageObito / p.tot) * 100) + '%' : '0%';

      return {
        originalProfesional: resolvedName,
        profesional:
          resolvedName.length > 30 ? resolvedName.substring(0, 30) + '...' : resolvedName,
        cargaH: proDb ? proDb.cargaH : '',
        turEsp: proDb ? proDb.turEsp : '',
        agenda: p.hasAgendaSi ? 'SI' : 'NO',
        prom: dias > 0 ? (p.tot / dias).toFixed(1) : '0.0',
        prohab: isGuardia
          ? (dias > 0 ? String(Math.round(p.tot / dias)) : '0')
          : (diasHabiles > 0 ? (p.totHabiles / diasHabiles).toFixed(1) : '0.0'),
        tot: p.tot,
        anot: p.anot,
        ate: p.ate,
        noAte: p.noAte,
        ause: p.ause,
        susp: p.susp,
        capsAnot,
        canalCaps,
        botAnot,
        canalBot: p.canalBot,
        callAnot,
        canalCall: p.canalCall,
        pctCaps,
        pctCapsNoAte,
        pctCapsAuse,
        pctCapsSusp,
        pctBot,
        pctBotNoAte,
        pctBotAuse,
        pctBotSusp,
        pctCall,
        pctCallNoAte,
        pctCallAuse,
        pctCallSusp,
        capsNoAte: p.capsNoAte,
        capsAuse: p.capsAuse,
        capsSusp: p.capsSusp,
        botNoAte: p.botNoAte,
        botAuse: p.botAuse,
        botSusp: p.botSusp,
        callNoAte: p.callNoAte,
        callAuse: p.callAuse,
        callSusp: p.callSusp,
        conTurno: p.conTurno,
        conTurnoAtendidos: p.conTurnoAtendidos,
        sinTurno: p.sinTurno,
        triageSinAsignar: p.triageSinAsignar,
        triageResucitacion: p.triageResucitacion,
        triageEmergencia: p.triageEmergencia,
        triageUrgencia: p.triageUrgencia,
        triageUrgenciaMenor: p.triageUrgenciaMenor,
        triageSinUrgencia: p.triageSinUrgencia,
        triageObito: p.triageObito,
        pctSinAsignar,
        pctResucitacion,
        pctEmergencia,
        pctUrgencia,
        pctUrgenciaMenor,
        pctSinUrgencia,
        pctObito,
        dias: dias,
        diasHabiles: diasHabiles,
      };
    });

    const effectiveSortField =
      !isGuardia && sortProductividad.field === 'tot'
        ? 'ate'
        : isGuardia && sortProductividad.field === 'ate'
          ? 'tot'
          : sortProductividad.field;

    result.sort((a, b) => {
      let valA: any = (a as any)[effectiveSortField];
      let valB: any = (b as any)[effectiveSortField];

      if (effectiveSortField === 'profesional') {
        valA = a.originalProfesional;
        valB = b.originalProfesional;
      }

      const isNumericField = [
        'cargaH',
        'turEsp',
        'prom',
        'prohab',
        'tot',
        'anot',
        'ate',
        'noAte',
        'ause',
        'susp',
        'capsAnot',
        'canalCaps',
        'botAnot',
        'canalBot',
        'callAnot',
        'canalCall',
        'capsNoAte',
        'capsAuse',
        'capsSusp',
        'botNoAte',
        'botAuse',
        'botSusp',
        'callNoAte',
        'callAuse',
        'callSusp',
        'conTurno',
        'sinTurno',
        'triageSinAsignar',
        'triageResucitacion',
        'triageEmergencia',
        'triageUrgencia',
        'triageUrgenciaMenor',
        'triageSinUrgencia',
        'triageObito',
        'dias',
      ].includes(effectiveSortField);

      if (isNumericField) {
        valA = parseFloat(valA) || 0;
        valB = parseFloat(valB) || 0;
      } else {
        valA = String(valA || '').toLowerCase();
        valB = String(valB || '').toLowerCase();
      }

      if (valA < valB) return sortProductividad.order === 'asc' ? -1 : 1;
      if (valA > valB) return sortProductividad.order === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [data, profesionales, sortProductividad, activeTab, isGuardia]);

  const totals = useMemo(() => {
    let tot = 0;
    let anot = 0;
    let ate = 0;
    let noAte = 0;
    let ause = 0;
    let susp = 0;
    let canalCaps = 0;
    let canalBot = 0;
    let canalCall = 0;
    let capsNoAte = 0;
    let capsAuse = 0;
    let capsSusp = 0;
    let botNoAte = 0;
    let botAuse = 0;
    let botSusp = 0;
    let callNoAte = 0;
    let callAuse = 0;
    let callSusp = 0;
    let conTurno = 0;
    let conTurnoAtendidos = 0;
    let sinTurno = 0;
    let sumProhab = 0;
    let countProhab = 0;
    let triageSinAsignar = 0;
    let triageResucitacion = 0;
    let triageEmergencia = 0;
    let triageUrgencia = 0;
    let triageUrgenciaMenor = 0;
    let triageSinUrgencia = 0;
    let triageObito = 0;

    productividad.forEach((p) => {
      tot += p.tot;
      anot += p.anot || 0;
      ate += p.ate || 0;
      noAte += p.noAte || 0;
      ause += p.ause || 0;
      susp += p.susp || 0;
      canalCaps += p.canalCaps;
      canalBot += p.canalBot;
      canalCall += p.canalCall;
      capsNoAte += p.capsNoAte || 0;
      capsAuse += p.capsAuse || 0;
      capsSusp += p.capsSusp || 0;
      botNoAte += p.botNoAte || 0;
      botAuse += p.botAuse || 0;
      botSusp += p.botSusp || 0;
      callNoAte += p.callNoAte || 0;
      callAuse += p.callAuse || 0;
      callSusp += p.callSusp || 0;
      conTurno += p.conTurno;
      conTurnoAtendidos += p.conTurnoAtendidos || 0;
      sinTurno += p.sinTurno;
      triageSinAsignar += p.triageSinAsignar || 0;
      triageResucitacion += p.triageResucitacion || 0;
      triageEmergencia += p.triageEmergencia || 0;
      triageUrgencia += p.triageUrgencia || 0;
      triageUrgenciaMenor += p.triageUrgenciaMenor || 0;
      triageSinUrgencia += p.triageSinUrgencia || 0;
      triageObito += p.triageObito || 0;
      const numProhab = parseFloat(p.prohab);
      if (!isNaN(numProhab) && numProhab > 0) {
        sumProhab += numProhab;
        countProhab++;
      }
    });

    const avgProhab = countProhab > 0
      ? (isGuardia ? String(Math.round(sumProhab / countProhab)) : (sumProhab / countProhab).toFixed(1))
      : (isGuardia ? '0' : '0.0');
    const fmtIntPct = (num: number, den: number) =>
      den > 0 ? Math.round((num / den) * 100) + '%' : '0%';

    const capsAnot = canalCaps + capsNoAte + capsAuse + capsSusp;
    const botAnot = canalBot + botNoAte + botAuse + botSusp;
    const callAnot = canalCall + callNoAte + callAuse + callSusp;

    const pctCaps = fmtIntPct(canalCaps, capsAnot);
    const pctCapsNoAte = fmtIntPct(capsNoAte, capsAnot);
    const pctCapsAuse = fmtIntPct(capsAuse, capsAnot);
    const pctCapsSusp = fmtIntPct(capsSusp, capsAnot);

    const pctBot = fmtIntPct(canalBot, botAnot);
    const pctBotNoAte = fmtIntPct(botNoAte, botAnot);
    const pctBotAuse = fmtIntPct(botAuse, botAnot);
    const pctBotSusp = fmtIntPct(botSusp, botAnot);

    const pctCall = fmtIntPct(canalCall, callAnot);
    const pctCallNoAte = fmtIntPct(callNoAte, callAnot);
    const pctCallAuse = fmtIntPct(callAuse, callAnot);
    const pctCallSusp = fmtIntPct(callSusp, callAnot);

    const pctTotSinAsignar = tot > 0 ? Math.round((triageSinAsignar / tot) * 100) + '%' : '0%';
    const pctTotResucitacion = tot > 0 ? Math.round((triageResucitacion / tot) * 100) + '%' : '0%';
    const pctTotEmergencia = tot > 0 ? Math.round((triageEmergencia / tot) * 100) + '%' : '0%';
    const pctTotUrgencia = tot > 0 ? Math.round((triageUrgencia / tot) * 100) + '%' : '0%';
    const pctTotUrgenciaMenor = tot > 0 ? Math.round((triageUrgenciaMenor / tot) * 100) + '%' : '0%';
    const pctTotSinUrgencia = tot > 0 ? Math.round((triageSinUrgencia / tot) * 100) + '%' : '0%';
    const pctTotObito = tot > 0 ? Math.round((triageObito / tot) * 100) + '%' : '0%';

    return {
      count: productividad.length,
      tot,
      anot,
      ate,
      noAte,
      ause,
      susp,
      capsAnot,
      canalCaps,
      botAnot,
      canalBot,
      callAnot,
      canalCall,
      capsNoAte,
      capsAuse,
      capsSusp,
      botNoAte,
      botAuse,
      botSusp,
      callNoAte,
      callAuse,
      callSusp,
      pctCaps,
      pctCapsNoAte,
      pctCapsAuse,
      pctCapsSusp,
      pctBot,
      pctBotNoAte,
      pctBotAuse,
      pctBotSusp,
      pctCall,
      pctCallNoAte,
      pctCallAuse,
      pctCallSusp,
      conTurno,
      sinTurno,
      avgProhab,
      triageSinAsignar,
      triageResucitacion,
      triageEmergencia,
      triageUrgencia,
      triageUrgenciaMenor,
      triageSinUrgencia,
      triageObito,
      pctSinAsignar: pctTotSinAsignar,
      pctResucitacion: pctTotResucitacion,
      pctEmergencia: pctTotEmergencia,
      pctUrgencia: pctTotUrgencia,
      pctUrgenciaMenor: pctTotUrgenciaMenor,
      pctSinUrgencia: pctTotSinUrgencia,
      pctObito: pctTotObito,
    };
  }, [productividad, isGuardia]);

  const productividadExcelData = useMemo(() => {
    if (isGuardia) {
      return productividad.map((p) => ({
        Profesional: p.originalProfesional,
        ATEDIA: p.prohab || '0',
        Tot: p.tot || 0,
        'Sin Asi.': `${p.triageSinAsignar} (${p.pctSinAsignar})`,
        'Resu.': `${p.triageResucitacion} (${p.pctResucitacion})`,
        'Emer.': `${p.triageEmergencia} (${p.pctEmergencia})`,
        'Urg.': `${p.triageUrgencia} (${p.pctUrgencia})`,
        'Urg. M.': `${p.triageUrgenciaMenor} (${p.pctUrgenciaMenor})`,
        'Sin Urg.': `${p.triageSinUrgencia} (${p.pctSinUrgencia})`,
        Obito: `${p.triageObito} (${p.pctObito})`,
        Días: p.dias || 0,
      }));
    }
    return productividad.map((p) => ({
      Profesional: p.originalProfesional,
      CargaH: p.cargaH || '',
      TurEsp: p.turEsp || '',
      Agenda: p.agenda,
      Días: p.dias || 0,
      ATEDIA: p.prohab || '0.0',
      'Turnos Anot': p.anot || 0,
      'Turnos Ate': p.ate || 0,
      'Turnos NoAte': p.noAte || 0,
      'Turnos Ause': p.ause || 0,
      'Turnos Susp': p.susp || 0,
      'CAPS ANOT': p.capsAnot || 0,
      'CAPS ATE': `${p.canalCaps} (${p.pctCaps})`,
      'CAPS No Ate': `${p.capsNoAte || 0} (${p.pctCapsNoAte})`,
      'CAPS Ause': `${p.capsAuse || 0} (${p.pctCapsAuse})`,
      'CAPS Susp': `${p.capsSusp || 0} (${p.pctCapsSusp})`,
      'BOT ANOT': p.botAnot || 0,
      'BOT ATE': `${p.canalBot} (${p.pctBot})`,
      'BOT No Ate': `${p.botNoAte || 0} (${p.pctBotNoAte})`,
      'BOT Ause': `${p.botAuse || 0} (${p.pctBotAuse})`,
      'BOT Susp': `${p.botSusp || 0} (${p.pctBotSusp})`,
      'CALL ANOT': p.callAnot || 0,
      'CALL ATE': `${p.canalCall} (${p.pctCall})`,
      'CALL No Ate': `${p.callNoAte || 0} (${p.pctCallNoAte})`,
      'CALL Ause': `${p.callAuse || 0} (${p.pctCallAuse})`,
      'CALL Susp': `${p.callSusp || 0} (${p.pctCallSusp})`,
      'Con Turno': p.conTurno || 0,
      'Sin Turno': p.sinTurno || 0,
    }));
  }, [productividad, isGuardia]);

  const toggleSort = (field: string) => {
    const activeField =
      !isGuardia && sortProductividad.field === 'tot'
        ? 'ate'
        : isGuardia && sortProductividad.field === 'ate'
          ? 'tot'
          : sortProductividad.field;
    setSortProductividad({
      field,
      order: activeField === field && sortProductividad.order === 'asc' ? 'desc' : 'asc',
    });
  };

  const getSortIcon = (field: string) => {
    const activeField =
      !isGuardia && sortProductividad.field === 'tot'
        ? 'ate'
        : isGuardia && sortProductividad.field === 'ate'
          ? 'tot'
          : sortProductividad.field;
    if (activeField !== field) {
      return <ArrowUpDown className="w-3 h-3 ml-1 text-slate-400 group-hover:text-slate-600 inline" />;
    }
    return sortProductividad.order === 'asc' ? (
      <ArrowUp className="w-3 h-3 ml-1 text-blue-600 inline" />
    ) : (
      <ArrowDown className="w-3 h-3 ml-1 text-blue-600 inline" />
    );
  };

  const getAtediaStyle = (prohab: any, turEsp: any) => {
    if (!turEsp || String(turEsp).trim() === '') return 'text-slate-700';
    const prohabVal = parseFloat(prohab);
    const turEspVal = parseFloat(turEsp);
    if (isNaN(prohabVal) || isNaN(turEspVal)) return 'text-slate-700';
    if (prohabVal >= turEspVal) {
      return 'bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-bold';
    } else if (prohabVal >= turEspVal * 0.75) {
      return 'bg-yellow-100 text-yellow-800 px-1.5 py-0.5 rounded font-bold';
    } else {
      return 'bg-red-100 text-red-800 px-1.5 py-0.5 rounded font-bold';
    }
  };

  return (
    <div
      ref={cardRef}
      className={cn(
        'w-full bg-white border border-slate-200 rounded p-2.5 shadow-xs',
        isPrinting ? 'h-auto overflow-visible block' : 'flex flex-col'
      )}
    >
      <div className="flex justify-between items-center mb-2 shrink-0">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-bold uppercase text-slate-700 tracking-wide">
            {isGuardia ? 'Atenciones por profesional' : 'Productividad por Profesional'}
          </h3>
          <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full font-medium">
            {totals.count} profesionales
          </span>
        </div>
        {!isPrinting && (
          <div className="flex items-center gap-1.5">
            <DownloadExcelButton
              data={productividadExcelData}
              filename={isGuardia ? 'atenciones-por-profesional' : 'productividad-por-profesional'}
              sheetName={isGuardia ? 'Atenciones' : 'Productividad'}
            />
            <DownloadPdfButton
              targetRef={cardRef}
              filename={isGuardia ? 'atenciones-por-profesional' : 'productividad-por-profesional'}
            />
          </div>
        )}
      </div>

      <div
        className={cn(
          'w-full border border-slate-200 rounded-md overflow-x-auto',
          isPrinting ? 'h-auto overflow-visible' : 'max-h-[260px] overflow-y-auto custom-scrollbar'
        )}
      >
        <table className={cn('w-full text-left border-collapse', isGuardia ? 'min-w-[920px]' : 'min-w-[1860px]')}>
          <thead className="bg-slate-100 text-[10px] uppercase font-semibold text-slate-600 sticky top-0 z-10 shadow-xs">
            {isGuardia ? (
              <>
                <tr>
                  <th
                    rowSpan={2}
                    className="py-2 px-3 border-b border-slate-200 cursor-pointer hover:bg-slate-200 select-none group transition-colors align-bottom"
                    onClick={() => toggleSort('profesional')}
                  >
                    <div className="flex items-center">
                      Profesional
                      {getSortIcon('profesional')}
                    </div>
                  </th>
                  <th
                    rowSpan={2}
                    className="py-2 px-3 border-b border-slate-200 cursor-pointer hover:bg-slate-200 select-none group transition-colors text-right w-20 align-bottom"
                    onClick={() => toggleSort('prohab')}
                  >
                    <div className="flex items-center justify-end">
                      ATEDIA
                      {getSortIcon('prohab')}
                    </div>
                  </th>
                  <th
                    rowSpan={2}
                    className="py-2 px-3 border-b border-slate-200 cursor-pointer hover:bg-indigo-100 bg-indigo-50/50 select-none group transition-colors text-right w-20 font-bold text-indigo-900 align-bottom"
                    onClick={() => toggleSort('tot')}
                  >
                    <div className="flex items-center justify-end">
                      TOT
                      {getSortIcon('tot')}
                    </div>
                  </th>
                  <th
                    colSpan={7}
                    className="py-1 px-2 border-b border-indigo-200 bg-indigo-100/70 text-center text-[10px] font-bold text-indigo-900 tracking-wider"
                  >
                    Nivel de Triage
                  </th>
                  <th
                    rowSpan={2}
                    className="py-2 px-3 border-b border-slate-200 cursor-pointer hover:bg-slate-200 select-none group transition-colors text-right w-16 align-bottom"
                    onClick={() => toggleSort('dias')}
                  >
                    <div className="flex items-center justify-end">
                      Días
                      {getSortIcon('dias')}
                    </div>
                  </th>
                </tr>
                <tr>
                  <th
                    className="py-1.5 px-2 border-b border-slate-200 cursor-pointer hover:bg-slate-200 bg-slate-50 select-none group transition-colors text-right min-w-[70px] text-slate-700"
                    onClick={() => toggleSort('triageSinAsignar')}
                  >
                    <div className="flex items-center justify-end">
                      Sin Asi.
                      {getSortIcon('triageSinAsignar')}
                    </div>
                  </th>
                  <th
                    className="py-1.5 px-2 border-b border-slate-200 cursor-pointer hover:bg-rose-100 bg-rose-50/40 select-none group transition-colors text-right min-w-[70px] text-rose-900"
                    onClick={() => toggleSort('triageResucitacion')}
                  >
                    <div className="flex items-center justify-end">
                      Resu.
                      {getSortIcon('triageResucitacion')}
                    </div>
                  </th>
                  <th
                    className="py-1.5 px-2 border-b border-slate-200 cursor-pointer hover:bg-amber-100 bg-amber-50/40 select-none group transition-colors text-right min-w-[70px] text-amber-900"
                    onClick={() => toggleSort('triageEmergencia')}
                  >
                    <div className="flex items-center justify-end">
                      Emer.
                      {getSortIcon('triageEmergencia')}
                    </div>
                  </th>
                  <th
                    className="py-1.5 px-2 border-b border-slate-200 cursor-pointer hover:bg-yellow-100 bg-yellow-50/40 select-none group transition-colors text-right min-w-[70px] text-yellow-900"
                    onClick={() => toggleSort('triageUrgencia')}
                  >
                    <div className="flex items-center justify-end">
                      Urg.
                      {getSortIcon('triageUrgencia')}
                    </div>
                  </th>
                  <th
                    className="py-1.5 px-2 border-b border-slate-200 cursor-pointer hover:bg-emerald-100 bg-emerald-50/40 select-none group transition-colors text-right min-w-[75px] text-emerald-900"
                    onClick={() => toggleSort('triageUrgenciaMenor')}
                  >
                    <div className="flex items-center justify-end">
                      Urg. M.
                      {getSortIcon('triageUrgenciaMenor')}
                    </div>
                  </th>
                  <th
                    className="py-1.5 px-2 border-b border-slate-200 cursor-pointer hover:bg-blue-100 bg-blue-50/40 select-none group transition-colors text-right min-w-[75px] text-blue-900"
                    onClick={() => toggleSort('triageSinUrgencia')}
                  >
                    <div className="flex items-center justify-end">
                      Sin Urg.
                      {getSortIcon('triageSinUrgencia')}
                    </div>
                  </th>
                  <th
                    className="py-1.5 px-2 border-b border-slate-200 cursor-pointer hover:bg-slate-200 bg-slate-100/50 select-none group transition-colors text-right min-w-[70px] text-slate-800"
                    onClick={() => toggleSort('triageObito')}
                  >
                    <div className="flex items-center justify-end">
                      Obito
                      {getSortIcon('triageObito')}
                    </div>
                  </th>
                </tr>
              </>
            ) : (
              <>
                <tr>
                  <th
                    rowSpan={3}
                    className="py-2 px-3 border-b border-slate-200 cursor-pointer hover:bg-slate-200 select-none group transition-colors align-bottom"
                    onClick={() => toggleSort('profesional')}
                  >
                    <div className="flex items-center">
                      Profesional
                      {getSortIcon('profesional')}
                    </div>
                  </th>
                  <th
                    rowSpan={3}
                    className="py-2 px-3 border-b border-slate-200 cursor-pointer hover:bg-slate-200 select-none group transition-colors text-center w-16 align-bottom"
                    onClick={() => toggleSort('cargaH')}
                  >
                    <div className="flex items-center justify-center">
                      CargaH
                      {getSortIcon('cargaH')}
                    </div>
                  </th>
                  <th
                    rowSpan={3}
                    className="py-2 px-3 border-b border-slate-200 cursor-pointer hover:bg-slate-200 select-none group transition-colors text-center w-20 align-bottom"
                    onClick={() => toggleSort('turEsp')}
                  >
                    <div className="flex items-center justify-center">
                      TurEsp
                      {getSortIcon('turEsp')}
                    </div>
                  </th>
                  <th
                    rowSpan={3}
                    className="py-2 px-3 border-b border-slate-200 cursor-pointer hover:bg-slate-200 select-none group transition-colors text-center w-20 align-bottom"
                    onClick={() => toggleSort('agenda')}
                  >
                    <div className="flex items-center justify-center">
                      Agenda
                      {getSortIcon('agenda')}
                    </div>
                  </th>
                  <th
                    rowSpan={3}
                    className="py-2 px-3 border-b border-slate-200 cursor-pointer hover:bg-slate-200 select-none group transition-colors text-right w-16 align-bottom"
                    onClick={() => toggleSort('dias')}
                  >
                    <div className="flex items-center justify-end">
                      Días
                      {getSortIcon('dias')}
                    </div>
                  </th>
                  <th
                    rowSpan={3}
                    className="py-2 px-3 border-b border-slate-200 cursor-pointer hover:bg-slate-200 select-none group transition-colors text-right w-20 align-bottom"
                    onClick={() => toggleSort('prohab')}
                  >
                    <div className="flex items-center justify-end">
                      ATEDIA
                      {getSortIcon('prohab')}
                    </div>
                  </th>
                  {/* GRUPO TURNOS EN TONALIDAD MORADA */}
                  <th
                    colSpan={5}
                    className="py-1 px-2 border-b border-l border-r border-purple-300 bg-purple-200/80 text-center text-[10px] font-bold text-purple-950 tracking-wider"
                  >
                    Turnos
                  </th>
                  {/* TITULO ARRIBA QUE ABARCA LOS TRES CANALES DE PROGRAMADOS */}
                  <th
                    colSpan={15}
                    className="py-1 px-2 border-b border-l border-r border-indigo-200 bg-indigo-100/70 text-center text-[10px] font-bold text-indigo-900 tracking-wider normal-case"
                  >
                    PROGRAMADOS DE DÍAS de ATENCIÓN
                  </th>
                  <th
                    rowSpan={3}
                    className="py-2 px-3 border-b border-slate-200 cursor-pointer hover:bg-slate-200 select-none group transition-colors text-right w-24 align-bottom"
                    onClick={() => toggleSort('conTurno')}
                  >
                    <div className="flex items-center justify-end">
                      Con Turno
                      {getSortIcon('conTurno')}
                    </div>
                  </th>
                  <th
                    rowSpan={3}
                    className="py-2 px-3 border-b border-slate-200 cursor-pointer hover:bg-slate-200 select-none group transition-colors text-right w-24 align-bottom"
                    onClick={() => toggleSort('sinTurno')}
                  >
                    <div className="flex items-center justify-end">
                      Sin Turno
                      {getSortIcon('sinTurno')}
                    </div>
                  </th>
                </tr>
                <tr>
                  <th
                    rowSpan={2}
                    className="py-1.5 px-2 border-b border-l border-purple-200 cursor-pointer hover:bg-purple-200/70 bg-purple-100/60 select-none group transition-colors text-right min-w-[56px] text-purple-950 align-bottom text-[9px]"
                    onClick={() => toggleSort('anot')}
                  >
                    <div className="flex items-center justify-end">
                      Anot
                      {getSortIcon('anot')}
                    </div>
                  </th>
                  <th
                    rowSpan={2}
                    className="py-1.5 px-2.5 border-b border-l border-r border-purple-400 cursor-pointer hover:bg-purple-300 bg-purple-300/85 select-none group transition-colors text-right min-w-[62px] font-extrabold text-purple-950 align-bottom text-[10px]"
                    onClick={() => toggleSort('ate')}
                  >
                    <div className="flex items-center justify-end">
                      Ate
                      {getSortIcon('ate')}
                    </div>
                  </th>
                  <th
                    rowSpan={2}
                    className="py-1.5 px-2 border-b border-purple-200 cursor-pointer hover:bg-purple-200/60 bg-purple-100/50 select-none group transition-colors text-right min-w-[56px] text-amber-900 align-bottom text-[9px]"
                    onClick={() => toggleSort('noAte')}
                  >
                    <div className="flex items-center justify-end">
                      NoAte
                      {getSortIcon('noAte')}
                    </div>
                  </th>
                  <th
                    rowSpan={2}
                    className="py-1.5 px-2 border-b border-purple-200 cursor-pointer hover:bg-purple-200/60 bg-purple-100/50 select-none group transition-colors text-right min-w-[54px] text-rose-900 align-bottom text-[9px]"
                    onClick={() => toggleSort('ause')}
                  >
                    <div className="flex items-center justify-end">
                      Ause
                      {getSortIcon('ause')}
                    </div>
                  </th>
                  <th
                    rowSpan={2}
                    className="py-1.5 px-2 border-b border-r border-purple-300 cursor-pointer hover:bg-purple-200/60 bg-purple-100/50 select-none group transition-colors text-right min-w-[54px] text-purple-950 align-bottom text-[9px]"
                    onClick={() => toggleSort('susp')}
                  >
                    <div className="flex items-center justify-end">
                      Susp
                      {getSortIcon('susp')}
                    </div>
                  </th>
                  <th
                    colSpan={5}
                    className="py-1 px-2 border-b border-l border-emerald-200 bg-emerald-100/70 text-center text-[10px] font-bold text-emerald-900 tracking-wider"
                  >
                    CAPS
                  </th>
                  <th
                    colSpan={5}
                    className="py-1 px-2 border-b border-l border-blue-200 bg-blue-100/70 text-center text-[10px] font-bold text-blue-900 tracking-wider"
                  >
                    BOT
                  </th>
                  <th
                    colSpan={5}
                    className="py-1 px-2 border-b border-l border-r border-purple-200 bg-purple-100/70 text-center text-[10px] font-bold text-purple-900 tracking-wider"
                  >
                    CALL
                  </th>
                </tr>
                <tr className="text-[9px]">
                  {/* CAPS */}
                  <th
                    className="py-1 px-1.5 border-b border-l border-slate-200 cursor-pointer hover:bg-emerald-100 bg-emerald-50/40 select-none group transition-colors text-right min-w-[52px] text-slate-800"
                    onClick={() => toggleSort('capsAnot')}
                  >
                    <div className="flex items-center justify-end">
                      ANOT
                      {getSortIcon('capsAnot')}
                    </div>
                  </th>
                  <th
                    className="py-1 px-1.5 border-b border-slate-200 cursor-pointer hover:bg-emerald-100 bg-emerald-50/40 select-none group transition-colors text-right min-w-[74px] text-emerald-900"
                    onClick={() => toggleSort('canalCaps')}
                  >
                    <div className="flex items-center justify-end">
                      ATE
                      {getSortIcon('canalCaps')}
                    </div>
                  </th>
                  <th
                    className="py-1 px-1.5 border-b border-slate-200 cursor-pointer hover:bg-emerald-100 bg-emerald-50/40 select-none group transition-colors text-right min-w-[72px] text-amber-900"
                    onClick={() => toggleSort('capsNoAte')}
                  >
                    <div className="flex items-center justify-end">
                      No Ate
                      {getSortIcon('capsNoAte')}
                    </div>
                  </th>
                  <th
                    className="py-1 px-1.5 border-b border-slate-200 cursor-pointer hover:bg-emerald-100 bg-emerald-50/40 select-none group transition-colors text-right min-w-[68px] text-rose-900"
                    onClick={() => toggleSort('capsAuse')}
                  >
                    <div className="flex items-center justify-end">
                      Ause
                      {getSortIcon('capsAuse')}
                    </div>
                  </th>
                  <th
                    className="py-1 px-1.5 border-b border-slate-200 cursor-pointer hover:bg-emerald-100 bg-emerald-50/40 select-none group transition-colors text-right min-w-[68px] text-slate-700"
                    onClick={() => toggleSort('capsSusp')}
                  >
                    <div className="flex items-center justify-end">
                      Susp
                      {getSortIcon('capsSusp')}
                    </div>
                  </th>
                  {/* BOT */}
                  <th
                    className="py-1 px-1.5 border-b border-l border-slate-200 cursor-pointer hover:bg-blue-100 bg-blue-50/40 select-none group transition-colors text-right min-w-[52px] text-slate-800"
                    onClick={() => toggleSort('botAnot')}
                  >
                    <div className="flex items-center justify-end">
                      ANOT
                      {getSortIcon('botAnot')}
                    </div>
                  </th>
                  <th
                    className="py-1 px-1.5 border-b border-slate-200 cursor-pointer hover:bg-blue-100 bg-blue-50/40 select-none group transition-colors text-right min-w-[74px] text-blue-900"
                    onClick={() => toggleSort('canalBot')}
                  >
                    <div className="flex items-center justify-end">
                      ATE
                      {getSortIcon('canalBot')}
                    </div>
                  </th>
                  <th
                    className="py-1 px-1.5 border-b border-slate-200 cursor-pointer hover:bg-blue-100 bg-blue-50/40 select-none group transition-colors text-right min-w-[72px] text-amber-900"
                    onClick={() => toggleSort('botNoAte')}
                  >
                    <div className="flex items-center justify-end">
                      No Ate
                      {getSortIcon('botNoAte')}
                    </div>
                  </th>
                  <th
                    className="py-1 px-1.5 border-b border-slate-200 cursor-pointer hover:bg-blue-100 bg-blue-50/40 select-none group transition-colors text-right min-w-[68px] text-rose-900"
                    onClick={() => toggleSort('botAuse')}
                  >
                    <div className="flex items-center justify-end">
                      Ause
                      {getSortIcon('botAuse')}
                    </div>
                  </th>
                  <th
                    className="py-1 px-1.5 border-b border-slate-200 cursor-pointer hover:bg-blue-100 bg-blue-50/40 select-none group transition-colors text-right min-w-[68px] text-slate-700"
                    onClick={() => toggleSort('botSusp')}
                  >
                    <div className="flex items-center justify-end">
                      Susp
                      {getSortIcon('botSusp')}
                    </div>
                  </th>
                  {/* CALL */}
                  <th
                    className="py-1 px-1.5 border-b border-l border-slate-200 cursor-pointer hover:bg-purple-100 bg-purple-50/40 select-none group transition-colors text-right min-w-[52px] text-slate-800"
                    onClick={() => toggleSort('callAnot')}
                  >
                    <div className="flex items-center justify-end">
                      ANOT
                      {getSortIcon('callAnot')}
                    </div>
                  </th>
                  <th
                    className="py-1 px-1.5 border-b border-slate-200 cursor-pointer hover:bg-purple-100 bg-purple-50/40 select-none group transition-colors text-right min-w-[74px] text-purple-900"
                    onClick={() => toggleSort('canalCall')}
                  >
                    <div className="flex items-center justify-end">
                      ATE
                      {getSortIcon('canalCall')}
                    </div>
                  </th>
                  <th
                    className="py-1 px-1.5 border-b border-slate-200 cursor-pointer hover:bg-purple-100 bg-purple-50/40 select-none group transition-colors text-right min-w-[72px] text-amber-900"
                    onClick={() => toggleSort('callNoAte')}
                  >
                    <div className="flex items-center justify-end">
                      No Ate
                      {getSortIcon('callNoAte')}
                    </div>
                  </th>
                  <th
                    className="py-1 px-1.5 border-b border-slate-200 cursor-pointer hover:bg-purple-100 bg-purple-50/40 select-none group transition-colors text-right min-w-[68px] text-rose-900"
                    onClick={() => toggleSort('callAuse')}
                  >
                    <div className="flex items-center justify-end">
                      Ause
                      {getSortIcon('callAuse')}
                    </div>
                  </th>
                  <th
                    className="py-1 px-1.5 border-b border-r border-slate-200 cursor-pointer hover:bg-purple-100 bg-purple-50/40 select-none group transition-colors text-right min-w-[68px] text-slate-700"
                    onClick={() => toggleSort('callSusp')}
                  >
                    <div className="flex items-center justify-end">
                      Susp
                      {getSortIcon('callSusp')}
                    </div>
                  </th>
                </tr>
              </>
            )}
          </thead>
          <tbody className="text-xs divide-y divide-slate-100 bg-white">
            {productividad.map((p, idx) => (
              <tr key={idx} className="hover:bg-slate-50 transition-colors">
                <td
                  className={cn(
                    'py-1.5 px-3 font-medium text-slate-800 whitespace-nowrap',
                    setFilters && 'cursor-pointer select-none hover:text-indigo-600 hover:font-bold'
                  )}
                  onDoubleClick={() => {
                    if (setFilters) {
                      setFilters((prev) => ({ ...prev, profesional: [p.originalProfesional] }));
                    }
                  }}
                  title={
                    setFilters
                      ? `Doble click para filtrar solo ${p.originalProfesional}`
                      : p.originalProfesional
                  }
                >
                  {p.profesional}
                </td>
                {!isGuardia && (
                  <>
                    <td className="py-1.5 px-3 text-slate-600 text-center font-mono">
                      {p.cargaH || '-'}
                    </td>
                    <td className="py-1.5 px-3 text-slate-600 text-center font-mono truncate max-w-[120px]">
                      {p.turEsp || '-'}
                    </td>
                    <td className="py-1.5 px-3 text-center font-mono">
                      <span className={cn(
                        "px-1.5 py-0.5 rounded text-[10px] font-bold inline-block min-w-[28px]",
                        p.agenda === 'SI' 
                          ? "bg-emerald-100 text-emerald-800" 
                          : "bg-slate-100 text-slate-500"
                      )}>
                        {p.agenda}
                      </span>
                    </td>
                    <td className="py-1.5 px-3 text-slate-500 text-right font-mono">
                      {p.dias}
                    </td>
                  </>
                )}
                <td className="py-1.5 px-3 text-right font-mono">
                  <span className={getAtediaStyle(p.prohab, p.turEsp)}>{p.prohab}</span>
                </td>
                {isGuardia ? (
                  <>
                    {/* TOT LUEGO DE ATEDIA EN GUARDIA */}
                    <td className="py-1.5 px-3 text-indigo-700 font-bold text-right font-mono bg-indigo-50/20">
                      {p.tot}
                    </td>
                    {/* 7 Columnas de Triage luego de TOT */}
                    <td className="py-1.5 px-2 text-slate-700 font-medium text-right font-mono bg-slate-50/30 whitespace-nowrap">
                      <span>{p.triageSinAsignar}</span>
                      <span className="text-[10px] text-slate-500 font-semibold ml-1">({p.pctSinAsignar})</span>
                    </td>
                    <td className="py-1.5 px-2 text-rose-800 font-medium text-right font-mono bg-rose-50/20 whitespace-nowrap">
                      <span className="font-bold">{p.triageResucitacion}</span>
                      <span className="text-[10px] text-rose-600 font-semibold ml-1">({p.pctResucitacion})</span>
                    </td>
                    <td className="py-1.5 px-2 text-amber-800 font-medium text-right font-mono bg-amber-50/20 whitespace-nowrap">
                      <span className="font-bold">{p.triageEmergencia}</span>
                      <span className="text-[10px] text-amber-600 font-semibold ml-1">({p.pctEmergencia})</span>
                    </td>
                    <td className="py-1.5 px-2 text-yellow-800 font-medium text-right font-mono bg-yellow-50/20 whitespace-nowrap">
                      <span className="font-bold">{p.triageUrgencia}</span>
                      <span className="text-[10px] text-yellow-600 font-semibold ml-1">({p.pctUrgencia})</span>
                    </td>
                    <td className="py-1.5 px-2 text-emerald-800 font-medium text-right font-mono bg-emerald-50/20 whitespace-nowrap">
                      <span className="font-bold">{p.triageUrgenciaMenor}</span>
                      <span className="text-[10px] text-emerald-600 font-semibold ml-1">({p.pctUrgenciaMenor})</span>
                    </td>
                    <td className="py-1.5 px-2 text-blue-800 font-medium text-right font-mono bg-blue-50/20 whitespace-nowrap">
                      <span className="font-bold">{p.triageSinUrgencia}</span>
                      <span className="text-[10px] text-blue-600 font-semibold ml-1">({p.pctSinUrgencia})</span>
                    </td>
                    <td className="py-1.5 px-2 text-slate-800 font-medium text-right font-mono bg-slate-50/50 whitespace-nowrap">
                      <span className="font-bold">{p.triageObito}</span>
                      <span className="text-[10px] text-slate-600 font-semibold ml-1">({p.pctObito})</span>
                    </td>
                    <td className="py-1.5 px-3 text-slate-500 text-right font-mono">
                      {p.dias}
                    </td>
                  </>
                ) : (
                  <>
                    {/* Turnos: Anot, Ate (resaltada), NoAte, Ause, Susp */}
                    <td className="py-1.5 px-2 border-l border-purple-200 text-purple-900 font-semibold text-right font-mono bg-purple-50/40 whitespace-nowrap">
                      {p.anot}
                    </td>
                    <td className="py-1.5 px-2.5 border-l border-r border-purple-300 text-purple-950 font-extrabold text-right font-mono bg-purple-200/70 whitespace-nowrap">
                      {p.ate}
                    </td>
                    <td className="py-1.5 px-2 text-amber-800 font-medium text-right font-mono bg-purple-50/35 whitespace-nowrap">
                      {p.noAte}
                    </td>
                    <td className="py-1.5 px-2 text-rose-800 font-medium text-right font-mono bg-purple-50/35 whitespace-nowrap">
                      {p.ause}
                    </td>
                    <td className="py-1.5 px-2 border-r border-purple-200 text-slate-700 font-medium text-right font-mono bg-purple-50/35 whitespace-nowrap">
                      {p.susp}
                    </td>
                    {/* CAPS */}
                    <td className="py-1.5 px-1.5 border-l border-slate-200 text-slate-900 font-bold text-right font-mono bg-emerald-50/20 whitespace-nowrap">
                      {p.capsAnot}
                    </td>
                    <td className="py-1.5 px-1.5 text-emerald-800 font-medium text-right font-mono bg-emerald-50/20 whitespace-nowrap">
                      <span className="font-bold">{p.canalCaps}</span>
                      <span className="text-[10px] text-emerald-600 font-semibold ml-1">({p.pctCaps})</span>
                    </td>
                    <td className="py-1.5 px-1.5 text-amber-800 font-medium text-right font-mono bg-emerald-50/20 whitespace-nowrap">
                      <span className="font-bold">{p.capsNoAte}</span>
                      <span className="text-[10px] text-amber-700 font-semibold ml-1">({p.pctCapsNoAte})</span>
                    </td>
                    <td className="py-1.5 px-1.5 text-rose-800 font-medium text-right font-mono bg-emerald-50/20 whitespace-nowrap">
                      <span className="font-bold">{p.capsAuse}</span>
                      <span className="text-[10px] text-rose-700 font-semibold ml-1">({p.pctCapsAuse})</span>
                    </td>
                    <td className="py-1.5 px-1.5 text-slate-600 font-medium text-right font-mono bg-emerald-50/20 whitespace-nowrap">
                      <span className="font-bold">{p.capsSusp}</span>
                      <span className="text-[10px] text-slate-500 font-semibold ml-1">({p.pctCapsSusp})</span>
                    </td>
                    {/* BOT */}
                    <td className="py-1.5 px-1.5 border-l border-slate-200 text-slate-900 font-bold text-right font-mono bg-blue-50/20 whitespace-nowrap">
                      {p.botAnot}
                    </td>
                    <td className="py-1.5 px-1.5 text-blue-800 font-medium text-right font-mono bg-blue-50/20 whitespace-nowrap">
                      <span className="font-bold">{p.canalBot}</span>
                      <span className="text-[10px] text-blue-600 font-semibold ml-1">({p.pctBot})</span>
                    </td>
                    <td className="py-1.5 px-1.5 text-amber-800 font-medium text-right font-mono bg-blue-50/20 whitespace-nowrap">
                      <span className="font-bold">{p.botNoAte}</span>
                      <span className="text-[10px] text-amber-700 font-semibold ml-1">({p.pctBotNoAte})</span>
                    </td>
                    <td className="py-1.5 px-1.5 text-rose-800 font-medium text-right font-mono bg-blue-50/20 whitespace-nowrap">
                      <span className="font-bold">{p.botAuse}</span>
                      <span className="text-[10px] text-rose-700 font-semibold ml-1">({p.pctBotAuse})</span>
                    </td>
                    <td className="py-1.5 px-1.5 text-slate-600 font-medium text-right font-mono bg-blue-50/20 whitespace-nowrap">
                      <span className="font-bold">{p.botSusp}</span>
                      <span className="text-[10px] text-slate-500 font-semibold ml-1">({p.pctBotSusp})</span>
                    </td>
                    {/* CALL */}
                    <td className="py-1.5 px-1.5 border-l border-slate-200 text-slate-900 font-bold text-right font-mono bg-purple-50/20 whitespace-nowrap">
                      {p.callAnot}
                    </td>
                    <td className="py-1.5 px-1.5 text-purple-800 font-medium text-right font-mono bg-purple-50/20 whitespace-nowrap">
                      <span className="font-bold">{p.canalCall}</span>
                      <span className="text-[10px] text-purple-600 font-semibold ml-1">({p.pctCall})</span>
                    </td>
                    <td className="py-1.5 px-1.5 text-amber-800 font-medium text-right font-mono bg-purple-50/20 whitespace-nowrap">
                      <span className="font-bold">{p.callNoAte}</span>
                      <span className="text-[10px] text-amber-700 font-semibold ml-1">({p.pctCallNoAte})</span>
                    </td>
                    <td className="py-1.5 px-1.5 text-rose-800 font-medium text-right font-mono bg-purple-50/20 whitespace-nowrap">
                      <span className="font-bold">{p.callAuse}</span>
                      <span className="text-[10px] text-rose-700 font-semibold ml-1">({p.pctCallAuse})</span>
                    </td>
                    <td className="py-1.5 px-1.5 border-r border-slate-200 text-slate-600 font-medium text-right font-mono bg-purple-50/20 whitespace-nowrap">
                      <span className="font-bold">{p.callSusp}</span>
                      <span className="text-[10px] text-slate-500 font-semibold ml-1">({p.pctCallSusp})</span>
                    </td>
                    <td className="py-1.5 px-3 text-teal-700 font-medium text-right font-mono">
                      {p.conTurno}
                    </td>
                    <td className="py-1.5 px-3 text-amber-700 font-medium text-right font-mono">
                      {p.sinTurno}
                    </td>
                  </>
                )}
              </tr>
            ))}
            {productividad.length === 0 && (
              <tr>
                <td colSpan={isGuardia ? 11 : 28} className="py-6 text-center text-slate-400">
                  No hay datos para mostrar
                </td>
              </tr>
            )}
          </tbody>
          {productividad.length > 0 && (
            <tfoot className="bg-slate-100/90 text-xs font-semibold text-slate-700 border-t-2 border-slate-300 sticky bottom-0">
              <tr>
                <td className="py-2 px-3 font-bold">TOTAL ({totals.count} Pro)</td>
                {!isGuardia && (
                  <>
                    <td className="py-2 px-3 text-center">-</td>
                    <td className="py-2 px-3 text-center">-</td>
                    <td className="py-2 px-3 text-center">-</td>
                    <td className="py-2 px-3 text-right font-mono text-slate-600">-</td>
                  </>
                )}
                <td className="py-2 px-3 text-right font-mono text-slate-600 font-bold" title="Promedio ATEDIA">
                  {totals.avgProhab}
                </td>
                {isGuardia ? (
                  <>
                    <td className="py-2 px-3 text-right font-mono text-indigo-700 font-bold bg-indigo-100/40">
                      {totals.tot}
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-slate-700 font-bold bg-slate-100/40 whitespace-nowrap">
                      <span>{totals.triageSinAsignar}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctSinAsignar})</span>
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-rose-800 font-bold bg-rose-100/40 whitespace-nowrap">
                      <span>{totals.triageResucitacion}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctResucitacion})</span>
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-amber-800 font-bold bg-amber-100/40 whitespace-nowrap">
                      <span>{totals.triageEmergencia}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctEmergencia})</span>
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-yellow-800 font-bold bg-yellow-100/40 whitespace-nowrap">
                      <span>{totals.triageUrgencia}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctUrgencia})</span>
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-emerald-800 font-bold bg-emerald-100/40 whitespace-nowrap">
                      <span>{totals.triageUrgenciaMenor}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctUrgenciaMenor})</span>
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-blue-800 font-bold bg-blue-100/40 whitespace-nowrap">
                      <span>{totals.triageSinUrgencia}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctSinUrgencia})</span>
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-slate-800 font-bold bg-slate-100/60 whitespace-nowrap">
                      <span>{totals.triageObito}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctObito})</span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-600">-</td>
                  </>
                ) : (
                  <>
                    {/* Turnos totals */}
                    <td className="py-2 px-2 border-l border-purple-200 text-right font-mono text-purple-950 font-bold bg-purple-100/50 whitespace-nowrap">
                      {totals.anot}
                    </td>
                    <td className="py-2 px-2.5 border-l border-r border-purple-400 text-right font-mono text-purple-950 font-extrabold bg-purple-300/70 whitespace-nowrap">
                      {totals.ate}
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-amber-900 font-bold bg-purple-100/40 whitespace-nowrap">
                      {totals.noAte}
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-rose-900 font-bold bg-purple-100/40 whitespace-nowrap">
                      {totals.ause}
                    </td>
                    <td className="py-2 px-2 border-r border-purple-200 text-right font-mono text-slate-800 font-bold bg-purple-100/40 whitespace-nowrap">
                      {totals.susp}
                    </td>
                    {/* CAPS totals */}
                    <td className="py-2 px-1.5 border-l border-slate-200 text-right font-mono text-slate-900 font-extrabold bg-emerald-100/40 whitespace-nowrap">
                      {totals.capsAnot}
                    </td>
                    <td className="py-2 px-1.5 text-right font-mono text-emerald-800 font-bold bg-emerald-100/40 whitespace-nowrap">
                      <span>{totals.canalCaps}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctCaps})</span>
                    </td>
                    <td className="py-2 px-1.5 text-right font-mono text-amber-800 font-bold bg-emerald-100/40 whitespace-nowrap">
                      <span>{totals.capsNoAte}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctCapsNoAte})</span>
                    </td>
                    <td className="py-2 px-1.5 text-right font-mono text-rose-800 font-bold bg-emerald-100/40 whitespace-nowrap">
                      <span>{totals.capsAuse}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctCapsAuse})</span>
                    </td>
                    <td className="py-2 px-1.5 text-right font-mono text-slate-700 font-bold bg-emerald-100/40 whitespace-nowrap">
                      <span>{totals.capsSusp}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctCapsSusp})</span>
                    </td>
                    {/* BOT totals */}
                    <td className="py-2 px-1.5 border-l border-slate-200 text-right font-mono text-slate-900 font-extrabold bg-blue-100/40 whitespace-nowrap">
                      {totals.botAnot}
                    </td>
                    <td className="py-2 px-1.5 text-right font-mono text-blue-800 font-bold bg-blue-100/40 whitespace-nowrap">
                      <span>{totals.canalBot}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctBot})</span>
                    </td>
                    <td className="py-2 px-1.5 text-right font-mono text-amber-800 font-bold bg-blue-100/40 whitespace-nowrap">
                      <span>{totals.botNoAte}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctBotNoAte})</span>
                    </td>
                    <td className="py-2 px-1.5 text-right font-mono text-rose-800 font-bold bg-blue-100/40 whitespace-nowrap">
                      <span>{totals.botAuse}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctBotAuse})</span>
                    </td>
                    <td className="py-2 px-1.5 text-right font-mono text-slate-700 font-bold bg-blue-100/40 whitespace-nowrap">
                      <span>{totals.botSusp}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctBotSusp})</span>
                    </td>
                    {/* CALL totals */}
                    <td className="py-2 px-1.5 border-l border-slate-200 text-right font-mono text-slate-900 font-extrabold bg-purple-100/40 whitespace-nowrap">
                      {totals.callAnot}
                    </td>
                    <td className="py-2 px-1.5 text-right font-mono text-purple-800 font-bold bg-purple-100/40 whitespace-nowrap">
                      <span>{totals.canalCall}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctCall})</span>
                    </td>
                    <td className="py-2 px-1.5 text-right font-mono text-amber-800 font-bold bg-purple-100/40 whitespace-nowrap">
                      <span>{totals.callNoAte}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctCallNoAte})</span>
                    </td>
                    <td className="py-2 px-1.5 text-right font-mono text-rose-800 font-bold bg-purple-100/40 whitespace-nowrap">
                      <span>{totals.callAuse}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctCallAuse})</span>
                    </td>
                    <td className="py-2 px-1.5 border-r border-slate-200 text-right font-mono text-slate-700 font-bold bg-purple-100/40 whitespace-nowrap">
                      <span>{totals.callSusp}</span>
                      <span className="text-[10px] font-semibold ml-1">({totals.pctCallSusp})</span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-teal-800 font-bold">
                      {totals.conTurno}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-amber-800 font-bold">
                      {totals.sinTurno}
                    </td>
                  </>
                )}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
