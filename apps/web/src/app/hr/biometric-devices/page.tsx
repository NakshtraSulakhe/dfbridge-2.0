'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Card, CardContent, Input, PageHeader, StatCard } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function BiometricDevicesPage() {
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const [devForm, setDevForm] = useState({
    name: '',
    model: 'DS-K1T343EFWX',
    ipAddress: '',
    port: 80,
    username: 'admin',
    password: '',
    location: '',
  });

  const devQuery = useQuery({
    queryKey: ['hrms', 'biometric', 'devices'],
    queryFn: () => apiFetch<Array<Record<string, unknown>>>('/hrms/biometric-devices'),
    enabled: !!user,
  });

  const dashQuery = useQuery({
    queryKey: ['hrms', 'biometric', 'dashboard'],
    queryFn: () => apiFetch<Record<string, unknown>>('/hrms/biometric-devices/dashboard'),
    enabled: !!user,
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiFetch('/hrms/biometric-devices', {
        method: 'POST',
        body: JSON.stringify(devForm),
      }),
    onSuccess: () => {
      setDevForm({ ...devForm, name: '', ipAddress: '', password: '' });
      qc.invalidateQueries({ queryKey: ['hrms', 'biometric'] });
    },
  });

  if (auth.isLoading) return <LoadingState />;
  if (!user) return null;

  const d = dashQuery.data;

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="Biometric Devices (Hikvision)"
          subtitle="Manage DS-K1T343EFWX terminals, encrypted credentials, and sync health"
        />

        {d && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <StatCard label="Devices" value={Number(d.totalDevices ?? 0)} accentColor="primary" />
            <StatCard label="Online" value={Number(d.onlineDevices ?? 0)} accentColor="accent" />
            <StatCard label="Offline" value={Number(d.offlineDevices ?? 0)} accentColor="secondary" />
            <StatCard label="Events Today" value={Number(d.eventsToday ?? 0)} accentColor="accent" />
            <StatCard label="Unmapped" value={Number(d.unmappedUsers ?? 0)} accentColor="secondary" />
            <StatCard label="Duplicates" value={Number(d.duplicateEvents ?? 0)} accentColor="primary" />
          </div>
        )}

        <Card>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createMut.mutate();
              }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 items-end"
            >
              <Input
                required
                label="Device Name *"
                placeholder="Main Lobby Terminal"
                value={devForm.name}
                onChange={(e) => setDevForm({ ...devForm, name: e.target.value })}
              />
              <Input
                required
                label="IP Address *"
                placeholder="192.168.1.100"
                value={devForm.ipAddress}
                onChange={(e) => setDevForm({ ...devForm, ipAddress: e.target.value })}
              />
              <Input
                required
                type="password"
                label="Device Password *"
                placeholder="Terminal admin password"
                value={devForm.password}
                onChange={(e) => setDevForm({ ...devForm, password: e.target.value })}
              />
              <Input
                label="Location"
                placeholder="Floor / Entrance"
                value={devForm.location}
                onChange={(e) => setDevForm({ ...devForm, location: e.target.value })}
              />
              <Input
                label="Model"
                placeholder="DS-K1T343EFWX"
                value={devForm.model}
                onChange={(e) => setDevForm({ ...devForm, model: e.target.value })}
              />
              <Button type="submit" disabled={createMut.isPending} className="w-full">
                Register Device
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="ft-table-wrap">
          <div className="overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Model</th>
                  <th>IP:Port</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Last Sync</th>
                </tr>
              </thead>
              <tbody>
                {devQuery.data?.map((dev) => (
                  <tr key={String(dev.id)}>
                    <td className="font-semibold">{String(dev.name)}</td>
                    <td className="font-mono text-[11px]">{String(dev.model)}</td>
                    <td className="font-mono text-[11px]">
                      {String(dev.ipAddress)}:{String(dev.port)}
                    </td>
                    <td>{String(dev.location || '—')}</td>
                    <td>
                      <Badge variant={dev.connectionStatus === 'ONLINE' ? 'success' : 'warning'}>
                        {String(dev.connectionStatus || 'UNKNOWN')}
                      </Badge>
                    </td>
                    <td className="text-[11px] text-[var(--ft-text-muted)]">
                      {dev.lastSyncAt ? String(dev.lastSyncAt) : 'Never'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
