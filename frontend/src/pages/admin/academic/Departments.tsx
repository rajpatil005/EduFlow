import {useEffect, useState} from 'react';
import {PageHeader} from '@/components/layout/PageHeader';
import {Card, CardBody } from '@/components/ui/Card';
import {Button} from '@/components/ui/Button';
import {Input} from '@/components/ui/Input';
import {Modal} from '@/components/ui/Modal';
import {DataTable, Column} from '@/components/tables/DataTable';
import {ConfirmDialog} from '@/components/ui/ConfirmDialog';
import {useToast} from '@/components/ui/Toast';
import {departmentApi, errorText, type Department} from '@/services/departmentApi';

export default function Departments() {
    const {showToast} = useToast();
    const [data, setData] = useState<Department[]>([]);
    const [modalOpen, setModalOpen] = useState(false);
    const [deleteId, setDeleteId] = useState<string | null>(null);
    const [form, setForm] = useState({ name: '', code: '' });

    const load = () =>
        departmentApi.list().then(setData).catch(e => showToast(errorText(e), 'error'));

    useEffect(() => { load(); }, []);

    const run = async (call: Promise<unknown>, message: string) => {
        try {
            await call;
            showToast(message, 'success');
            await load();
            return true;
        } catch (e) {
            showToast(errorText(e), 'error');
            return false;
        }
    };

    const handleSave = async () => {
        if (!form.name || !form.code) return showToast('Fill all fields', 'error');
        if (await run(departmentApi.create(form), 'Department added')) setModalOpen(false);
    };

    const handleDelete = async () => {
        const id = deleteId!;
        setDeleteId(null);
        await run(departmentApi.remove(id), 'Department deleted');
    };

    const columns: Column<Department>[] = [
        { key: 'code', header: 'Code' },
        { key: 'name', header: 'Department Name' },
        { key: 'actions', header: 'Actions', render: (r) => (
                <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => run(departmentApi.setActive(r.id, !r.active), 'Status updated')}>{r.active ? 'Deactivate' : 'Activate'}</Button>
                    <Button size="sm" variant="danger" onClick={() => setDeleteId(r.id)}>Delete</Button>
                </div>
            )}
    ];

    return (
        <div>
            <PageHeader title="Departments" subtitle="Manage college departments" actions={<Button onClick={() => { setForm({ name: '', code: '' }); setModalOpen(true); }}>+ Add Department</Button>} />

            <DataTable columns={columns} data={data} keyField="id" emptyTitle="No departments" />

            <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Department" footer={
                                                                                               <><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={handleSave}>Save</Button></>
                                                                                           }>
                <div className="space-y-4">
                    <Input label="Department Code" value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} placeholder="e.g. CS" />
                    <Input label="Department Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Computer Science" />
                </div>
            </Modal>

            <ConfirmDialog open={!!deleteId} title="Delete" message="Are you sure?" onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
        </div>
    );
}