import photostarLogo from '@/assets/brand/photostar-logo.jpg';
import { WhatsAppIcon } from '@/components/ui/SocialIcons';
import type { ServiceContractData } from '@/features/events/utils/contractDefaults';
import { formatPriceDZD } from '@/utils/format';

function BlankLine({ className = 'w-36 sm:w-48' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block max-w-full border-b border-obsidian/55 align-baseline ${className}`}
    >
      &nbsp;
    </span>
  );
}

function formatDisplayDate(value: string): string | null {
  if (!value) return null;
  const parsed = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('fr-DZ', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function formatDzdValue(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const numeric = Number(trimmed);
  if (Number.isFinite(numeric) && numeric >= 0) {
    return `${formatPriceDZD(numeric, 'fr').replace(/\sDA$/, '')} DZD`;
  }
  return `${trimmed} DZD`;
}

export function ServiceContractDocument({
  data,
  clientSignature,
  printable = true,
}: {
  data: ServiceContractData;
  clientSignature?: { name: string; signedAt: string } | null;
  printable?: boolean;
}) {
  const totalNum = Number(data.totalAmountDzd);
  const depositNum = Number(data.depositAmountDzd);
  const hasBalance =
    data.totalAmountDzd.trim() !== '' &&
    data.depositAmountDzd.trim() !== '' &&
    Number.isFinite(totalNum) &&
    Number.isFinite(depositNum);
  const remainingNum = hasBalance ? Math.max(0, totalNum - depositNum) : null;

  return (
    <article
      id={printable ? 'photostar-printable-contract' : undefined}
      dir="ltr"
      className="relative mx-auto w-full max-w-[820px] overflow-x-hidden rounded-sm border border-border-light bg-[#FDFBF7] p-4 text-obsidian shadow-editorial sm:p-10 print:max-w-none print:overflow-visible print:rounded-none print:border-0 print:bg-white print:p-2 print:shadow-none"
    >
      {/* Filigrane logo Studio Photostar en arrière-plan */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden print:fixed print:inset-0"
      >
        <img
          src={photostarLogo}
          alt=""
          className="h-72 w-72 rounded-full object-cover opacity-[0.09] mix-blend-multiply select-none sm:h-[420px] sm:w-[420px] print:h-[400px] print:w-[400px] print:opacity-[0.08]"
        />
      </div>

      <div className="relative z-10 space-y-5 text-xs leading-relaxed sm:text-[14px] print:space-y-2.5 print:text-[11.5px] print:leading-[1.42]">
        {/* En-tête officiel */}
        <header className="border-b border-champagne/40 pb-5 print:break-inside-avoid print:pb-3">
          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row sm:items-start sm:gap-4 print:flex-row print:items-start">
            <div className="min-w-0 text-center sm:text-left print:text-left">
              <h1 className="font-display text-lg font-bold tracking-wide uppercase text-obsidian sm:text-[26px] print:text-[20px]">
                CONTRAT DE PRESTATION DE SERVICE AUDIOVISUEL
              </h1>
              <p className="mt-1 font-display text-base font-medium tracking-wide text-champagne-deep sm:text-xl print:mt-0.5 print:text-[15px]">
                Photographie, Vidéographie et Drone
              </p>
            </div>
            <div className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-champagne/50 bg-black p-1 print:h-14 print:w-20">
              <img
                src={photostarLogo}
                alt="Photo Star"
                className="h-full w-full object-contain"
              />
            </div>
          </div>

          <div className="mt-4 grid gap-3 rounded-sm border border-border-light bg-white/80 p-3.5 sm:grid-cols-2 print:mt-2.5 print:grid-cols-2 print:p-2.5">
            <div>
              <p className="text-xs font-semibold tracking-[0.12em] uppercase text-stone-gray">
                Le Prestataire
              </p>
              <p className="mt-0.5 font-display text-lg font-bold text-[#9F3A38]">
                PHOTOSTAR
              </p>
              <p className="text-xs text-obsidian/80">
                Adresse : Maghnia, Wilaya de Tlemcen, Algérie
              </p>
              <p className="mt-1 inline-flex flex-wrap items-center gap-2 text-xs font-semibold text-obsidian">
                <span>0771000405</span>
                <WhatsAppIcon className="h-3.5 w-3.5 text-[#25D366]" />
                <span>0770352605</span>
              </p>
            </div>

            <div className="min-w-0 border-t border-border-light pt-3 sm:border-s sm:border-t-0 sm:ps-4 sm:pt-0">
              <p className="text-xs font-semibold tracking-[0.12em] uppercase text-stone-gray">
                Le Client
              </p>
              <p className="mt-0.5 break-words font-semibold text-obsidian">
                {data.clientName.trim() || <BlankLine className="w-full max-w-[240px]" />}
              </p>
              <p className="mt-1 break-words text-xs text-obsidian/80">
                <span className="font-medium">Adresse :</span>{' '}
                {data.clientAddress.trim() || <BlankLine className="w-full max-w-[190px]" />}
              </p>
            </div>
          </div>
        </header>

        {/* Corps du contrat */}
        <section className="space-y-3 print:break-inside-avoid print:space-y-2">
          <h2 className="font-display text-base font-bold tracking-[0.08em] uppercase text-obsidian print:text-sm">
            Il a été convenu et arrêté ce qui suit
          </h2>
          <p>
            Le présent contrat a pour objet de définir les conditions dans lesquelles
            le Prestataire (<strong>PHOTOSTAR</strong>) s’engage à réaliser pour le
            compte du Client les prestations de services audiovisuels détaillées
            ci-après (photographie, vidéographie, prises de vue aériennes).
          </p>

          <div className="grid gap-2 rounded-sm border border-border-light bg-white/60 p-3.5 sm:grid-cols-2 print:grid-cols-2 print:p-2.5">
            <p>
              <strong className="uppercase text-[11px] tracking-wider text-stone-gray">
                Nature de l’événement :{' '}
              </strong>
              <span className="font-medium text-obsidian">
                {data.eventNature.trim() ||
                  '(Mariage, Événement d’entreprise, Publicité, etc.)'}
              </span>
            </p>
            <p className="min-w-0 break-words">
              <strong className="uppercase text-[11px] tracking-wider text-stone-gray">
                Date de la prestation :{' '}
              </strong>
              <span className="font-medium text-obsidian">
                {formatDisplayDate(data.eventDate) ?? <BlankLine className="w-32" />}
              </span>
            </p>
            <p className="min-w-0 break-words">
              <strong className="uppercase text-[11px] tracking-wider text-stone-gray">
                Horaires de présence :{' '}
              </strong>
              <span className="font-medium text-obsidian">
                De {data.timeFrom || '____'} à {data.timeTo || '____'}
              </span>
            </p>
            <p className="min-w-0 break-words">
              <strong className="uppercase text-[11px] tracking-wider text-stone-gray">
                Lieux de tournage / shooting :{' '}
              </strong>
              <span className="font-medium text-obsidian">
                {data.shootingVenues.trim() || <BlankLine className="w-40" />}
              </span>
            </p>
          </div>
        </section>

        {/* Livrables */}
        <section className="space-y-2 print:break-inside-avoid print:space-y-1">
          <h3 className="font-display text-base font-bold text-obsidian print:text-sm">
            Engagements &amp; Livrables
          </h3>
          <p>Le Prestataire s’engage à livrer au Client les éléments suivants :</p>
          <ul className="list-disc space-y-1.5 ps-5 print:space-y-0.5">
            <li>
              <strong>Photographie :</strong>{' '}
              <span className="font-semibold">
                {data.photoCount.trim() || '____'}
              </span>{' '}
              photos post-traitées en haute résolution.
            </li>
            <li>
              <strong>Vidéographie :</strong> Un film monté d’une durée de{' '}
              <span className="font-semibold">
                {data.videoMinutes.trim() || '____'}
              </span>{' '}
              minutes (incluant étalonnage et mixage audio).
            </li>
            <li>
              <strong>Drone :</strong>{' '}
              {data.includeDrone
                ? 'Intégration de plans aériens dans la vidéo finale (inclus).'
                : 'Non inclus dans la présente prestation.'}
            </li>
            <li>
              <strong>Mode de livraison :</strong> {data.deliveryMode}
            </li>
            <li>
              <strong>Délai :</strong> Les livrables seront remis au Client dans un
              délai de{' '}
              <span className="font-semibold">
                {data.deliveryWeeks.trim() || '____'}
              </span>{' '}
              semaines.
            </li>
          </ul>
        </section>

        {/* Conditions Drone */}
        <section className="space-y-1.5 print:break-inside-avoid print:space-y-1">
          <h3 className="font-display text-base font-bold text-obsidian print:text-sm">
            Conditions Spécifiques aux Prises de Vue par Drone
          </h3>
          <p>
            Le vol est conditionné par des conditions météorologiques favorables
            (absence de vents forts, de pluie, etc.). Le Prestataire opère dans le
            respect de la réglementation algérienne en vigueur concernant
            l’utilisation de drones. Si le lieu de l’événement nécessite des
            autorisations de vol spécifiques, le Client s’engage à faciliter les
            démarches ou à fournir les accords des propriétaires des lieux.
          </p>
        </section>

        {/* Conditions Financières */}
        <section className="space-y-1.5 print:break-inside-avoid print:space-y-1">
          <h3 className="font-display text-base font-bold text-obsidian print:text-sm">
            Conditions Financières
          </h3>
          <ul className="list-disc space-y-1 ps-5 print:space-y-0.5">
            <li>
              <strong>Montant total de la prestation :</strong>{' '}
              <span className="font-semibold">
                {formatDzdValue(data.totalAmountDzd) ?? (
                  <>
                    <BlankLine className="w-24" /> DZD
                  </>
                )}
              </span>
            </li>
            <li>
              <strong>Acompte :</strong> Un acompte non remboursable de{' '}
              <span className="font-semibold">
                {formatDzdValue(data.depositAmountDzd) ?? (
                  <>
                    <BlankLine className="w-24" /> DZD
                  </>
                )}
              </span>{' '}
              est exigé à la signature de ce contrat pour réserver définitivement la
              date.
              {remainingNum !== null && (
                <span>
                  {' '}
                  Le solde restant de{' '}
                  <strong>{formatDzdValue(String(remainingNum))}</strong> devra être
                  réglé au plus tard le jour de la prestation ou à la livraison.
                </span>
              )}
              {remainingNum === null && (
                <span>
                  {' '}
                  Le solde devra être réglé au plus tard le jour de la prestation ou
                  à la livraison.
                </span>
              )}
            </li>
            <li>
              <strong>Frais supplémentaires :</strong> Tout déplacement hors de la zone
              de Maghnia ou toute heure supplémentaire fera l’objet d’une facturation
              complémentaire convenue entre les parties.
            </li>
          </ul>
        </section>

        {/* Annulation & Force Majeure */}
        <section className="space-y-1.5 print:break-inside-avoid print:space-y-1">
          <h3 className="font-display text-base font-bold text-obsidian print:text-sm">
            Annulation et Force Majeure
          </h3>
          <p>
            <strong>Annulation par le Client :</strong> En cas d’annulation par le
            Client moins de{' '}
            <span className="font-semibold">
              {data.cancellationDays.trim() || '____'}
            </span>{' '}
            jours avant l’événement, l’acompte versé demeure acquis au Prestataire.
          </p>
          <p>
            <strong>Annulation par le Prestataire :</strong> En cas de force majeure
            (maladie grave, accident) empêchant le Prestataire d’assurer la
            prestation, l’acompte sera intégralement remboursé au Client sans
            qu’aucune autre indemnité ne puisse être réclamée.
          </p>
        </section>

        {/* Droits d'auteur & Droit à l'image */}
        <section className="space-y-1.5 print:break-inside-avoid print:space-y-1">
          <h3 className="font-display text-base font-bold text-obsidian print:text-sm">
            Droits d’Auteur et Droit à l’Image
          </h3>
          <p>
            <strong>Propriété intellectuelle :</strong> Les photographies et vidéos
            restent la propriété intellectuelle du Prestataire. Le Client bénéficie
            d’un droit d’utilisation personnelle et non commerciale.
          </p>
          <p>
            <strong>Promotion :</strong> Le Client autorise le Prestataire à utiliser
            certaines images ou extraits vidéo pour la promotion de son activité
            professionnelle (portfolio, réseaux sociaux, site web), sauf demande
            écrite de confidentialité formulée par le Client avant l’événement.
          </p>
        </section>

        {/* Signatures */}
        <footer className="border-t border-champagne/40 pt-5 print:break-inside-avoid print:pt-3">
          <p className="font-medium text-obsidian">
            Fait à Maghnia, le{' '}
            <span className="font-semibold">
              {formatDisplayDate(data.signedAtDate) ?? <BlankLine className="w-32" />}
            </span>{' '}
            (en deux exemplaires originaux).
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-8 print:mt-3 print:gap-6">
            <div className="flex flex-col justify-between">
              <p className="font-display text-xs font-bold text-obsidian sm:text-base print:text-sm">
                Signature du Prestataire
              </p>
              <div className="mt-2 flex h-20 items-center justify-center rounded-sm border border-dashed border-border-light bg-white/70 p-2 text-center sm:h-24 print:mt-1.5 print:h-16">
                <span className="font-display text-[11px] tracking-[0.14em] uppercase text-champagne-deep sm:text-sm sm:tracking-[0.18em]">
                  PHOTOSTAR · MAGHNIA
                </span>
              </div>
            </div>
            <div className="flex flex-col justify-between">
              <p className="font-display text-xs font-bold text-obsidian sm:text-base print:text-sm">
                Signature du Client
              </p>
              <div className="mt-2 flex h-20 flex-col items-center justify-center rounded-sm border border-dashed border-border-light bg-white/70 p-2 text-center sm:h-24 print:mt-1.5 print:h-16">
                {clientSignature ? (
                  <>
                    <span className="font-display text-sm font-semibold italic text-obsidian">
                      {clientSignature.name}
                    </span>
                    <span className="mt-0.5 text-[10px] text-success">
                      Signé électroniquement · {formatDisplayDate(clientSignature.signedAt)}
                    </span>
                  </>
                ) : (
                  <span className="text-[11px] text-stone-gray">
                    « Lu et approuvé »
                  </span>
                )}
              </div>
            </div>
          </div>
        </footer>
      </div>
    </article>
  );
}

