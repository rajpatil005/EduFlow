import { useEffect, useRef, useState } from 'react';
import api from '@/services/api';
import { subjectApi, subjectError, type TeacherSubject } from '@/services/subjectApi';
import { errorText } from '@/services/departmentApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { LoadingState } from '@/components/common/LoadingState';
import { useToast } from '@/components/ui/Toast';
import { calculateMarks } from '@/utils/calculateCIE';
import type { StudentMarksEntry, MarkingScheme } from '@/types/assessment';

type Field = 'ut1' | 'ut1Improvement' | 'ut2' | 'ut2Improvement' | 'cieParameters' | 'finalEvaluation';

// प्रत्येक column = backend मधला एक assessment component (code ने जुळतात)
const COLUMNS: { field: Field; code: string; name: string; max: number; weightage: number; improvement?: boolean }[] = [
  { field: 'ut1', code: 'UT1', name: 'Unit Test 1', max: 20, weightage: 10 },
  { field: 'ut1Improvement', code: 'UT1_IMP', name: 'UT1 Improvement', max: 20, weightage: 0, improvement: true },
  { field: 'ut2', code: 'UT2', name: 'Unit Test 2', max: 20, weightage: 10 },
  { field: 'ut2Improvement', code: 'UT2_IMP', name: 'UT2 Improvement', max: 20, weightage: 0, improvement: true },
  { field: 'cieParameters', code: 'CIE', name: 'CIE', max: 30, weightage: 40 },
  { field: 'finalEvaluation', code: 'FINAL', name: 'Final Evaluation', max: 50, weightage: 40 },
];

interface Component { id: string; code: string; name: string; maxMarks: number; weightage: number }
interface Assess { id: string; assessmentComponentId: string; teacherAssignmentId: string; status: string; reviewRemark: string | null }
interface ApiStudent { id: string; name: string; rollNo: string; enrollmentNo: string }
interface MarkRow { studentId: string; marksObtained: number | null }

class Invalid extends Error {}
const key = (field: Field, studentId: string) => `${field}:${studentId}`;
const editable = (a?: Assess) => !a || a.status === 'DRAFT' || a.status === 'RETURNED';

const buildScheme = (comps: Component[]): MarkingScheme => {
  const get = (code: string) => comps.find(c => c.code.toUpperCase() === code);
  const ut = get('UT1'), cie = get('CIE'), fin = get('FINAL');
  return {
    utMaxMarks: ut?.maxMarks || 20,
    utWeightagePercent: ut?.weightage || 60,
    cieMaxMarks: cie?.maxMarks || 30,
    cieWeightagePercent: cie?.weightage || 40,
    finalMaxMarks: fin?.maxMarks || 50,
    isCieEnabled: !!cie,
  };
};

export default function MarksEntry() {
  const { showToast } = useToast();
  const [classes, setClasses] = useState<TeacherSubject[]>([]);
  const [assignmentId, setAssignmentId] = useState('');
  const [activeTab, setActiveTab] = useState<'UT' | 'CIE'>('UT');
  const [components, setComponents] = useState<Component[]>([]);
  const [assessments, setAssessments] = useState<Assess[]>([]);
  const [students, setStudents] = useState<StudentMarksEntry[]>([]);
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [version, setVersion] = useState(0);
  const inputRefs = useRef<(HTMLInputElement | null)[][]>([]);

  const current = classes.find(c => c.assignmentId === assignmentId);
  const scheme = buildScheme(components);
  const compOf = (code: string) => components.find(c => c.code.toUpperCase() === code);
  const assessOf = (code: string) => {
    const comp = compOf(code);
    return comp ? assessments.find(a => a.assessmentComponentId === comp.id) : undefined;
  };
  const maxOf = (f: Field) => compOf(COLUMNS.find(c => c.field === f)!.code)?.maxMarks ?? 100;
  const lockedOf = (f: Field) => !editable(assessOf(COLUMNS.find(c => c.field === f)!.code));
  const missing = COLUMNS.filter(c => !compOf(c.code));

  useEffect(() => {
    subjectApi.mine().then(setClasses).catch(e => setMessage(subjectError(e)));
  }, []);

  useEffect(() => {
    setStudents([]); setComponents([]); setAssessments([]); setTouched(new Set());
    if (!current) return;
    let stale = false;
    (async () => {
      setLoading(true);
      setMessage('');
      try {
        const [st, comps, all] = await Promise.all([
          api.get<ApiStudent[]>(`/teacher/students?divisionId=${current.divisionId}`),
          api.get<Component[]>(`/teacher/assessment-components?subjectId=${current.id}`),
          api.get<Assess[]>('/teacher/assessments'),
        ]);
        const mine = all.data.filter(a => a.teacherAssignmentId === current.assignmentId);
        const lists = await Promise.all(
            mine.map(a => api.get<MarkRow[]>(`/teacher/assessments/${a.id}/students`).then(r => [a, r.data] as const)));

        const rows: StudentMarksEntry[] = st.data.map(s => ({
          studentId: s.id, rollNo: s.rollNo, studentName: s.name, examSeatNo: s.enrollmentNo ?? '',
          ut1: 0, ut1Improvement: 0, finalUt1: 0, ut2: 0, ut2Improvement: 0, finalUt2: 0,
          maxUt: 0, convertedTo30: 0, cieParameters: 0, totalCie: 0, finalEvaluation: 0, totalFinal: 0,
        }));
        const loaded = new Set<string>();
        for (const [a, list] of lists) {
          const code = comps.data.find(c => c.id === a.assessmentComponentId)?.code.toUpperCase();
          const col = COLUMNS.find(c => c.code === code);
          if (!col) continue;
          for (const m of list) {
            const row = rows.find(r => r.studentId === m.studentId);
            if (row && m.marksObtained !== null) { row[col.field] = Number(m.marksObtained); loaded.add(key(col.field, m.studentId)); }
          }
        }
        if (stale) return;
        const sch = buildScheme(comps.data);
        setComponents(comps.data);
        setAssessments(mine);
        setTouched(loaded);
        setStudents(rows.map(r => calculateMarks(r, sch)));
        if (!rows.length) setMessage('No students in this division.');
      } catch (e) {
        if (!stale) setMessage(subjectError(e));
      } finally {
        if (!stale) setLoading(false);
      }
    })();
    return () => { stale = true; };
  }, [assignmentId, version]);

  const setField = (rowIndex: number, field: Field, value: string) => {
    const s = students[rowIndex];
    setTouched(prev => {
      const next = new Set(prev);
      // रिकामं केलं तर "भरलेलं नाही" मानतो
      if (value === '') next.delete(key(field, s.studentId)); else next.add(key(field, s.studentId));
      return next;
    });
    setStudents(prev => prev.map((row, i) =>
        i === rowIndex ? calculateMarks({ ...row, [field]: value === '' ? 0 : Number(value) }, scheme) : row));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, row: number, col: number, maxCols: number) => {
    let r = row, c = col;
    if (e.key === 'ArrowDown' || e.key === 'Enter') r++;
    else if (e.key === 'ArrowUp') r--;
    else if (e.key === 'ArrowRight') c++;
    else if (e.key === 'ArrowLeft') c--;
    else return;
    e.preventDefault();
    if (r >= 0 && r < students.length && c >= 0 && c < maxCols) inputRefs.current[r]?.[c]?.focus();
  };

  const setupComponents = async () => {
    setSaving(true);
    try {
      for (const c of missing) {
        await api.post('/teacher/assessment-components', {
          subjectId: current!.id, code: c.code, name: c.name, maxMarks: c.max,
          weightage: c.weightage, displayOrder: COLUMNS.indexOf(c) + 1,
        });
      }
      showToast('Standard components created', 'success');
      setVersion(v => v + 1);
    } catch (e) {
      showToast(errorText(e), 'error');
    } finally {
      setSaving(false);
    }
  };

  const persist = async (submit: boolean) => {
    if (!current) return;
    setSaving(true);
    try {
      let done = 0;
      for (const col of COLUMNS) {
        const comp = compOf(col.code);
        if (!comp) continue;
        let a = assessOf(col.code);
        if (!editable(a)) continue;
        const anyTouched = students.some(s => touched.has(key(col.field, s.studentId)));
        if (!a && col.improvement && !anyTouched) continue;

        const entries = students.flatMap(s => {
          const v = s[col.field] as number;
          if (touched.has(key(col.field, s.studentId))) {
            if (v < 0 || v > comp.maxMarks) throw new Invalid(`${comp.name}: marks must be between 0 and ${comp.maxMarks}`);
            return [{ studentId: s.studentId, marksObtained: v }];
          }
          if (submit && col.improvement) return [{ studentId: s.studentId, marksObtained: 0 }]; // improvement नसेल तर 0
          if (submit) throw new Invalid(`Enter ${comp.name} marks for every student before submitting`);
          return [];
        });
        if (!entries.length) continue;

        if (!a) {
          a = (await api.post<Assess>('/teacher/assessments', {
            teacherAssignmentId: current.assignmentId, assessmentComponentId: comp.id,
            name: comp.name, maxMarks: comp.maxMarks, assessmentDate: new Date().toLocaleDateString('en-CA'),
          })).data;
        }
        await api.put(`/teacher/assessments/${a.id}/marks`, { marks: entries });
        if (submit) await api.post(`/teacher/assessments/${a.id}/submit`);
        done++;
      }
      showToast(done ? (submit ? 'Submitted to HOD' : 'Marks saved as draft') : 'Nothing to save', done ? 'success' : 'error');
      setVersion(v => v + 1);
    } catch (e) {
      showToast(e instanceof Invalid ? e.message : errorText(e), 'error');
    } finally {
      setSaving(false);
    }
  };

  const excelInputClass = 'w-full h-full min-h-[32px] px-2 py-1 text-center bg-transparent outline-none border-2 border-transparent focus:border-indigo-600 focus:bg-indigo-50/30 transition-colors m-0 disabled:bg-slate-100 disabled:text-slate-500';
  const th = 'border border-slate-300 px-2 py-2 text-xs font-bold text-slate-700';
  const calc = 'border border-slate-300 px-2 py-0 text-center font-semibold bg-slate-100 text-slate-700';

  const cell = (r: number, c: number, maxCols: number, field: Field) => {
    const s = students[r];
    const v = s[field] as number;
    if (!inputRefs.current[r]) inputRefs.current[r] = [];
    return (
        <td className="border border-slate-300 p-0">
          <input
              ref={el => { inputRefs.current[r][c] = el; }}
              type="number" min={0} max={maxOf(field)} disabled={lockedOf(field) || !compOf(COLUMNS.find(x => x.field === field)!.code)}
              value={v === 0 && !touched.has(key(field, s.studentId)) ? '' : v}
              onChange={e => setField(r, field, e.target.value)}
              onKeyDown={e => handleKeyDown(e, r, c, maxCols)}
              className={excelInputClass}
          />
        </td>
    );
  };

  const statusLine = COLUMNS.filter(c => assessOf(c.code)).map(c => `${c.code}: ${assessOf(c.code)!.status}`).join('  ·  ');
  const remarks = assessments.filter(a => a.status === 'RETURNED' && a.reviewRemark).map(a => a.reviewRemark);
  const allLocked = COLUMNS.every(c => !compOf(c.code) || lockedOf(c.field));

  return (
      <div>
        <PageHeader title="Marks Entry" />
        <Card className="mb-5">
          <CardBody className="space-y-2">
            <Select label="Subject / Division" value={assignmentId} onChange={e => setAssignmentId(e.target.value)}>
              <option value="">Select</option>
              {classes.map(c => <option key={c.assignmentId} value={c.assignmentId}>{c.name} ({c.code}) - {c.semesterName} - Div {c.divisionName}</option>)}
            </Select>
            {message && <p className="text-sm text-amber-600">{message}</p>}
            {statusLine && <p className="text-xs text-slate-500">{statusLine}</p>}
            {remarks.map((r, i) => <p key={i} className="text-sm text-red-600">HOD remark: {r}</p>)}
            {current && !loading && missing.length > 0 && (
                <div className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">
                  Missing components: {missing.map(m => m.code).join(', ')}.{' '}
                  <Button size="sm" variant="outline" disabled={saving} onClick={setupComponents}>Create standard components</Button>
                </div>
            )}
          </CardBody>
        </Card>

        {loading ? <LoadingState /> : students.length > 0 && (
            <>
              <div className="flex border-b border-slate-200 mb-4 overflow-x-auto whitespace-nowrap bg-slate-100 p-1 rounded-t-lg">
                {(['UT', 'CIE'] as const).map(t => (
                    <button key={t} onClick={() => setActiveTab(t)}
                            className={`px-4 sm:px-6 py-2 font-semibold text-sm transition-colors rounded-md ${activeTab === t ? 'bg-white text-indigo-600 shadow-sm border border-slate-200' : 'text-slate-500 hover:text-slate-700'}`}>
                      {t === 'UT' ? 'PROFORMA-C (Unit Test)' : 'PROFORMA-E (CIE + Final)'}
                    </button>
                ))}
              </div>

              <Card className="overflow-hidden mb-4 shadow-sm border border-slate-300">
                <div className="overflow-x-auto w-full">
                  {activeTab === 'UT' ? (
                      <table className="w-full text-sm min-w-[800px] border-collapse bg-white">
                        <thead className="bg-slate-100">
                        <tr>
                          <th className={`${th} text-left`}>Roll No</th>
                          <th className={th}>UT-1 Marks<br /><span className="text-[10px] font-normal">(Max: {maxOf('ut1')})</span></th>
                          <th className={th}>UT-1 Improve</th>
                          <th className={`${th} bg-slate-200`}>Final UT-1</th>
                          <th className={th}>UT-2 Marks<br /><span className="text-[10px] font-normal">(Max: {maxOf('ut2')})</span></th>
                          <th className={th}>UT-2 Improve</th>
                          <th className={`${th} bg-slate-200`}>Final UT-2</th>
                          <th className={`${th} bg-slate-200`}>Max of Two</th>
                          <th className={`${th} text-indigo-800 bg-indigo-100`}>Marks to {scheme.utMaxMarks}</th>
                        </tr>
                        </thead>
                        <tbody>
                        {students.map((s, r) => (
                            <tr key={s.studentId} className="hover:bg-slate-50">
                              <td className="border border-slate-300 px-2 text-left font-medium text-slate-700 bg-slate-50">{s.rollNo}</td>
                              {cell(r, 0, 4, 'ut1')}
                              {cell(r, 1, 4, 'ut1Improvement')}
                              <td className={calc}>{s.finalUt1}</td>
                              {cell(r, 2, 4, 'ut2')}
                              {cell(r, 3, 4, 'ut2Improvement')}
                              <td className={calc}>{s.finalUt2}</td>
                              <td className={calc}>{s.maxUt}</td>
                              <td className="border border-slate-300 px-2 text-center font-bold text-indigo-700 bg-indigo-50">{s.convertedTo30}</td>
                            </tr>
                        ))}
                        </tbody>
                      </table>
                  ) : (
                      <table className="w-full text-sm min-w-[800px] border-collapse bg-white">
                        <thead className="bg-slate-100">
                        <tr>
                          <th className={`${th} text-left`}>Enrollment No</th>
                          <th className={`${th} text-left`}>Name</th>
                          <th className={`${th} bg-slate-200`}>UT to {scheme.utMaxMarks}</th>
                          {scheme.isCieEnabled && (<>
                            <th className={`${th} bg-slate-200`}>{scheme.utWeightagePercent}% UT</th>
                            <th className={th}>CIE Param<br /><span className="text-[10px] font-normal">(Max: {scheme.cieMaxMarks})</span></th>
                            <th className={`${th} bg-slate-200`}>{scheme.cieWeightagePercent}% CIE</th>
                            <th className={`${th} text-indigo-800 bg-indigo-100`}>Total CIE</th>
                          </>)}
                          <th className={`${th} text-emerald-800 bg-emerald-100`}>Final Eval<br /><span className="text-[10px] font-normal">(Max: {scheme.finalMaxMarks})</span></th>
                          <th className={`${th} text-emerald-900 bg-emerald-200`}>Total Final</th>
                        </tr>
                        </thead>
                        <tbody>
                        {students.map((s, r) => (
                            <tr key={s.studentId} className="hover:bg-slate-50">
                              <td className="border border-slate-300 px-2 text-left bg-slate-50">{s.examSeatNo}</td>
                              <td className="border border-slate-300 px-2 text-left font-medium text-slate-700">{s.studentName}</td>
                              <td className={calc}>{s.convertedTo30}</td>
                              {scheme.isCieEnabled && (<>
                                <td className={calc}>{(s.convertedTo30 * (scheme.utWeightagePercent / 100)).toFixed(2)}</td>
                                {cell(r, 0, 2, 'cieParameters')}
                                <td className={calc}>{(s.cieParameters * (scheme.cieWeightagePercent / 100)).toFixed(2)}</td>
                                <td className="border border-slate-300 px-2 text-center font-bold text-indigo-700 bg-indigo-50">{s.totalCie}</td>
                              </>)}
                              {cell(r, 1, 2, 'finalEvaluation')}
                              <td className="border border-slate-300 px-2 text-center font-bold text-emerald-800 bg-emerald-100">{s.totalFinal}</td>
                            </tr>
                        ))}
                        </tbody>
                      </table>
                  )}
                </div>
              </Card>

              <div className="flex justify-end gap-3 mt-4">
                <Button variant="outline" disabled={saving || allLocked} onClick={() => persist(false)}>Save Draft</Button>
                <Button disabled={saving || allLocked} onClick={() => window.confirm('Submit all marks to HOD? They cannot be edited until HOD returns them.') && persist(true)}>
                  Submit to HOD
                </Button>
              </div>
            </>
        )}
      </div>
  );
}
