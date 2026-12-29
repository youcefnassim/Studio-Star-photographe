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
import { useI18n } from '@/hooks/useI18n';
import { useToast } from '@/hooks/useToast';
import { nonEmptyTextSchema, phoneSchema } from '@/lib/validation/common';

const profileSchema = z.object({
  full_name: nonEmptyTextSchema('Votre nom complet', 120),
  phone: phoneSchema.optional().or(z.literal('')),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export function ClientProfilePage() {
  const { user, profile, clientMemberships, refreshAccountContext } = useAuth();
  const { t } = useI18n();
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
        title: t.client.profileSavedTitle,
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Error',
      });
    },
  });

  return (
    <div className="space-y-8">
      <div className="border-b border-border-light pb-5">
        <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
          {t.client.profileKicker}
        </p>
        <h1 className="mt-1 font-display text-3xl font-medium text-obsidian sm:text-4xl">
          {t.client.profileTitle}
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t.client.personalInfoTitle}</CardTitle>
            <CardDescription>
              {t.client.loginEmailLabel}{' '}
              <strong dir="ltr">{profile?.email ?? user?.email}</strong>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit((vals) => updateMutation.mutate(vals))}
              className="space-y-4"
              noValidate
            >
              <div>
                <Label htmlFor="cp-fullname">{t.client.fullNameLabel}</Label>
                <Input
                  id="cp-fullname"
                  className="mt-1.5"
                  {...register('full_name')}
                />
                <FieldError message={errors.full_name?.message} />
              </div>

              <div>
                <Label htmlFor="cp-phone">{t.client.phoneLabel}</Label>
                <Input
                  id="cp-phone"
                  type="tel"
                  dir="ltr"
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
                {t.client.saveProfileBtn}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="inline-flex items-center gap-2">
              <Users className="h-4 w-4 text-champagne-deep" />
              {t.client.coupleDossierTitle}
            </CardTitle>
            <CardDescription>{t.client.coupleDossierDesc}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {clientMemberships.map((m) => (
                <Badge key={m.clientId} tone="champagne">
                  {m.coupleTitle}
                </Badge>
              ))}
            </div>

            {partnersQuery.isError ? (
              <p className="rounded-sm border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
                {partnersQuery.error instanceof Error
                  ? partnersQuery.error.message
                  : t.common.errorTitle}
              </p>
            ) : (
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
                      <p dir="ltr" className="text-xs text-stone-gray">
                        {partner.email}
                      </p>
                    </div>
                    <Badge tone="ivory">
                      {t.statuses.relationship[partner.relationship]}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

