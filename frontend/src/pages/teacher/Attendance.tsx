import { useEffect, useState } from 'react';
import api from '@/services/api';
import { subjectApi, subjectError, type TeacherSubject } from '@/services/subjectApi';
import type { AttendanceRecord, AttendanceStatus } from '@/services/teacherApi';
import { teacherApi } from '@/services/teacherApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { LoadingState } from '@/components/common/LoadingState';

interface Student { id: string; name: string; rollNo: string }

export default function Attendance() {
  const { showToast } = useToast();
  const [classes, setClasses] = useState<TeacherSubject[]>([]);
  const [assignmentId, setAssignmentId] = useState('');
  const [date, setDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [students, setStudents] = useState<Student[]>([]);
  const [saved, setSaved] = useState<AttendanceRecord[] | null>(null);
  const [status, setStatus] = useState<Record<string, AttendanceStatus>>({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState('');

  const current = classes.find(c => c.assignmentId === assignmentId);

  useEffect(() => {
    subjectApi.mine().then(setClasses).catch(e => setMessage(subjectError(e)));
  }, []);

  useEffect(() => {
    setStudents([]); setSaved(null); setStatus({}); setMessage('');
    if (!current) return;
    setLoading(true);
    let stale = false;
    Promise.all([
      api.get<Student[]>(`/teacher/students?divisionId=${current.divisionId}`),
      teacherApi.attendanceBySubject(current.id),
    ]).then(([s, all]) => {
      if (stale) return;
      const rows = all.filter(r => r.date === date && r.teacherAssignmentId === current.assignmentId);
      setStudents(s.data);
      setSaved(rows);
      setStatus(Object.fromEntries(rows.map(r => [r.studentId, r.status])));
      setMessage(s.data.length ? '' : 'No students in this division.');
    }).catch(e => { if (!stale) setMessage(subjectError(e)); })
      .finally(() => { if (!stale) setLoading(false); });
    return () => { stale = true; };
  }, [assignmentId, date, version]);

  const save = async () => {
    if (!current || !saved) return;
    setBusy(true);
    try {
      await Promise.all(students.map(s => teacherApi.saveAttendance({
        id: saved.find(r => r.studentId === s.id)?.id,
        studentId: s.id,
        subjectId: current.id,
        teacherAssignmentId: current.assignmentId,
        date,
        status: status[s.id] ?? 'PRESENT',
      })));
      showToast('Attendance saved', 'success');
    } catch (e) {
      showToast(subjectError(e), 'error');
    } finally {
      setBusy(false);
      setVersion(v => v + 1);
    }
  };

  return (
      <div>
        <PageHeader title="Attendance" subtitle="Mark attendance for your classes" />
        <Card>
          <CardBody className="space-y-4">
            <select className="rounded border px-3 py-2 text-slate-900" value={assignmentId} onChange={e => setAssignmentId(e.target.value)}>
              <option value="">Select subject / division</option>
              {classes.map(c => <option key={c.assignmentId} value={c.assignmentId}>{c.name} - {c.divisionName}</option>)}
            </select>
            <input type="date" className="ml-3 rounded border px-2 py-2 text-slate-900" value={date} onChange={e => setDate(e.target.value)} />
            {loading ? <LoadingState message="Loading attendance..." /> : (
                <>
                  {message && <p className="text-sm text-slate-500">{message}</p>}
                  {students.map(s => (
                      <div key={s.id} className="flex items-center justify-between border-b pb-2">
                        <span>{s.rollNo} {s.name}</span>
                        <select className="rounded border px-2 py-1 text-slate-900" value={status[s.id] ?? 'PRESENT'}
                                onChange={e => setStatus({ ...status, [s.id]: e.target.value as AttendanceStatus })}>
                          {['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'].map(v => <option key={v}>{v}</option>)}
                        </select>
                      </div>
                  ))}
                  {students.length > 0 && <Button disabled={busy || !saved} onClick={save}>Save Attendance</Button>}
                </>
            )}
          </CardBody>
        </Card>
      </div>
  );
}
