import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Lock, Save } from 'lucide-react';
import api from '@/services/api';
import { errorText } from '@/services/departmentApi';
import { calculateMarks } from '@/utils/calculateCIE';
import type { MarkingScheme, StudentMarksEntry } from '@/types/assessment';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';

interface SubjectOption {
  assignmentId: string;
  id: string;
  name: string;
  code: string;
  semesterName: string;
  divisionId: string;
  divisionName: string;
}

interface ComponentOption {
  id: string;
  code: string;
  name: string;
  maxMarks: number;
  weightage?: number;
}

interface AssessmentItem {
  id: string;
  assessmentComponentId: string;
  subjectId: string;
  divisionId: string;
  name: string;
  maxMarks: number;
  status: string;
}

interface StudentRow {
  id: string;
  name: string;
  enrollmentNo: string;
  rollNo: string | null;
}

interface MarkEntry {
  studentId: string;
  marksObtained: number | null;
}

type ProformaSlot = 'ut1' | 'ut1Imp' | 'ut2' | 'ut2Imp' | 'cie' | 'final';

const SLOT_LABELS: Record<ProformaSlot, string> = {
  ut1: 'UT-1',
  ut1Imp: 'UT-1 Improve',
  ut2: 'UT-2',
  ut2Imp: 'UT-2 Improve',
  cie: 'CIE Param',
  final: 'Final Eval',
};

const SLOT_PATTERNS: Record<ProformaSlot, RegExp> = {
  ut1Imp: /(ut[-_\s]?1.*imp|int[-_\s]?1.*imp|imp.*1)/i,
  ut1: /^(ut[-_\s]?1|int[-_\s]?1)$/i,
  ut2Imp: /(ut[-_\s]?2.*imp|int[-_\s]?2.*imp|imp.*2)/i,
  ut2: /^(ut[-_\s]?2|int[-_\s]?2)$/i,
  cie: /(cie|prac|p-a|internal|term)/i,
  final: /(final|end|ese)/i,
};

function autoMapSlots(
  assessments: AssessmentItem[],
  componentsById: Record<string, ComponentOption>
): Record<ProformaSlot, string> {
  const result: Record<ProformaSlot, string> = {
    ut1: '',
    ut1Imp: '',
    ut2: '',
    ut2Imp: '',
    cie: '',
    final: '',
  };
  const used = new Set<string>();
  const order: ProformaSlot[] = ['ut1Imp', 'ut2Imp', 'ut1', 'ut2', 'cie', 'final'];

  for (const slot of order) {
    const match = assessments.find(a => {
      if (used.has(a.id)) return false;
      const comp = componentsById[a.assessmentComponentId];
      const text = `${comp?.code ?? ''} ${comp?.name ?? ''} ${a.name}`.trim();
      return SLOT_PATTERNS[slot].test(text);
    });
    if (match) {
      result[slot] = match.id;
      used.add(match.id);
    }
  }

  return result;
}

export default function ProformaSheet({ mode }: { mode: 'UT' | 'CIE' }) {
  const { showToast } = useToast();

  const [classes, setClasses] = useState<SubjectOption[]>([]);
  const [selectedKey, setSelectedKey] = useState('');
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [components, setComponents] = useState<ComponentOption[]>([]);
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [slotMap, setSlotMap] = useState<Record<ProformaSlot, string>>({
    ut1: '',
    ut1Imp: '',
    ut2: '',
    ut2Imp: '',
    cie: '',
    final: '',
  });
  const [marksByAssessment, setMarksByAssessment] = useState<Record<string, Record<string, string>>>({});
  const [dirtyAssessments, setDirtyAssessments] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const inputRefs = useRef<(HTMLInputElement | null)[][]>([]);

  useEffect(() => {
    api.get<SubjectOption[]>('/teacher/subjects')
      .then(r => {
        setClasses(r.data);
        if (r.data.length > 0) {
          setSelectedKey(`${r.data[0].id}::${r.data[0].divisionId}`);
        }
      })
      .catch(e => showToast(errorText(e), 'error'));
  }, []);

  const selectedClass = useMemo(
    () => classes.find(c => `${c.id}::${c.divisionId}` === selectedKey),
    [classes, selectedKey]
  );

  useEffect(() => {
    if (!selectedClass) return;
    let stale = false;
    setLoading(true);
    setDirtyAssessments(new Set());

    Promise.all([
      api.get<StudentRow[]>(`/teacher/students?divisionId=${selectedClass.divisionId}`).then(r => r.data),
      api.get<ComponentOption[]>(`/teacher/assessment-components?subjectId=${selectedClass.id}`).then(r => r.data),
      api.get<AssessmentItem[]>('/teacher/assessments').then(r => r.data),
    ])
      .then(async ([studentList, compList, allAssessments]) => {
        if (stale) return;
        const matching = allAssessments.filter(
          a => a.subjectId === selectedClass.id && a.divisionId === selectedClass.divisionId
        );
        const compMap = Object.fromEntries(compList.map(c => [c.id, c]));

        const marksEntries = await Promise.all(
          matching.map(async a => {
            const res = await api
              .get<MarkEntry[]>(`/teacher/assessments/${a.id}/marks`)
              .then(r => r.data)
              .catch(() => [] as MarkEntry[]);
            return [
              a.id,
              Object.fromEntries(res.map(m => [m.studentId, m.marksObtained?.toString() ?? ''])),
            ] as const;
          })
        );

        if (stale) return;
        setStudents(studentList);
        setComponents(compList);
        setAssessments(matching);
        setMarksByAssessment(Object.fromEntries(marksEntries));
        setSlotMap(autoMapSlots(matching, compMap));
      })
      .catch(e => showToast(errorText(e), 'error'))
      .finally(() => {
        if (!stale) setLoading(false);
      });

    return () => {
      stale = true;
    };
  }, [selectedClass?.id, selectedClass?.divisionId]);

  const assessmentsById = useMemo(
    () => Object.fromEntries(assessments.map(a => [a.id, a])),
    [assessments]
  );

  const componentsById = useMemo(
    () => Object.fromEntries(components.map(c => [c.id, c])),
    [components]
  );

  const scheme: MarkingScheme = useMemo(() => {
    const utAssessment = assessmentsById[slotMap.ut1] ?? assessmentsById[slotMap.ut2];
    const cieAssessment = assessmentsById[slotMap.cie];
    const finalAssessment = assessmentsById[slotMap.final];

    const utComp = utAssessment ? componentsById[utAssessment.assessmentComponentId] : undefined;
    const cieComp = cieAssessment ? componentsById[cieAssessment.assessmentComponentId] : undefined;

    return {
      utMaxMarks: utAssessment?.maxMarks ?? 20,
      utWeightagePercent: utComp?.weightage ?? 60,
      cieMaxMarks: cieAssessment?.maxMarks ?? 30,
      cieWeightagePercent: cieComp?.weightage ?? 40,
      finalMaxMarks: finalAssessment?.maxMarks ?? 50,
      isCieEnabled: true,
    };
  }, [assessmentsById, componentsById, slotMap]);

  const computedRows: StudentMarksEntry[] = useMemo(() => {
    const readNum = (slot: ProformaSlot, studentId: string) => {
      const aId = slotMap[slot];
      if (!aId) return 0;
      const val = Number(marksByAssessment[aId]?.[studentId] ?? '');
      return Number.isNaN(val) ? 0 : val;
    };

    return students.map(s => {
      const base: StudentMarksEntry = {
        studentId: s.id,
        rollNo: s.rollNo ?? '—',
        studentName: s.name,
        examSeatNo: s.enrollmentNo,
        ut1: readNum('ut1', s.id),
        ut1Improvement: readNum('ut1Imp', s.id),
        finalUt1: 0,
        ut2: readNum('ut2', s.id),
        ut2Improvement: readNum('ut2Imp', s.id),
        finalUt2: 0,
        maxUt: 0,
        convertedTo30: 0,
        cieParameters: readNum('cie', s.id),
        totalCie: 0,
        finalEvaluation: readNum('final', s.id),
        totalFinal: 0,
      };
      return calculateMarks(base, scheme);
    });
  }, [students, slotMap, marksByAssessment, scheme]);

  const isSlotEditable = (slot: ProformaSlot) => {
    const a = assessmentsById[slotMap[slot]];
    return !!a && (a.status === 'DRAFT' || a.status === 'RETURNED');
  };

  const getCellRaw = (slot: ProformaSlot, studentId: string) => {
    const aId = slotMap[slot];
    return aId ? (marksByAssessment[aId]?.[studentId] ?? '') : '';
  };

  const setCellRaw = (slot: ProformaSlot, studentId: string, value: string) => {
    const aId = slotMap[slot];
    if (!aId) return;
    setMarksByAssessment(prev => ({
      ...prev,
      [aId]: {
        ...(prev[aId] ?? {}),
        [studentId]: value,
      },
    }));
    setDirtyAssessments(prev => new Set(prev).add(aId));
  };

  const handleKeyDown = (
    e: KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
    colIndex: number,
    maxCols: number
  ) => {
    let nextRow = rowIndex;
    let nextCol = colIndex;

    if (e.key === 'ArrowDown' || e.key === 'Enter') {
      nextRow = rowIndex + 1;
      e.preventDefault();
    } else if (e.key === 'ArrowUp') {
      nextRow = rowIndex - 1;
      e.preventDefault();
    } else if (e.key === 'ArrowRight') {
      nextCol = colIndex + 1;
      e.preventDefault();
    } else if (e.key === 'ArrowLeft') {
      nextCol = colIndex - 1;
      e.preventDefault();
    }

    if (nextRow >= 0 && nextRow < students.length && nextCol >= 0 && nextCol < maxCols) {
      inputRefs.current[nextRow]?.[nextCol]?.focus();
    }
  };

  const saveAllDraft = async () => {
    const targets = Array.from(dirtyAssessments).filter(id => {
      const a = assessmentsById[id];
      return a && (a.status === 'DRAFT' || a.status === 'RETURNED');
    });

    if (targets.length === 0) {
      return showToast('No unsaved draft changes', 'error');
    }

    for (const aId of targets) {
      const assessment = assessmentsById[aId];
      const studentMap = marksByAssessment[aId] ?? {};
      for (const s of students) {
        const raw = (studentMap[s.id] ?? '').trim();
        if (raw === '') continue;
        const num = Number(raw);
        if (Number.isNaN(num) || num < 0 || num > assessment.maxMarks) {
          return showToast(
            `Invalid mark for ${s.name} in "${assessment.name}" (0 – ${assessment.maxMarks})`,
            'error'
          );
        }
      }
    }

    setSaving(true);
    try {
      await Promise.all(
        targets.map(aId => {
          const studentMap = marksByAssessment[aId] ?? {};
          const filled = students
            .filter(s => (studentMap[s.id] ?? '').trim() !== '')
            .map(s => ({
              studentId: s.id,
              marksObtained: Number(studentMap[s.id].trim()),
            }));
          if (!filled.length) return Promise.resolve();
          return api.put(`/teacher/assessments/${aId}/marks`, { marks: filled });
        })
      );
      setDirtyAssessments(new Set());
      showToast(`Saved draft marks for ${targets.length} assessment(s)`, 'success');
    } catch (e) {
      showToast(errorText(e), 'error');
    } finally {
      setSaving(false);
    }
  };

  const excelInputClass =
    'w-full h-9 px-2 text-center font-mono text-sm tabular-nums bg-transparent outline-none border-2 border-transparent focus:border-blue-600 focus:bg-blue-50/40 disabled:bg-slate-100 disabled:text-slate-400';

  const renderHeaderSelect = (slot: ProformaSlot, label: string, fallbackMax: number) => {
    const picked = assessmentsById[slotMap[slot]];
    return (
      <div className="space-y-1">
        <div className="flex items-center justify-center gap-1">
          <span>{label}</span>
          {picked && !isSlotEditable(slot) && <Lock className="h-3 w-3 text-slate-400" />}
        </div>
        <select
          value={slotMap[slot]}
          onChange={e => setSlotMap(prev => ({ ...prev, [slot]: e.target.value }))}
          className="w-full max-w-[140px] rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-normal text-slate-700 focus:border-blue-500 focus:outline-none"
        >
          <option value="">Select ({fallbackMax}m)</option>
          {assessments.map(a => (
            <option key={a.id} value={a.id}>
              {a.name} ({a.maxMarks}m)
            </option>
          ))}
        </select>
      </div>
    );
  };

  const renderEditableCell = (slot: ProformaSlot, studentId: string, rowIndex: number, colIndex: number, maxCols: number) => {
    const assessment = assessmentsById[slotMap[slot]];
    const editable = isSlotEditable(slot);
    const raw = getCellRaw(slot, studentId);
    const max = assessment?.maxMarks ?? 100;
    const invalid = raw.trim() !== '' && (Number.isNaN(Number(raw)) || Number(raw) < 0 || Number(raw) > max);

    return (
      <td className={`border border-slate-300 p-0 ${invalid ? 'bg-red-50' : ''}`}>
        <input
          ref={el => {
            if (!inputRefs.current[rowIndex]) inputRefs.current[rowIndex] = [];
            inputRefs.current[rowIndex][colIndex] = el;
          }}
          type="number"
          min={0}
          max={max}
          step="0.5"
          disabled={!editable}
          placeholder={assessment ? '—' : 'N/A'}
          title={
            !assessment
              ? `No assessment mapped for ${SLOT_LABELS[slot]}`
              : !editable
                ? `${assessment.name} is ${assessment.status} (locked)`
                : `${assessment.name} (Max: ${max})`
          }
          value={raw}
          onChange={e => setCellRaw(slot, studentId, e.target.value)}
          onKeyDown={e => handleKeyDown(e, rowIndex, colIndex, maxCols)}
          className={`${excelInputClass} ${invalid ? 'text-red-700 ring-2 ring-inset ring-red-500' : ''}`}
        />
      </td>
    );
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-[280px] flex-1">
              <Select
                label="Class / Subject / Division"
                value={selectedKey}
                onChange={e => setSelectedKey(e.target.value)}
              >
                {classes.length === 0 && <option value="">No assigned subjects</option>}
                {classes.map(c => (
                  <option key={`${c.id}::${c.divisionId}`} value={`${c.id}::${c.divisionId}`}>
                    {c.name} ({c.code}) — {c.semesterName} · Div {c.divisionName}
                  </option>
                ))}
              </Select>
            </div>

            {dirtyAssessments.size > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                  {dirtyAssessments.size} unsaved sheet(s)
                </span>
              </div>
            )}
          </div>

          {loading && <p className="py-6 text-center text-sm text-slate-500">Loading Proforma sheet...</p>}

          {!loading && students.length === 0 && (
            <p className="py-6 text-center text-sm text-slate-500">
              No active students found for this division.
            </p>
          )}

          {!loading && students.length > 0 && (
            <div className="overflow-x-auto border border-slate-300 bg-white">
              {mode === 'UT' && (
                <table className="w-full min-w-[880px] border-collapse text-sm">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="border border-slate-300 px-2 py-2 text-left text-xs font-bold text-slate-700">Roll No</th>
                      <th className="border border-slate-300 px-2 py-2 text-left text-xs font-bold text-slate-700">Student Name</th>
                      <th className="border border-slate-300 px-2 py-2 text-xs font-bold text-slate-700">
                        {renderHeaderSelect('ut1', 'UT-1', scheme.utMaxMarks)}
                      </th>
                      <th className="border border-slate-300 px-2 py-2 text-xs font-bold text-slate-700">
                        {renderHeaderSelect('ut1Imp', 'UT-1 Improve', scheme.utMaxMarks)}
                      </th>
                      <th className="border border-slate-300 bg-slate-200 px-2 py-2 text-xs font-bold text-slate-700">Final UT-1</th>
                      <th className="border border-slate-300 px-2 py-2 text-xs font-bold text-slate-700">
                        {renderHeaderSelect('ut2', 'UT-2', scheme.utMaxMarks)}
                      </th>
                      <th className="border border-slate-300 px-2 py-2 text-xs font-bold text-slate-700">
                        {renderHeaderSelect('ut2Imp', 'UT-2 Improve', scheme.utMaxMarks)}
                      </th>
                      <th className="border border-slate-300 bg-slate-200 px-2 py-2 text-xs font-bold text-slate-700">Final UT-2</th>
                      <th className="border border-slate-300 bg-slate-200 px-2 py-2 text-xs font-bold text-slate-700">Max of Two</th>
                      <th className="border border-slate-300 bg-blue-100 px-2 py-2 text-xs font-bold text-blue-800">Marks to {scheme.utMaxMarks}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {computedRows.map((r, idx) => (
                      <tr key={r.studentId} className="hover:bg-slate-50">
                        <td className="border border-slate-300 bg-slate-50 px-2 py-1.5 font-mono text-xs text-slate-700">{r.rollNo}</td>
                        <td className="border border-slate-300 px-2 py-1.5 font-medium text-slate-900">{r.studentName}</td>
                        {renderEditableCell('ut1', r.studentId, idx, 0, 4)}
                        {renderEditableCell('ut1Imp', r.studentId, idx, 1, 4)}
                        <td className="border border-slate-300 bg-slate-100 px-2 py-1.5 text-center font-semibold tabular-nums text-slate-700">{r.finalUt1}</td>
                        {renderEditableCell('ut2', r.studentId, idx, 2, 4)}
                        {renderEditableCell('ut2Imp', r.studentId, idx, 3, 4)}
                        <td className="border border-slate-300 bg-slate-100 px-2 py-1.5 text-center font-semibold tabular-nums text-slate-700">{r.finalUt2}</td>
                        <td className="border border-slate-300 bg-slate-100 px-2 py-1.5 text-center font-semibold tabular-nums text-slate-700">{r.maxUt}</td>
                        <td className="border border-slate-300 bg-blue-50 px-2 py-1.5 text-center font-bold tabular-nums text-blue-700">{r.convertedTo30}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {mode === 'CIE' && (
                <table className="w-full min-w-[880px] border-collapse text-sm">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="border border-slate-300 px-2 py-2 text-left text-xs font-bold text-slate-700">Exam Seat</th>
                      <th className="border border-slate-300 px-2 py-2 text-left text-xs font-bold text-slate-700">Name</th>
                      <th className="border border-slate-300 bg-slate-200 px-2 py-2 text-xs font-bold text-slate-700">UT to {scheme.utMaxMarks}</th>
                      <th className="border border-slate-300 bg-slate-200 px-2 py-2 text-xs font-bold text-slate-700">{scheme.utWeightagePercent}% UT</th>
                      <th className="border border-slate-300 px-2 py-2 text-xs font-bold text-slate-700">
                        {renderHeaderSelect('cie', 'CIE Param', scheme.cieMaxMarks)}
                      </th>
                      <th className="border border-slate-300 bg-slate-200 px-2 py-2 text-xs font-bold text-slate-700">{scheme.cieWeightagePercent}% CIE</th>
                      <th className="border border-slate-300 bg-blue-100 px-2 py-2 text-xs font-bold text-blue-800">Total CIE</th>
                      <th className="border border-slate-300 bg-emerald-100 px-2 py-2 text-xs font-bold text-emerald-800">
                        {renderHeaderSelect('final', 'Final Eval', scheme.finalMaxMarks)}
                      </th>
                      <th className="border border-slate-300 bg-emerald-200 px-2 py-2 text-xs font-bold text-emerald-900">Total Final</th>
                    </tr>
                  </thead>
                  <tbody>
                    {computedRows.map((r, idx) => (
                      <tr key={r.studentId} className="hover:bg-slate-50">
                        <td className="border border-slate-300 bg-slate-50 px-2 py-1.5 font-mono text-xs text-slate-700">{r.examSeatNo}</td>
                        <td className="border border-slate-300 px-2 py-1.5 font-medium text-slate-900">{r.studentName}</td>
                        <td className="border border-slate-300 bg-slate-100 px-2 py-1.5 text-center tabular-nums text-slate-700">{r.convertedTo30}</td>
                        <td className="border border-slate-300 bg-slate-100 px-2 py-1.5 text-center font-semibold tabular-nums text-slate-700">
                          {(r.convertedTo30 * (scheme.utWeightagePercent / 100)).toFixed(2)}
                        </td>
                        {renderEditableCell('cie', r.studentId, idx, 0, 2)}
                        <td className="border border-slate-300 bg-slate-100 px-2 py-1.5 text-center font-semibold tabular-nums text-slate-700">
                          {(r.cieParameters * (scheme.cieWeightagePercent / 100)).toFixed(2)}
                        </td>
                        <td className="border border-slate-300 bg-blue-50 px-2 py-1.5 text-center font-bold tabular-nums text-blue-700">{r.totalCie}</td>
                        {renderEditableCell('final', r.studentId, idx, 1, 2)}
                        <td className="border border-slate-300 bg-emerald-100 px-2 py-1.5 text-center font-bold tabular-nums text-emerald-800">{r.totalFinal}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {students.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Pick which assessment maps to each column directly in the table header. Unlinked columns show <code>N/A</code>.
              </p>
              <Button disabled={saving || dirtyAssessments.size === 0} onClick={saveAllDraft}>
                <Save className="mr-1.5 h-4 w-4" />
                {saving ? 'Saving...' : 'Save All Draft'}
              </Button>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

