export type Role = "MEMBER" | "OPERATOR" | "ADMIN";
export type UserStatus = "ACTIVE" | "FLAGGED" | "SUSPENDED";
export type ItemCondition = "NEW" | "LIKE_NEW" | "USED_FAIR";
export type TransactionType = "SALE" | "RENT" | "EXCHANGE" | "FREE";
export type ListingStatus =
  | "ACTIVE"
  | "RESERVED"
  | "UNAVAILABLE"
  | "ARCHIVED"
  | "REMOVED_BY_MOD";
export type TransactionStatus =
  | "REQUESTED"
  | "ACCEPTED"
  | "REJECTED"
  | "IN_MEETING"
  | "COMPLETION_PENDING"
  | "COMPLETED"
  | "CANCELLED"
  | "DISPUTED";
export type MessageDeliveryStatus = "SENT" | "DELIVERED" | "READ";
export type NotificationType =
  | "NEW_REQUEST"
  | "REQUEST_ACCEPTED"
  | "REQUEST_REJECTED"
  | "NEW_MESSAGE"
  | "STATUS_CHANGED"
  | "MODERATION_ACTION";
export type ReportCategory =
  | "PROHIBITED_ITEM"
  | "SUSPECTED_FRAUD"
  | "HARASSMENT"
  | "NO_SHOW";
export type ReportStatus =
  | "PENDING"
  | "UNDER_REVIEW"
  | "RESOLVED"
  | "DISMISSED";
export type ModerationAction =
  | "DISMISS"
  | "REMOVE_LISTING"
  | "FLAG_USER"
  | "SUSPEND_USER";

export interface ApiSuccessResponse<T = undefined> {
  success: true;
  message: string;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  errors?: Record<string, string[] | string | unknown>;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface UserSummary {
  id: string;
  fullName: string;
  areaName?: string | null;
  status?: UserStatus;
}

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  role: Role;
  status: UserStatus;
  isVerified: boolean;
  areaName: string | null;
  searchRadiusKm: number;
  hasLocation?: boolean;
  createdAt?: string;
}

export interface DashboardSummary {
  activeListingsCount: number;
  reservedListingsCount: number;
  pendingIncomingRequestsCount: number;
  pendingOutgoingRequestsCount: number;
  activeTransactionsCount: number;
  unreadNotificationsCount: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
}

export interface ListingImage {
  id: string;
  imageUrl: string;
  displayOrder: number;
}

export interface Listing {
  id: string;
  ownerId: string;
  categoryId: string;
  title: string;
  description: string;
  condition: ItemCondition;
  transactionType: TransactionType;
  status: ListingStatus;
  price: number | string | null;
  pricePerDay: number | string | null;
  maxRentalDays: number | null;
  desiredExchangeInfo: string | null;
  areaName: string | null;
  distanceKm?: number | null;
  images: ListingImage[];
  category?: Category;
  owner?: UserSummary;
  createdAt: string;
  updatedAt?: string;
}

export interface TransactionAuditLog {
  id: string;
  transactionId: string;
  triggeringUserId: string;
  previousStatus: TransactionStatus | null;
  newStatus: TransactionStatus;
  note: string | null;
  createdAt: string;
  triggeringUser?: { id: string; fullName: string };
}

export interface Transaction {
  id: string;
  listingId: string;
  ownerId: string;
  requesterId: string;
  offeredListingId: string | null;
  status: TransactionStatus;
  proposedRentalDays: number | null;
  rentalStartDate: string | null;
  rentalEndDate: string | null;
  cashAgreementNote: string | null;
  rejectionReason: string | null;
  meetingLocation: string | null;
  meetingScheduledAt: string | null;
  ownerConfirmedAt: string | null;
  requesterConfirmedAt: string | null;
  autoCompleteAt: string | null;
  roomClosedAt: string | null;
  createdAt: string;
  updatedAt: string;
  listing?: Listing;
  offeredListing?: Listing | null;
  owner?: UserSummary;
  requester?: UserSummary;
  auditLogs?: TransactionAuditLog[];
}

export interface TransactionMessage {
  id: string;
  transactionId: string;
  senderId: string;
  content: string;
  deliveryStatus: MessageDeliveryStatus;
  createdAt: string;
  sender?: { id: string; fullName: string };
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  relatedTransactionId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface IncidentReport {
  id: string;
  reporterId: string;
  reportedUserId: string | null;
  reportedListingId: string | null;
  category: ReportCategory;
  explanation: string;
  status: ReportStatus;
  resolutionAction: ModerationAction | null;
  resolutionNote: string | null;
  resolvedById: string | null;
  createdAt: string;
  resolvedAt: string | null;
  reporter?: UserSummary;
  reportedUser?: UserSummary | null;
  reportedListing?: Listing | null;
}

export interface SystemErrorEntry {
  id: string;
  method: string;
  path: string;
  statusCode: number;
  message: string;
  stackTrace?: string | null;
  createdAt: string;
}

export interface AdminAuditEntry {
  id: string;
  adminId: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  admin?: {
    id: string;
    fullName: string;
    email: string;
    role: Role;
  };
}

export interface SystemMetrics {
  users: {
    total: number;
    verified: number;
    active: number;
    flagged: number;
    suspended: number;
    byRole: {
      MEMBER: number;
      OPERATOR: number;
      ADMIN: number;
    };
  };
  listings: {
    total: number;
    active: number;
    reserved: number;
    unavailable: number;
    archived: number;
    removedByMod: number;
  };
  transactions: {
    total: number;
    requested: number;
    active: number;
    completed: number;
    cancelled: number;
    rejected: number;
    disputed: number;
  };
  reports: {
    pending: number;
    underReview: number;
    resolved: number;
    dismissed: number;
  };
  errors: {
    countLast24h: number;
    recent: SystemErrorEntry[];
  };
  recentAuditLogs: AdminAuditEntry[];
}
