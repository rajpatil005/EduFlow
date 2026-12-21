import { useClass } from '@/components/common/ClassPicker';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

export default function Reports() {
  const { picker, students, current } = useClass();

  const download = () => {
    // Excel formula injection टाळण्यासाठी cell escape
    const cell = (v: unknown) => {
      const t = String(v ?? '');
      return `"${(/^[=+\-@]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`;
    };
    const rows = [
      ['Roll No', 'Enrollment No', 'Name', `Marks (/${current!.maxMarks})`],
      ...students.map(s => [s.rollNo, s.enrollmentNo, s.name, s.marksObtained]),
    ];
    const url = URL.createObjectURL(new Blob([rows.map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${current!.name}-marks.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
      <div>
        <PageHeader title="Reports" subtitle="Download marks report" />
        <Card>
          <CardBody className="space-y-4">
            {picker}
            <Button disabled={!current || !students.length} onClick={download}>Download CSV</Button>
          </CardBody>
        </Card>
      </div>
  );
}
