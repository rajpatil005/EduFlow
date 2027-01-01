import { useEffect, useState } from 'react';
import api from '@/services/api';
import { errorText } from '@/services/departmentApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { TableSkeleton } from '@/components/common/LoadingState';

type Option = [string, string];
export interface Field {
    key: string;
    label: string;
    type?: 'number' | 'password';
    options?: () => Promise<Option[]>;
}
interface Props {
    title: string;
    url: string;
    fields: Field[];
    show: (row: any) => string;
    editable?: boolean;
    activatable?: boolean;
}

export const from = (url: string, label: (x: any) => string = x => x.name) => () =>
    api.get(url).then(r => (r.data as any[]).map(x => [x.id, label(x)] as Option));

export default function AdminCrud({ title, url, fields, show, editable, activatable }: Props) {
    const { showToast } = useToast();
    const [rows, setRows] = useState<any[]>([]);
    const [options, setOptions] = useState<Record<string, Option[]>>({});
    const [form, setForm] = useState<Record<string, string>>({});
    const [editId, setEditId] = useState('');
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);

    const fail = (e: unknown) => showToast(errorText(e), 'error');
    const load = () => api.get(url).then(r => setRows(r.data)).catch(fail).finally(() => setLoading(false));

    useEffect(() => {
        load();
        fields.forEach(f => f.options?.().then(o => setOptions(p => ({ ...p, [f.key]: o }))).catch(fail));
    }, []);

    const run = async (call: () => Promise<unknown>) => {
        setBusy(true);
        try {
            await call();
            showToast('Saved', 'success');
            setForm({});
            setEditId('');
            await load();
        } catch (e) {
            fail(e);
        } finally {
            setBusy(false);
        }
    };

    const save = () => {
        if (fields.some(f => !form[f.key]?.trim())) return showToast('Fill all fields', 'error');
        const body = Object.fromEntries(fields.map(f => [f.key, f.type === 'number' ? Number(form[f.key]) : form[f.key]]));
        run(() => (editId ? api.put(`${url}/${editId}`, body) : api.post(url, body)));
    };

    const box = 'rounded border px-3 py-2 text-slate-900';

    return (
        <div>
            <PageHeader title={title} subtitle={`Manage ${title.toLowerCase()}`} />
            <Card className="mb-5">
                <CardBody className="grid gap-3 sm:grid-cols-3">
                    {fields.map(f => {
                        const props = {
                            className: box,
                            value: form[f.key] ?? '',
                            onChange: (e: { target: { value: string } }) => setForm({ ...form, [f.key]: e.target.value }),
                        };
                        return f.options ? (
                            <select key={f.key} {...props}>
                                <option value="">{f.label}</option>
                                {options[f.key]?.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                            </select>
                        ) : (
                            <input key={f.key} type={f.type ?? 'text'} placeholder={f.label} {...props} />
                        );
                    })}
                    <Button disabled={busy} onClick={save}>{editId ? 'Update' : 'Add'}</Button>
                </CardBody>
            </Card>
            {loading ? <TableSkeleton rows={5} /> : (
            <Card>
                <CardBody className="space-y-2">
                    {rows.length === 0 && <p className="text-sm text-slate-500">No records.</p>}
                    {rows.map(r => (
                        <div key={r.id} className="flex items-center justify-between gap-3 border-b pb-2">
                            <span>{show(r)}</span>
                            {editable && (
                                <Button size="sm" variant="outline" onClick={() => {
                                    setEditId(r.id);
                                    setForm(Object.fromEntries(fields.map(f => [f.key, String(r[f.key] ?? '')])));
                                }}>Edit</Button>
                            )}
                            {activatable && !r.isActive && (
                                <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => api.patch(`${url}/${r.id}/activate`))}>Activate</Button>
                            )}
                        </div>
                    ))}
                </CardBody>
            </Card>
            )}
        </div>
    );
}
