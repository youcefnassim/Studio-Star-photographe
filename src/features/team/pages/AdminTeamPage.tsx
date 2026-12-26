import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, Send, UserCog, UserPlus, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { Input, Label } from '@/components/ui/FormControls';
import { LuxurySelect, type LuxurySelectOption } from '@/components/ui/LuxurySelect';
import { Modal } from '@/components/ui/Modal';
import {
  fetchAdminTeamMembers,
  fetchMemberRecentAssignments,
  fetchTeamInvitations,
  inviteStudioTeamMember,
  revokeTeamInvitation,
  updateStudioMember,
  type TeamMemberWithProfile,
} from '@/features/team/services/adminTeamService';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { STUDIO_ROLE_LABELS } from '@/lib/permissions/roles';
import type { StudioRole } from '@/types/domain.types';
import { formatDateFr, INVITATION_STATUS_META } from '@/utils/statusLabels';

const ASSIGNABLE_ROLES: StudioRole[] = [
  'admin',
  'manager',
  'photographer',
  'editor',
];

export function AdminTeamPage() {
  const { user, studioRole, refreshAccountContext } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const isOwner = studioRole === 'owner';

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<StudioRole>('photographer');

  const [editingMember, setEditingMember] =
    useState<TeamMemberWithProfile | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<StudioRole>('photographer');
  const [editSpecialty, setEditSpecialty] = useState('');
  const [editActive, setEditActive] = useState(true);

  const [activityMember, setActivityMember] =
    useState<TeamMemberWithProfile | null>(null);

  const membersQuery = useQuery({
    queryKey: ['admin-team-members'],
    queryFn: fetchAdminTeamMembers,
  });

  const invitationsQuery = useQuery({
    queryKey: ['admin-team-invitations'],
    queryFn: fetchTeamInvitations,
  });

  const activityQuery = useQuery({
    queryKey: ['admin-member-activity', activityMember?.id],
    queryFn: () => fetchMemberRecentAssignments(activityMember!.id),
    enabled: Boolean(activityMember?.id),
  });

  const inviteMutation = useMutation({
    mutationFn: inviteStudioTeamMember,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-team-invitations'] });
      setInviteOpen(false);
      setInviteEmail('');
      notify({
        tone: 'success',
        title: 'Invitation envoyée',
        description: res.emailDelivered
          ? 'Email expédié avec succès.'
          : 'Invitation créée (service email non configuré).',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Invitation impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: updateStudioMember,
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({ queryKey: ['admin-team-members'] });
      if (variables.isSelf) {
        await refreshAccountContext();
      }
      setEditingMember(null);
      notify({ tone: 'success', title: 'Informations mises à jour' });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Modification refusée',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: revokeTeamInvitation,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-team-invitations'] });
      notify({ tone: 'info', title: 'Invitation révoquée' });
    },
  });

  const openEdit = (member: TeamMemberWithProfile) => {
    setEditingMember(member);
    setEditFullName(member.profile?.full_name ?? '');
    setEditPhone(member.profile?.phone ?? '');
    setEditRole(member.role);
    setEditSpecialty(member.specialty ?? '');
    setEditActive(member.is_active);
  };

  const roleOptions = useMemo<LuxurySelectOption<StudioRole>[]>(() => {
    const choices: StudioRole[] = isOwner
      ? ['owner', ...ASSIGNABLE_ROLES]
      : ASSIGNABLE_ROLES;
    return choices.map((r) => ({
      value: r,
      label: STUDIO_ROLE_LABELS[r],
    }));
  }, [isOwner]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border-light pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
            Collaborateurs &amp; Droits
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-obsidian">
            Équipe Studio
          </h1>
        </div>

        <Button
          variant="champagne"
          size="sm"
          leftIcon={<UserPlus className="h-4 w-4" />}
          onClick={() => setInviteOpen(true)}
        >
          Inviter un membre
        </Button>
      </div>

      {membersQuery.isLoading && <LoadingState rows={4} />}

      {membersQuery.isError && (
        <ErrorState
          description={
            membersQuery.error instanceof Error
              ? membersQuery.error.message
              : "Impossible de charger l'équipe."
          }
          onRetry={() => void membersQuery.refetch()}
        />
      )}

      {!membersQuery.isLoading && !membersQuery.isError && membersQuery.data && (
        <div className="overflow-x-auto rounded-md border border-border-light bg-white shadow-editorial">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-border-light bg-ivory/70 text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-gray">
              <tr>
                <th className="px-4 py-3.5">Collaborateur</th>
                <th className="px-4 py-3.5">Rôle</th>
                <th className="px-4 py-3.5">Spécialité</th>
                <th className="px-4 py-3.5">Statut</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-light">
              {membersQuery.data.map((member) => {
                const isSelf = member.profile_id === user?.id;
                const isTargetOwner = member.role === 'owner';
                const canModify = isSelf || isOwner || !isTargetOwner;
                return (
                  <tr key={member.id} className="hover:bg-ivory/40">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-obsidian">
                        {member.profile?.full_name || 'Membre'}
                      </p>
                      <p className="text-xs text-stone-gray">
                        {member.profile?.email}
                      </p>
                      {member.profile?.phone && (
                        <p className="text-xs text-stone-gray" dir="ltr">
                          {member.profile.phone}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={isTargetOwner ? 'obsidian' : 'champagne'}>
                        {STUDIO_ROLE_LABELS[member.role]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-obsidian/80">
                      {member.specialty || '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={member.is_active ? 'success' : 'danger'}>
                        {member.is_active ? 'Actif' : 'Désactivé'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          leftIcon={<Activity className="h-3.5 w-3.5" />}
                          onClick={() => setActivityMember(member)}
                        >
                          Activité
                        </Button>
                        {canModify && (
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<UserCog className="h-3.5 w-3.5" />}
                            onClick={() => openEdit(member)}
                          >
                            Modifier
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Invitations en attente */}
      <Card>
        <CardHeader>
          <CardTitle>Invitations Équipe</CardTitle>
          <CardDescription>
            Invitations nominatives envoyées aux photographes, monteurs et managers
          </CardDescription>
        </CardHeader>
        <CardContent>
          {invitationsQuery.isLoading ? (
            <LoadingState rows={2} />
          ) : (invitationsQuery.data ?? []).length === 0 ? (
            <EmptyState
              title="Aucune invitation équipe"
              description="Les invitations en attente ou acceptées apparaîtront ici."
            />
          ) : (
            <ul className="divide-y divide-border-light">
              {(invitationsQuery.data ?? []).map((inv) => {
                const meta = INVITATION_STATUS_META[inv.status];
                return (
                  <li
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-medium text-obsidian">
                        {inv.email} · {STUDIO_ROLE_LABELS[inv.role]}
                      </p>
                      <p className="text-xs text-stone-gray">
                        Expire le {formatDateFr(inv.expires_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      {inv.status === 'pending' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          leftIcon={<XCircle className="h-3.5 w-3.5 text-danger" />}
                          onClick={() => revokeMutation.mutate(inv.id)}
                        >
                          Révoquer
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Modal invitation membre */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Inviter un membre dans l’équipe"
        size="md"
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            inviteMutation.mutate({ email: inviteEmail, role: inviteRole });
          }}
        >
          <div>
            <Label htmlFor="team-invite-email">Email professionnel *</Label>
            <Input
              id="team-invite-email"
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className="mt-1.5"
            />
          </div>

          <div>
            <Label htmlFor="team-invite-role">Rôle attribué *</Label>
            <LuxurySelect
              id="team-invite-role"
              value={inviteRole}
              options={roleOptions}
              onChange={(val) => setInviteRole(val)}
              className="mt-1.5"
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-border-light pt-4">
            <Button variant="outline" onClick={() => setInviteOpen(false)}>
              Annuler
            </Button>
            <Button
              type="submit"
              variant="champagne"
              isLoading={inviteMutation.isPending}
              leftIcon={<Send className="h-3.5 w-3.5" />}
            >
              Envoyer l’invitation
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal modification informations & rôle */}
      <Modal
        open={Boolean(editingMember)}
        onClose={() => setEditingMember(null)}
        title="Modifier les informations"
        size="md"
      >
        {editingMember && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const editingSelf = editingMember.profile_id === user?.id;
              updateMutation.mutate({
                memberId: editingMember.id,
                profileId: editingMember.profile_id,
                fullName: editFullName,
                phone: editPhone || null,
                role: editRole,
                specialty: editSpecialty.trim() || null,
                isActive: editActive,
                isSelf: editingSelf,
              });
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="edit-member-name">Nom complet</Label>
                <Input
                  id="edit-member-name"
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="mt-1.5"
                />
              </div>

              <div>
                <Label htmlFor="edit-member-phone">Téléphone</Label>
                <Input
                  id="edit-member-phone"
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="mt-1.5"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="edit-member-spec">Spécialité</Label>
              <Input
                id="edit-member-spec"
                value={editSpecialty}
                onChange={(e) => setEditSpecialty(e.target.value)}
                className="mt-1.5"
              />
            </div>

            {editingMember.profile_id !== user?.id && (
              <>
                <div>
                  <Label htmlFor="edit-member-role">Rôle</Label>
                  <LuxurySelect
                    id="edit-member-role"
                    value={editRole}
                    options={roleOptions}
                    onChange={(val) => setEditRole(val)}
                    className="mt-1.5"
                  />
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={editActive}
                    onChange={(e) => setEditActive(e.target.checked)}
                    className="accent-champagne"
                  />
                  Membre actif (accès autorisé à la console)
                </label>
              </>
            )}

            <div className="flex justify-end gap-3 border-t border-border-light pt-4">
              <Button variant="outline" onClick={() => setEditingMember(null)}>
                Annuler
              </Button>
              <Button
                type="submit"
                variant="champagne"
                isLoading={updateMutation.isPending}
              >
                Enregistrer
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal activité / affectations */}
      <Modal
        open={Boolean(activityMember)}
        onClose={() => setActivityMember(null)}
        title={`Affectations — ${activityMember?.profile?.full_name || ''}`}
        size="md"
      >
        {activityQuery.isLoading ? (
          <LoadingState rows={3} />
        ) : (activityQuery.data ?? []).length === 0 ? (
          <EmptyState
            title="Aucune affectation récente"
            description="Ce collaborateur n'est encore assigné à aucun événement."
          />
        ) : (
          <ul className="divide-y divide-border-light text-sm">
            {(activityQuery.data ?? []).map((item) => (
              <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                <p className="font-semibold text-obsidian">
                  {item.event?.title || 'Événement'}
                </p>
                <p className="text-xs text-stone-gray">
                  {item.assignment_role} ·{' '}
                  {formatDateFr(item.event?.event_date)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}

