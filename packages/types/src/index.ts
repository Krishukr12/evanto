// User & Auth
export enum UserRole {
  CUSTOMER = 'CUSTOMER',
  VENUE_OWNER = 'VENUE_OWNER',
  VENDOR = 'VENDOR',
  SALES_EXECUTIVE = 'SALES_EXECUTIVE',
  LEAD_EXECUTIVE = 'LEAD_EXECUTIVE',
  SUPER_ADMIN = 'SUPER_ADMIN',
}

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  SUSPENDED = 'SUSPENDED',
  PENDING_VERIFICATION = 'PENDING_VERIFICATION',
}

// Venue
export enum VenueStatus {
  DRAFT = 'DRAFT',
  PENDING_APPROVAL = 'PENDING_APPROVAL',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  SUSPENDED = 'SUSPENDED',
}

export enum VenueType {
  BANQUET_HALL = 'BANQUET_HALL',
  CONVENTION_CENTER = 'CONVENTION_CENTER',
  LAWN = 'LAWN',
  HOTEL = 'HOTEL',
  RESORT = 'RESORT',
  RESTAURANT = 'RESTAURANT',
  AUDITORIUM = 'AUDITORIUM',
}

// Booking — commercial lifecycle (advance = PaymentType; quotation = LeadStatus)
export enum BookingStatus {
  INQUIRY = 'INQUIRY',
  PENDING_OWNER_APPROVAL = 'PENDING_OWNER_APPROVAL',
  CONFIRMED = 'CONFIRMED',
  PARTIALLY_PAID = 'PARTIALLY_PAID',
  FULLY_PAID = 'FULLY_PAID',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  REFUNDED = 'REFUNDED',
}

export enum EventType {
  WEDDING = 'WEDDING',
  RECEPTION = 'RECEPTION',
  BIRTHDAY = 'BIRTHDAY',
  CORPORATE = 'CORPORATE',
  CONFERENCE = 'CONFERENCE',
  ENGAGEMENT = 'ENGAGEMENT',
  ANNIVERSARY = 'ANNIVERSARY',
  COCKTAIL = 'COCKTAIL',
  BABY_SHOWER = 'BABY_SHOWER',
  OTHER = 'OTHER',
}

// Payment
export enum PaymentStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
  PARTIALLY_REFUNDED = 'PARTIALLY_REFUNDED',
}

export enum PaymentMethod {
  RAZORPAY = 'RAZORPAY',
  UPI = 'UPI',
  CARD = 'CARD',
  NET_BANKING = 'NET_BANKING',
  WALLET = 'WALLET',
  CASH = 'CASH',
}

export enum PaymentType {
  ADVANCE = 'ADVANCE',
  PARTIAL = 'PARTIAL',
  FULL = 'FULL',
  REFUND = 'REFUND',
}

// Invoice
export enum InvoiceStatus {
  DRAFT = 'DRAFT',
  SENT = 'SENT',
  PAID = 'PAID',
  OVERDUE = 'OVERDUE',
  CANCELLED = 'CANCELLED',
}

// CRM
export enum LeadStatus {
  NEW = 'NEW',
  CONTACTED = 'CONTACTED',
  NEGOTIATION = 'NEGOTIATION',
  QUOTATION_SENT = 'QUOTATION_SENT',
  WON = 'WON',
  LOST = 'LOST',
}

/** Unified MasterEnquiry lifecycle (shared by Lead Exec + Venue Owner CRM). */
export enum MasterEnquiryStatus {
  NEW = 'NEW',
  ASSIGNED = 'ASSIGNED',
  CONTACTED = 'CONTACTED',
  CUSTOMER_INTERESTED = 'CUSTOMER_INTERESTED',
  VENUE_SHORTLISTED = 'VENUE_SHORTLISTED',
  NEGOTIATION = 'NEGOTIATION',
  QUOTATION_SENT = 'QUOTATION_SENT',
  WAITING_FOR_CUSTOMER = 'WAITING_FOR_CUSTOMER',
  WAITING_FOR_VENUE = 'WAITING_FOR_VENUE',
  BOOKING_CONFIRMED = 'BOOKING_CONFIRMED',
  LOST = 'LOST',
  CANCELLED = 'CANCELLED',
  SPAM = 'SPAM',
}

export enum EnquiryNoteVisibility {
  INTERNAL_EXEC = 'INTERNAL_EXEC',
  SHARED = 'SHARED',
  OWNER_VISIBLE = 'OWNER_VISIBLE',
}

export enum EnquiryVenueAssignmentRole {
  PRIMARY = 'PRIMARY',
  SHORTLISTED = 'SHORTLISTED',
  ALLOCATED = 'ALLOCATED',
}

export enum LeadSource {
  WEBSITE = 'WEBSITE',
  PHONE = 'PHONE',
  REFERRAL = 'REFERRAL',
  WALK_IN = 'WALK_IN',
  SOCIAL_MEDIA = 'SOCIAL_MEDIA',
  ADVERTISEMENT = 'ADVERTISEMENT',
  MARKETPLACE = 'MARKETPLACE',
}

export enum ActivityType {
  CALL = 'CALL',
  EMAIL = 'EMAIL',
  MEETING = 'MEETING',
  NOTE = 'NOTE',
  TASK = 'TASK',
  QUOTATION = 'QUOTATION',
  FOLLOW_UP = 'FOLLOW_UP',
}

export enum TaskStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum TaskPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

// Vendor
export enum VendorStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  SUSPENDED = 'SUSPENDED',
}

export enum VendorCategory {
  CATERING = 'CATERING',
  DECORATION = 'DECORATION',
  PHOTOGRAPHY = 'PHOTOGRAPHY',
  MUSIC = 'MUSIC',
  LIGHTING = 'LIGHTING',
  CAKE = 'CAKE',
  RETURN_GIFT = 'RETURN_GIFT',
  TRANSPORT = 'TRANSPORT',
  OTHER = 'OTHER',
}

export enum BusinessType {
  VENUE = 'VENUE',
  CATERER = 'CATERER',
  DECORATOR = 'DECORATOR',
  DJ = 'DJ',
  PHOTOGRAPHER = 'PHOTOGRAPHER',
  MAKEUP_ARTIST = 'MAKEUP_ARTIST',
  MEHENDI_ARTIST = 'MEHENDI_ARTIST',
  BAND = 'BAND',
  EVENT_PLANNER = 'EVENT_PLANNER',
  OTHER = 'OTHER',
}

export enum BusinessStatus {
  DRAFT = 'DRAFT',
  PENDING_VERIFICATION = 'PENDING_VERIFICATION',
  CHANGES_REQUESTED = 'CHANGES_REQUESTED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  SUSPENDED = 'SUSPENDED',
}

// Notifications
export enum NotificationType {
  BOOKING_CREATED = 'BOOKING_CREATED',
  BOOKING_APPROVED = 'BOOKING_APPROVED',
  BOOKING_REJECTED = 'BOOKING_REJECTED',
  BOOKING_CANCELLED = 'BOOKING_CANCELLED',
  BOOKING_COUNTER_OFFER = 'BOOKING_COUNTER_OFFER',
  BOOKING_INFO_REQUEST = 'BOOKING_INFO_REQUEST',
  PAYMENT_RECEIVED = 'PAYMENT_RECEIVED',
  REFUND_PROCESSED = 'REFUND_PROCESSED',
  NEW_LEAD = 'NEW_LEAD',
  NEW_REVIEW = 'NEW_REVIEW',
  VENUE_APPROVED = 'VENUE_APPROVED',
  VENUE_REJECTED = 'VENUE_REJECTED',
  BUSINESS_SUBMITTED = 'BUSINESS_SUBMITTED',
  BUSINESS_APPROVED = 'BUSINESS_APPROVED',
  BUSINESS_REJECTED = 'BUSINESS_REJECTED',
  BUSINESS_CHANGES_REQUESTED = 'BUSINESS_CHANGES_REQUESTED',
  BUSINESS_SUSPENDED = 'BUSINESS_SUSPENDED',
  OWNER_ACCOUNT_CREATED = 'OWNER_ACCOUNT_CREATED',
  TASK_REMINDER = 'TASK_REMINDER',
  SYSTEM = 'SYSTEM',
  GUEST_ADDED = 'GUEST_ADDED',
  GUEST_UPDATED = 'GUEST_UPDATED',
  INVITATION_SENT = 'INVITATION_SENT',
  RSVP_RECEIVED = 'RSVP_RECEIVED',
  WORKSPACE_INVITE = 'WORKSPACE_INVITE',
  WORKSPACE_MEMBER_JOINED = 'WORKSPACE_MEMBER_JOINED',
  WORKSPACE_ACTIVITY = 'WORKSPACE_ACTIVITY',
  WORKSPACE_DOCUMENT = 'WORKSPACE_DOCUMENT',
  WORKSPACE_NOTE = 'WORKSPACE_NOTE',
  WORKSPACE_TASK = 'WORKSPACE_TASK',
  SUBSCRIPTION_TRIAL_ENDING = 'SUBSCRIPTION_TRIAL_ENDING',
  SUBSCRIPTION_TRIAL_ENDED = 'SUBSCRIPTION_TRIAL_ENDED',
  SUBSCRIPTION_RENEWAL_DUE = 'SUBSCRIPTION_RENEWAL_DUE',
  SUBSCRIPTION_PAST_DUE = 'SUBSCRIPTION_PAST_DUE',
  SUBSCRIPTION_GRACE_STARTED = 'SUBSCRIPTION_GRACE_STARTED',
  SUBSCRIPTION_EXPIRED = 'SUBSCRIPTION_EXPIRED',
  SUBSCRIPTION_CANCELLED = 'SUBSCRIPTION_CANCELLED',
  SUBSCRIPTION_RENEWED = 'SUBSCRIPTION_RENEWED',
}

export enum NotificationChannel {
  IN_APP = 'IN_APP',
  EMAIL = 'EMAIL',
  SMS = 'SMS',
}

// API
export interface PaginationParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface ApiError {
  success: false;
  error: string;
  code?: string;
  details?: Record<string, string[]>;
}

// Auth
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  role: UserRole | string;
  avatar?: string | null;
  status?: UserStatus | string;
  mustChangePassword?: boolean;
}

export interface AuthSession {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  permissions: string[];
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface OtpLoginRequest {
  phone: string;
  otp?: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

// Analytics
export interface RevenueMetrics {
  totalRevenue: number;
  todayRevenue: number;
  monthlyRevenue: number;
  revenueGrowth: number;
  averageOrderValue: number;
}

export interface BookingMetrics {
  totalBookings: number;
  todayBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  conversionRate: number;
  occupancyRate: number;
}

export interface DashboardStats {
  revenue: RevenueMetrics;
  bookings: BookingMetrics;
  customers: { total: number; newThisMonth: number };
  venues: { total: number; active: number; pending: number };
}

// WebSocket Events
export enum SocketEvent {
  CONNECT = 'connect',
  DISCONNECT = 'disconnect',
  NOTIFICATION = 'notification',
  /** Server → client: account suspended/deactivated — clear local session immediately */
  FORCE_LOGOUT = 'auth:force-logout',
  BOOKING_UPDATE = 'booking:update',
  PAYMENT_UPDATE = 'payment:update',
  REVENUE_UPDATE = 'revenue:update',
  OCCUPANCY_UPDATE = 'occupancy:update',
  LEAD_UPDATE = 'lead:update',
  DASHBOARD_UPDATE = 'dashboard:update',
  JOIN_ROOM = 'join:room',
  LEAVE_ROOM = 'leave:room',
}

// Permissions
export const PERMISSIONS = {
  // Venue
  VENUE_CREATE: 'venue:create',
  VENUE_READ: 'venue:read',
  VENUE_UPDATE: 'venue:update',
  VENUE_DELETE: 'venue:delete',
  VENUE_APPROVE: 'venue:approve',
  // Business
  BUSINESS_CREATE: 'business:create',
  BUSINESS_READ: 'business:read',
  BUSINESS_UPDATE: 'business:update',
  BUSINESS_VERIFY: 'business:verify',
  BUSINESS_SUSPEND: 'business:suspend',
  // Booking
  BOOKING_CREATE: 'booking:create',
  BOOKING_READ: 'booking:read',
  BOOKING_UPDATE: 'booking:update',
  BOOKING_CANCEL: 'booking:cancel',
  BOOKING_APPROVE: 'booking:approve',
  // Payment
  PAYMENT_CREATE: 'payment:create',
  PAYMENT_READ: 'payment:read',
  PAYMENT_REFUND: 'payment:refund',
  // CRM
  LEAD_CREATE: 'lead:create',
  LEAD_READ: 'lead:read',
  LEAD_UPDATE: 'lead:update',
  LEAD_DELETE: 'lead:delete',
  // Booking Concierge (Lead Executive)
  LEAD_EXEC_MANAGE: 'lead_exec:manage',
  CONCIERGE_LEAD_READ: 'concierge_lead:read',
  CONCIERGE_LEAD_UPDATE: 'concierge_lead:update',
  CONCIERGE_LEAD_ASSIGN: 'concierge_lead:assign',
  CONCIERGE_LEAD_CONVERT: 'concierge_lead:convert',
  CONCIERGE_ANALYTICS_READ: 'concierge_analytics:read',
  // Admin
  USER_MANAGE: 'user:manage',
  SALES_MANAGE: 'sales:manage',
  /** Shared employee HR (attendance, reports, EMP codes) — Super Admin */
  EMPLOYEE_MANAGE: 'employee:manage',
  ANALYTICS_READ: 'analytics:read',
  SYSTEM_CONFIG: 'system:config',
  AUDIT_READ: 'audit:read',
  NOTIFICATION_READ: 'notification:read',
  FILE_UPLOAD: 'file:upload',
  /** Staff self-service attendance (Sales + Lead) */
  ATTENDANCE_SELF: 'attendance:self',
  // SaaS subscriptions (Phase 2+)
  SAAS_READ: 'saas:read',
  SAAS_MANAGE: 'saas:manage',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  [UserRole.CUSTOMER]: [
    PERMISSIONS.VENUE_READ,
    PERMISSIONS.BUSINESS_READ,
    PERMISSIONS.BOOKING_CREATE,
    PERMISSIONS.BOOKING_READ,
    PERMISSIONS.BOOKING_CANCEL,
    PERMISSIONS.PAYMENT_CREATE,
    PERMISSIONS.PAYMENT_READ,
    PERMISSIONS.NOTIFICATION_READ,
    PERMISSIONS.FILE_UPLOAD,
  ],
  [UserRole.VENUE_OWNER]: [
    PERMISSIONS.VENUE_CREATE,
    PERMISSIONS.VENUE_READ,
    PERMISSIONS.VENUE_UPDATE,
    PERMISSIONS.BUSINESS_CREATE,
    PERMISSIONS.BUSINESS_READ,
    PERMISSIONS.BUSINESS_UPDATE,
    PERMISSIONS.BOOKING_READ,
    PERMISSIONS.BOOKING_CREATE,
    PERMISSIONS.BOOKING_UPDATE,
    PERMISSIONS.BOOKING_APPROVE,
    PERMISSIONS.PAYMENT_READ,
    PERMISSIONS.LEAD_CREATE,
    PERMISSIONS.LEAD_READ,
    PERMISSIONS.LEAD_UPDATE,
    PERMISSIONS.ANALYTICS_READ,
    PERMISSIONS.NOTIFICATION_READ,
    PERMISSIONS.FILE_UPLOAD,
    PERMISSIONS.SAAS_READ,
  ],
  [UserRole.VENDOR]: [
    PERMISSIONS.VENUE_READ,
    PERMISSIONS.BUSINESS_READ,
    PERMISSIONS.BUSINESS_UPDATE,
    PERMISSIONS.BOOKING_READ,
    PERMISSIONS.PAYMENT_READ,
    PERMISSIONS.LEAD_READ,
    PERMISSIONS.LEAD_UPDATE,
    PERMISSIONS.NOTIFICATION_READ,
    PERMISSIONS.FILE_UPLOAD,
    PERMISSIONS.SAAS_READ,
  ],
  [UserRole.SALES_EXECUTIVE]: [
    PERMISSIONS.BUSINESS_CREATE,
    PERMISSIONS.BUSINESS_READ,
    PERMISSIONS.BUSINESS_UPDATE,
    PERMISSIONS.ANALYTICS_READ,
    PERMISSIONS.NOTIFICATION_READ,
    PERMISSIONS.FILE_UPLOAD,
    PERMISSIONS.ATTENDANCE_SELF,
  ],
  [UserRole.LEAD_EXECUTIVE]: [
    PERMISSIONS.CONCIERGE_LEAD_READ,
    PERMISSIONS.CONCIERGE_LEAD_UPDATE,
    PERMISSIONS.CONCIERGE_LEAD_CONVERT,
    PERMISSIONS.CONCIERGE_ANALYTICS_READ,
    PERMISSIONS.NOTIFICATION_READ,
    PERMISSIONS.FILE_UPLOAD,
    PERMISSIONS.VENUE_READ,
    PERMISSIONS.BUSINESS_READ,
    PERMISSIONS.ATTENDANCE_SELF,
  ],
  [UserRole.SUPER_ADMIN]: Object.values(PERMISSIONS),
};
