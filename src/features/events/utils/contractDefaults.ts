export interface ServiceContractData {
  clientName: string;
  clientAddress: string;
  eventNature: string;
  eventDate: string;
  timeFrom: string;
  timeTo: string;
  shootingVenues: string;
  photoCount: string;
  videoMinutes: string;
  includeDrone: boolean;
  deliveryMode: string;
  deliveryWeeks: string;
  totalAmountDzd: string;
  depositAmountDzd: string;
  cancellationDays: string;
  signedAtDate: string;
}

export function createDefaultContractData(
  overrides?: Partial<ServiceContractData>,
): ServiceContractData {
  const todayIso = new Date().toISOString().slice(0, 10);
  return {
    clientName: '',
    clientAddress: '',
    eventNature: '',
    eventDate: '',
    timeFrom: '',
    timeTo: '',
    shootingVenues: '',
    photoCount: '450',
    videoMinutes: '15',
    includeDrone: true,
    deliveryMode:
      'Lien de téléchargement sécurisé (Espace Privé) ou support physique (Clé USB, Album photo)',
    deliveryWeeks: '4',
    totalAmountDzd: '',
    depositAmountDzd: '',
    cancellationDays: '15',
    signedAtDate: todayIso,
    ...overrides,
  };
}

