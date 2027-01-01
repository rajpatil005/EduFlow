import {useEffect, useState} from 'react';
import {PageHeader} from '@/components/layout/PageHeader';
import {Button} from '@/components/ui/Button';
import {Input} from '@/components/ui/Input';
import {Select} from '@/components/ui/Select';
import {Modal} from '@/components/ui/Modal';
import {Badge} from '@/components/ui/Badge';
import {DataTable, Column} from '@/components/tables/DataTable';
import {TableSkeleton} from '@/components/common/LoadingState';
import {ConfirmDialog} from '@/components/ui/ConfirmDialog';
import {useToast} from '@/components/ui/Toast';
import {userAdminApi, type User} from '@/services/userAdminApi';
import {departmentApi, errorText, type Department} from '@/services/departmentApi';

const emptyForm = { name: '', email: '', password: '', employeeId: '', departmentId: '' };

export default function Users() {
    const { showToast } = useToast();
    const [data, setData] = useState<User[]>([]);
    const [depts, setDepts] = useState<Department[]>([]);
    const [modalOpen, setModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [deleteId, setDeleteId] = useState<string | null>(null);
    const [filterRole, setFilterRole] = useState('');
    const [form, setForm] = useState(emptyForm);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const fail = (e: unknown) => showToast(errorText(e), 'error');
    const load = () => userAdminApi.list().then(setData).catch(fail).finally(() => setLoading(false));

    useEffect(() => {
        load();
        departmentApi.list().then(d => setDepts(d.filter(x => x.active))).catch(fail);
    }, []);

    const handleSave = async () => {
        if (!form.name.trim() || !form.email.trim()) return showToast('Name and email are required', 'error');
        if (!editingId) {
            if (!form.departmentId) return showToast(depts.length ? 'Select a department' : 'First add a department', 'error');
            if (form.password.length < 8) return showToast('Password must be at least 8 characters', 'error');
        }
        setSaving(true);
        try {
            if (editingId) await userAdminApi.update(editingId, { name: form.name, email: form.email });
            else await userAdminApi.createTeacher({
                ...form,
                // Employee ID रिकामा असेल तर आपोआप तयार होतो
                employeeId: form.employeeId.trim() || `EMP${Date.now()}`,
            });
            showToast(editingId ? 'User updated' : 'Teacher added', 'success');
            setModalOpen(false);
            await load();
        } catch (e) {
            fail(e);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        const id = deleteId!;
        setDeleteId(null);
        try {
            await userAdminApi.remove(id);
            showToast('User deleted', 'success');
            await load();
        } catch (e) {
            fail(e);
        }
    };

    const handleToggleActive = async (u: User) => {
        try {
            if (u.active) {
                await userAdminApi.deactivate(u.id);
                showToast('User deactivated', 'success');
            } else {
                await userAdminApi.activate(u.id);
                showToast('User activated', 'success');
            }
            await load();
        } catch (e) {
            fail(e);
        }
    };

    const openEdit = (u: User) => {
        setEditingId(u.id);
        setForm({ ...emptyForm, name: u.name, email: u.email });
        setModalOpen(true);
    };

    const filteredData = filterRole ? data.filter(u => u.role === filterRole) : data;

    const columns: Column<User>[] = [
        { key: 'name', header: 'Full Name' },
        { key: 'email', header: 'Email' },
        {
            key: 'role',
            header: 'Role',
            render: (r) => (
                <Badge variant={r.role === 'HOD' ? 'purple' : r.role === 'TEACHER' ? 'info' : r.role === 'STUDENT' ? 'warning' : 'danger'}>
                    {r.role}
                </Badge>
            )
        },
        {
            key: 'active',
            header: 'Status',
            render: (r) => (
                <Badge variant={r.active ? 'success' : 'default'}>
                    {r.active ? 'Active' : 'Inactive'}
                </Badge>
            )
        },
        {
            key: 'actions',
            header: 'Actions',
            render: (r) => (
                <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => openEdit(r)}>Edit</Button>
                    <Button size="sm" variant="outline" onClick={() => handleToggleActive(r)}>
                        {r.active ? 'Deactivate' : 'Activate'}
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => setDeleteId(r.id)}>Delete</Button>
                </div>
            )
        }
    ];

    return (
        <div>
            <PageHeader
                title="Manage Users"
                subtitle="Add teachers and manage users"
                actions={
                    <Button onClick={() => {
                        setEditingId(null);
                        setForm(emptyForm);
                        setModalOpen(true);
                    }}>
                        + Add Teacher
                    </Button>
                }
            />

            <div className="mb-4 w-64">
                <Select value={filterRole} onChange={e => setFilterRole(e.target.value)}>
                    <option value="">All Roles</option>
                    <option value="TEACHER">Teachers</option>
                    <option value="HOD">HODs</option>
                </Select>
            </div>

            {loading ? <TableSkeleton rows={6} /> : (
                <DataTable columns={columns} data={filteredData} keyField="id" emptyTitle="No users found" />
            )}

            <Modal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title={editingId ? 'Edit User' : 'Add New Teacher'}
                footer={
                    <>
                        <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
                        <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : 'Save'}</Button>
                    </>
                }
            >
                <div className="space-y-4">
                    <Input label="Full Name *" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Rajesh Kumar" />
                    <Input label="Email Address *" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="e.g. rajesh@college.edu" />

                    {!editingId && (
                        <>
                            <Input label="Password * (min 8)" type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
                            <Input label="Employee ID (optional)" value={form.employeeId} onChange={e => setForm({ ...form, employeeId: e.target.value })} placeholder="e.g. EMP001" />
                            <Select label="Department *" value={form.departmentId} onChange={e => setForm({ ...form, departmentId: e.target.value })}>
                                <option value="">Select Department</option>
                                {depts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                            </Select>
                        </>
                    )}
                </div>
            </Modal>

            <ConfirmDialog open={!!deleteId} title="Delete User" message="Are you sure you want to delete this user?" onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
        </div>
    );
}