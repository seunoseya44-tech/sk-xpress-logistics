import { useState } from 'react';

import { Badge, Banner, Button, Card, Choice, EmptyState, Field, ListRow, Loading, Screen, SectionTitle, Stack } from '@/components/ui';
import { confirm } from '@/lib/confirm';
import { displayPhone, isValidNigerianPhone } from '@/lib/phone';
import { errorMessage, supabase } from '@/lib/supabase';
import type { Profile, Role } from '@/lib/types';
import { useQuery } from '@/lib/use-query';

type Filter = 'all' | Role;

const roleLabel: Record<Role, string> = { customer: 'Customer / bike holder', rider: 'Dispatch rider', admin: 'Admin' };

export default function AdminUsers() {
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('customer');
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<Profile | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const { data, loading, reload, refreshing, refresh } = useQuery(async () => {
    let q = supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(500);
    if (filter !== 'all') q = q.eq('role', filter);
    const res = await q;
    return { data: (res.data as Profile[]) ?? [], error: res.error };
  }, [filter]);

  async function createUser() {
    setMsg(null);
    if (name.trim().length < 2) return setMsg({ tone: 'danger', text: 'Enter a full name' });
    if (!isValidNigerianPhone(phone)) return setMsg({ tone: 'danger', text: 'Enter a valid Nigerian phone number' });
    if (password.length < 6) return setMsg({ tone: 'danger', text: 'Password must be at least 6 characters' });
    setBusy(true);
    const { error } = await supabase.functions.invoke('admin-create-user', {
      body: { full_name: name.trim(), phone, password, role },
    });
    setBusy(false);
    if (error) return setMsg({ tone: 'danger', text: await errorMessage(error) });
    setMsg({ tone: 'success', text: `Account created. Share the phone number and password with ${name.trim().split(' ')[0]}.` });
    setName('');
    setPhone('');
    setPassword('');
    reload();
  }

  function openUser(p: Profile) {
    setMsg(null);
    setNewPassword('');
    setSelected(selected?.id === p.id ? null : p);
  }

  async function resetPassword(p: Profile) {
    setMsg(null);
    if (newPassword.length < 6) return setMsg({ tone: 'danger', text: 'New password must be at least 6 characters' });
    if (!(await confirm(`Reset ${p.full_name}'s password?`, 'Their old password will stop working.', 'Reset password'))) return;
    setResetBusy(true);
    const { error } = await supabase.functions.invoke('admin-reset-password', { body: { user_id: p.id, password: newPassword } });
    setResetBusy(false);
    if (error) return setMsg({ tone: 'danger', text: await errorMessage(error) });
    setMsg({ tone: 'success', text: `Password reset. Send ${p.full_name.split(' ')[0]} the new password: they sign in with ${displayPhone(p.phone)} and it.` });
    setNewPassword('');
    setSelected(null);
  }

  async function toggleActive(p: Profile) {
    const action = p.is_active ? 'Deactivate' : 'Reactivate';
    if (!(await confirm(`${action} ${p.full_name}?`, p.is_active ? 'They will lose access to role features.' : 'They will regain access.', action))) return;
    const { error } = await supabase.from('profiles').update({ is_active: !p.is_active }).eq('id', p.id);
    if (error) setMsg({ tone: 'danger', text: await errorMessage(error) });
    setSelected(null);
    reload();
  }

  const term = search.trim().toLowerCase();
  const rows = (data ?? []).filter((p) => !term || p.full_name.toLowerCase().includes(term) || (p.phone ?? '').includes(term.replace(/^0/, '')));

  return (
    <Screen edges={[]} refreshing={refreshing} onRefresh={refresh}>
      {showForm ? (
        <Card>
          <Stack>
            <SectionTitle title="New account" action={<Button title="Close" size="sm" variant="ghost" onPress={() => setShowForm(false)} />} />
            <Field label="Full name" value={name} onChangeText={setName} />
            <Field label="Phone number" keyboardType="phone-pad" placeholder="0803 123 4567" value={phone} onChangeText={setPhone} />
            <Field label="Starting password" value={password} onChangeText={setPassword} hint="They can sign in with phone number + this password." />
            <Choice<Role> label="Role" options={(Object.keys(roleLabel) as Role[]).map((r) => ({ value: r, label: roleLabel[r] }))} value={role} onChange={setRole} />
            <Button title="Create account" onPress={createUser} loading={busy} />
          </Stack>
        </Card>
      ) : (
        <Button title="Add user" icon="person-add-outline" onPress={() => setShowForm(true)} />
      )}
      {msg ? <Banner tone={msg.tone} message={msg.text} /> : null}

      <Field label="Search" placeholder="Name or phone" value={search} onChangeText={setSearch} />
      <Choice<Filter>
        options={[
          { value: 'all', label: 'All' },
          { value: 'customer', label: 'Customers' },
          { value: 'rider', label: 'Riders' },
          { value: 'admin', label: 'Admins' },
        ]}
        value={filter}
        onChange={setFilter}
      />

      {loading ? (
        <Loading />
      ) : rows.length ? (
        rows.map((p) => (
          <Stack key={p.id} gap={8}>
            <ListRow
              icon={p.role === 'rider' ? 'bicycle-outline' : p.role === 'admin' ? 'shield-checkmark-outline' : 'person-outline'}
              title={p.full_name || 'No name'}
              subtitle={`${displayPhone(p.phone)} · ${roleLabel[p.role]}`}
              right={<Badge label={p.is_active ? 'Active' : 'Inactive'} tone={p.is_active ? 'success' : 'neutral'} />}
              onPress={() => openUser(p)}
            />
            {selected?.id === p.id ? (
              <Card>
                <Stack>
                  <SectionTitle title={`Manage ${p.full_name.split(' ')[0] || 'user'}`} action={<Button title="Close" size="sm" variant="ghost" onPress={() => setSelected(null)} />} />
                  <Field
                    label="New password"
                    value={newPassword}
                    onChangeText={setNewPassword}
                    autoCapitalize="none"
                    hint="For someone who forgot their password. At least 6 characters."
                  />
                  <Button title="Reset password" icon="key-outline" onPress={() => resetPassword(p)} loading={resetBusy} />
                  <Button
                    title={p.is_active ? 'Deactivate account' : 'Reactivate account'}
                    variant={p.is_active ? 'danger' : 'secondary'}
                    onPress={() => toggleActive(p)}
                  />
                </Stack>
              </Card>
            ) : null}
          </Stack>
        ))
      ) : (
        <EmptyState icon="people-outline" title="No users found" />
      )}
    </Screen>
  );
}
