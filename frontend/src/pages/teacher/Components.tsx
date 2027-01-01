import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Copy, FileSpreadsheet, Layers, Plus } from 'lucide-react';
import api from '@/services/api';
import { subjectApi, subjectError, type TeacherSubject } from '@/services/subjectApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { LoadingState } from '@/components/common/LoadingState';

interface ComponentItem {
  id: string;
  name: string;
  code: string;
  maxMarks: number;
  weightage?: number;
  displayOrder?: number;
}

interface EnrichedComponent extends ComponentItem {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
}

interface AssessmentSummary {
  id: string;
  assessmentComponentId: string;
  name: string;
  status: string;
}

const empty = { code: '', name: '', maxMarks: '', weightage: '', displayOrder: '' };

const STATUS_BADGE: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-300',
  RETURNED: 'bg-amber-50 text-amber-800 border-amber-300',
  SUBMITTED: 'bg-blue-50 text-blue-700 border-blue-300',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-300',
};

export default function Components() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [subjects, setSubjects] = useState<TeacherSubject[]>([]);
  const [subjectId, setSubjectId] = useState('');
  const [filterSubjectId, setFilterSubjectId] = useState('ALL');
  const [allComponents, setAllComponents] = useState<EnrichedComponent[]>([]);
  const [assessments, setAssessments] = useState<AssessmentSummary[]>([]);
  const [form, setForm] = useState(empty);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    subjectApi.mine().then(setSubjects).catch(e => setMessage(subjectError(e)));
  }, []);

  const uniqueSubjects = useMemo(
    () => [...new Map(subjects.map(s => [s.id, s])).values()],
    [subjects]
  );

  useEffect(() => {
    if (!uniqueSubjects.length) return;
    let stale = false;
    setLoading(true);

    Promise.all([
      Promise.all(
        uniqueSubjects.map(s =>
          api
            .get<ComponentItem[]>(`/teacher/assessment-components?subjectId=${s.id}`)
            .then(r =>
              r.data.map(c => ({
                ...c,
                subjectId: s.id,
                subjectName: s.name,
                subjectCode: s.code,
              }))
            )
            .catch(() => [] as EnrichedComponent[])
        )
      ),
      api.get<AssessmentSummary[]>('/teacher/assessments').then(r => r.data).catch(() => [] as AssessmentSummary[]),
    ])
      .then(([componentGroups, assessmentList]) => {
        if (stale) return;
        setAllComponents(componentGroups.flat());
        setAssessments(assessmentList);
      })
      .finally(() => {
        if (!stale) setLoading(false);
      });

    return () => {
      stale = true;
    };
  }, [uniqueSubjects, version]);

  const subjectWeightage = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of allComponents) {
      map[c.subjectId] = (map[c.subjectId] ?? 0) + (c.weightage ?? 0);
    }
    return map;
  }, [allComponents]);

  const currentSubjectTotal = subjectId ? (subjectWeightage[subjectId] ?? 0) : 0;

  const visibleComponents = useMemo(() => {
    if (filterSubjectId === 'ALL') return allComponents;
    return allComponents.filter(c => c.subjectId === filterSubjectId);
  }, [allComponents, filterSubjectId]);

  const create = async () => {
    if (!subjectId || Object.values(form).some(v => !v.trim())) {
      return showToast('Fill all fields', 'error');
    }
    if (currentSubjectTotal + Number(form.weightage) > 100) {
      return showToast(`Total weightage cannot exceed 100% (currently ${currentSubjectTotal}%)`, 'error');
    }
    try {
      await api.post('/teacher/assessment-components', {
        subjectId,
        code: form.code.trim(),
        name: form.name.trim(),
        maxMarks: Number(form.maxMarks),
        weightage: Number(form.weightage),
        displayOrder: Number(form.displayOrder),
      });
      showToast('Component added', 'success');
      setForm(empty);
      setVersion(v => v + 1);
    } catch (e) {
      showToast(subjectError(e), 'error');
    }
  };

  const applyPreset = (preset: typeof empty, targetSubjectId?: string) => {
    if (targetSubjectId) setSubjectId(targetSubjectId);
    setForm(preset);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const box = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none';
  const field = (key: keyof typeof empty, placeholder: string, type = 'text') => (
    <input
      className={box}
      type={type}
      placeholder={placeholder}
      value={form[key]}
      onChange={e => setForm({ ...form, [key]: e.target.value })}
    />
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Weightage / Components"
        subtitle="Configure assessment components and jump straight into creating assessments or entering marks"
      />

      {message && <p className="text-sm text-amber-600">{message}</p>}

      <Card>
        <CardBody className="space-y-4">
          {subjectId && (
            <div className="flex justify-end">
              <span
                className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                  currentSubjectTotal === 100
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-blue-200 bg-blue-50 text-blue-700'
                }`}
              >
                Subject Weightage: {currentSubjectTotal} / 100%
              </span>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <select
              className={box}
              value={subjectId}
              onChange={e => {
                setSubjectId(e.target.value);
                if (e.target.value) setFilterSubjectId(e.target.value);
              }}
            >
              <option value="">Select subject</option>
              {uniqueSubjects.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
            {field('code', 'Code (e.g. INT1)')}
            {field('name', 'Name')}
            {field('maxMarks', 'Max marks', 'number')}
            {field('weightage', 'Weightage %', 'number')}
            {field('displayOrder', 'Order (1, 2...)', 'number')}
            <Button onClick={create}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add Component
            </Button>
          </div>
        </CardBody>
      </Card>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-slate-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Component History &amp; Workflow Presets
            </h2>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
              {visibleComponents.length}
            </span>
          </div>

          {uniqueSubjects.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setFilterSubjectId('ALL')}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  filterSubjectId === 'ALL'
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                All Subjects
              </button>
              {uniqueSubjects.map(s => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setFilterSubjectId(s.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    filterSubjectId === s.id
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {s.code} ({subjectWeightage[s.id] ?? 0}%)
                </button>
              ))}
            </div>
          )}
        </div>

        {filterSubjectId !== 'ALL' && (
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">Total Weightage Allocated</span>
              <span className="font-semibold tabular-nums text-slate-900">
                {subjectWeightage[filterSubjectId] ?? 0} / 100%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full transition-all ${
                  (subjectWeightage[filterSubjectId] ?? 0) === 100 ? 'bg-emerald-500' : 'bg-blue-600'
                }`}
                style={{ width: `${Math.min(100, subjectWeightage[filterSubjectId] ?? 0)}%` }}
              />
            </div>
          </div>
        )}

        {loading && (
          <Card>
            <CardBody>
              <LoadingState message="Loading components..." />
            </CardBody>
          </Card>
        )}

        {!loading && visibleComponents.length === 0 && (
          <Card>
            <CardBody className="py-8 text-center text-sm text-slate-500">
              No components created yet. Use a quick preset above or fill the form to add one.
            </CardBody>
          </Card>
        )}

        {!loading && visibleComponents.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleComponents.map(c => {
              const linked = assessments.filter(a => a.assessmentComponentId === c.id);
              const latest = linked[0];

              return (
                <Card key={c.id} className="flex flex-col justify-between border border-slate-200 transition hover:border-blue-300 hover:shadow-md">
                  <CardBody className="flex h-full flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {c.subjectCode} · {c.subjectName}
                        </span>
                        <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700">
                          {c.code}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-base font-semibold text-slate-900">{c.name}</h3>
                        <p className="mt-1 text-xs text-slate-500">
                          Order #{c.displayOrder ?? '—'}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-center">
                        <div>
                          <p className="text-[11px] uppercase tracking-wide text-slate-500">Max Marks</p>
                          <p className="text-sm font-semibold tabular-nums text-slate-900">{c.maxMarks}</p>
                        </div>
                        <div>
                          <p className="text-[11px] uppercase tracking-wide text-slate-500">Weightage</p>
                          <p className="text-sm font-semibold tabular-nums text-slate-900">{c.weightage ?? 0}%</p>
                        </div>
                      </div>

                      {latest && (
                        <div className="flex items-center justify-between rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
                          <span className="truncate font-medium text-slate-700">{latest.name}</span>
                          <span className={`ml-2 shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[latest.status] ?? 'bg-slate-100 text-slate-700 border-slate-300'}`}>
                            {latest.status}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      {latest ? (
                        <Button
                          size="sm"
                          className="flex-1"
                          onClick={() => navigate(`/teacher/marks-entry?id=${latest.id}`)}
                        >
                          <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
                          Enter Marks
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          className="flex-1"
                          onClick={() =>
                            navigate(
                              `/teacher/assessments?subjectId=${encodeURIComponent(c.subjectId)}&componentId=${encodeURIComponent(c.id)}&name=${encodeURIComponent(c.name)}`
                            )
                          }
                        >
                          Create Assessment
                          <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                        </Button>
                      )}

                      <Button
                        size="sm"
                        variant="outline"
                        title="Copy values into form as preset"
                        onClick={() =>
                          applyPreset(
                            {
                              code: c.code,
                              name: c.name,
                              maxMarks: String(c.maxMarks),
                              weightage: String(c.weightage ?? ''),
                              displayOrder: String(c.displayOrder ?? ''),
                            },
                            c.subjectId
                          )
                        }
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardBody>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
