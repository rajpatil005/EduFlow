import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '@/services/api';
import { subjectError } from '@/services/subjectApi';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

interface Assignment { id: string; subjectId: string; subjectName: string; divisionName: string }
interface Component { id: string; name: string; maxMarks: number }

export default function CreateAssessment({ onCreated }: { onCreated: () => void }) {
  const { showToast } = useToast();
  const [params] = useSearchParams();
  const presetSubjectId = params.get('subjectId') ?? '';
  const presetComponentId = params.get('componentId') ?? '';
  const presetName = params.get('name') ?? '';

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [components, setComponents] = useState<Component[]>([]);
  const [assignmentId, setAssignmentId] = useState('');
  const [componentId, setComponentId] = useState('');
  const [name, setName] = useState(presetName);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get<Assignment[]>('/teacher/assignments')
      .then(r => {
        setAssignments(r.data);
        if (presetSubjectId) {
          const match = r.data.find(a => a.subjectId === presetSubjectId);
          if (match) setAssignmentId(match.id);
        }
      })
      .catch(e => setMessage(subjectError(e)));
  }, [presetSubjectId]);

  const subjectId = assignments.find(a => a.id === assignmentId)?.subjectId;

  useEffect(() => {
    setComponents([]);
    setComponentId('');
    if (!subjectId) return;
    let stale = false;
    api.get<Component[]>(`/teacher/assessment-components?subjectId=${subjectId}`)
      .then(r => {
        if (stale) return;
        setComponents(r.data);
        if (presetComponentId && r.data.some(c => c.id === presetComponentId)) {
          setComponentId(presetComponentId);
        }
      })
      .catch(e => setMessage(subjectError(e)));
    return () => { stale = true; };
  }, [subjectId, presetComponentId]);

  useEffect(() => {
    if (presetName) setName(presetName);
  }, [presetName]);

  const component = components.find(c => c.id === componentId);

  const create = async () => {
    if (!assignmentId || !component || !name.trim() || !date) return showToast('Fill all fields', 'error');
    setBusy(true);
    try {
      await api.post('/teacher/assessments', {
        teacherAssignmentId: assignmentId,
        assessmentComponentId: component.id,
        name: name.trim(),
        maxMarks: component.maxMarks,
        assessmentDate: date,
      });
      showToast('Assessment created', 'success');
      setName('');
      onCreated();
    } catch (e) {
      showToast(subjectError(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const box = 'rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none';

  return (
    <Card className="mb-5">
      <CardBody className="grid gap-3 sm:grid-cols-3">
        {message && <p className="text-sm text-amber-600 sm:col-span-3">Create assessment: {message}</p>}
        <select className={box} value={assignmentId} onChange={e => setAssignmentId(e.target.value)}>
          <option value="">Subject / Division</option>
          {assignments.map(a => <option key={a.id} value={a.id}>{a.subjectName} - {a.divisionName}</option>)}
        </select>
        <select
          className={box}
          value={componentId}
          onChange={e => {
            const nextId = e.target.value;
            setComponentId(nextId);
            const picked = components.find(c => c.id === nextId);
            if (picked && !name.trim()) setName(picked.name);
          }}
        >
          <option value="">Component</option>
          {components.map(c => <option key={c.id} value={c.id}>{c.name} ({c.maxMarks})</option>)}
        </select>
        <input className={box} placeholder="Assessment Name" value={name} onChange={e => setName(e.target.value)} />
        <input className={box} type="date" value={date} onChange={e => setDate(e.target.value)} />
        <Button disabled={busy} onClick={create}>Create</Button>
      </CardBody>
    </Card>
  );
}
