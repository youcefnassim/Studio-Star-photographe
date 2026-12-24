export type StudioRole =
  | 'owner'
  | 'admin'
  | 'manager'
  | 'photographer'
  | 'editor';

export type BookingStatus =
  | 'pending'
  | 'contacted'
  | 'confirmed'
  | 'rejected'
  | 'cancelled';

export type EventStatus =
  | 'planned'
  | 'in_progress'
  | 'editing'
  | 'published'
  | 'completed'
  | 'cancelled';

export type AlbumStatus = 'draft' | 'published' | 'archived';

export type MediaType = 'photo' | 'video';

export type MediaProcessingStatus =
  | 'uploading'
  | 'processing'
  | 'ready'
  | 'failed'
  | 'archived';

export type PaymentMethod = 'cash' | 'bank_transfer' | 'ccp' | 'other';

export type PaymentStatus = 'pending' | 'paid' | 'cancelled' | 'refunded';

export type NotificationType =
  | 'invitation_received'
  | 'album_published'
  | 'new_photos'
  | 'video_available'
  | 'payment_recorded'
  | 'event_updated';

export type InvitationStatus = 'pending' | 'accepted' | 'revoked' | 'expired';

export type ClientUserRelationship = 'primary' | 'partner' | 'family';

export type SpaceKind = 'public' | 'client' | 'admin';

