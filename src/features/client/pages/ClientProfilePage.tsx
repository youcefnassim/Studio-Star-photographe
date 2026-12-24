import { useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { FieldError, Input, Label } from '@/components/ui/FormControls';
import {
  fetchCouplePartners,
  updateMyClientProfile,
} from '@/features/client/services/clientPortalService';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { nonEmptyTextSchema, phoneSchema } from '@/lib/validation/common';
import { CLIENT_RELATIONSHIP_LABELS } from '@/utils/statusLabels';

const profileSchema = z.object({
  full_name: nonEmptyTextSchema('Votre nom complet', 120),
  phone: phoneSchema.optional().or(z.literal('')),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export function ClientProfilePage() {
  const { user, profile, clientMemberships, refreshAccountContext } = useAuth();
  const { notify } = useToast();

  const clientIds = clientMemberships.map((m) => m.clientId);

  const partnersQuery = useQuery({
    queryKey: ['client-couple-partners', clientIds.join(',')],
    queryFn: () => fetchCouplePartners(clientIds),
    enabled: clientIds.length > 0,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: profile?.full_name ?? '',
      phone: profile?.phone ?? '',
    },
  });

  useEffect(() => {
    if (profile) {
      reset({
        full_name: profile.full_name,
        phone: profile.phone ?? '',
      });
    }
  }, [profile, reset]);

  const updateMutation = useMutation({
    mutationFn: (vals: ProfileFormValues) =>
      updateMyClientProfile({
        profileId: user?.id ?? '',
        fullName: vals.full_name,
        phone: vals.phone || null,
      }),
    onSuccess: async () => {
      await refreshAccountContext();
      notify({
        tone: 'success',
        title: 'Profil mis à jour',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Mise à jour impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  return (
    <div className="space-y-8">
      <div className="border-b border-border-light pb-5">
        <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
          Compte Personnel
        </p>
        <h1 className="mt-1 font-display text-3xl font-medium text-obsidian sm:text-4xl">
          Mon Profil &amp; Dossier Couple
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Informations personnelles</CardTitle>
            <CardDescription>
              Adresse email de connexion : <strong>{profile?.email ?? user?.email}</strong>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit((vals) => updateMutation.mutate(vals))}
              className="space-y-4"
              noValidate
            >
              <div>
                <Label htmlFor="cp-fullname">Nom et prénom *</Label>
                <Input
                  id="cp-fullname"
                  className="mt-1.5"
                  {...register('full_name')}
                />
                <FieldError message={errors.full_name?.message} />
              </div>

              <div>
                <Label htmlFor="cp-phone">Téléphone</Label>
                <Input
                  id="cp-phone"
                  type="tel"
                  className="mt-1.5"
                  {...register('phone')}
                />
                <FieldError message={errors.phone?.message} />
              </div>

              <Button
                type="submit"
                variant="champagne"
                isLoading={updateMutation.isPending}
              >
                Enregistrer mon profil
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="inline-flex items-center gap-2">
              <Users className="h-4 w-4 text-champagne-deep" />
              Dossier Couple &amp; Partenaires
            </CardTitle>
            <CardDescription>
              Comptes autorisés à consulter ce même espace privé
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {clientMemberships.map((m) => (
                <Badge key={m.clientId} tone="champagne">
                  {m.coupleTitle}
                </Badge>
              ))}
            </div>

            <ul className="divide-y divide-border-light text-sm">
              {(partnersQuery.data ?? []).map((partner) => (
                <li
                  key={partner.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="font-semibold text-obsidian">
                      {partner.fullName}
                    </p>
                    <p className="text-xs text-stone-gray">{partner.email}</p>
                  </div>
                  <Badge tone="ivory">
                    {CLIENT_RELATIONSHIP_LABELS[partner.relationship]}
                  </Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

